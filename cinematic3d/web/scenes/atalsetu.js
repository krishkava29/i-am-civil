// "Today, India is building over water..." → Atal Setu (Mumbai Trans Harbour Link, 21.8 km).
// A long, low multi-span concrete viaduct on piers across the sea at twilight: lamp posts on both edges
// receding to the horizon, streams of head/tail lights, a few deeper steel spans, Mumbai on the horizon.
// Cut 1: high wide aerial. Cut 2: low camera skimming the water alongside the piers.
import { sweep, ribbon, trailMaterial, lampRow, frameAt, skyDome, iblFrom } from './_modern.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, lerp, rng } = kit;

  scene.fog = new THREE.FogExp2(0x4a4c66, 0.00007);
  const sunD = kit.sunDir(-1.5, 205);
  const dome = skyDome({ zenith: 0x0b1632, horizon: 0x5d5f80, glow: 0xff8040, sunDir: sunD, glowPow: 9, glowAmt: 0.9, stars: 0.35, ground: 0x2a2c40 });
  scene.add(dome);
  iblFrom(env.renderer, [skyDome({ zenith: 0x0b1632, horizon: 0x5d5f80, glow: 0xff8040, sunDir: sunD, glowPow: 9, glowAmt: 0.9, stars: 0 })], 0.8, scene);
  const S = { dir: sunD };
  const moon = new THREE.DirectionalLight(0xffa070, 0.5);
  moon.position.copy(sunD).multiplyScalar(500).setY(60);
  scene.add(moon);
  scene.add(new THREE.HemisphereLight(0x8a9cc8, 0x1a1c24, 0.6));
  const water = kit.ocean(env, { color: 0x0b2232, sunColor: 0xff9050, dir: v3(S.dir.x, 0.15, S.dir.z), distortion: 1.1, size: 40000 });
  water.mesh.material.uniforms.size.value = 7;

  // ---------------- the alignment: gentle S-curve heading out to sea
  const DECK = 21; // deck level above the sea (m)
  const curve = new THREE.CatmullRomCurve3([
    v3(-60, DECK, 900), v3(0, DECK, 0), v3(-120, DECK, -1600), v3(160, DECK, -3800), v3(820, DECK, -6600), v3(1500, DECK, -9400), v3(2300, DECK, -12500)
  ], false, 'catmullrom', 0.5);
  const L = curve.getLength();
  const STEPS = 900;

  const concrete = new THREE.MeshStandardMaterial({ color: 0xa9a7a2, roughness: 0.8, metalness: 0.0 });
  const steelM = new THREE.MeshStandardMaterial({ color: 0x7d8792, roughness: 0.45, metalness: 0.55 });
  const asphalt = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.85 });

  // deck slab + box girder (concrete segmental)
  const girder = [[-15.5, 0], [15.5, 0], [15.5, -0.5], [8.5, -0.9], [6.2, -3.4], [-6.2, -3.4], [-8.5, -0.9], [-15.5, -0.5]];
  scene.add(new THREE.Mesh(sweep(curve, girder, STEPS), concrete));
  // parapets + median barrier
  for (const x of [-15.5, -0.6, 15.1]) {
    const w = x === -0.6 ? 1.2 : 0.4;
    scene.add(new THREE.Mesh(sweep(curve, [[x, 0], [x + w, 0], [x + w, 1.15], [x, 1.15]], STEPS), concrete));
  }
  // carriageways with lane markings
  const laneTex = kit.canvasTex(64, 256, (g, w, h) => {
    g.fillStyle = '#2a2c30';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#d8d4c8';
    g.fillRect(0, h * 0.03, w, 3);
    g.fillRect(0, h * 0.97 - 3, w, 3);
    for (const y of [1 / 3, 2 / 3]) g.fillRect(0, h * y, w * 0.45, 3);
  }, { repeat: [1 / 12, 1] });
  laneTex.anisotropy = 8;
  const roadM = new THREE.MeshStandardMaterial({ map: laneTex, roughness: 0.75 });
  scene.add(new THREE.Mesh(ribbon(curve, -15.1, -0.6, STEPS, 0.03), roadM));
  scene.add(new THREE.Mesh(ribbon(curve, 0.6, 15.1, STEPS, 0.03), roadM));

  // steel spans: deeper orthotropic steel box girders over a few navigation spans
  const steelSpans = [[0.215, 0.232], [0.47, 0.49], [0.62, 0.635]];
  const sub = (u0, u1) => new THREE.CatmullRomCurve3(Array.from({ length: 12 }, (_, i) => curve.getPointAt(u0 + (u1 - u0) * i / 11)));
  for (const [u0, u1] of steelSpans) {
    const c = sub(u0, u1);
    scene.add(new THREE.Mesh(sweep(c, [[-15.6, -0.2], [15.6, -0.2], [15.2, -1.2], [12, -6.5], [-12, -6.5], [-15.2, -1.2]], 60), steelM));
  }
  const inSteel = (u) => steelSpans.some(([a, b]) => u > a + 0.0008 && u < b - 0.0008);

  // piers every ~50 m (wider spacing over the steel spans): twin wall columns + pier cap + pile cap
  const pierU = [];
  for (let s = 25; s < L; s += 50) {
    const u = s / L;
    if (!inSteel(u)) pierU.push(u);
  }
  for (const [a, b] of steelSpans) pierU.push(a, b);
  const colG = new THREE.BoxGeometry(2.6, 1, 3.4).translate(0, 0.5, 0);
  const capG = new THREE.BoxGeometry(24, 2.2, 4.2);
  const footG = new THREE.CylinderGeometry(7, 7.5, 2.4, 10);
  const cols = new THREE.InstancedMesh(colG, concrete, pierU.length * 2);
  const caps = new THREE.InstancedMesh(capG, concrete, pierU.length);
  const foots = new THREE.InstancedMesh(footG, concrete, pierU.length * 2);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const f = {};
  pierU.forEach((u, i) => {
    frameAt(curve, u, f);
    const deep = inSteel(u - 0.001) || inSteel(u + 0.001);
    const top = DECK - (deep ? 6.5 : 3.4) - 2.2;
    q.setFromUnitVectors(v3(1, 0, 0), f.s);
    for (const [k, o] of [[0, -5.2], [1, 5.2]]) {
      const p = f.p.clone().addScaledVector(f.s, o);
      m4.compose(v3(p.x, -2, p.z), q, v3(1, top + 2, 1));
      cols.setMatrixAt(i * 2 + k, m4);
      m4.compose(v3(p.x, 0.4, p.z), q, v3(1, 1, 1));
      foots.setMatrixAt(i * 2 + k, m4);
    }
    m4.compose(v3(f.p.x, top + 1.1, f.p.z), q, v3(1, 1, 1));
    caps.setMatrixAt(i, m4);
  });
  scene.add(cols, caps, foots);

  // lamp posts on both edges
  const lamps = lampRow(curve, { spacing: 36, offsets: [-15.2, 15.2], height: 11, color: 0xffd6a0, glow: 7, halo: 9, haloOpacity: 0.6, arm: 2.2 });
  scene.add(lamps);

  // traffic light streams (left-hand traffic: away = red tails on the left, oncoming = white headlights on the right)
  const trails = [];
  const tr = (x0, x1, opts) => {
    const m = trailMaterial(opts);
    const mesh = new THREE.Mesh(ribbon(curve, x0, x1, STEPS, 0.35), m);
    mesh.frustumCulled = false;
    scene.add(mesh);
    trails.push(m);
  };
  tr(-14.4, -1.2, { color: 0xff2a14, lanes: 3, dir: 1, speed: 28, spacing: 34, len: 16, density: 0.75, intensity: 7, seed: 3, width: 0.2, base: 0.12 });
  tr(1.2, 14.4, { color: 0xfff0d6, lanes: 3, dir: -1, speed: 30, spacing: 34, len: 16, density: 0.75, intensity: 8, seed: 8, width: 0.2, base: 0.12 });

  // instanced car bodies under the lights so the low shot reads
  // ---------------- Mumbai skyline on the horizon (left) + Navi Mumbai lights (far end)
  const bm = kit.buildingMaterial({ color: 0x2a2f3a, lit: 0xffd29a, litRatio: 0.42, emissive: 2.6, seed: 7, floorH: 3.4, bayW: 2.8 });
  const sky1 = kit.city({ count: 320, area: [3800, 900], center: [-1800, -12600], minH: 30, maxH: 260, footprint: [18, 40], mat: bm, seed: 11 });
  sky1.rotation.y = 0.25;
  const sky2 = kit.city({ count: 160, area: [3000, 700], center: [2800, -13500], minH: 10, maxH: 90, footprint: [16, 34], mat: bm, seed: 12 });
  const sky3 = kit.city({ count: 140, area: [2400, 600], center: [-2600, 2600], minH: 15, maxH: 160, footprint: [16, 36], mat: bm, seed: 13 });
  scene.add(sky1, sky2, sky3);
  const landM = new THREE.MeshStandardMaterial({ color: 0x1c1f22, roughness: 1 });
  for (const [x, z, w, d] of [[-1800, -12600, 5200, 1600], [2800, -13600, 4400, 1400], [-2600, 2600, 3600, 1200]]) {
    const land = new THREE.Mesh(new THREE.BoxGeometry(w, 4, d), landM);
    land.position.set(x, 0.5, z);
    scene.add(land);
  }

  // ships at anchor with deck lights
  const r = rng(21);
  const shipM = new THREE.MeshStandardMaterial({ color: 0x2c2f35, roughness: 0.7 });
  const shipLights = [];
  const hulls = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), shipM, 24);
  for (let i = 0; i < 12; i++) {
    const x = (r() < 0.5 ? -1 : 1) * (500 + r() * 2500) + 600;
    const z = -1500 - r() * 9000;
    const len = 120 + r() * 140;
    const a = r() * 3;
    q.setFromAxisAngle(v3(0, 1, 0), a);
    m4.compose(v3(x, 4, z), q, v3(len, 9, len * 0.16));
    hulls.setMatrixAt(i * 2, m4);
    const ox = Math.cos(a) * len * 0.38;
    const oz = -Math.sin(a) * len * 0.38;
    m4.compose(v3(x - ox, 16, z - oz), q, v3(len * 0.12, 16, len * 0.14));
    hulls.setMatrixAt(i * 2 + 1, m4);
    for (let k = 0; k < 6; k++) shipLights.push(x - ox * (1 - k * 0.4), 9 + (k === 0 ? 16 : 0), z - oz * (1 - k * 0.4));
  }
  scene.add(hulls);
  const slg = new THREE.BufferGeometry();
  slg.setAttribute('position', new THREE.Float32BufferAttribute(shipLights, 3));
  scene.add(new THREE.Points(slg, new THREE.PointsMaterial({ size: 10, map: kit.glowSprite('#ffe0b0', 0.25), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.9 })));

  const CUT = (I) => (I.lineEnd(0) + I.line(1)) / 2;
  const tmp = {};
  return {
    bloom: { strength: 0.85, radius: 0.5, threshold: 0.8 },
    exposure: 1.0,
    grade: { lift: 0x0b1424, gain: 0xffe6cc, contrast: 1.1, sat: 1.12, vig: 0.5 },
    update(lt, I) {
      water.tick(lt);
      for (const m of trails) m.uniforms.uTime.value = lt;
      const cut = CUT(I);
      if (lt < cut) {
        // high wide aerial: drifting forward along the bridge, which runs to the horizon
        const k = ease.inOut(seg(lt, 0, cut + 1.5));
        camera.position.set(lerp(-150, -95, k), lerp(78, 62, k), lerp(430, 120, k));
        camera.lookAt(lerp(60, 120, k), lerp(-40, -30, k), lerp(-1900, -2300, k));
        camera.fov = 34;
      } else {
        // low dramatic skim just above the water alongside the piers
        const k = seg(lt, cut, I.dur);
        const u = lerp(0.03, 0.047, k);
        frameAt(curve, u, tmp);
        const p = tmp.p.clone().addScaledVector(tmp.s, -32);
        p.y = 3.2 + Math.sin(lt * 1.3) * 0.25;
        camera.position.copy(p);
        frameAt(curve, Math.min(1, u + 0.03), tmp);
        const tg = tmp.p.clone().addScaledVector(tmp.s, -4);
        tg.y = lerp(14, 11, k);
        camera.lookAt(tg);
        camera.fov = 30;
      }
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, lt < cut ? 0.0015 : 0.003, 1.4);
    },
    overlay(g, lt, I, { ui }) {
      ui.label(g, lt, { title: 'ATAL SETU', sub: 'Mumbai Trans Harbour Link · 21.8 km', at: I.line(1) - 0.1, dur: I.dur - I.line(1) - 0.6 });
    }
  };
}
