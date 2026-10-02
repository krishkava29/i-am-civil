// "Civil Engineering is the branch that takes care of the world we build — like a mother takes care
// of her family." Golden hour turning to dusk over a living, cared-for city: warm windows switch on,
// families walk home, bridges light up with traffic, a network of light links the neighbourhoods,
// and the camera rises to a futuristic skyline.
import { gradientSky, keyCam, personGeometry, carGeometry } from './_future.js';

export default async function (env) {
  const { THREE, scene, camera, kit, renderer } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, mergeGeometries } = kit;

  // ---------------------------------------------------------------- sky, light, env
  const sunDir0 = kit.sunDir(7, 250);
  const dome = gradientSky({ top: 0x35588f, mid: 0xffb067, bottom: 0x4a3426, exp: 0.42, sunDir: sunDir0, halo: 0xffc27a, haloK: 1.2, diskK: 5 });
  scene.add(dome);
  {
    const pm = new THREE.PMREMGenerator(renderer);
    const sc = new THREE.Scene();
    sc.add(gradientSky({ top: 0x4a6aa0, mid: 0xffb46e, bottom: 0x3a2a20, radius: 100, exp: 0.42, sunDir: sunDir0, halo: 0xffc27a, haloK: 1.0 }));
    scene.environment = pm.fromScene(sc, 0, 0.1, 1000).texture;
    scene.environmentIntensity = 0.5;
    pm.dispose();
  }
  scene.fog = new THREE.FogExp2(0xe0a070, 0.0011);
  const hemi = new THREE.HemisphereLight(0xffd2a0, 0x3a2a24, 0.7);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffb070, 3.0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  {
    const c = sun.shadow.camera;
    c.left = c.bottom = -260;
    c.right = c.top = 260;
    c.near = 1;
    c.far = 1600;
  }
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.8;
  scene.add(sun, sun.target);

  // ---------------------------------------------------------------- ground + river
  const river = (z) => 12 * Math.sin(z / 140);
  const GS = 1800;
  const groundTex = kit.canvasTex(1024, 1024, (g, w) => {
    const k = w / GS;
    const P = (x) => (x + GS / 2) * k;
    const r = rng(5);
    g.fillStyle = '#6f7a48';
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 1400; i++) {
      g.fillStyle = ['#76814c', '#68733f', '#7d8650', '#5f6b3c'][(r() * 4) | 0];
      g.fillRect(r() * w, r() * w, 6 + r() * 20, 6 + r() * 20);
    }
    // paved city area
    const grd = g.createRadialGradient(P(0), P(0), 200 * k, P(0), P(0), 470 * k);
    grd.addColorStop(0, 'rgba(150,140,124,0.9)');
    grd.addColorStop(1, 'rgba(150,140,124,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#3e3c3c';
    g.lineWidth = 6 * k;
    for (let i = -12; i <= 12; i++) {
      const c = 20 + i * 40;
      g.beginPath();
      g.moveTo(P(c), P(-480));
      g.lineTo(P(c), P(480));
      g.moveTo(P(-480), P(c));
      g.lineTo(P(480), P(c));
      g.stroke();
    }
    g.fillStyle = '#4f5e33';
    for (let z = -900; z < 900; z += 4) g.fillRect(P(river(z) - 34), P(z), 68 * k, 4 * k + 1);
  });
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(GS, GS).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
  ground.receiveShadow = true;
  scene.add(ground);
  const far = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x5c6440, roughness: 1 }));
  far.position.y = -0.3;
  scene.add(far);
  {
    const geo = new THREE.PlaneGeometry(1, 1, 1, 200);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const side = p.getX(i) > 0 ? 1 : -1;
      const z = p.getY(i) * 4000;
      p.setXYZ(i, river(z) + side * 22, 0.25, z);
    }
    geo.computeVertexNormals();
    const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x3a5068, roughness: 0.05, metalness: 0.6, envMapIntensity: 1.4 }));
    scene.add(water);
  }

  // ---------------------------------------------------------------- neighbourhoods
  const hoods = [[-150, 70], [-210, -130], [-90, -250], [150, 60], [230, -150], [120, 240], [-170, 250], [80, -260]];
  const r = rng(31);
  const houseMats = [0, 1, 2, 3].map((k) => kit.buildingMaterial({ color: [0xe8d6bc, 0xd9c2a2, 0xf0e2cc, 0xcdb79a][k], lit: 0xffc27a, litRatio: 0.05, floorH: 2.8, bayW: 2.6, emissive: 2.6, glass: 0x6a6058, roughness: 0.8, metalness: 0.0, seed: 20 + k }));
  const midMats = [0, 1].map((k) => kit.buildingMaterial({ color: [0xcbb8a0, 0xb8a894][k], lit: 0xffcf90, litRatio: 0.05, floorH: 3.4, bayW: 3, emissive: 2.4, glass: 0x22252a, roughness: 0.7, metalness: 0.1, seed: 40 + k }));
  const houses = [[], [], [], []];
  const roofs = [];
  const mids = [[], []];
  const treePos = [];
  const lampPos = [];
  const hoodOf = (x, z) => {
    let best = 0;
    let bd = 1e9;
    hoods.forEach(([hx, hz], i) => {
      const d = Math.hypot(x - hx, z - hz);
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return [best, bd];
  };
  for (let i = -11; i <= 11; i++) {
    for (let j = -11; j <= 11; j++) {
      const bx = i * 40;
      const bz = j * 40;
      const d = Math.hypot(bx, bz);
      if (d > 440 || Math.abs(bx - river(bz)) < 44) continue;
      const [hi, hd] = hoodOf(bx, bz);
      if (Math.abs(bx + 124) < 25 && (bz === 80 || bz === 120)) {
        // the family's lawn: open, with trees at the sides
        for (let k = 0; k < 6; k++) treePos.push([bx + (k % 2 ? 15 : -16), 0, bz - 15 + k * 6]);
        lampPos.push([bx + 20, bz + 6], [bx + 6, bz + 20]);
        continue;
      }
      if (hd < 26) {
        // park at the heart of each neighbourhood
        for (let k = 0; k < 14; k++) treePos.push([bx + (r() - 0.5) * 32, 0, bz + (r() - 0.5) * 32]);
        continue;
      }
      if (hd < 110 || d > 300) {
        // houses: 4 per block
        for (let k = 0; k < 4; k++) {
          const x = bx + (k % 2 ? 9 : -9) + (r() - 0.5) * 2;
          const z = bz + (k < 2 ? -9 : 9) + (r() - 0.5) * 2;
          const w = 9 + r() * 4;
          const dd = 8 + r() * 3;
          const h = 5 + r() * 3.5;
          const m = (r() * 4) | 0;
          houses[m].push({ x, z, w, h, d: dd, hood: hi });
          roofs.push({ x, z, w: w + 1, h: 3 + r() * 1.5, d: dd + 1, y: h, rot: r() < 0.5 ? 0 : Math.PI / 2 });
        }
        if (r() < 0.6) treePos.push([bx + (r() - 0.5) * 6, 0, bz + (r() - 0.5) * 6]);
      } else {
        const n = 1 + ((r() * 2) | 0);
        for (let k = 0; k < n; k++) {
          const x = bx + (n > 1 ? (k ? 8 : -8) : 0);
          mids[(r() * 2) | 0].push({ x, z: bz, w: n > 1 ? 13 : 24, h: 14 + r() * 28, d: 22, hood: hi });
        }
      }
      // street lamps along the block edge
      lampPos.push([bx + 20, bz + 6], [bx + 6, bz + 20]);
      for (let k = 0; k < 2; k++) treePos.push([bx + 17, 0, bz - 12 + k * 18]);
    }
  }
  const box1 = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const instBoxes = (list, mat) => {
    const im = new THREE.InstancedMesh(box1, mat, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach((b, i) => {
      m4.makeScale(b.w, b.h, b.d);
      m4.setPosition(b.x, 0, b.z);
      im.setMatrixAt(i, m4);
    });
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  houses.forEach((l, k) => instBoxes(l, houseMats[k]));
  mids.forEach((l, k) => instBoxes(l, midMats[k]));
  {
    const s = new THREE.Shape();
    s.moveTo(-0.5, 0);
    s.lineTo(0.5, 0);
    s.lineTo(0, 1);
    s.closePath();
    const rg = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    const im = new THREE.InstancedMesh(rg, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), roofs.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const cols = ['#9c4a32', '#7d3b2a', '#a85a3a', '#5e4a44'].map((c) => new THREE.Color(c));
    roofs.forEach((b, i) => {
      q.setFromAxisAngle(v3(0, 1, 0), b.rot);
      m4.compose(v3(b.x, b.y, b.z), q, b.rot ? v3(b.d, b.h, b.w) : v3(b.w, b.h, b.d));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, cols[i % 4]);
    });
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
  }
  for (let k = 0; k < 900; k++) {
    const a = r() * 6.28;
    const d = 440 + r() * 500;
    treePos.push([Math.cos(a) * d, 0, Math.sin(a) * d]);
  }
  for (let z = -800; z < 800; z += 9) for (const s of [-1, 1]) treePos.push([river(z) + s * (27 + r() * 6), 0, z]);
  const trees = kit.forest(treePos, { scale: [1.6, 2.6], seed: 4, leaf: 0x55702e, bark: 0x4a3524 });
  scene.add(trees);
  // street lamps (poles + bulbs that switch on in a wave)
  const lampIM = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 6, 0.25).translate(0, 3, 0), new THREE.MeshStandardMaterial({ color: 0x2a2a2e, roughness: 0.5 }), lampPos.length);
  const bulbIM = new THREE.InstancedMesh(new THREE.SphereGeometry(0.55, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff }), lampPos.length);
  {
    const m4 = new THREE.Matrix4();
    lampPos.forEach(([x, z], i) => {
      m4.makeTranslation(x, 0, z);
      lampIM.setMatrixAt(i, m4);
      m4.makeTranslation(x, 6.1, z);
      bulbIM.setMatrixAt(i, m4);
      bulbIM.setColorAt(i, new THREE.Color(0));
    });
  }
  scene.add(lampIM, bulbIM);
  const lampGlow = (() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(lampPos.flatMap(([x, z]) => [x, 6.2, z]), 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(lampPos.length * 3), 3));
    const m = new THREE.PointsMaterial({ size: 9, map: kit.glowSprite('#ffc27a', 0.2), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    const p = new THREE.Points(g, m);
    p.frustumCulled = false;
    scene.add(p);
    return p;
  })();

  // ---------------------------------------------------------------- bridges with light + traffic
  const bridgeZ = [-170, -10, 160];
  const bridgeLights = [];
  const streams = [];
  const deckMat = new THREE.MeshStandardMaterial({ color: 0xb8afa2, roughness: 0.6 });
  bridgeZ.forEach((bz, k) => {
    const cx = river(bz);
    const g = new THREE.Group();
    g.add(kit.box(70, 1.6, 12, deckMat, cx, 4.2, bz));
    for (const s of [-1, 1]) g.add(kit.box(3, 4, 10, deckMat, cx + s * 18, 2, bz));
    // arch
    const pts = [];
    for (let i = 0; i <= 20; i++) {
      const u = i / 20;
      pts.push(v3(cx - 30 + 60 * u, 5 + Math.sin(u * Math.PI) * 16, 0));
    }
    const arc = new THREE.CatmullRomCurve3(pts);
    for (const s of [-1, 1]) {
      const tube = new THREE.Mesh(new THREE.TubeGeometry(arc, 40, 0.7, 6), new THREE.MeshStandardMaterial({ color: 0xece6dc, roughness: 0.4 }));
      tube.position.z = bz + s * 5.5;
      g.add(tube);
    }
    kit.shadowAll(g);
    scene.add(g);
    // light strips (deck edges + arch)
    const lm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0) });
    for (const s of [-1, 1]) {
      g.add(kit.box(70, 0.3, 0.3, lm, cx, 5.1, bz + s * 6.1, false));
      const t2 = new THREE.Mesh(new THREE.TubeGeometry(arc, 40, 0.35, 5), lm);
      t2.position.z = bz + s * 5.5;
      t2.position.y = 0.6;
      g.add(t2);
    }
    bridgeLights.push(lm);
    // traffic streams linking the districts across the bridge
    for (const [lane, col] of [[-1, 0xfff2d8], [1, 0xff4a2a]]) {
      const cps = [v3(cx - 220, 0.8, bz + lane * 2), v3(cx - 35, 0.8, bz + lane * 2), v3(cx, 5.4, bz + lane * 2), v3(cx + 35, 0.8, bz + lane * 2), v3(cx + 220, 0.8, bz + lane * 2)];
      if (lane > 0) cps.reverse(); // kit.trafficStream needs a positive speed
      const curve = new THREE.CatmullRomCurve3(cps);
      const st = kit.trafficStream(curve, { count: 70, color: col, size: 0.5, speed: 0.03, seed: 10 + k * 3 + lane, intensity: 6 });
      st.userData.k = k;
      scene.add(st);
      streams.push(st);
    }
  });
  // main-road traffic
  for (const [x, z0, z1, col, sp] of [[60, 500, -500, 0xfff2d8, 0.012], [64, -500, 500, 0xff4a2a, 0.012], [-100, 500, -500, 0xfff2d8, 0.01], [-96, -500, 500, 0xff4a2a, 0.01]]) {
    const st = kit.trafficStream(new THREE.LineCurve3(v3(x, 0.8, z0), v3(x, 0.8, z1)), { count: 90, color: col, size: 0.45, speed: sp, seed: x + 77, intensity: 5 });
    st.userData.k = -1;
    scene.add(st);
    streams.push(st);
  }

  // ---------------------------------------------------------------- people walking
  const NP = 260;
  const peopleIM = new THREE.InstancedMesh(personGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7 }), NP + 4);
  peopleIM.frustumCulled = false;
  peopleIM.castShadow = true;
  scene.add(peopleIM);
  const walkers = [];
  const pcol = ['#3b4a6b', '#8a3a3a', '#d9a441', '#2f5d4a', '#e6e0d4', '#6b4a8a', '#c25a2c', '#1f2a36'].map((c) => new THREE.Color(c));
  for (let i = 0; i < NP; i++) {
    const [hx, hz] = hoods[i % hoods.length];
    const road = 20 + 40 * Math.round((r() - 0.5) * 4) + (i % 2 ? hx : hz) - ((i % 2 ? hx : hz) % 40);
    walkers.push({ axis: i % 2 ? 'z' : 'x', road: road + (r() < 0.5 ? -4 : 4), c: i % 2 ? hz : hx, off: r() * 100, sp: (r() < 0.5 ? -1 : 1) * (1.1 + r() * 0.5), s: r() < 0.25 ? 0.62 : 1 });
    peopleIM.setColorAt(i, pcol[i % pcol.length]);
  }
  // the family (two adults, two children) walking home in line 1
  const famBase = v3(-150 + 26, 0, 70 + 38);
  const fam = [[-0.42, 1, '#6b2f3a'], [0.42, 1.05, '#2f3f5f'], [-1.05, 0.6, '#d9a441'], [1.05, 0.62, '#c25a2c']];
  fam.forEach((f, k) => peopleIM.setColorAt(NP + k, new THREE.Color(f[2])));
  // family home: a house with a glowing doorway
  const famHome = v3(-150 + 26, 0, 70 + 12);
  {
    const hm = new THREE.MeshStandardMaterial({ color: 0xf0e2cc, roughness: 0.8 });
    scene.add(kit.box(12, 6, 9, hm, famHome.x, 3, famHome.z));
    const door = kit.box(1.8, 3, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc27a).multiplyScalar(2.2) }), famHome.x, 1.5, famHome.z + 4.55, false);
    scene.add(door);
    for (const wx of [-3.6, 3.6]) scene.add(kit.box(2, 1.6, 0.2, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb060).multiplyScalar(1.5) }), famHome.x + wx, 3.2, famHome.z + 4.55, false));
    const s = new THREE.Shape();
    s.moveTo(-7, 0);
    s.lineTo(7, 0);
    s.lineTo(0, 4.5);
    s.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 10, bevelEnabled: false }).translate(0, 0, -5), new THREE.MeshStandardMaterial({ color: 0x9c4a32, roughness: 0.7 }));
    roof.position.set(famHome.x, 6, famHome.z);
    roof.castShadow = true;
    scene.add(roof);
    const pl = new THREE.PointLight(0xffb060, 25, 14, 2);
    pl.position.set(famHome.x, 2.2, famHome.z + 6);
    scene.add(pl);
  }

  // construction site with a crane (line 2)
  const site = v3(110, 0, -40);
  const crane = kit.crane({ h: 58, jib: 42 });
  crane.position.set(site.x - 14, 0, site.z - 10);
  scene.add(crane);
  {
    const frame = new THREE.Group();
    const cm = new THREE.MeshStandardMaterial({ color: 0x9a948a, roughness: 0.8 });
    for (let f = 0; f < 9; f++) {
      frame.add(kit.box(22, 0.5, 18, cm, 0, f * 3.6 + 0.25, 0));
      if (f < 8) for (const [x, z] of [[-10, -8], [10, -8], [-10, 8], [10, 8], [0, -8], [0, 8]]) frame.add(kit.box(0.7, 3.6, 0.7, cm, x, f * 3.6 + 2.05, z));
    }
    frame.position.copy(site);
    kit.shadowAll(frame);
    scene.add(frame);
  }

  // ---------------------------------------------------------------- light network between neighbourhoods (line 5)
  const net = [];
  const netMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(3.2), transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false });
  const links = [[0, 1], [1, 2], [2, 7], [7, 4], [4, 3], [3, 5], [5, 6], [6, 0], [0, 3], [1, 4], [2, 5], [6, 3]];
  links.forEach(([a, b], k) => {
    const A = v3(hoods[a][0], 2, hoods[a][1]);
    const B = v3(hoods[b][0], 2, hoods[b][1]);
    const M = A.clone().lerp(B, 0.5);
    M.y = 30 + A.distanceTo(B) * 0.12;
    const curve = new THREE.QuadraticBezierCurve3(A, M, B);
    const geo = new THREE.TubeGeometry(curve, 64, 0.9, 6);
    const mesh = new THREE.Mesh(geo, netMat);
    mesh.frustumCulled = false;
    mesh.userData = { total: geo.index.count, k };
    scene.add(mesh);
    net.push(mesh);
  });
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc870).multiplyScalar(2.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const rings = hoods.map(([x, z]) => {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.92, 1, 64).rotateX(-Math.PI / 2), ringMat);
    m.position.set(x, 1.2, z);
    scene.add(m);
    return m;
  });
  const hubGlow = hoods.map(([x, z]) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#ffc870', 0.2), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    s.position.set(x, 8, z);
    s.scale.set(70, 70, 1);
    scene.add(s);
    return s;
  });

  // ---------------------------------------------------------------- futuristic skyline on the horizon
  const skyline = new THREE.Group();
  const futMat = kit.buildingMaterial({ color: 0x1c2533, lit: 0xbfe6ff, litRatio: 0.0, floorH: 4, bayW: 3, emissive: 2.4, glass: 0x182230, roughness: 0.25, metalness: 0.6, seed: 77 });
  const crowns = [];
  const crownMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0) });
  const stripMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0) });
  const fr = rng(12);
  const futGeos = [];
  const crownGeos = [];
  const stripGeos = [];
  for (let k = 0; k < 60; k++) {
    const x = (fr() - 0.5) * 900;
    const z = -560 - fr() * 260;
    const h = 140 + Math.pow(fr(), 1.5) * 340 * (1 - Math.abs(x) / 700);
    const w = 22 + fr() * 22;
    const kind = k % 3;
    let g;
    if (kind === 0) g = new THREE.CylinderGeometry(w * 0.42, w * 0.55, h, 24).translate(0, h / 2, 0);
    else if (kind === 1) g = new THREE.BoxGeometry(w, h, w * 0.8).translate(0, h / 2, 0);
    else g = new THREE.CylinderGeometry(w * 0.2, w * 0.6, h, 6).translate(0, h / 2, 0);
    futGeos.push(g.translate(x, 0, z));
    crownGeos.push(new THREE.TorusGeometry(w * 0.5, 0.9, 6, 32).rotateX(Math.PI / 2).translate(x, h + 2, z));
    crownGeos.push(new THREE.TorusGeometry(w * 0.45, 0.6, 6, 32).rotateX(Math.PI / 2).translate(x, h * 0.66, z));
    stripGeos.push(new THREE.BoxGeometry(0.8, h * 0.9, 0.8).translate(x + w * 0.5, h * 0.45, z + w * 0.3));
    if (fr() < 0.5) stripGeos.push(new THREE.CylinderGeometry(0.4, 0.4, 40, 6).translate(x, h + 20, z));
  }
  skyline.add(new THREE.Mesh(mergeGeometries(futGeos.map((g) => g.toNonIndexed())), futMat));
  skyline.add(new THREE.Mesh(mergeGeometries(crownGeos), crownMat));
  skyline.add(new THREE.Mesh(mergeGeometries(stripGeos.map((g) => g.toNonIndexed())), stripMat));
  scene.add(skyline);
  const beacons = kit.particles({ count: 60, box: [900, 1, 260], center: [0, 420, -690], size: 12, color: '#ff6a5a', opacity: 0, seed: 3 });
  scene.add(beacons);

  // birds circling at golden hour
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 0, 0, 0.4, 0, 0.2, 0, 0, 0, 0.4, 1, 0, 0, 0, 0.2, 0], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x1a1210, side: THREE.DoubleSide }), 11);
  birds.frustumCulled = false;
  scene.add(birds);

  // ---------------------------------------------------------------- camera
  const H0 = v3(hoods[0][0], 0, hoods[0][1]);
  const cam = keyCam([
    { t: 0.0, p: [H0.x + 170, 95, H0.z + 150], l: [H0.x, 8, H0.z], fov: 36 },
    { t: 5.4, p: [H0.x + 210, 70, H0.z - 40], l: [H0.x + 10, 6, H0.z + 10], fov: 36 },
    { t: 5.45, p: [famBase.x + 1.6, 2.3, famBase.z + 13], l: [famHome.x, 2.4, famHome.z + 4.5], fov: 32 },
    { t: 8.8, p: [famBase.x + 0.6, 2.5, famBase.z + 8.6], l: [famHome.x, 2.6, famHome.z + 4.5], fov: 32 },
    { t: 8.85, p: [site.x + 120, 24, site.z + 90], l: [site.x, 30, site.z], fov: 36 },
    { t: 11.7, p: [site.x + 70, 28, site.z + 120], l: [site.x - 20, 26, site.z], fov: 36 },
    { t: 11.75, p: [260, 170, 320], l: [-20, 0, 0], fov: 38 },
    { t: 13.9, p: [180, 150, 360], l: [-30, 0, 20], fov: 38 },
    { t: 13.95, p: [river(-10) + 110, 34, 90], l: [river(-10) - 10, 4, -60], fov: 38 },
    { t: 15.9, p: [river(-10) + 80, 40, 120], l: [river(-10) - 20, 4, -40], fov: 38 },
    { t: 15.95, p: [40, 420, 420], l: [0, 0, -10], fov: 40 },
    { t: 17.85, p: [-40, 380, 380], l: [0, 0, -30], fov: 40 },
    { t: 17.9, p: [30, 60, 330], l: [0, 40, -200], fov: 40 },
    { t: 20.4, p: [10, 200, 330], l: [0, 130, -800], fov: 38 }
  ]);

  const tmpC = new THREE.Color();
  return {
    bloom: { strength: 0.55, radius: 0.55, threshold: 0.88 },
    exposure: 0.9,
    grade: { contrast: 1.1, sat: 1.12, lift: 0x0e0810, gain: 0xffe8cc, vig: 0.55, ca: 0.0015 },
    grain: 0.07,
    update(lt, I) {
      const T = I.dur;
      const dusk = ease.inOutSine(seg(lt, 2, T - 1));
      // sun sinks; sky shifts from golden to dusk violet
      const el = lerp(7, -1.5, dusk);
      const sd = kit.sunDir(el, 250);
      sun.position.copy(sd).multiplyScalar(700);
      sun.target.position.set(0, 0, 0);
      sun.intensity = lerp(3.0, 0.15, smooth(dusk, 0.2, 0.9));
      sun.color.setRGB(1, lerp(0.69, 0.5, dusk), lerp(0.44, 0.35, dusk));
      hemi.intensity = lerp(0.7, 0.35, dusk);
      hemi.color.setRGB(lerp(1, 0.55, dusk), lerp(0.82, 0.5, dusk), lerp(0.63, 0.8, dusk));
      const u = dome.material.uniforms;
      u.uTop.value.setHex(0x35588f).lerp(tmpC.setHex(0x0b1030), dusk);
      u.uMid.value.setHex(0xffb067).lerp(tmpC.setHex(0xd06a6a), smooth(dusk, 0, 0.6)).lerp(tmpC.setHex(0x5a3a6a), smooth(dusk, 0.6, 1));
      u.uBot.value.setHex(0x4a3426).lerp(tmpC.setHex(0x140e18), dusk);
      u.uSun.value.copy(sd);
      u.uHK.value = lerp(1.2, 0.5, dusk);
      u.uDK.value = el > -0.5 ? 5 * (1 - dusk) : 0;
      scene.fog.color.copy(u.uMid.value).lerp(u.uTop.value, 0.35);
      scene.environmentIntensity = lerp(0.5, 0.2, dusk);
      // windows: few lit at first, bloom across districts at "possibilities"
      const L3 = I.line(3);
      const base = lerp(0.06, 0.3, smooth(lt, 0, L3));
      houseMats.forEach((m, k) => (m.userData.uniforms.uLit.value = base + 0.55 * smooth(lt, L3 + k * 0.3, L3 + 0.8 + k * 0.3)));
      midMats.forEach((m, k) => (m.userData.uniforms.uLit.value = base + 0.5 * smooth(lt, L3 + 0.5 + k * 0.4, L3 + 1.3 + k * 0.4)));
      // street lamps: wave outward from the first neighbourhood
      {
        const col = lampGlow.geometry.attributes.color;
        const c = new THREE.Color();
        lampPos.forEach(([x, z], i) => {
          const d = Math.hypot(x - H0.x, z - H0.z);
          const on = smooth(lt, L3 - 0.4 + d * 0.004, L3 + d * 0.004) * 0.85 + 0.15 * smooth(lt, 4, 7);
          c.setRGB(1, 0.72, 0.4).multiplyScalar(on * 3);
          bulbIM.setColorAt(i, c);
          col.setXYZ(i, on * 0.9, on * 0.62, on * 0.32);
        });
        bulbIM.instanceColor.needsUpdate = true;
        col.needsUpdate = true;
      }
      // bridges light up and traffic flows across them at "We connect lives"
      const L4 = I.line(4);
      bridgeLights.forEach((m, k) => m.color.setRGB(1, 0.85, 0.6).multiplyScalar(4 * smooth(lt, L4 - 0.3 + k * 0.25, L4 + 0.3 + k * 0.25)));
      streams.forEach((s) => {
        s.userData.tick(lt);
        const k = s.userData.k;
        const on = k < 0 ? smooth(lt, 6, 9) : smooth(lt, L4 - 0.2 + k * 0.25, L4 + 0.4 + k * 0.25);
        s.visible = on > 0.02;
        s.scale.setScalar(1);
        s.material.color.copy(s.material.userData.base ||= s.material.color.clone()).multiplyScalar(on);
      });
      // light network at "We shape communities"
      const L5 = I.line(5);
      net.forEach((m) => {
        const p = ease.inOut(seg(lt, L5 - 0.2 + m.userData.k * 0.09, L5 + 1.0 + m.userData.k * 0.09));
        m.geometry.setDrawRange(0, Math.floor(p * m.userData.total / 3) * 3);
        m.visible = p > 0;
      });
      netMat.opacity = 1 - smooth(lt, T - 1.2, T);
      rings.forEach((m, k) => {
        const ph = ((lt - L5) * 0.7 + k * 0.13) % 1;
        m.scale.setScalar(5 + ph * 80);
      });
      ringMat.opacity = smooth(lt, L5 - 0.2, L5 + 0.4) * 0.7 * (1 - smooth(lt, T - 1.0, T));
      hubGlow.forEach((s) => (s.material.opacity = smooth(lt, L5, L5 + 0.6) * 0.6));
      // futuristic skyline wakes up
      const L6 = I.line(6);
      const fut = smooth(lt, L6 - 0.6, L6 + 1.0);
      futMat.userData.uniforms.uLit.value = 0.15 + 0.55 * fut;
      const grow = ease.inOut(seg(lt, L6 - 0.4, L6 + 1.6));
      skyline.scale.y = Math.max(0.001, grow);
      skyline.visible = grow > 0.002;
      crownMat.color.setRGB(0.4, 0.9, 1).multiplyScalar(0.3 + 4 * fut);
      stripMat.color.setRGB(1, 0.8, 0.5).multiplyScalar(0.2 + 3 * fut);
      beacons.material.opacity = fut;
      // walkers
      {
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        const yax = v3(0, 1, 0);
        walkers.forEach((w, i) => {
          const s = kit.wrap(w.off + lt * w.sp, 140);
          let x;
          let z;
          if (w.axis === 'x') {
            x = w.c + s;
            z = w.road;
            q.setFromAxisAngle(yax, w.sp > 0 ? Math.PI / 2 : -Math.PI / 2);
          } else {
            x = w.road;
            z = w.c + s;
            q.setFromAxisAngle(yax, w.sp > 0 ? 0 : Math.PI);
          }
          const bob = Math.abs(Math.sin(lt * 7 + i)) * 0.06;
          m4.compose(v3(x, bob, z), q, v3(w.s * 1.6, w.s * 1.6, w.s * 1.6));
          peopleIM.setMatrixAt(i, m4);
        });
        // family walking home toward the glowing door
        const fw = lt * 1.1;
        fam.forEach(([dx, s], k) => {
          const bob = Math.abs(Math.sin(lt * 6 + k * 1.3)) * 0.05;
          q.setFromAxisAngle(yax, Math.PI);
          m4.compose(v3(famBase.x + dx, bob, famBase.z + 6 - fw - (s < 1 ? 0.3 : 0)), q, v3(s * 1.05, s * 1.05, s * 1.05));
          peopleIM.setMatrixAt(NP + k, m4);
        });
        peopleIM.instanceMatrix.needsUpdate = true;
      }
      // crane slew
      crane.userData.top.rotation.y = 0.4 + Math.sin(lt * 0.25) * 0.5;
      // birds
      {
        const m4 = new THREE.Matrix4();
        const q = new THREE.Quaternion();
        for (let i = 0; i < 11; i++) {
          // a small V-formation gliding across the golden sky
          const row = Math.ceil(i / 2);
          const side = i % 2 ? 1 : -1;
          const p = v3(H0.x - 120 + lt * 9 - row * 4, 95 + Math.sin(lt * 2 + i) * 0.5, H0.z - 160 + side * row * 4.5);
          q.setFromEuler(new THREE.Euler(0, -Math.PI / 2, Math.sin(lt * 9 + i) * 0.4));
          const s = 1.5 * (1 - smooth(dusk, 0.5, 0.8));
          m4.compose(p, q, v3(s, s * (0.6 + 0.4 * Math.sin(lt * 10 + i)), s));
          birds.setMatrixAt(i, m4);
        }
        birds.instanceMatrix.needsUpdate = true;
      }
      cam(camera, lt);
      kit.shake(camera, lt, 0.001);
    },
    overlay(g, lt, I, { W, H, ui }) {
      const cap = (text, k, y = 104) => ui.caption(g, lt, { text, at: I.line(k) + 0.25, dur: I.lineEnd(k) - I.line(k) - 0.3, x: W / 2, y, size: 30, spacing: 14, color: '#fff1d8', glow: 'rgba(255,170,80,0.85)', font: 'Cinzel', weight: 700 });
      cap('POSSIBILITIES', 3);
      cap('LIVES', 4);
      cap('COMMUNITIES', 5);
      cap('THE FUTURE', 6);
    }
  };
}
