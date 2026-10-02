// "CIVIL ENGINEERING — WE DON'T JUST BUILD. — WE BUILD LIFE." as slamming 3D metal type.
export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, lerp, clamp, rng, particles, v3 } = kit;
  scene.background = new THREE.Color(0x030305);
  scene.fog = new THREE.FogExp2(0x050403, 0.006);
  kit.studioEnv(env, 1.0);

  const font = await kit.loadFont('Cinzel-900.ttf');
  const gold = kit.goldMaterial({ roughness: 0.2 });
  const silver = kit.chromeMaterial({ roughness: 0.18, color: 0xcfd6de });
  const hot = kit.goldMaterial({ roughness: 0.15, emissive: new THREE.Color(0xff9a2a), emissiveIntensity: 0 });

  function word(str, mat, width, depth = 1.2) {
    const geo = kit.text3d(font, str, { size: 5, depth, bevel: 0.22, curve: 5, letterSpacing: 0.55 });
    geo.computeBoundingBox();
    const w = geo.boundingBox.max.x - geo.boundingBox.min.x;
    const m = new THREE.Mesh(geo, mat);
    m.scale.setScalar(width / w);
    m.castShadow = true;
    scene.add(m);
    return m;
  }
  const t1 = word('CIVIL ENGINEERING', gold, 44);
  const t2 = word("WE DON'T JUST BUILD.", silver, 54);
  const t3 = word('WE BUILD LIFE.', hot, 78, 1.8);
  const finalY = { t1: 15.5, t2: 6.5, t3: -6.5 };

  // floor that catches light + shockwave rings
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(600, 600), new THREE.MeshStandardMaterial({ color: 0x060505, roughness: 0.3, metalness: 0.85, envMapIntensity: 0.15 }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -16;
  floor.receiveShadow = true;
  scene.add(floor);
  const ringMat = () => new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb35a).multiplyScalar(3), transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const rings = [0, 1, 2].map(() => {
    const r = new THREE.Mesh(new THREE.RingGeometry(0.96, 1, 128), ringMat());
    r.rotation.x = -Math.PI / 2;
    r.position.y = -15.9;
    scene.add(r);
    return r;
  });

  // lights: key spot, moving glint, warm back glow
  const key = new THREE.SpotLight(0xfff0d8, 9000, 0, 0.5, 0.6, 2);
  key.position.set(20, 60, 70);
  key.target.position.set(0, 0, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  scene.add(key, key.target);
  const glint = new THREE.PointLight(0xffffff, 0, 0, 2);
  scene.add(glint);
  const back = new THREE.PointLight(0xff8a2a, 2500, 0, 2);
  back.position.set(0, 0, -30);
  scene.add(back);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: kit.glowSprite('#ffae55', 0.3), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, opacity: 0 }));
  halo.position.set(0, -11, -24);
  halo.scale.set(160, 70, 1);
  scene.add(halo);
  const rays = [];
  for (let k = 0; k < 9; k++) {
    const s = kit.lightShaft({ radius: 6, length: 140, color: 0xffc27a, opacity: 0 });
    s.position.set(0, -6, -26);
    s.rotation.z = Math.PI + (k - 4) * 0.28;
    scene.add(s);
    rays.push(s);
  }

  // sparks + embers
  const sparks = particles({ count: 1600, box: [1, 1, 1], center: [0, 0, 0], size: 0.5, color: '#ffc070', seed: 21 });
  scene.add(sparks);
  const R = rng(5);
  const spk = Array.from({ length: 1600 }, () => ({ a: R() * Math.PI * 2, v: 8 + R() * 30, up: 6 + R() * 22, w: R(), slam: Math.floor(R() * 3) }));
  const embers = particles({ count: 1500, box: [220, 80, 120], center: [0, 10, -20], size: 0.6, color: '#ff9a40', opacity: 0.8, seed: 8 });
  scene.add(embers);

  return {
    bloom: { strength: 0.6, radius: 0.5, threshold: 0.8 },
    exposure: 1.0,
    grade: { lift: 0x0d0804, gain: 0xffe6c4, contrast: 1.15, sat: 1.08, vig: 0.7 },
    update(lt, I) {
      const L0 = I.line(0) - 0.12;
      const L1 = I.line(1) - 0.12;
      const L2 = I.line(2) - 0.12;
      const slams = [L0, L1, L2];
      // each word drops from above and lands with a hit
      const drop = (m, at, yEnd, from = 40) => {
        const k = seg(lt, at - 0.35, at);
        m.visible = lt > at - 0.35;
        m.position.y = lerp(yEnd + from, yEnd, ease.in(k));
        const settle = Math.exp(-(lt - at) * 7) * Math.sin((lt - at) * 30) * 0.4 * (lt > at ? 1 : 0);
        m.position.y += settle;
        m.rotation.x = (1 - k) * -0.6;
      };
      // word 1 lands centre-stage, then lifts to its final slot when word 2 arrives
      const lift1 = ease.inOut(seg(lt, L1 - 0.3, L1 + 0.5));
      drop(t1, L0, lerp(0, finalY.t1, lift1));
      const lift2 = ease.inOut(seg(lt, L2 - 0.3, L2 + 0.5));
      drop(t2, L1, lerp(-1, finalY.t2, lift2));
      drop(t3, L2, finalY.t3, 50);
      t3.material.emissiveIntensity = 0.05 + 0.5 * Math.exp(-(lt - L2) * 2.2) * (lt > L2 ? 1 : 0);
      // dim earlier words a touch when the last one lands
      silver.color.setScalar(lerp(0.81, 0.6, smooth(lt, L2, L2 + 1)));
      // shockwave rings + floor light per slam
      rings.forEach((r, k) => {
        const tt = lt - slams[k];
        const on = tt > 0 && tt < 1.6;
        r.visible = on;
        if (on) {
          r.scale.setScalar(2 + tt * (k === 2 ? 90 : 60));
          r.material.opacity = (1 - tt / 1.6) * 0.8;
        }
      });
      // light rays + halo bloom on the final word
      const fin = smooth(lt, L2, L2 + 0.6);
      halo.material.opacity = fin * 0.09;
      rays.forEach((s, k) => {
        s.material.uniforms.uOpacity.value = fin * (0.025 + 0.025 * Math.sin(lt * 1.3 + k * 1.7));
        s.rotation.z = Math.PI + (k - 4) * 0.28 + Math.sin(lt * 0.2) * 0.05;
      });
      back.intensity = 1200 + fin * 2500;
      // glint sweeping across the type
      glint.intensity = 2500;
      glint.position.set(lerp(-60, 60, ((lt * 0.35) % 1.4) / 1.4), 6, 22);
      // sparks burst from the landing word
      sparks.userData.animate(lt, (i, t, x, y, z, o) => {
        const s = spk[i];
        const tt = t - slams[s.slam];
        if (tt < 0 || tt > 2.2) {
          o[0] = 0;
          o[1] = -1000;
          o[2] = 0;
          return;
        }
        const yBase = [0, -1, finalY.t3][s.slam];
        o[0] = Math.cos(s.a) * s.v * tt;
        o[1] = yBase - 2 + s.up * tt - 20 * tt * tt;
        o[2] = Math.sin(s.a) * s.v * tt * 0.5 + 4;
      });
      embers.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.5 + i) * 3;
        o[1] = kit.wrap(y + t * (3 + (i % 5)), 80);
        o[2] = z;
      });
      // camera: low push-in with a punch on every slam
      let punch = 0;
      for (const s of slams) punch += Math.exp(-Math.max(0, lt - s) * 9) * (lt > s ? 1 : 0);
      const push = ease.inOut(seg(lt, 0, I.dur));
      camera.fov = 36 - push * 3 + punch * 1.5;
      const frame = ease.inOut(seg(lt, L1 - 0.3, L2 + 0.8));
      camera.position.set(Math.sin(lt * 0.15) * 5, lerp(-3, 2, push), lerp(66, 74, frame) - push * 4);
      camera.lookAt(0, lerp(0, 4.5, frame), 0);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0015 + punch * 0.012, 3);
    }
  };
}
