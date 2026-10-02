// "The forts of Maharashtra took engineering to another level — using mountains, massive stone walls,
// strategic planning and water systems for strength and survival. Engineering that worked with the
// terrain… not against it."
// A monsoon Sahyadri hill fort: flat-topped basalt mesas with sheer, terraced cliffs, dark walls that
// follow the cliff edge, round bastions, a zig-zag gateway, rock-cut tanks and the saffron Bhagwa flag.
// Line 1 is a montage (cliffs → wall → bastion → gate → tank → flag); line 2 rises into a high reveal
// where glowing contour lines draw over the terrain and the walls light up along them.
import { warpTerrain, mist, worldEmissive, rockGeo } from './_stone.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, fbm, mergeGeometries } = kit;

  // ---------------------------------------------------------------- sky + light
  const sk = kit.sky(env, { elevation: 26, azimuth: 235, turbidity: 4.5, rayleigh: 2.2, mie: 0.005, mieG: 0.86, sun: 3.6, sunColor: 0xfff0d6, shadow: 160, envIntensity: 0.8 });
  const sun = sk.light;
  sk.sky.visible = false;
  // painted monsoon sky: slate-blue zenith, misty horizon, a warm break around the sun
  const dome = new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sk.dir.clone() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main(){ float h = clamp(vD.y, 0.0, 1.0);
        vec3 zen = vec3(0.10, 0.20, 0.36); vec3 mid = vec3(0.30, 0.42, 0.55); vec3 hor = vec3(0.58, 0.64, 0.66);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.15, h)); c = mix(c, zen, smoothstep(0.15, 0.8, h));
        float s = max(dot(normalize(vD), uSun), 0.0);
        c += vec3(1.0, 0.85, 0.6) * (pow(s, 8.0) * 0.35 + pow(s, 200.0) * 3.0);
        gl_FragColor = vec4(c, 1.0); }`
  }));
  scene.add(dome);
  scene.add(new THREE.HemisphereLight(0xc7d6e6, 0x3a3833, 1.1));
  scene.fog = new THREE.FogExp2(0x8e9ea2, 0.00009);

  // ---------------------------------------------------------------- terrain: Deccan-trap mesas
  const TOP = 640;
  const GATE_TH = 0.95; // gate direction (radians)
  const Rm = (th, ph = 0) => 620 * (1 + 0.22 * Math.sin(2 * th + 0.6 + ph) + 0.12 * Math.sin(3 * th + 2.1 + ph * 1.7) + 0.06 * Math.sin(5 * th + 0.3 + ph * 2.3));
  const terr = (v, N) => (Math.floor(v * N) + smooth(v * N - Math.floor(v * N), 0.55, 1)) / N;
  const TANKS = [[-120, 80, 70, 46, 7], [190, -150, 42, 32, 6], [40, 230, 36, 36, 6]];
  const MESAS = [
    [0, 0, 1, TOP, 0],
    [2700, -1500, 0.8, 520, 1.3],
    [-2900, -2300, 1.1, 590, 2.6],
    [-200, -3900, 1.4, 620, 3.7],
    [3300, 1900, 0.75, 460, 4.4],
    [-3100, 1900, 0.9, 500, 5.2],
    [1200, 4200, 1.2, 540, 0.7]
  ];
  const angDiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
  function mesa(x, z, [cx, cz, sc, top, ph], main) {
    const dx = x - cx, dz = z - cz;
    const r = Math.hypot(dx, dz);
    const th = Math.atan2(dz, dx);
    const q = r / (Rm(th, ph) * sc);
    if (q > 3) return 0;
    const cliff = smooth(q, 0.962, 1.0);
    let lower = 0.46 * (1 - smooth(q, 1.0, 2.7));
    lower = terr(lower, 8);
    let h = top * (1 - cliff) + top * lower * cliff;
    if (main) {
      // the gate spur: a ridge with a gentler slope instead of a cliff
      const sp = Math.exp(-((angDiff(th, GATE_TH) / 0.16) ** 2));
      const ramp = top * (1 - 0.55 * smooth(q, 0.95, 1.9));
      h = Math.max(h, lerp(h, ramp, sp));
    }
    return h;
  }
  const H0 = (x, z) => {
    let h = 25 + fbm(x * 0.0007, z * 0.0007, 4) * 55 + fbm(x * 0.004, z * 0.004, 2) * 8;
    for (let i = 0; i < MESAS.length; i++) h = Math.max(h, mesa(x, z, MESAS[i], i === 0) + (i ? 0 : 0));
    return h;
  };
  const H = (x, z) => {
    let h = H0(x, z);
    if (h > TOP - 30 && Math.hypot(x, z) < 900) {
      h += fbm(x * 0.01, z * 0.01, 2) * 1.5;
      for (const [tx, tz, w, d, dep] of TANKS) {
        const k = Math.min(smooth(w / 2 - Math.abs(x - tx), -2, 3), smooth(d / 2 - Math.abs(z - tz), -2, 3));
        h -= k * dep;
      }
    }
    return h;
  };
  const C = {
    grass: new THREE.Color(0x5d7539), lush: new THREE.Color(0x44602e), forest: new THREE.Color(0x24431a),
    basalt: new THREE.Color(0x2c2a28), basalt2: new THREE.Color(0x45403a), moss: new THREE.Color(0x3f5a26), mud: new THREE.Color(0x6b5a3a)
  };
  const landMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 });
  const contour = { uRev: { value: -10 }, uCtr: { value: new THREE.Vector3(0, 0, 0) }, uGlow: { value: new THREE.Color(0xffc46a) }, uK: { value: 0 } };
  worldEmissive(landMat, contour, `
    float hh = (vWP.y + 17.0) / 40.0;
    float fw = max(fwidth(hh), 0.002);
    float f = abs(fract(hh) - 0.5);
    float ln = smoothstep(0.5 - fw * 1.3, 0.5, f) / (1.0 + fw * 10.0);
    ln *= step(40.0, vWP.y);
    float d = length(vWP.xz - uCtr.xz);
    float rev = 1.0 - smoothstep(uRev - 120.0, uRev, d);
    float front = exp(-pow((d - uRev) / 90.0, 2.0));
    totalEmissiveRadiance += uGlow * ln * rev * uK * (1.2 + front * 3.0);
  `, 'fortContour');
  const land = warpTerrain({
    size: 18000, seg: 360, warp: 0.2, height: H, mat: landMat,
    colorFn(c, y, slope, x, z) {
      const j = fbm(x * 0.01, z * 0.01, 3);
      const j2 = fbm(x * 0.003 + 5, z * 0.003, 2);
      c.copy(C.grass).lerp(C.lush, clamp(0.5 + j2 * 1.5));
      c.lerp(C.forest, clamp((slope - 0.06) * 5 + j * 0.4) * clamp(1.2 - y / 600));
      c.lerp(C.mud, clamp(j * 2 - 0.6) * 0.5);
      // sheer basalt faces with moss streaks
      const rock = clamp((slope - 0.42) * 4.5);
      c.lerp(C.basalt2, rock);
      c.lerp(C.basalt, clamp((slope - 0.62) * 4 + j * 0.3));
      c.lerp(C.moss, rock * clamp(0.3 + j * 0.8) * 0.5);
    }
  });
  land.castShadow = false;
  scene.add(land);

  // ---------------------------------------------------------------- materials
  // sheer basalt curtain along the main mesa's cliff line (layered Deccan-trap flows, columnar joints)
  const cliffTex = kit.canvasTex(512, 512, (g, w, h) => {
    const r = rng(71);
    g.fillStyle = '#3a3631';
    g.fillRect(0, 0, w, h);
    let y = 0;
    while (y < h) {
      const bh = 20 + r() * 60;
      const v = 40 + r() * 40;
      g.fillStyle = `rgb(${v + 8},${v + 4},${v})`;
      g.fillRect(0, y, w, bh);
      // columnar joints
      for (let x = 0; x < w; x += 6 + r() * 14) {
        g.fillStyle = `rgba(0,0,0,${0.15 + r() * 0.35})`;
        g.fillRect(x, y, 1 + r() * 2, bh);
      }
      g.fillStyle = 'rgba(15,12,10,0.8)';
      g.fillRect(0, y + bh - 3, w, 3);
      // moss / monsoon streaks
      for (let k = 0; k < 6; k++) {
        g.fillStyle = `rgba(70,95,40,${0.25 * r()})`;
        g.fillRect(r() * w, y, 4 + r() * 20, bh * (0.3 + r()));
      }
      y += bh;
    }
    for (let k = 0; k < 40; k++) {
      g.fillStyle = `rgba(20,18,16,${0.3 * r()})`;
      g.fillRect(r() * w, 0, 2 + r() * 6, h);
    }
  }, { repeat: [40, 2] });
  {
    const NC = 420, NR = 7;
    const pos = [], uv = [], idx = [];
    for (let i = 0; i <= NC; i++) {
      const th = (i / NC) * Math.PI * 2;
      const gateK = smooth(Math.abs(angDiff(th, GATE_TH)), 0.22, 0.32);
      for (let j = 0; j <= NR; j++) {
        const v = j / NR;
        const rr = Rm(th) * (0.982 + (kit.noise2(th * 40, v * 3) * 0.006) + v * 0.012);
        const yTop = TOP + 0.5, yBot = TOP * 0.42;
        const y = lerp(yTop, yBot, v);
        pos.push(Math.cos(th) * rr, lerp(yTop, y, gateK), Math.sin(th) * rr);
        uv.push(i / NC, 1 - v);
      }
    }
    for (let i = 0; i < NC; i++) for (let j = 0; j < NR; j++) {
      const a = i * (NR + 1) + j, b = (i + 1) * (NR + 1) + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
    const cg = new THREE.BufferGeometry();
    cg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    cg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    cg.setIndex(idx);
    cg.computeVertexNormals();
    const curtain = new THREE.Mesh(cg, new THREE.MeshStandardMaterial({ color: 0xd8d2c8, map: cliffTex, roughness: 0.95, side: THREE.DoubleSide }));
    curtain.receiveShadow = true;
    scene.add(curtain);
  }
  const basaltTex = kit.stoneTex({ base: '#7a736a', dark: '#3a3530', repeat: [8, 1], seed: 61 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, map: basaltTex, emissive: 0xffb24a, emissiveIntensity: 0 });
  const wallMat2 = new THREE.MeshStandardMaterial({ color: 0xf0ece4, roughness: 0.92, map: kit.stoneTex({ base: '#6f685f', dark: '#35302b', repeat: [3, 2], seed: 62 }), emissive: 0xffb24a, emissiveIntensity: 0 });

  // ---------------------------------------------------------------- walls along the cliff edge
  const ringPt = (th, k = 0.935) => {
    const r = Rm(th) * k;
    return v3(Math.cos(th) * r, 0, Math.sin(th) * r);
  };
  const NW = 220;
  const ring = [];
  for (let i = 0; i < NW; i++) {
    const th = (i / NW) * Math.PI * 2;
    const p = ringPt(th);
    p.y = H0(p.x, p.z);
    ring.push({ p, th });
  }
  const WALL_H = 8;
  const segs = [];
  const gateIdx = Math.round((GATE_TH / (Math.PI * 2)) * NW);
  for (let i = 0; i < NW; i++) {
    if (Math.abs(i - gateIdx) <= 0) continue;
    const a = ring[i].p, b = ring[(i + 1) % NW].p;
    segs.push([a, b]);
  }
  const m4 = new THREE.Matrix4();
  const q4 = new THREE.Quaternion();
  const wallIM = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), wallMat, segs.length);
  let merlonPos = [];
  segs.forEach(([a, b], i) => {
    const dx = b.x - a.x, dz = b.z - a.z;
    const L = Math.hypot(dx, dz);
    const yb = Math.min(a.y, b.y) - 4;
    const yt = Math.max(a.y, b.y) + WALL_H;
    q4.setFromAxisAngle(v3(0, 1, 0), -Math.atan2(dz, dx));
    m4.compose(v3((a.x + b.x) / 2, (yb + yt) / 2, (a.z + b.z) / 2), q4, v3(L + 1.2, yt - yb, 3.6));
    wallIM.setMatrixAt(i, m4);
    const n = Math.floor(L / 2.8);
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) / n;
      merlonPos.push([a.x + dx * t, yt + 0.8, a.z + dz * t, -Math.atan2(dz, dx)]);
    }
  });
  wallIM.castShadow = wallIM.receiveShadow = true;
  scene.add(wallIM);
  const merlons = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 1.6, 3.6), wallMat, merlonPos.length);
  merlonPos.forEach(([x, y, z, ry], i) => {
    q4.setFromAxisAngle(v3(0, 1, 0), ry);
    m4.compose(v3(x, y, z), q4, v3(1, 1, 1));
    merlons.setMatrixAt(i, m4);
  });
  merlons.castShadow = true;
  scene.add(merlons);
  // bastions (buruj)
  const bastions = [];
  for (let i = 4; i < NW; i += 11) {
    if (Math.abs(i - gateIdx) < 4) continue;
    const { th } = ring[i];
    const p = ringPt(th, 0.95);
    p.y = Math.max(H0(p.x, p.z), ring[i].p.y);
    bastions.push(p);
  }
  const gp = ring[gateIdx].p.clone();
  const gN = v3(Math.cos(GATE_TH), 0, Math.sin(GATE_TH));
  const gT = v3(-gN.z, 0, gN.x);
  // the two gate bastions
  const gb1 = gp.clone().addScaledVector(gT, 11).addScaledVector(gN, 3);
  const gb2 = gp.clone().addScaledVector(gT, -11).addScaledVector(gN, 3);
  gb1.y = gb2.y = gp.y;
  const bastionGeo = new THREE.CylinderGeometry(8.5, 10, 1, 28).translate(0, 0.5, 0);
  const bIM = new THREE.InstancedMesh(bastionGeo, wallMat2, bastions.length + 2);
  const bTopIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(9.2, 9.2, 1.4, 28), wallMat, bastions.length + 2);
  [...bastions, gb1, gb2].forEach((p, i) => {
    const big = i >= bastions.length;
    const hgt = big ? 17 : 13;
    m4.compose(v3(p.x, p.y - 8, p.z), q4.identity(), v3(big ? 1.15 : 1, hgt + 8, big ? 1.15 : 1));
    bIM.setMatrixAt(i, m4);
    m4.compose(v3(p.x, p.y + hgt + 0.7, p.z), q4.identity(), v3(big ? 1.15 : 1, 1, big ? 1.15 : 1));
    bTopIM.setMatrixAt(i, m4);
  });
  bIM.castShadow = bIM.receiveShadow = bTopIM.castShadow = true;
  scene.add(bIM, bTopIM);
  // bastion merlons ring
  {
    const pts = [];
    [...bastions, gb1, gb2].forEach((p, i) => {
      const big = i >= bastions.length;
      const hgt = big ? 17 : 13;
      const rr = big ? 10 : 8.8;
      for (let k = 0; k < 16; k++) {
        const a = (k / 16) * Math.PI * 2;
        pts.push([p.x + Math.cos(a) * rr, p.y + hgt + 2.2, p.z + Math.sin(a) * rr, -a]);
      }
    });
    const bm = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.8, 2.2), wallMat, pts.length);
    pts.forEach(([x, y, z, a], i) => {
      q4.setFromAxisAngle(v3(0, 1, 0), a);
      m4.compose(v3(x, y, z), q4, v3(1, 1, 1));
      bm.setMatrixAt(i, m4);
    });
    bm.castShadow = true;
    scene.add(bm);
  }
  // gate block with a pointed-arch doorway
  const gate = new THREE.Group();
  gate.position.copy(gp);
  gate.rotation.y = -Math.atan2(gN.z, gN.x);
  scene.add(gate);
  {
    const blk = new THREE.Mesh(new THREE.BoxGeometry(10, 18, 16), wallMat2);
    blk.position.set(0, 5, 0);
    blk.castShadow = blk.receiveShadow = true;
    gate.add(blk);
    const arch = new THREE.Shape();
    arch.moveTo(-2.8, 0);
    arch.lineTo(-2.8, 6.5);
    arch.quadraticCurveTo(-2.6, 9.4, 0, 10.6);
    arch.quadraticCurveTo(2.6, 9.4, 2.8, 6.5);
    arch.lineTo(2.8, 0);
    arch.closePath();
    const dark = new THREE.MeshStandardMaterial({ color: 0x0d0b09, roughness: 1 });
    const door = new THREE.Mesh(new THREE.ShapeGeometry(arch), dark);
    door.position.set(5.05, -4, 0);
    door.rotation.y = Math.PI / 2;
    gate.add(door);
    const frameG = new THREE.ExtrudeGeometry(arch, { depth: 0.6, bevelEnabled: false });
    const fr = new THREE.Mesh(frameG, wallMat);
    fr.scale.set(1.25, 1.12, 1);
    fr.position.set(5.0, -4.2, 0);
    fr.rotation.y = Math.PI / 2;
    gate.add(fr);
    const door2 = door.clone();
    door2.position.x = 5.7;
    gate.add(door2);
  }
  // zig-zag approach path up the spur (switchbacks with parapets)
  const pathPts = [];
  {
    const offs = [[4, 0], [24, -28], [50, 30], [78, -32], [108, 30], [140, -30], [174, 26], [212, -16]];
    for (const [n, t] of offs) {
      const p = gp.clone().addScaledVector(gN, n).addScaledVector(gT, t);
      p.y = H(p.x, p.z) + 1.2;
      pathPts.push(p);
    }
    const geos = [];
    const pgeos = [];
    for (let i = 0; i < pathPts.length - 1; i++) {
      const a = pathPts[i], b = pathPts[i + 1];
      const d = b.clone().sub(a);
      const L = d.length();
      let lift = 0;
      for (let k = 1; k < 8; k++) { const t = k / 8; const x = a.x + d.x * t, z = a.z + d.z * t; lift = Math.max(lift, H(x, z) + 1.2 - (a.y + d.y * t)); }
      const g = new THREE.BoxGeometry(L + 6, 2.4 + lift * 2, 8);
      const mm = new THREE.Matrix4().lookAt(a, b, v3(0, 1, 0));
      g.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      g.applyMatrix4(mm);
      g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      geos.push(g);
      const pg = new THREE.BoxGeometry(L + 6, 2.6, 1.2).translate(0, 2.2 + lift, 4.2);
      pg.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      pg.applyMatrix4(mm);
      pg.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
      pgeos.push(pg);
    }
    const path = new THREE.Mesh(mergeGeometries(geos), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.95, map: kit.stoneTex({ base: '#b8a68a', dark: '#6e604c', repeat: [4, 1], seed: 63 }) }));
    path.receiveShadow = path.castShadow = true;
    scene.add(path);
    const par = new THREE.Mesh(mergeGeometries(pgeos), wallMat);
    par.castShadow = par.receiveShadow = true;
    scene.add(par);
  }

  // ---------------------------------------------------------------- rock-cut tanks
  const waterN = kit.waterNormals();
  waterN.repeat.set(14, 14);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x3d5552, metalness: 0.92, roughness: 0.06, normalMap: waterN, normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 1.3 });
  const tankStone = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, map: kit.stoneTex({ base: '#8a8274', dark: '#4a443c', repeat: [6, 1], seed: 64 }) });
  const tankTops = [];
  for (const [tx, tz, w, d, dep] of TANKS) {
    const ty = H0(tx, tz);
    tankTops.push(v3(tx, ty, tz));
    const wtr = new THREE.Mesh(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), waterMat);
    wtr.position.set(tx, ty - dep * 0.55, tz);
    wtr.receiveShadow = true;
    scene.add(wtr);
    // stepped stone rim
    const g = [];
    for (let s = 0; s < 4; s++) {
      const ww = w + 2 - s * 1.6, dd = d + 2 - s * 1.6, yy = ty - s * 1.1;
      g.push(new THREE.BoxGeometry(ww, 1.1, 1.4).translate(0, yy - 0.5, dd / 2), new THREE.BoxGeometry(ww, 1.1, 1.4).translate(0, yy - 0.5, -dd / 2));
      g.push(new THREE.BoxGeometry(1.4, 1.1, dd).translate(ww / 2, yy - 0.5, 0), new THREE.BoxGeometry(1.4, 1.1, dd).translate(-ww / 2, yy - 0.5, 0));
    }
    const rim = new THREE.Mesh(mergeGeometries(g), tankStone);
    rim.position.set(tx, 0, tz);
    rim.castShadow = rim.receiveShadow = true;
    scene.add(rim);
  }

  // ---------------------------------------------------------------- ruins, temple, flag on the summit
  {
    const r = rng(8);
    const N = 70;
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), wallMat2, N);
    let n = 0;
    while (n < N) {
      const x = (r() - 0.5) * 700, z = (r() - 0.5) * 600;
      const th = Math.atan2(z, x);
      if (Math.hypot(x, z) > Rm(th) * 0.8) continue;
      if (TANKS.some(([tx, tz, w, d]) => Math.abs(x - tx) < w / 2 + 8 && Math.abs(z - tz) < d / 2 + 8)) continue;
      const long = r() < 0.5;
      q4.setFromAxisAngle(v3(0, 1, 0), r() < 0.5 ? 0 : Math.PI / 2);
      m4.compose(v3(x, H0(x, z) - 0.5, z), q4, v3(long ? 14 + r() * 20 : 2 + r() * 3, 2 + r() * 6, long ? 1.6 : 2 + r() * 3));
      im.setMatrixAt(n++, m4);
    }
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
    const sh = kit.shikhara({ height: 11, base: 3.6, layers: 14, mat: wallMat2, capMat: kit.goldMaterial(), rathas: 1 });
    sh.position.set(-60, H0(-60, -130) + 4, -130);
    scene.add(sh);
    const base = kit.box(10, 4, 10, wallMat2, -60, H0(-60, -130) + 2, -130);
    scene.add(base);
  }
  const FLAG_P = v3(70, 0, -40);
  FLAG_P.y = H0(FLAG_P.x, FLAG_P.z);
  {
    const plinth = kit.box(9, 4, 9, wallMat2, FLAG_P.x, FLAG_P.y + 1.5, FLAG_P.z);
    scene.add(plinth);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.22, 18, 10), new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.6 }));
    pole.position.set(FLAG_P.x, FLAG_P.y + 3.5 + 9, FLAG_P.z);
    pole.castShadow = true;
    scene.add(pole);
  }
  // Bhagwa: saffron double pennant (alpha-cut cloth), vertex animated
  const FW = 9, FH = 7;
  const flagGeo = new THREE.PlaneGeometry(FW, FH, 24, 14).translate(FW / 2, 0, 0);
  const flagTex = kit.canvasTex(256, 200, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(w, h * 0.3);
    g.lineTo(w * 0.42, h * 0.5);
    g.lineTo(w, h * 0.78);
    g.lineTo(0, h);
    g.closePath();
    g.fill();
  });
  flagTex.wrapS = flagTex.wrapT = THREE.ClampToEdgeWrapping;
  const flagBase = flagGeo.attributes.position.array.slice();
  const flag = new THREE.Mesh(flagGeo, new THREE.MeshStandardMaterial({ color: 0xff7410, roughness: 0.75, side: THREE.DoubleSide, emissive: 0xff5a00, emissiveIntensity: 0.35, alphaMap: flagTex, alphaTest: 0.5 }));
  flag.position.set(FLAG_P.x, FLAG_P.y + 3.5 + 18 - FH / 2 - 0.3, FLAG_P.z);
  flag.rotation.y = 2.4;
  flag.castShadow = true;
  scene.add(flag);
  const tickFlag = (t) => {
    const p = flagGeo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = flagBase[i * 3], y = flagBase[i * 3 + 1];
      const k = x / FW;
      p.setZ(i, Math.sin(x * 0.9 - t * 8 + y * 0.35) * 0.9 * k + Math.sin(x * 2.1 - t * 13) * 0.18 * k);
      p.setY(i, y + Math.sin(x * 0.7 - t * 6) * 0.25 * k);
    }
    p.needsUpdate = true;
    flagGeo.computeVertexNormals();
  };

  // ---------------------------------------------------------------- forest on the slopes
  {
    const r = rng(19);
    const pos = [];
    let tries = 0;
    while (pos.length < 2600 && tries < 60000) {
      tries++;
      const x = (r() - 0.5) * 7000, z = (r() - 0.5) * 7000;
      const h = H(x, z);
      const e = 6;
      const sl = Math.hypot(H(x + e, z) - H(x - e, z), H(x, z + e) - H(x, z - e)) / (2 * e);
      if (sl > 0.9 || h > 560 || h < 15) continue;
      if (Math.hypot(x, z) < 700 && h > TOP - 40) continue;
      pos.push([x, h - 0.5, z]);
    }
    const f = kit.forest(pos, { scale: [3.5, 6.5], seed: 4, leaf: 0x2f5f1e, bark: 0x3a2a1c });
    scene.add(f);
  }
  // ---------------------------------------------------------------- monsoon waterfalls off the cliffs
  const fallTex = kit.canvasTex(64, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const r = rng(5);
    for (let i = 0; i < 90; i++) {
      const x = r() * w;
      const a = 0.15 + r() * 0.5;
      g.fillStyle = `rgba(255,255,255,${a})`;
      g.fillRect(x, r() * h, 1 + r() * 2.5, 20 + r() * 90);
    }
  });
  fallTex.repeat.set(1, 2);
  const fallMat = new THREE.MeshBasicMaterial({ map: fallTex, color: 0xe8f0f0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide });
  const falls = [];
  for (const th of [2.2, 3.5, 4.4, 5.6, 0.25]) {
    const p = ringPt(th, 0.99);
    const n = v3(Math.cos(th), 0, Math.sin(th));
    const topY = TOP;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(9, 240, 1, 1).translate(0, -120, 0), fallMat);
    fl.position.set(p.x + n.x * 14, topY + 4, p.z + n.z * 14);
    fl.lookAt(fl.position.clone().add(n));
    fl.rotation.x -= 0.05;
    scene.add(fl);
    falls.push(fl);
  }

  // ---------------------------------------------------------------- clouds, mist, god rays
  const r3 = rng(23);
  const lowMist = [];
  for (let i = 0; i < 26; i++) {
    const th = r3() * Math.PI * 2;
    const rr = 750 + r3() * 1400;
    lowMist.push({ x: Math.cos(th) * rr, y: 330 + r3() * 250, z: Math.sin(th) * rr, s: 260 + r3() * 380, o: 0.6 + r3() * 0.4, ph: r3() * 6 });
  }
  const mists = mist(lowMist, { color: 0xf2f5f2, opacity: 0.4, seed: 31 });
  scene.add(mists);
  const highC = [];
  for (let i = 0; i < 22; i++) {
    highC.push({ x: (r3() - 0.5) * 9000, y: 2700 + r3() * 400, z: (r3() - 0.5) * 9000 - 1500, s: 1400 + r3() * 1600, o: 0.8, ar: 2.6 });
  }
  const clouds = mist(highC, { color: 0xc8d0d4, opacity: 0.6, seed: 35 });
  scene.add(clouds);
  const rays = [];
  for (let i = 0; i < 3; i++) {
    const s = kit.lightShaft({ radius: 90 + i * 30, length: 2600, color: 0xfff0c8, opacity: 0.0 });
    const aim = v3((i - 1) * 300, TOP, (i % 2) * 300 - 150);
    s.position.copy(aim).addScaledVector(sk.dir, 2600);
    s.quaternion.setFromUnitVectors(v3(0, -1, 0), sk.dir.clone().negate());
    scene.add(s);
    rays.push(s);
  }
  // rain streaks near the camera (light monsoon drizzle)
  const RAIN_BOX = 70;
  const rain = kit.particles({ count: 2500, box: [RAIN_BOX, RAIN_BOX, RAIN_BOX], size: 0.18, color: '#dfe8ee', opacity: 0.55, additive: true, seed: 6 });
  scene.add(rain);

  // ---------------------------------------------------------------- camera beats
  const L = (a, b, t) => a.clone().lerp(b, t);
  const look = (p, t, fov) => {
    camera.position.copy(p);
    camera.lookAt(t);
    camera.fov = fov;
  };
  // helpers for beat framings
  const cliffTh = 3.44;
  const cP = ringPt(cliffTh, 1.0);
  const cN = v3(Math.cos(cliffTh), 0, Math.sin(cliffTh));
  const cT = v3(-cN.z, 0, cN.x);
  const wallTh = 4.0;
  const wA = ringPt(wallTh, 0.935); wA.y = H0(wA.x, wA.z);
  const wN = v3(Math.cos(wallTh), 0, Math.sin(wallTh));
  const wT = v3(-wN.z, 0, wN.x);
  const bas = bastions[Math.floor(bastions.length * 0.62)];
  const bN = v3(bas.x, 0, bas.z).normalize();
  const tk = tankTops[0];
  const aerial = kit.rig(
    [[-2600, 700, 2300], [-1800, 620, 1700], [-1150, 720, 1150], [-640, 790, 760]],
    [[0, 380, 0], [0, 480, 0], [0, 560, 0], [0, 600, 0]],
    { tension: 0.4 }
  );
  const reveal = kit.rig(
    [[FLAG_P.x + 60, FLAG_P.y + 40, FLAG_P.z + 110], [400, 1000, 1000], [700, 1600, 1600], [800, 1900, 2000]],
    [[FLAG_P.x, FLAG_P.y + 20, FLAG_P.z], [0, 550, 0], [0, 450, -100], [0, 380, -200]],
    { tension: 0.4 }
  );
  const tmp = v3(), tmp2 = v3();

  const B = { aerialEnd: 4.45, cliff: 6.0, wall: 7.1, bast: 7.9, gate: 8.75, tank: 10.3, flag: 12.1 };

  return {
    bloom: { strength: 0.5, radius: 0.55, threshold: 0.88 },
    exposure: 0.72,
    grade: { lift: 0x081210, gain: 0xfff2dc, contrast: 1.14, sat: 1.12, vig: 0.58 },
    update(lt, I) {
      tickFlag(lt);
      fallTex.offset.y = -lt * 1.6;
      waterN.offset.set(lt * 0.02, lt * 0.013);
      // ---------------- camera beats
      let beat = 'aerial';
      if (lt < B.aerialEnd) {
        const u = ease.inOut(seg(lt, 0, B.aerialEnd + 0.4));
        aerial(camera, u);
        camera.fov = 38;
      } else if (lt < B.cliff) {
        beat = 'cliff';
        // low against the sheer face, craning up the cliff past the waterfall
        const u = seg(lt, B.aerialEnd, B.cliff);
        tmp.copy(cP).addScaledVector(cN, lerp(240, 200, u)).addScaledVector(cT, lerp(-120, -40, u));
        tmp.y = H(tmp.x, tmp.z) + lerp(20, 90, ease.out(u));
        tmp2.copy(cP).addScaledVector(cT, 40);
        tmp2.y = lerp(TOP - 170, TOP - 40, u);
        look(tmp, tmp2, 50);
      } else if (lt < B.wall) {
        beat = 'wall';
        const u = seg(lt, B.cliff, B.wall);
        tmp.copy(wA).addScaledVector(wN, 14).addScaledVector(wT, lerp(-80, -25, u)).setY(wA.y + lerp(5, 12, u));
        tmp2.copy(wA).addScaledVector(wT, lerp(40, 90, u)).setY(wA.y + 5);
        look(tmp, tmp2, 40);
      } else if (lt < B.bast) {
        beat = 'bastion';
        const u = seg(lt, B.wall, B.bast);
        const a = Math.atan2(bN.z, bN.x) + lerp(-0.8, -0.15, u);
        tmp.set(bas.x + Math.cos(a) * 42, bas.y + lerp(1, 7, u), bas.z + Math.sin(a) * 42);
        tmp2.set(bas.x, bas.y + 11, bas.z);
        look(tmp, tmp2, 42);
      } else if (lt < B.gate) {
        beat = 'gate';
        const u = seg(lt, B.bast, B.gate);
        const mid = pathPts[3];
        tmp.copy(mid).addScaledVector(gN, lerp(150, 110, u)).addScaledVector(gT, lerp(-130, -90, u));
        tmp.y = mid.y + lerp(120, 95, u);
        tmp2.copy(gp).addScaledVector(gN, 50).setY(lerp(mid.y, gp.y, 0.6));
        look(tmp, tmp2, 44);
      } else if (lt < B.tank) {
        beat = 'tank';
        const u = seg(lt, B.gate, B.tank);
        tmp.set(tk.x + lerp(-58, -30, u), tk.y + lerp(9, 5, u), tk.z + lerp(34, 22, u));
        tmp2.set(tk.x + 70, tk.y - 4, tk.z - 40);
        look(tmp, tmp2, 46);
      } else if (lt < B.flag) {
        beat = 'flag';
        const u = seg(lt, B.tank, B.flag);
        const a = Math.atan2(-sk.dir.z, -sk.dir.x) + lerp(-0.5, -0.1, u);
        tmp.set(FLAG_P.x + Math.cos(a) * lerp(30, 22, u), FLAG_P.y + 3 + u * 2, FLAG_P.z + Math.sin(a) * lerp(30, 22, u));
        tmp2.set(FLAG_P.x, FLAG_P.y + 17, FLAG_P.z);
        look(tmp, tmp2, 42);
      } else {
        beat = 'reveal';
        const u = ease.inOut(seg(lt, B.flag, I.dur + 0.3));
        reveal(camera, u);
        camera.fov = lerp(42, 40, u);
      }
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, beat === 'aerial' || beat === 'reveal' ? 0.0015 : 0.003, 1.5);

      // ---------------- shadow camera follows the action
      const focus = beat === 'aerial' || beat === 'reveal' ? v3(0, TOP, 0) : beat === 'cliff' ? cP : beat === 'wall' ? wA : beat === 'bastion' ? bas : beat === 'gate' ? gp : beat === 'tank' ? tk : FLAG_P;
      const ext = beat === 'aerial' || beat === 'reveal' ? 800 : 160;
      sun.target.position.copy(focus);
      sun.position.copy(focus).addScaledVector(sk.dir, 1500);
      const sc = sun.shadow.camera;
      if (sc.right !== ext) {
        sc.left = sc.bottom = -ext;
        sc.right = sc.top = ext;
        sc.far = 4000;
        sc.updateProjectionMatrix();
      }
      sun.target.updateMatrixWorld();

      // ---------------- atmosphere
      mists.visible = beat === 'aerial' || beat === 'reveal';
      mists.children.forEach((s) => {
        const d = s.userData;
        s.position.x = d.x + lt * 18 + Math.sin(lt * 0.2 + d.ph) * 30;
        s.position.z = d.z + lt * 6;
      });
      const rayK = 0.012 + 0.02 * smooth(lt, B.tank - 0.5, B.flag) + 0.01 * Math.sin(lt * 0.9) ** 2;
      rays.forEach((r, i) => (r.material.uniforms.uOpacity.value = rayK * (0.6 + 0.4 * Math.sin(i * 1.7 + lt * 0.5))));
      const cp = camera.position;
      rain.position.copy(cp);
      rain.visible = beat !== 'reveal' && beat !== 'aerial';
      if (rain.visible) {
        rain.userData.animate(lt, (i, t, x, y, z, o) => {
          o[0] = kit.wrap(x - cp.x + t * 3, RAIN_BOX);
          o[1] = kit.wrap(y - t * 28 - cp.y, RAIN_BOX);
          o[2] = kit.wrap(z - cp.z, RAIN_BOX);
          if (o[0] * o[0] + o[1] * o[1] + o[2] * o[2] < 16) o[1] += 200;
        });
      }

      // ---------------- contour lines + glowing walls (line 2)
      const L2 = I.line(2);
      const cr = seg(lt, L2 - 0.3, L2 + 3.2);
      contour.uK.value = smooth(lt, L2 - 0.4, L2 + 0.2);
      contour.uRev.value = lerp(0, 4200, ease.inOut(cr));
      const wk = smooth(lt, L2 + 0.6, L2 + 1.6);
      wallMat.emissiveIntensity = wk * 0.9;
      wallMat2.emissiveIntensity = wk * 0.5;
    },
    overlay(g, lt, I, { W, H: PH, ui }) {
      ui.label(g, lt, { title: 'FORTS OF MAHARASHTRA', sub: 'Sahyadri ranges · 17th century', at: 0.9, dur: 3.3 });
      const tags = [
        [B.aerialEnd, B.cliff, 'SHEER BASALT CLIFFS'],
        [B.cliff, B.wall, 'MASSIVE STONE WALLS'],
        [B.wall, B.bast, 'BURUJ · BASTION'],
        [B.bast, B.gate, 'ZIG-ZAG GATEWAY'],
        [B.gate, B.tank, 'ROCK-CUT WATER TANK'],
        [B.tank, B.flag, 'STRENGTH · SURVIVAL']
      ];
      for (const [a, b, text] of tags) {
        if (lt < a || lt > b) continue;
        const k = clamp(Math.min(seg(lt, a, a + 0.15), 1 - seg(lt, b - 0.12, b)));
        g.save();
        g.globalAlpha = k;
        g.fillStyle = '#f3c86a';
        g.fillRect(110, 92, 46 * ease.outExpo(seg(lt, a, a + 0.5)), 3);
        g.restore();
        ui.caption(g, lt, { text, at: a, dur: b - a - 0.2, x: 110, y: 122, size: 26, align: 'left', spacing: 8, color: '#fff3dc', glow: 'rgba(0,0,0,0.85)' });
      }
      const L2 = I.line(2);
      ui.caption(g, lt, { text: 'WALLS THAT FOLLOW THE CONTOURS', at: L2 + 1.2, dur: I.dur - L2 - 1.6, x: W / 2, y: 110, size: 30, spacing: 10, color: '#ffe7b8', glow: 'rgba(255,170,60,0.9)' });
    }
  };
}
