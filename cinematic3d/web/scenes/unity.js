// "And the Statue of Unity rises 182 metres into the sky. This is the scale of modern Civil Engineering."
// A dignified, stylised bronze standing figure (dhoti, shawl over the shoulders, arms at the sides) on its
// pedestal on the island in the Narmada, silhouetted against a dramatic sunset.
// Line 0: extreme low-angle tilt-up from the base to the head while a HUD dimension line grows ("182 m").
// Line 1: wide shot across the river with tiny people and vehicles for scale.
import { beams, carFleet, skyDome } from './_modern.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, lerp, clamp, rng, fbm, mergeGeometries } = kit;

  scene.fog = new THREE.FogExp2(0xa87a68, 0.00013);
  const S = kit.sky(env, { elevation: 4, azimuth: 208, turbidity: 7, rayleigh: 2.4, mie: 0.007, mieG: 0.9, sun: 3.2, sunColor: 0xffa860, shadow: 260, envIntensity: 0.38 });
  S.light.shadow.camera.far = 1500;
  S.light.position.copy(S.dir).multiplyScalar(700);
  S.light.target.position.set(0, 80, 0);
  scene.add(new THREE.HemisphereLight(0x8a9cc8, 0x3a2a1e, 0.55));
  const rimFill = new THREE.DirectionalLight(0x9ab0ff, 0.5);
  rimFill.position.set(200, 120, 300);
  scene.add(rimFill);

  // ---------------------------------------------------------------- river valley
  const water = kit.ocean(env, { color: 0x1f3a40, sunColor: 0xffb070, dir: S.dir, distortion: 1.4, size: 16000 });
  water.mesh.material.uniforms.size.value = 4;
  const hills = (x, z) => {
    const d = Math.hypot(x, z);
    let h = -12 + fbm(x * 0.0012, z * 0.0012, 4) * 60;
    // river channel along x; hills rising either side
    const off = Math.abs(z + 60 * Math.sin(x / 900));
    h += clamp((off - 260) / 500) * (90 + kit.ridge(x * 0.0015, z * 0.0015, 4) * 260);
    // the island under the statue
    h = Math.max(h, lerp(10, -10, clamp((d - 120) / 60)));
    return h;
  };
  const land = kit.terrain({ size: 7000, seg: 200, height: hills, colors: { fn: (c, y, slope, x, z, j, C) => { c.set(0x4c5a32).lerp(new THREE.Color(0x6e5c44), clamp(slope * 2 + j)); if (y < 4) c.set(0x6a5e4c); }, rock: '#6a5a48' } });
  land.castShadow = false;
  scene.add(land);

  // ---------------------------------------------------------------- pedestal + plaza
  const stone = new THREE.MeshStandardMaterial({ color: 0x6e665c, roughness: 0.8 });
  const stoneD = new THREE.MeshStandardMaterial({ color: 0x4f4840, roughness: 0.85 });
  const PED = 46; // feet level
  const ped = new THREE.Group();
  ped.add(kit.box(210, 8, 210, stoneD, 0, 6, 0));
  ped.add(kit.box(150, 10, 150, stone, 0, 15, 0));
  {
    // tapered, fluted pedestal
    const g = new THREE.CylinderGeometry(34, 44, 26, 8, 1).rotateY(Math.PI / 8);
    const m = new THREE.Mesh(g, stone);
    m.position.y = 33;
    m.castShadow = m.receiveShadow = true;
    ped.add(m);
    ped.add(kit.box(76, 2, 76, stoneD, 0, 20.5, 0));
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(36, 35, 3, 8).rotateY(Math.PI / 8), stoneD);
    cap.position.y = PED - 1.5;
    ped.add(cap);
  }
  kit.shadowAll(ped);
  scene.add(ped);

  // ---------------------------------------------------------------- the statue (stylised, monumental)
  const bronze = new THREE.MeshStandardMaterial({ color: 0x8a6440, metalness: 0.75, roughness: 0.45, envMapIntensity: 1.1, side: THREE.DoubleSide });
  const parts = [];
  const lathe = (prof, { seg = 48, depth = 0.72, theta0 = 0, theta = Math.PI * 2, folds = 0, foldAmp = 0, x = 0, y = 0, z = 0 } = {}) => {
    const g = new THREE.LatheGeometry(prof.map(([r, h]) => new THREE.Vector2(r, h)), seg, theta0, theta);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      let px = p.getX(i);
      let pz = p.getZ(i);
      const a = Math.atan2(px, pz);
      const py = p.getY(i);
      const f = folds ? 1 + foldAmp * (Math.sin(a * folds + py * 0.02) * 0.6 + fbm(a * 3, py * 0.03, 2) * 0.8) : 1;
      p.setXYZ(i, px * f + x, py + y, pz * depth * f + z);
    }
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
    return g;
  };
  // sandals
  for (const s of [-1, 1]) {
    const f = new THREE.CapsuleGeometry(3.0, 8, 4, 12).rotateX(Math.PI / 2).scale(1, 0.55, 1).translate(s * 6.8, 2.0, 7.5);
    f.rotateY(s * -0.1);
    parts.push(f.toNonIndexed());
  }
  // long dhoti: one flowing garment from the hips to the ankles, with a groove between the legs and deep folds
  {
    const g = new THREE.LatheGeometry([[0, 1.5], [13.5, 2.5], [14.5, 6], [13.2, 20], [13.0, 40], [14.6, 58], [15.2, 66], [0, 68]].map(([r, h]) => new THREE.Vector2(r, h)), 72);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const a = Math.atan2(x, z);
      const front = Math.exp(-(a * a) / 0.05);
      const back = Math.exp(-((Math.abs(a) - Math.PI) ** 2) / 0.05);
      const legs = clamp(1 - y / 58);
      let f = 1 - (front * 0.42 + back * 0.3) * legs;
      f *= 1 + 0.045 * Math.sin(a * 13 + y * 0.05) * (0.5 + legs) + fbm(a * 2.5, y * 0.04, 2) * 0.03;
      p.setXYZ(i, x * f, y, z * f * 0.78);
    }
    g.computeVertexNormals();
    parts.push(g.toNonIndexed());
  }
  // kurta torso
  lathe([[0, 57], [18.6, 58.5], [18.0, 66], [17.4, 84], [17.4, 104], [19.0, 124], [19.4, 138], [15, 148], [7.5, 153], [0, 154]], { folds: 9, foldAmp: 0.025, depth: 0.68 });
  // shawl draped over both shoulders and arms, falling to the knees, open at the front
  lathe([[8.2, 158], [13.5, 156.5], [19.5, 152.5], [23.8, 146.5], [25.4, 138], [25.8, 124], [26.2, 104], [26.8, 86], [25.5, 82]], { seg: 72, depth: 0.74, theta0: Math.PI * 0.27, theta: Math.PI * 1.46, folds: 12, foldAmp: 0.03 });
  // forearms + hands emerging below the shawl at the sides
  for (const s of [-1, 1]) {
    parts.push(new THREE.CapsuleGeometry(4.0, 20, 4, 12).translate(s * 22.0, 88, 2.5).toNonIndexed());
    parts.push(new THREE.SphereGeometry(3.9, 14, 10).scale(0.8, 1.35, 0.95).translate(s * 22.0, 74.5, 3).toNonIndexed());
  }
  // neck + head (simple, dignified)
  parts.push(new THREE.CylinderGeometry(6.3, 7.2, 10, 20).translate(0, 157, 0).toNonIndexed());
  parts.push(new THREE.SphereGeometry(11.6, 32, 24).scale(0.85, 1.08, 0.97).translate(0, 170.2, 0.6).toNonIndexed());
  for (const s of [-1, 1]) parts.push(new THREE.SphereGeometry(2.3, 10, 8).scale(0.5, 1, 0.8).translate(s * 9.3, 169.5, 0).toNonIndexed());
  parts.push(new THREE.BoxGeometry(2.3, 4.4, 3).translate(0, 168.5, 10.9).toNonIndexed());
  for (const p of parts) for (const k of Object.keys(p.attributes)) if (!['position', 'normal'].includes(k)) p.deleteAttribute(k);
  const statue = new THREE.Mesh(mergeGeometries(parts), bronze);
  statue.scale.setScalar(182 / 182.2);
  statue.position.y = PED;
  statue.castShadow = statue.receiveShadow = true;
  scene.add(statue);
  const TOP = PED + 182;

  // ---------------------------------------------------------------- bridge, road, people, buses
  const conc = new THREE.MeshStandardMaterial({ color: 0xa49c90, roughness: 0.8 });
  const bridgeCurve = new THREE.CatmullRomCurve3([v3(-120, 12, 40), v3(-260, 12, 140), v3(-420, 12, 250), v3(-560, 14, 330)]);
  {
    const g = [];
    const L = bridgeCurve.getLength();
    for (let s = 0; s < L; s += 4) {
      const p = bridgeCurve.getPointAt(s / L);
      const t = bridgeCurve.getTangentAt(s / L);
      const m = new THREE.BoxGeometry(14, 1.2, 4.4).rotateY(Math.atan2(t.x, t.z)).translate(p.x, p.y, p.z);
      g.push(m);
      if (Math.round(s) % 40 === 0) g.push(new THREE.BoxGeometry(3, 24, 3).translate(p.x, p.y - 12.6, p.z));
    }
    const br = new THREE.Mesh(mergeGeometries(g), conc);
    br.castShadow = br.receiveShadow = true;
    scene.add(br);
  }
  const cars = carFleet(new THREE.CatmullRomCurve3(bridgeCurve.points.map((p) => p.clone().setY(p.y + 0.6))), { count: 14, speed: 0.02, lanes: [-3, 3], scale: 1.6, colors: [0xd9d2c0, 0xb03020, 0xe8e8e8, 0x2a4a8a] });
  scene.add(cars);
  // viewpoint promenade on the near bank (line 1 foreground) + people
  const prom = kit.box(300, 20, 26, conc, 0, 0, 300, true);
  scene.add(prom);
  const people = [];
  {
    const r = rng(41);
    const pm = new THREE.MeshStandardMaterial({ color: 0x1a1612, roughness: 0.8 });
    const one = kit.person({ mat: pm, hat: false });
    const geos = [];
    one.traverse((o) => { if (o.isMesh) { o.updateMatrixWorld(true); geos.push(o.geometry.clone().applyMatrix4(o.matrixWorld).toNonIndexed()); } });
    for (const g of geos) for (const k of Object.keys(g.attributes)) if (!['position', 'normal'].includes(k)) g.deleteAttribute(k);
    const pg = mergeGeometries(geos);
    const N = 70;
    const im = new THREE.InstancedMesh(pg, pm, N);
    im.frustumCulled = false;
    for (let i = 0; i < N; i++) people.push({ x: -130 + r() * 190, z: 291 + r() * 16, v: (r() - 0.5) * 2.4, s: 0.9 + r() * 0.2 });
    im.userData.tick = (t) => {
      const m4 = new THREE.Matrix4();
      people.forEach((p, i) => {
        m4.makeRotationY(p.v > 0 ? Math.PI / 2 : -Math.PI / 2).scale(v3(p.s, p.s, p.s)).setPosition(p.x + p.v * t, 10, p.z);
        im.setMatrixAt(i, m4);
      });
      im.instanceMatrix.needsUpdate = true;
    };
    scene.add(im);
    people.im = im;
    // people on the plaza at the statue's feet (tiny)
    const im2 = new THREE.InstancedMesh(pg, pm, 120);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 120; i++) {
      const a = r() * Math.PI * 2;
      const rr = 80 + r() * 22;
      m4.makeRotationY(r() * 6).setPosition(Math.cos(a) * rr, 10, Math.sin(a) * rr);
      im2.setMatrixAt(i, m4);
    }
    scene.add(im2);
  }
  // Sardar Sarovar dam far downstream
  {
    const dam = kit.box(1200, 60, 30, new THREE.MeshStandardMaterial({ color: 0x9c968c, roughness: 0.9 }), -3200, 25, 300, false);
    dam.rotation.y = 0.2;
    scene.add(dam);
  }

  // ---------------------------------------------------------------- birds + clouds
  const BN = 36;
  const birdGeo = new THREE.BufferGeometry();
  birdGeo.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.5, -2.6, 0.6, -0.2, 0, 0, -0.3, 0, 0, 0.5, 2.6, 0.6, -0.2, 0, 0, -0.3], 3));
  birdGeo.computeVertexNormals();
  const birds = new THREE.InstancedMesh(birdGeo, new THREE.MeshBasicMaterial({ color: 0x15100c, side: THREE.DoubleSide }), BN);
  birds.frustumCulled = false;
  scene.add(birds);
  const bd = Array.from({ length: BN }, (_, i) => { const r = rng(300 + i); return { x: -300 + r() * 160 + (i % 6) * 9, y: 160 + r() * 80, z: -40 + r() * 60, ph: r() * 6, s: 0.7 + r() * 0.4 }; });
  const cloudTex = kit.canvasTex(256, 256, (g, w) => {
    const r = rng(15);
    for (let i = 0; i < 30; i++) {
      const x = w * (0.2 + r() * 0.6);
      const y = w * (0.4 + r() * 0.2);
      const rad = w * (0.08 + r() * 0.14);
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.4)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, w);
    }
  });
  const clouds = [];
  {
    const r = rng(88);
    for (let i = 0; i < 14; i++) {
      const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, depthWrite: false, opacity: 0.6, color: new THREE.Color().setHSL(0.06 + r() * 0.04, 0.7, 0.62 + r() * 0.15) }));
      const s = 500 + r() * 900;
      m.scale.set(s, s * 0.35, 1);
      m.position.set((r() - 0.5) * 3000, 350 + r() * 700, -900 - r() * 2200);
      m.userData.x0 = m.position.x;
      scene.add(m);
      clouds.push(m);
    }
  }

  const CUT = (I) => (I.lineEnd(0) + I.line(1)) / 2;
  const tmp = v3();
  const P0 = v3(0, PED + 1, 0);
  const P1 = v3(0, TOP, 0);
  return {
    bloom: { strength: 0.35, radius: 0.5, threshold: 1.05 },
    exposure: 0.8,
    grade: { lift: 0x120a10, gain: 0xffe2c0, contrast: 1.14, sat: 1.12, vig: 0.6 },
    update(lt, I) {
      water.tick(lt);
      cars.userData.tick(lt);
      people.im.userData.tick(lt);
      for (const c of clouds) c.position.x = c.userData.x0 + lt * 6;
      const m4 = new THREE.Matrix4();
      const q = new THREE.Quaternion();
      bd.forEach((b, i) => {
        const flap = 0.25 + 0.75 * Math.abs(Math.sin(lt * 7 + b.ph));
        q.setFromAxisAngle(v3(0, 1, 0), Math.PI / 2 - 0.15);
        m4.compose(v3(b.x + lt * 13, b.y + Math.sin(lt * 1.3 + b.ph) * 2, b.z), q, v3(b.s, b.s * flap, b.s));
        birds.setMatrixAt(i, m4);
      });
      birds.instanceMatrix.needsUpdate = true;
      const cut = CUT(I);
      if (lt < cut) {
        // extreme low angle from the plaza, tilting up from the feet to the head
        const k = ease.inOut(seg(lt, 0.1, cut - 0.2));
        camera.position.set(lerp(46, 36, k), lerp(16, 26, k), lerp(205, 185, k));
        camera.lookAt(lerp(0, -2, k), lerp(PED + 8, TOP - 14, k), 0);
        camera.fov = 44;
      } else {
        // wide across the river with people on the promenade in the foreground
        const k = ease.inOut(seg(lt, cut, I.dur + 0.5));
        camera.position.set(lerp(-75, -40, k), lerp(11.8, 13, k), lerp(335, 330, k));
        camera.lookAt(lerp(-10, 0, k), lerp(96, 100, k), 0);
        camera.fov = 38;
      }
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0012, 1);
    },
    overlay(g, lt, I, { W, H, ui }) {
      const cut = CUT(I);
      if (lt < cut) {
        const pr = (v) => {
          tmp.copy(v).project(camera);
          return [(tmp.x * 0.5 + 0.5) * W, (-tmp.y * 0.5 + 0.5) * H];
        };
        const grow = ease.inOut(seg(lt, 0.4, I.lineEnd(0) - 0.3));
        const [, ya] = pr(P0);
        const [, yb] = pr(v3(0, lerp(P0.y, P1.y, grow), 0));
        const [xh] = pr(v3(0, P0.y + (P1.y - P0.y) * grow, 0));
        const x = clamp(xh + 230, 0, W - 260);
        const y0 = clamp(ya, -10, H + 10);
        const y1 = clamp(yb, -10, H + 10);
        const a = smooth(lt, 0.4, 0.8) * (1 - smooth(lt, cut - 0.35, cut));
        if (a > 0) {
          g.save();
          g.globalAlpha = a;
          g.strokeStyle = 'rgba(120,235,255,0.95)';
          g.shadowColor = 'rgba(80,220,255,0.9)';
          g.shadowBlur = 10;
          g.lineWidth = 2.5;
          g.beginPath();
          g.moveTo(x, y0);
          g.lineTo(x, y1);
          g.moveTo(x - 18, y1);
          g.lineTo(x + 18, y1);
          if (ya < H) {
            g.moveTo(x - 18, y0);
            g.lineTo(x + 18, y0);
          }
          // metre ticks
          for (let m = 20; m < 182 * grow; m += 20) {
            const [, yt] = pr(v3(0, P0.y + m, 0));
            if (yt > -10 && yt < H + 10) {
              g.moveTo(x - 7, yt);
              g.lineTo(x + 7, yt);
            }
          }
          g.stroke();
          g.restore();
          const shown = Math.round(182 * grow);
          if (shown >= 3)
          ui.caption(g, lt, { text: `${shown} m`, at: 0.5, dur: cut - 1.0, x: x + 30, y: clamp(y1, 60, H - 60), align: 'left', size: 44, weight: 600 });
        }
      }
      ui.label(g, lt, { title: 'STATUE OF UNITY', sub: "Kevadia, Gujarat · world's tallest statue", at: I.line(1) - 0.1, dur: I.dur - I.line(1) - 0.7 });
    }
  };
}
