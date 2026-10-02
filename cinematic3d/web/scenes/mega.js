// 1:43 — "Roads became highways. Bridges crossed wider rivers and seas. Tunnels went deeper into mountains.
// Buildings reached higher into the sky. Civil Engineering kept pushing the limits of possibility."
// One night-time mega-city world with hard cuts on every line:
//  A) multi-level highway interchange with light trails   B) cable-stayed bridge over the river at dusk
//  C) tunnel boring machine cutter head with sparks        D) skyscrapers growing with tower cranes on top
//  E) epic wide night skyline (interchange + bridge + towers), camera pulling back and up.
import { sweep, ribbon, trailMaterial, lampRow, frameAt, skyDome, iblFrom, beams, mergedCrane, mergeByMaterial } from './_modern.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, lerp, clamp, rng, mergeGeometries } = kit;

  scene.fog = new THREE.FogExp2(0x1a2236, 0.00022);
  const sunD = v3(0.35, 0.02, -1).normalize();
  const domeOpts = { zenith: 0x050b1c, horizon: 0x24304e, glow: 0xff7a3c, sunDir: sunD, glowPow: 7, glowAmt: 0.55, stars: 0.5, ground: 0x0a0d14 };
  const dome = skyDome(domeOpts);
  scene.add(dome);
  iblFrom(env.renderer, [skyDome({ ...domeOpts, zenith: 0x0d1630, horizon: 0x3a4466, glowAmt: 0.5, glowPow: 4, stars: 0 })], 0.7, scene);
  const hemi = new THREE.HemisphereLight(0x6f86c0, 0x141210, 0.7);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffb27a, 0.6);
  key.position.set(400, 120, -900);
  scene.add(key);

  // ---------------------------------------------------------------- land, river, city
  const RIVER = [420, 1300];
  const water = kit.ocean(env, { color: 0x050f18, sunColor: 0xffa060, dir: v3(sunD.x, 0.2, sunD.z), distortion: 1.4, y: -2, size: 30000 });
  water.mesh.material.uniforms.size.value = 5;
  const darkWater = new THREE.Mesh(new THREE.PlaneGeometry(30000, 30000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x03060a, metalness: 0.8, roughness: 0.38, envMapIntensity: 0.4 }));
  darkWater.position.y = -2;
  scene.add(darkWater);
  const landM = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.95 });
  for (const [x0, x1] of [[-6000, RIVER[0]], [RIVER[1], 7000]]) {
    const land = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, 4, 14000), landM);
    land.position.set((x0 + x1) / 2, -2, 0);
    land.receiveShadow = true;
    scene.add(land);
  }
  const TOWERS = [[120, -470], [230, -560], [40, -620], [180, -720], [320, -430], [-60, -480], [290, -700], [80, -830]];
  const nearTower = (x, z) => TOWERS.some(([tx, tz]) => Math.hypot(x - tx, z - tz) < 70);
  const avoid = (x, z) => (x > RIVER[0] - 60 && x < RIVER[1] + 60) || Math.abs(z) < 45 || Math.abs(x) < 40 || Math.hypot(x, z) < 430 || nearTower(x, z);
  const cityMat = kit.buildingMaterial({ color: 0x1b2029, lit: 0xffcf94, litRatio: 0.34, emissive: 1.1, seed: 4, floorH: 3.5, bayW: 3 });
  const cityW = kit.city({ count: 1500, area: [6000, 6000], center: [-1800, -600], minH: 10, maxH: 95, footprint: [16, 34], mat: cityMat, seed: 5, avoid });
  const cityE = kit.city({ count: 700, area: [3600, 6000], center: [3200, -600], minH: 10, maxH: 120, footprint: [16, 36], mat: cityMat, seed: 6, avoid });
  scene.add(cityW, cityE);
  // street-light carpet
  {
    const r = rng(77);
    const pts = [];
    for (let gx = -4800; gx < 5000; gx += 110) {
      for (let s = -4800; s < 4000; s += 18) {
        for (const [x, z] of [[gx + (r() - 0.5) * 4, s], [s, gx - 600]]) {
          if (x > RIVER[0] - 20 && x < RIVER[1] + 20) continue;
          if (Math.hypot(x, z) < 160 || r() < 0.25) continue;
          pts.push(x, 6, z);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 5, map: kit.glowSprite('#ffb45a', 0.25), transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending })));
  }

  // ---------------------------------------------------------------- roads
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8d8d8c, roughness: 0.8 });
  const laneTex = (lanes) => {
    const t = kit.canvasTex(64, 256, (g, w, h) => {
      g.fillStyle = '#26282c';
      g.fillRect(0, 0, w, h);
      g.fillStyle = '#cfcabd';
      g.fillRect(0, h * 0.03, w, 3);
      g.fillRect(0, h * 0.97 - 3, w, 3);
      for (let k = 1; k < lanes; k++) g.fillRect(0, (h * k) / lanes, w * 0.45, 3);
    }, { repeat: [1 / 12, 1] });
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.7 });
  };
  const trails = [];
  const pillarPts = [];
  const lampGroups = [];
  function road(points, { width = 22, lanes = 3, elevated = true, steps = 300, lampsEvery = 45, density = 0.8, skip = () => false, pillarEvery = 34, tension = 0.5 } = {}) {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => v3(...p)), false, 'catmullrom', tension);
    const h = width / 2 + 0.8;
    if (elevated) scene.add(new THREE.Mesh(sweep(curve, [[-h, 1.0], [-h + 0.4, 1.0], [-h + 0.4, 0], [h - 0.4, 0], [h - 0.4, 1.0], [h, 1.0], [h, -1.3], [h * 0.55, -2.3], [-h * 0.55, -2.3], [-h, -1.3]], steps), concrete));
    const half = width / 2;
    scene.add(new THREE.Mesh(ribbon(curve, -half, -0.4, steps, 0.04), laneTex(lanes)));
    scene.add(new THREE.Mesh(ribbon(curve, 0.4, half, steps, 0.04), laneTex(lanes)));
    for (const [x0, x1, color, dir, seed] of [[-half + 0.4, -0.8, 0xff2a12, 1, 3 + points.length], [0.8, half - 0.4, 0xfff0d8, -1, 9 + points.length]]) {
      const m = trailMaterial({ color, lanes, dir, speed: 38, spacing: 30, len: 26, density, intensity: color === 0xff2a12 ? 8 : 9, seed, width: 0.22, base: 0.15 });
      const mesh = new THREE.Mesh(ribbon(curve, x0, x1, steps, 0.4), m);
      mesh.frustumCulled = false;
      scene.add(mesh);
      trails.push(m);
    }
    if (lampsEvery) {
      const lr = lampRow(curve, { spacing: lampsEvery, offsets: [-h + 0.2, h - 0.2], height: 10, color: 0xffd9a8, glow: 3, halo: 3, haloOpacity: 0.18, arm: 2 });
      scene.add(lr);
      lampGroups.push(lr);
    }
    if (elevated) {
      const L = curve.getLength();
      for (let s = pillarEvery / 2; s < L; s += pillarEvery) {
        const p = curve.getPointAt(s / L);
        if (p.y > 4 && !skip(p)) pillarPts.push([p.x, p.y - 2.3, p.z, width]);
      }
    }
    return curve;
  }
  // Highway A (E-W), elevated, climbs onto the cable-stayed bridge across the river
  const DECKB = 46;
  const hwA = road([[-5200, 9, 0], [-1500, 9, 0], [-400, 9, 0], [0, 9, 0], [220, 14, 0], [380, 34, 0], [520, DECKB, 0], [860, DECKB, 0], [1200, DECKB, 0], [1340, 34, 0], [1500, 14, 0], [1800, 9, 0], [5200, 9, 0]],
    { width: 26, lanes: 3, steps: 900, skip: (p) => p.x > 560 && p.x < 1160 && Math.abs(p.x - 650) > 6 && Math.abs(p.x - 1070) > 6 });
  // Highway B (N-S) at ground level
  road([[0, 0.3, 4800], [0, 0.3, 1200], [0, 0.3, 0], [0, 0.3, -1200], [0, 0.3, -4800]], { width: 22, lanes: 3, elevated: false, steps: 500 });
  // Level-3 flyover (N-S) above both
  road([[60, 0.3, 900], [60, 6, 520], [60, 24, 200], [60, 26, 0], [60, 24, -200], [60, 6, -520], [60, 0.3, -900]], { width: 14, lanes: 2, steps: 260 });
  // directional ramps (turbine style) sweeping between levels
  const RAMPS = [
    [[-420, 9, 16], [-260, 13, 40], [-150, 18, 150], [-60, 14, 260], [-14, 0.3, 420]],
    [[420, 9, -16], [260, 13, -40], [150, 18, -150], [60, 14, -260], [14, 0.3, -420]],
    [[-14, 0.3, -420], [-60, 10, -260], [-200, 20, -170], [-300, 16, -40], [-440, 9, -16]],
    [[14, 0.3, 420], [60, 10, 260], [200, 20, 170], [300, 16, 40], [440, 9.5, 16]],
    [[-520, 9, -16], [-330, 22, -120], [-120, 32, -300], [120, 30, -320], [330, 20, -130], [520, 10, -16]],
    [[-520, 9, 16], [-330, 20, 130], [-120, 28, 300], [120, 31, 310], [330, 22, 120], [520, 10, 16]]
  ];
  RAMPS.forEach((pts, k) => road(pts, { width: 9, lanes: 2, steps: 220, lampsEvery: 40, density: 0.75 }));
  // pillars (instanced)
  {
    const colG = new THREE.CylinderGeometry(1.2, 1.4, 1, 10).translate(0, 0.5, 0);
    const capG = new THREE.BoxGeometry(1, 1.6, 3.2);
    const cols = new THREE.InstancedMesh(colG, concrete, pillarPts.length);
    const caps = new THREE.InstancedMesh(capG, concrete, pillarPts.length);
    const m4 = new THREE.Matrix4();
    pillarPts.forEach(([x, y, z, w], i) => {
      const base = x > RIVER[0] && x < RIVER[1] ? -2 : 0;
      m4.makeScale(w > 20 ? 2 : 1.2, y - base, w > 20 ? 2 : 1.2).setPosition(x, base, z);
      cols.setMatrixAt(i, m4);
      m4.makeScale(w * 0.75, 1, 1).setPosition(x, y - 0.8, z);
      caps.setMatrixAt(i, m4);
    });
    scene.add(cols, caps);
  }

  // ---------------------------------------------------------------- cable-stayed bridge (inverted-Y pylons)
  const bridge = new THREE.Group();
  scene.add(bridge);
  const pylonM = new THREE.MeshStandardMaterial({ color: 0xb9b6ae, roughness: 0.7, emissive: 0x3a3022, emissiveIntensity: 0.6 });
  const cableM = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0.4, emissive: 0xfff1d8, emissiveIntensity: 2.0 });
  const cablePairs = [];
  const PYL = [650, 1070];
  const TOP = DECKB + 125;
  for (const px of PYL) {
    const legs = [];
    for (const s of [-1, 1]) legs.push([v3(px, -2, s * 24), v3(px, DECKB + 52, s * 2.5)]);
    bridge.add(beams(legs, pylonM, { w: 6, h: 7 }));
    bridge.add(beams([[v3(px, DECKB + 50, 0), v3(px, TOP, 0)]], pylonM, { w: 6.5, h: 8 }));
    bridge.add(beams([[v3(px, DECKB - 4, -20), v3(px, DECKB - 4, 20)]], pylonM, { w: 4, h: 3 }));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(9, 10, 6, 12), pylonM);
    cap.position.set(px, 0, 0);
    bridge.add(cap);
    for (let k = 0; k < 16; k++) {
      const ay = DECKB + 66 + k * 3.4;
      for (const dir of [-1, 1]) {
        const dx = dir * (24 + k * 12.5);
        for (const s of [-1, 1]) cablePairs.push([v3(px + dir * 1.2, ay, s * 1.0), v3(px + dx, DECKB + 0.8, s * 13.6)]);
      }
    }
    // aviation light
    const red = new THREE.Mesh(new THREE.SphereGeometry(1.2, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff3020).multiplyScalar(6) }));
    red.position.set(px, TOP + 1, 0);
    bridge.add(red);
  }
  bridge.add(beams(cablePairs, cableM, { w: 0.45, round: true, seg: 4 }));
  // uplight halos at pylon bases
  const pylGlow = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(PYL.flatMap((x) => [x, DECKB + 4, -16, x, DECKB + 4, 16]), 3)),
    new THREE.PointsMaterial({ size: 26, map: kit.glowSprite('#ffd9a0', 0.2), transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  bridge.add(pylGlow);

  // ---------------------------------------------------------------- skyscrapers + cranes
  const towers = [];
  const towerMat = kit.buildingMaterial({ color: 0x1e2633, lit: 0xd8ecff, litRatio: 0.5, emissive: 1.4, seed: 9, floorH: 4, bayW: 2.4, glass: 0x0a1a2c, metalness: 0.6, roughness: 0.25 });
  const towerMat2 = kit.buildingMaterial({ color: 0x252a33, lit: 0xffd6a0, litRatio: 0.45, emissive: 1.3, seed: 10, floorH: 4, bayW: 2.6, glass: 0x10161e, metalness: 0.5, roughness: 0.3 });
  const skelM = new THREE.MeshStandardMaterial({ color: 0x8e8a84, roughness: 0.8 });
  const workLight = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc070).multiplyScalar(5) });
  const r = rng(31);
  TOWERS.forEach(([x, z], i) => {
    const H = [300, 250, 210, 340, 180, 160, 230, 270][i];
    const w = 34 + r() * 14;
    const d = 34 + r() * 14;
    const round = i === 3 || i === 6;
    const geo = round ? new THREE.CylinderGeometry(w / 2, w / 2, 1, 16).translate(0, 0.5, 0) : new THREE.BoxGeometry(w, 1, d).translate(0, 0.5, 0);
    const body = new THREE.Mesh(geo, i % 2 ? towerMat2 : towerMat);
    body.position.set(x, 0, z);
    scene.add(body);
    const building = [0, 1, 3, 6].includes(i);
    const t = { body, H, w, d, x, z, building, round };
    if (building) {
      // unfinished floors: slabs + columns + work lights, crane on top
      const top = new THREE.Group();
      const gs = [];
      const ls = [];
      for (let f = 0; f < 4; f++) {
        gs.push(new THREE.BoxGeometry(w * 0.98, 0.5, (round ? w : d) * 0.98).translate(0, f * 4, 0));
        for (const cx of [-0.42, 0, 0.42]) for (const cz of [-0.42, 0, 0.42]) if (f < 3 || (cx === 0 && cz === 0)) gs.push(new THREE.BoxGeometry(1, 4, 1).translate(cx * w, f * 4 + 2, cz * (round ? w : d)));
      }
      gs.push(new THREE.BoxGeometry(w * 0.3, 10, (round ? w : d) * 0.3).translate(0, 17, 0)); // core rising ahead
      for (const cx of [-0.45, 0.45]) for (const cz of [-0.45, 0.45]) ls.push(new THREE.SphereGeometry(0.7, 6, 4).translate(cx * w, 12.5, cz * (round ? w : d)));
      top.add(new THREE.Mesh(mergeGeometries(gs), skelM), new THREE.Mesh(mergeGeometries(ls), workLight));
      const cc = [0xf2b51d, 0xe8e8e8, 0xd94a1e, 0xf2b51d][towers.filter((q) => q.building).length];
      const crane = mergedCrane({ h: 46, jib: 55, mat: new THREE.MeshStandardMaterial({ color: cc, roughness: 0.5, metalness: 0.3, emissive: cc, emissiveIntensity: 0.35 }) });
      crane.position.set(w * 0.18, 16, -d * 0.1);
      top.add(crane);
      scene.add(top);
      t.top = top;
      t.crane = crane;
    } else {
      // crown light
      const crown = new THREE.Mesh(new THREE.BoxGeometry(w * 0.6, 3, d * 0.6), new THREE.MeshBasicMaterial({ color: new THREE.Color(i % 2 ? 0xffd9a0 : 0x9fd8ff).multiplyScalar(2.5) }));
      crown.position.set(x, H + 1.5, z);
      scene.add(crown);
      const red = new THREE.Mesh(new THREE.SphereGeometry(1, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a18).multiplyScalar(6) }));
      red.position.set(x, H + 14, z);
      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.5, 12, 6), skelM);
      mast.position.set(x, H + 7, z);
      scene.add(red, mast);
      t.red = red;
    }
    towers.push(t);
  });

  // ---------------------------------------------------------------- tunnel set (deep underground, own lighting)
  const tunnel = new THREE.Group();
  tunnel.position.set(0, -3000, 0);
  scene.add(tunnel);
  const R = 7;
  const TL = 260;
  const segTex = kit.canvasTex(512, 256, (g, w, h) => {
    g.fillStyle = '#7d7a73';
    g.fillRect(0, 0, w, h);
    const rr = rng(4);
    for (let i = 0; i < 9000; i++) {
      const v = 90 + rr() * 80;
      g.fillStyle = `rgba(${v},${v},${v * 0.95},0.15)`;
      g.fillRect(rr() * w, rr() * h, 2, 2);
    }
    g.strokeStyle = '#3a3936';
    g.lineWidth = 5;
    g.strokeRect(0, 0, w, h);
    for (let k = 1; k < 6; k++) {
      const x = (k / 6) * w + (k % 2 ? 0 : 20);
      g.beginPath();
      g.moveTo(x, 0);
      g.lineTo(x, h);
      g.stroke();
    }
  }, { repeat: [1, TL / 1.6] });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, TL, 48, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ map: segTex, side: THREE.BackSide, roughness: 0.85 }));
  tube.position.z = -TL / 2;
  tunnel.add(tube);
  // floor, rails, conveyor, vent duct
  const steel = new THREE.MeshStandardMaterial({ color: 0x8a8f96, metalness: 0.8, roughness: 0.35 });
  const ductM = new THREE.MeshStandardMaterial({ color: 0x8a7a2a, roughness: 0.7 });
  tunnel.add(kit.box(9, 0.6, TL, new THREE.MeshStandardMaterial({ color: 0x4a4744, roughness: 0.95 }), 0, -R + 1.6, -TL / 2, false));
  for (const x of [-0.75, 0.75]) tunnel.add(kit.box(0.15, 0.2, TL, steel, x, -R + 2.0, -TL / 2, false));
  tunnel.add(kit.box(1.2, 0.5, TL, new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.8 }), 3.6, -R + 3.4, -TL / 2, false));
  const duct = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, TL, 16).rotateX(Math.PI / 2), ductM);
  duct.position.set(-2.6, R - 2.0, -TL / 2);
  tunnel.add(duct);
  // lamps along the wall
  {
    const lampG = [];
    for (let z = -6; z > -TL + 20; z -= 10) {
      lampG.push(new THREE.BoxGeometry(0.4, 0.4, 1.6).translate(R - 1.0, 1.5, z));
      lampG.push(new THREE.BoxGeometry(0.4, 0.4, 1.6).translate(-R + 1.0, 1.5, z));
    }
    tunnel.add(new THREE.Mesh(mergeGeometries(lampG), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff2d8).multiplyScalar(6) })));
  }
  // TBM: shield + rotating cutter head at the far end
  const TBMZ = -TL + 14;
  const shieldM = new THREE.MeshStandardMaterial({ color: 0x3f6f8a, metalness: 0.7, roughness: 0.35 });
  const headM = new THREE.MeshStandardMaterial({ color: 0x8c8f92, metalness: 0.35, roughness: 0.5 });
  const shield = new THREE.Mesh(new THREE.CylinderGeometry(R - 0.3, R - 0.3, 12, 40, 1, true).rotateX(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x2e4f63, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide }));
  shield.position.z = TBMZ + 6;
  tunnel.add(shield);
  const head = new THREE.Group();
  head.position.z = TBMZ;
  tunnel.add(head);
  {
    const gs = [];
    gs.push(new THREE.CylinderGeometry(R - 0.5, R - 0.5, 0.8, 48).rotateX(Math.PI / 2));
    gs.push(new THREE.CylinderGeometry(1.6, 2.2, 1.6, 20).rotateX(Math.PI / 2).translate(0, 0, 1));
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      gs.push(new THREE.BoxGeometry(R - 1, 1.1, 0.9).translate((R - 1) / 2 + 0.5, 0, 0.75).rotateZ(a));
    }
    const ring = new THREE.TorusGeometry(R - 0.8, 0.35, 8, 48).translate(0, 0, 0.6);
    gs.push(ring);
    head.add(new THREE.Mesh(mergeGeometries(gs.map((g) => g.toNonIndexed())), headM));
    const discs = [];
    const dr = rng(8);
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2;
      for (let j = 0; j < 6; j++) {
        const rad = 1.8 + j * 0.85;
        const g = new THREE.CylinderGeometry(0.35, 0.35, 0.25, 10).rotateZ(Math.PI / 2).translate(0, 0, 1.3);
        g.rotateZ(0);
        g.translate(Math.cos(a + 0.18) * rad, Math.sin(a + 0.18) * rad, 0);
        discs.push(g.toNonIndexed());
      }
    }
    for (let k = 0; k < 40; k++) {
      const a = dr() * Math.PI * 2;
      const rad = 2 + dr() * (R - 2.6);
      discs.push(new THREE.BoxGeometry(0.3, 0.3, 0.5).translate(Math.cos(a) * rad, Math.sin(a) * rad, 1.0).toNonIndexed());
    }
    head.add(new THREE.Mesh(mergeGeometries(discs), new THREE.MeshStandardMaterial({ color: 0xd8cfc0, metalness: 0.4, roughness: 0.35 })));
  }
  // hot glow at the face + sparks
  const faceLight = new THREE.PointLight(0xff9a50, 260, 0, 2);
  faceLight.position.set(1.0, 2.0, TBMZ + 10);
  tunnel.add(faceLight);
  const tunLight = new THREE.PointLight(0xfff0d8, 25, 0, 2);
  tunnel.add(tunLight);
  const SPARKS = 900;
  const sparkMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(4.5, 2.4, 0.9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false });
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.05, 0.05, 1).translate(0, 0, -0.5), sparkMat, SPARKS);
  sparks.frustumCulled = false;
  tunnel.add(sparks);
  const sp = Array.from({ length: SPARKS }, (_, i) => {
    const rr = rng(1000 + i);
    const jet = Math.floor(rr() * 5); // five hot contact zones around the rim
    const rim = rr() < 0.8;
    return { jet, a0: rr() * Math.PI * 2, rad: rim ? R - 0.9 - rr() * 0.6 : 1.5 + rr() * (R - 3), ph: rr(), life: 0.35 + rr() * 0.6, sp: 5 + rr() * 11, spread: rr(), up: rr(), vz: 3 + rr() * 10, rate: 1.1 + rr() * 0.8, rim };
  });
  const sM = new THREE.Matrix4();
  const sQ = new THREE.Quaternion();
  const sV = v3();
  const sP = v3();
  const Z = v3(0, 0, 1);
  const dust = kit.particles({ count: 400, box: [12, 12, 60], center: [0, 0, TBMZ + 25], size: 0.05, color: '#ffe8c8', opacity: 0.35, seed: 13 });
  tunnel.add(dust);

  // ---------------------------------------------------------------- cuts
  const worldG = new THREE.Group();
  for (const o of [...scene.children]) if (o !== tunnel && !o.isLight && o !== water.mesh) worldG.add(o);
  scene.add(worldG);
  const world = [worldG];
  const C = (I) => [0, 1, 2, 3].map((k) => (I.lineEnd(k) + I.line(k + 1)) / 2);
  const rigB = kit.rig([[300, 18, 260], [420, 22, 200], [540, 26, 150]], [[700, 70, 0], [760, 85, 0], [820, 95, 0]]);
  const rigE = kit.rig([[-10, 170, -330], [-100, 210, 80], [-140, 240, 480], [-150, 260, 860]], [[160, 250, -640], [240, 160, -480], [420, 80, -260], [520, 40, -150]], { tension: 0.4 });
  const towerH = (t, lt, I) => {
    if (!t.building) return t.H;
    const [, , c3, c4] = C(I);
    return t.H * lerp(0.52, 1, ease.inOut(seg(lt, c3 - 0.2, c4 + 0.6)));
  };
  let shotIdx = -1;
  const ret = {
    bloom: { strength: 0.7, radius: 0.5, threshold: 0.86 },
    exposure: 1.05,
    grade: { lift: 0x081428, gain: 0xffe8cc, contrast: 1.12, sat: 1.15, vig: 0.55 },
    update(lt, I) {
      const cuts = C(I);
      const cut = cuts.filter((c) => lt >= c).length; // 0..4
      shotIdx = cut;
      water.tick(lt);
      for (const m of trails) m.uniforms.uTime.value = lt;
      const inTunnel = cut === 2;
      ret.bloom.strength = inTunnel ? 0.35 : 0.7;
      ret.bloom.threshold = inTunnel ? 0.95 : 0.86;
      ret.bloom.radius = inTunnel ? 0.25 : 0.5;
      tunnel.visible = inTunnel;
      water.mesh.visible = cut === 1;
      darkWater.visible = cut !== 1;
      for (const o of world) o.visible = !inTunnel;
      scene.fog.color.set(inTunnel ? 0x2a2018 : cut === 1 ? 0x3a3048 : 0x182036);
      scene.fog.density = inTunnel ? 0.006 : cut === 1 ? 0.00035 : cut === 4 ? 0.00018 : 0.00024;
      // sky mood per cut: dusk on the bridge, blue hour for towers, night elsewhere
      const u = dome.material.uniforms;
      u.uHor.value.set(cut === 1 ? 0x5a4a66 : cut === 3 ? 0x2e4a7a : 0x24304e);
      u.uZen.value.set(cut === 1 ? 0x0f1a3a : cut === 3 ? 0x081430 : 0x050b1c);
      u.uGlowAmt.value = cut === 1 ? 1.3 : cut === 3 ? 0.25 : 0.45;
      u.uSun.value.copy(cut === 1 ? v3(0.25, 0.015, -1).normalize() : sunD);
      key.intensity = cut === 1 ? 1.2 : 0.5;
      hemi.intensity = inTunnel ? 0.03 : 0.7;
      scene.environmentIntensity = inTunnel ? 0.06 : 0.7;
      water.mesh.material.uniforms.sunColor.value.set(cut === 1 ? 0xffa060 : 0x30201a);
      water.mesh.material.uniforms.distortionScale.value = cut === 1 ? 1.4 : 0.4;

      // towers grow (line 3) and stay grown afterwards
      for (const t of towers) {
        const h = towerH(t, lt, I);
        t.body.scale.y = h;
        if (t.top) {
          t.top.position.set(t.x, h, t.z);
          t.crane.userData.top.rotation.y = 0.6 + Math.sin(lt * 0.35 + t.x) * 0.5;
          t.crane.userData.red.visible = Math.sin(lt * 5 + t.z) > -0.3;
        }
        if (t.red) t.red.visible = Math.sin(lt * 4 + t.x) > -0.2;
      }

      let fov = 40;
      if (cut === 0) {
        // A: drone over the stacked interchange, light trails flowing
        const k = ease.out(seg(lt, 0, cuts[0]));
        camera.position.set(lerp(-330, -230, k), lerp(190, 140, k), lerp(330, 240, k));
        camera.lookAt(lerp(-20, 10, k), 0, lerp(-10, -30, k));
        fov = 42;
      } else if (cut === 1) {
        // B: low over the river at dusk, gliding toward the cable-stayed pylon
        rigB(camera, ease.inOut(seg(lt, cuts[0], cuts[1])));
        fov = 38;
      } else if (cut === 2) {
        // C: dolly through the bored tunnel toward the spinning cutter head
        const k = ease.out(seg(lt, cuts[1], cuts[2] + 0.4));
        const z = lerp(TBMZ + 70, TBMZ + 16, k);
        camera.position.set(lerp(1.8, 0.6, k), lerp(-1.2, -0.6, k) - 3000, z);
        camera.lookAt(0, -3000 - 0.4, TBMZ);
        tunLight.position.set(0, -2, z - 10);
        head.rotation.z = -lt * 1.6;
        faceLight.intensity = 250 + Math.sin(lt * 23) * 45 + Math.sin(lt * 37) * 30;
        for (let i = 0; i < SPARKS; i++) {
          const q = sp[i];
          const age = (((lt * q.rate + q.ph) % 1) + 1) % 1;
          const tt = age * q.life;
          const emitT = lt - tt;
          const a = q.rim ? (q.jet / 5) * Math.PI * 2 - emitT * 1.6 + (q.spread - 0.5) * 0.25 : q.a0 - emitT * 1.6;
          const ox = Math.cos(a) * q.rad;
          const oy = Math.sin(a) * q.rad;
          // velocity: tangential (with rotation) + outward + toward camera, then gravity
          const tx = Math.sin(a) * 1;
          const ty = -Math.cos(a) * 1;
          const vx = tx * q.sp * 0.6 + Math.cos(a) * q.sp * 0.3 + (q.spread - 0.5) * 4;
          const vy0 = ty * q.sp * 0.6 + Math.sin(a) * q.sp * 0.3 + q.up * 3;
          const vz = q.vz;
          sP.set(ox + vx * tt, oy + vy0 * tt - 4.9 * tt * tt, TBMZ + 1.4 + vz * tt);
          if (sP.y < -R + 2.2) sP.y = -R + 2.2;
          sV.set(vx, vy0 - 9.8 * tt, vz);
          const len = Math.min(2.2, sV.length() * 0.045) * (1 - age * 0.7);
          sQ.setFromUnitVectors(Z, sV.normalize());
          sM.compose(sP, sQ, v3(1, 1, Math.max(0.01, len)));
          sparks.setMatrixAt(i, sM);
        }
        sparks.instanceMatrix.needsUpdate = true;
        dust.userData.animate(lt, (i, t, x, y, zz, o) => {
          o[0] = x + Math.sin(t * 0.5 + i) * 0.3;
          o[1] = y + Math.sin(t * 0.4 + i * 0.7) * 0.3;
          o[2] = zz;
        });
        fov = 46;
      } else if (cut === 3) {
        // D: low angle among the towers as they climb, tilting up to the cranes
        const k = ease.inOut(seg(lt, cuts[2], cuts[3]));
        const h0 = towerH(towers[0], lt, I);
        camera.position.set(lerp(-40, -110, k), lerp(6, 150, k), lerp(-360, -320, k));
        camera.lookAt(lerp(140, 120, k), lerp(h0 * 0.45, h0 + 25, k), lerp(-500, -470, k));
        fov = 52;
      } else {
        // E: pull back and up to the full night skyline
        rigE(camera, ease.inOut(seg(lt, cuts[3], I.dur + 0.3)));
        fov = lerp(44, 38, seg(lt, cuts[3], I.dur));
      }
      camera.fov = fov;
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, cut === 2 ? 0.004 : 0.0018, cut === 2 ? 3 : 1.2);
    }
  };
  return ret;
}
