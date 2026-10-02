// "Somnath's Bāṇ Stambh, pointing across the vast southern ocean."
// Golden hour on the Gujarat coast: the Chalukya-style Somnath temple, the sea wall and the
// arrow-topped Bāṇ Stambh. The camera swings in behind the arrow and races out over the sea
// as a golden trail streaks due south to the horizon.
import { rockGeo, mist } from './_stone.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, mergeGeometries } = kit;

  // ---------------------------------------------------------------- sky, light, sea
  // north = +Z, south = -Z, west = +X. Sun low in the south-west.
  const SUN_EL = 2.2;
  const sk = kit.sky(env, { elevation: SUN_EL, azimuth: 160, turbidity: 4, rayleigh: 3.2, mie: 0.0028, mieG: 0.94, sun: 3.2, sunColor: 0xffb070, shadow: 90, envIntensity: 0.8 });
  sk.light.target.position.set(-10, 0, 30);
  sk.light.position.copy(sk.dir).multiplyScalar(400).add(v3(-10, 0, 30));
  scene.fog = new THREE.FogExp2(0xa86e4a, 0.00011);
  scene.add(new THREE.HemisphereLight(0xffd2a8, 0x3a3040, 0.7));
  const sea = kit.ocean(env, { color: 0x05202b, sunColor: 0xffc27a, dir: sk.dir, distortion: 2.2, res: 512 });

  // ---------------------------------------------------------------- materials
  const sand = new THREE.MeshStandardMaterial({ color: 0xf0dcb4, roughness: 0.82, map: kit.stoneTex({ base: '#efdcb6', dark: '#b8a07a', repeat: [2, 2], seed: 21 }) });
  const sandPlain = new THREE.MeshStandardMaterial({ color: 0xe6cfa2, roughness: 0.85, map: kit.stoneTex({ base: '#e9d4aa', dark: '#cbb38a', repeat: [3, 3], seed: 22, blocks: false }) });
  const wallStone = new THREE.MeshStandardMaterial({ color: 0xb59c7c, roughness: 0.9, map: kit.stoneTex({ base: '#b9a382', dark: '#5e5040', repeat: [30, 1.2], seed: 23 }) });
  const paving = new THREE.MeshStandardMaterial({ color: 0xcdb896, roughness: 0.9, map: kit.stoneTex({ base: '#d2bf9c', dark: '#9c8a6c', repeat: [60, 12], seed: 24 }) });
  const gold = kit.goldMaterial({ roughness: 0.25 });
  const bronze = new THREE.MeshStandardMaterial({ color: 0xd8a24a, metalness: 1, roughness: 0.3, envMapIntensity: 1.6, emissive: 0xff9a30, emissiveIntensity: 0 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x4a4038, roughness: 0.95 });
  const saffron = 0xff7a12;

  const add = (geo, mat, x, y, z, ry = 0) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    m.rotation.y = ry;
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
    return m;
  };

  // ---------------------------------------------------------------- sea wall + promenade (top y = 5)
  const TOP = 5;
  // land / plaza
  add(new THREE.BoxGeometry(1400, TOP, 400), paving, 0, TOP / 2, 196);
  // battered seaward face
  const face = add(new THREE.BoxGeometry(1400, 7.5, 3), wallStone, 0, 2.2, -4.4);
  face.rotation.x = -0.32;
  // parapet with coping
  add(new THREE.BoxGeometry(1400, 0.9, 0.7), sandPlain, 0, TOP + 0.45, -3.2);
  add(new THREE.BoxGeometry(1400, 0.18, 0.95), sand, 0, TOP + 0.98, -3.2);
  // boulders / tetrapod-like rubble at the toe of the wall
  {
    const r = rng(5);
    const geo = rockGeo(1, { detail: 1, seed: 3, rough: 0.4 });
    const N = 260;
    const im = new THREE.InstancedMesh(geo, rockMat, N);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    for (let i = 0; i < N; i++) {
      const s = 0.8 + r() * 1.6;
      q.setFromEuler(new THREE.Euler(r() * 6, r() * 6, r() * 6));
      m4.compose(v3((r() - 0.5) * 700, -0.3 + r() * 0.8, -7.5 - r() * 5), q, v3(s, s * 0.8, s));
      im.setMatrixAt(i, m4);
    }
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
  }
  // promenade lamps (warm bulbs coming on)
  {
    const N = 26;
    const post = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 4.2, 6).translate(0, 2.1, 0), new THREE.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.5, metalness: 0.6 }), N);
    const bulb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.22, 10, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc27a).multiplyScalar(5) }), N);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < N; i++) {
      const x = (i - N / 2) * 14 + 7;
      if (Math.abs(x) < 6) continue;
      m4.makeTranslation(x, TOP, -2.2);
      post.setMatrixAt(i, m4);
      m4.makeTranslation(x, TOP + 4.3, -2.2);
      bulb.setMatrixAt(i, m4);
    }
    post.castShadow = true;
    scene.add(post, bulb);
  }

  // ---------------------------------------------------------------- the Bāṇ Stambh (on the wall, x = 0)
  const P = new THREE.Group();
  P.position.set(0, TOP, -1.6);
  scene.add(P);
  const pm = (geo, mat, y) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.y = y;
    m.castShadow = m.receiveShadow = true;
    P.add(m);
    return m;
  };
  pm(new THREE.BoxGeometry(2.6, 0.4, 2.6), sand, 0.2);
  pm(new THREE.BoxGeometry(2.1, 0.5, 2.1), sand, 0.65);
  pm(new THREE.BoxGeometry(1.5, 1.1, 1.5), sandPlain, 1.45);
  pm(new THREE.BoxGeometry(1.7, 0.18, 1.7), sand, 2.05);
  // inscription plaque (faces north, the visitor side)
  {
    const tex = kit.canvasTex(256, 192, (g, w, h) => {
      g.fillStyle = '#2b2118';
      g.fillRect(0, 0, w, h);
      g.strokeStyle = '#c9a25a';
      g.lineWidth = 4;
      g.strokeRect(8, 8, w - 16, h - 16);
      const r = rng(77);
      g.fillStyle = '#d9b56a';
      for (let row = 0; row < 7; row++) {
        g.fillRect(24, 30 + row * 20, w - 48, 2);
        let x = 26;
        while (x < w - 30) {
          const cw = 6 + r() * 12;
          g.fillRect(x, 32 + row * 20, cw, 3 + r() * 6);
          x += cw + 3;
        }
      }
    });
    const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.85), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.4, metalness: 0.3 }));
    pl.position.set(0, 1.45, 0.76);
    P.add(pl);
  }
  // shaft: square with chamfered bands
  pm(new THREE.CylinderGeometry(0.42, 0.5, 3.4, 8, 1).rotateY(Math.PI / 8), sandPlain, 3.85);
  for (const y of [2.4, 3.3, 4.4, 5.35]) pm(new THREE.CylinderGeometry(0.56, 0.56, 0.16, 8).rotateY(Math.PI / 8), sand, y);
  // lotus capital
  const capPts = [[0, 0], [0.45, 0], [0.62, 0.12], [0.75, 0.32], [0.58, 0.45], [0.3, 0.55], [0.28, 0.7], [0, 0.7]].map(([x, y]) => new THREE.Vector2(x, y));
  pm(new THREE.LatheGeometry(capPts, 24), sand, 5.5);
  pm(new THREE.CylinderGeometry(0.1, 0.12, 0.8, 10), bronze, 6.55);
  // the arrow, pointing due south (-Z)
  const arrow = new THREE.Group();
  arrow.position.y = 6.95;
  P.add(arrow);
  {
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 3.2, 10).rotateX(Math.PI / 2), bronze);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.85, 4).rotateX(-Math.PI / 2), bronze);
    head.position.z = -2.0;
    head.scale.x = 0.35;
    const feathers = [];
    for (let k = 0; k < 3; k++) {
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.34, 0.7), bronze);
      f.position.set(0, 0, 1.25);
      f.rotation.z = (k / 3) * Math.PI;
      feathers.push(f);
    }
    const f2 = feathers.map((f) => { const c = f.clone(); c.position.z = 1.0; return c; });
    arrow.add(shaft, head, ...feathers, ...f2);
    arrow.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  }
  const arrowGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#ffcf7a', 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  arrowGlow.position.set(0, TOP + 6.95, -1.6 - 2.3);
  arrowGlow.scale.set(3, 3, 1);
  scene.add(arrowGlow);

  // ---------------------------------------------------------------- Somnath temple (faces east, -X)
  const T = new THREE.Group();
  T.position.set(-40, TOP, 84);
  scene.add(T);
  const tAdd = (obj, x, y, z) => {
    obj.position.set(x, y, z);
    kit.shadowAll(obj);
    T.add(obj);
    return obj;
  };
  const tBox = (w, h, d, x, y, z, mat = sand) => tAdd(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat), x, y + h / 2, z);
  // jagati platform with steps
  tBox(150, 1.2, 70, -40, 0, 0, sandPlain);
  tBox(140, 1.4, 60, -38, 1.2, 0, sand);
  // sanctum (garbhagriha) walls with moulding bands and ratha projections
  const PL = 2.6; // platform top
  const bands = (w, d, x, y0, h, z) => {
    const g = [];
    g.push(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0));
    for (let k = 0; k < 6; k++) {
      const yy = (k / 5) * h;
      const s = k % 2 ? 1.04 : 1.07;
      g.push(new THREE.BoxGeometry(w * s, 0.6, d * s).translate(0, Math.min(yy, h - 0.3) + 0.3, 0));
    }
    // ratha offsets on each face
    g.push(new THREE.BoxGeometry(w * 0.45, h, d * 1.08).translate(0, h / 2, 0));
    g.push(new THREE.BoxGeometry(w * 1.08, h, d * 0.45).translate(0, h / 2, 0));
    const m = new THREE.Mesh(mergeGeometries(g), sand);
    return tAdd(m, x, y0, z);
  };
  const SX = 0; // sanctum centre
  bands(20, 20, SX, PL, 13, 0);
  // main shikhara with clustered urushringas (Solanki/Maru-Gurjara style)
  const shY = PL + 13;
  const mainSh = kit.shikhara({ height: 34, base: 9.2, layers: 30, mat: sand, capMat: gold, rathas: 3 });
  tAdd(mainSh, SX, shY, 0);
  const uru = [[0, 1], [0, -1], [1, 0]]; // north, south, west faces (east joins the mandapa)
  for (const [ux, uz] of uru) {
    const s1 = kit.shikhara({ height: 22, base: 5.6, layers: 20, mat: sand, capMat: sand, rathas: 2 });
    tAdd(s1, SX + ux * 8.6, shY, uz * 8.6);
    const s2 = kit.shikhara({ height: 13, base: 3.6, layers: 12, mat: sand, capMat: sand, rathas: 1 });
    tAdd(s2, SX + ux * 12.4, shY, uz * 12.4);
  }
  for (const [cx, cz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) {
    const s3 = kit.shikhara({ height: 10, base: 2.8, layers: 10, mat: sand, capMat: sand, rathas: 1 });
    tAdd(s3, SX + cx * 9.6, shY, cz * 9.6);
  }
  // flag on the summit
  const shTop = shY + mainSh.userData.top;
  tAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.15, 9, 8), new THREE.MeshStandardMaterial({ color: 0x5a3a1a, roughness: 0.6 })), SX, shTop + 4.5 - 1, 0);
  const fl = kit.flag({ w: 6, h: 3.4, color: saffron, seg: 18 });
  fl.material.emissive = new THREE.Color(0x401000);
  fl.position.set(SX, shTop + 6.4, 0);
  fl.rotation.y = Math.PI * 0.75;
  T.add(fl);
  // gudha mandapa + sabha mandapa (east, -X) with pyramidal samvarana roofs
  bands(24, 26, SX - 24, PL, 10, 0);
  const roof1 = kit.pidha({ base: 27, tiers: 8, tierH: 1.9, mat: sand, capMat: gold });
  tAdd(roof1, SX - 24, PL + 10, 0);
  bands(26, 30, SX - 50, PL, 9, 0);
  const roof2 = kit.pidha({ base: 30, tiers: 8, tierH: 1.7, mat: sand, capMat: gold });
  tAdd(roof2, SX - 50, PL + 9, 0);
  // little bell-finials around the roofs
  for (const [rx, rb] of [[SX - 24, 13], [SX - 50, 15]]) {
    for (const [ax, az] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [0, 1], [0, -1]]) {
      const sm = kit.shikhara({ height: 5, base: 1.6, layers: 6, mat: sand, capMat: sand, rathas: 1 });
      tAdd(sm, rx + ax * (rb - 2), PL + (ax ? 9.6 : 10), az * (rb - 1));
    }
  }
  // entrance porch with pillars
  tBox(14, 0.8, 16, SX - 70, PL, 0);
  for (const pz of [-6, -2, 2, 6]) tAdd(new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.6, 7, 8), sand), SX - 75, PL + 4.3, pz);
  tBox(14, 1.6, 17, SX - 70, PL + 7.8, 0);
  const roof3 = kit.pidha({ base: 15, tiers: 5, tierH: 1.4, mat: sand, capMat: gold });
  tAdd(roof3, SX - 70, PL + 9.4, 0);
  // warm interior / niche glow facing the sea side
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb35a).multiplyScalar(3.5) });
  for (let k = 0; k < 9; k++) {
    const l = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.2), lampMat);
    l.position.set(-75 + k * 9.5, PL + 3, -14.2 - (k > 4 ? 1.5 : 0));
    if (k === 4) continue;
    T.add(l);
  }

  // ---------------------------------------------------------------- golden trail + chevrons on the water
  const TRAIL_LEN = 9000;
  const trailTex = kit.canvasTex(64, 8, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, 'rgba(255,200,110,0)');
    gr.addColorStop(0.35, 'rgba(255,214,140,0.7)');
    gr.addColorStop(0.5, 'rgba(255,248,220,1)');
    gr.addColorStop(0.65, 'rgba(255,214,140,0.7)');
    gr.addColorStop(1, 'rgba(255,200,110,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const trailMat = new THREE.MeshBasicMaterial({ map: trailTex, color: new THREE.Color(0xffc56b).multiplyScalar(9), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const trail = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2).translate(0, 0, -0.5), trailMat);
  trail.position.set(0, 0.25, -30);
  trail.rotation.x = 0.0022;
  for (const mm of [trailMat]) { mm.polygonOffset = true; mm.polygonOffsetFactor = -8; mm.polygonOffsetUnits = -8; }
  trail.renderOrder = 3;
  scene.add(trail);
  // launch beam: from the arrow tip down to the water where the trail begins
  const beamMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const tip = v3(0, TOP + 6.95, -1.6 - 2.4);
  const landing = v3(0, 0.3, -30);
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 1, 8).translate(0, -0.5, 0), beamMat);
  {
    const dvec = landing.clone().sub(tip);
    beam.position.copy(tip);
    beam.quaternion.setFromUnitVectors(v3(0, -1, 0), dvec.clone().normalize());
    beam.geometry.scale(1, dvec.length(), 1);
  }
  scene.add(beam);
  // a wide soft halo under the trail
  const haloMat = trailMat.clone();
  haloMat.color = new THREE.Color(0xff9a40).multiplyScalar(0.9);
  const halo = new THREE.Mesh(trail.geometry, haloMat);
  halo.position.copy(trail.position);
  halo.rotation.x = 0.002;
  halo.renderOrder = 3;
  scene.add(halo);
  // the streaking head
  const head = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#fff0c8', 0.18), color: new THREE.Color(1, 0.85, 0.6).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  scene.add(head);
  // chevrons ">" painted in light, flaring as the head passes
  const NC = 70;
  const chevGeo = (() => {
    const s = new THREE.Shape();
    s.moveTo(-1.6, 0.9);
    s.lineTo(0, -0.9);
    s.lineTo(1.6, 0.9);
    s.lineTo(1.6, 1.6);
    s.lineTo(0, -0.1);
    s.lineTo(-1.6, 1.6);
    s.closePath();
    return new THREE.ShapeGeometry(s).rotateX(-Math.PI / 2);
  })();
  const chevMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd48a).multiplyScalar(3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  const chev = new THREE.InstancedMesh(chevGeo, chevMat, NC);
  chev.frustumCulled = false;
  chev.renderOrder = 3;
  scene.add(chev);
  const chevZ = Array.from({ length: NC }, (_, i) => -36 - Math.pow(i, 1.55) * 9);
  // sparkles kicked up along the trail
  const spark = kit.particles({ count: 900, box: [1, 1, 1], center: [0, 0, 0], size: 0.5, color: '#ffe0a0', opacity: 1, seed: 9 });
  spark.material.fog = false;
  scene.add(spark);

  // ---------------------------------------------------------------- gulls
  const NB = 18;
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.3, -1, 0.35, 0, 0, 0, -0.3, 0, 0, 0.3, 0, 0, -0.3, 1, 0.35, 0], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x2a1c18, side: THREE.DoubleSide }), NB);
  birds.frustumCulled = false;
  scene.add(birds);
  const br = rng(31);
  const B = Array.from({ length: NB }, () => ({ x: (br() - 0.5) * 60, y: 14 + br() * 16, z: -20 - br() * 70, ph: br() * 6, sp: 4 + br() * 3 }));

  // ---------------------------------------------------------------- distant haze cloud bank on the horizon
  const bank = mist(Array.from({ length: 10 }, (_, i) => ({ x: (i - 5) * 900 + 300, y: 80 + (i % 3) * 40, z: -6000, s: 520 + (i % 4) * 120, o: 0.5 })), { color: 0xffb98a, opacity: 0.35, seed: 4, fog: false });
  scene.add(bank);

  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const _c = new THREE.Color();
  for (let i = 0; i < NC; i++) chev.setColorAt(i, _c.setScalar(0));
  const camRig = kit.rig(
    [[11.5, 7.4, -13.5], [8.5, 9.6, -9.5], [4.5, 13.2, 2.5], [0.5, 14.6, 5.5]],
    [[-1.5, 13.4, -1.2], [-1.5, 13.2, 1], [-0.5, 11.5, -6], [0, 10.2, -16]]
  );

  return {
    bloom: { strength: 0.42, radius: 0.5, threshold: 0.94 },
    exposure: 0.46,
    grade: { lift: 0x040201, gain: 0xffe6c4, contrast: 1.24, sat: 1.15, vig: 0.62 },
    update(lt, I) {
      sea.tick(lt);
      fl.userData.tick(lt, 1, 1);
      const launch = 2.15; // "...pointing"
      // ---------------- camera
      const swing = ease.inOut(seg(lt, 0, 2.3));
      camRig(camera, swing);
      camera.fov = lerp(34, 38, swing);
      // race out over the ocean along the arrow line
      const out = seg(lt, 2.6, I.dur);
      if (out > 0) {
        const d = ease.in(Math.min(1, out * 1.15)) * 0.55 + out * 0.45;
        const z = lerp(5.5, -520, d);
        const y = lerp(14.6, 3.6, ease.out(seg(out, 0, 0.45))) + smooth(out, 0.55, 1) * 26;
        camera.position.set(lerp(0.5, 0, out), y, z);
        camera.lookAt(0, lerp(10.2, 4, smooth(out, 0, 0.3)) + smooth(out, 0.5, 1) * 8, z - lerp(21.5, 60, smooth(out, 0, 0.3)));
        camera.fov = lerp(38, 46, smooth(out, 0, 0.5));
      }
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0016 + out * 0.002, 1.4);

      // ---------------- trail
      const tp = seg(lt, launch, launch + 2.5);
      const headZ = tp > 0 ? -30 * Math.pow(TRAIL_LEN / 30, ease.inOutSine(tp) * 0.6 + tp * 0.4) : -30;
      const len = Math.max(0.01, -headZ - 30);
      const bk = smooth(lt, launch - 0.05, launch + 0.15);
      beam.visible = bk > 0;
      beam.scale.set(1, bk, 1);
      beamMat.opacity = bk * (0.5 + 0.5 * (1 - smooth(lt, launch + 1, launch + 2.5)));
      trail.scale.set(2.4, 1, len);
      halo.scale.set(16, 1, len);
      trail.visible = halo.visible = tp > 0;
      trailMat.opacity = smooth(lt, launch, launch + 0.2);
      haloMat.opacity = 0.2 * trailMat.opacity;
      head.visible = tp > 0 && tp < 1;
      head.position.set(0, 1.0 - headZ * 0.0022, headZ);
      const hs = 5 + Math.min(25, -headZ * 0.006);
      head.scale.set(hs * 1.4, hs * 0.6, 1);
      const charge = smooth(lt, launch - 0.5, launch) * (1 - smooth(lt, launch + 0.6, launch + 1.6));
      arrowGlow.material.opacity = charge * 0.9;
      arrowGlow.scale.setScalar(2 + charge * 2.5);
      bronze.emissiveIntensity = charge * 0.8;
      for (let i = 0; i < NC; i++) {
        const z = chevZ[i];
        const passed = headZ < z ? 1 : 0;
        const age = passed ? (z - headZ) / 300 : 0;
        const a = passed * Math.max(0.15, Math.exp(-age * 1.5));
        const s = (0.7 + Math.pow(i, 1.1) * 0.3) * (passed ? 1 : 0.001);
        m4.compose(v3(0, 0.3 - z * 0.0022, z), q.identity(), v3(s, 1, s * (0.8 + a * 0.6)));
        chev.setMatrixAt(i, m4);
        const near = smooth(Math.abs(z - camera.position.z), 15, 70);
        chev.setColorAt(i, _c.setScalar(a * near));
      }
      chev.instanceMatrix.needsUpdate = true;
      chev.instanceColor.needsUpdate = true;
      chevMat.opacity = 0.9;
      spark.userData.animate(lt, (i, t, x, y, z, o) => {
        const ph = (i * 0.61803) % 1;
        const zz = -30 - ph * Math.min(-headZ - 30, 700);
        const born = (zz - headZ) / 120; // seconds-ish since head passed
        const life = clamp(born);
        const alive = headZ < zz && tp > 0 ? 1 : 0;
        o[0] = alive ? x * 6 * (1 + life * 3) : 0;
        o[1] = alive ? 0.4 + (y + 0.5) * 4 * Math.sin(life * Math.PI) : -50;
        o[2] = zz;
      });
      // ---------------- gulls
      for (let i = 0; i < NB; i++) {
        const b = B[i];
        const flap = Math.sin(lt * b.sp * 2 + b.ph);
        q.setFromEuler(new THREE.Euler(0, 0.5 + Math.sin(b.ph) * 0.3, flap * 0.1));
        m4.compose(v3(b.x + lt * b.sp * 0.8, b.y + Math.sin(lt + b.ph) * 0.6, b.z - lt * b.sp * 0.4), q, v3(0.6, 0.6 * flap, 0.6));
        birds.setMatrixAt(i, m4);
      }
      birds.instanceMatrix.needsUpdate = true;
    },
    overlay(g, lt, I, { W, H, ui }) {
      ui.label(g, lt, { title: 'SOMNATH · BĀṆ STAMBH', sub: 'Prabhas Patan, Gujarat', at: 0.45, dur: 2.2, size: 50 });
      ui.caption(g, lt, { text: 'NO LAND IN A STRAIGHT LINE TILL THE SOUTH POLE', at: 2.9, dur: I.dur - 3.1, x: W / 2, y: 120, size: 34, spacing: 9, color: '#fff1d2', glow: 'rgba(255,170,70,0.9)' });
      // thin gold rules either side of the caption
      const a = clamp(seg(lt, 2.9, 3.4));
      if (a > 0) {
        g.save();
        g.globalAlpha = a * 0.9;
        g.fillStyle = '#f3c86a';
        const w = 260 * ease.outExpo(seg(lt, 2.9, 4));
        g.fillRect(W / 2 - 560 - w, 119, w, 2);
        g.fillRect(W / 2 + 560, 119, w, 2);
        g.font = '300 18px Jakarta';
        g.letterSpacing = '6px';
        g.textAlign = 'center';
        g.fillStyle = 'rgba(255,236,200,0.85)';
        g.fillText('— INSCRIPTION ON THE BĀṆ STAMBH', W / 2, 165);
        g.restore();
      }
    }
  };
}
