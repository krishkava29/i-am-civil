// "Because behind every structure… there is a human dream. And behind every dream… there is a
// Civil Engineer." An engineer on a rooftop above a glowing night city; the camera pulls back to
// reveal students standing beside them — the next generation.
export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, lerp, rng, v3, particles } = kit;

  // night sky dome: deep blue to warm city glow on the horizon, with stars
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: new THREE.Color(0x02040c) }, mid: { value: new THREE.Color(0x0a1530) }, glow: { value: new THREE.Color(0x6a3a22) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform vec3 top, mid, glow; varying vec3 vP;
      float h(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
      void main(){ float y = vP.y; vec3 c = mix(glow, mid, smoothstep(-0.02, 0.18, y)); c = mix(c, top, smoothstep(0.15, 0.7, y));
        vec3 q = floor(vP*700.0); float s = step(0.9975, h(q)) * smoothstep(0.08, 0.4, y);
        gl_FragColor = vec4(c + s*0.9, 1.0); }`
  });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(20000, 48, 24), skyMat);
  scene.add(dome);
  scene.fog = new THREE.FogExp2(0x1a1420, 0.00022);

  scene.add(new THREE.HemisphereLight(0x223355, 0x4a2a14, 0.5));
  const cityGlow = new THREE.DirectionalLight(0xff9a55, 1.2);
  cityGlow.position.set(0, 40, -400);
  scene.add(cityGlow);
  const moon = new THREE.DirectionalLight(0x9db4ff, 0.6);
  moon.position.set(-300, 400, 300);
  scene.add(moon);

  // the city below (rooftop is at y = 140)
  const ROOF = 140;
  const R = rng(4);
  const downtown = (x, z, r) => {
    const d = Math.hypot(x, z + 900) / 900;
    return 15 + Math.pow(r(), 2.0) * 120 * Math.max(0.15, 1.3 - d) + (r() < 0.04 ? 140 : 0);
  };
  const c1 = kit.city({ count: 2600, area: [3400, 2600], center: [0, -1500], footprint: [18, 46], mat: kit.buildingMaterial({ color: 0x1a2030, litRatio: 0.3, emissive: 1.5, seed: 3, floorH: 4.2, bayW: 3.6 }), seed: 3, heightFn: downtown, avoid: (x, z) => Math.abs(z + 610) < 18 });
  scene.add(c1);
  const c2 = kit.city({ count: 900, area: [6000, 3000], center: [0, -4200], footprint: [30, 70], mat: kit.buildingMaterial({ color: 0x141824, litRatio: 0.32, emissive: 1.4, seed: 9, lit: 0xffd7a0, floorH: 4.5, bayW: 4 }), seed: 9, heightFn: (x, z, r) => 20 + r() * 90 });
  scene.add(c2);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), new THREE.MeshStandardMaterial({ color: 0x07080b, roughness: 0.95 }));
  ground.rotation.x = -Math.PI / 2;
  scene.add(ground);
  // avenues of light
  const avenues = [];
  const addRoad = (pts, seed, col) => {
    const curve = new THREE.CatmullRomCurve3(pts.map((p) => v3(...p)));
    const a = kit.trafficStream(curve, { count: 260, color: col, size: 1.4, speed: 0.012, seed, intensity: 7 });
    scene.add(a);
    avenues.push(a);
  };
  addRoad([[-900, 1.5, -150], [-500, 1.5, -1500], [-200, 1.5, -3200]], 1, 0xfff1d6);
  addRoad([[-200, 1.5, -3200], [-500, 1.5, -1500], [-900, 1.5, -150]], 2, 0xff2a1a);
  addRoad([[-2500, 1.5, -600], [0, 1.5, -600], [2500, 1.5, -600]], 3, 0xffe2b0);
  addRoad([[2500, 1.5, -620], [0, 1.5, -620], [-2500, 1.5, -620]], 4, 0xff3322);
  addRoad([[1200, 1.5, -150], [900, 1.5, -1400], [700, 1.5, -2800]], 5, 0xfff1d6);
  // aircraft warning lights on the tallest towers
  const warn = new THREE.InstancedMesh(new THREE.SphereGeometry(1.6, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2a10).multiplyScalar(6) }), 40);
  const m4 = new THREE.Matrix4();
  const tmp = new THREE.Matrix4();
  const pos = v3();
  const scl = v3();
  const q = new THREE.Quaternion();
  let nw = 0;
  for (let i = 0; i < c1.count && nw < 40; i++) {
    c1.getMatrixAt(i, tmp);
    tmp.decompose(pos, q, scl);
    if (scl.y > 130) {
      m4.makeTranslation(pos.x, scl.y + 3, pos.z);
      warn.setMatrixAt(nw++, m4);
    }
  }
  warn.count = nw;
  scene.add(warn);

  // the rooftop we stand on
  const concrete = new THREE.MeshStandardMaterial({ color: 0x2a2c30, roughness: 0.9, map: kit.noiseTex({ scale: 20, repeat: [6, 6], lo: 0.5, hi: 0.9 }) });
  const roof = new THREE.Group();
  roof.add(kit.box(80, 4, 60, concrete, 0, ROOF - 2, 10));
  roof.add(kit.box(80, 0.35, 0.5, concrete, 0, ROOF + 0.175, -19.8)); // low parapet
  roof.add(kit.box(6, 3, 4, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.6, metalness: 0.4 }), -16, ROOF + 1.5, 18));
  roof.add(kit.box(4, 2.4, 4, new THREE.MeshStandardMaterial({ color: 0x3a3d42, roughness: 0.6, metalness: 0.4 }), 18, ROOF + 1.2, 22));
  const mast = kit.box(0.3, 14, 0.3, new THREE.MeshStandardMaterial({ color: 0x555555 }), 28, ROOF + 7, 6);
  roof.add(mast);
  const mastLight = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xff2010).multiplyScalar(6) }));
  mastLight.position.set(28, ROOF + 14.2, 6);
  roof.add(mastLight);
  scene.add(roof);

  // engineer + students (silhouettes rim-lit by the city)
  const sil = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.6, metalness: 0.1 });
  const engineer = kit.person({ mat: sil, hat: true, hatColor: 0xffc21a });
  engineer.position.set(0, ROOF, -18.6);
  engineer.rotation.y = Math.PI;
  scene.add(engineer);
  const students = [];
  const sx = [-6.4, -5.0, -3.7, 3.7, 5.1, 6.5];
  sx.forEach((x, k) => {
    const s = kit.person({ mat: sil, hat: false });
    s.scale.setScalar(0.92 + (k % 3) * 0.03);
    // backpack
    s.add(kit.box(0.34, 0.42, 0.18, sil, 0, 1.2, 0.2));
    s.position.set(x, ROOF, -18.4 + Math.abs(x) * 0.05);
    s.rotation.y = Math.PI + (x > 0 ? -0.08 : 0.08);
    scene.add(s);
    students.push(s);
  });
  const rim = new THREE.SpotLight(0xffb070, 1600, 0, 0.6, 0.8, 2);
  rim.position.set(0, ROOF + 6, -60);
  rim.target.position.set(0, ROOF + 1, -18);
  scene.add(rim, rim.target);

  const haze = particles({ count: 1200, box: [300, 60, 300], center: [0, ROOF + 10, -120], size: 0.9, color: '#ffcf9a', opacity: 0.35, seed: 6 });
  scene.add(haze);

  return {
    bloom: { strength: 0.65, radius: 0.5, threshold: 0.85 },
    exposure: 1.05,
    grade: { lift: 0x081020, gain: 0xffe2bc, contrast: 1.12, sat: 1.12, vig: 0.65 },
    update(lt, I) {
      for (const a of avenues) a.userData.tick(lt);
      const blink = (Math.sin(lt * 3.2) > 0.2 ? 1 : 0.15);
      warn.material.color.setRGB(1, 0.16, 0.06).multiplyScalar(6 * blink);
      mastLight.material.color.setRGB(1, 0.12, 0.05).multiplyScalar(6 * (Math.sin(lt * 2.4 + 1) > 0 ? 1 : 0.1));
      haze.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = kit.wrap(x + t * 2, 300);
        o[1] = y + Math.sin(t * 0.3 + i) * 1.5;
        o[2] = z;
      });
      // Shot plan: over-the-shoulder push (lines 0–1), slow arc to profile (line 2), then a wide
      // pull-back on "there is a Civil Engineer" revealing the students on either side.
      const L3 = I.line(3);
      const push = ease.inOut(seg(lt, 0, L3));
      const reveal = ease.inOut(seg(lt, L3 - 0.4, I.dur));
      const arc = ease.inOut(seg(lt, I.line(2) - 0.5, L3 + 0.5));
      const ang = lerp(0.12, -0.42, arc) + reveal * 0.42;
      const dist = lerp(5.2, 3.4, push) + reveal * 5.8;
      const h = lerp(1.75, 1.65, push) + reveal * 0.6;
      camera.position.set(Math.sin(ang) * dist, ROOF + h, -18.6 + Math.cos(ang) * dist);
      camera.lookAt(lerp(0.8, 0, reveal) + Math.sin(ang) * -14, ROOF - 6, -140);
      camera.fov = lerp(44, 38, push) + reveal * 3;
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0012);
      // students are in the dark until the reveal; a warm wash lights them as the camera pulls back
      rim.intensity = 1600 + reveal * 1400;
    },
    overlay(g, lt, I, { ui, W, H }) {
      ui.caption(g, lt, { text: 'THE NEXT GENERATION', at: I.line(3) + 1.6, dur: I.dur - I.line(3) - 2.0, x: W / 2, y: H - 70, size: 22, color: '#ffe9c8', glow: 'rgba(255,170,90,0.7)', spacing: 12, weight: 300 });
    }
  };
}
