// End card: a golden path of miniatures — temple, fort, bridge, skyscraper, AI — "From Krishna's
// Dwarka to AI", under the 3D title "MSBTE CIVIL ENGINEERING QUIZ".
export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, lerp, clamp, v3, particles } = kit;
  scene.background = new THREE.Color(0x040306);
  scene.fog = new THREE.FogExp2(0x040306, 0.01);
  kit.studioEnv(env, 0.9);
  const font = await kit.loadFont('Cinzel-900.ttf');
  const gold = kit.goldMaterial({ roughness: 0.22 });
  const goldSoft = kit.goldMaterial({ roughness: 0.4, color: 0xe0a85a });

  // title in 3D metal
  const tgeo = kit.text3d(font, 'MSBTE', { size: 5, depth: 1.6, bevel: 0.25, letterSpacing: 1.0 });
  tgeo.computeBoundingBox();
  const tMesh = new THREE.Mesh(tgeo, gold);
  tMesh.scale.setScalar(30 / (tgeo.boundingBox.max.x - tgeo.boundingBox.min.x));
  tMesh.position.set(0, 17, 0);
  scene.add(tMesh);
  const sgeo = kit.text3d(font, 'CIVIL ENGINEERING QUIZ', { size: 5, depth: 0.8, bevel: 0.15 });
  sgeo.computeBoundingBox();
  const sMesh = new THREE.Mesh(sgeo, kit.chromeMaterial({ color: 0xdfe5ec }));
  sMesh.scale.setScalar(46 / (sgeo.boundingBox.max.x - sgeo.boundingBox.min.x));
  sMesh.position.set(0, 10, 0);
  sMesh.userData.s0 = sMesh.scale.x;
  scene.add(sMesh);

  // the journey: five golden miniatures on a glowing arc
  const stops = [];
  const N = 5;
  const arcX = (k) => (k - (N - 1) / 2) * 13;
  const arcZ = (k) => -Math.pow((k - (N - 1) / 2) / 2, 2) * 6;
  const add = (obj, k) => {
    obj.position.set(arcX(k), -10, arcZ(k));
    kit.shadowAll(obj);
    scene.add(obj);
    stops.push(obj);
  };
  // 1 temple (Dwarka)
  const t = kit.shikhara({ height: 7, base: 1.9, layers: 16, mat: gold, capMat: gold });
  const temple = new THREE.Group();
  temple.add(t, kit.box(5, 0.6, 5, goldSoft, 0, -0.3, 0));
  add(temple, 0);
  // 2 fort bastion + walls
  const fort = new THREE.Group();
  const bast = new THREE.Mesh(new THREE.CylinderGeometry(1.7, 2.0, 4, 20), goldSoft);
  bast.position.y = 2;
  fort.add(bast, kit.box(5.5, 3, 1, goldSoft, 2.6, 1.5, 0), kit.box(1, 3, 5, goldSoft, -1.8, 1.5, -2.2));
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    fort.add(kit.box(0.5, 0.6, 0.5, gold, Math.cos(a) * 1.6, 4.3, Math.sin(a) * 1.6));
  }
  add(fort, 1);
  // 3 arch bridge
  const bridge = new THREE.Group();
  const arch = new THREE.Mesh(new THREE.TorusGeometry(4.2, 0.28, 8, 40, Math.PI), gold);
  bridge.add(arch, kit.box(10, 0.4, 1.4, goldSoft, 0, 1.2, 0));
  for (let i = -3; i <= 3; i++) {
    const x = i * 1.1;
    const top = Math.sqrt(17.64 - x * x);
    bridge.add(kit.box(0.12, top - 1.2, 0.12, gold, x, (top + 1.2) / 2, 0));
  }
  add(bridge, 2);
  // 4 skyscrapers
  const sky = new THREE.Group();
  [[0, 9, 1.6], [2.2, 6, 1.3], [-2.0, 7, 1.2]].forEach(([x, h, w]) => sky.add(kit.box(w, h, w, gold, x, h / 2, 0)));
  sky.add(kit.box(0.08, 2.5, 0.08, gold, 0, 10.2, 0));
  add(sky, 3);
  // 5 AI: holographic globe with orbit rings
  const ai = new THREE.Group();
  const globe = new THREE.Mesh(new THREE.IcosahedronGeometry(2.6, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x45e8ff).multiplyScalar(2), wireframe: true }));
  globe.position.y = 4;
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.2, 24, 16), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x9ff6ff).multiplyScalar(3) }));
  core.position.y = 4;
  const orb = new THREE.Mesh(new THREE.TorusGeometry(3.6, 0.07, 6, 80), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x45e8ff).multiplyScalar(2.5) }));
  orb.position.y = 4;
  ai.add(globe, core, orb, kit.box(4, 0.5, 4, goldSoft, 0, 0.25, 0));
  add(ai, 4);

  // glowing path linking them
  const pathPts = [];
  for (let i = 0; i <= 120; i++) {
    const k = (i / 120) * (N - 1) + 0;
    pathPts.push(v3(arcX(k) * 1.0, -9.9, arcZ(k) + 3.2));
  }
  const pathCurve = new THREE.CatmullRomCurve3(pathPts);
  const pathMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc46a).multiplyScalar(3) });
  const pathMesh = new THREE.Mesh(new THREE.TubeGeometry(pathCurve, 200, 0.12, 6), pathMat);
  scene.add(pathMesh);
  const runner = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#ffe0a0', 0.2), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  runner.scale.set(5, 5, 1);
  scene.add(runner);

  const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 64), new THREE.MeshStandardMaterial({ color: 0x0a0807, roughness: 0.4, metalness: 0.7, envMapIntensity: 0.2 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -10.01;
  floor.receiveShadow = true;
  scene.add(floor);
  const key = new THREE.SpotLight(0xfff0d8, 7000, 0, 0.6, 0.6, 2);
  key.position.set(-20, 50, 50);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  scene.add(key, key.target);
  const glint = new THREE.PointLight(0xffffff, 500, 0, 2);
  scene.add(glint);
  const embers = particles({ count: 1200, box: [160, 60, 100], center: [0, 5, -10], size: 0.45, color: '#ffb860', opacity: 0.8, seed: 9 });
  scene.add(embers);

  return {
    bloom: { strength: 0.7, radius: 0.55, threshold: 0.8 },
    exposure: 1.0,
    grade: { lift: 0x0c0804, gain: 0xffe8c8, contrast: 1.12, sat: 1.06, vig: 0.65 },
    update(lt, I) {
      const L = (k) => I.line(k);
      // title rises in
      const tin = ease.outExpo(seg(lt, L(0) - 0.4, L(0) + 1.2));
      tMesh.position.y = lerp(32, 17, tin);
      tMesh.rotation.x = (1 - tin) * 0.8;
      tMesh.visible = tin > 0.001;
      const sin = ease.outExpo(seg(lt, L(0) + 0.4, L(0) + 1.8));
      sMesh.scale.setScalar(Math.max(0.0001, sin) * sMesh.userData.s0);
      // the journey path grows from temple to AI during "From Krishna's Dwarka to AI"
      const grow = ease.inOut(seg(lt, L(1) - 0.3, I.lineEnd(1) + 0.4));
      pathMesh.geometry.setDrawRange(0, Math.floor(grow * pathMesh.geometry.index.count / 3) * 3);
      pathCurve.getPointAt(clamp(grow), runner.position);
      runner.visible = grow > 0 && grow < 1;
      stops.forEach((s, k) => {
        const pop = ease.outBack(seg(lt, L(1) - 0.3 + k * 0.45, L(1) + 0.4 + k * 0.45));
        s.scale.setScalar(Math.max(0.001, pop));
        s.rotation.y = lt * 0.25 + k;
      });
      globe.rotation.y = lt * 0.6;
      orb.rotation.x = 1.2 + Math.sin(lt) * 0.2;
      orb.rotation.y = lt;
      glint.position.set(lerp(-50, 50, ((lt * 0.3) % 1.3) / 1.3), 14, 8);
      embers.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.4 + i) * 2;
        o[1] = kit.wrap(y + t * (2 + (i % 4)), 60);
        o[2] = z;
      });
      // camera: slow arc and push; settles for the final line
      const u = ease.inOut(seg(lt, 0, I.dur));
      camera.fov = 36;
      camera.position.set(lerp(-12, 8, u), lerp(9, 4, u), lerp(68, 58, u));
      camera.lookAt(0, lerp(4.5, 3, u), 0);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.001);
    },
    overlay(g, lt, I, { ui, W, H }) {
      const L = (k) => I.line(k);
      const P = v3(0, 6.2, 0).project(camera);
      const capY = (1 - P.y) / 2 * H;
      ui.caption(g, lt, { text: "FROM KRISHNA'S DWARKA TO AI", at: L(1), dur: I.dur - L(1), x: W / 2 + 5, y: capY, size: 30, color: '#ffe9c4', glow: 'rgba(255,180,80,0.7)', spacing: 10, weight: 300 });
      const words = ['THINK', 'DESIGN', 'BUILD', 'INNOVATE'];
      const span = (I.lineEnd(2) - L(2)) / 4;
      words.forEach((w, k) => {
        ui.caption(g, lt, { text: w, at: L(2) + k * span, dur: I.dur - L(2) - k * span, x: W / 2 + (k - 1.5) * 330 + 4, y: capY + 62, size: 34, color: '#ffffff', glow: 'rgba(80,220,255,0.8)', spacing: 8, weight: 600, font: 'Cinzel' });
        if (k < 3) ui.caption(g, lt, { text: '•', at: L(2) + (k + 0.5) * span, dur: I.dur - L(2) - (k + 0.5) * span, x: W / 2 + (k - 1) * 330, y: capY + 60, size: 30, color: '#f3c86a', spacing: 0 });
      });
      ui.title(g, lt, { text: 'The journey continues with YOU.', at: L(3), dur: I.dur - L(3), y: H - 48, size: 52, font: 'Playfair', weight: 400, spacingFrom: 14, spacingTo: 2, out: 0.2 });
    }
  };
}
