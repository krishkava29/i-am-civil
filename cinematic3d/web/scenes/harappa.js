// "Long before modern machines, Harappa and Mohenjo-daro demonstrated remarkable urban planning, drainage,
// water management and standardized construction. They observed nature… understood geometry… and built with purpose."
// Late-afternoon Indus Valley city: drone flyover → covered street drains with flowing water → the Great Bath →
// bricks stacking themselves (1:2:4) → rise to top-down while golden grid lines draw across the plan.
import { projUV, merge, boxG, instanceGroup, mat4, glow, toScreen, fitShadow, skyDome, dust } from './_ancient.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, clamp, lerp, rng, v3 } = kit;

  // ------------------------------------------------------------ light + atmosphere
  const S = kit.sky(env, { elevation: 13, azimuth: 292, turbidity: 7, rayleigh: 1.6, mie: 0.006, mieG: 0.82, sun: 4.4, sunColor: 0xffcf98, shadow: 300, envIntensity: 0.6 });
  S.sky.visible = false;
  skyDome(scene, S.dir, { zenith: 0x3d6290, mid: 0xb79a80, horizon: 0xf0c08a, below: 0x6a5240, halo: 0xffa850, haloK: 0.9, haloPow: 6, diskK: 6 });
  const light = S.light;
  scene.fog = new THREE.FogExp2(0xd4a676, 0.0011);
  scene.add(new THREE.HemisphereLight(0xffe2bc, 0x6a4a30, 0.4));

  // ------------------------------------------------------------ materials
  const BRICK_SCALE = 1.12; // texture tile = 4 brick lengths (28 cm bricks)
  const brickMap = kit.brickTex({ base: '#bd7a4e', mortar: '#8d7660', rows: 16, cols: 4, seed: 31 });
  const brick = new THREE.MeshStandardMaterial({ color: 0xffffff, map: brickMap, roughness: 0.92 });
  const brickDark = new THREE.MeshStandardMaterial({ color: 0xc8a890, map: brickMap, roughness: 0.92 });
  const mud = new THREE.MeshStandardMaterial({ color: 0xb48a62, map: kit.noiseTex({ size: 256, scale: 10, lo: 0.75, hi: 1.05, repeat: [1, 1] }), roughness: 1 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x1c130d, roughness: 1 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5a3c24, roughness: 0.85 });

  // ------------------------------------------------------------ ground
  const groundTex = kit.noiseTex({ size: 256, scale: 6, lo: 0.82, hi: 1.0, repeat: [120, 120] });
  const terrain = kit.terrain({
    size: 2600, seg: 160,
    height: (x, z) => {
      const d = Math.max(Math.abs(x + 50) - 330, Math.abs(z - 10) - 230, 0);
      return Math.min(d * 0.02, 1) * (kit.fbm(x * 0.004, z * 0.004, 3) * 6 + 2) - 0.02;
    },
    colors: {
      fn: (c, y, slope, x, z, j) => {
        const d = Math.max(Math.abs(x + 50) - 320, Math.abs(z - 10) - 220, 0);
        const town = new THREE.Color(0xc39a6c);
        if (d <= 0) return c.copy(town).multiplyScalar(0.92 + j * 0.15);
        const f = kit.noise2(Math.floor(x / 60) * 3.1, Math.floor(z / 45) * 1.7);
        const field = f > 0.25 ? new THREE.Color(0x7a8a3c) : f > -0.2 ? new THREE.Color(0xb39a52) : new THREE.Color(0x9a7a4e);
        c.copy(town).lerp(field, clamp(d / 60)).multiplyScalar(0.9 + j * 0.2);
      }
    }
  });
  terrain.material.map = groundTex;
  terrain.castShadow = false;
  // terrain() copies x/z into positions; generate planar uvs for the tiled ground texture
  scene.add(terrain);

  // ------------------------------------------------------------ town layout
  const MX = [-80, 0, 80]; // N–S main streets (x)
  const MZ = [-60, 20, 100]; // E–W main streets (z)
  const X0 = -160, X1 = 160, Z0 = -140, Z1 = 160;
  const SW = 9; // main street width
  const LANE = 2.6;

  // house templates (14 x 14 footprint, inner courtyard)
  function houseTemplate(kind) {
    const g = new THREE.Group();
    const h = kind === 0 ? 3.6 : kind === 1 ? 3.8 : kind === 2 ? 4.2 : 3.4;
    const cy = kind === 3 ? 6 : 5; // courtyard size
    const rw = (14 - cy) / 2;
    const parts = [
      boxG(14, h, rw, 0, h / 2, -(cy / 2 + rw / 2)),
      boxG(14, h, rw, 0, h / 2, cy / 2 + rw / 2),
      boxG(rw, h, cy, -(cy / 2 + rw / 2), h / 2, 0),
      boxG(rw, h, cy, cy / 2 + rw / 2, h / 2, 0)
    ];
    const roofs = [
      boxG(14.1, 0.22, rw + 0.1, 0, h + 0.11, -(cy / 2 + rw / 2)),
      boxG(14.1, 0.22, rw + 0.1, 0, h + 0.11, cy / 2 + rw / 2),
      boxG(rw + 0.1, 0.22, cy, -(cy / 2 + rw / 2), h + 0.11, 0),
      boxG(rw + 0.1, 0.22, cy, cy / 2 + rw / 2, h + 0.11, 0)
    ];
    if (kind === 1 || kind === 2) {
      parts.push(boxG(14, 3, rw, 0, h + 1.5, -(cy / 2 + rw / 2)));
      roofs.push(boxG(14.1, 0.22, rw + 0.1, 0, h + 3.11, -(cy / 2 + rw / 2)));
      parts.push(boxG(14, 0.5, 0.3, 0, h + 0.25, cy / 2 + rw - 0.15)); // parapet
    }
    if (kind === 2) {
      parts.push(boxG(rw, 3, cy, -(cy / 2 + rw / 2), h + 1.5, 0));
      roofs.push(boxG(rw + 0.1, 0.22, cy, -(cy / 2 + rw / 2), h + 3.11, 0));
    }
    if (kind === 0 || kind === 3) parts.push(boxG(14, 0.5, 0.3, 0, h + 0.25, -6.85), boxG(0.3, 0.5, 14, 6.85, h + 0.25, 0));
    // courtyard stair block
    parts.push(boxG(1.2, h * 0.6, 2.4, cy / 2 - 0.6, h * 0.3, -cy / 2 + 1.2));
    g.add(new THREE.Mesh(projUV(merge(parts), BRICK_SCALE), brick));
    g.add(new THREE.Mesh(projUV(merge(roofs), 3), mud));
    // doorways + small windows (dark), roof beams (wood)
    const holes = [boxG(1.3, 2.3, 0.12, -3, 1.15, 7.0), boxG(0.6, 0.5, 0.12, 3.5, h - 0.9, 7.0), boxG(0.12, 0.5, 0.6, 7.0, h - 0.9, -3), boxG(0.12, 2.1, 1.1, -7.0, 1.05, 3)];
    if (kind === 1 || kind === 2) holes.push(boxG(0.6, 0.5, 0.12, -2, h + 1.6, -cy / 2 + 0.01 - 0.0));
    g.add(new THREE.Mesh(merge(holes), dark));
    const beams = [];
    for (let i = 0; i < 6; i++) beams.push(boxG(0.18, 0.18, 0.7, -5.5 + i * 2.2, h - 0.25, 7.2));
    if (kind === 3) {
      // private well in the courtyard
      beams.push(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5).translate(0.9, 1.1, 0.9));
    }
    g.add(new THREE.Mesh(merge(beams), wood));
    if (kind === 3) {
      const ring = new THREE.Mesh(projUV(new THREE.CylinderGeometry(0.9, 0.95, 0.8, 18, 1, true).translate(0, 0.4, 0), BRICK_SCALE), brick);
      ring.material = brick;
      g.add(ring);
      g.add(new THREE.Mesh(new THREE.CircleGeometry(0.85, 18).rotateX(-Math.PI / 2).translate(0, 0.35, 0), dark));
    }
    return g;
  }
  const templates = [0, 1, 2, 3].map(houseTemplate);
  const houseMs = [[], [], [], []];
  const r = rng(2500);
  const blocksX = [X0, ...MX, X1];
  const blocksZ = [Z0, ...MZ, Z1];
  const houseSpots = [];
  const brickSite = { x: 26, z: 168.5 };
  for (let bx = 0; bx < blocksX.length - 1; bx++) {
    for (let bz = 0; bz < blocksZ.length - 1; bz++) {
      const xa = blocksX[bx] + (bx ? SW / 2 : 0);
      const xb = blocksX[bx + 1] - (bx < blocksX.length - 2 ? SW / 2 : 0);
      const za = blocksZ[bz] + (bz ? SW / 2 : 0);
      const zb = blocksZ[bz + 1] - (bz < blocksZ.length - 2 ? SW / 2 : 0);
      const nx = Math.max(1, Math.round((xb - xa) / 16.5));
      const nz = Math.max(1, Math.round((zb - za) / 15));
      const pw = (xb - xa) / nx;
      const pd = (zb - za) / nz;
      for (let i = 0; i < nx; i++) {
        for (let k = 0; k < nz; k++) {
          const cx = xa + (i + 0.5) * pw;
          const cz = za + (k + 0.5) * pd;
          if (r() < 0.05) continue; // a few open plots
          const kind = Math.floor(r() * 4);
          const sx = (pw - LANE) / 14;
          const sz = (pd - 0.6) / 14;
          houseMs[kind].push(new THREE.Matrix4().compose(v3(cx, 0, cz), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), r() < 0.5 ? 0 : Math.PI), v3(sx, 1 + (r() - 0.5) * 0.15, sz)));
          houseSpots.push([cx, cz]);
        }
      }
    }
  }
  templates.forEach((t, i) => scene.add(instanceGroup(t, houseMs[i])));

  // ------------------------------------------------------------ covered street drains with flowing water
  const flowTex = kit.canvasTex(256, 64, (g, w, h) => {
    const rr = rng(4);
    g.fillStyle = '#2d4a4c';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      g.fillStyle = `rgba(${200 + rr() * 55},${220 + rr() * 35},255,${0.15 + rr() * 0.35})`;
      g.fillRect(rr() * w, rr() * h, 10 + rr() * 50, 1 + rr() * 2);
    }
  });
  const flowMat = new THREE.MeshStandardMaterial({ color: 0x9fc4c4, map: flowTex, roughness: 0.08, metalness: 0.1, emissive: 0x16302f, emissiveMap: flowTex, emissiveIntensity: 0.6 });
  const curbs = [];
  const waters = [];
  const slabMs = [];
  const drains = [];
  for (const x of MX) drains.push({ ax: 'z', c: x + 2.4, a: Z0, b: Z1 });
  for (const z of MZ) drains.push({ ax: 'x', c: z + 2.4, a: X0, b: X1 });
  for (const d of drains) {
    const L = d.b - d.a;
    const mid = (d.a + d.b) / 2;
    const bx = (w, hh, l, along, y, across) => (d.ax === 'z' ? boxG(w, hh, l, d.c + across, y, along) : boxG(l, hh, w, along, y, d.c + across));
    curbs.push(bx(0.28, 0.32, L, mid, 0.16, -0.46), bx(0.28, 0.32, L, mid, 0.16, 0.46));
    const wg = new THREE.PlaneGeometry(L, 0.64).rotateX(-Math.PI / 2);
    if (d.ax === 'z') wg.rotateY(Math.PI / 2);
    wg.translate(d.ax === 'z' ? d.c : mid, 0.13, d.ax === 'z' ? mid : d.c);
    const uv = wg.attributes.uv;
    for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * L / 2.5);
    waters.push(wg);
    for (let s = d.a + 0.6; s < d.b; s += 1.12) {
      if (((s - d.a) % 26) > 19) continue; // open inspection stretches
      if (MX.some((x) => Math.abs(s - x) < 6) && d.ax === 'x') continue;
      if (MZ.some((z) => Math.abs(s - z) < 6) && d.ax === 'z') continue;
      const p = d.ax === 'z' ? v3(d.c, 0.36, s) : v3(s, 0.36, d.c);
      slabMs.push(new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), d.ax === 'z' ? 0 : Math.PI / 2 + 0.02 * Math.sin(s)), v3(1.25, 0.09, 1.04)));
    }
  }
  const curbMesh = new THREE.Mesh(projUV(merge(curbs), BRICK_SCALE), brick);
  curbMesh.castShadow = curbMesh.receiveShadow = true;
  scene.add(curbMesh);
  const waterMesh = new THREE.Mesh(merge(waters), flowMat);
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);
  const slabIM = new THREE.InstancedMesh(boxG(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x9a8a72, roughness: 0.9, map: kit.noiseTex({ size: 128, scale: 5, lo: 0.7, hi: 1 }) }), slabMs.length);
  slabMs.forEach((m, i) => slabIM.setMatrixAt(i, m));
  slabIM.castShadow = slabIM.receiveShadow = true;
  scene.add(slabIM);

  // public wells at street corners
  const wellT = new THREE.Group();
  wellT.add(new THREE.Mesh(projUV(new THREE.CylinderGeometry(1.25, 1.35, 0.9, 24, 1, true).translate(0, 0.45, 0), BRICK_SCALE), brick));
  wellT.add(new THREE.Mesh(projUV(new THREE.TorusGeometry(1.3, 0.16, 6, 24).rotateX(Math.PI / 2).translate(0, 0.9, 0), BRICK_SCALE), brick));
  const wellWater = new THREE.MeshStandardMaterial({ color: 0x1b3a3c, roughness: 0.04, metalness: 0.2 });
  wellT.add(new THREE.Mesh(new THREE.CircleGeometry(1.2, 24).rotateX(-Math.PI / 2).translate(0, 0.55, 0), wellWater));
  const wellMs = [];
  for (const x of MX) for (const z of MZ) wellMs.push(mat4(x - 3.2, 0, z - 3.2, 1));
  scene.add(instanceGroup(wellT, wellMs));

  // ------------------------------------------------------------ citadel mound: Great Bath + granary
  const CX = -262, CZ = -10, CT = 12;
  const mound = new THREE.Mesh(projUV(new THREE.CylinderGeometry(Math.SQRT2 * 0.5, Math.SQRT2 * 0.5 * 1.18, 1, 4, 1).rotateY(Math.PI / 4).scale(96, CT, 190).translate(CX, CT / 2, CZ), BRICK_SCALE * 1.6), brickDark);
  mound.castShadow = mound.receiveShadow = true;
  scene.add(mound);
  const moundTop = new THREE.Mesh(projUV(boxG(95.6, 0.1, 189.6, CX, CT + 0.05, CZ), 3), mud);
  moundTop.receiveShadow = true;
  scene.add(moundTop);
  // ramp up to the citadel
  const ramp = new THREE.Mesh(projUV(boxG(10, 1, 40, CX + 60, CT / 2 - 0.5, CZ + 40), BRICK_SCALE), brickDark);
  ramp.geometry.rotateX(0);
  ramp.rotation.z = 0;
  scene.add(ramp);

  // Great Bath: 12 m (N–S) x 7 m (E–W) pool, ~2.4 m deep, steps at the north and south ends
  const BX = CX + 8, BZ = CZ - 30;
  const BP = 2.6; // bath platform height above citadel
  const PT = CT + BP; // platform top
  const bath = [];
  const PW = 7, PL = 12;
  const OW = 40, OL = 30; // platform size (x, z)
  bath.push(boxG((OW - PW) / 2, BP, OL, BX - PW / 2 - (OW - PW) / 4, CT + BP / 2, BZ));
  bath.push(boxG((OW - PW) / 2, BP, OL, BX + PW / 2 + (OW - PW) / 4, CT + BP / 2, BZ));
  bath.push(boxG(PW, BP, (OL - PL) / 2, BX, CT + BP / 2, BZ - PL / 2 - (OL - PL) / 4));
  bath.push(boxG(PW, BP, (OL - PL) / 2, BX, CT + BP / 2, BZ + PL / 2 + (OL - PL) / 4));
  bath.push(boxG(PW, 0.2, PL, BX, CT + 0.1, BZ));
  for (let s = 0; s < 7; s++) {
    const hh = BP - 0.25 - s * 0.33;
    if (hh <= 0) break;
    bath.push(boxG(PW, hh, 0.42, BX, CT + hh / 2, BZ - PL / 2 + 0.21 + s * 0.42));
    bath.push(boxG(PW, hh, 0.42, BX, CT + hh / 2, BZ + PL / 2 - 0.21 - s * 0.42));
  }
  // corridor piers + side rooms around the pool
  const piers = [];
  for (let i = 0; i < 9; i++) {
    for (const side of [-1, 1]) {
      piers.push(boxG(1, 2.6, 1, BX - 12 + i * 3, PT + 1.3, BZ + side * 10.5));
    }
  }
  for (let i = 0; i < 6; i++) for (const side of [-1, 1]) piers.push(boxG(1, 2.6, 1, BX + side * 14.5, PT + 1.3, BZ - 7.5 + i * 3));
  piers.push(boxG(26, 0.5, 1.8, BX, PT + 2.85, BZ - 10.5), boxG(26, 0.5, 1.8, BX, PT + 2.85, BZ + 10.5));
  piers.push(boxG(1.8, 0.5, 18, BX - 14.5, PT + 2.85, BZ), boxG(1.8, 0.5, 18, BX + 14.5, PT + 2.85, BZ));
  // outer rooms
  piers.push(boxG(6, 3.4, 26, BX - 18, PT + 1.7, BZ), boxG(36, 3.2, 3, BX, PT + 1.6, BZ - 13.5));
  const bathMesh = new THREE.Mesh(projUV(merge([...bath, ...piers]), BRICK_SCALE), brick);
  bathMesh.castShadow = bathMesh.receiveShadow = true;
  scene.add(bathMesh);
  const WL = PT - 1.15;
  const poolFallback = new THREE.Mesh(new THREE.PlaneGeometry(PW, PL).rotateX(-Math.PI / 2).translate(BX, WL - 0.02, BZ), new THREE.MeshStandardMaterial({ color: 0x1f4846, roughness: 0.05, metalness: 0.3 }));
  scene.add(poolFallback);
  const pool = kit.ocean(env, { size: 1, color: 0x1a4a46, sunColor: 0xffd29a, dir: S.dir, distortion: 0.35, res: 512 });
  pool.mesh.scale.set(PW, PL, 1);
  pool.mesh.position.set(BX, WL, BZ);
  pool.mesh.material.uniforms.size.value = 30;
  // a well beside the bath
  const bathWell = instanceGroup(wellT, [mat4(BX + 22, PT - BP, BZ + 4, 1)]);
  scene.add(bathWell);
  const bwPlat = new THREE.Mesh(projUV(boxG(8, 0.3, 8, BX + 22, CT + 0.15, BZ + 4), BRICK_SCALE), brick);
  scene.add(bwPlat);

  // granary: brick podium with blocks separated by air channels + timber superstructure
  const GX = CX - 4, GZ = CZ + 40;
  const gran = [boxG(30, 1.6, 50, GX, CT + 0.8, GZ)];
  const granWood = [];
  for (let i = 0; i < 2; i++) {
    for (let k = 0; k < 6; k++) {
      const x = GX - 7 + i * 14;
      const z = GZ - 20 + k * 8;
      gran.push(boxG(11, 2.4, 6.4, x, CT + 1.6 + 1.2, z));
      granWood.push(boxG(11.4, 0.35, 6.8, x, CT + 4 + 2.2, z));
      for (const [px, pz] of [[-5, -3], [5, -3], [-5, 3], [5, 3]]) granWood.push(boxG(0.3, 2.2, 0.3, x + px, CT + 4 + 1.1, z + pz));
    }
  }
  const granMesh = new THREE.Mesh(projUV(merge(gran), BRICK_SCALE), brickDark);
  granMesh.castShadow = granMesh.receiveShadow = true;
  scene.add(granMesh);
  const granWoodMesh = new THREE.Mesh(merge(granWood), wood);
  granWoodMesh.castShadow = true;
  scene.add(granWoodMesh);
  // a few citadel buildings
  const citMs = [[], [], [], []];
  for (let i = 0; i < 10; i++) {
    const x = CX - 30 + (i % 2) * 62;
    const z = CZ - 80 + Math.floor(i / 2) * 36;
    if (Math.abs(x - BX) < 26 && Math.abs(z - BZ) < 20) continue;
    if (Math.abs(x - GX) < 20 && Math.abs(z - GZ) < 30) continue;
    citMs[i % 4].push(new THREE.Matrix4().compose(v3(x, CT, z), new THREE.Quaternion(), v3(1.2, 1.1, 1.2)));
  }
  templates.forEach((t, i) => citMs[i].length && scene.add(instanceGroup(t, citMs[i])));

  // ------------------------------------------------------------ trees, people, dust
  const trees = [];
  const rt = rng(91);
  for (let i = 0; i < 160; i++) {
    const a = rt() * Math.PI * 2;
    const rr = 260 + rt() * 300;
    trees.push([-50 + Math.cos(a) * rr * 1.3, 0, 10 + Math.sin(a) * rr]);
  }
  for (const [x, z] of [[MX[0] + 5.5, 40], [MX[1] - 5.5, -30], [MX[2] + 5.5, 130], [-120, MZ[1] + 5.5], [60, MZ[0] - 5.5], [130, MZ[2] + 5.5]]) trees.push([x, 0, z]);
  scene.add(kit.forest(trees, { scale: [2.2, 3.6], leaf: 0x56692c, bark: 0x4a3524 }));
  const folk = new THREE.Group();
  const pm = new THREE.MeshStandardMaterial({ color: 0x8a6448, roughness: 0.9 });
  const pp = kit.person({ mat: pm, hat: false });
  const folkMs = [];
  const rf = rng(7);
  for (let i = 0; i < 70; i++) {
    const onX = rf() < 0.5;
    const st = onX ? MX[Math.floor(rf() * 3)] : MZ[Math.floor(rf() * 3)];
    const along = onX ? Z0 + rf() * (Z1 - Z0) : X0 + rf() * (X1 - X0);
    const off = (rf() - 0.5) * 5 - 1.2;
    folkMs.push(onX ? mat4(st + off, 0, along, 1, rf() * 6.28) : mat4(along, 0, st + off, 1, rf() * 6.28));
  }
  // people near the drain close-up street
  folkMs.push(mat4(-12, 0, MZ[2] - 1.5, 1, 1.2), mat4(-20, 0, MZ[2] + 0.8, 1, -1.6), mat4(-31, 0, MZ[2] - 2.2, 1, 0.4));
  folk.add(instanceGroup(pp, folkMs));
  scene.add(folk);
  const motes = dust(scene, { count: 1500, box: [120, 30, 120], center: [0, 12, 0], size: 0.35, color: '#ffd9a0', opacity: 0.55, seed: 41 });
  const birds = kit.particles({ count: 30, box: [80, 20, 40], center: [0, 0, 0], size: 1.4, color: '#2b1a10', opacity: 0.9, additive: false, seed: 9 });
  scene.add(birds);

  // ------------------------------------------------------------ bricks stacking themselves (1 : 2 : 4)
  const BL = 0.28, BWd = 0.14, BT = 0.07, GAP = 0.008;
  const bsx = brickSite.x, bsz = brickSite.z;
  const site = new THREE.Group();
  scene.add(site);
  site.add(new THREE.Mesh(projUV(boxG(4, 0.04, 3, bsx, 0.02, bsz), 1), mud));
  const brickGeo = projUV(boxG(BL - GAP, BT - GAP * 0.5, BWd - GAP), 0.12);
  const singleMat = new THREE.MeshStandardMaterial({ color: 0x8e4a30, roughness: 0.88, map: kit.noiseTex({ size: 128, scale: 14, lo: 0.8, hi: 1.0 }) });
  const COURSES = 12, PER = 6;
  const slots = [];
  for (let c = 0; c < COURSES; c++) {
    const y = BT / 2 + c * BT;
    if (c % 2 === 0) {
      for (const zz of [-BWd / 2, BWd / 2]) for (let i = 0; i < PER; i++) slots.push({ p: v3(bsx - (PER * BL) / 2 + BL / 2 + i * BL, y, bsz + zz), ry: 0, c });
    } else {
      for (let i = 0; i < PER * 2; i++) slots.push({ p: v3(bsx - (PER * BL) / 2 + BWd / 2 + i * BWd, y, bsz), ry: Math.PI / 2, c });
    }
  }
  const brickIM = new THREE.InstancedMesh(brickGeo, singleMat, slots.length);
  const rb = rng(17);
  const bcol = new THREE.Color();
  slots.forEach((s, i) => {
    { const v = 0.75 + rb() * 0.4; brickIM.setColorAt(i, bcol.setRGB(v, v * (0.9 + rb() * 0.15), v * (0.85 + rb() * 0.2))); }
    s.from = v3(bsx + 1.6 + rb() * 0.8, 0.1 + rb() * 0.4, bsz + 0.4 + rb() * 0.8);
    s.spin = v3(rb() * 6, rb() * 6, rb() * 6);
  });
  brickIM.castShadow = brickIM.receiveShadow = true;
  brickIM.frustumCulled = false;
  site.add(brickIM);
  // brick pile (static) where they come from
  const pileMs = [];
  for (let i = 0; i < 60; i++) {
    const lay = Math.floor(i / 12);
    const k = i % 12;
    pileMs.push(new THREE.Matrix4().compose(v3(bsx + 1.7 + (k % 3) * (BL + 0.01), BT / 2 + lay * BT, bsz + 0.6 + Math.floor(k / 3) * (BWd + 0.01)), new THREE.Quaternion(), v3(1, 1, 1)));
  }
  const pileIM = new THREE.InstancedMesh(brickGeo, singleMat, pileMs.length);
  pileMs.forEach((m, i) => {
    pileIM.setMatrixAt(i, m);
    { const v = 0.75 + rb() * 0.4; pileIM.setColorAt(i, bcol.setRGB(v, v, v)); }
  });
  pileIM.castShadow = pileIM.receiveShadow = true;
  site.add(pileIM);
  // hero brick for the ratio diagram
  const hero = new THREE.Mesh(brickGeo, new THREE.MeshStandardMaterial({ color: 0x8e4a30, roughness: 0.85, map: singleMat.map }));
  hero.castShadow = true;
  site.add(hero);
  const HERO = v3(bsx - 0.42, 0.5, bsz + 0.78);

  // ------------------------------------------------------------ golden plan lines (top-down reveal)
  const lineMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc45e).multiplyScalar(3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, fog: false });
  const laneMat = lineMat.clone();
  const lines = [];
  const mkLine = (ax, c, a, b, w, mat, delay) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0.5, 0, 0), mat);
    m.position.set(ax === 'x' ? a : c, 9, ax === 'x' ? c : a);
    if (ax === 'z') m.rotation.y = -Math.PI / 2;
    m.userData = { L: b - a, w, delay };
    m.renderOrder = 10;
    scene.add(m);
    lines.push(m);
  };
  MX.forEach((x, i) => mkLine('z', x, Z0 - (x === 0 ? 260 : 10), Z1 + (x === 0 ? 260 : 10), x === 0 ? 2.2 : 1.4, lineMat, 0.2 * i));
  MZ.forEach((z, i) => mkLine('x', z, X0 - (z === 20 ? 330 : 10), X1 + (z === 20 ? 330 : 10), z === 20 ? 2.2 : 1.4, lineMat, 0.3 + 0.2 * i));
  for (let k = 0; k < blocksX.length - 1; k++) {
    for (const zz of [blocksZ[0], blocksZ[blocksZ.length - 1]]) void zz;
  }
  mkLine('x', Z0, X0, X1, 1, laneMat, 1.2);
  mkLine('x', Z1, X0, X1, 1, laneMat, 1.3);
  mkLine('z', X0, Z0, Z1, 1, laneMat, 1.4);
  mkLine('z', X1, Z0, Z1, 1, laneMat, 1.5);
  // citadel outline
  mkLine('x', CZ - 95, CX - 48, CX + 48, 1, laneMat, 1.6);
  mkLine('x', CZ + 95, CX - 48, CX + 48, 1, laneMat, 1.7);
  mkLine('z', CX - 48, CZ - 95, CZ + 95, 1, laneMat, 1.8);
  mkLine('z', CX + 48, CZ - 95, CZ + 95, 1, laneMat, 1.9);
  const nodes = [];
  for (const x of MX) for (const z of MZ) {
    const s = glow('#ffd27a', 16, 0, 0.25);
    s.position.set(x, 9.5, z);
    s.material.depthTest = false;
    s.renderOrder = 11;
    scene.add(s);
    nodes.push(s);
  }

  // ------------------------------------------------------------ cameras
  const camA = kit.rig(
    [[-40, 9, 190], [-40, 11, 120], [-40, 14, 50], [-34, 28, -10], [-20, 52, -50]],
    [[-40, 4, 100], [-40, 3, 30], [-38, 2, -40], [-25, 0, -90], [-5, 0, -120]]
  );
  const T1 = 4.55, T2 = 6.65, T3 = 8.75, T4 = 11.7;
  const cuts = [T1, T2, T3, T4];

  let L1 = 2.71;
  const R = {
    bloom: { strength: 0.55, radius: 0.5, threshold: 0.88 },
    exposure: 1.05,
    grade: { lift: 0x120a06, gain: 0xffe6c4, contrast: 1.14, sat: 1.1, vig: 0.55 },
    update(lt, I) {
      L1 = I.line(1);
      const T = I.dur;
      const cut = lt < T1 ? 0 : lt < T2 ? 1 : lt < T3 ? 2 : lt < T4 ? 3 : 4;
      R.exposure = cut === 3 ? 0.85 : cut === 2 ? 1.15 : 1.05;
      flowTex.offset.x = -lt * 0.9;
      pool.tick(lt);
      pool.mesh.visible = cut === 2;
      motes.userData.drift(lt);
      birds.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x - 120 + t * 10;
        o[1] = 45 + y + Math.sin(t * 5 + i) * 0.4;
        o[2] = z - 40 + t * 2;
      });
      camera.near = 0.5;
      camera.far = 60000;
      scene.fog.density = cut === 4 ? lerp(0.0011, 0.0004, smooth(lt, T4, T4 + 3)) : 0.0011;
      light.shadow.normalBias = 0.5;
      site.visible = cut === 3 || cut === 4 || cut === 0;
      if (cut === 0) {
        // sweeping drone flyover low over the streets, rising to show the grid
        const u = ease.inOut(seg(lt, -0.6, T1 + 0.4));
        camA(camera, u);
        camera.fov = 42;
        motes.position.set(-40, 12, lerp(150, 0, u));
        fitShadow(light, S.dir, v3(-40, 0, lerp(120, -20, u)), 110);
        kit.shake(camera, lt, 0.003, 1.5);
      } else if (cut === 1) {
        // the drain: low dolly following the flowing water along an E–W street
        const k = seg(lt, T1, T2);
        const z = MZ[2] + 2.4;
        camera.position.set(lerp(-1, -9, k), 1.05, z + 1.25);
        camera.lookAt(lerp(-9, -17, k), 0.0, z - 0.1);
        camera.fov = 38;
        motes.position.set(-20, 3, z);
        fitShadow(light, S.dir, v3(-15, 0, z), 30);
        light.shadow.normalBias = 0.05;
        kit.shake(camera, lt, 0.002, 1.2);
      } else if (cut === 2) {
        // Great Bath: arc over the pool from the steps, well in the foreground
        const k = ease.inOut(seg(lt, T2, T3));
        camera.position.set(BX + lerp(-3.2, 2.2, k), PT + lerp(2.4, 1.7, k), BZ - PL / 2 - lerp(4.6, 3.0, k));
        camera.lookAt(BX + lerp(0.6, -0.4, k), WL - 0.6, BZ + 3);
        camera.fov = 40;
        motes.position.set(BX, PT + 4, BZ);
        fitShadow(light, S.dir, v3(BX, PT, BZ), 34);
        light.shadow.normalBias = 0.08;
        kit.shake(camera, lt, 0.0015);
      } else if (cut === 3) {
        // bricks fly in and stack themselves
        const k = seg(lt, T3, T4);
        const a = lerp(-0.42, -0.12, ease.inOut(k));
        const rr = lerp(2.3, 1.75, ease.out(k));
        camera.position.set(bsx + Math.sin(a) * rr - 0.15, 0.62 + k * 0.12, bsz + Math.cos(a) * rr);
        camera.lookAt(bsx - 0.2, 0.42, bsz);
        camera.near = 0.03;
        camera.far = 4000;
        camera.fov = 36;
        motes.position.set(bsx, 1, bsz);
        fitShadow(light, S.dir, v3(bsx, 0.3, bsz), 2.2, 60);
        light.shadow.normalBias = 0.004;
        light.shadow.bias = -0.0002;
        kit.shake(camera, lt, 0.002);
      } else {
        // rise to near top-down: the perfect grid, golden axes drawing across
        const k = ease.inOut(seg(lt, T4, T - 0.2));
        const h = lerp(70, 470, k);
        camera.position.set(lerp(60, -48, k), h, lerp(230, 10 + 40 * (1 - k) + 2, k));
        camera.lookAt(lerp(10, -48, k), 0, lerp(80, 10, k));
        camera.fov = lerp(40, 36, k);
        motes.position.set(0, 10, 60);
        fitShadow(light, S.dir, v3(-50, 0, 10), 300);
        light.shadow.bias = -0.0004;
      }
      camera.updateProjectionMatrix();

      // brick choreography
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      const e = new THREE.Euler();
      const STATIC = 6 * 12;
      const fly0 = T3 + 0.25;
      slots.forEach((s, i) => {
        let p = s.p;
        let rot = s.ry;
        let sp = 0;
        if (i >= STATIC) {
          const j = i - STATIC;
          const t0 = fly0 + j * 0.026;
          const f = ease.out(seg(lt, t0, t0 + 0.42));
          if (lt < t0) {
            m4.makeScale(0, 0, 0);
            brickIM.setMatrixAt(i, m4);
            return;
          }
          p = s.from.clone().lerp(s.p, f);
          p.y += Math.sin(f * Math.PI) * 0.35;
          sp = 1 - f;
        }
        e.set(s.spin.x * sp, rot + s.spin.y * sp, s.spin.z * sp);
        q.setFromEuler(e);
        m4.compose(p, q, v3(1, 1, 1));
        brickIM.setMatrixAt(i, m4);
      });
      brickIM.instanceMatrix.needsUpdate = true;
      const hk = ease.outBack(seg(lt, T3 + 1.0, T3 + 1.6));
      hero.visible = cut === 3 && lt > T3 + 1.0;
      hero.position.copy(HERO).add(v3(0, (1 - hk) * 0.4 + Math.sin(lt * 1.5) * 0.01, 0));
      hero.rotation.set(0.25, -0.6 + (lt - T3) * 0.12, 0.08);
      hero.scale.setScalar(Math.max(0.001, hk));

      // plan lines
      const lk = cut === 4 ? 1 : 0;
      lineMat.opacity = lk * 0.85 * smooth(lt, T4 + 0.3, T4 + 1.2);
      laneMat.opacity = lk * 0.5 * smooth(lt, T4 + 1.4, T4 + 2.4);
      lines.forEach((m) => {
        const d = m.userData;
        const g = ease.inOut(seg(lt, T4 + 0.4 + d.delay, T4 + 2.4 + d.delay));
        m.scale.set(Math.max(0.01, d.L * g), 1, d.w);
      });
      nodes.forEach((s, i) => (s.material.opacity = lk * 0.9 * smooth(lt, T4 + 2.0 + i * 0.08, T4 + 2.6 + i * 0.08)));
    },
    overlay(g, lt, I, { ui, W, H }) {
      ui.label(g, lt, { title: 'HARAPPA · MOHENJO-DARO', sub: 'Indus Valley Civilisation · c. 2500 BCE', at: 0.9, dur: 3.4, size: 46 });
      const C = (text, at, dur, y = 70) => ui.caption(g, lt, { text, at, dur, x: 110, y, align: 'left', size: 22, color: '#fff1d6', glow: 'rgba(255,170,60,0.8)' });
      C('URBAN PLANNING · GRID STREETS', 2.9, T1 - 3.2);
      C('COVERED BRICK DRAINS', T1 + 0.2, T2 - T1 - 0.6);
      C('THE GREAT BATH · WATER MANAGEMENT', T2 + 0.2, T3 - T2 - 0.6);
      // brick ratio HUD
      if (lt > T3 + 1.2 && lt < T4) {
        const a = clamp(Math.min(seg(lt, T3 + 1.2, T3 + 1.6), 1 - seg(lt, T4 - 0.3, T4)));
        hero.updateMatrixWorld();
        const P = (x, y, z) => toScreen(camera, v3(x, y, z).applyMatrix4(hero.matrixWorld), W, H);
        const hx = (BL - GAP) / 2, hy = (BT - GAP * 0.5) / 2, hz = (BWd - GAP) / 2;
        const o = P(-hx, -hy, hz);
        const ends = [[P(-hx, hy, hz), '1'], [P(-hx, -hy, -hz), '2'], [P(hx, -hy, hz), '4']];
        g.save();
        g.globalAlpha = a;
        g.strokeStyle = '#ffd27a';
        g.fillStyle = '#ffe6b0';
        g.lineWidth = 2;
        g.shadowColor = 'rgba(255,180,60,0.9)';
        g.shadowBlur = 10;
        g.font = '700 30px Cinzel';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        for (const [p, t] of ends) {
          const dx = p.x - o.x, dy = p.y - o.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = -dy / len, ny = dx / len;
          const off = 22;
          g.beginPath();
          g.moveTo(o.x + nx * off, o.y + ny * off);
          g.lineTo(p.x + nx * off, p.y + ny * off);
          g.moveTo(o.x + nx * (off - 7), o.y + ny * (off - 7));
          g.lineTo(o.x + nx * (off + 7), o.y + ny * (off + 7));
          g.moveTo(p.x + nx * (off - 7), p.y + ny * (off - 7));
          g.lineTo(p.x + nx * (off + 7), p.y + ny * (off + 7));
          g.stroke();
          g.fillText(t, (o.x + p.x) / 2 + nx * (off + 22), (o.y + p.y) / 2 + ny * (off + 22));
        }
        g.restore();
      }
      ui.caption(g, lt, { text: 'BRICK RATIO  1 : 2 : 4', at: T3 + 1.4, dur: T4 - T3 - 1.9, x: W / 2, y: H - 110, size: 40, font: 'Cinzel', weight: 700, color: '#ffe9bf', glow: 'rgba(255,170,60,0.9)', spacing: 10 });
      ui.caption(g, lt, { text: 'THICKNESS : WIDTH : LENGTH — STANDARDISED ACROSS THE CIVILISATION', at: T3 + 1.8, dur: T4 - T3 - 2.3, x: W / 2, y: H - 64, size: 18, color: '#fff1d6', glow: 'rgba(255,170,60,0.6)', spacing: 4 });
      C('STREETS ALIGNED NORTH–SOUTH · EAST–WEST', T4 + 1.6, I.dur - T4 - 2.2);
    }
  };
  return R;
}
