// Final quiz: a holographic quiz interface. "NOW… YOUR TURN!" slams in, the question panel unfolds,
// options A–D fly in as they are read, then a glowing 3D gift box rises for "SURPRISE GIFT!".
// The correct answer is deliberately NOT revealed (it is announced in the afternoon session).
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, lerp, clamp, rng, v3, particles } = kit;
  scene.background = new THREE.Color(0x02060f);
  scene.fog = new THREE.FogExp2(0x02060f, 0.012);
  kit.studioEnv(env, 0.6);
  const font = await kit.loadFont('Cinzel-900.ttf');
  const CYAN = new THREE.Color(0x35e6ff);

  // glowing grid floor
  const grid = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: { value: 0 }, uC: { value: CYAN.clone().multiplyScalar(1.6) } },
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform float uT; uniform vec3 uC; varying vec3 vW;
      void main(){ vec2 g = abs(fract((vW.xz + vec2(0.0, uT*4.0))/4.0)-0.5); float l = smoothstep(0.47, 0.5, max(g.x, g.y));
      float fade = exp(-length(vW.xz)*0.018); gl_FragColor = vec4(uC*l, l*fade*0.8); }`
  }));
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = -14;
  scene.add(grid);
  const motes = particles({ count: 1500, box: [160, 70, 120], center: [0, 4, -20], size: 0.35, color: '#7ff3ff', opacity: 0.7, seed: 4 });
  scene.add(motes);
  // big slow rings behind everything
  const ringMat = new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(1.5), transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false });
  const bgRings = [36, 44, 52].map((r, k) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.12, 6, 200, Math.PI * (1.2 + k * 0.3)), ringMat);
    m.position.set(0, 4, -40);
    scene.add(m);
    return m;
  });

  // "NOW… YOUR TURN!"
  const headMat = kit.chromeMaterial({ color: 0xe8fbff, emissive: CYAN, emissiveIntensity: 0.25 });
  const headGeo = kit.text3d(font, 'NOW... YOUR TURN!', { size: 5, depth: 1.4, bevel: 0.2, letterSpacing: 0.5 });
  headGeo.computeBoundingBox();
  const head = new THREE.Mesh(headGeo, headMat);
  head.scale.setScalar(64 / (headGeo.boundingBox.max.x - headGeo.boundingBox.min.x));
  scene.add(head);

  // question panel
  const glass = new THREE.MeshStandardMaterial({ color: 0x06202c, roughness: 0.2, metalness: 0.4, transparent: true, opacity: 0.78, emissive: 0x03141c });
  const panel = new THREE.Mesh(new RoundedBoxGeometry(66, 13, 0.6, 3, 0.8), glass);
  panel.position.set(0, 10, 0);
  scene.add(panel);
  const panelEdge = kit.edgesOf(panel, 0x5ff0ff, 0.9);
  scene.add(panelEdge);

  // options
  const letters = ['A', 'B', 'C', 'D'];
  const texts = ['Total Station', 'Digital Twin', 'Theodolite', 'Auto Level'];
  const slots = [[-17, -3], [17, -3], [-17, -11.5], [17, -11.5]];
  const tiles = letters.map((L, k) => {
    const g = new THREE.Group();
    const m = new THREE.Mesh(new RoundedBoxGeometry(31, 6.4, 0.8, 3, 0.9), glass.clone());
    const e = kit.edgesOf(m, 0x5ff0ff, 0.9);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(2.3, 2.3, 0.6, 40), kit.goldMaterial({ roughness: 0.25 }));
    badge.rotation.x = Math.PI / 2;
    badge.position.set(-12.2, 0, 0.6);
    const lg = kit.text3d(font, L, { size: 2.4, depth: 0.4, bevel: 0.08 });
    const lm = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x1a0f00, roughness: 0.5 }));
    lm.position.set(-12.2, 0, 1.1);
    g.add(m, e, badge, lm);
    g.position.set(slots[k][0], slots[k][1], 0);
    scene.add(g);
    return { g, m, e, k };
  });

  // gift box
  const gift = new THREE.Group();
  const red = new THREE.MeshStandardMaterial({ color: 0xc8102e, roughness: 0.35, metalness: 0.1 });
  const ribbon = kit.goldMaterial({ roughness: 0.2 });
  gift.add(kit.box(9, 8, 9, red, 0, 4, 0));
  gift.add(kit.box(1.4, 8.05, 9.05, ribbon, 0, 4, 0), kit.box(9.05, 8.05, 1.4, ribbon, 0, 4, 0));
  const lid = new THREE.Group();
  lid.add(kit.box(9.8, 1.8, 9.8, red, 0, 0.9, 0));
  lid.add(kit.box(1.5, 1.85, 9.85, ribbon, 0, 0.9, 0), kit.box(9.85, 1.85, 1.5, ribbon, 0, 0.9, 0));
  for (const s of [-1, 1]) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(1.7, 0.45, 10, 30), ribbon);
    loop.position.set(s * 1.6, 2.6, 0);
    loop.rotation.set(0, Math.PI / 2, s * 0.6);
    loop.scale.set(1, 1, 0.6);
    lid.add(loop);
  }
  lid.position.y = 8;
  gift.add(lid);
  const giftLight = new THREE.PointLight(0xffd27a, 0, 0, 2);
  giftLight.position.y = 9;
  gift.add(giftLight);
  const beam = kit.lightShaft({ radius: 7, length: 70, color: 0xffd58a, opacity: 0 });
  beam.rotation.x = Math.PI;
  beam.position.y = 8;
  gift.add(beam);
  kit.shadowAll(gift);
  gift.position.set(0, -40, 0);
  scene.add(gift);

  // confetti
  const NC = 900;
  const conf = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.5, 0.28), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), NC);
  const R = rng(12);
  const palette = [0xffd24a, 0xff4d6d, 0x4dd8ff, 0x7dff8a, 0xffffff, 0xff9a3c].map((c) => new THREE.Color(c).multiplyScalar(1.6));
  const cf = Array.from({ length: NC }, (_, i) => {
    conf.setColorAt(i, palette[i % palette.length]);
    return { a: R() * Math.PI * 2, v: 10 + R() * 26, up: 18 + R() * 26, spin: R() * 10, d: R() * 0.5 };
  });
  conf.frustumCulled = false;
  scene.add(conf);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e3 = new THREE.Euler();

  const key = new THREE.DirectionalLight(0xdff6ff, 2.2);
  key.position.set(20, 40, 60);
  key.castShadow = true;
  scene.add(key);
  scene.add(new THREE.HemisphereLight(0x3a8aff, 0x02060f, 0.6));

  const P = v3();
  const toScreen = (obj, W, H, dx = 0, dy = 0) => {
    obj.getWorldPosition(P);
    P.x += dx;
    P.y += dy;
    P.project(camera);
    return [(P.x + 1) / 2 * W, (1 - P.y) / 2 * H];
  };
  let state = {};

  return {
    bloom: { strength: 0.75, radius: 0.5, threshold: 0.75 },
    exposure: 1.0,
    grade: { lift: 0x021022, gain: 0xe8f6ff, contrast: 1.1, sat: 1.12, vig: 0.6 },
    update(lt, I) {
      const L = (k) => I.line(k);
      grid.material.uniforms.uT.value = lt;
      bgRings.forEach((r, k) => (r.rotation.z = lt * (0.08 + k * 0.03) * (k % 2 ? -1 : 1)));
      motes.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x;
        o[1] = kit.wrap(y + t * (0.8 + (i % 5) * 0.3), 70);
        o[2] = z;
      });
      // headline: slam in, hold, then rise away as the question unfolds
      const hin = ease.outBack(seg(lt, L(0) - 0.25, L(0) + 0.35));
      const hout = ease.inOut(seg(lt, L(1) - 0.6, L(1) + 0.4));
      head.visible = lt > L(0) - 0.25 && hout < 1;
      head.position.set(0, lerp(2, 30, hout), lerp(30, 0, hin));
      head.rotation.x = (1 - hin) * -0.5;
      headMat.emissiveIntensity = 0.2 + Math.exp(-(lt - L(0)) * 3) * 1.2 * (lt > L(0) ? 1 : 0);
      // panel unfolds
      const pin = ease.outExpo(seg(lt, L(1) - 0.3, L(1) + 0.6));
      panel.scale.set(Math.max(0.001, pin), Math.max(0.001, ease.out(seg(lt, L(1) - 0.1, L(1) + 0.7))), 1);
      panelEdge.scale.copy(panel.scale);
      panel.visible = panelEdge.visible = pin > 0.001;
      // gift phase pushes the interface back
      const gin = ease.inOut(seg(lt, L(7) - 0.6, L(7) + 0.6));
      // tiles
      tiles.forEach(({ g, m, e, k }) => {
        const tin = ease.outBack(seg(lt, L(2 + k) - 0.15, L(2 + k) + 0.45));
        g.visible = tin > 0.001;
        g.scale.setScalar(Math.max(0.001, tin * (1 - gin)));
        g.visible = tin > 0.001 && gin < 0.999;
        g.rotation.x = (1 - tin) * 1.2;
        const reading = smooth(lt, L(2 + k) - 0.1, L(2 + k) + 0.2) * (1 - smooth(lt, I.lineEnd(2 + k), I.lineEnd(2 + k) + 0.4));
        // "give your answer": a chase of pulses across all options
        const chase = lt > L(6) && lt < L(7) ? Math.max(0, Math.sin((lt - L(6)) * 6 - k * 1.1)) : 0;
        const hi = Math.max(reading, chase * 0.7);
        e.material.color.copy(CYAN).multiplyScalar(1.6 + hi * 4);
        m.material.emissive.setRGB(0.01 + hi * 0.05, 0.08 + hi * 0.25, 0.11 + hi * 0.3);
        g.position.set(slots[k][0] * (1 + gin * 0.35), slots[k][1] - gin * 4, -gin * 14);
        g.position.z += reading * 1.5;
      });
      panel.position.set(0, 10 + gin * 8, -gin * 16);
      panel.scale.multiplyScalar(1 - gin * 0.999);
      panelEdge.scale.copy(panel.scale);
      panelEdge.position.copy(panel.position);
      // gift rises, spins, lid lifts with light
      const rise = ease.outBack(seg(lt, L(7) - 0.4, L(7) + 0.8));
      gift.position.set(0, lerp(-40, -9, rise), 10);
      gift.rotation.y = lt * 0.6;
      const pop = ease.out(seg(lt, L(7) + 0.6, L(7) + 1.4));
      lid.position.y = 8 + pop * 1.4 + Math.sin(lt * 5) * 0.1 * pop;
      lid.rotation.z = pop * 0.12;
      giftLight.intensity = pop * 900;
      beam.material.uniforms.uOpacity.value = pop * 0.16;
      // confetti burst from the lid
      const ct = lt - (L(7) + 0.6);
      for (let i = 0; i < NC; i++) {
        const c = cf[i];
        const tt = ct - c.d;
        if (tt < 0) {
          m4.makeScale(0, 0, 0);
        } else {
          const x = Math.cos(c.a) * c.v * Math.min(tt, 1.2) * (1 - Math.min(tt, 1.2) * 0.35);
          const z = Math.sin(c.a) * c.v * Math.min(tt, 1.2) * 0.6;
          const y = -1 + c.up * tt - 9 * tt * tt * (tt > 1.4 ? 0.35 : 1) + Math.sin(tt * 3 + c.spin) * 0.4;
          e3.set(tt * c.spin, tt * c.spin * 0.7, tt * 2);
          q.setFromEuler(e3);
          m4.compose(P.set(x, Math.max(y, -14), z + 10), q, v3(1, 1, 1));
        }
        conf.setMatrixAt(i, m4);
      }
      conf.instanceMatrix.needsUpdate = true;
      // camera
      camera.fov = 36;
      const drift = Math.sin(lt * 0.25);
      camera.position.set(drift * 6, lerp(2, 4, gin) + Math.sin(lt * 0.4) * 0.5, lerp(68, 63, seg(lt, 0, I.dur)) - gin * 4);
      camera.lookAt(0, lerp(0.5, 1, gin), 0);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.001 + Math.exp(-Math.max(0, lt - L(0)) * 8) * 0.01 * (lt > L(0) ? 1 : 0), 3);
      state = { gin, pin, lt };
    },
    overlay(g, lt, I, { ui, W, H }) {
      const L = (k) => I.line(k);
      const { gin, pin } = state;
      // question text, typed on in sync with the narration
      if (pin > 0.05 && gin < 0.99) {
        const q = 'Which technology creates a virtual replica of a real-world structure and can help monitor its performance?';
        const n = Math.floor(q.length * clamp((lt - L(1)) / (I.lineEnd(1) - L(1) - 0.4)));
        const [cx, cy] = toScreen(panel, W, H);
        g.save();
        g.globalAlpha = pin * (1 - gin);
        g.font = '600 36px Jakarta';
        g.fillStyle = '#eafcff';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = 'rgba(80,230,255,0.8)';
        g.shadowBlur = 14;
        const lines = ui.wrapLines(g, q, 1150);
        let shown = n;
        lines.forEach((l, k) => {
          const part = l.slice(0, Math.max(0, shown));
          shown -= l.length + 1;
          g.fillText(part.padEnd(l.length, ' '), cx, cy + (k - (lines.length - 1) / 2) * 50);
        });
        g.font = '300 18px Jakarta';
        g.globalAlpha *= 0.8;
        ui.spaced(g, 'QUESTION', cx, cy - 92, 10, 'center');
        g.restore();
      }
      // option labels on the tiles
      tiles.forEach(({ g: tile, k }) => {
        if (!tile.visible || tile.scale.x < 0.6) return;
        const [x, y] = toScreen(tile, W, H, -8.5, 0);
        g.save();
        g.globalAlpha = clamp(seg(lt, L(2 + k) + 0.1, L(2 + k) + 0.4)) * (1 - gin * 0.6);
        g.font = '600 38px Jakarta';
        g.fillStyle = '#ffffff';
        g.textBaseline = 'middle';
        g.shadowColor = 'rgba(80,230,255,0.7)';
        g.shadowBlur = 10;
        g.fillText(texts[k], x, y);
        g.restore();
      });
      ui.caption(g, lt, { text: 'ANSWER IN THE AFTERNOON SESSION', at: L(6), dur: I.lineEnd(6) - L(6) + 0.3, x: W / 2, y: 76, size: 30, color: '#fff3d0', glow: 'rgba(255,200,90,0.8)', spacing: 8 });
      ui.title(g, lt, { text: 'CORRECT ANSWER', at: L(7), dur: I.dur - L(7), y: 120, size: 54, spacingFrom: 40, spacingTo: 12, out: 0.3 });
      ui.title(g, lt, { text: '= SURPRISE GIFT!', at: L(7) + 0.7, dur: I.dur - L(7) - 0.7, y: H - 80, size: 84, spacingFrom: 50, spacingTo: 10, out: 0.3 });
    }
  };
}
