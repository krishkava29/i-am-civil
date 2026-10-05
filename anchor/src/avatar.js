// A stylised 3D presenter built entirely in code: sculpted head with an opening jaw, eyes that track,
// blinking lids, brows, rebuildable lips (visemes), teeth, hair, blazer and breathing.
// Units: head radius ≈ 1. The whole group is scaled/placed by the caller.
import * as THREE from 'three';

const SKIN = 0xb87554;
const LIP = 0x8e3a44;
const HAIR = 0x17100d;
const BLAZER = 0x1b2a4a;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const sstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

function skinMaterial(color = SKIN) {
  return new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, metalness: 0, sheen: 0.4, sheenColor: new THREE.Color(0xffb69a), sheenRoughness: 0.6, clearcoat: 0.05 });
}

// head shape: a sphere sculpted into a face (jaw taper, chin, cheekbones, eye sockets)
function headShape(x, y, z) {
  let X = x * 0.8;
  let Y = y * 1.04;
  let Z = z * 0.9;
  if (y < 0) {
    const t = -y;
    Y *= 0.9;
    X *= 1 - 0.26 * Math.pow(t, 1.6);
    Z *= 1 - 0.08 * t;
  }
  if (z > 0) {
    // cheekbones
    X *= 1 + 0.05 * Math.exp(-((y + 0.05) ** 2) / 0.04) * sstep(0.2, 0.7, z);
    // chin forward and rounder
    Z += 0.06 * Math.exp(-((y + 0.85) ** 2) / 0.02) * sstep(0.3, 0.9, z);
    // eye sockets
    for (const s of [-1, 1]) Z -= 0.07 * Math.exp(-(((x - s * 0.33) ** 2) + ((y - 0.1) ** 2)) / 0.018) * sstep(0.5, 0.9, z);
    // gentle brow ridge
    Z += 0.025 * Math.exp(-((y - 0.27) ** 2) / 0.006) * sstep(0.6, 0.95, z);
    // flatten the front a little
    Z -= 0.04 * sstep(0.85, 1, z);
  }
  // back of the skull fuller
  if (z < 0) Z *= 1.06;
  return [X, Y, Z];
}

export function buildAvatar() {
  const root = new THREE.Group();
  const skin = skinMaterial();
  const parts = {};

  // ------------------------------------------------------------ body
  const body = new THREE.Group();
  root.add(body);
  const blazerMat = new THREE.MeshStandardMaterial({ color: BLAZER, roughness: 0.75, metalness: 0.05 });
  const torsoProfile = [[0.0, -1.32], [0.36, -1.32], [0.5, -1.5], [1.35, -1.78], [1.72, -2.05], [1.78, -2.5], [1.62, -3.4], [1.5, -4.3], [0, -4.3]].map(([r, y]) => new THREE.Vector2(r, y));
  const torso = new THREE.Mesh(new THREE.LatheGeometry(torsoProfile, 48), blazerMat);
  torso.scale.set(1, 1, 0.58);
  body.add(torso);
  // blouse V and collar
  const vShape = new THREE.Shape();
  vShape.moveTo(-0.42, 0);
  vShape.lineTo(0.42, 0);
  vShape.lineTo(0, -1.15);
  vShape.closePath();
  const blouse = new THREE.Mesh(new THREE.ShapeGeometry(vShape), new THREE.MeshStandardMaterial({ color: 0xf1ebe2, roughness: 0.6 }));
  blouse.position.set(0, -1.5, 0.71);
  blouse.rotation.x = -0.32;
  body.add(blouse);
  const neckV = new THREE.Shape();
  neckV.moveTo(-0.3, 0);
  neckV.lineTo(0.3, 0);
  neckV.lineTo(0, -0.55);
  neckV.closePath();
  const chestSkin = new THREE.Mesh(new THREE.ShapeGeometry(neckV), skin);
  chestSkin.position.set(0, -1.46, 0.735);
  chestSkin.rotation.x = -0.3;
  body.add(chestSkin);
  for (const s of [-1, 1]) {
    const lapel = new THREE.Shape();
    lapel.moveTo(0, 0);
    lapel.lineTo(0.5 * s, 0.05);
    lapel.lineTo(0.62 * s, -0.55);
    lapel.lineTo(0.08 * s, -1.25);
    lapel.closePath();
    const lm = new THREE.Mesh(new THREE.ExtrudeGeometry(lapel, { depth: 0.04, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.015, bevelSegments: 1 }), new THREE.MeshStandardMaterial({ color: 0x0e1730, roughness: 0.8 }));
    lm.position.set(0.42 * s, -1.55, 0.7);
    lm.rotation.x = -0.3;
    body.add(lm);
  }
  // small gold brooch + name badge glow
  const brooch = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0xffc66b, metalness: 1, roughness: 0.25 }));
  brooch.position.set(-0.85, -2.05, 0.92);
  body.add(brooch);
  // arms resting forward onto the desk
  const sleeve = (len, r) => new THREE.Mesh(new THREE.CapsuleGeometry(r, len, 6, 16), blazerMat);
  parts.arms = [];
  for (const s of [-1, 1]) {
    const shoulder = new THREE.Group();
    shoulder.position.set(1.55 * s, -2.05, 0);
    const upper = sleeve(2.0, 0.36);
    upper.position.y = -1.15;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -2.25;
    shoulder.add(elbow);
    const fore = sleeve(1.5, 0.3);
    fore.rotation.x = Math.PI / 2;
    fore.position.z = 0.85;
    elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.27, 20, 14), skin);
    hand.scale.set(0.9, 0.55, 1.25);
    hand.position.set(-0.08 * s, 0, 1.9);
    elbow.add(hand);
    shoulder.rotation.z = 0.12 * s;
    shoulder.rotation.x = 0.15;
    elbow.rotation.y = -0.55 * s;
    body.add(shoulder);
    parts.arms.push({ shoulder, elbow, s });
  }

  // ------------------------------------------------------------ neck + head
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.42, 0.8, 24), skin);
  neck.position.y = -1.15;
  body.add(neck);
  const headPivot = new THREE.Group(); // rotates for nods/turns
  headPivot.position.set(0, -0.86, 0.02);
  body.add(headPivot);
  const head = new THREE.Group();
  head.position.y = 0.62;
  head.scale.setScalar(1.12);
  headPivot.add(head);

  const headGeo = new THREE.SphereGeometry(1, 72, 54);
  const pos = headGeo.attributes.position;
  const base = new Float32Array(pos.count * 3);
  const jawW = new Float32Array(pos.count);
  const cols = new Float32Array(pos.count * 3);
  const cSkin = new THREE.Color(SKIN);
  const cBlush = new THREE.Color(0xc2655a);
  for (let i = 0; i < pos.count; i++) {
    const [X, Y, Z] = headShape(pos.getX(i), pos.getY(i), pos.getZ(i));
    base[i * 3] = X;
    base[i * 3 + 1] = Y;
    base[i * 3 + 2] = Z;
    jawW[i] = sstep(-0.3, -0.62, Y) * sstep(-0.1, 0.45, Z);
    const blush = Math.exp(-(((Math.abs(X) - 0.42) ** 2) + ((Y + 0.2) ** 2)) / 0.03) * sstep(0.3, 0.7, Z);
    const c = cSkin.clone().lerp(cBlush, blush * 0.35);
    cols.set([c.r, c.g, c.b], i * 3);
  }
  headGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  const headMat = skinMaterial(0xffffff);
  headMat.vertexColors = true;
  const headMesh = new THREE.Mesh(headGeo, headMat);
  head.add(headMesh);
  const setJaw = (open) => {
    for (let i = 0; i < pos.count; i++) {
      const w = jawW[i] * open;
      pos.setXYZ(i, base[i * 3], base[i * 3 + 1] - w * 0.16, base[i * 3 + 2] - w * 0.03);
    }
    pos.needsUpdate = true;
    headGeo.computeVertexNormals();
  };
  setJaw(0);

  // ears + earrings
  for (const s of [-1, 1]) {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.17, 16, 12), skin);
    ear.scale.set(0.45, 1, 0.75);
    ear.position.set(0.8 * s, 0.0, -0.05);
    head.add(ear);
    const ring = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 8), new THREE.MeshStandardMaterial({ color: 0xffd27a, metalness: 1, roughness: 0.2 }));
    ring.position.set(0.82 * s, -0.17, 0.0);
    head.add(ring);
  }

  // nose
  const nose = new THREE.Group();
  const bridge = new THREE.Mesh(new THREE.SphereGeometry(1, 20, 16), skin);
  bridge.scale.set(0.075, 0.17, 0.09);
  bridge.position.set(0, -0.08, 0.84);
  bridge.rotation.x = -0.22;
  const tip = new THREE.Mesh(new THREE.SphereGeometry(0.075, 20, 16), skin);
  tip.position.set(0, -0.2, 0.9);
  nose.add(bridge, tip);
  for (const s of [-1, 1]) {
    const wing = new THREE.Mesh(new THREE.SphereGeometry(0.06, 14, 10), skin);
    wing.position.set(0.075 * s, -0.22, 0.84);
    nose.add(wing);
    const nostril = new THREE.Mesh(new THREE.SphereGeometry(0.022, 10, 8), new THREE.MeshBasicMaterial({ color: 0x3a1a12 }));
    nostril.scale.set(1.3, 0.6, 1);
    nostril.position.set(0.04 * s, -0.265, 0.87);
    nose.add(nostril);
  }
  head.add(nose);

  // eyes
  const irisTex = (() => {
    const c = document.createElement('canvas');
    c.width = 16;
    c.height = 256;
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#050302');
    gr.addColorStop(0.36, '#080403');
    gr.addColorStop(0.42, '#4a2a16');
    gr.addColorStop(0.75, '#2c180c');
    gr.addColorStop(0.92, '#140b06');
    gr.addColorStop(1, '#f4efe9');
    g.fillStyle = gr;
    g.fillRect(0, 0, 16, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  })();
  const ER = 0.14;
  parts.eyes = [];
  parts.lids = [];
  for (const s of [-1, 1]) {
    const socket = new THREE.Group();
    socket.position.set(0.33 * s, 0.1, 0.68);
    head.add(socket);
    const eye = new THREE.Group();
    socket.add(eye);
    const sclera = new THREE.Mesh(new THREE.SphereGeometry(ER, 32, 24), new THREE.MeshPhysicalMaterial({ color: 0xf2ece6, roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.05 }));
    eye.add(sclera);
    const iris = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.003, 32, 16, 0, Math.PI * 2, 0, 0.62), new THREE.MeshPhysicalMaterial({ map: irisTex, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.03 }));
    iris.rotation.x = Math.PI / 2;
    eye.add(iris);
    const catch1 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }));
    catch1.position.set(-0.03, 0.035, ER * 0.97);
    socket.add(catch1);
    parts.eyes.push(eye);
    // lids: skin caps that rotate over the eyeball, with a dark lash line on the edge
    const lidMat = skin;
    const upper = new THREE.Group();
    const upCap = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.07, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), lidMat);
    upper.add(upCap);
    const lash = new THREE.Mesh(new THREE.TorusGeometry(ER * 1.08, 0.014, 6, 32, Math.PI), new THREE.MeshStandardMaterial({ color: 0x0c0806, roughness: 0.6 }));
    lash.rotation.x = Math.PI / 2;
    lash.rotation.z = Math.PI;
    upper.add(lash);
    const wing = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.002, 0.07, 6), lash.material);
    wing.rotation.z = Math.PI / 2 + 0.35 * s;
    wing.position.set(ER * 1.05 * s, 0, 0.02);
    upper.add(wing);
    socket.add(upper);
    const lower = new THREE.Mesh(new THREE.SphereGeometry(ER * 1.05, 32, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), lidMat);
    socket.add(lower);
    parts.lids.push({ upper, lower });
  }

  // brows
  parts.brows = [];
  for (const s of [-1, 1]) {
    const pts = [[0.13, 0.27], [0.26, 0.335], [0.4, 0.33], [0.5, 0.28]].map(([x, y]) => new THREE.Vector3(x * s, y, 0));
    const curve = new THREE.CatmullRomCurve3(pts);
    const g = new THREE.TubeGeometry(curve, 20, 0.022, 6, false);
    // taper toward the tail
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const k = Math.abs(p.getX(i)) / 0.5;
      const sc = 1.25 - 0.6 * k;
      p.setY(i, 0.3 + (p.getY(i) - 0.3) * sc);
    }
    const brow = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 0.8 }));
    const holder = new THREE.Group();
    holder.position.set(0, 0.02, 0.82);
    holder.add(brow);
    head.add(holder);
    parts.brows.push({ holder, s });
  }

  // mouth: cavity, teeth and rebuildable lips
  const mouth = new THREE.Group();
  mouth.position.set(0, -0.4, 0.83);
  head.add(mouth);
  const cavity = new THREE.Mesh(new THREE.CircleGeometry(1, 32), new THREE.MeshBasicMaterial({ color: 0x2a0d0d }));
  cavity.position.z = -0.03;
  mouth.add(cavity);
  const teethMat = new THREE.MeshStandardMaterial({ color: 0xf3eee6, roughness: 0.35 });
  const teeth = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.04), teethMat);
  teeth.position.set(0, 0.012, -0.015);
  mouth.add(teeth);
  const lowTeeth = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.04), teethMat);
  lowTeeth.position.set(0, -0.03, -0.02);
  mouth.add(lowTeeth);
  const tongue = new THREE.Mesh(new THREE.SphereGeometry(0.08, 16, 10), new THREE.MeshStandardMaterial({ color: 0x9c4b4b, roughness: 0.5 }));
  tongue.scale.set(1.2, 0.4, 1);
  tongue.position.set(0, -0.04, -0.06);
  mouth.add(tongue);
  const N = 28;
  const M = 10;
  const lipMat = new THREE.MeshPhysicalMaterial({ color: LIP, roughness: 0.35, clearcoat: 0.6, clearcoatRoughness: 0.25 });
  const makeLip = () => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * M * 3), 3));
    const idx = [];
    for (let i = 0; i < N - 1; i++) for (let j = 0; j < M; j++) {
      const a = i * M + j;
      const b = i * M + ((j + 1) % M);
      const c = (i + 1) * M + j;
      const d = (i + 1) * M + ((j + 1) % M);
      idx.push(a, c, b, b, c, d);
    }
    g.setIndex(idx);
    const m = new THREE.Mesh(g, lipMat);
    mouth.add(m);
    return m;
  };
  const upperLip = makeLip();
  const lowerLip = makeLip();
  const fillLip = (mesh, curveY, thick, zOff) => {
    const p = mesh.geometry.attributes.position;
    for (let i = 0; i < N; i++) {
      const t = i / (N - 1);
      const [x, y] = curveY(t);
      const r = thick(t);
      for (let j = 0; j < M; j++) {
        const a = (j / M) * Math.PI * 2;
        const zc = zOff(t);
        p.setXYZ(i * M + j, x, y + Math.sin(a) * r * 0.8, zc + Math.cos(a) * r * 0.75);
      }
    }
    p.needsUpdate = true;
    mesh.geometry.computeVertexNormals();
  };
  const setMouth = ({ open = 0, wide = 0, round = 0, fric = 0, smile = 0 }) => {
    const W = 0.27 * (1 + 0.22 * wide + 0.12 * smile - 0.32 * round + 0.06 * fric);
    const gapU = 0.012 + open * 0.05 + fric * 0.012;
    const gapL = 0.004 + open * 0.13;
    const corner = 0.012 * smile - 0.004;
    const push = round * 0.05;
    const curveZ = (t) => -0.07 * (2 * t - 1) ** 2 + push * Math.sin(Math.PI * t);
    fillLip(upperLip, (t) => {
      const x = (2 * t - 1) * W;
      const bow = -0.012 * Math.exp(-((t - 0.5) ** 2) / 0.003); // cupid's bow dip
      const peak = 0.02 * (Math.exp(-((t - 0.42) ** 2) / 0.004) + Math.exp(-((t - 0.58) ** 2) / 0.004));
      const lift = gapU * Math.pow(Math.sin(Math.PI * t), 0.8);
      return [x, lift + bow + peak + corner * (1 - Math.sin(Math.PI * t)) * 2, 0];
    }, (t) => 0.006 + 0.04 * Math.pow(Math.sin(Math.PI * t), 0.6) * (1 + round * 0.3), curveZ);
    fillLip(lowerLip, (t) => {
      const x = (2 * t - 1) * W * 0.96;
      const drop = gapL * Math.pow(Math.sin(Math.PI * t), 0.75);
      return [x, -0.045 - drop + corner * (1 - Math.sin(Math.PI * t)) * 2, 0];
    }, (t) => 0.006 + 0.05 * Math.pow(Math.sin(Math.PI * t), 0.55) * (1 + round * 0.3), curveZ);
    cavity.scale.set(W * 0.92, (gapU + gapL) * 0.5 + 0.009, 1);
    cavity.position.y = (gapU - gapL) * 0.5 - 0.012;
    teeth.visible = open + fric > 0.08;
    teeth.scale.x = W / 0.24;
    lowTeeth.visible = open > 0.35;
    lowTeeth.position.y = -0.03 - gapL * 0.75;
    tongue.position.y = -0.04 - gapL * 0.6;
    return open;
  };

  // hair: cap, side volumes, swept fringe and a low bun
  const hairMat = new THREE.MeshPhysicalMaterial({ color: HAIR, roughness: 0.55, sheen: 0.8, sheenColor: new THREE.Color(0x5a3d2c), sheenRoughness: 0.5 });
  const capGeo = new THREE.SphereGeometry(1.06, 64, 40, 0, Math.PI * 2, 0, Math.PI * 0.56);
  const cp = capGeo.attributes.position;
  for (let i = 0; i < cp.count; i++) {
    // a smooth ellipsoid (no facial features) so the hairline stays clean
    const ux = cp.getX(i) / 1.06;
    const uy = cp.getY(i) / 1.06;
    const uz = cp.getZ(i) / 1.06;
    const X = ux * 0.82;
    const Y = uy * 1.04;
    const Z = uz * (uz < 0 ? 0.96 : 0.9);
    const ripple = 0.008 * Math.sin(Math.atan2(cp.getX(i), cp.getZ(i)) * 40);
    cp.setXYZ(i, X * 1.1 + ripple, Y * 1.08 + 0.04, Z * 1.1 + ripple);
  }
  capGeo.computeVertexNormals();
  const cap = new THREE.Mesh(capGeo, hairMat);
  cap.rotation.x = -0.72;
  cap.position.set(0, 0.02, -0.03);
  head.add(cap);
  // the hair is swept back from a soft side parting; a slight volume over the left temple
  const sweep = new THREE.Mesh(new THREE.SphereGeometry(0.5, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), hairMat);
  sweep.scale.set(0.95, 0.32, 0.8);
  sweep.position.set(-0.25, 0.8, 0.38);
  sweep.rotation.set(0.5, 0, 0.32);
  head.add(sweep);
  const bun = new THREE.Mesh(new THREE.SphereGeometry(0.36, 28, 20), hairMat);
  bun.scale.set(1.15, 0.9, 0.85);
  bun.position.set(0, -0.22, -1.0);
  head.add(bun);
  const bunBand = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 8, 32), new THREE.MeshStandardMaterial({ color: 0xffc66b, metalness: 1, roughness: 0.3 }));
  bunBand.position.set(0, -0.22, -0.8);
  head.add(bunBand);
  // small bindi
  const bindi = new THREE.Mesh(new THREE.CircleGeometry(0.028, 16), new THREE.MeshStandardMaterial({ color: 0x9e1530, roughness: 0.4 }));
  bindi.position.set(0, 0.31, 0.875);
  head.add(bindi);

  for (const o of [root]) o.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });

  // ------------------------------------------------------------ animation API
  const state = { blink: 0, nextBlink: 1.5, doubleBlink: false, gaze: new THREE.Vector2(), gazeTarget: new THREE.Vector2(), nextSaccade: 0.8, jaw: 0, smile: 0.35 };
  const tmpV = new THREE.Vector3();
  function update(t, dt, s) {
    // s: { mouth:{open,wide,round,fric}, level, speaking, listening, listenSide, applause, nod, lookAt:Vector3 (world), entrance }
    // blinking (faster blinks while speaking, occasional doubles)
    state.nextBlink -= dt;
    if (state.nextBlink <= 0) {
      state.blink = 1;
      state.doubleBlink = Math.random() < 0.18;
      state.nextBlink = (s.speaking ? 2.2 : 3.2) + Math.random() * 3;
    }
    if (state.blink > 0) {
      state.blink -= dt * 7;
      if (state.blink <= 0 && state.doubleBlink) {
        state.doubleBlink = false;
        state.blink = 0.9;
      }
    }
    const lidClose = Math.sin(Math.PI * clamp(1 - state.blink)) * (state.blink > 0 ? 1 : 0);
    // saccades: small quick eye jumps, mostly toward the camera / audience
    state.nextSaccade -= dt;
    if (state.nextSaccade <= 0) {
      const away = s.listening ? 0 : (Math.random() < 0.18 ? 1 : 0);
      state.gazeTarget.set((Math.random() - 0.5) * (0.12 + away * 0.4), (Math.random() - 0.5) * 0.06 + (away ? -0.08 : 0));
      state.nextSaccade = 0.5 + Math.random() * (s.speaking ? 1.6 : 2.8);
    }
    state.gaze.lerp(state.gazeTarget, Math.min(1, dt * 18));
    // head: look at the target (camera or co-anchor), plus speech-driven nods and idle drift
    headPivot.parent.updateWorldMatrix(true, false);
    tmpV.copy(s.lookAt);
    headPivot.parent.worldToLocal(tmpV);
    tmpV.sub(headPivot.position);
    let yaw = Math.atan2(tmpV.x, tmpV.z);
    let pitch = -Math.atan2(tmpV.y - 0.6, Math.hypot(tmpV.x, tmpV.z));
    yaw = clamp(yaw, -0.55, 0.55) * 0.75;
    pitch = clamp(pitch, -0.3, 0.3) * 0.6;
    const idle = Math.sin(t * 0.37) * 0.035 + Math.sin(t * 0.91 + 1) * 0.02;
    const talkBob = s.speaking ? s.level * 0.06 * Math.sin(t * 7.5) + s.nod * 0.12 : 0;
    const listenNod = s.listening ? Math.max(0, Math.sin(t * 2.3)) ** 6 * 0.1 : 0;
    const applauseNod = s.applause * Math.max(0, Math.sin(t * 3)) ** 4 * 0.12;
    const targetRot = new THREE.Euler(pitch + talkBob + listenNod + applauseNod + Math.sin(t * 0.53) * 0.02, yaw + idle, Math.sin(t * 0.41) * 0.035 + (s.listening ? 0.07 * Math.sign(yaw || 1) : 0) + (s.speaking ? Math.sin(t * 1.3) * 0.03 : 0));
    headPivot.rotation.x += (targetRot.x - headPivot.rotation.x) * Math.min(1, dt * 6);
    headPivot.rotation.y += (targetRot.y - headPivot.rotation.y) * Math.min(1, dt * 4);
    headPivot.rotation.z += (targetRot.z - headPivot.rotation.z) * Math.min(1, dt * 4);
    // eyes: aim toward the target relative to the head, with saccades
    for (const e of parts.eyes) {
      e.rotation.y = clamp((yaw - headPivot.rotation.y) * 1.2 + state.gaze.x, -0.45, 0.45);
      e.rotation.x = clamp((pitch - headPivot.rotation.x) * 1.0 + state.gaze.y, -0.3, 0.3);
    }
    // lids follow the eye's vertical gaze a little and close on blinks
    const smileTarget = 0.35 + (s.speaking ? 0.15 + s.level * 0.1 : 0) + s.applause * 0.6 + (s.listening ? 0.2 : 0);
    state.smile += (smileTarget - state.smile) * Math.min(1, dt * 2);
    for (const l of parts.lids) {
      // upper lid edge sits just over the top of the iris; lower lid edge just under it
      const open = -0.42 + parts.eyes[0].rotation.x * 0.6 + state.smile * 0.05;
      l.upper.rotation.x = open + lidClose * (0.14 - open);
      l.lower.rotation.x = 0.55 - state.smile * 0.12 - lidClose * 0.42;
    }
    // brows lift with emphasis and while listening
    const browUp = (s.speaking ? s.level * 0.025 + s.nod * 0.04 : 0) + (s.listening ? 0.015 : 0) + s.applause * 0.02;
    for (const b of parts.brows) {
      b.holder.position.y = 0.02 + browUp + Math.sin(t * 0.7 + b.s) * 0.003;
      b.holder.rotation.z = -b.s * browUp * 0.6;
    }
    // jaw + lips
    const m = s.mouth;
    const jawTarget = m.open * 0.9;
    state.jaw += (jawTarget - state.jaw) * Math.min(1, dt * 22);
    setJaw(state.jaw);
    setMouth({ open: state.jaw, wide: m.wide, round: m.round, fric: m.fric, smile: state.smile * (1 - m.round) });
    // breathing and shoulders
    const breath = Math.sin(t * 1.6) * 0.5 + 0.5;
    torso.scale.set(1 + breath * 0.008, 1 + breath * 0.012, 0.58 + breath * 0.008);
    body.position.y = breath * 0.012;
    for (const a of parts.arms) {
      const gesture = s.speaking ? Math.max(0, Math.sin(t * 0.8 + a.s)) ** 3 * s.level * 0.25 : 0;
      a.shoulder.rotation.x = 0.15 - gesture * 0.4;
      a.elbow.rotation.x = -gesture * 0.5;
    }
    body.rotation.y = Math.sin(t * 0.23) * 0.02 + headPivot.rotation.y * 0.15;
  }

  return { root, update, parts };
}
