// "The Chenab Railway Bridge rises dramatically above the Chenab River."
// World's highest railway arch bridge: a two-ribbed steel truss arch springing from the walls of a deep
// rocky gorge, deck on steel trestle piers ~359 m above the river, a train crossing.
// Camera sweeps up from the river under the arch to reveal the deck and the train.
import { sweep, beams, train as makeTrain, frameAt, skyDome } from './_modern.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, lerp, clamp, rng, fbm, ridge } = kit;

  scene.fog = new THREE.FogExp2(0x8ea6bf, 0.00016);
  const S = kit.sky(env, { elevation: 20, azimuth: 115, turbidity: 2.4, rayleigh: 2.4, mie: 0.003, sun: 4.8, sunColor: 0xfff0dc, shadow: 750, envIntensity: 1.2 });
  S.sky.visible = false;
  const dome = skyDome({ zenith: 0x5482b8, horizon: 0xc2d3e2, glow: 0xfff0d0, sunDir: S.dir, glowPow: 8, glowAmt: 0.6, stars: 0, ground: 0x90a0ae });
  for (const k of ['uZen', 'uHor', 'uGlow', 'uGround']) dome.material.uniforms[k].value.multiplyScalar(1.5);
  scene.add(dome);
  S.light.shadow.camera.far = 2500;
  S.light.position.copy(S.dir).multiplyScalar(1200);
  S.light.shadow.normalBias = 1.5;
  scene.add(new THREE.HemisphereLight(0xbcd2ea, 0x4a4436, 0.9));

  // ---------------------------------------------------------------- gorge terrain
  const DECK = 359;
  const xc = (z) => 30 * Math.sin(z / 260) + 12 * Math.sin(z / 90);
  const prof = (d) => {
    if (d < 32) return -6 + d * 0.1;
    if (d < 390) return -3 + 335 * Math.pow((d - 32) / 358, 0.95);
    if (d < 680) return 332 + (d - 390) * 0.08;
    return 355 + Math.pow((d - 680) / 600, 1.4) * 700;
  };
  const height = (x, z) => {
    const d = Math.abs(x - xc(z));
    let h = prof(d);
    const wall = clamp((d - 32) / 60) * clamp(1 - (d - 400) / 200);
    h += wall * (ridge(x * 0.006, z * 0.006, 4) - 0.5) * 70 + wall * fbm(x * 0.03, z * 0.03, 3) * 14;
    h += clamp((d - 600) / 300) * (ridge(x * 0.0018 + 3, z * 0.0018, 5) - 0.45) * 520;
    h += fbm(x * 0.01, z * 0.01, 3) * 8;
    return h;
  };
  const ground = kit.terrain({
    size: 3600, seg: 240, height,
    colors: {
      fn: (c, y, slope, x, z, j, C) => {
        c.set(0x5d6a3a).lerp(C.rock, clamp(slope * 2.2 + j));
        c.lerp(new THREE.Color(0x6b6052), clamp((slope - 0.45) * 3));
        if (y < 6) c.set(0x7a7366);
        c.lerp(C.snow, clamp((y - 900) / 160 + j * 0.6) * clamp(1.2 - slope));
      },
      rock: '#6f675c', snow: '#f4f6fa'
    }
  });
  ground.castShadow = false;
  scene.add(ground);
  // river
  const river = new THREE.Mesh(new THREE.PlaneGeometry(6000, 6000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1f5a58, metalness: 0.6, roughness: 0.18 }));
  river.position.y = -1.5;
  scene.add(river);
  // pines on the gentler slopes
  {
    const r = rng(17);
    const pts = [];
    for (let i = 0; i < 9000 && pts.length < 1600; i++) {
      const x = (r() - 0.5) * 2400;
      const z = (r() - 0.5) * 2000 - 200;
      const y = height(x, z);
      const e = 3;
      const sl = Math.abs(height(x + e, z) - height(x - e, z)) / (2 * e) + Math.abs(height(x, z + e) - height(x, z - e)) / (2 * e);
      if (sl < 1.1 && y > 15 && y < 820 && Math.abs(z) > 25 && Math.hypot(x + 40, z + 120) > 160) pts.push([x, y - 1, z]);
    }
    const pine = kit.mergeGeometries([new THREE.ConeGeometry(1, 3.2, 7).translate(0, 2.6, 0), new THREE.ConeGeometry(0.75, 2.2, 7).translate(0, 3.9, 0), new THREE.CylinderGeometry(0.12, 0.16, 1.2, 5).translate(0, 0.6, 0)]);
    const f = new THREE.InstancedMesh(pine, new THREE.MeshStandardMaterial({ color: 0x2c4424, roughness: 0.9, flatShading: true }), pts.length);
    const m4 = new THREE.Matrix4();
    pts.forEach((p, i) => {
      const sc = 3.5 + r() * 4;
      m4.makeScale(sc, sc * (0.9 + r() * 0.4), sc).setPosition(p[0], p[1], p[2]);
      f.setMatrixAt(i, m4);
    });
    f.castShadow = true;
    f.receiveShadow = true;
    scene.add(f);
  }

  // ---------------------------------------------------------------- the arch (two ribs, trussed)
  const steel = new THREE.MeshStandardMaterial({ color: 0x8e9398, metalness: 0.55, roughness: 0.42 });
  const HALF = 233.5; // 467 m span
  const yU = (x) => 351 - (351 - 222) * Math.pow(x / HALF, 2);
  const yL = (x) => 337 - (337 - 196) * Math.pow(x / (HALF + 4), 2);
  const zr = (x) => 9 + 15 * Math.pow(x / HALF, 2);
  const N = 26;
  const xs = Array.from({ length: N + 1 }, (_, i) => -HALF + (2 * HALF * i) / N);
  const chord = (fy, side) => new THREE.CatmullRomCurve3(xs.map((x) => v3(x, fy(x), side * zr(x))));
  const box = (w) => [[-w, -w], [w, -w], [w, w], [-w, w]];
  for (const side of [-1, 1]) {
    scene.add(new THREE.Mesh(sweep(chord(yU, side), box(1.6), 160), steel));
    scene.add(new THREE.Mesh(sweep(chord(yL, side), box(1.9), 160), steel));
  }
  const web = [];
  const lat = [];
  for (let i = 0; i <= N; i++) {
    const x = xs[i];
    for (const side of [-1, 1]) {
      const u = v3(x, yU(x), side * zr(x));
      const l = v3(x, yL(x), side * zr(x));
      web.push([u, l]);
      if (i < N) {
        const x2 = xs[i + 1];
        web.push([i % 2 ? u : l, i % 2 ? v3(x2, yL(x2), side * zr(x2)) : v3(x2, yU(x2), side * zr(x2))]);
      }
    }
    lat.push([v3(x, yU(x), -zr(x)), v3(x, yU(x), zr(x))]);
    lat.push([v3(x, yL(x), -zr(x)), v3(x, yL(x), zr(x))]);
    if (i < N) {
      const x2 = xs[i + 1];
      lat.push([v3(x, yU(x), -zr(x)), v3(x2, yU(x2), zr(x2))]);
      lat.push([v3(x, yU(x), zr(x)), v3(x2, yU(x2), -zr(x2))]);
    }
  }
  scene.add(beams(web, steel, { w: 1.1 }));
  scene.add(beams(lat, steel, { w: 0.8 }));
  // springing foundations (concrete) on the gorge walls
  const conc = new THREE.MeshStandardMaterial({ color: 0xb4ada2, roughness: 0.85 });
  for (const sx of [-1, 1]) {
    const x = sx * (HALF + 6);
    const f = new THREE.Mesh(new THREE.BoxGeometry(34, 40, 80), conc);
    f.position.set(x, yL(HALF) - 14, 0);
    f.castShadow = f.receiveShadow = true;
    scene.add(f);
  }

  // ---------------------------------------------------------------- deck + piers
  const X0 = -680;
  const X1 = 640;
  const deckCurve = new THREE.LineCurve3(v3(X0, DECK, 0), v3(X1, DECK, 0));
  scene.add(new THREE.Mesh(sweep(deckCurve, [[-7.5, 0], [7.5, 0], [7.5, -1.0], [5, -5.5], [-5, -5.5], [-7.5, -1.0]], 2), steel));
  const railM = new THREE.MeshStandardMaterial({ color: 0x4a4a4a, metalness: 0.8, roughness: 0.4 });
  for (const z of [-0.8, 0.8]) scene.add(new THREE.Mesh(sweep(deckCurve, [[z - 0.08, 0.2], [z + 0.08, 0.2], [z + 0.08, 0.35], [z - 0.08, 0.35]], 1), railM));
  scene.add(new THREE.Mesh(sweep(deckCurve, [[-3, 0], [3, 0], [3, 0.2], [-3, 0.2]], 1), new THREE.MeshStandardMaterial({ color: 0x6b6258, roughness: 1 })));
  for (const z of [-7.4, 7.0]) scene.add(new THREE.Mesh(sweep(deckCurve, [[z, 0], [z + 0.4, 0], [z + 0.4, 1.3], [z, 1.3]], 1), steel));
  // piers: on the arch every panel, trestles beyond
  const cols = [];
  const braces = [];
  for (let i = 1; i < N; i++) {
    const x = xs[i];
    if (DECK - 5.5 - yU(x) < 3) continue;
    for (const side of [-1, 1]) cols.push([v3(x, yU(x), side * Math.min(zr(x), 4.5)), v3(x, DECK - 5.5, side * 4.5)]);
    braces.push([v3(x, (yU(x) + DECK) / 2, -4.5), v3(x, (yU(x) + DECK) / 2, 4.5)]);
  }
  for (let x = X0 + 40; x < X1 - 20; x += 46) {
    if (Math.abs(x) < HALF + 8) continue;
    const g = Math.min(height(x, -6), height(x, 6));
    const top = DECK - 5.5;
    if (top - g < 4) continue;
    for (const side of [-1, 1]) cols.push([v3(x, g - 4, side * 6), v3(x, top, side * 4.5)]);
    for (let y = g + 12; y < top - 6; y += 24) {
      braces.push([v3(x, y, -5.5), v3(x, Math.min(top, y + 20), 5.2)]);
      braces.push([v3(x, y, 5.5), v3(x, Math.min(top, y + 20), -5.2)]);
    }
  }
  scene.add(beams(cols, steel, { w: 3.2 }));
  scene.add(beams(braces, steel, { w: 0.9 }));

  // ---------------------------------------------------------------- train
  const tr = makeTrain({ cars: 9, carLen: 22, w: 3.2, h: 4.0, body: 0xf2f2ee, stripe: 0x2d5fb0, windows: 0x223040, windowGlow: 0.6 });
  tr.traverse((o) => { if (o.isMesh) o.castShadow = true; });
  scene.add(tr);

  // ---------------------------------------------------------------- clouds drifting in the gorge
  const cloudTex = kit.canvasTex(256, 256, (g, w) => {
    const r = rng(5);
    for (let i = 0; i < 26; i++) {
      const x = w * (0.25 + r() * 0.5);
      const y = w * (0.35 + r() * 0.3);
      const rad = w * (0.1 + r() * 0.16);
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, w);
    }
  });
  const clouds = [];
  const cr = rng(9);
  for (let i = 0; i < 16; i++) {
    const m = new THREE.Sprite(new THREE.SpriteMaterial({ map: cloudTex, transparent: true, opacity: 0.35 + cr() * 0.25, depthWrite: false, fog: true }));
    const s = 220 + cr() * 380;
    m.scale.set(s, s * 0.45, 1);
    m.position.set((cr() - 0.5) * 2600, 420 + cr() * 600, 700 + cr() * 1600);
    if (i < 5) m.position.set((cr() - 0.5) * 700, 150 + cr() * 120, 350 + cr() * 500);
    m.userData.v = 4 + cr() * 6;
    m.userData.x0 = m.position.x;
    scene.add(m);
    clouds.push(m);
  }

  const P = { r0: v3(), r1: v3() };
  const rigC = kit.rig([[-60, 14, -70], [-30, 110, -150], [10, 290, -240], [40, 384, -265]], [[0, 330, 10], [-20, 330, 0], [-80, 350, 0], [-130, 352, 0]], { tension: 0.4 });
  return {
    bloom: { strength: 0.12, radius: 0.4, threshold: 1.4 },
    exposure: 0.52,
    grade: { lift: 0x0a141e, gain: 0xfff6ea, contrast: 1.12, sat: 1.12, vig: 0.5 },
    update(lt, I) {
      for (const c of clouds) c.position.x = c.userData.x0 + lt * c.userData.v;
      // train crossing (front moving +x)
      tr.position.set(-200 + lt * 30, DECK + 0.35, 0);
      // camera: rises from the river under the arch to deck level beside the train
      const kk = ease.inOut(seg(lt, 0.15, I.dur - 0.1));
      rigC(camera, kk);
      camera.fov = lerp(58, 40, kk);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.002, 1.5);
      // dimension line endpoints (river -> deck) for the overlay
      P.r0.set(xc(-35), 0, -35);
      P.r1.set(xc(-35), DECK, -35);
    },
    overlay(g, lt, I, { W, H, ui }) {
      const pr = (v) => {
        const p = v.clone().project(camera);
        return [(p.x * 0.5 + 0.5) * W, (-p.y * 0.5 + 0.5) * H, p.z];
      };
      const a = smooth(lt, 1.4, 2.0) * (1 - smooth(lt, I.dur - 0.35, I.dur));
      if (a > 0) {
        const [x0, y0] = pr(P.r0);
        const [x1, y1] = pr(P.r1);
        const grow = ease.out(seg(lt, 1.4, 2.6));
        const yt = lerp(y0, y1, grow);
        const xt = lerp(x0, x1, grow);
        g.save();
        g.globalAlpha = a;
        g.strokeStyle = 'rgba(120,235,255,0.95)';
        g.shadowColor = 'rgba(80,220,255,0.9)';
        g.shadowBlur = 10;
        g.lineWidth = 2.5;
        g.beginPath();
        g.moveTo(x0, y0);
        g.lineTo(xt, yt);
        for (const [x, y] of [[x0, y0], [xt, yt]]) {
          g.moveTo(x - 16, y);
          g.lineTo(x + 16, y);
        }
        g.stroke();
        g.restore();
        const cy = clamp(yt + 34, 70, H - 270);
        ui.caption(g, lt, { text: '359 m ABOVE THE RIVER', at: 2.0, dur: I.dur - 2.5, x: clamp(xt + 30, 80, W - 560), y: cy, align: 'left', size: 30 });
      }
      ui.label(g, lt, { title: 'CHENAB RAIL BRIDGE', sub: "World's highest railway arch bridge", at: 0.5, dur: I.dur - 1.3 });
    }
  };
}
