// "And now, Civil Engineering is entering a new era." — blue-hour river city. An engineer stands on
// a viewing deck before a large holographic digital twin of a cable-stayed bridge; the real bridge
// stands behind it, scanned by a drone, wired with IoT sensors and analysed by AI.
import { gradientSky, glowPoints, toScreen } from './_future.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, mergeGeometries } = kit;

  // ---------------------------------------------------------------- environment
  scene.add(gradientSky({ top: 0x020611, mid: 0x0d3150, bottom: 0x02050b, exp: 0.5 }));
  scene.fog = new THREE.FogExp2(0x061a2c, 0.0016);
  kit.studioEnv(env, 0.25);
  scene.add(new THREE.HemisphereLight(0x3a6a9a, 0x05080c, 0.7));
  const moon = new THREE.DirectionalLight(0x9fc4ff, 1.1);
  moon.position.set(-120, 160, 140);
  moon.castShadow = true;
  moon.shadow.mapSize.set(1024, 1024);
  {
    const c = moon.shadow.camera;
    c.left = c.bottom = -20;
    c.right = c.top = 20;
    c.near = 1;
    c.far = 600;
  }
  moon.target.position.set(0, 4, 0);
  scene.add(moon, moon.target);
  const holoLight = new THREE.PointLight(0x39d8ff, 60, 0, 2);
  holoLight.position.set(0, 7, -5);
  scene.add(holoLight);
  const water = kit.ocean(env, { color: 0x03121f, sunColor: 0x2a5f8a, dir: v3(-0.3, 0.5, -1), distortion: 1.6, res: 512 });

  // land on both banks + embankments
  const landMat = new THREE.MeshStandardMaterial({ color: 0x0b1118, roughness: 0.9 });
  for (const s of [-1, 1]) {
    const land = new THREE.Mesh(new THREE.BoxGeometry(3000, 4, 6000), landMat);
    land.position.set(s * (130 + 1500), 0, -1000);
    land.receiveShadow = true;
    scene.add(land);
  }
  // city on both banks
  const cityMat = kit.buildingMaterial({ color: 0x141c26, lit: 0xbfe4ff, litRatio: 0.42, emissive: 1.6, glass: 0x0a1622, seed: 4 });
  const cityMat2 = kit.buildingMaterial({ color: 0x18202a, lit: 0xffd9a0, litRatio: 0.3, emissive: 1.4, glass: 0x0a1420, seed: 9 });
  for (const [s, m, seed] of [[-1, cityMat, 3], [1, cityMat2, 5]]) {
    const c = kit.city({ count: 520, area: [700, 1300], center: [s * 520, -420], minH: 12, maxH: 150, footprint: [14, 30], mat: m, seed, avoid: (x) => Math.abs(x) < 170 });
    c.position.y = 2;
    c.castShadow = false;
    scene.add(c);
  }
  // smart-city grid on the ground that spreads during the final line
  const gridMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uR: { value: 0 }, uC: { value: new THREE.Vector2(-150, -170) }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uR, uT; uniform vec2 uC; varying vec3 vW;
      void main(){ vec2 p = vW.xz; float d = length(p - uC);
        vec2 q = p/30.0; vec2 gw = max(fwidth(q), vec2(1e-4)); vec2 gg = abs(fract(q - 0.5) - 0.5)/gw; float line = 1.0 - clamp(min(gg.x, gg.y)/1.2, 0.0, 1.0);
        float inside = smoothstep(uR, uR - 60.0, d);
        float front = smoothstep(40.0, 0.0, abs(d - uR)) * step(1.0, uR);
        float pulse = 0.5 + 0.5*sin(d*0.05 - uT*6.0);
        vec3 c = vec3(0.15, 0.85, 1.0) * line * (inside*(0.5+0.5*pulse) + front*2.5) + vec3(0.2,0.9,1.0)*front*0.15;
        gl_FragColor = vec4(c, 1.0); }`
  });
  for (const s of [-1, 1]) {
    const gp = new THREE.Mesh(new THREE.PlaneGeometry(1400, 2400).rotateX(-Math.PI / 2), gridMat);
    gp.position.set(s * (130 + 700), 2.05, -700);
    scene.add(gp);
  }
  // light trails on bank roads
  const streams = [];
  for (const [x, sp, col] of [[-150, 0.012, 0xfff1d8], [-158, -0.01, 0xff5a3a], [150, 0.011, 0xfff1d8], [158, -0.012, 0xff5a3a]]) {
    // kit.trafficStream needs a positive speed: reverse the curve instead
    const cv = sp > 0 ? new THREE.LineCurve3(v3(x, 2.4, 300), v3(x, 2.4, -1600)) : new THREE.LineCurve3(v3(x, 2.4, -1600), v3(x, 2.4, 300));
    const st = kit.trafficStream(cv, { count: 140, color: col, size: 0.45, speed: Math.abs(sp), seed: x + 1000, intensity: 5 });
    scene.add(st);
    streams.push(st);
  }

  // ---------------------------------------------------------------- bridge geometry (shared by the real bridge and its twin)
  const B = { deck: [], pyl: [], piers: [], cables: [], lights: [] };
  const bx = (arr, w, h, d, x, y, z) => arr.push(new THREE.BoxGeometry(w, h, d).translate(x, y, z));
  const beam = (arr, a, b, r = 0.3) => {
    const A = v3(...a);
    const Bv = v3(...b);
    const len = A.distanceTo(Bv);
    const g = new THREE.BoxGeometry(r, len, r);
    const q = new THREE.Quaternion().setFromUnitVectors(v3(0, 1, 0), Bv.clone().sub(A).normalize());
    g.applyMatrix4(new THREE.Matrix4().compose(A.clone().add(Bv).multiplyScalar(0.5), q, v3(1, 1, 1)));
    arr.push(g);
  };
  bx(B.deck, 300, 2.4, 20, 0, 16, 0);
  bx(B.deck, 300, 1.0, 0.5, 0, 17.6, 9.8);
  bx(B.deck, 300, 1.0, 0.5, 0, 17.6, -9.8);
  bx(B.lights, 300, 0.25, 0.3, 0, 18.2, 10.1);
  bx(B.lights, 300, 0.25, 0.3, 0, 18.2, -10.1);
  for (const xp of [-60, 60]) {
    for (const zs of [-12.5, 12.5]) {
      bx(B.pyl, 3.6, 78, 3.6, xp, 39, zs);
      bx(B.lights, 0.4, 60, 0.4, xp + 1.9, 46, zs);
    }
    bx(B.pyl, 3.6, 3.6, 29, xp, 13, 0);
    bx(B.pyl, 3.6, 5, 29, xp, 76, 0);
    bx(B.piers, 12, 3, 34, xp, 0.6, 0);
    for (const side of [-1, 1]) for (const zs of [-12.5, 12.5]) for (let k = 0; k < 9; k++) {
      beam(B.cables, [xp + side * 1.2, 50 + k * 2.7, zs * 0.95], [xp + side * (14 + k * 9.2), 17.4, zs * 0.78], 0.32);
    }
  }
  for (const xp of [-145, 145, -105, 105]) bx(B.piers, Math.abs(xp) > 140 ? 7 : 4, 15, Math.abs(xp) > 140 ? 18 : 9, xp, 7.5, 0);
  const G = Object.fromEntries(Object.entries(B).map(([k, v]) => [k, mergeGeometries(v)]));

  // real bridge
  const real = new THREE.Group();
  real.position.set(0, 0, -170);
  scene.add(real);
  const concrete = new THREE.MeshStandardMaterial({ color: 0x8c96a2, roughness: 0.7, emissive: 0x0c1a28, emissiveIntensity: 1 });
  const steel = new THREE.MeshStandardMaterial({ color: 0xc8d4e0, roughness: 0.3, metalness: 0.8, emissive: 0x1a3550, emissiveIntensity: 0.8 });
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xd8f4ff).multiplyScalar(2.2) });
  for (const [k, m] of [['deck', concrete], ['pyl', concrete], ['piers', concrete], ['cables', steel], ['lights', lamp]]) {
    const mesh = new THREE.Mesh(G[k], m);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    real.add(mesh);
  }
  // up-lights on the pylons
  for (const xp of [-60, 60]) {
    const sh = kit.lightShaft({ radius: 9, length: 70, color: 0x8fd8ff, opacity: 0.1 });
    sh.rotation.x = Math.PI;
    sh.position.set(xp, 2, 0);
    real.add(sh);
  }

  // twin (hologram)
  const TS = 1 / 26;
  const T0 = v3(0, 5.3, -6);
  const twin = new THREE.Group();
  twin.position.copy(T0);
  twin.scale.setScalar(TS);
  scene.add(twin);
  const tparts = {};
  const holoCols = { deck: 0x29e0ff, pyl: 0x29e0ff, piers: 0x29e0ff, cables: 0x7ff3ff, lights: 0xffffff };
  const bimCols = { deck: 0x3fa9ff, pyl: 0xffb43f, piers: 0x8a7dff, cables: 0x5dffb0, lights: 0xffffff };
  for (const k of ['deck', 'pyl', 'piers', 'cables']) {
    const hm = kit.holoMaterial({ color: holoCols[k], opacity: 0.45 });
    const mesh = new THREE.Mesh(G[k], hm);
    const edges = kit.edgesOf(mesh, 0x8ff8ff, 0.8);
    const grp = new THREE.Group();
    grp.add(mesh, edges);
    twin.add(grp);
    tparts[k] = { grp, mesh, edges, hm };
  }
  // heatmap overlay on the twin deck (AI analysis)
  const HOT = v3(96, 17.3, 0); // twin-local hotspot
  const heatMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uOp: { value: 0 }, uHot: { value: HOT }, uRisk: { value: 0 }, uFix: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying vec3 vL; void main(){ vL = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uOp, uRisk, uFix, uT; uniform vec3 uHot; varying vec3 vL;
      vec3 ramp(float x){ return x < 0.33 ? mix(vec3(0.05,0.25,1.0), vec3(0.1,1.0,0.6), x/0.33) : x < 0.66 ? mix(vec3(0.1,1.0,0.6), vec3(1.0,0.9,0.1), (x-0.33)/0.33) : mix(vec3(1.0,0.9,0.1), vec3(1.0,0.12,0.05), (x-0.66)/0.34); }
      void main(){ float d = length(vL.xz - uHot.xz);
        float base = 0.25 + 0.2*sin(vL.x*0.05 + uT) + 0.15*sin(vL.x*0.13 - uT*0.7);
        float hot = exp(-d*d/(2.0*18.0*18.0)) * uRisk * (1.0 - uFix);
        float v = clamp(base*(1.0-uFix*0.6) + hot, 0.0, 1.0);
        vec3 c = ramp(v); if (uFix > 0.0) c = mix(c, vec3(0.15,1.0,0.45), uFix*exp(-d*d/(2.0*22.0*22.0)));
        gl_FragColor = vec4(c*2.4, uOp*0.9); }`
  });
  const heat = new THREE.Mesh(new THREE.BoxGeometry(300, 0.6, 20.5).translate(0, 17.6, 0), heatMat);
  twin.add(heat);
  // holo emitter disc + base ring
  const discMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x3fe4ff).multiplyScalar(2.2), transparent: true, opacity: 0.9 });
  const disc = new THREE.Mesh(new THREE.TorusGeometry(2.0, 0.05, 8, 64), discMat);
  disc.rotation.x = Math.PI / 2;
  disc.position.set(0, 4.75, -4.4);
  scene.add(disc);
  const disc2 = disc.clone();
  disc2.scale.setScalar(0.6);
  scene.add(disc2);
  const pedestal = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.5, 0.75, 32), new THREE.MeshStandardMaterial({ color: 0x1a2430, metalness: 0.8, roughness: 0.3 }));
  pedestal.position.set(0, 4.37, -4.4);
  scene.add(pedestal);
  const beamUp = kit.lightShaft({ radius: 2.6, length: 4, color: 0x5ee8ff, opacity: 0.06 });
  beamUp.position.set(0, 4.8, -5.2);
  beamUp.scale.set(1, -1, 1);
  beamUp.position.set(0, 4.8, -4.4);
  scene.add(beamUp);

  // viewing deck
  const deckMat = new THREE.MeshStandardMaterial({ color: 0x10161e, roughness: 0.35, metalness: 0.6 });
  const platform = new THREE.Mesh(new THREE.CylinderGeometry(11, 11.5, 4, 64), deckMat);
  platform.position.set(0, 2, -1);
  platform.receiveShadow = true;
  scene.add(platform);
  const ringMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x2fd8ff).multiplyScalar(2) });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(11.05, 0.08, 6, 128), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.set(0, 4.02, -1);
  scene.add(ring);
  const floorGrid = new THREE.Mesh(new THREE.CircleGeometry(10.8, 64).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uT; varying vec2 vP; void main(){ vec2 g = abs(fract(vP*0.8)-0.5); float l = 1.0 - smoothstep(0.0, 0.04, min(g.x,g.y));
      float r = length(vP); float wave = smoothstep(0.6, 0.0, abs(fract(r*0.12 - uT*0.4)-0.5));
      gl_FragColor = vec4(vec3(0.1,0.6,0.9)*l*(0.08+wave*0.3)*smoothstep(10.8, 6.0, r), 1.0); }`
  }));
  floorGrid.position.set(0, 4.03, -1);
  scene.add(floorGrid);

  // engineer (standing + pointing variants)
  const pMat = new THREE.MeshStandardMaterial({ color: 0x1b2533, roughness: 0.6, metalness: 0.1 });
  const eng = kit.person({ mat: pMat, hat: true, hatColor: 0xf2f2f2 });
  const engPoint = kit.person({ mat: pMat, hat: true, hatColor: 0xf2f2f2, pose: 'point' });
  for (const e of [eng, engPoint]) {
    e.position.set(0.3, 4, 1.2);
    e.scale.setScalar(1.0);
    scene.add(e);
  }
  engPoint.rotation.y = Math.PI / 2 + 0.35;
  eng.rotation.y = Math.PI;

  // ---------------------------------------------------------------- drone, scan, point cloud
  const drone = kit.drone({ scale: 2.2 });
  scene.add(drone);
  const coneMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uOp: { value: 0 }, uT: { value: 0 } },
    vertexShader: 'varying float vY; varying vec2 vU; void main(){ vY = uv.y; vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uOp, uT; varying float vY; varying vec2 vU; void main(){ float l = smoothstep(0.85,1.0,fract(vY*8.0 + uT*2.0)); gl_FragColor = vec4(vec3(0.2,0.9,1.0)*(0.35 + l*1.5), uOp*(0.15 + l*0.6)*(1.0-vY*0.3)); }'
  });
  const cone = new THREE.Mesh(new THREE.ConeGeometry(9, 24, 4, 1, true).translate(0, -12, 0), coneMat);
  cone.rotation.y = Math.PI / 4;
  scene.add(cone);
  const scanPlaneMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x48e6ff).multiplyScalar(1.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const scanPlane = new THREE.Mesh(new THREE.PlaneGeometry(36, 90).rotateY(Math.PI / 2).translate(0, 40, 0), scanPlaneMat);
  real.add(scanPlane);
  // point cloud sampled on the real bridge
  const PN = 9000;
  const pr = rng(19);
  const cloudPts = [];
  const pushPt = (x, y, z) => cloudPts.push([x, y, z]);
  for (let i = 0; i < PN; i++) {
    const k = pr();
    if (k < 0.45) {
      pushPt((pr() - 0.5) * 300, 17.2 + pr() * 1.2 * (pr() < 0.2 ? 1 : 0), (pr() - 0.5) * 20);
    } else if (k < 0.6) {
      pushPt((pr() - 0.5) * 300, 14.8 + pr() * 2.4, pr() < 0.5 ? -10 : 10);
    } else if (k < 0.85) {
      const xp = pr() < 0.5 ? -60 : 60;
      const zs = pr() < 0.5 ? -12.5 : 12.5;
      pushPt(xp + (pr() - 0.5) * 3.6, pr() * 78, zs + (pr() - 0.5) * 3.6);
    } else {
      const xp = pr() < 0.5 ? -60 : 60;
      const side = pr() < 0.5 ? -1 : 1;
      const zs = pr() < 0.5 ? -12.5 : 12.5;
      const kk = Math.floor(pr() * 9);
      const u = pr();
      const a = v3(xp + side * 1.2, 50 + kk * 2.7, zs * 0.95);
      const b = v3(xp + side * (14 + kk * 9.2), 17.4, zs * 0.78);
      const p = a.lerp(b, u);
      pushPt(p.x, p.y, p.z);
    }
  }
  const cloud = glowPoints(cloudPts.length, { size: 0.9, sprite: kit.glowSprite('#ffffff', 0.4) });
  real.add(cloud);

  // ---------------------------------------------------------------- IoT sensors: real nodes, twin nodes, data streams
  const nodesL = [[60, 76, 12.5], [-60, 76, -12.5], [60, 45, -12.5], [-60, 45, 12.5], [0, 18.6, 10], [96, 18.6, -10], [96, 18.6, 10], [-96, 18.6, 10], [30, 18.6, -10], [-30, 18.6, 10], [60, 3, 0], [-60, 3, 0], [145, 15, 0], [-145, 15, 0]];
  const nodeMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6ff0ff).multiplyScalar(3) });
  const nodeGeo = new THREE.SphereGeometry(0.9, 12, 8);
  const realNodes = new THREE.InstancedMesh(nodeGeo, nodeMat, nodesL.length);
  realNodes.frustumCulled = false;
  real.add(realNodes);
  const pulses = glowPoints(nodesL.length * 2, { size: 1, sprite: kit.glowSprite('#7ff4ff', 0.2) });
  scene.add(pulses);
  const twinNodes = glowPoints(nodesL.length, { size: 0.5, sprite: kit.glowSprite('#bffaff', 0.25) });
  scene.add(twinNodes);
  const nodeW = nodesL.map((p) => v3(...p).add(real.position));
  const nodeT = nodesL.map((p) => v3(...p).multiplyScalar(TS).add(T0));
  const SPD = 14;
  const stream = glowPoints(nodesL.length * SPD, { size: 1.6, sprite: kit.glowSprite('#9ff6ff', 0.25) });
  scene.add(stream);
  const curves = nodesL.map((_, i) => {
    const a = nodeW[i];
    const b = nodeT[i];
    const mid = a.clone().lerp(b, 0.5);
    mid.y += 40 + (i % 4) * 8;
    return new THREE.QuadraticBezierCurve3(a, mid, b);
  });

  // ---------------------------------------------------------------- AI neural sphere
  const NN = 180;
  const ai = new THREE.Group();
  const nodes = [];
  for (let i = 0; i < NN; i++) {
    const y = 1 - (i / (NN - 1)) * 2;
    const rr = Math.sqrt(1 - y * y);
    const th = i * 2.399963;
    nodes.push(v3(Math.cos(th) * rr, y, Math.sin(th) * rr));
  }
  const inner = [];
  const ir = rng(4);
  for (let i = 0; i < 40; i++) inner.push(v3(ir() - 0.5, ir() - 0.5, ir() - 0.5).multiplyScalar(1.1));
  const all = nodes.concat(inner);
  const lp = [];
  const lph = [];
  for (let i = 0; i < all.length; i++) {
    const near = all.map((p, j) => [p.distanceTo(all[i]), j]).filter(([d, j]) => j > i && d < (i < NN ? 0.36 : 0.6)).slice(0, 4);
    for (const [, j] of near) {
      lp.push(all[i].x, all[i].y, all[i].z, all[j].x, all[j].y, all[j].z);
      const ph = ir() * 6.28;
      lph.push(ph, ph + 1.2);
    }
  }
  const lg = new THREE.BufferGeometry();
  lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3));
  lg.setAttribute('ph', new THREE.Float32BufferAttribute(lph, 1));
  const aiLineMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uT: { value: 0 }, uOp: { value: 0 } },
    vertexShader: 'attribute float ph; varying float vPh; void main(){ vPh = ph; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: 'uniform float uT, uOp; varying float vPh; void main(){ float p = pow(0.5+0.5*sin(vPh*3.0 - uT*5.0), 6.0); gl_FragColor = vec4(mix(vec3(0.2,0.6,1.0), vec3(0.7,1.0,1.0), p)*(0.35 + p*1.8), uOp*0.8); }'
  });
  ai.add(new THREE.LineSegments(lg, aiLineMat));
  const aiNodes = glowPoints(all.length, { size: 0.32, sprite: kit.glowSprite('#cffcff', 0.3) });
  all.forEach((p, i) => {
    aiNodes.userData.pos.set([p.x, p.y, p.z], i * 3);
  });
  ai.add(aiNodes);
  const aiCore = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#58d8ff', 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  aiCore.scale.set(2.2, 2.2, 1);
  ai.add(aiCore);
  scene.add(ai);

  // ambient data motes
  const motes = kit.particles({ count: 900, box: [60, 24, 60], center: [0, 12, -10], size: 0.12, color: '#7fe8ff', opacity: 0.8, seed: 7 });
  scene.add(motes);

  // ---------------------------------------------------------------- timings
  const L1 = I0 => I0; // placeholder for clarity
  void L1;
  let I_ = null;
  const tmpM = new THREE.Matrix4();
  const tmpV = v3();
  const dronePos = (lt, I) => {
    // during line 2 the drone flies along the deck scanning; otherwise circles the east pylon
    const a = I.line(2) - 0.6;
    const b = I.lineEnd(2) - 1.0;
    if (lt > a && lt < b + 3) {
      const u = ease.inOutSine(seg(lt, a, b));
      return v3(lerp(-150, 150, u), 34 + Math.sin(lt * 1.3) * 2, -170 + 20);
    }
    const ang = lt * 0.55;
    return v3(60 + Math.cos(ang) * 26, 44 + Math.sin(lt * 0.9) * 3, -170 + Math.sin(ang) * 26);
  };
  const scanX = (lt, I) => {
    const a = I.line(2) - 0.6;
    const b = I.lineEnd(2) - 1.0;
    return lerp(-155, 155, ease.inOutSine(seg(lt, a, b)));
  };

  return {
    bloom: { strength: 0.55, radius: 0.45, threshold: 0.92 },
    exposure: 0.95,
    grade: { contrast: 1.12, sat: 1.1, lift: 0x02101c, gain: 0xe6f6ff, vig: 0.6, ca: 0.002 },
    grain: 0.07,
    update(lt, I) {
      I_ = I;
      water.tick(lt);
      streams.forEach((s) => s.userData.tick(lt));
      const l1 = I.line(1);
      const f = (I.lineEnd(1) - l1) / 5; // five beats in line 1
      const beat = lt >= l1 && lt < l1 + 5 * f ? Math.floor((lt - l1) / f) : -1;
      const L2 = I.line(2);
      const L3 = I.line(3);
      // hologram materialises (scan sweep), BIM explode, line-3 dissolve into the AI sphere
      const appear = smooth(lt, 0.4, 3.2);
      const dissolve = smooth(lt, L3 - 0.5, L3 + 1.2);
      const scanY = lerp(T0.y - 1, T0.y + 4, ease.inOut(seg(lt, 0.4, 3.2)));
      const bim = beat === 0 ? 1 : 0;
      const explode = beat === 0 ? ease.out(seg(lt, l1, l1 + f * 0.7)) : 0;
      for (const [k, p] of Object.entries(tparts)) {
        p.hm.uniforms.uTime.value = lt;
        p.hm.uniforms.uScan.value = lt < 3.4 ? scanY : -1000;
        p.hm.uniforms.uOpacity.value = (k === 'cables' ? 0.06 : 0.16) * appear * (1 - dissolve);
        p.hm.uniforms.uColor.value.set(bim ? bimCols[k] : holoCols[k]);
        p.edges.material.opacity = (k === 'cables' ? 0.35 : 0.6) * appear * (1 - dissolve);
        p.edges.material.color.set(bim ? bimCols[k] : 0x8ff8ff).multiplyScalar(1.3);
        const off = { piers: -22, deck: 0, pyl: 22, cables: 44 }[k] * explode;
        p.grp.position.y = off;
        p.grp.visible = appear * (1 - dissolve) > 0.002;
        // reveal from below while materialising
        p.grp.scale.y = lerp(0.001, 1, smooth(lt, 0.3, 2.2));
      }
      twin.rotation.y = 0;
      // heatmap / risk
      const risk = smooth(lt, L2 + 3.2, L2 + 4.0);
      const fix = smooth(lt, L2 + 6.2, L2 + 7.0);
      heatMat.uniforms.uOp.value = Math.max(beat === 4 ? 1 : 0, smooth(lt, L2 + 2.6, L2 + 3.2)) * (1 - dissolve);
      heatMat.uniforms.uRisk.value = beat === 4 ? 0.6 : risk;
      heatMat.uniforms.uFix.value = fix;
      heatMat.uniforms.uT.value = lt;
      heat.visible = heatMat.uniforms.uOp.value > 0.01;
      discMat.opacity = 0.3 + 0.6 * appear;
      disc.rotation.z = lt * 0.6;
      disc2.rotation.z = -lt * 0.9;
      beamUp.material.uniforms.uOpacity.value = 0.06 * appear * (1 - dissolve * 0.5);
      floorGrid.material.uniforms.uT.value = lt;
      holoLight.intensity = 15 + 25 * appear;
      // engineer pose: points at the hotspot during the anomaly
      const pointing = lt > L2 + 3.3 && lt < L2 + 7.4;
      eng.visible = !pointing;
      engPoint.visible = pointing;
      // drone + scan
      const dp = dronePos(lt, I);
      const dp2 = dronePos(lt + 0.05, I);
      drone.position.copy(dp);
      drone.rotation.y = Math.atan2(dp2.x - dp.x, dp2.z - dp.z);
      drone.rotation.z = -0.12;
      drone.children.forEach((c, i) => {
        if (c.geometry?.type === 'CylinderGeometry' && c.material.opacity) c.rotation.y = lt * 60 + i;
      });
      cone.position.copy(dp).add(v3(0, -0.6, 0));
      const scanning = (lt > L2 - 0.6 && lt < I.lineEnd(2)) || beat === 2;
      coneMat.uniforms.uOp.value = scanning ? 1 : 0.25;
      coneMat.uniforms.uT.value = lt;
      const sx = scanX(lt, I);
      scanPlane.position.x = sx;
      scanPlaneMat.opacity = (lt > L2 - 0.6 && lt < I.lineEnd(2) - 0.6 ? 0.12 : 0) * (0.8 + 0.2 * Math.sin(lt * 20));
      scanPlane.visible = scanPlaneMat.opacity > 0.001;
      {
        const { pos, col } = cloud.userData;
        const showAll = lt > I.lineEnd(2) - 0.6;
        const cloudFade = beat === 2 ? 1 : smooth(lt, L2 - 0.6, L2) * (1 - smooth(lt, L3 - 0.2, L3 + 1.0));
        for (let i = 0; i < cloudPts.length; i++) {
          const [x, y, z] = cloudPts[i];
          const on = (showAll || x < sx || beat === 2) ? 1 : 0;
          pos[i * 3] = x;
          pos[i * 3 + 1] = on ? y : -999;
          pos[i * 3 + 2] = z;
          const fresh = clamp(1 - (sx - x) / 25);
          const b = on * cloudFade * (0.35 + fresh * 1.6);
          col[i * 3] = b * 0.5;
          col[i * 3 + 1] = b * 0.95;
          col[i * 3 + 2] = b * 1.2;
        }
        cloud.userData.update();
        cloud.visible = cloudFade > 0.001;
      }
      // IoT nodes & pulses
      const iot = Math.max(beat === 3 ? 1 : 0, smooth(lt, l1 + 3 * f, l1 + 3.3 * f));
      {
        const s = v3();
        nodesL.forEach((p, i) => {
          const k = 0.6 + 0.6 * Math.pow(0.5 + 0.5 * Math.sin(lt * 4 + i * 1.7), 4);
          tmpM.compose(v3(...p), new THREE.Quaternion(), s.setScalar(iot * k));
          realNodes.setMatrixAt(i, tmpM);
        });
        realNodes.instanceMatrix.needsUpdate = true;
        const { pos, col } = pulses.userData;
        nodeW.forEach((p, i) => {
          for (let r2 = 0; r2 < 2; r2++) {
            const ph = ((lt * 0.8 + i * 0.13 + r2 * 0.5) % 1);
            pos.set([p.x, p.y, p.z], (i * 2 + r2) * 3);
            const b = iot * (1 - ph) * 0.9;
            col.set([b * 0.5, b, b * 1.2], (i * 2 + r2) * 3);
          }
        });
        pulses.material.size = 9;
        pulses.userData.update();
        const tn = twinNodes.userData;
        nodeT.forEach((p, i) => {
          tn.pos.set([p.x, p.y + 0, p.z], i * 3);
          const b = iot * appear * (1 - dissolve) * (0.7 + 0.5 * Math.sin(lt * 5 + i));
          tn.col.set([b * 0.6, b, b * 1.2], i * 3);
        });
        twinNodes.userData.update();
        // data streams real → twin
        const st = stream.userData;
        const flowOn = iot * (1 - dissolve) * (lt > l1 + 3 * f ? 1 : 0);
        curves.forEach((c, i) => {
          for (let k = 0; k < SPD; k++) {
            const u = ((k / SPD + lt * 0.35 + i * 0.07) % 1);
            c.getPoint(u, tmpV);
            st.pos.set([tmpV.x, tmpV.y, tmpV.z], (i * SPD + k) * 3);
            const b = flowOn * Math.sin(u * Math.PI) * 0.9;
            st.col.set([b * 0.4, b * 0.9, b * 1.2], (i * SPD + k) * 3);
          }
        });
        stream.userData.update();
        stream.visible = flowOn > 0.001;
      }
      // AI sphere: brief flash in beat 4, then centre stage in line 3 beside the engineer
      const aiOn = Math.max(beat === 4 ? 1 : 0, smooth(lt, L3 - 0.3, L3 + 1.0));
      const aiPos = beat === 4 ? v3(0, 10.2, -6) : v3(0, 6.4, -4.4);
      ai.position.copy(aiPos);
      ai.scale.setScalar((beat === 4 ? 1.9 : 2.1) * (0.4 + 0.6 * ease.outBack(clamp(aiOn))));
      ai.rotation.y = lt * 0.35;
      ai.rotation.x = 0.3;
      aiLineMat.uniforms.uOp.value = aiOn;
      aiLineMat.uniforms.uT.value = lt;
      {
        const { col } = aiNodes.userData;
        for (let i = 0; i < all.length; i++) {
          const b = aiOn * (0.6 + 0.8 * Math.pow(0.5 + 0.5 * Math.sin(lt * 3 + i * 0.7), 8));
          col.set([b * 0.6, b * 0.95, b * 1.2], i * 3);
        }
        aiNodes.userData.update();
      }
      aiCore.material.opacity = aiOn * (0.22 + 0.08 * Math.sin(lt * 4));
      ai.visible = aiOn > 0.01;
      // smart city grid spreads in line 3
      gridMat.uniforms.uR.value = lerp(0, 1400, ease.out(seg(lt, L3 + 0.3, I.dur)));
      gridMat.uniforms.uT.value = lt;
      motes.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.3 + i) * 0.8;
        o[1] = kit.wrap(y + t * (0.4 + (i % 5) * 0.1), 24);
        o[2] = z + Math.cos(t * 0.2 + i) * 0.8;
      });

      // ---------------------------------------------------------------- cameras
      const HOTW = HOT.clone().multiplyScalar(TS).add(T0);
      if (lt < l1) {
        const u = ease.inOutSine(seg(lt, 0, l1));
        camera.position.set(lerp(3.2, 1.6, u), lerp(5.0, 6.0, u), lerp(10.5, 6.2, u));
        camera.lookAt(lerp(0.4, -0.2, u), lerp(5.9, 6.6, u), -20);
        camera.fov = lerp(38, 42, u);
      } else if (beat === 0) {
        const u = seg(lt, l1, l1 + f);
        const a = 0.7 + u * 0.4;
        camera.position.set(T0.x + Math.sin(a) * 12.5, T0.y + 3.6, T0.z + Math.cos(a) * 12.5);
        camera.lookAt(T0.x, T0.y + 2.2, T0.z);
        camera.fov = 40;
      } else if (beat === 1) {
        const u = seg(lt, l1 + f, l1 + 2 * f);
        camera.position.set(lerp(8.5, 7.5, u), 5.4, 5.5);
        camera.lookAt(-3.5, 9.5, -60);
        camera.fov = 40;
      } else if (beat === 2) {
        camera.position.copy(dp).add(v3(-4.2, -0.4, 4.6));
        camera.lookAt(dp.x + 0.6, dp.y - 1.0, dp.z);
        camera.fov = 44;
      } else if (beat === 3) {
        const u = seg(lt, l1 + 3 * f, l1 + 4 * f);
        camera.position.set(lerp(22, 28, u), 26, -170 + 34);
        camera.lookAt(60, 34, -170);
        camera.fov = 44;
      } else if (beat === 4) {
        const u = seg(lt, l1 + 4 * f, l1 + 5 * f);
        camera.position.set(lerp(6, 5, u), 10.5, lerp(3.5, 2.5, u));
        camera.lookAt(0.5, 7.4, -6);
        camera.fov = 44;
      } else if (lt < L2 + 3.6) {
        const u = ease.inOutSine(seg(lt, I.lineEnd(1), L2 + 3.6));
        camera.position.set(lerp(9.5, 6.5, u), lerp(7.6, 7.0, u), lerp(9.5, 7.5, u));
        camera.lookAt(lerp(-4, -2, u), 9, -60);
        camera.fov = 40;
      } else if (lt < L3 - 0.4) {
        const u = ease.inOutSine(seg(lt, L2 + 3.6, L3 - 0.4));
        camera.position.set(lerp(9.0, 8.2, u), lerp(7.6, 7.1, u), lerp(1.8, 0.6, u));
        camera.lookAt(lerp(2.2, 2.8, u), 6.2, -6.5);
        camera.fov = 38;
      } else {
        const u = ease.inOutSine(seg(lt, L3 - 0.4, I.dur));
        const a = lerp(1.38, 1.2, u);
        const rad = lerp(6.2, 7.4, u);
        camera.position.set(Math.sin(a) * rad, lerp(5.0, 5.6, u), -1.6 + Math.cos(a) * rad);
        camera.lookAt(-4, lerp(5.7, 6.0, u), -1.6);
        camera.fov = 40;
      }
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0015);
      void HOTW;
    },
    overlay(g, lt, I, { W, H, ui }) {
      const l1 = I.line(1);
      const f = (I.lineEnd(1) - l1) / 5;
      ui.label(g, lt, { title: 'A NEW ERA', sub: 'Smart infrastructure · digital engineering', at: 1.0, dur: l1 - 1.9 });
      ['BIM', 'DIGITAL TWINS', 'DRONES', 'IoT', 'ARTIFICIAL INTELLIGENCE'].forEach((w, k) => {
        ui.title(g, lt, { text: w, at: l1 + k * f + 0.02, dur: f - 0.2, out: 0.14, size: k === 4 ? 78 : 104, y: H * 0.17, spacingFrom: 40, spacingTo: 18, color: '#c9f6ff' });
      });
      const subs = ['BUILDING INFORMATION MODELLING', 'VIRTUAL REPLICA · REAL STRUCTURE', 'AERIAL SURVEY · 3D SCAN', 'SENSORS · LIVE DATA', 'PREDICTIVE ANALYSIS'];
      subs.forEach((s, k) => ui.caption(g, lt, { text: s, at: l1 + k * f + 0.12, dur: f - 0.4, x: W / 2, y: H * 0.17 + 72, size: 20, spacing: 8 }));
      // ---- line 2: HUD graphs + hotspot callout
      const L2 = I.line(2);
      const L3 = I.line(3);
      const hud = smooth(lt, L2 - 0.3, L2 + 0.4) * (1 - smooth(lt, L3 - 0.6, L3 - 0.1));
      if (hud > 0) {
        const graph = (x, y, w, h, title, fn, col) => {
          g.save();
          g.globalAlpha = hud;
          g.fillStyle = 'rgba(4,20,34,0.45)';
          g.fillRect(x, y, w, h);
          ui.bracket(g, x + w / 2, y + h / 2, w, h, hud);
          g.font = '600 15px Jakarta';
          g.fillStyle = '#bff3ff';
          g.letterSpacing = '3px';
          g.fillText(title, x + 12, y + 22);
          g.letterSpacing = '0px';
          g.strokeStyle = col;
          g.lineWidth = 2;
          g.shadowColor = col;
          g.shadowBlur = 8;
          g.beginPath();
          for (let i = 0; i <= 60; i++) {
            const tt = lt - (60 - i) * 0.05;
            const v = fn(tt);
            const px = x + 10 + (i / 60) * (w - 20);
            const py = y + h - 12 - v * (h - 44);
            i ? g.lineTo(px, py) : g.moveTo(px, py);
          }
          g.stroke();
          g.restore();
        };
        const riskC = smooth(lt, L2 + 3.2, L2 + 4.0) * (1 - smooth(lt, L2 + 6.2, L2 + 7.0));
        graph(60, 40, 330, 120, 'DECK VIBRATION', (t) => 0.45 + 0.18 * Math.sin(t * 7) + 0.08 * Math.sin(t * 19.3) + riskC * 0.3 * Math.sin(t * 13) * smooth(t, L2 + 3.2, L2 + 4), riskC > 0.5 ? '#ff6a4a' : '#5ff0ff');
        graph(60, 175, 330, 120, 'CABLE TENSION', (t) => 0.5 + 0.12 * Math.sin(t * 2.3) + 0.06 * Math.sin(t * 9.1), '#7fffc8');
        graph(W - 390, 40, 330, 120, 'STRAIN · SENSOR S-07', (t) => 0.35 + 0.1 * Math.sin(t * 3.1) + 0.45 * smooth(t, L2 + 2.6, L2 + 4.0) * (1 - smooth(t, L2 + 6.2, L2 + 7.2)), riskC > 0.5 ? '#ff6a4a' : '#5ff0ff');
        // scan progress
        const sp = clamp(seg(lt, L2 - 0.6, I.lineEnd(2) - 1.0));
        ui.caption(g, lt, { text: `LIDAR SCAN  ${Math.round(sp * 100)}%   ·   POINTS ${Math.round(sp * 2.4 * 1e6).toLocaleString('en-US')}`, at: L2 - 0.2, dur: L3 - L2 - 0.6, x: W - 60, y: 335, size: 18, align: 'right', spacing: 4 });
        // hotspot callout (projected)
        const camP = toScreen(camera, v3(96, 17.3, 0).multiplyScalar(1 / 26).add(v3(0, 5.3, -6)), W, H);
        const fix = smooth(lt, L2 + 6.2, L2 + 6.6);
        const show = smooth(lt, L2 + 3.2, L2 + 3.6);
        if (camP && show > 0) {
          const red = 'rgba(255,90,70,0.95)';
          const grn = 'rgba(90,255,150,0.95)';
          const c = fix > 0.5 ? grn : red;
          const blink = fix > 0.5 ? 1 : 0.6 + 0.4 * Math.round(0.5 + 0.5 * Math.sin(lt * 14));
          ui.bracket(g, camP.x, camP.y, 120, 90, show * hud * blink, c);
          g.save();
          g.globalAlpha = show * hud;
          g.strokeStyle = c;
          g.lineWidth = 2;
          g.beginPath();
          g.moveTo(camP.x + 60, camP.y - 45);
          g.lineTo(camP.x + 120, camP.y - 110);
          g.lineTo(camP.x + 330, camP.y - 110);
          g.stroke();
          g.restore();
          ui.caption(g, lt, { text: fix > 0.5 ? '✓  PREDICTED & FIXED' : '⚠  ANOMALY PREDICTED', at: L2 + 3.3, dur: L3 - L2 - 4.0, x: camP.x + 128, y: camP.y - 132, size: 26, align: 'left', spacing: 4, color: fix > 0.5 ? '#c8ffd9' : '#ffd2c8', glow: c });
          ui.caption(g, lt, { text: fix > 0.5 ? 'MAINTENANCE SCHEDULED · RISK CLEARED' : 'DECK SPAN · STRESS RISING', at: L2 + 3.4, dur: L3 - L2 - 4.1, x: camP.x + 128, y: camP.y - 90, size: 16, align: 'left', spacing: 4, color: '#e8f8ff', glow: c });
        }
      }
      // ---- line 3
      ui.caption(g, lt, { text: 'AI  ·  ENGINEER', at: L3 + 0.6, dur: I.dur - L3 - 1.0, x: 110, y: H - 150, size: 40, align: 'left', spacing: 14, weight: 600 });
      ui.caption(g, lt, { text: 'PARTNERS IN DESIGN · ANALYSIS · SAFETY', at: L3 + 0.9, dur: I.dur - L3 - 1.3, x: 112, y: H - 104, size: 18, align: 'left', spacing: 7 });
    }
  };
}
