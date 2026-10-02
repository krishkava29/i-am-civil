// "…and to Lord Krishna's Dwarka — a timeless symbol of planning, construction and imagination."
// Dawn over the Arabian Sea. The golden island city of Dwarka rises out of the water, sea cascading
// off its concentric walls, while the camera skims the waves and cranes up to reveal its radial plan.
import { projUV, merge, boxG, instanceGroup, mat4, glow, godRays, skyDome, shikharaLP, pidhaLP, kalashaLP, onLayer } from './_ancient.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, clamp, lerp, rng, v3 } = kit;

  // ------------------------------------------------------------ sky, sea, light
  const SUN_EL = 5;
  const SUN_AZ = 168;
  const S = kit.sky(env, { elevation: SUN_EL, azimuth: SUN_AZ, turbidity: 9, rayleigh: 2.6, mie: 0.007, mieG: 0.86, sun: 3.4, sunColor: 0xffc78a, shadow: 190, envIntensity: 0.75 });
  S.light.shadow.normalBias = 0.3;
  S.light.shadow.mapSize.set(2048, 2048);
  let shadowReady = false;
  S.sky.visible = false;
  skyDome(scene, S.dir, { zenith: 0x1d3358, mid: 0x9a6a58, horizon: 0xe8955a, below: 0x2a1e1a, halo: 0xff8a30, haloK: 1.1, haloPow: 8, diskK: 8 });
  scene.fog = new THREE.FogExp2(0xa8704c, 0.00045);
  const ocean = kit.ocean(env, { color: 0x081a26, sunColor: 0xc08050, dir: S.dir, distortion: 3.2, res: 256 });
  ocean.mesh.material.uniforms.size.value = 1.3;
  scene.add(new THREE.HemisphereLight(0xffd6a8, 0x2a2018, 0.55));

  const sunGlow = glow('#ffbe73', 1500, 0.22, 0.2);
  sunGlow.position.copy(S.dir).multiplyScalar(5200);
  scene.add(sunGlow);
  const sunCore = glow('#fff1d0', 260, 0.6, 0.3);
  sunCore.position.copy(S.dir).multiplyScalar(5000);
  scene.add(sunCore);

  // ------------------------------------------------------------ materials
  const stoneMap = kit.stoneTex({ base: '#e7cfa2', dark: '#9b7d57', seed: 21 });
  const wallMap = kit.stoneTex({ base: '#d2ad78', dark: '#7d6040', seed: 22 });
  const cream = new THREE.MeshStandardMaterial({ color: 0xffffff, map: stoneMap, roughness: 0.55, metalness: 0.0 });
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf2dcc0, map: wallMap, roughness: 0.6 });
  const houseMat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: kit.stoneTex({ base: '#e8d4b0', dark: '#8a6a48', seed: 24 }), roughness: 0.6 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c4a38, map: kit.stoneTex({ base: '#6d5a44', dark: '#2e261d', seed: 23 }), roughness: 0.35 });
  const gold = kit.goldMaterial({ roughness: 0.2, color: 0xffc463 });
  const wetMats = [cream, wallMat, houseMat, rockMat];
  const dryRough = wetMats.map((m) => m.roughness);

  const city = new THREE.Group();
  scene.add(city);
  const TOP = 4; // city ground level when fully risen

  // ------------------------------------------------------------ island foundation + ghats
  const R_ISLAND = 128;
  const base = new THREE.Mesh(projUV(new THREE.CylinderGeometry(R_ISLAND, R_ISLAND + 14, 90, 96, 1).translate(0, TOP - 45, 0), 14), rockMat);
  base.receiveShadow = true;
  city.add(base);
  const ghatGeos = [];
  for (let i = 0; i < 9; i++) ghatGeos.push(new THREE.CylinderGeometry(R_ISLAND + 1.6 * (i + 1), R_ISLAND + 1.6 * (i + 1), 0.9, 128, 1, false).translate(0, TOP - 0.45 - i * 0.9, 0));
  const ghats = new THREE.Mesh(projUV(merge(ghatGeos), 10), wallMat);
  ghats.receiveShadow = true;
  city.add(ghats);
  const ground = new THREE.Mesh(projUV(new THREE.CylinderGeometry(R_ISLAND, R_ISLAND, 1, 96).translate(0, TOP - 0.5, 0), 16), cream);
  ground.receiveShadow = true;
  city.add(ground);

  // ------------------------------------------------------------ concentric fortified walls
  const AVE = (a, r, w) => {
    // inside an avenue (4 cardinal + 4 diagonal)
    const k = Math.round(a / (Math.PI / 4));
    const da = Math.abs(a - k * (Math.PI / 4));
    return da * r < w * (k % 2 === 0 ? 1 : 0.75);
  };
  const walls = [
    { r: 120, h: 10, t: 3.2, towers: 28 },
    { r: 80, h: 9, t: 2.8, towers: 20 },
    { r: 40, h: 7, t: 2.4, towers: 12 }
  ];
  const segMs = [];
  const merlonMs = [];
  const towerMs = [];
  const gateMs = [];
  for (const W of walls) {
    const n = Math.round((2 * Math.PI * W.r) / 3);
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2;
      const gateGap = Math.abs(Math.sin(a * 2)) * W.r < 6; // gates on the 4 cardinal axes
      if (gateGap) continue;
      const m = new THREE.Matrix4().compose(v3(Math.sin(a) * W.r, TOP, Math.cos(a) * W.r), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a), v3(3.15, W.h, W.t));
      segMs.push(m);
      for (const off of [-0.75, 0.75]) {
        const a2 = a + off / W.r;
        merlonMs.push(new THREE.Matrix4().compose(v3(Math.sin(a2) * (W.r + W.t * 0.35), TOP + W.h, Math.cos(a2) * (W.r + W.t * 0.35)), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a2), v3(0.8, 1.3, 0.7)));
      }
    }
    for (let k = 0; k < W.towers; k++) {
      const a = ((k + 0.5) / W.towers) * Math.PI * 2;
      if (Math.abs(Math.sin(a * 2)) * W.r < 10) continue;
      towerMs.push(mat4(Math.sin(a) * W.r, TOP, Math.cos(a) * W.r, W.h / 10));
    }
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      gateMs.push(mat4(Math.sin(a) * W.r, TOP, Math.cos(a) * W.r, W.h / 10, a));
    }
  }
  const unit = projUV(boxG(1, 1, 1, 0, 0.5, 0), 0.5);
  const wallIM = new THREE.InstancedMesh(unit, wallMat, segMs.length);
  segMs.forEach((m, i) => wallIM.setMatrixAt(i, m));
  const merlonIM = new THREE.InstancedMesh(boxG(1, 1, 1, 0, 0.5, 0), wallMat, merlonMs.length);
  merlonMs.forEach((m, i) => merlonIM.setMatrixAt(i, m));
  for (const im of [wallIM, merlonIM]) {
    im.castShadow = im.receiveShadow = true;
    city.add(im);
  }
  onLayer(merlonIM, 1);
  merlonIM.castShadow = false;
  // bastion tower template (10 units tall wall scale)
  const tower = new THREE.Group();
  tower.add(new THREE.Mesh(projUV(new THREE.CylinderGeometry(3.6, 4.2, 13, 16).translate(0, 6.5, 0), 4), wallMat));
  tower.add(new THREE.Mesh(new THREE.CylinderGeometry(4.3, 4.3, 1, 16).translate(0, 13.3, 0), wallMat));
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2.8, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 13.8, 0), gold);
  tower.add(dome);
  const finial = kalashaLP(1.6, gold);
  finial.position.y = 16.3;
  tower.add(finial);
  city.add(instanceGroup(tower, towerMs));
  // gateway template: two towers + lintel + stepped roof, facing outward along +z
  const gate = new THREE.Group();
  for (const sx of [-1, 1]) {
    gate.add(new THREE.Mesh(projUV(boxG(5, 16, 7, sx * 6.5, 8, 0), 4), wallMat));
    const c = pidhaLP({ base: 6, tiers: 4, tierH: 1.2, mat: wallMat, capMat: gold });
    c.position.set(sx * 6.5, 16, 0);
    gate.add(c);
  }
  gate.add(new THREE.Mesh(projUV(boxG(18, 4, 7.4, 0, 14, 0), 4), wallMat));
  const gr = pidhaLP({ base: 9, tiers: 5, tierH: 1.3, mat: cream, capMat: gold });
  gr.position.set(0, 16, 0);
  gate.add(gr);
  city.add(instanceGroup(gate, gateMs));

  // ------------------------------------------------------------ temples (instanced)
  const templeT = new THREE.Group();
  templeT.add(new THREE.Mesh(projUV(boxG(22, 3, 22, 0, 1.5, 0), 6), wallMat));
  const sh = shikharaLP({ height: 30, base: 7, layers: 24, mat: cream, capMat: gold, rathas: 2 });
  sh.position.y = 3;
  templeT.add(sh);
  const md = pidhaLP({ base: 11, tiers: 5, tierH: 1.6, mat: cream, capMat: gold });
  md.position.set(0, 3, 12);
  templeT.add(md);
  const templeMs = [];
  const r1 = rng(77);
  // medium temples on the diagonal avenues' flanks and around the precinct
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
    templeMs.push(mat4(Math.sin(a) * 100, TOP, Math.cos(a) * 100, 0.75 + r1() * 0.2, a));
    templeMs.push(mat4(Math.sin(a) * 60, TOP, Math.cos(a) * 60, 0.55 + r1() * 0.15, a));
  }

  // ------------------------------------------------------------ houses + palaces (polar plan)
  const houseMs = [];
  const houseCols = [];
  const domeMs = [];
  const pal = [0xd9b98a, 0xc9a06c, 0xe3c9a0, 0xb88a5a, 0xd4ac7a, 0xc89868];
  const occupied = (x, z) => templeMs.some((m) => {
    const p = v3().setFromMatrixPosition(m);
    return Math.hypot(p.x - x, p.z - z) < 13;
  });
  for (const [ra, rb] of [[47, 75], [87, 115]]) {
    for (let r = ra + 4; r <= rb - 3; r += 8.5) {
      const n = Math.floor((2 * Math.PI * r) / 8.4);
      for (let k = 0; k < n; k++) {
        const a = (k / n) * Math.PI * 2 + (r1() - 0.5) * 0.02;
        if (AVE(a, r, 7)) continue;
        const x = Math.sin(a) * r;
        const z = Math.cos(a) * r;
        if (occupied(x, z)) continue;
        if (r1() < 0.06) {
          templeMs.push(mat4(x, TOP, z, 0.32 + r1() * 0.18, a));
          continue;
        }
        const h = (4 + r1() * 7) * (r < 76 ? 1.35 : 1);
        const w = 5.2 + r1() * 2;
        houseMs.push(new THREE.Matrix4().compose(v3(x, TOP, z), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), a), v3(w, h, 6 + r1() * 1.5)));
        houseCols.push(new THREE.Color(pal[Math.floor(r1() * pal.length)]));
        if (r1() < 0.28) domeMs.push(mat4(x, TOP + h, z, 1.6 + r1() * 0.8));
      }
    }
  }
  const houseGeo = projUV(boxG(1, 1, 1, 0, 0.5, 0), 0.25);
  const houseIM = new THREE.InstancedMesh(houseGeo, houseMat, houseMs.length);
  houseMs.forEach((m, i) => {
    houseIM.setMatrixAt(i, m);
    houseIM.setColorAt(i, houseCols[i]);
  });
  houseIM.castShadow = houseIM.receiveShadow = true;
  city.add(onLayer(houseIM, 1));
  const domeIM = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), gold, domeMs.length);
  domeMs.forEach((m, i) => domeIM.setMatrixAt(i, m));
  domeIM.castShadow = true;
  city.add(onLayer(domeIM, 1));
  city.add(onLayer(instanceGroup(templeT, templeMs), 1));

  // palaces on the diagonals between inner and middle wall
  const palace = new THREE.Group();
  palace.add(new THREE.Mesh(projUV(boxG(20, 6, 16, 0, 3, 0), 4), cream));
  palace.add(new THREE.Mesh(projUV(boxG(15, 5, 12, 0, 8.5, 0), 4), cream));
  palace.add(new THREE.Mesh(projUV(boxG(9, 4, 8, 0, 13, 0), 4), cream));
  for (const [x, z] of [[-9, -7], [9, -7], [-9, 7], [9, 7]]) {
    palace.add(new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 9, 10).translate(x, 4.5, z), wallMat));
    const d = new THREE.Mesh(new THREE.SphereGeometry(1.9, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, 9, z), gold);
    palace.add(d);
  }
  const pdome = new THREE.Mesh(new THREE.SphereGeometry(4, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 15, 0), gold);
  palace.add(pdome);
  const palMs = [];
  for (let k = 0; k < 4; k++) {
    const a = Math.PI / 4 + (k * Math.PI) / 2 + 0.28;
    const b = Math.PI / 4 + (k * Math.PI) / 2 - 0.28;
    palMs.push(mat4(Math.sin(a) * 62, TOP, Math.cos(a) * 62, 1, a));
    palMs.push(mat4(Math.sin(b) * 62, TOP, Math.cos(b) * 62, 0.85, b));
  }
  city.add(onLayer(instanceGroup(palace, palMs), 1));

  // ------------------------------------------------------------ central precinct: the great temple
  const centre = new THREE.Group();
  city.add(centre);
  [[56, 3], [44, 3], [32, 3]].forEach(([w, h], i) => {
    const m = new THREE.Mesh(projUV(boxG(w, h, w, 0, TOP + i * 3 + h / 2, 0), 6), i === 2 ? cream : wallMat);
    m.castShadow = m.receiveShadow = true;
    centre.add(m);
  });
  const PLAT = TOP + 9;
  const main = kit.shikhara({ height: 62, base: 10.5, layers: 40, mat: cream, capMat: gold, rathas: 3 });
  main.position.y = PLAT;
  centre.add(main);
  const mainTop = PLAT + main.userData.top;
  const mand = kit.pidha({ base: 17, tiers: 7, tierH: 2, mat: cream, capMat: gold });
  mand.position.set(0, PLAT, 17);
  centre.add(mand);
  const mand2 = pidhaLP({ base: 12, tiers: 5, tierH: 1.8, mat: cream, capMat: gold });
  mand2.position.set(0, TOP + 6, 27);
  centre.add(mand2);
  for (const [x, z] of [[-19, -19], [19, -19], [-19, 19], [19, 19]]) {
    const s2 = shikharaLP({ height: 22, base: 4.2, layers: 18, mat: cream, capMat: gold });
    s2.position.set(x, TOP + 6, z);
    centre.add(s2);
  }
  // mast + saffron flag
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 13, 8), new THREE.MeshStandardMaterial({ color: 0x5a4028, roughness: 0.6 }));
  mast.position.y = mainTop + 6;
  centre.add(mast);
  const flag = kit.flag({ w: 9, h: 4.6, color: 0xff7a12, seg: 24 });
  flag.material.emissive = new THREE.Color(0xff5a00);
  flag.material.emissiveIntensity = 0.25;
  flag.position.set(0.2, mainTop + 10.2, 0);
  flag.rotation.y = -0.6;
  centre.add(flag);
  kit.shadowAll(centre);

  // ------------------------------------------------------------ planning lines (radial plan reveal)
  const planMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc56a).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const plan = new THREE.Group();
  city.add(onLayer(plan, 1));
  const spokes = [];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 1).rotateX(-Math.PI / 2).translate(0, 0, 0.5), planMat);
    m.position.set(0, TOP + 0.35, 0);
    m.rotation.y = a;
    plan.add(m);
    spokes.push(m);
  }
  const rings = [30, 60, 100, 136].map((r) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.45, r + 0.45, 160, 1).rotateX(-Math.PI / 2), planMat);
    m.position.y = TOP + 0.4;
    plan.add(m);
    return m;
  });

  // ------------------------------------------------------------ water cascading off the city
  const N = 9000;
  const r2 = rng(5);
  const src = new Float32Array(N * 4); // angle, radius, srcY (city-local), phase
  const srcR = [R_ISLAND + 15, 121.6, 81.4, 41.2, 128];
  const srcH = [TOP - 8, TOP + 10, TOP + 9, TOP + 7, TOP];
  for (let i = 0; i < N; i++) {
    const k = i < N * 0.35 ? 0 : i < N * 0.6 ? 1 : i < N * 0.78 ? 2 : i < N * 0.88 ? 3 : 4;
    src[i * 4] = r2() * Math.PI * 2;
    src[i * 4 + 1] = srcR[k];
    src[i * 4 + 2] = srcH[k] + (k === 0 ? -r2() * 40 : 0);
    src[i * 4 + 3] = r2();
  }
  const spray = kit.particles({ count: N, box: [1, 1, 1], center: [0, 0, 0], size: 1.6, color: '#f2f8ff', opacity: 0.9, seed: 3 });
  spray.material.fog = true;
  scene.add(onLayer(spray, 1));
  const mist = kit.particles({ count: 900, box: [1, 1, 1], center: [0, 0, 0], size: 26, color: '#ffe6cc', opacity: 0.08, seed: 4 });
  scene.add(onLayer(mist, 1));
  const foamTex = kit.canvasTex(1024, 64, (g, w, h) => {
    const r = rng(9);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 2600; i++) {
      const x = r() * w;
      const y = Math.pow(r(), 1.6) * h;
      g.fillStyle = `rgba(255,255,255,${0.25 * r() * (1 - y / h)})`;
      g.beginPath();
      g.arc(x, y, 1 + r() * 5, 0, Math.PI * 2);
      g.fill();
    }
  }, { repeat: [6, 1] });
  const foamMat = new THREE.MeshBasicMaterial({ map: foamTex, color: 0xfff4e8, transparent: true, opacity: 0, depthWrite: false });
  const foam = new THREE.Mesh(new THREE.RingGeometry(R_ISLAND + 8, R_ISLAND + 60, 160, 1), foamMat);
  // RingGeometry UVs are planar; remap to polar so the foam texture streams radially
  {
    const p = foam.geometry.attributes.position;
    const uv = foam.geometry.attributes.uv;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      uv.setXY(i, Math.atan2(y, x) / (Math.PI * 2) + 0.5, (Math.hypot(x, y) - R_ISLAND - 8) / 52);
    }
  }
  foam.rotation.x = -Math.PI / 2;
  foam.position.y = 0.25;
  scene.add(foam);

  // ------------------------------------------------------------ god rays, birds, dust
  const rays = godRays(scene, S.dir.clone().multiplyScalar(900).add(v3(0, 40, 0)), v3(0, 0, 250), { count: 9, spread: 260, radius: 70, color: 0xffc98a, opacity: 0.05, seed: 8 });
  const birds = kit.particles({ count: 40, box: [120, 30, 60], center: [0, 0, 0], size: 1.6, color: '#2a1a10', opacity: 0.9, additive: false, seed: 12 });
  scene.add(onLayer(birds, 1));
  const motes = kit.particles({ count: 800, box: [200, 60, 200], center: [0, 0, 0], size: 0.5, color: '#ffd8a0', opacity: 0.6, seed: 13 });
  scene.add(onLayer(motes, 1));

  camera.layers.enable(1);
  onLayer(plan, 1);
  const cam = kit.rig(
    [[-40, 2.4, 470], [-28, 4, 380], [-8, 11, 305], [26, 48, 265], [58, 130, 240], [62, 230, 205]],
    [[0, 32, 0], [0, 34, 0], [0, 38, 0], [0, 30, 0], [0, 12, 0], [0, 0, -8]]
  );
  const RISE0 = 0.15;
  const RISE1 = 5.9;
  const DEPTH = 86;
  const riseK = (t) => {
    const x = seg(t, RISE0, RISE1);
    return 1 - Math.pow(1 - x, 2.2);
  };

  rays.visible = false;
  const BENCH = (o) => {
    const OFF = globalThis.__OFF || '';
    ocean.mesh.visible = !OFF.includes('ocean');
    for (const p of [spray, mist, motes]) p.visible = !OFF.includes('parts');
    sunGlow.visible = sunCore.visible = !OFF.includes('glow');
    S.light.castShadow = !OFF.includes('shadow');
    city.visible = !OFF.includes('city');
    houseIM.visible = !OFF.includes('houses');
    foam.visible = !OFF.includes('foam');
  };
  return {
    bloom: { strength: 0.6, radius: 0.5, threshold: 0.9 },
    exposure: 0.8,
    grade: { lift: 0x0e0604, gain: 0xffe2bc, contrast: 1.18, sat: 1.12, vig: 0.62 },
    update(lt, I) {
      const T = I.dur;
      ocean.tick(lt);
      BENCH();
      const k = riseK(lt);
      const cy = -DEPTH * (1 - k);
      // The city stays put in world space and the sea + camera move down instead (equivalent picture),
      // so the shadow map is identical every frame and is rendered only once per browser session.
      const off = -cy;
      ocean.mesh.position.y = off;
      foam.position.y = 0.25 + off;
      for (const p of [spray, mist, birds, motes]) p.position.y = off;
      env.renderer.shadowMap.autoUpdate = false;
      if (!shadowReady) {
        env.renderer.shadowMap.needsUpdate = true;
        shadowReady = true;
      }
      const vel = (riseK(lt + 0.05) - riseK(lt - 0.05)) / 0.1; // 0..~0.4 per s
      const wet = 1 - smooth(lt, RISE1 - 1.5, T);
      wetMats.forEach((m, i) => (m.roughness = lerp(dryRough[i], 0.18, wet)));

      flag.userData.tick(lt, 1, 1);
      rays.userData.tick(lt, 0.6 + 0.4 * smooth(lt, 2, 5));

      // spray: water sheets fall from every edge that has surfaced
      const drain = 1 - smooth(lt, RISE1 - 0.6, RISE1 + 1.6);
      spray.userData.animate(lt, (i, t, x, y, z, o) => {
        const a = src[i * 4];
        const r0 = src[i * 4 + 1];
        const h0 = src[i * 4 + 2];
        const ph = src[i * 4 + 3];
        const life = 1.3;
        const u = (t / life + ph) % 1;
        const tau = u * life;
        const yy = cy + h0 - 0.5 * 9.8 * tau * tau * 2.2;
        const rr = r0 + tau * (3 + ph * 4);
        const alive = cy + h0 > 0.5 && yy > 0 && ph < drain * 1.05;
        if (!alive) {
          o[0] = 0;
          o[1] = -500;
          o[2] = 0;
          return;
        }
        const aa = a + Math.sin(i * 12.9) * 0.002;
        o[0] = Math.sin(aa) * rr;
        o[1] = yy;
        o[2] = Math.cos(aa) * rr;
      });
      mist.userData.animate(lt, (i, t, x, y, z, o) => {
        const a = (i / 900) * Math.PI * 2 + Math.sin(i) * 0.1;
        const rr = (i % 3 === 0 ? 124 : R_ISLAND + 8) + (i % 7) * 3 + t * 2;
        o[0] = Math.sin(a) * rr;
        o[1] = Math.max(cy + TOP + 2, 2) + ((i * 7) % 11) + t * 1.5;
        o[2] = Math.cos(a) * rr;
      });
      mist.material.opacity = 0.1 * drain * smooth(cy + TOP + 10, 0, 10);
      foamMat.opacity = 0.9 * smooth(lt, 0.4, 1.5) * (0.25 + 0.75 * drain) * (cy + TOP > -6 ? 1 : 0.4);
      foamTex.offset.set(lt * 0.004, -lt * 0.12);
      spray.material.opacity = 0.8;
      birds.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x - 60 + t * 9 + Math.sin(t * 3 + i) * 0.6;
        o[1] = 70 + y * 0.4 + Math.sin(t * 6 + i * 2) * 0.5;
        o[2] = z + 60;
      });
      motes.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + t * 2;
        o[1] = 20 + kit.wrap(y + t * 1.2, 60);
        o[2] = z + 160;
      });

      // planning reveal: lines draw out from the centre near the end
      const pk = smooth(lt, 5.4, 7.2);
      planMat.opacity = pk * (0.55 + 0.1 * Math.sin(lt * 4));
      spokes.forEach((m, i) => m.scale.set(1, 1, Math.max(0.01, 136 * ease.out(seg(lt, 5.4 + i * 0.05, 6.8 + i * 0.05)))));
      rings.forEach((m, i) => {
        const n = m.geometry.index.count;
        m.geometry.setDrawRange(0, Math.floor(n * ease.inOut(seg(lt, 5.6 + i * 0.25, 7.0 + i * 0.25)) / 6) * 6);
      });

      // camera: skim the waves, then crane up as the city surfaces
      const u = 0.35 * seg(lt, 0, T) + 0.65 * ease.inOut(seg(lt, 0.4, T));
      cam(camera, u);
      camera.position.y += off;
      camera.fov = lerp(30, 40, smooth(lt, 2, T));
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0025 * (1 - smooth(lt, 2, 5)) + 0.0008, 1.6);
    },
    overlay(g, lt, I, { ui }) {
      env.renderer.shadowMap.autoUpdate = true; // restore global state for other shots
      ui.label(g, lt, { title: 'DWARKA', sub: 'The legendary city of Lord Krishna', at: 1.1, dur: I.dur - 2.2 });
    }
  };
}
