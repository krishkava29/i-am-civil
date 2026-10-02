// Shared helpers for the modern mega-structure scenes (mega, atalsetu, metro, chenab, ataltunnel, unity):
// sweeps/ribbons along curves, light-trail shader, gradient night sky, lamp rows, trains, merged cranes.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as kit from '../kit.js';

const { v3, rng } = kit;
const UP = new THREE.Vector3(0, 1, 0);

// Merge every mesh under obj into one mesh per material (huge draw-call saver for kit.crane etc.).
export function mergeByMaterial(obj, { cast = true, receive = true } = {}) {
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert();
  const buckets = new Map();
  obj.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!buckets.has(o.material)) buckets.set(o.material, []);
    buckets.get(o.material).push(g);
  });
  const grp = new THREE.Group();
  for (const [m, gs] of buckets) {
    const mesh = new THREE.Mesh(mergeGeometries(gs), m);
    mesh.castShadow = cast;
    mesh.receiveShadow = receive;
    grp.add(mesh);
  }
  return grp;
}

// Frame along a curve at u: point, tangent, side (horizontal), up.
export function frameAt(curve, u, out = {}) {
  out.p = curve.getPointAt(u, out.p || v3());
  out.t = curve.getTangentAt(u, out.t || v3());
  out.s = (out.s || v3()).crossVectors(out.t, UP).normalize();
  out.u = (out.u || v3()).crossVectors(out.s, out.t).normalize();
  return out;
}

// Sweep a 2D profile [[x,y],...] (x = sideways, y = up) along a curve. Flat-shaded per profile edge.
// closed: connect last profile point to the first. uv.x = metres along curve.
export function sweep(curve, profile, steps = 200, { closed = true } = {}) {
  const len = curve.getLength();
  const frames = [];
  for (let i = 0; i <= steps; i++) frames.push(frameAt(curve, i / steps, {}));
  const pos = [];
  const uv = [];
  const idx = [];
  const nE = closed ? profile.length : profile.length - 1;
  let base = 0;
  for (let e = 0; e < nE; e++) {
    const a = profile[e];
    const b = profile[(e + 1) % profile.length];
    for (let i = 0; i <= steps; i++) {
      const f = frames[i];
      for (const q of [a, b]) {
        pos.push(f.p.x + f.s.x * q[0] + f.u.x * q[1], f.p.y + f.s.y * q[0] + f.u.y * q[1], f.p.z + f.s.z * q[0] + f.u.z * q[1]);
        uv.push((i / steps) * len, q === a ? 0 : 1);
      }
      if (i < steps) {
        const k = base + i * 2;
        idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
      }
    }
    base += (steps + 1) * 2;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Flat ribbon (road surface / trail strip) along a curve, from side offset x0 to x1, lifted by y.
// uv.x = metres along, uv.y = 0..1 across.
export function ribbon(curve, x0, x1, steps = 200, y = 0) {
  const len = curve.getLength();
  const pos = [];
  const uv = [];
  const idx = [];
  const f = {};
  for (let i = 0; i <= steps; i++) {
    frameAt(curve, i / steps, f);
    for (const [x, k] of [[x0, 0], [x1, 1]]) {
      pos.push(f.p.x + f.s.x * x + f.u.x * y, f.p.y + f.s.y * x + f.u.y * y, f.p.z + f.s.z * x + f.u.z * y);
      uv.push((i / steps) * len, k);
    }
    if (i < steps) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

// Moving light trails painted on a ribbon (uv.x metres, uv.y across). Additive; bloom makes the streaks.
// lanes: number of lanes across the ribbon. dir: +1 moves along +uv.x. len: streak length (m).
export function trailMaterial({ color = 0xfff1d8, lanes = 3, speed = 30, spacing = 30, len = 14, density = 0.7, intensity = 5, dir = 1, seed = 1, width = 0.18, opacity = 1, base = 0 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    uniforms: {
      uTime: { value: 0 }, uColor: { value: new THREE.Color(color) }, uLanes: { value: lanes }, uSpeed: { value: speed * dir },
      uSpacing: { value: spacing }, uLen: { value: len }, uDensity: { value: density }, uInt: { value: intensity }, uSeed: { value: seed },
      uWidth: { value: width }, uOpacity: { value: opacity }, uBase: { value: base }
    },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uTime, uLanes, uSpeed, uSpacing, uLen, uDensity, uInt, uSeed, uWidth, uOpacity, uBase; uniform vec3 uColor; varying vec2 vUv;
      float h(vec2 p){ p = fract(p*vec2(123.34,456.21)+uSeed*0.137); p += dot(p,p+45.32); return fract(p.x*p.y); }
      void main(){
        float ly = vUv.y*uLanes; float lane = floor(ly); float ac = abs(fract(ly)-0.5);
        float core = smoothstep(uWidth, 0.0, ac);
        float sp = uSpeed*(0.8+0.4*h(vec2(lane,3.0)));
        float x = (vUv.x - uTime*sp)/uSpacing + h(vec2(lane,7.0))*10.0;
        float cell = floor(x); float f = fract(x)*uSpacing;
        float on = step(h(vec2(cell,lane)), uDensity);
        float L = uLen*(0.6+0.8*h(vec2(cell,lane+11.0)));
        float head = sign(uSpeed) > 0.0 ? (L - f) : f;          // bright end at the front of travel
        float body = step(f, L) * (0.25 + 0.75*pow(clamp(1.0 - head/L, 0.0, 1.0), 2.0)) ;
        float a = core*(on*body + uBase);
        gl_FragColor = vec4(uColor*uInt*a, a*uOpacity);
      }`
  });
}

// Gradient sky dome with sun glow + stars; uniforms can be tweened per frame.
export function skyDome({ zenith = 0x0b1630, horizon = 0x3a4a6e, glow = 0xff8a4a, sunDir = v3(0, 0.05, -1), glowPow = 6, glowAmt = 1, stars = 0.6, radius = 20000, ground = 0x05070c } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uZen: { value: new THREE.Color(zenith) }, uHor: { value: new THREE.Color(horizon) }, uGlow: { value: new THREE.Color(glow) },
      uGround: { value: new THREE.Color(ground) }, uSun: { value: sunDir.clone().normalize() }, uPow: { value: glowPow }, uGlowAmt: { value: glowAmt },
      uStars: { value: stars }
    },
    vertexShader: 'varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uZen, uHor, uGlow, uGround, uSun; uniform float uPow, uGlowAmt, uStars; varying vec3 vDir;
      float h3(vec3 p){ p = fract(p*0.1031); p += dot(p, p.yzx+33.33); return fract((p.x+p.y)*p.z); }
      void main(){
        vec3 d = normalize(vDir); float y = d.y;
        vec3 c = mix(uHor, uZen, pow(clamp(y,0.0,1.0), 0.38));
        float s = max(dot(d, uSun), 0.0);
        float band = exp(-abs(y - max(uSun.y,0.0))*16.0);
        c += uGlow*uGlowAmt*(pow(s, uPow)*0.8 + band*pow(s,3.0)*0.45 + pow(s, 600.0)*3.0);
        if (y < 0.0) c = mix(c, uGround, clamp(-y*6.0, 0.0, 1.0));
        vec3 q = floor(d*420.0); float r = h3(q);
        float st = step(0.9975, r) * smoothstep(0.08, 0.5, y) * uStars * (0.4 + 0.6*h3(q+7.0));
        c += vec3(st);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), m);
  mesh.frustumCulled = false;
  mesh.renderOrder = -10;
  return mesh;
}

// IBL from any set of objects (e.g. a skyDome clone) via PMREM.
export function iblFrom(renderer, objs, intensity = 1, scene) {
  const pm = new THREE.PMREMGenerator(renderer);
  const s = new THREE.Scene();
  for (const o of objs) s.add(o);
  const rt = pm.fromScene(s, 0, 0.1, 50000);
  pm.dispose();
  if (scene) {
    scene.environment = rt.texture;
    scene.environmentIntensity = intensity;
  }
  return rt;
}

// Lamp posts along a curve at both deck edges: instanced poles + glowing heads (+ soft halo points).
export function lampRow(curve, { spacing = 40, offsets = [-10, 10], height = 10, color = 0xffd7a0, glow = 5, poleMat, halo = 3.5, haloOpacity = 0.55, arm = 1.6, u0 = 0, u1 = 1 } = {}) {
  const len = curve.getLength() * (u1 - u0);
  const n = Math.floor(len / spacing);
  const total = n * offsets.length;
  const pm = poleMat || new THREE.MeshStandardMaterial({ color: 0x6c727a, metalness: 0.6, roughness: 0.45 });
  const poleG = new THREE.CylinderGeometry(0.12, 0.18, height, 5).translate(0, height / 2, 0);
  const headG = new THREE.BoxGeometry(0.5, 0.25, 1.4);
  const poles = new THREE.InstancedMesh(poleG, pm, total);
  const heads = new THREE.InstancedMesh(headG, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(glow) }), total);
  const hp = new Float32Array(total * 3);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const f = {};
  let k = 0;
  for (let i = 0; i < n; i++) {
    frameAt(curve, u0 + ((i + 0.5) / n) * (u1 - u0), f);
    for (const o of offsets) {
      const p = f.p.clone().addScaledVector(f.s, o);
      m4.makeTranslation(p.x, p.y, p.z);
      poles.setMatrixAt(k, m4);
      const hpPos = p.clone().addScaledVector(f.s, -Math.sign(o) * arm).add(v3(0, height, 0));
      q.setFromUnitVectors(v3(0, 0, 1), f.s);
      m4.compose(hpPos, q, v3(1, 1, 1));
      heads.setMatrixAt(k, m4);
      hp.set([hpPos.x, hpPos.y - 0.3, hpPos.z], k * 3);
      k++;
    }
  }
  const grp = new THREE.Group();
  grp.add(poles, heads);
  if (halo) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(hp, 3));
    const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: halo, map: kit.glowSprite('#' + new THREE.Color(color).getHexString(), 0.3), transparent: true, opacity: haloOpacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: true }));
    grp.add(pts);
  }
  grp.userData = { poles, heads, positions: hp };
  return grp;
}

// Instanced "beams": list of [a, b] Vector3 pairs -> boxes (or cylinders) spanning each pair.
export function beams(pairs, mat, { w = 0.5, h, round = false, seg = 6 } = {}) {
  h ??= w;
  const geo = round ? new THREE.CylinderGeometry(w / 2, w / 2, 1, seg).rotateX(Math.PI / 2) : new THREE.BoxGeometry(w, h, 1);
  const im = new THREE.InstancedMesh(geo, mat, pairs.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const d = v3();
  const mid = v3();
  pairs.forEach(([a, b], i) => {
    d.subVectors(b, a);
    const L = d.length();
    mid.addVectors(a, b).multiplyScalar(0.5);
    // orient z along d, keep "up" as close to world up as possible
    const zA = d.clone().normalize();
    const ref = Math.abs(zA.y) > 0.98 ? v3(1, 0, 0) : UP;
    const xA = v3().crossVectors(ref, zA).normalize();
    const yA = v3().crossVectors(zA, xA);
    m4.makeBasis(xA, yA, zA);
    q.setFromRotationMatrix(m4);
    m4.compose(mid, q, v3(1, 1, L));
    im.setMatrixAt(i, m4);
  });
  im.castShadow = true;
  im.receiveShadow = true;
  return im;
}

// A merged passenger train (cars along +x, origin at the front of the first car, rail level y = 0).
export function train({ cars = 6, carLen = 20, w = 3.1, h = 3.8, body = 0xd9dde2, stripe = 0x1b4fa8, windows = 0xfff0cc, windowGlow = 2.2, nose = true, gap = 0.8 } = {}) {
  const bodyM = new THREE.MeshStandardMaterial({ color: body, metalness: 0.65, roughness: 0.32 });
  const stripeM = new THREE.MeshStandardMaterial({ color: stripe, metalness: 0.3, roughness: 0.4 });
  const winM = new THREE.MeshBasicMaterial({ color: new THREE.Color(windows).multiplyScalar(windowGlow) });
  const darkM = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 });
  const headM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffffff).multiplyScalar(8) });
  const tailM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1a).multiplyScalar(5) });
  const g = new THREE.Group();
  const add = (geo, m, x, y, z) => {
    const mm = new THREE.Mesh(geo, m);
    mm.position.set(x, y, z);
    g.add(mm);
    return mm;
  };
  for (let c = 0; c < cars; c++) {
    const x0 = -c * (carLen + gap);
    const cx = x0 - carLen / 2;
    add(new THREE.BoxGeometry(carLen, h - 0.9, w), bodyM, cx, 0.9 + (h - 0.9) / 2, 0);
    add(new THREE.BoxGeometry(carLen, 0.5, w * 0.8), darkM, cx, 0.6, 0);
    add(new THREE.BoxGeometry(carLen * 0.98, 0.32, w + 0.04), stripeM, cx, 1.55, 0);
    // window band (both sides)
    for (const s of [-1, 1]) {
      for (let k = 0; k < 6; k++) add(new THREE.BoxGeometry(carLen / 8, 0.95, 0.06), winM, x0 - carLen * (k + 1) / 7, h * 0.66, s * (w / 2 + 0.02));
    }
    // bogies
    for (const bx of [0.15, 0.85]) add(new THREE.BoxGeometry(3, 0.8, w * 0.7), darkM, x0 - carLen * bx, 0.4, 0);
  }
  if (nose) {
    const n = add(new THREE.BoxGeometry(2.2, h - 1.4, w * 0.96), bodyM, 1.0, 0.9 + (h - 1.4) / 2, 0);
    n.rotation.z = -0.35;
    add(new THREE.BoxGeometry(0.1, 0.9, w * 0.7), darkM, 1.6, h * 0.62, 0);
  }
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.15, 0.3, 0.5), headM, nose ? 2.05 : 0.05, 1.4, s * w * 0.32);
  const tx = -cars * (carLen + gap) + gap;
  for (const s of [-1, 1]) add(new THREE.BoxGeometry(0.15, 0.3, 0.5), tailM, tx - 0.05, 1.4, s * w * 0.32);
  const merged = mergeByMaterial(g);
  merged.userData.length = cars * (carLen + gap);
  return merged;
}

// kit.crane, merged: mast as one draw call per material, top (slewing jib) separately.
export function mergedCrane(opts = {}) {
  const c = kit.crane(opts);
  const top = c.userData.top;
  c.remove(top);
  const mast = mergeByMaterial(c);
  const topM = mergeByMaterial(top);
  topM.position.copy(top.position);
  const g = new THREE.Group();
  g.add(mast, topM);
  // red aviation light on the apex
  const red = new THREE.Mesh(new THREE.SphereGeometry(0.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a1a).multiplyScalar(6) }));
  red.position.set(0, 8.2, 0);
  topM.add(red);
  g.userData = { top: topM, red };
  return g;
}

// Instanced cars (simple bodies) along a curve, moving: positions computed per frame from t.
export function carFleet(curve, { count = 40, speed = 0.02, lanes = [-1.8, 1.8], colors = [0xb8bcc4, 0x7a1f1f, 0x1f2f5a, 0xe8e8e8, 0x222222], seed = 5, scale = 1 } = {}) {
  const r = rng(seed);
  const geo = mergeGeometries([new THREE.BoxGeometry(4.2, 1.0, 1.8).translate(0, 0.75, 0), new THREE.BoxGeometry(2.4, 0.7, 1.6).translate(-0.3, 1.55, 0)]);
  const im = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: 0.35, metalness: 0.6 }), count);
  const ph = [];
  const ln = [];
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    ph.push(r());
    ln.push(lanes[Math.floor(r() * lanes.length)]);
    im.setColorAt(i, c.set(colors[Math.floor(r() * colors.length)]));
  }
  const f = {};
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const mb = new THREE.Matrix4();
  im.frustumCulled = false;
  im.userData.tick = (t) => {
    for (let i = 0; i < count; i++) {
      const u = (((ph[i] + t * speed * (0.9 + 0.2 * ph[i])) % 1) + 1) % 1;
      frameAt(curve, u, f);
      const p = f.p.clone().addScaledVector(f.s, ln[i]);
      mb.makeBasis(f.t, f.u, v3().crossVectors(f.t, f.u));
      q.setFromRotationMatrix(mb);
      m4.compose(p, q, v3(scale, scale, scale));
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}

export const lerpColor = (a, b, k, out = new THREE.Color()) => out.set(a).lerp(new THREE.Color(b), k);

// kit.buildingMaterial's lit-window shader on a cheaper Lambert base (for big instanced cities).
export function lambertBuilding(opts = {}) {
  const std = kit.buildingMaterial(opts);
  const m = new THREE.MeshLambertMaterial({ color: opts.color ?? 0x2a3240 });
  m.userData.uniforms = std.userData.uniforms;
  m.onBeforeCompile = std.onBeforeCompile;
  m.customProgramCacheKey = () => 'bldL' + (opts.seed ?? 1);
  return m;
}
