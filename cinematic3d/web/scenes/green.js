// "But progress is not only about building bigger…" — a bright, hopeful morning in a sustainable
// city: vertical-forest towers, solar roofs that tilt and glint, wind turbines, a rainwater
// harvesting house and a pavilion of bamboo & recycled blocks. Ends pulling back to space until
// the city sits on a glowing blue-green planet.
import { gradientSky, windTurbine, carGeometry, glowPoints, Bricks } from './_future.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, fbm, noise2, noise3, mergeGeometries } = kit;
  const DBG = new URLSearchParams(location.search).get('dbg') || '';
  const R = 2500; // planet radius — the city sits on its top
  const PC = v3(0, -R, 0);
  const hill = (x, z) => {
    const r = Math.hypot(x, z);
    return smooth(r, 270, 360) * (16 + 14 * fbm(x * 0.006, z * 0.006, 3)) * (1 - smooth(r, 600, 760));
  };
  const gy = (x, z) => Math.sqrt(Math.max(0, R * R - x * x - z * z)) - R + hill(x, z);

  // ---------------------------------------------------------------- sky + light
  const SKY = kit.sky(env, { elevation: 26, azimuth: 118, turbidity: 3.5, rayleigh: 1.6, mie: 0.004, sun: 3.0, sunColor: 0xfff0d6, shadow: 150, envIntensity: 0.4 });
  const sun = SKY.light;
  const sunDir = SKY.dir.clone();
  scene.add(new THREE.HemisphereLight(0xcfe6ff, 0x5d7a3a, 0.55));
  SKY.sky.visible = false;
  const dome = gradientSky({ top: 0x2f72c6, mid: 0xbdd9f0, bottom: 0x9fb7a0, exp: 0.55, sunDir, halo: 0xfff1d8, haloK: 0.55, diskK: 3 });
  scene.add(dome);
  const fog = new THREE.FogExp2(0xbdd9f0, 0.0006);
  scene.fog = fog;
  const aimShadow = (x, z, size) => {
    sun.target.position.set(x, 0, z);
    sun.position.copy(sunDir).multiplyScalar(500).add(sun.target.position);
    const c = sun.shadow.camera;
    c.left = c.bottom = -size;
    c.right = c.top = size;
    c.updateProjectionMatrix();
  };

  // ---------------------------------------------------------------- ground cap (city + fields)
  const river = (z) => -96 + 26 * Math.sin(z / 130) + 10 * Math.sin(z / 47);
  const GS = 2000;
  const groundTex = kit.canvasTex(1024, 1024, (g, w) => {
    const k = w / GS;
    const P = (x) => (x + GS / 2) * k;
    const r = rng(21);
    g.fillStyle = '#6f9444';
    g.fillRect(0, 0, w, w);
    // patchwork fields outside the city
    for (let i = 0; i < 900; i++) {
      const x = (r() - 0.5) * GS;
      const z = (r() - 0.5) * GS;
      if (Math.hypot(x, z) < 290) continue;
      const cols = ['#7fa04a', '#5f8a3a', '#9aa955', '#6c9a48', '#b3ac63', '#557f35', '#88a957'];
      g.save();
      g.translate(P(x), P(z));
      g.rotate(r() * 0.5);
      g.fillStyle = cols[(r() * cols.length) | 0];
      g.fillRect(-r() * 30 - 10, -r() * 30 - 10, 20 + r() * 40, 20 + r() * 40);
      g.restore();
    }
    // city paving + parks
    const grd = g.createRadialGradient(P(0), P(0), 150 * k, P(0), P(0), 300 * k);
    grd.addColorStop(0, 'rgba(196,192,178,1)');
    grd.addColorStop(1, 'rgba(196,192,178,0)');
    g.fillStyle = grd;
    g.fillRect(0, 0, w, w);
    // roads every 48 units (offset 24) inside the city, plus a ring road
    g.strokeStyle = '#5b6066';
    g.lineWidth = 7 * k;
    for (let i = -7; i <= 7; i++) {
      const c = 24 + 48 * i;
      const L = Math.sqrt(Math.max(0, 300 * 300 - c * c));
      g.beginPath();
      g.moveTo(P(c), P(-L));
      g.lineTo(P(c), P(L));
      g.moveTo(P(-L), P(c));
      g.lineTo(P(L), P(c));
      g.stroke();
    }
    g.lineWidth = 9 * k;
    g.beginPath();
    g.arc(P(0), P(0), 310 * k, 0, Math.PI * 2);
    g.stroke();
    // radial highways out to the fields
    for (let a = 0; a < 6; a++) {
      const an = a * Math.PI / 3 + 0.3;
      g.beginPath();
      g.moveTo(P(Math.cos(an) * 310), P(Math.sin(an) * 310));
      g.lineTo(P(Math.cos(an) * 800), P(Math.sin(an) * 800));
      g.stroke();
    }
    // riverbank greenway
    g.fillStyle = '#5d8e3e';
    for (let z = -800; z < 800; z += 4) g.fillRect(P(river(z) - 30), P(z), 60 * k, 4 * k + 1);
    // soft fade to the planet colour at the rim
    const fade = g.createRadialGradient(P(0), P(0), 600 * k, P(0), P(0), 960 * k);
    fade.addColorStop(0, 'rgba(107,151,72,0)');
    fade.addColorStop(1, 'rgba(107,151,72,1)');
    g.fillStyle = fade;
    g.fillRect(0, 0, w, w);
  });
  groundTex.wrapS = groundTex.wrapT = THREE.ClampToEdgeWrapping;
  const capGeo = new THREE.PlaneGeometry(GS, GS, 160, 160).rotateX(-Math.PI / 2);
  {
    const p = capGeo.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, gy(p.getX(i), p.getZ(i)) + 0.05);
    capGeo.computeVertexNormals();
  }
  const cap = new THREE.Mesh(capGeo, new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.95 }));
  cap.receiveShadow = true;
  scene.add(cap);

  // planet (vertex coloured continents / oceans) + atmosphere + clouds — mostly for the pull-back
  const pg = new THREE.SphereGeometry(R, 160, 120);
  {
    const p = pg.attributes.position;
    const col = new Float32Array(p.count * 3);
    const c = new THREE.Color();
    const deep = new THREE.Color('#0d3f6e');
    const shallow = new THREE.Color('#1f86a8');
    const land = new THREE.Color('#4f8a3a');
    const land2 = new THREE.Color('#87a456');
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) / R;
      const y = p.getY(i) / R;
      const z = p.getZ(i) / R;
      let n = 0;
      let a = 1;
      let f = 1.6;
      for (let o = 0; o < 5; o++) {
        n += a * noise3(x * f + 3, y * f, z * f);
        a *= 0.5;
        f *= 2;
      }
      n += smooth(y, 0.75, 0.97) * 0.9; // the city's continent around the top
      const lc = land.clone().lerp(land2, clamp(noise3(x * 6, y * 6, z * 6) * 0.5 + 0.5));
      c.copy(deep).lerp(shallow, clamp((n + 0.25) / 0.33)).lerp(lc, smooth(n, 0.04, 0.12));
      col[i * 3] = c.r;
      col[i * 3 + 1] = c.g;
      col[i * 3 + 2] = c.b;
    }
    pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
  }
  const planet = new THREE.Mesh(pg, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0.0 }));
  planet.position.copy(PC);
  planet.position.y -= 1.2;
  scene.add(planet);
  const atmoMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.BackSide, fog: false,
    uniforms: { uOp: { value: 0 }, uSun: { value: sunDir } },
    vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uOp; uniform vec3 uSun; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ float d = abs(dot(normalize(vN), vV)); float rho = sqrt(max(0.0, 1.0 - d*d)); float f = rho;
        float rim = pow(smoothstep(1.0, 0.93, rho), 2.0);
      float day = 0.35 + 0.65*clamp(dot(-normalize(vN), uSun)*0.8+0.5, 0.0, 1.0);
      vec3 c = mix(vec3(0.15,0.95,0.75), vec3(0.35,0.7,1.0), f);
      gl_FragColor = vec4(c * rim * day * 2.2, uOp); }`
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(R * 1.07, 96, 64), atmoMat);
  atmo.position.copy(PC);
  atmo.renderOrder = 4;
  scene.add(atmo);
  const atmoIn = new THREE.Mesh(new THREE.SphereGeometry(R * 1.012, 96, 64), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uOp: { value: 0 } },
    vertexShader: atmoMat.vertexShader,
    fragmentShader: 'uniform float uOp; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0-abs(dot(normalize(vN), vV)); gl_FragColor = vec4(vec3(0.2,0.85,0.8)*pow(f,2.5)*1.6*uOp, 1.0); }'
  }));
  atmoIn.position.copy(PC);
  atmoIn.renderOrder = 3;
  scene.add(atmoIn);
  const cloudMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, fog: false,
    uniforms: { uOp: { value: 0 }, uSun: { value: sunDir }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vP; varying vec3 vN; void main(){ vP = position; vN = normalize(mat3(modelMatrix)*normal); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uOp, uT; uniform vec3 uSun; varying vec3 vP; varying vec3 vN;
      float h(vec3 p){ return fract(sin(dot(p, vec3(127.1,311.7,74.7)))*43758.5453); }
      float n3(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x), mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x), f.y),
                   mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x), mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x), f.y), f.z); }
      void main(){ vec3 d = normalize(vP); vec3 p = d*3.0 + vec3(uT*0.01,0.0,0.0); float n = 0.0; float a = 0.5;
        for (int i=0;i<5;i++){ n += a*n3(p); p *= 2.1; a *= 0.5; }
        float c = smoothstep(0.5, 0.75, n) * smoothstep(0.9, 0.97, 1.0 - d.y*0.0) ;
        c *= smoothstep(0.93, 0.85, d.y); // keep the city clear
        float lit = 0.25 + 0.75*clamp(dot(normalize(vN), uSun)*0.9+0.3, 0.0, 1.0);
        gl_FragColor = vec4(vec3(lit), c*uOp*0.85); }`
  });
  const clouds = new THREE.Mesh(new THREE.SphereGeometry(R * 1.008, 128, 96), cloudMat);
  clouds.position.copy(PC);
  clouds.renderOrder = 2;
  scene.add(clouds);
  // space: black dome that fades in around the camera + stars
  const spaceMat = new THREE.MeshBasicMaterial({ color: 0x01030a, side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const space = new THREE.Mesh(new THREE.SphereGeometry(20000, 32, 16), spaceMat);
  space.renderOrder = 1;
  space.frustumCulled = false;
  scene.add(space);
  const stars = kit.particles({ count: 2500, box: [40000, 40000, 40000], center: [0, 0, 0], size: 50, color: '#cfe0ff', opacity: 0, seed: 5 });
  {
    // push stars onto a big shell
    const p = stars.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const v = v3(p.getX(i), p.getY(i), p.getZ(i)).normalize().multiplyScalar(17000);
      p.setXYZ(i, v.x, v.y, v.z);
    }
  }
  stars.material.fog = false;
  stars.renderOrder = 2;
  scene.add(stars);
  const cityGlow = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#bfffd0', 0.22), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  cityGlow.position.set(0, 40, 0);
  cityGlow.scale.set(900, 900, 1);
  cityGlow.renderOrder = 6;
  scene.add(cityGlow);

  // ---------------------------------------------------------------- river
  {
    const segs = 240;
    const geo = new THREE.PlaneGeometry(1, 1, 1, segs);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const side = p.getX(i) > 0 ? 1 : -1;
      const z = (p.getY(i)) * 1500;
      const x = river(z) + side * 17;
      p.setXYZ(i, x, gy(x, z) + 0.35, z);
    }
    geo.computeVertexNormals();
    const water = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: 0x2c6f86, roughness: 0.06, metalness: 0.35, envMapIntensity: 1.3 }));
    water.receiveShadow = true;
    scene.add(water);
  }

  // ---------------------------------------------------------------- materials
  const greens = ['#3f7a2c', '#4f8f34', '#5fa03c', '#2f6a2a', '#6aa842', '#7bb44a', '#3b8a45'].map((c) => new THREE.Color(c));
  const leafMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85, flatShading: true });
  const slabMat = new THREE.MeshStandardMaterial({ color: 0xf1eee6, roughness: 0.6 });
  const towerMat = (seed) => kit.buildingMaterial({ color: 0xe9e6de, glass: 0x5e8fa9, lit: 0xfff1d0, litRatio: 0.0, floorH: 4, bayW: 3.2, roughness: 0.35, metalness: 0.25, seed });
  const glassA = towerMat(3);
  const glassB = kit.buildingMaterial({ color: 0xdedcd5, glass: 0x4f7f9e, litRatio: 0, floorH: 3.6, bayW: 3, roughness: 0.4, metalness: 0.2, seed: 7 });
  const leafGeo = new THREE.IcosahedronGeometry(1, 0);

  // ---------------------------------------------------------------- city layout
  const r = rng(77);
  const blocks = [];
  const RH = v3(-48, 0, 96); // rainwater house block
  const MP = v3(96, 0, -48); // materials pavilion block
  for (let i = -6; i <= 6; i++) {
    for (let j = -6; j <= 6; j++) {
      const x = i * 48;
      const z = j * 48;
      const d = Math.hypot(x, z);
      if (d > 290) continue;
      if (Math.abs(x - river(z)) < 44) continue;
      blocks.push({ x, z, d });
    }
  }
  const towerSpots = [];
  const solarRoofs = [];
  const gardenRoofs = [];
  const parks = [];
  // greenery clumps (static) and tower slabs (merged)
  const leafStatic = [];
  const slabGeos = [];
  const coreA = [];
  const coreB = [];
  const pushLeaf = (arr, x, y, z, s, ci) => arr.push({ x, y, z, s, c: greens[ci % greens.length], ry: (x * 13.1 + z * 7.7) % 6.28 });
  function verticalForest(cx, cz, w, h, arr, slabs, cores) {
    const y0 = gy(cx, cz);
    cores.push({ x: cx, y: y0, z: cz, w, h, d: w });
    const fl = 4;
    for (let y = 4; y < h - 1; y += fl) {
      slabs.push(new THREE.BoxGeometry(w + 3.4, 0.45, w + 3.4).translate(cx, y0 + y, cz));
      for (let s = 0; s < 4; s++) {
        const n = Math.max(3, Math.round(w / 3.2));
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) / n - 0.5;
          const off = w / 2 + 1.1;
          const px = s < 2 ? u * (w + 2) : (s === 2 ? off : -off);
          const pz = s < 2 ? (s === 0 ? off : -off) : u * (w + 2);
          const hh = Math.sin(cx * 0.3 + y * 1.7 + k * 2.1 + s);
          if (hh < -0.55) continue;
          pushLeaf(arr, cx + px, y0 + y + 0.9 + hh * 0.3, cz + pz, 1.0 + 0.5 * Math.abs(hh), k + s + y);
        }
      }
    }
    // roof garden
    for (let k = 0; k < 6; k++) pushLeaf(arr, cx + Math.sin(k * 2.4) * w * 0.3, y0 + h + 1, cz + Math.cos(k * 2.4) * w * 0.3, 1.6, k);
  }
  // hero tower (plants grow on it during "Green buildings")
  const HERO = v3(0, 0, 0);
  const heroLeaves = [];
  const heroSlabs = [];
  const heroCore = [];
  verticalForest(0, 0, 18, 96, heroLeaves, heroSlabs, heroCore);
  for (const b of blocks) {
    if (b.x === 0 && b.z === 0) continue;
    if (Math.abs(b.x - RH.x) < 1 && Math.abs(b.z - RH.z) < 1) continue;
    if (Math.abs(b.x - MP.x) < 1 && Math.abs(b.z - MP.z) < 1) continue;
    if (b.d < 50) {
      parks.push({ ...b, sparse: true });
      continue;
    }
    const roll = r();
    const nearC = b.d < 140;
    if (nearC && roll < 0.42) {
      const w = 12 + r() * 6;
      const h = 45 + r() * 50 * (1 - b.d / 200);
      verticalForest(b.x + (r() - 0.5) * 8, b.z + (r() - 0.5) * 8, w, h, leafStatic, slabGeos, r() < 0.5 ? coreA : coreB);
      towerSpots.push(b);
    } else if (roll < 0.14) {
      parks.push(b);
    } else {
      // 2–4 mid / low-rise buildings in the block, roofs = solar or garden
      const n = 2 + ((r() * 3) | 0);
      for (let k = 0; k < n; k++) {
        const w = 12 + r() * 8;
        const d = 12 + r() * 8;
        const qx = b.x + (k % 2 ? 1 : -1) * 9 + (r() - 0.5) * 3;
        const qz = b.z + (k < 2 ? -1 : 1) * 9 + (r() - 0.5) * 3;
        const h = 9 + r() * (b.d < 200 ? 26 : 12);
        const y0 = gy(qx, qz);
        (r() < 0.5 ? coreA : coreB).push({ x: qx, y: y0, z: qz, w, h, d });
        if (r() < 0.55) solarRoofs.push({ x: qx, y: y0 + h, z: qz, w, d });
        else gardenRoofs.push({ x: qx, y: y0 + h, z: qz, w, d });
      }
    }
  }
  // instanced building cores
  const mkCores = (list, mat) => {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), mat, list.length);
    const m4 = new THREE.Matrix4();
    list.forEach((c, i) => {
      m4.makeScale(c.w, c.h, c.d);
      m4.setPosition(c.x, c.y - 1, c.z);
      im.setMatrixAt(i, m4);
    });
    im.castShadow = im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  mkCores(coreA, glassA);
  mkCores(coreB, glassB);
  const heroCoreMesh = mkCores(heroCore, towerMat(11));
  const slabs = new THREE.Mesh(mergeGeometries(slabGeos), slabMat);
  slabs.castShadow = slabs.receiveShadow = true;
  scene.add(slabs);
  const heroSlabMesh = new THREE.Mesh(mergeGeometries(heroSlabs), slabMat);
  heroSlabMesh.castShadow = heroSlabMesh.receiveShadow = true;
  scene.add(heroSlabMesh);
  // greenery
  const mkLeaves = (list) => {
    const im = new THREE.InstancedMesh(leafGeo, leafMat, list.length);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    list.forEach((l, i) => {
      q.setFromEuler(new THREE.Euler(l.ry, l.ry * 1.3, 0));
      m4.compose(v3(l.x, l.y, l.z), q, v3(l.s * 1.2, l.s, l.s * 1.2));
      im.setMatrixAt(i, m4);
      im.setColorAt(i, l.c);
    });
    im.castShadow = true;
    im.receiveShadow = true;
    scene.add(im);
    return im;
  };
  mkLeaves(leafStatic);
  const heroLeafMesh = mkLeaves(heroLeaves);
  heroLeafMesh.frustumCulled = false;
  // garden roofs: green slab + shrubs
  {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshStandardMaterial({ color: 0x5d9a3c, roughness: 0.9 }), gardenRoofs.length);
    const m4 = new THREE.Matrix4();
    const shrubs = [];
    gardenRoofs.forEach((g, i) => {
      m4.makeScale(g.w - 1.2, 0.6, g.d - 1.2);
      m4.setPosition(g.x, g.y - 0.7, g.z);
      im.setMatrixAt(i, m4);
      for (let k = 0; k < 4; k++) pushLeaf(shrubs, g.x + Math.sin(k * 1.9 + i) * g.w * 0.3, g.y + 0.2, g.z + Math.cos(k * 1.9 + i) * g.d * 0.3, 1.1, k + i);
    });
    im.receiveShadow = true;
    scene.add(im);
    mkLeaves(shrubs);
  }
  // trees along streets, in parks, along the river
  const treePos = [];
  for (let i = -6; i <= 5; i++) {
    for (let t = -290; t < 290; t += 14) {
      for (const side of [-1, 1]) {
        const c = 24 + 48 * i + side * 5.2;
        if (Math.hypot(c, t) < 285 && Math.abs(c - river(t)) > 30) treePos.push([c, gy(c, t), t]);
        if (Math.hypot(t, c) < 285 && Math.abs(t - river(c)) > 30 && r() < 0.6) treePos.push([t, gy(t, c), c]);
      }
    }
  }
  for (const p of parks) for (let k = 0; k < (p.sparse ? 5 : 22); k++) {
    const x = p.x + (r() - 0.5) * 38;
    const z = p.z + (r() - 0.5) * 38;
    treePos.push([x, gy(x, z), z]);
  }
  for (let z = -700; z < 700; z += 7) for (const s of [-1, 1]) {
    const x = river(z) + s * (21 + r() * 8);
    if (r() < 0.8) treePos.push([x, gy(x, z), z]);
  }
  // scattered countryside trees
  for (let k = 0; k < 380; k++) {
    const a = r() * 6.28;
    const d = 320 + r() * 420;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    treePos.push([x, gy(x, z), z]);
  }
  const clearOf = (p, c, rad) => Math.abs(p[0] - c.x) > rad || Math.abs(p[2] - c.z) > rad;
  for (let i = treePos.length - 1; i >= 0; i--) {
    const p = treePos[i];
    if (!clearOf(p, RH, 34) || !clearOf(p, MP, 30) || Math.hypot(p[0], p[2]) < 22) treePos.splice(i, 1);
  }
  const trees = kit.forest(treePos, { scale: [1.4, 2.4], seed: 9, leaf: 0x4f8a33, bark: 0x5a4330 });
  scene.add(trees);

  // ---------------------------------------------------------------- solar panels (tilting)
  const panels = [];
  for (const s of solarRoofs) {
    const nx = Math.max(2, Math.floor((s.w - 2) / 3.4));
    const nz = Math.max(2, Math.floor((s.d - 2) / 2.6));
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) panels.push({ x: s.x + (i - (nx - 1) / 2) * 3.4, y: s.y + 0.6, z: s.z + (j - (nz - 1) / 2) * 2.6 });
  }
  const panelTex = kit.canvasTex(128, 128, (g, w) => {
    g.fillStyle = '#0d1f45';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#7f9cc4';
    g.lineWidth = 2;
    for (let k = 0; k <= 4; k++) {
      g.beginPath();
      g.moveTo(k * w / 4, 0);
      g.lineTo(k * w / 4, w);
      g.moveTo(0, k * w / 4);
      g.lineTo(w, k * w / 4);
      g.stroke();
    }
  });
  const panelMat = new THREE.MeshStandardMaterial({ map: panelTex, color: 0xffffff, roughness: 0.18, metalness: 0.65, envMapIntensity: 1.6 });
  const panelIM = new THREE.InstancedMesh(new THREE.BoxGeometry(3.1, 0.12, 2.2), panelMat, panels.length);
  panelIM.castShadow = true;
  panelIM.frustumCulled = false;
  panelIM.receiveShadow = true;
  scene.add(panelIM);
  // panel stands
  {
    const im = new THREE.InstancedMesh(new THREE.BoxGeometry(0.25, 0.9, 0.25).translate(0, -0.45, 0), new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.6, roughness: 0.4 }), panels.length);
    const m4 = new THREE.Matrix4();
    panels.forEach((p, i) => {
      m4.makeTranslation(p.x, p.y + 0.3, p.z);
      im.setMatrixAt(i, m4);
    });
    scene.add(im);
  }
  // hero solar roof for the "renewable energy" beat: the biggest roof on the sun side of the city
  let SR = solarRoofs[0];
  for (const s2 of solarRoofs) {
    const score = (s2.x - s2.z * 0.5) / 100 + s2.w * s2.d / 300;
    if (Math.hypot(s2.x, s2.z) < 250 && score > (SR.x - SR.z * 0.5) / 100 + SR.w * SR.d / 300) SR = s2;
  }
  const sunAz = Math.atan2(sunDir.x, sunDir.z);
  const sunEl = Math.asin(sunDir.y);
  const setPanels = (lt) => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler(0, 0, 0, 'YXZ');
    const sc = v3(1, 1, 1);
    panels.forEach((p, i) => {
      const d = Math.hypot(p.x - SR.x, p.z - SR.z) * 0.004;
      const k = ease.inOut(seg(lt, 9.25 + d * 0.6, 10.5 + d * 0.6));
      const tilt = lerp(0.05, Math.PI / 2 - sunEl - 0.1, k);
      e.set(-tilt, sunAz + Math.PI, 0);
      q.setFromEuler(e);
      m4.compose(v3(p.x, p.y + 0.4, p.z), q, sc);
      panelIM.setMatrixAt(i, m4);
    });
    panelIM.instanceMatrix.needsUpdate = true;
  };
  // glints on panels
  const glintIdx = [];
  for (let i = 0; i < panels.length; i += 3) glintIdx.push(i);
  const glints = glowPoints(glintIdx.length, { size: 34, attenuate: false, sprite: kit.glowSprite('#ffffff', 0.08) });
  glints.renderOrder = 7;
  scene.add(glints);

  // ---------------------------------------------------------------- wind turbines on the hills
  const turbines = [];
  const turbMat = new THREE.MeshStandardMaterial({ color: 0xf6f8fa, roughness: 0.4, metalness: 0.1 });
  const camDir = v3(40 + SR.w / 2, 0, -26 - SR.d / 2).normalize();
  const perp = v3(-camDir.z, 0, camDir.x);
  const windYaw = Math.atan2(-camDir.x, -camDir.z);
  const tspots = [];
  for (const [dd, off] of [[150, -70], [195, 30], [250, -20], [300, 95], [360, -110], [200, 140]]) {
    let p = v3(SR.x, 0, SR.z).addScaledVector(camDir, dd).addScaledVector(perp, off);
    if (p.length() < 315) p.setLength(315 + (dd % 40));
    tspots.push(p);
  }
  for (let k = 0; k < 16; k++) {
    const a = (k / 16) * Math.PI * 2 + 0.2 + (r() - 0.5) * 0.15;
    const d = 345 + (k % 3) * 45;
    tspots.push(v3(Math.cos(a) * d, 0, Math.sin(a) * d));
  }
  for (let k = 0; k < tspots.length; k++) {
    const x = tspots[k].x;
    const z = tspots[k].z;
    if (k >= 6 && tspots.slice(0, 6).some((q) => Math.hypot(q.x - x, q.z - z) < 90)) continue;
    const t = windTurbine({ h: 62, r: 25, mat: turbMat });
    t.position.set(x, gy(x, z) - 1, z);
    t.rotation.y = windYaw; // all face the same wind
    t.userData.phase = r() * 6.28;
    scene.add(t);
    turbines.push(t);
  }

  // ---------------------------------------------------------------- moving cars on the grid
  const carCount = 160;
  const carIM = new THREE.InstancedMesh(carGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.5 }), carCount);
  const cars = [];
  const carCols = ['#f4f4f4', '#2b2f36', '#c8312a', '#2a5fb0', '#d9d4c7', '#3a7d4f', '#f0b429'];
  for (let i = 0; i < carCount; i++) {
    const road = 24 + 48 * (((r() * 12) | 0) - 6);
    const dir = r() < 0.5 ? 1 : -1;
    cars.push({ road, axis: r() < 0.5 ? 'x' : 'z', dir, off: r() * 600, sp: 9 + r() * 6, lane: dir * 1.8 });
    carIM.setColorAt(i, new THREE.Color(carCols[(r() * carCols.length) | 0]));
  }
  carIM.castShadow = true;
  carIM.frustumCulled = false;
  scene.add(carIM);
  const setCars = (lt) => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const one = v3(1, 1, 1);
    cars.forEach((c, i) => {
      const s = kit.wrap(c.off + lt * c.sp * c.dir, 560);
      let x;
      let z;
      if (c.axis === 'x') {
        x = s;
        z = c.road + c.lane;
        q.setFromAxisAngle(v3(0, 1, 0), c.dir > 0 ? Math.PI / 2 : -Math.PI / 2);
      } else {
        x = c.road + c.lane;
        z = s;
        q.setFromAxisAngle(v3(0, 1, 0), c.dir > 0 ? 0 : Math.PI);
      }
      const hide = Math.hypot(x, z) > 285 || Math.abs(x - river(z)) < 20;
      m4.compose(v3(x, gy(x, z) + 0.05, z), q, hide ? v3(0, 0, 0) : one);
      carIM.setMatrixAt(i, m4);
    });
    carIM.instanceMatrix.needsUpdate = true;
  };

  // ---------------------------------------------------------------- rainwater harvesting house
  const rain = new THREE.Group();
  const ry0 = gy(RH.x, RH.z);
  rain.position.set(RH.x, ry0, RH.z);
  scene.add(rain);
  const wallMat = new THREE.MeshStandardMaterial({ color: 0xf3efe6, roughness: 0.75 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x8c4a32, roughness: 0.55, metalness: 0.1 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0xb8c0c6, roughness: 0.3, metalness: 0.8 });
  rain.add(kit.box(16, 7, 11, wallMat, 0, 3.5, 0));
  {
    const s = new THREE.Shape();
    s.moveTo(-6.6, 0);
    s.lineTo(6.6, 0);
    s.lineTo(0, 4.2);
    s.closePath();
    const roof = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: 17.4, bevelEnabled: false }).translate(0, 0, -8.7), roofMat);
    roof.rotation.y = Math.PI / 2;
    roof.position.y = 7;
    roof.castShadow = roof.receiveShadow = true;
    rain.add(roof);
    // windows + door
    const winMat = new THREE.MeshStandardMaterial({ color: 0x5d8aa3, roughness: 0.1, metalness: 0.6 });
    for (const x of [-5, 0, 5]) rain.add(kit.box(2.2, 1.8, 0.2, winMat, x, 4.6, 5.55, false));
    rain.add(kit.box(2, 3.2, 0.2, new THREE.MeshStandardMaterial({ color: 0x6b4a2e }), -2.5, 1.6, 5.55, false));
    // gutter along the front eave + downpipe + feed into the tank
    rain.add(kit.box(17.6, 0.5, 0.6, pipeMat, 0, 6.85, 6.75));
    const dp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 6.6, 12), pipeMat);
    dp.position.set(8.6, 3.6, 6.75);
    rain.add(dp);
    const fp = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 3.4, 12), pipeMat);
    fp.rotation.z = Math.PI / 2;
    fp.position.set(10.3, 0.6, 6.75);
    rain.add(fp);
    const up = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 6.4, 12), pipeMat);
    up.position.set(12, 3.6, 6.75);
    rain.add(up);
  }
  // tank
  const TK = v3(14.2, 0, 6.75);
  const tankShell = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 7, 32, 1, true), new THREE.MeshStandardMaterial({ color: 0xbfe8ff, roughness: 0.05, metalness: 0.1, transparent: true, opacity: 0.28, side: THREE.DoubleSide, depthWrite: false }));
  tankShell.position.set(TK.x, 3.5, TK.z);
  rain.add(tankShell);
  for (const y of [0.15, 6.9]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(2.62, 0.14, 8, 40), pipeMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.set(TK.x, y, TK.z);
    rain.add(ring);
  }
  const lidM = new THREE.Mesh(new THREE.CylinderGeometry(2.7, 2.7, 0.3, 32), pipeMat);
  lidM.position.set(TK.x, 7.05, TK.z);
  rain.add(lidM);
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2aa7e0, emissive: 0x0a5f9a, emissiveIntensity: 0.9, roughness: 0.1, transparent: true, opacity: 0.85 });
  const tankWater = new THREE.Mesh(new THREE.CylinderGeometry(2.45, 2.45, 1, 32).translate(0, 0.5, 0), waterMat);
  tankWater.position.set(TK.x, 0.3, TK.z);
  rain.add(tankWater);
  const tankTop = new THREE.Mesh(new THREE.CircleGeometry(2.45, 32).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x8fe0ff).multiplyScalar(1.6), transparent: true, opacity: 0.6 }));
  rain.add(tankTop);
  // rain streaks
  const RN = 2200;
  const rainBase = new Float32Array(RN * 3);
  const rr = rng(31);
  for (let i = 0; i < RN; i++) {
    rainBase[i * 3] = (rr() - 0.5) * 44;
    rainBase[i * 3 + 1] = rr() * 40;
    rainBase[i * 3 + 2] = (rr() - 0.5) * 34;
  }
  const rainPos = new Float32Array(RN * 6);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xcfe9ff, transparent: true, opacity: 0, depthWrite: false });
  const rainLines = new THREE.LineSegments(rainGeo, rainMat);
  rainLines.frustumCulled = false;
  rain.add(rainLines);
  // flow dots through gutter → downpipe → feed pipe → tank
  const flowPath = new THREE.CurvePath();
  const L3 = (a, b) => flowPath.add(new THREE.LineCurve3(v3(...a), v3(...b)));
  L3([-8, 7.1, 6.75], [8.6, 7.1, 6.75]);
  L3([8.6, 7.1, 6.75], [8.6, 0.6, 6.75]);
  L3([8.6, 0.6, 6.75], [12, 0.6, 6.75]);
  L3([12, 0.6, 6.75], [12, 6.8, 6.75]);
  L3([12, 6.8, 6.75], [TK.x, 6.6, TK.z]);
  const FN = 70;
  const flow = glowPoints(FN, { size: 1.0, sprite: kit.glowSprite('#9fe6ff', 0.25) });
  rain.add(flow);
  // rain cloud
  const cloudGrp = new THREE.Group();
  {
    const cm = new THREE.MeshStandardMaterial({ color: 0x9aa6b2, roughness: 1, transparent: true, opacity: 0.0 });
    const geos = [];
    const cr = rng(8);
    for (let k = 0; k < 18; k++) geos.push(new THREE.IcosahedronGeometry(5 + cr() * 5, 2).translate((cr() - 0.5) * 34, (cr() - 0.5) * 4, (cr() - 0.5) * 18));
    const cl = new THREE.Mesh(mergeGeometries(geos), cm);
    cloudGrp.add(cl);
    cloudGrp.userData.mat = cm;
  }
  cloudGrp.position.set(0, 44, 0);
  rain.add(cloudGrp);

  // ---------------------------------------------------------------- sustainable materials pavilion
  const pav = new THREE.Group();
  const py0 = gy(MP.x, MP.z);
  pav.position.set(MP.x, py0, MP.z);
  scene.add(pav);
  pav.add(kit.box(30, 0.6, 22, new THREE.MeshStandardMaterial({ color: 0xcfc6b2, roughness: 0.9 }), 0, 0.3, 0));
  const bambooTex = kit.canvasTex(64, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0);
    gr.addColorStop(0, '#9a8a3a');
    gr.addColorStop(0.5, '#d8c873');
    gr.addColorStop(1, '#8a7a30');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 64) {
      g.fillStyle = '#6e6424';
      g.fillRect(0, y, w, 5);
      g.fillStyle = '#efe2a0';
      g.fillRect(0, y + 5, w, 2);
    }
  }, { repeat: [1, 2] });
  const BS = new Bricks(400, { roughness: 0.8, drop: 7 });
  const BB = new Bricks(60, { geo: 'cyl', roughness: 0.55, drop: 10 });
  BB.mat.map = bambooTex;
  pav.add(BS.mesh, BB.mesh);
  {
    const tA = 13.0;
    const earth = ['#b8653f', '#c98a55', '#d7b07a', '#a65a3a', '#cfa36a', '#8f8a80', '#bfb6a6'];
    // bamboo columns first
    const cols = [];
    for (const x of [-12, -4, 4, 12]) for (const z of [-8, 8]) cols.push({ x, y: 0.6, z, sx: 0.7, sy: 9, sz: 0.7, color: '#ffffff', k: x + z * 3 });
    BB.schedule(cols, tA, tA + 0.7, { dur: 0.45 });
    // rammed-earth / recycled block walls (two side walls + back wall with an opening)
    const walls = [];
    const add = (p) => walls.push(...BS.part(p));
    const rc = rng(5);
    for (let row = 0; row < 6; row++) {
      for (let k = 0; k < 7; k++) {
        const c = earth[(rc() * earth.length) | 0];
        add({ x: -11 + k * 3.66, y: 0.6 + row * 1.3, z: -8.6, w: 3.5, h: 1.3, d: 1.4, color: c });
        if (k < 3 || row > 3) add({ x: -11 + k * 3.66, y: 0.6 + row * 1.3, z: 8.6, w: 3.5, h: 1.3, d: 1.4, color: earth[(rc() * earth.length) | 0] });
      }
      for (let k = 0; k < 4; k++) add({ x: -13.2, y: 0.6 + row * 1.3, z: -5.4 + k * 3.6, w: 1.4, h: 1.3, d: 3.4, color: earth[(rc() * earth.length) | 0] });
    }
    BS.schedule(walls, tA + 0.35, tA + 1.35, { dur: 0.4 });
    // timber (CLT) roof beams + green roof
    const roof = [];
    for (let k = 0; k < 9; k++) roof.push({ x: -13 + k * 3.25, y: 8.4, z: 0, sx: 3.0, sy: 0.7, sz: 19.5, color: '#c79a62', k });
    BS.schedule(roof, tA + 1.25, tA + 1.75, { dur: 0.35, drop: 6 });
    const groof = [];
    for (let k = 0; k < 9; k++) groof.push({ x: -13 + k * 3.25, y: 9.1, z: 0, sx: 3.1, sy: 0.4, sz: 19.5, color: '#5f9a3a', k });
    BS.schedule(groof, tA + 1.6, tA + 2.0, { dur: 0.3, drop: 4 });
  }
  // stacks of recycled materials around the pavilion (static)
  {
    const sr = rng(12);
    const items = [];
    for (let k = 0; k < 20; k++) {
      const x = -18 + sr() * 4 + (k % 2) * 36 - 0;
      const z = -10 + (k / 20) * 20;
      items.push(kit.box(1.6, 0.8, 1.2, new THREE.MeshStandardMaterial({ color: ['#b8653f', '#d7b07a', '#8f8a80'][k % 3], roughness: 0.9 }), x, 0.6 + 0.4 + Math.floor(sr() * 2) * 0.8, z));
    }
    const bundle = new THREE.Group();
    items.forEach((it) => bundle.add(it));
    pav.add(bundle);
  }

  // ---------------------------------------------------------------- pollen / light specks
  const specks = kit.particles({ count: 900, box: [500, 140, 500], center: [0, 70, 0], size: 0.9, color: '#fff3c8', opacity: 0.7, seed: 14 });
  scene.add(specks);

  // ---------------------------------------------------------------- cameras
  const est = kit.rig(
    [[-150, 16, 380], [-112, 24, 250], [-70, 44, 150], [-10, 78, 150], [70, 112, 190]],
    [[-98, 16, 140], [-80, 26, 30], [-30, 40, -10], [5, 50, -20], [10, 40, -30]]
  );

  // plant growth for the hero tower
  const heroBase = heroLeaves.map((l) => l);
  const setHero = (lt) => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    heroBase.forEach((l, i) => {
      const yk = (l.y - gy(0, 0)) / 96;
      const g = ease.outBack(seg(lt, 7.75 + yk * 1.15 + (i % 7) * 0.02, 8.25 + yk * 1.15 + (i % 7) * 0.02));
      const s = l.s * Math.max(0.0001, g);
      q.setFromEuler(new THREE.Euler(l.ry + (1 - g) * 2, l.ry * 1.3, 0));
      m4.compose(v3(l.x, l.y, l.z), q, v3(s * 1.2, s, s * 1.2));
      heroLeafMesh.setMatrixAt(i, m4);
    });
    heroLeafMesh.instanceMatrix.needsUpdate = true;
  };
  // hero tower: plain glass + slabs before growth; facade green tint grows with plants
  const vineMat = new THREE.MeshStandardMaterial({ color: 0x4f8f34, roughness: 0.9, transparent: true, opacity: 0 });
  const vine = new THREE.Mesh(new THREE.BoxGeometry(18.3, 1, 18.3).translate(0, 0.5, 0), vineMat);
  vine.position.y = gy(0, 0);
  scene.add(vine);

  let cut = 0;
  const T = { gb: 7.6, re: 9.3, rw: 11.05, sm: 12.95, pl: 15.05 };
  return {
    bloom: { strength: 0.35, radius: 0.4, threshold: 1.0 },
    exposure: 0.8,
    grade: { contrast: 1.12, sat: 1.15, lift: 0x06121a, gain: 0xfff3e2, vig: 0.42, ca: 0.0012 },
    grain: 0.06,
    update(lt, I) {
      if (DBG.includes('notrees')) trees.visible = false;
      if (DBG.includes('noshadow')) sun.castShadow = false;
      if (DBG.includes('noplanet')) planet.visible = false;
      if (DBG.includes('nocap')) cap.visible = false;
      if (DBG.includes('nobloomfx')) scene.fog = null;
      // ---------------- animation
      setPanels(lt);
      setCars(lt);
      setHero(lt);
      BS.tick(lt);
      BB.tick(lt);
      turbines.forEach((t) => (t.userData.rotor.rotation.z = -(lt * 1.6 + t.userData.phase)));
      specks.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.3 + i) * 3;
        o[1] = y + Math.sin(t * 0.5 + i * 1.7) * 2;
        o[2] = z + t * 1.5;
      });
      // rain + tank
      const rainOn = smooth(lt, T.rw - 0.4, T.rw + 0.2) * (1 - smooth(lt, T.sm, T.sm + 0.2));
      rainMat.opacity = 0.55 * rainOn;
      rainLines.visible = rainOn > 0.01;
      cloudGrp.userData.mat.opacity = 0.9 * rainOn;
      cloudGrp.visible = rainOn > 0.01;
      if (rainLines.visible) {
        for (let i = 0; i < RN; i++) {
          const x = rainBase[i * 3];
          const z = rainBase[i * 3 + 2];
          const y = ((rainBase[i * 3 + 1] - lt * 38) % 40 + 40) % 40;
          rainPos[i * 6] = x - 0.15;
          rainPos[i * 6 + 1] = y + 1.6;
          rainPos[i * 6 + 2] = z;
          rainPos[i * 6 + 3] = x;
          rainPos[i * 6 + 4] = y;
          rainPos[i * 6 + 5] = z;
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
      const level = lerp(0.12, 0.88, ease.inOut(seg(lt, I.line(4) - 0.1, I.lineEnd(4) + 0.6)));
      tankWater.scale.y = level * 6.4;
      tankTop.position.set(TK.x, 0.3 + level * 6.4 + 0.02, TK.z);
      tankTop.material.opacity = 0.5 + 0.2 * Math.sin(lt * 14);
      {
        const { pos, col } = flow.userData;
        const fp = v3();
        for (let i = 0; i < FN; i++) {
          const u = ((i / FN + lt * 0.45) % 1 + 1) % 1;
          flowPath.getPointAt(u, fp);
          pos[i * 3] = fp.x;
          pos[i * 3 + 1] = fp.y;
          pos[i * 3 + 2] = fp.z;
          const b = rainOn * (0.7 + 0.3 * Math.sin(i * 1.3));
          col[i * 3] = 0.5 * b;
          col[i * 3 + 1] = 0.9 * b;
          col[i * 3 + 2] = 1.3 * b;
        }
        flow.userData.update();
        flow.visible = rainOn > 0.01;
      }
      // glints on panels
      {
        const { pos, col } = glints.userData;
        const m4 = new THREE.Matrix4();
        const p = v3();
        glintIdx.forEach((pi, k) => {
          panelIM.getMatrixAt(pi, m4);
          p.setFromMatrixPosition(m4);
          pos[k * 3] = p.x;
          pos[k * 3 + 1] = p.y + 0.4;
          pos[k * 3 + 2] = p.z;
          const ph = Math.sin(lt * 2.2 + pi * 0.71) * 0.5 + 0.5;
          const tiltK = smooth(lt, 9.6 + (pi % 13) * 0.05, 10.4);
          const b = Math.pow(ph, 6) * (0.3 + 2.6 * tiltK);
          col[k * 3] = b;
          col[k * 3 + 1] = b * 0.95;
          col[k * 3 + 2] = b * 0.85;
        });
        glints.userData.update();
      }
      // hero facade green overlay grows with the plants
      const gk = smooth(lt, 7.8, 9.2);
      vine.scale.y = Math.max(0.01, gk * 96);
      vineMat.opacity = 0.0;
      vine.visible = false;

      // ---------------- cameras
      let pull = 0;
      fog.density = 0.0006;
      if (lt < T.gb) {
        cut = 0;
        const u = ease.inOutSine(seg(lt, 0, T.gb + 0.4));
        est(camera, u * 0.93);
        camera.fov = 36;
        aimShadow(-40, 40, 160);
      } else if (lt < T.re) {
        cut = 1;
        const u = seg(lt, T.gb, T.re);
        const a = -0.55 + u * 0.35;
        const rad = lerp(84, 76, u);
        camera.position.set(Math.sin(a) * rad, gy(0, 0) + 3 + u * 5, Math.cos(a) * rad);
        camera.lookAt(0, 46 + u * 8, 0);
        camera.fov = 44;
        aimShadow(0, 0, 70);
      } else if (lt < T.rw) {
        cut = 2;
        const u = seg(lt, T.re, T.rw);
        camera.position.set(SR.x - SR.w * 0.5 + u * 2, SR.y + 3.2 + u * 1.0, SR.z + SR.d * 0.5 - u * 1.5);
        camera.lookAt(SR.x + 40, SR.y + 7, SR.z - 26);
        camera.fov = 40;
        aimShadow(SR.x + 20, SR.z - 10, 60);
      } else if (lt < T.sm) {
        cut = 3;
        const u = seg(lt, T.rw, T.sm);
        camera.position.set(RH.x + lerp(30, 26, u), ry0 + lerp(12, 10, u), RH.z + lerp(34, 30, u));
        camera.lookAt(RH.x + 6, ry0 + 4.5, RH.z + 2);
        camera.fov = 36;
        aimShadow(RH.x, RH.z, 40);
      } else if (lt < T.pl) {
        cut = 4;
        const u = seg(lt, T.sm, T.pl);
        const a = 0.75 + u * 0.3;
        camera.position.set(MP.x + Math.sin(a) * 40, py0 + lerp(15, 19, u), MP.z + Math.cos(a) * 40);
        camera.lookAt(MP.x, py0 + 4.5, MP.z);
        camera.fov = 38;
        aimShadow(MP.x, MP.z, 40);
      } else {
        cut = 5;
        const u = seg(lt, T.pl, I.dur);
        pull = ease.inOut(seg(lt, T.pl, I.dur - 0.35));
        const startDir = v3(-0.22, 1, 0.42).normalize();
        const endDir = v3(-0.36, 0.78, 0.52).normalize();
        const dir = startDir.clone().lerp(endDir, ease.inOut(seg(pull, 0.25, 1))).normalize();
        const d0 = R + 260;
        const d1 = R * 3.4;
        const dist = d0 * Math.pow(d1 / d0, pull);
        camera.position.copy(PC).addScaledVector(dir, dist);
        const look = v3(0, 0, 0).lerp(v3(0, -R * 0.62, 0), ease.inOut(seg(pull, 0.1, 0.95)));
        camera.lookAt(look);
        camera.fov = lerp(42, 32, pull);
        camera.near = lerp(0.5, 20, smooth(pull, 0.2, 0.5));
        fog.density = 0.0006 * (1 - smooth(pull, 0.0, 0.1));
        aimShadow(0, 0, 160);
        void u;
      }
      if (cut !== 5) camera.near = 0.5;
      planet.visible = cut === 5;
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, cut === 5 ? 0.0006 : 0.0012);
      // space fade
      const sp = smooth(pull, 0.18, 0.55);
      spaceMat.opacity = sp;
      dome.visible = sp < 0.999;
      stars.material.opacity = smooth(pull, 0.35, 0.7) * 0.9;
      atmoMat.uniforms.uOp.value = smooth(pull, 0.3, 0.75);
      atmoIn.material.uniforms.uOp.value = smooth(pull, 0.3, 0.75);
      cloudMat.uniforms.uOp.value = smooth(pull, 0.45, 0.8);
      cloudMat.uniforms.uT.value = lt;
      cityGlow.material.opacity = smooth(pull, 0.45, 0.9) * 0.9;
      clouds.visible = pull > 0.4;
      atmo.visible = atmoIn.visible = pull > 0.25;
      specks.visible = pull < 0.2;
    },
    overlay(g, lt, I, { W, H, ui }) {
      ui.label(g, lt, { title: 'THE GREEN CITY', sub: 'Sustainable urban design', at: 1.2, dur: 5.6 });
      const cuts = [T.gb, T.re, T.rw, T.sm, T.pl];
      const beat = (text, sub, k) => {
        const at = cuts[k - 2] + 0.05;
        const dur = cuts[k - 1] - at - 0.22;
        ui.title(g, lt, { text, at, dur, out: 0.18, size: 84, y: 112, spacingFrom: 46, spacingTo: 16, color: '#effff0' });
        if (sub) ui.caption(g, lt, { text: sub, at: at + 0.25, dur: dur - 0.6, x: W / 2, y: 182, size: 22, spacing: 8, color: '#e6fff0', glow: 'rgba(60,200,120,0.9)' });
      };
      beat('GREEN BUILDINGS', 'VERTICAL GARDENS · LIVING FACADES', 2);
      beat('RENEWABLE ENERGY', 'SOLAR ROOFS · WIND POWER', 3);
      beat('RAINWATER HARVESTING', 'ROOF → GUTTER → STORAGE TANK', 4);
      beat('SUSTAINABLE MATERIALS', 'BAMBOO · RAMMED EARTH · RECYCLED BLOCKS · TIMBER', 5);
      // tank level readout during the rainwater beat
      if (lt > T.rw && lt < T.sm) {
        const lv = lerp(12, 88, ease.inOut(seg(lt, I.line(4) - 0.1, I.lineEnd(4) + 0.6)));
        ui.caption(g, lt, { text: `TANK LEVEL  ${Math.round(lv)}%`, at: T.rw + 0.2, dur: T.sm - T.rw - 0.6, x: W - 150, y: H - 120, size: 26, align: 'right', color: '#dff6ff' });
      }
      ui.title(g, lt, { text: 'FOR PEOPLE  ·  FOR THE PLANET', at: I.line(6) + 1.6, dur: I.dur - I.line(6) - 2.0, size: 58, y: 110, spacingFrom: 30, spacingTo: 12 });
    }
  };
}
