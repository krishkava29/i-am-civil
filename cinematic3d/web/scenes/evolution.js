// "Centuries passed. Stone became brick. Timber gave way to steel. And concrete transformed the way we build."
// A materials time-lapse on a turntable plinth in a dark studio: a rough stone block weathers under a
// sweeping time-lapse light, shatters and re-forms as a brick wall; a timber beam is converted into a
// chrome steel I-beam by a white-hot seam throwing sparks; a rebar cage rises, concrete pours into the
// formwork and a column-and-slab frame grows around it.
import { rockGeo } from './_stone.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, mergeGeometries } = kit;

  scene.background = new THREE.Color(0x040405);
  scene.fog = new THREE.FogExp2(0x060607, 0.018);
  kit.studioEnv(env, 0.45);

  // ---------------------------------------------------------------- studio: floor, cyclorama, plinth
  const floor = new THREE.Mesh(new THREE.CircleGeometry(80, 64).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0d0d0f, roughness: 0.32, metalness: 0.2 }));
  floor.receiveShadow = true;
  scene.add(floor);
  const plinth = new THREE.Group();
  scene.add(plinth);
  const plMat = new THREE.MeshStandardMaterial({ color: 0x1a1a1d, roughness: 0.35, metalness: 0.8 });
  const p1 = new THREE.Mesh(new THREE.CylinderGeometry(3.6, 3.8, 0.5, 72), plMat);
  p1.position.y = 0.25;
  const p2 = new THREE.Mesh(new THREE.CylinderGeometry(3.3, 3.3, 0.18, 72), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.5, metalness: 0.6 }));
  p2.position.y = 0.59;
  p1.receiveShadow = p2.receiveShadow = true;
  p1.castShadow = true;
  plinth.add(p1, p2);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb85c).multiplyScalar(3) });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(3.62, 0.025, 8, 160), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.5;
  plinth.add(ring);
  // tick marks on the turntable rim (show rotation)
  {
    const g = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      g.push(new THREE.BoxGeometry(0.03, 0.01, i % 4 ? 0.12 : 0.3).translate(0, 0, 3.15).applyMatrix4(new THREE.Matrix4().makeRotationY(a)));
    }
    const t = new THREE.Mesh(mergeGeometries(g), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd08a).multiplyScalar(1.5) }));
    t.position.y = 0.69;
    plinth.add(t);
  }
  const TABLE_Y = 0.68;
  const table = new THREE.Group(); // rotating turntable contents
  table.position.y = TABLE_Y;
  scene.add(table);

  // ---------------------------------------------------------------- lights
  const key = new THREE.SpotLight(0xffe2b8, 900, 40, 0.42, 0.5, 2);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.position.set(4, 11, 5);
  key.target.position.set(0, 1, 0);
  scene.add(key, key.target);
  const rimA = new THREE.SpotLight(0x5fb8ff, 700, 40, 0.5, 0.6, 2);
  rimA.position.set(-7, 6, -6);
  rimA.target.position.set(0, 1.2, 0);
  const rimB = new THREE.SpotLight(0xff9a4a, 600, 40, 0.5, 0.6, 2);
  rimB.position.set(7, 4, -5);
  rimB.target.position.set(0, 1.2, 0);
  scene.add(rimA, rimA.target, rimB, rimB.target);
  scene.add(new THREE.AmbientLight(0x202028, 0.6));
  const hot = new THREE.PointLight(0xff8a2a, 0, 12, 2);
  scene.add(hot);
  // volumetric shafts
  const shaftK = kit.lightShaft({ radius: 4.6, length: 13, color: 0xffe0b0, opacity: 0.09 });
  scene.add(shaftK);
  const shaftA = kit.lightShaft({ radius: 3.5, length: 11, color: 0x6fbfff, opacity: 0.05 });
  const shaftB = kit.lightShaft({ radius: 3.5, length: 11, color: 0xffa060, opacity: 0.05 });
  const aim = (s, from, to) => {
    s.position.copy(from);
    s.quaternion.setFromUnitVectors(v3(0, -1, 0), to.clone().sub(from).normalize());
    s.scale.set(1, from.distanceTo(to) / 11 * 1.1, 1);
  };
  aim(shaftA, rimA.position, v3(0, 0, 0));
  aim(shaftB, rimB.position, v3(0, 0, 0));
  scene.add(shaftA, shaftB);
  const dust = kit.particles({ count: 1600, box: [9, 7, 9], center: [0, 3.5, 0], size: 0.035, color: '#ffe6c0', opacity: 0.8, seed: 3 });
  scene.add(dust);

  // ---------------------------------------------------------------- 1. stone block (chunks) -> 2. bricks
  const NX = 4, NY = 7, NZ = 2;
  const N = NX * NY * NZ; // 56
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xb8ad9a, roughness: 0.95, map: kit.stoneTex({ base: '#a59c8c', dark: '#5e574c', blocks: false, seed: 81 }), emissive: 0xff7a2a, emissiveIntensity: 0 });
  const chunkGeo = (() => {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const n = kit.noise3(x * 2.1 + 3, y * 2.1, z * 2.1) * 0.07;
      p.setXYZ(i, x * (1 + n), y * (1 + n), z * (1 + n));
    }
    g.computeVertexNormals();
    return g;
  })();
  const chunks = new THREE.InstancedMesh(chunkGeo, stoneMat, N);
  chunks.castShadow = chunks.receiveShadow = true;
  chunks.frustumCulled = false;
  table.add(chunks);
  const brickTex = kit.noiseTex({ size: 128, scale: 10, lo: 0.75, hi: 1.05, tint: [1, 0.86, 0.78] });
  const brickMat = new THREE.MeshStandardMaterial({ color: 0x9c4426, roughness: 0.85, map: brickTex, emissive: 0xff8a3a, emissiveIntensity: 0 });
  const BW = 0.6, BH = 0.27, BD = 0.29, GAP = 0.035;
  const bricks = new THREE.InstancedMesh(new THREE.BoxGeometry(BW, BH, BD), brickMat, N);
  bricks.castShadow = bricks.receiveShadow = true;
  bricks.frustumCulled = false;
  table.add(bricks);
  const mortar = new THREE.Mesh(new THREE.BoxGeometry(8 * (BW + GAP) - 0.02, 7 * (BH + GAP) - 0.04, BD * 0.8), new THREE.MeshStandardMaterial({ color: 0x8c8478, roughness: 1 }));
  mortar.position.set(0, (7 * (BH + GAP)) / 2, 0);
  table.add(mortar);
  const r = rng(12);
  const C = []; // per-piece data
  const BLOCK = { w: 2.3, h: 2.5, d: 1.25 };
  for (let i = 0; i < N; i++) {
    const ix = i % NX, iy = Math.floor(i / NX) % NY, iz = Math.floor(i / (NX * NY));
    const home = v3(((ix + 0.5) / NX - 0.5) * BLOCK.w, ((iy + 0.5) / NY) * BLOCK.h, ((iz + 0.5) / NZ - 0.5) * BLOCK.d);
    const sc = v3(BLOCK.w / NX * 1.03, BLOCK.h / NY * 1.03, BLOCK.d / NZ * 1.03);
    // brick slot: 8 per course, 7 courses, running bond (odd courses shifted)
    const row = Math.floor(i / 8), col = i % 8;
    const off = row % 2 ? (BW + GAP) / 2 : 0;
    const bx = (col - 3.5) * (BW + GAP) + off - (row % 2 ? (BW + GAP) / 4 : -(BW + GAP) / 4) * 0;
    const slot = v3(Math.max(-2.45, Math.min(2.45, bx)), row * (BH + GAP) + BH / 2 + 0.02, 0);
    const dir = home.clone().setY(home.y - 0.9).normalize();
    C.push({ home, sc, slot, dir, spin: v3(r() * 6 - 3, r() * 6 - 3, r() * 6 - 3), delay: r() * 0.25, rot: new THREE.Euler((r() - 0.5) * 0.06, (r() - 0.5) * 0.06, (r() - 0.5) * 0.06), edge: Math.max(Math.abs(ix - 1.5) / 1.5, (iy === NY - 1 ? 1 : 0)) });
  }
  // chips / dust shed by weathering
  const chips = kit.particles({ count: 500, box: [1, 1, 1], center: [0, 0, 0], size: 0.05, color: '#d8ccb4', opacity: 0.9, additive: false, seed: 7 });
  table.add(chips);

  // ---------------------------------------------------------------- 3. timber beam -> steel I-beam
  const BEAM_L = 5.6, BEAM_Y = 1.45;
  const woodTex = kit.canvasTex(512, 128, (g, w, h) => {
    const rr = rng(5);
    g.fillStyle = '#8a5a32';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) {
      const y = rr() * h;
      g.strokeStyle = `rgba(${60 + rr() * 40},${35 + rr() * 20},${15},${0.3 + rr() * 0.4})`;
      g.lineWidth = 1 + rr() * 2.5;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 16) g.lineTo(x, y + Math.sin(x * 0.02 + i) * 3 + kit.noise2(x * 0.01, i) * 4);
      g.stroke();
    }
    for (let k = 0; k < 4; k++) {
      const x = rr() * w, y = rr() * h;
      g.fillStyle = 'rgba(50,28,12,0.7)';
      g.beginPath();
      g.ellipse(x, y, 10 + rr() * 8, 5 + rr() * 3, 0, 0, Math.PI * 2);
      g.fill();
    }
  });
  const seam = { uSeam: { value: -10 } };
  const clipMat = (mat, keep, glow) => {
    mat.onBeforeCompile = (sh) => {
      sh.uniforms.uSeam = seam.uSeam;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying float vWX;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWX = (modelMatrix * vec4(transformed, 1.0)).x;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vWX; uniform float uSeam;')
        .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n if (${keep === 'left' ? 'vWX > uSeam' : 'vWX < uSeam'}) discard;`)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n' + (glow ? 'float dd = uSeam - vWX; totalEmissiveRadiance += vec3(1.0, 0.42, 0.08) * (exp(-dd * 1.8) * 2.2 + exp(-dd * 10.0) * 6.0);' : 'float dd = vWX - uSeam; totalEmissiveRadiance += vec3(1.0, 0.35, 0.05) * exp(-dd * 7.0) * 4.0;'));
    };
    mat.customProgramCacheKey = () => 'seam' + keep;
    return mat;
  };
  const timberMat = clipMat(new THREE.MeshStandardMaterial({ color: 0xffffff, map: woodTex, roughness: 0.75 }), 'right', false);
  const steelMat = clipMat(kit.chromeMaterial({ roughness: 0.18, color: 0xd6dde6 }), 'left', true);
  const beamG = new THREE.Group();
  table.add(beamG);
  const timber = new THREE.Mesh(new THREE.BoxGeometry(BEAM_L, 0.5, 0.32), timberMat);
  timber.castShadow = timber.receiveShadow = true;
  beamG.add(timber);
  const ish = new THREE.Shape();
  {
    const fw = 0.34, fh = 0.06, wt = 0.045, hh = 0.5;
    ish.moveTo(-fw / 2, -hh / 2);
    ish.lineTo(fw / 2, -hh / 2);
    ish.lineTo(fw / 2, -hh / 2 + fh);
    ish.lineTo(wt / 2, -hh / 2 + fh);
    ish.lineTo(wt / 2, hh / 2 - fh);
    ish.lineTo(fw / 2, hh / 2 - fh);
    ish.lineTo(fw / 2, hh / 2);
    ish.lineTo(-fw / 2, hh / 2);
    ish.lineTo(-fw / 2, hh / 2 - fh);
    ish.lineTo(-wt / 2, hh / 2 - fh);
    ish.lineTo(-wt / 2, -hh / 2 + fh);
    ish.lineTo(-fw / 2, -hh / 2 + fh);
    ish.closePath();
  }
  const ibeamGeo = new THREE.ExtrudeGeometry(ish, { depth: BEAM_L, bevelEnabled: false });
  ibeamGeo.translate(0, 0, -BEAM_L / 2);
  ibeamGeo.rotateY(Math.PI / 2);
  const steel = new THREE.Mesh(ibeamGeo, steelMat);
  steel.castShadow = steel.receiveShadow = true;
  beamG.add(steel);
  // trestles under the beam
  const trestleMat = new THREE.MeshStandardMaterial({ color: 0x2b2b2f, roughness: 0.5, metalness: 0.7 });
  const trestles = new THREE.Group();
  for (const x of [-2.1, 2.1]) {
    const t = kit.box(0.5, BEAM_Y - 0.25, 0.7, trestleMat, x, (BEAM_Y - 0.25) / 2, 0);
    trestles.add(t);
  }
  table.add(trestles);
  // seam: white-hot disc + sparks
  const seamGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#ffb060', 0.2), color: new THREE.Color(1, 0.75, 0.45).multiplyScalar(4), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  seamGlow.scale.set(1.6, 1.6, 1);
  scene.add(seamGlow);
  const sparks = kit.particles({ count: 900, box: [1, 1, 1], center: [0, 0, 0], size: 0.06, color: '#ffc070', opacity: 1, seed: 21 });
  sparks.material.color = new THREE.Color(2.5, 1.6, 0.8);
  scene.add(sparks);
  const sr = rng(33);
  const SP = Array.from({ length: 900 }, () => ({ ph: sr(), vx: (sr() - 0.5) * 3, vy: 1 + sr() * 3.5, vz: (sr() - 0.5) * 3 + 1.2, life: 0.35 + sr() * 0.5 }));

  // ---------------------------------------------------------------- 4. rebar cage, formwork, concrete pour, frame
  const conc = new THREE.Group();
  table.add(conc);
  const COL_H = 3.2, CW = 0.9;
  const rebarMat = new THREE.MeshStandardMaterial({ color: 0x6a4a3a, roughness: 0.55, metalness: 0.8 });
  const rebarGeos = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]]) {
    rebarGeos.push(new THREE.CylinderGeometry(0.028, 0.028, COL_H + 0.6, 6).translate(x * (CW / 2 - 0.08), (COL_H + 0.6) / 2, z * (CW / 2 - 0.08)));
  }
  for (let y = 0.15; y < COL_H + 0.4; y += 0.22) {
    const s = CW - 0.12;
    rebarGeos.push(new THREE.BoxGeometry(s, 0.02, 0.02).translate(0, y, s / 2), new THREE.BoxGeometry(s, 0.02, 0.02).translate(0, y, -s / 2));
    rebarGeos.push(new THREE.BoxGeometry(0.02, 0.02, s).translate(s / 2, y, 0), new THREE.BoxGeometry(0.02, 0.02, s).translate(-s / 2, y, 0));
  }
  const cage = new THREE.Mesh(mergeGeometries(rebarGeos), rebarMat);
  cage.castShadow = true;
  conc.add(cage);
  const plyTex = kit.noiseTex({ size: 128, scale: 5, lo: 0.8, hi: 1.0, tint: [1, 0.85, 0.6] });
  const plyMat = new THREE.MeshStandardMaterial({ color: 0xa88a62, roughness: 0.8, map: plyTex });
  const panels = [];
  for (let k = 0; k < 4; k++) {
    const a = (k * Math.PI) / 2;
    const p = new THREE.Mesh(new THREE.BoxGeometry(CW + 0.12, COL_H, 0.06), plyMat);
    p.userData.a = a;
    p.castShadow = p.receiveShadow = true;
    conc.add(p);
    panels.push(p);
  }
  const concreteMat = new THREE.MeshStandardMaterial({ color: 0x9c9a94, roughness: 0.9, map: kit.noiseTex({ size: 128, scale: 14, lo: 0.82, hi: 1.0 }) });
  const fill = new THREE.Mesh(new THREE.BoxGeometry(CW - 0.02, 1, CW - 0.02).translate(0, 0.5, 0), concreteMat);
  fill.castShadow = fill.receiveShadow = true;
  conc.add(fill);
  const wetTop = new THREE.Mesh(new THREE.PlaneGeometry(CW - 0.03, CW - 0.03).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6d6b66, roughness: 0.15, metalness: 0.1 }));
  conc.add(wetTop);
  const pour = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 1, 10).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0x8a8882, roughness: 0.4 }));
  conc.add(pour);
  // the growing frame: columns + slabs on a grid around the first column
  const FR = [];
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xb4b1aa, roughness: 0.85, map: kit.noiseTex({ size: 128, scale: 10, lo: 0.85, hi: 1.0 }) });
  const grid = [-1, 0, 1];
  for (const gx of grid) for (const gz of grid) {
    if (gx === 0 && gz === 0) continue;
    for (let lvl = 0; lvl < 2; lvl++) FR.push({ type: 'col', x: gx * 2.6, z: gz * 2.6, lvl, t: 0.1 * (Math.abs(gx) + Math.abs(gz)) + lvl * 0.35 });
  }
  FR.push({ type: 'col', x: 0, z: 0, lvl: 1, t: 0.35 });
  for (let lvl = 0; lvl < 2; lvl++) FR.push({ type: 'slab', lvl, t: 0.25 + lvl * 0.35 });
  const colIM = new THREE.InstancedMesh(new THREE.BoxGeometry(CW * 0.8, COL_H, CW * 0.8).translate(0, COL_H / 2, 0), frameMat, FR.length);
  colIM.castShadow = colIM.receiveShadow = true;
  colIM.frustumCulled = false;
  conc.add(colIM);
  const slabIM = new THREE.InstancedMesh(new THREE.BoxGeometry(6.4, 0.24, 6.4), frameMat, 2);
  slabIM.castShadow = slabIM.receiveShadow = true;
  slabIM.frustumCulled = false;
  conc.add(slabIM);
  const frameEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(6.4, COL_H * 2 + 0.5, 6.4)), new THREE.LineBasicMaterial({ color: new THREE.Color(0xffc670).multiplyScalar(2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  frameEdges.position.y = COL_H + 0.25;
  conc.add(frameEdges);

  // ---------------------------------------------------------------- update
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const pv = v3(), sv = v3();
  const ZERO = v3(0.0001, 0.0001, 0.0001);

  return {
    bloom: { strength: 0.8, radius: 0.5, threshold: 0.8 },
    exposure: 1.0,
    grade: { lift: 0x060403, gain: 0xffeedd, contrast: 1.16, sat: 1.1, vig: 0.7 },
    update(lt, I) {
      const L1 = I.line(1), L2 = I.line(2), L3 = I.line(3);
      const T_BREAK = L1 + 0.0, T_BRICK = L1 + 0.42, T_WALL = L1 + 1.0;
      const T_TIMBER = L2 - 0.1, T_SEAM0 = L2 + 0.75, T_SEAM1 = L2 + 1.85;
      const T_CAGE = L3 - 0.2, T_FORM = L3 + 0.55, T_POUR0 = L3 + 0.85, T_POUR1 = L3 + 1.55, T_STRIP = L3 + 1.65, T_FRAME = L3 + 1.75;
      const Ta = T_TIMBER - 0.4, Tb = T_CAGE;
      table.rotation.y = 0.32 * (Math.min(lt, Ta) - Ta) + 0.32 * Math.max(0, lt - Tb);
      // ---------------- time-lapse key light (sweeps round fast during "Centuries passed")
      const sweep = lt < T_BREAK ? lt * 2.6 : T_BREAK * 2.6 + (lt - T_BREAK) * 0.25;
      key.position.set(Math.cos(sweep) * 6, 10.5, Math.sin(sweep) * 6);
      aim(shaftK, key.position, v3(0, 0, 0));
      shaftK.scale.multiplyScalar(1);
      const flick = lt < T_BREAK ? 0.75 + 0.25 * Math.sin(lt * 23) * Math.sin(lt * 7.3) : 1;
      key.intensity = 900 * flick;
      // ---------------- stone chunks / bricks
      const brk = seg(lt, T_BREAK, T_BRICK); // explode
      const toSlot = ease.inOut(seg(lt, T_BRICK - 0.1, T_WALL));
      const weather = seg(lt, 0, T_BREAK);
      const wallGone = seg(lt, T_TIMBER - 0.35, T_TIMBER + 0.2);
      for (let i = 0; i < N; i++) {
        const c = C[i];
        // stone chunk
        if (lt < T_BRICK + 0.25) {
          const b = ease.out(clamp(brk * 1.2 - c.delay * 0.4));
          pv.copy(c.home).addScaledVector(c.dir, b * 2.4);
          pv.y += Math.sin(b * Math.PI) * 1.0;
          e.set(c.rot.x + c.spin.x * b, c.rot.y + c.spin.y * b, c.rot.z + c.spin.z * b);
          const shrink = 1 - weather * 0.08 * c.edge - seg(lt, T_BRICK - 0.05, T_BRICK + 0.25);
          sv.copy(c.sc).multiplyScalar(Math.max(0.0001, shrink));
          // morph toward slot while shrinking
          pv.lerp(c.slot, toSlot * 0.5);
          q.setFromEuler(e);
          m4.compose(pv, q, sv);
        } else m4.compose(pv.set(0, -10, 0), q.identity(), ZERO);
        chunks.setMatrixAt(i, m4);
        // brick
        const bk = ease.outBack(clamp((lt - T_BRICK - c.delay * 0.6) / 0.55));
        if (lt > T_BRICK - 0.05 && wallGone < 1) {
          const midp = c.home.clone().addScaledVector(c.dir, 2.4);
          pv.copy(midp).lerp(c.slot, ease.inOut(clamp((lt - T_BRICK - c.delay * 0.5) / 0.6)));
          pv.y -= wallGone * 4;
          e.set(c.spin.x * (1 - bk) * 0.5, c.spin.y * (1 - bk) * 0.5, 0);
          q.setFromEuler(e);
          const s = Math.max(0.0001, Math.min(1, bk));
          m4.compose(pv, q, sv.set(s, s, s));
        } else m4.compose(pv.set(0, -10, 0), q.identity(), ZERO);
        bricks.setMatrixAt(i, m4);
      }
      chunks.instanceMatrix.needsUpdate = true;
      bricks.instanceMatrix.needsUpdate = true;
      stoneMat.emissiveIntensity = smooth(lt, T_BREAK - 0.1, T_BREAK + 0.1) * (1 - smooth(lt, T_BREAK + 0.2, T_BRICK)) * 0.7;
      brickMat.emissiveIntensity = Math.max(0, 1 - Math.abs(lt - T_BRICK - 0.2) * 3.5) * 0.7;
      mortar.visible = lt > T_WALL - 0.3 && wallGone < 1;
      mortar.scale.y = Math.max(0.001, smooth(lt, T_WALL - 0.3, T_WALL + 0.2));
      mortar.position.y = (7 * (BH + GAP)) / 2 * mortar.scale.y - wallGone * 4;
      // weathering chips
      chips.visible = lt < T_BRICK + 0.6;
      chips.userData.animate(lt, (i, t, x, y, z, o) => {
        const ph = (i * 0.618) % 1;
        const tt = (t * 0.9 + ph) % 1;
        const burst = seg(t, T_BREAK, T_BREAK + 0.8);
        const sx = (x + 0.5) * BLOCK.w - BLOCK.w / 2, sy = (y + 0.5) * BLOCK.h, sz = (z + 0.5) * BLOCK.d - BLOCK.d / 2;
        if (burst > 0) {
          const k = burst;
          o[0] = sx * (1 + k * 3);
          o[1] = Math.max(0.05, sy + k * 2.2 - k * k * 5);
          o[2] = sz * (1 + k * 3);
        } else {
          o[0] = sx * 1.02 + tt * 1.2 * Math.sign(sx);
          o[1] = Math.max(0.03, sy - tt * tt * 3);
          o[2] = sz * 1.05 + tt * 0.6;
        }
      });
      // ---------------- beam
      const drop = ease.outBack(seg(lt, T_TIMBER, T_TIMBER + 0.45));
      const beamOut = smooth(lt, T_CAGE - 0.3, T_CAGE + 0.35);
      beamG.visible = lt > T_TIMBER - 0.05 && beamOut < 1;
      beamG.position.y = lerp(BEAM_Y + 6, BEAM_Y, drop) + beamOut * 7;
      trestles.visible = beamG.visible;
      trestles.position.y = (1 - smooth(lt, T_TIMBER - 0.1, T_TIMBER + 0.3)) * -2 - beamOut * 2;
      const sw = seg(lt, T_SEAM0, T_SEAM1);
      // the turntable is parked (rotation 0) while the beam is on it, so table x == world x
      const localX = lerp(-BEAM_L / 2 - 0.05, BEAM_L / 2 + 0.05, ease.inOutSine(sw));
      const seamW = v3(localX, beamG.position.y + TABLE_Y, 0);
      seam.uSeam.value = lt < T_SEAM0 ? -50 : lt > T_SEAM1 ? 50 : localX;
      const active = lt > T_SEAM0 - 0.05 && lt < T_SEAM1 + 0.05;
      seamGlow.visible = active;
      seamGlow.position.copy(seamW);
      seamGlow.scale.setScalar(0.8 + Math.sin(lt * 40) * 0.15);
      hot.position.copy(seamW).add(v3(0, 0.3, 0.4));
      hot.intensity = active ? 60 + 25 * Math.sin(lt * 37) : Math.max(0, 1 - (lt - T_SEAM1) * 2) * 40 * (lt > T_SEAM1 ? 1 : 0);
      sparks.visible = active;
      if (active) {
        sparks.userData.animate(lt, (i, t, x, y, z, o) => {
          const s = SP[i];
          const age = ((t * 2.2 + s.ph) % 1) * s.life;
          const born = t - age;
          const bornX = lerp(-BEAM_L / 2, BEAM_L / 2, ease.inOutSine(seg(born, T_SEAM0, T_SEAM1)));
          o[0] = bornX + s.vx * age;
          o[1] = beamG.position.y + TABLE_Y + 0.2 + s.vy * age - 4.9 * age * age;
          o[2] = s.vz * age;
          if (o[1] < TABLE_Y) o[1] = TABLE_Y + (TABLE_Y - o[1]) * 0.1;
        });
      }
      // ---------------- concrete
      conc.visible = lt > T_CAGE - 0.05;
      const cg = ease.out(seg(lt, T_CAGE, T_CAGE + 0.6));
      cage.scale.set(1, Math.max(0.001, cg), 1);
      const fm = ease.outBack(seg(lt, T_FORM - 0.2, T_FORM + 0.2));
      const strip = ease.in(seg(lt, T_STRIP, T_STRIP + 0.35));
      panels.forEach((p, k) => {
        const a = p.userData.a;
        const dist = CW / 2 + 0.06 + (1 - fm) * 2.5 + strip * 1.6;
        p.position.set(Math.sin(a) * dist, COL_H / 2 + (1 - fm) * 1.5, Math.cos(a) * dist);
        p.rotation.set(Math.cos(a) * strip * 1.2, a, -Math.sin(a) * strip * 1.2);
        p.visible = fm > 0.001 && strip < 1;
      });
      const pr = seg(lt, T_POUR0, T_POUR1);
      const level = Math.max(0.001, ease.inOutSine(pr) * COL_H);
      fill.scale.y = level;
      fill.visible = pr > 0;
      wetTop.position.y = level + 0.005;
      wetTop.visible = pr > 0 && pr < 1;
      pour.visible = pr > 0 && pr < 1;
      pour.position.y = level;
      pour.scale.y = 6;
      pour.scale.x = pour.scale.z = 0.8 + Math.sin(lt * 30) * 0.1;
      // frame grows
      FR.forEach((f, i) => {
        const k = ease.outBack(seg(lt, T_FRAME + f.t, T_FRAME + f.t + 0.35));
        if (f.type === 'col' && k > 0.001) {
          m4.compose(pv.set(f.x, f.lvl * (COL_H + 0.24) + (f.lvl ? 0.24 : 0), f.z), q.identity(), sv.set(1, Math.max(0.0001, k), 1));
        } else m4.compose(pv.set(0, -20, 0), q.identity(), ZERO);
        colIM.setMatrixAt(i, m4);
      });
      colIM.instanceMatrix.needsUpdate = true;
      for (let lvl = 0; lvl < 2; lvl++) {
        const f = FR.find((x) => x.type === 'slab' && x.lvl === lvl);
        const k = ease.out(seg(lt, T_FRAME + f.t, T_FRAME + f.t + 0.35));
        if (k > 0.001) m4.compose(pv.set(0, (lvl + 1) * (COL_H + 0.24) - 0.12 + (lvl ? 0.24 : 0), 0), q.identity(), sv.set(k, 1, k));
        else m4.compose(pv.set(0, -20, 0), q.identity(), ZERO);
        slabIM.setMatrixAt(lvl, m4);
      }
      slabIM.instanceMatrix.needsUpdate = true;
      frameEdges.material.opacity = smooth(lt, T_FRAME + 0.6, T_FRAME + 1.2) * 0.6;
      ringMat.color.setRGB(1, 0.72, 0.36).multiplyScalar(2.5 + 2 * Math.exp(-Math.min(...[T_BREAK, T_BRICK, T_SEAM0, T_POUR0, T_FRAME].map((x) => Math.abs(lt - x))) * 4));
      // ---------------- dust
      dust.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.4 + i) * 0.3;
        o[1] = kit.wrap(y + t * (0.15 + (i % 5) * 0.05), 7);
        o[2] = z + Math.cos(t * 0.3 + i * 0.7) * 0.3;
      });

      // ---------------- camera
      let pos, tgt, fov = 34;
      if (lt < T_BREAK) {
        const u = seg(lt, 0, T_BREAK);
        const az = lerp(-0.75, 0.05, ease.inOutSine(u));
        const rad = lerp(9.5, 7.4, u);
        pos = v3(Math.sin(az) * rad, lerp(2.0, 2.8, u), Math.cos(az) * rad);
        tgt = v3(0, 1.8, 0);
      } else if (lt < T_TIMBER - 0.2) {
        const u = seg(lt, T_BREAK, T_TIMBER - 0.2);
        const back = Math.sin(clamp(u * 2) * Math.PI) * 2.5;
        const az = lerp(0.05, 0.35, u);
        const rad = lerp(8, 7.6, u) + back;
        pos = v3(Math.sin(az) * rad, 2.2 + back * 0.4, Math.cos(az) * rad);
        tgt = v3(0, 1.4, 0);
      } else if (lt < T_CAGE - 0.2) {
        const u = seg(lt, T_TIMBER - 0.2, T_CAGE - 0.2);
        const sx = seamW.x;
        const follow = smooth(lt, T_SEAM0 - 0.3, T_SEAM0) * (1 - smooth(lt, T_SEAM1, T_SEAM1 + 0.3));
        pos = v3(lerp(-1.5, 1.2, u) + follow * sx * 0.5, lerp(2.3, 1.75, u), lerp(6.6, 4.6, u));
        tgt = v3(follow * sx * 0.7, BEAM_Y + TABLE_Y - 0.1, 0);
        fov = 36;
      } else {
        const u = seg(lt, T_CAGE - 0.2, I.dur);
        const rise = ease.inOut(seg(lt, T_STRIP - 0.2, I.dur));
        const az = lerp(0.5, 0.95, u);
        const rad = lerp(6.2, 16, rise);
        pos = v3(Math.sin(az) * rad, lerp(0.9, 8.5, rise), Math.cos(az) * rad);
        tgt = v3(0, lerp(2.4, 3.2, rise), 0);
        fov = lerp(40, 36, rise);
      }
      camera.position.copy(pos);
      camera.lookAt(tgt);
      camera.fov = fov;
      camera.updateProjectionMatrix();
      // impact jolts
      const jolt = [T_BREAK, T_TIMBER + 0.3, T_FRAME + 0.3].reduce((a, x) => a + Math.exp(-Math.max(0, lt - x) * 9) * (lt > x ? 1 : 0), 0);
      kit.shake(camera, lt * 6, 0.0012 + jolt * 0.012, 3);
    },
    overlay(g, lt, I, { W, H, ui }) {
      const L1 = I.line(1), L2 = I.line(2), L3 = I.line(3);
      const cap = (text, at, dur) => ui.title(g, lt, { text, at, dur, y: 104, size: 92, spacingFrom: 70, spacingTo: 34, out: 0.25 });
      cap('STONE', 0.45, L1 - 0.75);
      cap('BRICK', L1 + 0.45, L2 - L1 - 0.85);
      cap('TIMBER', L2 - 0.1, 0.95);
      cap('STEEL', L2 + 1.0, L3 - L2 - 1.25);
      cap('CONCRETE', L3 + 0.2, I.dur - L3 - 0.5);
      // small arrow ticker under the caption
      const steps = ['STONE', 'BRICK', 'TIMBER', 'STEEL', 'CONCRETE'];
      const idx = lt < L1 + 0.4 ? 0 : lt < L2 - 0.15 ? 1 : lt < L2 + 0.95 ? 2 : lt < L3 + 0.15 ? 3 : 4;
      g.save();
      g.font = '600 17px Jakarta';
      g.textBaseline = 'middle';
      g.textAlign = 'center';
      const xs = [-2, -1, 0, 1, 2].map((k) => W / 2 + k * 170);
      steps.forEach((s, k) => {
        g.globalAlpha = (k === idx ? 1 : k < idx ? 0.55 : 0.25) * clamp(seg(lt, 0.3, 0.8));
        g.fillStyle = k === idx ? '#ffd27a' : '#e8e2d6';
        g.letterSpacing = '5px';
        g.fillText(s, xs[k], H - 52);
        if (k < 4) {
          g.globalAlpha *= 0.7;
          g.fillText('→', xs[k] + 85, H - 52);
        }
      });
      g.restore();
    }
  };
}
