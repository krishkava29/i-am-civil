// 0:00 — "Every civilization begins with a dream…" → Lord Vishwakarma, the divine architect.
// A golden sacred-geometry yantra assembles in a dark cosmos; divine tools orbit; a temple
// blueprint rises out of the light.
export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, goldMaterial, particles, glowSprite } = kit;
  scene.background = new THREE.Color(0x020308);
  scene.fog = new THREE.FogExp2(0x05040a, 0.0022);
  kit.studioEnv(env, 0.9);

  const gold = goldMaterial({ roughness: 0.18 });
  const goldDim = goldMaterial({ roughness: 0.35, color: 0xd9a24a });
  const glow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc670).multiplyScalar(4) });

  const key = new THREE.PointLight(0xffd59a, 4000, 0, 2);
  key.position.set(0, 20, 40);
  scene.add(key);
  const rim = new THREE.PointLight(0x6a8cff, 2500, 0, 2);
  rim.position.set(-40, -10, -30);
  scene.add(rim);
  scene.add(new THREE.AmbientLight(0x221a10, 0.6));

  // ---------------- the yantra: rings, petals, interlocking triangles
  const yantra = new THREE.Group();
  scene.add(yantra);
  const rings = [];
  [[30, 0.5], [26, 0.35], [22, 0.8], [14.5, 0.35], [9, 0.5]].forEach(([r, tube], i) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, tube, 12, 160), i % 2 ? goldDim : gold);
    yantra.add(m);
    rings.push(m);
  });
  // lotus petals (two rings: 8 and 16)
  const petal = new THREE.Shape();
  petal.moveTo(0, 0);
  petal.bezierCurveTo(2.4, 2.2, 2.0, 5.5, 0, 7.2);
  petal.bezierCurveTo(-2.0, 5.5, -2.4, 2.2, 0, 0);
  const petalGeo = new THREE.ExtrudeGeometry(petal, { depth: 0.4, bevelEnabled: true, bevelThickness: 0.2, bevelSize: 0.2, bevelSegments: 2, curveSegments: 10 });
  const petals = [];
  for (const [n, r0, s] of [[8, 14.8, 1.0], [16, 22.6, 0.62]]) {
    for (let k = 0; k < n; k++) {
      const p = new THREE.Mesh(petalGeo, n === 8 ? gold : goldDim);
      const a = (k / n) * Math.PI * 2;
      p.position.set(Math.cos(a) * r0, Math.sin(a) * r0, 0);
      p.rotation.z = a - Math.PI / 2;
      p.scale.setScalar(s);
      p.userData = { a, r0, n, k };
      yantra.add(p);
      petals.push(p);
    }
  }
  // interlocking triangles (Sri-yantra like)
  const tris = [];
  for (let k = 0; k < 6; k++) {
    const up = k % 2 === 0;
    const r = 8.6 - k * 0.9;
    const shape = new THREE.Shape();
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2 + (up ? Math.PI / 2 : -Math.PI / 2);
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r + (up ? -k * 0.25 : k * 0.25);
      j ? shape.lineTo(x, y) : shape.moveTo(x, y);
    }
    shape.closePath();
    const hole = new THREE.Path();
    for (let j = 0; j < 3; j++) {
      const a = (j / 3) * Math.PI * 2 + (up ? Math.PI / 2 : -Math.PI / 2);
      const x = Math.cos(a) * (r - 0.55);
      const y = Math.sin(a) * (r - 0.55) + (up ? -k * 0.25 : k * 0.25);
      j ? hole.lineTo(x, y) : hole.moveTo(x, y);
    }
    hole.closePath();
    shape.holes.push(hole);
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(shape, { depth: 0.35, bevelEnabled: false }), k % 2 ? goldDim : gold);
    yantra.add(m);
    tris.push(m);
  }
  const bindu = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 16), glow);
  yantra.add(bindu);
  // outer square gate (bhupura)
  const gate = new THREE.Group();
  for (let k = 0; k < 4; k++) {
    const side = new THREE.Mesh(new THREE.BoxGeometry(70, 0.9, 0.9), goldDim);
    const a = (k * Math.PI) / 2;
    side.position.set(Math.cos(a) * 35, Math.sin(a) * 35, 0);
    side.rotation.z = a + Math.PI / 2;
    gate.add(side);
    const door = new THREE.Mesh(new THREE.BoxGeometry(12, 0.9, 0.9), gold);
    door.position.set(Math.cos(a) * 39, Math.sin(a) * 39, 0);
    door.rotation.z = a + Math.PI / 2;
    gate.add(door);
  }
  yantra.add(gate);

  // ---------------- divine tools orbiting: hammer, measuring rod, divider, set-square, water pot
  const tools = new THREE.Group();
  scene.add(tools);
  const hammer = new THREE.Group();
  hammer.add(kit.box(0.5, 9, 0.5, goldDim, 0, 0, 0));
  hammer.add(kit.box(4.2, 1.8, 1.8, gold, 0, 4.4, 0));
  const rod = new THREE.Group();
  rod.add(kit.box(0.7, 12, 0.25, gold));
  for (let k = -5; k <= 5; k++) rod.add(kit.box(k % 5 === 0 ? 0.9 : 0.5, 0.08, 0.3, glow, 0.2, k, 0));
  const divider = new THREE.Group();
  const l1 = kit.box(0.35, 10, 0.35, gold, -1.3, -4.5, 0);
  l1.rotation.z = -0.28;
  const l2 = kit.box(0.35, 10, 0.35, gold, 1.3, -4.5, 0);
  l2.rotation.z = 0.28;
  divider.add(l1, l2, new THREE.Mesh(new THREE.SphereGeometry(0.7, 16, 12), gold));
  const square = new THREE.Group();
  square.add(kit.box(8, 0.6, 0.3, gold, 4, 0, 0), kit.box(0.6, 6, 0.3, gold, 0, 3, 0));
  const pot = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [1.6, 0.2], [2.2, 1.6], [1.6, 3], [0.8, 3.4], [1.1, 4], [0, 4]].map(([x, y]) => new THREE.Vector2(x, y)), 32), gold);
  const toolList = [hammer, rod, divider, square, pot];
  toolList.forEach((t, k) => {
    t.userData.phase = (k / toolList.length) * Math.PI * 2;
    tools.add(t);
  });

  // ---------------- temple blueprint rising from the bindu (wireframe → solid)
  const temple = new THREE.Group();
  const wireMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd28a).multiplyScalar(2), wireframe: true, transparent: true, opacity: 0.0 });
  const solidGold = goldMaterial({ roughness: 0.25, transparent: true, opacity: 0 });
  const sh = kit.shikhara({ height: 16, base: 4.2, layers: 22, mat: solidGold, capMat: solidGold });
  const shw = kit.shikhara({ height: 16, base: 4.2, layers: 22, mat: wireMat, capMat: wireMat });
  shw.scale.setScalar(1.01);
  temple.add(sh, shw);
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(13, 1.6, 13), solidGold);
  plinth.position.y = -0.8;
  temple.add(plinth);
  scene.add(temple);
  const beam = kit.lightShaft({ radius: 9, length: 160, color: 0xffd08a, opacity: 0.0 });
  beam.rotation.x = Math.PI;
  scene.add(beam);

  // ---------------- particles: gold dust + distant stars + light shafts
  const dust = particles({ count: 1400, box: [260, 140, 260], center: [0, 0, 0], size: 0.45, color: '#ffcf7a', opacity: 0.9, seed: 3 });
  scene.add(dust);
  const stars = particles({ count: 3000, box: [3000, 1800, 400], center: [0, 0, -900], size: 4, color: '#bcd0ff', opacity: 0.7, seed: 8 });
  scene.add(stars);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite('#ffd38a', 0.25), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.set(60, 60, 1);
  halo.position.set(0, 2, 0);
  scene.add(halo);

  return {
    bloom: { strength: 0.75, radius: 0.6, threshold: 0.78 },
    exposure: 0.9,
    grade: { lift: 0x120a04, gain: 0xffe9c8, contrast: 1.12, sat: 1.1 },
    update(lt, I) {
      const T = I.dur;
      const vish = I.line(2) + 2.6; // around "Lord Vishwakarma"
      yantra.rotation.x = -Math.PI / 2;
      // assembly: pieces fly in from scattered positions
      const asm = ease.inOut(seg(lt, 0.5, 9));
      rings.forEach((r, k) => {
        r.rotation.x = (1 - asm) * (1.4 + k * 0.5);
        r.rotation.y = (1 - asm) * (k % 2 ? -1.2 : 1.0);
        r.rotation.z = lt * 0.04 * (k % 2 ? -1 : 1);
        r.position.z = (1 - asm) * (k - 2) * 12;
      });
      petals.forEach((p) => {
        const { a, r0, n, k } = p.userData;
        const d = ease.out(seg(lt, 1.5 + k * 0.08 + (n === 16 ? 1.2 : 0), 6 + k * 0.08 + (n === 16 ? 1.2 : 0)));
        const rr = lerp(r0 * 3.2, r0, d);
        const aa = a + (1 - d) * 1.5 + lt * (n === 8 ? 0.03 : -0.02);
        p.position.set(Math.cos(aa) * rr, Math.sin(aa) * rr, (1 - d) * 40);
        p.rotation.set((1 - d) * 3, (1 - d) * 2, aa - Math.PI / 2);
      });
      tris.forEach((tr, k) => {
        const d = ease.outBack(seg(lt, 3 + k * 0.35, 6 + k * 0.35));
        tr.scale.setScalar(Math.max(0.001, d));
        tr.rotation.z = (1 - d) * (k % 2 ? 2 : -2);
        tr.position.z = 0.5 + k * 0.2;
      });
      gate.scale.setScalar(lerp(1.6, 1, ease.out(seg(lt, 4, 10))));
      gate.children.forEach((c) => (c.visible = lt > 4));
      yantra.rotation.z = lt * 0.03;
      // ignition at "Vishwakarma"
      const ign = smooth(lt, vish - 0.6, vish + 0.8);
      glow.color.setRGB(1, 0.78, 0.44).multiplyScalar(3 + ign * 6 + Math.sin(lt * 3) * 0.5);
      bindu.scale.setScalar(1 + ign * 1.2);
      halo.material.opacity = 0.08 + ign * 0.2;
      halo.scale.setScalar(40 + ign * 40);
      key.intensity = 2200 + ign * 1500;
      beam.material.uniforms.uOpacity.value = ign * 0.12 * (1 - smooth(lt, vish + 1.5, vish + 3));
      beam.scale.set(1, 1, 1);
      // tools orbit above the mandala
      const orbit = 46 - asm * 4;
      toolList.forEach((t, k) => {
        const a = t.userData.phase + lt * 0.16;
        t.position.set(Math.cos(a) * orbit, 10 + Math.sin(a * 1.3 + k) * 6, Math.sin(a) * orbit);
        t.rotation.set(lt * 0.3 + k, lt * 0.4 + k * 2, a);
        t.scale.setScalar(1.3);
      });
      // golden temple materialises in the beam: wireframe first, then solid gold
      const rise = ease.out(seg(lt, vish - 0.2, vish + 2.6));
      temple.position.y = lerp(-18, 1.2, rise);
      temple.rotation.y = lt * 0.2;
      wireMat.opacity = smooth(lt, vish - 0.2, vish + 0.6) * (1 - smooth(lt, vish + 1.8, T) * 0.7);
      solidGold.opacity = smooth(lt, vish + 0.8, vish + 2.4);
      // dust drift
      dust.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.2 + i) * 2;
        o[1] = kit.wrap(y + t * (1.5 + (i % 7) * 0.3), 140);
        o[2] = z + Math.cos(t * 0.15 + i * 0.3) * 2;
      });
      // camera: high overhead while it assembles, then cranes down to a low hero angle
      const crane = ease.inOut(seg(lt, 5.5, T));
      const az = 0.6 + lt * 0.05;
      const radius = lerp(70, 58, crane);
      const height = lerp(150, 9, crane);
      camera.fov = lerp(40, 34, crane);
      camera.position.set(Math.sin(az) * radius * (0.25 + crane * 0.75), height, Math.cos(az) * radius * (0.25 + crane * 0.75) + (1 - crane) * 12);
      camera.lookAt(0, lerp(0, 8, crane), 0);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0012);
    },
    overlay(g, lt, I, { ui }) {
      ui.label(g, lt, { title: 'LORD VISHWAKARMA', sub: 'The divine architect · craftsman of the gods', at: I.line(2) + 3.0, dur: I.dur - I.line(2) - 3.6 });
    }
  };
}
