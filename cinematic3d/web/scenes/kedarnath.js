// "And Kedarnath, standing strong in the challenging Himalayan landscape. / Every structure carried a
// lesson in materials, geometry, environment and human ingenuity."
// Cold blue Himalayan morning: first sun turns the peaks gold, snow falls, mist drifts in the valley.
// A drone shot cranes down from the summits to the grey stone temple with the Bhim Shila behind it;
// then golden blueprint lines trace the temple and four HUD callouts appear in sync with the words.
import { warpTerrain, rockGeo, mist, toScreen, traceMaterial, edgeLines, callout } from './_stone.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, fbm, ridge, mergeGeometries } = kit;

  // ---------------------------------------------------------------- sky + light (north = -Z, east = +X)
  const sk = kit.sky(env, { elevation: 7, azimuth: 70, turbidity: 1.6, rayleigh: 2.4, mie: 0.003, mieG: 0.88, sun: 5.0, sunColor: 0xffa95e, shadow: 110, envIntensity: 0.7 });
  sk.sky.visible = false;
  // painted sky dome: deep cold blue zenith, pale horizon, warm glow toward the rising sun
  const dome = new THREE.Mesh(new THREE.SphereGeometry(30000, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sk.dir.clone() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 uSun; varying vec3 vD;
      void main(){ float h = clamp(vD.y, 0.0, 1.0);
        vec3 zen = vec3(0.035, 0.11, 0.30); vec3 mid = vec3(0.16, 0.34, 0.62); vec3 hor = vec3(0.62, 0.70, 0.80);
        vec3 c = mix(hor, mid, smoothstep(0.0, 0.12, h)); c = mix(c, zen, smoothstep(0.12, 0.7, h));
        float s = max(dot(normalize(vD), uSun), 0.0);
        c += vec3(1.0, 0.62, 0.3) * (pow(s, 6.0) * 0.5 + pow(s, 60.0) * 1.5) * (1.0 - smoothstep(0.0, 0.4, h) * 0.6);
        gl_FragColor = vec4(c, 1.0); }`
  }));
  scene.add(dome);
  const sun = sk.light;
  sun.target.position.set(0, 0, -10);
  sun.position.copy(sk.dir).multiplyScalar(500).add(v3(0, 0, -10));
  scene.add(new THREE.HemisphereLight(0x8fb2ec, 0x3e3a44, 1.5));
  scene.fog = new THREE.FogExp2(0xa9bdd6, 0.000055);

  // ---------------------------------------------------------------- terrain
  const valleyX = (z) => 140 * Math.sin(z / 1900) + 50 * Math.sin(z / 700);
  const PEAKS = [
    [-300, -8200, 3900, 2000], // Kedarnath massif, straight up the valley
    [2300, -6600, 3000, 1500], // Kedar Dome-like shoulder
    [-2900, -5600, 2700, 1400],
    [3600, -1800, 2300, 1200],
    [-3900, -900, 2400, 1300],
    [-3200, 3400, 2200, 1400],
    [3400, 4200, 2300, 1400]
  ];
  const H = (x, z) => {
    const d = Math.abs(x - valleyX(z));
    const r = ridge(x * 0.00028 + 3.1, z * 0.00028 - 1.7, 5);
    const r2 = ridge(x * 0.0011, z * 0.0011 + 4, 3);
    let pk = 0;
    for (const [px, pz, a, s] of PEAKS) pk = Math.max(pk, a * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (s * s)));
    const wall = smooth(d, 420, 3000) * (800 + r * 1500);
    const massif = smooth(-z, 1200, 6000) * 1300;
    const m = Math.max(wall, massif * (0.6 + r * 0.6), pk * (0.75 + r * 0.45));
    const nearT = smooth(Math.hypot(x, z + 20), 160, 520);
    const floor = Math.max(0, -z - 120) * 0.04 + fbm(x * 0.006, z * 0.006, 3) * 4 * nearT;
    return floor + m * (0.94 + r2 * 0.12 * smooth(m, 300, 1200));
  };
  const snowC = new THREE.Color(0xeef3fb);
  const snowBlue = new THREE.Color(0xc9d6ea);
  const rockC = new THREE.Color(0x4a4744);
  const rockD = new THREE.Color(0x2e2c2c);
  const scree = new THREE.Color(0x6f6658);
  const grass = new THREE.Color(0x5d5a3e);
  const land = warpTerrain({
    size: 32000, seg: 320, warp: 0.2, height: H,
    colorFn(c, y, slope, x, z) {
      const j = fbm(x * 0.008, z * 0.008, 3);
      const j2 = fbm(x * 0.012 + 7, z * 0.012, 2);
      // valley floor: patchy fresh snow over brown grass and grey scree
      c.copy(grass).lerp(scree, clamp(0.5 + j));
      c.lerp(snowBlue, clamp(0.45 + j2 * 1.6) * clamp(1 - y / 900));
      // rock on slopes; snow by height, sliding off the steep faces
      c.lerp(rockC, clamp((slope - 0.1) * 4 + j * 0.6));
      c.lerp(rockD, clamp((slope - 0.38) * 3.5 + j2 * 0.3));
      const snowLine = 700 + j * 500;
      const sn = clamp((y - snowLine) / 420) * clamp(1 - (slope - 0.3 - j * 0.12) * 4.5);
      c.lerp(snowC, sn);
    }
  });
  scene.add(land);

  // ---------------------------------------------------------------- materials
  const greyTex = kit.stoneTex({ base: '#aeaca7', dark: '#5a5855', repeat: [3, 2], seed: 41 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, map: greyTex });
  const stoneDark = new THREE.MeshStandardMaterial({ color: 0xc4c2be, roughness: 0.95, map: greyTex });
  const slabTex = kit.stoneTex({ base: '#a19f9a', dark: '#4a4846', repeat: [6, 3], seed: 42 });
  const slab = new THREE.MeshStandardMaterial({ color: 0xe0ddd8, roughness: 0.95, map: slabTex });
  const gold = kit.goldMaterial({ roughness: 0.22 });
  const snowMat = new THREE.MeshStandardMaterial({ color: 0xf2f6fc, roughness: 0.8 });
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x6a6763, roughness: 0.95, map: kit.stoneTex({ base: '#77736d', dark: '#4a4744', blocks: false, seed: 43 }) });

  // ---------------------------------------------------------------- the temple (faces south, +Z)
  const temple = new THREE.Group();
  scene.add(temple);
  const tb = (w, h, d, x, y, z, mat = stone) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = m.receiveShadow = true;
    temple.add(m);
    return m;
  };
  // big stone platform with steps
  tb(46, 1.2, 84, 0, 0, 2, stoneDark);
  tb(36, 1.6, 70, 0, 1.2, 0, slab);
  for (let k = 0; k < 4; k++) tb(12, 0.4, 1.2, 0, 2.8 - 0.4 - k * 0.4 + 0 * k, 35 + k * 1.2, stoneDark);
  const PT = 2.8;
  // garbhagriha (north) + mandapa (south)
  tb(17, 12, 17, 0, PT, -16);
  tb(18.2, 1.0, 18.2, 0, PT, -16, stoneDark); // base moulding
  tb(18, 0.8, 18, 0, PT + 11.2, -16, stoneDark); // cornice
  tb(21, 9.5, 27, 0, PT, 6);
  tb(22.2, 1.0, 28.2, 0, PT, 6, stoneDark);
  tb(22, 0.8, 28, 0, PT + 8.7, 6, stoneDark);
  // pilasters on mandapa sides
  for (let k = 0; k < 6; k++) {
    tb(1.1, 9.5, 1.1, 10.7, PT, -6 + k * 5, stoneDark);
    tb(1.1, 9.5, 1.1, -10.7, PT, -6 + k * 5, stoneDark);
  }
  // mandapa roof: stepped stone pyramid (rectangular) with a ridge
  {
    const geos = [];
    for (let i = 0; i < 6; i++) {
      const k = 1 - i / 7.2;
      geos.push(new THREE.BoxGeometry(22 * k, 1.05, 28 * (0.55 + 0.45 * k)).translate(0, i * 1.05 + 0.52, 0));
    }
    const roof = new THREE.Mesh(mergeGeometries(geos), slab);
    roof.position.set(0, PT + 9.5, 6);
    roof.castShadow = roof.receiveShadow = true;
    temple.add(roof);
    // little finial on the mandapa roof
    const am = kit.amalaka(1.2, 0.8, stone);
    am.position.set(0, PT + 9.5 + 6.6, 6);
    temple.add(am);
    const kk = kit.kalasha(1.6, gold);
    kk.position.set(0, PT + 9.5 + 6.9, 6);
    temple.add(kk);
  }
  // front facade: tall gabled pediment over the entrance
  {
    const s = new THREE.Shape();
    s.moveTo(-9, 0);
    s.lineTo(9, 0);
    s.lineTo(0, 9);
    s.closePath();
    const ped = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 2.4, bevelEnabled: false }), stone);
    ped.position.set(0, PT + 9.5, 19.6);
    ped.castShadow = ped.receiveShadow = true;
    temple.add(ped);
    const s2 = new THREE.Shape();
    s2.moveTo(-6.5, 0);
    s2.lineTo(6.5, 0);
    s2.lineTo(0, 6.5);
    s2.closePath();
    const ped2 = new THREE.Mesh(new THREE.ExtrudeGeometry(s2, { depth: 0.5, bevelEnabled: false }), stoneDark);
    ped2.position.set(0, PT + 10.3, 21.9);
    temple.add(ped2);
    tb(19, 2.2, 2.6, 0, PT + 7.3, 20.9, stoneDark); // lintel band
    // doorway
    const door = new THREE.Mesh(new THREE.BoxGeometry(4.2, 6.2, 0.4), new THREE.MeshStandardMaterial({ color: 0x1a120c, roughness: 0.6, emissive: 0xff9a40, emissiveIntensity: 0.25 }));
    door.position.set(0, PT + 3.1, 19.6);
    temple.add(door);
    const frame = tb(6.4, 7.6, 1.0, 0, PT, 19.2, stoneDark);
    frame.scale.z = 0.6;
  }
  // shikhara over the sanctum, golden kalasha on top
  const sh = kit.shikhara({ height: 15, base: 8.2, layers: 22, mat: stone, capMat: gold, rathas: 2, profile: (k) => 8.2 * (1 - 0.55 * Math.pow(k, 1.35)) });
  sh.position.set(0, PT + 12, -16);
  temple.add(sh);
  const shTop = PT + 12 + sh.userData.top;
  // snow on the roof ledges
  {
    const g = [];
    for (let i = 0; i < 6; i++) {
      const k = 1 - i / 7.2;
      g.push(new THREE.BoxGeometry(22 * k * 0.98, 0.18, 28 * (0.55 + 0.45 * k) * 0.98).translate(0, PT + 9.5 + i * 1.05 + 1.1, 6));
    }
    g.push(new THREE.BoxGeometry(46, 0.15, 84).translate(0, 1.27, 2));
    const sm = new THREE.Mesh(mergeGeometries(g), snowMat);
    sm.receiveShadow = true;
    temple.add(sm);
  }
  // Bhim Shila: the boulder that shielded the temple in 2013 (behind it, uphill)
  const bhim = new THREE.Mesh(rockGeo(6.4, { detail: 4, seed: 7, rough: 0.3, squash: [1.55, 0.78, 0.95] }), rockMat);
  bhim.position.set(9, 4.2, -54);
  bhim.rotation.y = 0.35;
  bhim.castShadow = bhim.receiveShadow = true;
  scene.add(bhim);
  const bhimSnow = new THREE.Mesh(rockGeo(6.2, { detail: 3, seed: 7, rough: 0.3, squash: [1.5, 0.3, 0.9] }), snowMat);
  bhimSnow.position.set(9, 7.6, -54);
  bhimSnow.rotation.y = 0.35;
  scene.add(bhimSnow);

  // ---------------------------------------------------------------- the town, rocks, approach path
  {
    const r = rng(12);
    const N = 70;
    const body = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), N);
    const roofG = new THREE.CylinderGeometry(0.0, 0.75, 0.5, 4, 1).rotateY(Math.PI / 4).translate(0, 0.25, 0);
    const roof = new THREE.InstancedMesh(roofG, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.3 }), N);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const wallCols = [0xd8d0c0, 0xc9b9a0, 0xe3dccf, 0xb9b2a6, 0xcfc3ae];
    const roofCols = [0x8a2e22, 0x2d4f6c, 0x6b6f72, 0x3f5d3a, 0x7b3a2a];
    let n = 0;
    while (n < N) {
      const side = r() < 0.5 ? -1 : 1;
      const z = 60 + r() * 420;
      const x = side * (22 + r() * 120) + valleyX(z) * 0.2;
      if (x > 10 && z < 320) continue;
      const w = 8 + r() * 10, d = 7 + r() * 9, h = 5 + r() * 8;
      const y = H(x, z) - 1;
      q.setFromAxisAngle(v3(0, 1, 0), (r() - 0.5) * 0.3);
      m4.compose(v3(x, y, z), q, v3(w, h, d));
      body.setMatrixAt(n, m4);
      m4.compose(v3(x, y + h, z), q, v3(w * 1.05, 6 + r() * 3, d * 1.05));
      roof.setMatrixAt(n, m4);
      body.setColorAt(n, new THREE.Color(wallCols[n % 5]));
      roof.setColorAt(n, new THREE.Color(roofCols[(n * 3) % 5]));
      n++;
    }
    body.castShadow = body.receiveShadow = roof.castShadow = true;
    scene.add(body, roof);
    // scattered boulders
    const RN = 260;
    const rocks = new THREE.InstancedMesh(rockGeo(1, { detail: 1, seed: 2, rough: 0.45 }), rockMat, RN);
    for (let i = 0; i < RN; i++) {
      const a = r() * Math.PI * 2;
      const dd = 70 + Math.pow(r(), 0.8) * 900;
      const x = Math.cos(a) * dd * 0.9, z = Math.sin(a) * dd - 100;
      const s = 0.6 + Math.pow(r(), 3) * 5;
      q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
      m4.compose(v3(x, H(x, z) + s * 0.2, z), q, v3(s, s * 0.7, s));
      rocks.setMatrixAt(i, m4);
    }
    rocks.castShadow = rocks.receiveShadow = true;
    scene.add(rocks);
    // flat stone plaza around the temple
    const plaza = new THREE.Mesh(new THREE.BoxGeometry(110, 2, 170), new THREE.MeshStandardMaterial({ color: 0x8d8a85, roughness: 0.95, map: kit.stoneTex({ base: '#8e8b86', dark: '#55524e', repeat: [12, 18], seed: 44 }) }));
    plaza.position.set(0, -0.95, 10);
    plaza.receiveShadow = true;
    scene.add(plaza);
    const plazaSnow = new THREE.Mesh(new THREE.PlaneGeometry(110, 170).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xe8eef8, roughness: 0.9, transparent: true, opacity: 0.55, alphaMap: kit.noiseTex({ scale: 6, lo: 0.0, hi: 1.0, repeat: [2, 3] }) }));
    plazaSnow.position.set(0, 0.07, 10);
    plazaSnow.receiveShadow = true;
    scene.add(plazaSnow);
  }

  // ---------------------------------------------------------------- golden blueprint overlay
  const trace = traceMaterial({ color: 0xffbf5a, intensity: 2.2, axis: 'y' });
  trace.uniforms.uFront.value = 4;
  const lines = edgeLines(temple, trace, 25);
  lines.renderOrder = 5;
  scene.add(lines);
  const bhimLines = new THREE.LineSegments(new THREE.WireframeGeometry(rockGeo(6.5, { detail: 1, seed: 7, rough: 0.3, squash: [1.55, 0.78, 0.95] })), trace);
  bhimLines.position.copy(bhim.position);
  bhimLines.rotation.copy(bhim.rotation);
  bhimLines.renderOrder = 5;
  scene.add(bhimLines);
  // dimension lines + ground ring
  const dimMat = traceMaterial({ color: 0xffd38a, intensity: 1.6, axis: 'x' });
  const dims = [];
  {
    const pts = [];
    const L = (a, b) => pts.push(...a, ...b);
    // length along the east side
    L([27, 0.5, -42], [27, 0.5, 46]);
    for (const z of [-42, 46]) L([25, 0.5, z], [29, 0.5, z]);
    // height pole beside the temple
    L([-26, 0, -16], [-26, shTop, -16]);
    for (const y of [0, shTop]) L([-28, y, -16], [-24, y, -16]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
    const ls = new THREE.LineSegments(g, dimMat);
    ls.renderOrder = 5;
    scene.add(ls);
    dims.push(ls);
    const ring = [];
    for (let i = 0; i < 128; i++) {
      const a0 = (i / 128) * Math.PI * 2, a1 = ((i + 1) / 128) * Math.PI * 2;
      ring.push(Math.cos(a0) * 70, 0.4, Math.sin(a0) * 70 - 10, Math.cos(a1) * 70, 0.4, Math.sin(a1) * 70 - 10);
      if (i % 8 === 0) ring.push(Math.cos(a0) * 66, 0.4, Math.sin(a0) * 66 - 10, Math.cos(a0) * 74, 0.4, Math.sin(a0) * 74 - 10);
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.Float32BufferAttribute(ring, 3));
    const ringLines = new THREE.LineSegments(rg, dimMat);
    ringLines.renderOrder = 5;
    scene.add(ringLines);
  }

  // ---------------------------------------------------------------- atmosphere: snow + mist
  const SNOW_BOX = 160;
  const snow = kit.particles({ count: 7000, box: [SNOW_BOX, SNOW_BOX, SNOW_BOX], center: [0, 0, 0], size: 0.5, color: '#ffffff', opacity: 0.95, additive: false, seed: 5 });
  scene.add(snow);
  const r2 = rng(77);
  const mistItems = [];
  for (let i = 0; i < 26; i++) {
    const z = -300 - r2() * 5200;
    const side = i % 2 ? 1 : -1;
    const x = valleyX(z) + side * (800 + r2() * 1600);
    mistItems.push({ x, y: Math.max(200, H(x, z) * 0.55) + r2() * 300, z, s: 500 + r2() * 900, o: 0.55 + r2() * 0.4, ph: r2() * 6 });
  }
  for (let i = 0; i < 7; i++) {
    const a = r2() * Math.PI * 2;
    const d = 300 + r2() * 500;
    mistItems.push({ x: Math.cos(a) * d, y: 8 + r2() * 30, z: Math.sin(a) * d - 60, s: 90 + r2() * 120, o: 0.45, ph: r2() * 6, low: true });
  }
  const mists = mist(mistItems, { color: 0xdfe8f5, opacity: 0.55, seed: 11 });
  scene.add(mists);

  // ---------------------------------------------------------------- camera paths
  const descent = kit.rig(
    [[600, 1500, 3000], [400, 900, 1750], [220, 300, 760], [110, 45, 260], [70, 10, 76]],
    [[-300, 3500, -8200], [-220, 2000, -4600], [-80, 500, -1400], [0, 70, -200], [0, 36, -16]],
    { tension: 0.4 }
  );
  const CTR = v3(0, 12, -16);
  const anchors = {
    mat: v3(10.6, PT + 5, 2),
    geo: v3(4, PT + 12 + 7, -14),
    env: v3(12, 7.5, -54),
    ing: v3(17, 2.2, 22)
  };
  const tmp = v3();

  return {
    bloom: { strength: 0.55, radius: 0.5, threshold: 0.86 },
    exposure: 0.62,
    grade: { lift: 0x0a1524, gain: 0xffeedd, contrast: 1.12, sat: 1.08, vig: 0.55 },
    update(lt, I) {
      const L1 = I.line(1);
      // ---------------- camera
      const dEnd = L1 - 0.1;
      if (lt < dEnd) {
        const u = ease.inOut(seg(lt, 0, dEnd));
        descent(camera, u);
        camera.fov = lerp(30, 48, u);
      } else {
        const u = seg(lt, dEnd, I.dur);
        const az = lerp(0.62, 0.28, ease.inOutSine(u));
        const rad = lerp(118, 96, u);
        const hgt = lerp(10, 18, u);
        camera.position.set(Math.sin(az) * rad, hgt, Math.cos(az) * rad - 16);
        camera.lookAt(CTR.x, lerp(36, 33, u), CTR.z);
        camera.fov = 48;
      }
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0018, 1.2);

      // ---------------- snow around the camera (world-fixed flakes, wrapped)
      const cp = camera.position;
      snow.position.copy(cp);
      snow.userData.animate(lt, (i, t, x, y, z, o) => {
        const sway = Math.sin(t * 0.9 + i * 0.37) * 1.2;
        o[0] = kit.wrap(x + sway + t * 2.5 - cp.x, SNOW_BOX);
        o[1] = kit.wrap(y - t * (2.2 + (i % 5) * 0.35) - cp.y, SNOW_BOX);
        o[2] = kit.wrap(z + Math.cos(t * 0.7 + i) * 1.0 - cp.z, SNOW_BOX);
        if (o[0] * o[0] + o[1] * o[1] + o[2] * o[2] < 9) o[1] += 400; // no giant flakes on the lens
      });
      // ---------------- drifting mist
      mists.children.forEach((s) => {
        const d = s.userData;
        s.position.x = d.x + Math.sin(lt * 0.15 + d.ph) * (d.low ? 8 : 60) + lt * (d.low ? 2 : 12);
        s.material.opacity = d.base * (d.low ? 0.4 + 0.6 * smooth(lt, L1 - 2, L1 + 2) : 1);
      });

      // ---------------- blueprint trace + glow
      const rev = seg(lt, L1 + 0.1, L1 + 2.2);
      trace.uniforms.uReveal.value = lerp(-2, shTop + 6, ease.inOut(rev));
      trace.uniforms.uOp.value = rev > 0 ? 0.9 : 0;
      lines.visible = bhimLines.visible = rev > 0;
      dimMat.uniforms.uReveal.value = lerp(-90, 90, ease.inOut(seg(lt, L1 + 0.6, L1 + 2.8)));
      dimMat.uniforms.uOp.value = 0.8 * smooth(lt, L1 + 0.5, L1 + 0.8);
    },
    overlay(g, lt, I, { W, H: PH, ui }) {
      const L1 = I.line(1);
      ui.label(g, lt, { title: 'KEDARNATH', sub: 'Uttarakhand · 3,583 m', at: 1.4, dur: L1 - 1.9 });
      // callouts in sync with the words (measured from the VO: materials ~1.9s, geometry ~3.2s,
      // environment ~4.25s, ingenuity ~5.5s into line 1)
      const items = [
        { key: 'mat', t: L1 + 1.85, title: 'MATERIALS', sub: 'Massive grey stone slabs', lx: 1300, ly: 470, align: 'left' },
        { key: 'geo', t: L1 + 3.15, title: 'GEOMETRY', sub: 'Tapering stone shikhara', lx: 560, ly: 150, align: 'right' },
        { key: 'env', t: L1 + 4.25, title: 'ENVIRONMENT', sub: 'Bhim Shila shielded it in 2013', lx: 1330, ly: 170, align: 'left' },
        { key: 'ing', t: L1 + 5.4, title: 'INGENUITY', sub: 'Built to endure Himalayan winters', lx: 560, ly: 600, align: 'right' }
      ];
      for (const it of items) {
        const k = seg(lt, it.t - 0.15, it.t + 0.6);
        if (k <= 0) continue;
        const s = toScreen(camera, anchors[it.key], W, PH);
        callout(g, { ax: s.x, ay: s.y, lx: it.lx, ly: it.ly, title: it.title, sub: it.sub, k, align: it.align });
      }
      // bracket around the temple during the trace
      const kb = smooth(lt, L1 + 0.1, L1 + 0.8);
      if (kb > 0) {
        const c = toScreen(camera, v3(0, 14, -10), W, PH);
        ui.bracket(g, c.x, c.y, 520 + 60 * (1 - kb), 470 + 60 * (1 - kb), kb * 0.8, 'rgba(255,205,120,0.9)');
      }
    }
  };
}
