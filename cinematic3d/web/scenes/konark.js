// "Then came monuments where architecture and engineering became one. The Konark Sun Temple, with its iconic
// wheels and astronomical symbolism." — the colossal stone chariot of the Sun at sunrise: epic crane/orbit,
// then a hero close-up of one carved wheel working as a sundial while the sun sweeps its spoke shadows.
import { projUV, merge, boxG, instanceGroup, mat4, glow, godRays, toScreen, fitShadow, skyDome, dust, carvedTex } from './_ancient.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, clamp, lerp, rng, v3 } = kit;

  // ------------------------------------------------------------ sunrise
  const EL0 = 13, AZ0 = 76;
  const S = kit.sky(env, { elevation: EL0, azimuth: AZ0, turbidity: 8, rayleigh: 2.2, mie: 0.006, mieG: 0.85, sun: 4.2, sunColor: 0xffc890, shadow: 70, envIntensity: 0.55 });
  S.sky.visible = false;
  const dome = skyDome(scene, S.dir, { zenith: 0x2b4670, mid: 0xb58468, horizon: 0xf6b278, below: 0x4a3a2c, halo: 0xff9a40, haloK: 1.0, haloPow: 7, diskK: 7 });
  const light = S.light;
  scene.fog = new THREE.FogExp2(0xc9946a, 0.0019);
  const hemi = new THREE.HemisphereLight(0xffd7b0, 0x3a2a1c, 0.45);
  scene.add(hemi);

  // ------------------------------------------------------------ materials (weathered khondalite)
  const carved = carvedTex({ base: '#8a7560', dark: '#3e3226', bands: 6, seed: 3 });
  const carvedB = carvedTex({ base: '#806c58', dark: '#3a2e22', bands: 3, seed: 4 });
  const stoneMap = kit.stoneTex({ base: '#86725e', dark: '#4a3d30', seed: 8 });
  const stone = new THREE.MeshStandardMaterial({ color: 0xc8b49c, map: stoneMap, bumpMap: stoneMap, bumpScale: 1.5, roughness: 0.92 });
  const band = new THREE.MeshStandardMaterial({ color: 0xc8b49c, map: carved, bumpMap: carved, bumpScale: 3, roughness: 0.92 });
  const band2 = new THREE.MeshStandardMaterial({ color: 0xbfa890, map: carvedB, bumpMap: carvedB, bumpScale: 3, roughness: 0.92 });
  const grain = kit.noiseTex({ size: 256, scale: 18, lo: 0.65, hi: 1.0 });
  const wheelMat = new THREE.MeshStandardMaterial({ color: 0x9a8670, map: grain, bumpMap: grain, bumpScale: 2, roughness: 0.9 });

  // ------------------------------------------------------------ ground
  const ground = kit.terrain({
    size: 1600, seg: 120, height: (x, z) => {
      const d = Math.max(0, Math.hypot(x * 0.8, z) - 70);
      return Math.min(d * 0.01, 1) * kit.fbm(x * 0.006, z * 0.006, 3) * 6 - 0.05;
    },
    colors: { fn: (c, y, sl, x, z, j) => {
      const d = Math.hypot(x * 0.8, z);
      const sand = new THREE.Color(0xa88a68);
      const grass = new THREE.Color(0x5d6a34);
      c.copy(sand).lerp(grass, smooth(d, 48, 75) * (0.7 + j)).multiplyScalar(0.85 + j * 0.25);
    } }
  });
  ground.material.map = kit.noiseTex({ size: 256, scale: 8, lo: 0.8, hi: 1, repeat: [80, 80] });
  scene.add(ground);
  const trees = [];
  const rt = rng(5);
  for (let i = 0; i < 140; i++) {
    const a = rt() * Math.PI * 2;
    const rr = 90 + rt() * 220;
    trees.push([Math.cos(a) * rr * 1.2, 0, Math.sin(a) * rr]);
  }
  scene.add(kit.forest(trees, { scale: [2.5, 4.5], leaf: 0x3e5a26 }));

  // ------------------------------------------------------------ the chariot: plinth with mouldings
  const PX0 = -46, PX1 = 26, PZ = 17, PH = 4.6;
  const PL = PX1 - PX0, PCX = (PX0 + PX1) / 2;
  const plinthStone = [];
  const plinthBand = [];
  // [height, outset] courses from the ground up
  const courses = [[0.5, 0.5], [0.25, 0.25], [1.3, 0], [0.25, 0.3], [0.9, 0.05], [0.3, 0.45], [0.6, 0.1], [0.5, 0.55]];
  let y = 0;
  courses.forEach(([h, o], i) => {
    const g = boxG(PL + o * 2, h, PZ * 2 + o * 2, PCX, y + h / 2, 0);
    (i === 2 || i === 4 || i === 6 ? plinthBand : plinthStone).push(g);
    y += h;
  });
  const plinthA = new THREE.Mesh(projUV(merge(plinthStone), 3), stone);
  const plinthB = new THREE.Mesh(projUV(merge(plinthBand), 4.2), band);
  for (const m of [plinthA, plinthB]) {
    m.castShadow = m.receiveShadow = true;
    scene.add(m);
  }
  // front stairway (east)
  const stairs = [];
  for (let i = 0; i < 12; i++) stairs.push(boxG(1.0, (i + 1) * (PH / 12), 9, PX1 + 7 - i * 0.6, ((i + 1) * (PH / 12)) / 2, 0));
  stairs.push(boxG(8, PH + 0.6, 1.2, PX1 + 3, (PH + 0.6) / 2, 5.1), boxG(8, PH + 0.6, 1.2, PX1 + 3, (PH + 0.6) / 2, -5.1));
  const stairMesh = new THREE.Mesh(projUV(merge(stairs), 3), stone);
  stairMesh.castShadow = stairMesh.receiveShadow = true;
  scene.add(stairMesh);

  // ------------------------------------------------------------ jagamohana (pidha deula)
  const JX = 6, JW = 30;
  const jag = new THREE.Group();
  scene.add(jag);
  const jStone = [];
  const jBand = [];
  const BADA = 10;
  jBand.push(boxG(JW, BADA, JW, JX, PH + BADA / 2, 0));
  // ratha projections (pagas) on each face
  for (const off of [-10, 0, 10]) {
    const w = off === 0 ? 7 : 4;
    jBand.push(boxG(w, BADA, JW + 1.6, JX + off, PH + BADA / 2, 0));
    jBand.push(boxG(JW + 1.6, BADA, w, JX, PH + BADA / 2, off));
  }
  jStone.push(boxG(JW + 3, 0.8, JW + 3, JX, PH + BADA + 0.4, 0));
  let yy = PH + BADA + 0.8;
  const tiers = [[6, 31, 1.3], [5, 23.5, 1.2], [4, 17, 1.1]];
  tiers.forEach(([n, w0, th], ti) => {
    for (let i = 0; i < n; i++) {
      const w = w0 * (1 - i * 0.055);
      jStone.push(boxG(w, th * 0.6, w, JX, yy + th * 0.3, 0));
      jStone.push(boxG(w * 0.9, th * 0.4, w * 0.9, JX, yy + th * 0.8, 0));
      yy += th;
    }
    if (ti < 2) {
      // recessed terrace (where the sculpted musicians stand)
      const w = w0 * (1 - n * 0.055) * 0.82;
      jBand.push(boxG(w, 2.3, w, JX, yy + 1.15, 0));
      yy += 2.3;
    }
  });
  const jagS = new THREE.Mesh(projUV(merge(jStone), 3), stone);
  const jagB = new THREE.Mesh(projUV(merge(jBand), 4.5), band2);
  jag.add(jagS, jagB);
  // ghanta (bell), amalaka, kalasha
  const bell = new THREE.Mesh(new THREE.LatheGeometry([[0, 0], [7.2, 0], [7.0, 0.8], [6.2, 2.2], [4.6, 3.6], [3.4, 4.4], [2.6, 4.8], [0, 4.9]].map(([a, b]) => new THREE.Vector2(a, b)), 40), stone);
  bell.position.set(JX, yy, 0);
  bell.scale.set(0.85, 0.8, 0.85);
  jag.add(bell);
  const am = kit.amalaka(3.4, 2.0, stone, 32);
  am.position.set(JX, yy + 4.7, 0);
  jag.add(am);
  const kal = kit.kalasha(3.4, stone);
  kal.position.set(JX, yy + 5.4, 0);
  jag.add(kal);
  const JTOP = yy + 10;
  kit.shadowAll(jag);

  // ruined deula (sanctum) behind, and the smaller platform pieces
  const ruin = [];
  const rr2 = rng(9);
  const DX = -28;
  ruin.push(boxG(24, 6, 24, DX, PH + 3, 0));
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2;
    const h = 2 + rr2() * 7 * (0.5 + 0.5 * Math.cos(a * 2));
    ruin.push(boxG(4 + rr2() * 3, h, 4 + rr2() * 3, DX + Math.cos(a) * 9, PH + 6 + h / 2, Math.sin(a) * 9));
  }
  const ruinMesh = new THREE.Mesh(projUV(merge(ruin), 4.5), band2);
  ruinMesh.castShadow = ruinMesh.receiveShadow = true;
  scene.add(ruinMesh);

  // ------------------------------------------------------------ the wheel (8 thick + 8 thin spokes)
  const R = 1.8;
  function wheelGroup() {
    const g = new THREE.Group();
    const parts = [];
    const rim = new THREE.LatheGeometry([[1.46, -0.24], [1.56, -0.3], [1.74, -0.3], [1.86, -0.24], [1.86, 0.22], [1.76, 0.3], [1.66, 0.34], [1.56, 0.3], [1.46, 0.24], [1.46, -0.24]].map(([a, b]) => new THREE.Vector2(a, b)), 72);
    rim.rotateX(Math.PI / 2);
    parts.push(rim);
    for (let k = 0; k < 64; k++) {
      const a = (k / 64) * Math.PI * 2;
      parts.push(new THREE.SphereGeometry(0.045, 6, 4).translate(Math.cos(a) * 1.66, Math.sin(a) * 1.66, 0.35));
    }
    // hub with carved rings + projecting axle pin (the gnomon)
    const hub = new THREE.LatheGeometry([[0, -0.35], [0.5, -0.35], [0.52, -0.1], [0.46, 0.05], [0.5, 0.2], [0.4, 0.36], [0.26, 0.42], [0.2, 0.45], [0, 0.45]].map(([a, b]) => new THREE.Vector2(a, b)), 32);
    hub.rotateX(Math.PI / 2);
    parts.push(hub);
    parts.push(new THREE.CylinderGeometry(0.1, 0.13, 0.75, 12).rotateX(Math.PI / 2).translate(0, 0, 0.75));
    parts.push(new THREE.SphereGeometry(0.16, 12, 8).translate(0, 0, 1.12));
    for (let k = 0; k < 16; k++) {
      const a = (k / 16) * Math.PI * 2;
      const thick = k % 2 === 0;
      const L = 1.5 - 0.48;
      const sp = boxG(L, thick ? 0.22 : 0.085, thick ? 0.3 : 0.18).translate(0.48 + L / 2, 0, 0).rotateZ(a);
      parts.push(sp);
      if (thick) {
        // round carved medallion on each major spoke
        parts.push(new THREE.CylinderGeometry(0.27, 0.27, 0.34, 20).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0));
        parts.push(new THREE.TorusGeometry(0.27, 0.04, 6, 20).translate(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.17));
        parts.push(new THREE.SphereGeometry(0.11, 10, 6).translate(Math.cos(a) * 0.98, Math.sin(a) * 0.98, 0.17));
      }
    }
    g.add(new THREE.Mesh(merge(parts), wheelMat));
    return g;
  }
  const wheel = wheelGroup();
  const AXY = R + 0.15; // axle height
  const wheelMs = [];
  const WX = [];
  for (let i = 0; i < 12; i++) WX.push(PX0 + 3.2 + i * ((PL - 6.4) / 11));
  for (const x of WX) {
    wheelMs.push(mat4(x, AXY, PZ + 0.62, 1, 0)); // south side, faces +z
    wheelMs.push(mat4(x, AXY, -PZ - 0.62, 1, Math.PI)); // north side
  }
  scene.add(instanceGroup(wheel, wheelMs));
  // the hero wheel: south side, 4th from the east
  const HX = WX[8];
  const HC = v3(HX, AXY, PZ + 0.62);

  // ------------------------------------------------------------ seven horses pulling the chariot
  function horseGeo() {
    const p = [];
    const cap = (r, l, x, y, z, rz = 0, ry = 0) => {
      const g = new THREE.CapsuleGeometry(r, l, 4, 10);
      g.rotateZ(rz);
      g.rotateY(ry);
      g.translate(x, y, z);
      p.push(g);
    };
    cap(0.55, 1.5, 0, 1.75, 0, Math.PI / 2 - 0.25); // body (rearing, chest up)
    cap(0.32, 0.9, 1.05, 2.65, 0, -0.55); // neck
    const head = boxG(0.75, 0.32, 0.34).rotateZ(-0.9).translate(1.45, 3.05, 0);
    p.push(head);
    p.push(boxG(0.12, 0.25, 0.08).translate(1.25, 3.4, 0.1), boxG(0.12, 0.25, 0.08).translate(1.25, 3.4, -0.1)); // ears
    p.push(boxG(0.7, 0.08, 0.16).rotateZ(-0.5).translate(0.95, 2.95, 0)); // mane
    // front legs raised
    cap(0.12, 0.7, 1.0, 1.75, 0.22, 1.2);
    cap(0.11, 0.6, 1.35, 1.55, 0.22, -0.3);
    cap(0.12, 0.7, 0.95, 1.6, -0.22, 0.9);
    cap(0.11, 0.6, 1.2, 1.25, -0.22, -0.6);
    // hind legs planted
    cap(0.15, 0.8, -0.75, 0.95, 0.24, -0.25);
    cap(0.11, 0.6, -0.95, 0.35, 0.24, 0.1);
    cap(0.15, 0.8, -0.7, 0.95, -0.24, -0.1);
    cap(0.11, 0.6, -0.78, 0.35, -0.24, 0.15);
    cap(0.09, 0.9, -1.25, 1.2, 0, 0.5); // tail
    // harness band + small pedestal
    p.push(new THREE.TorusGeometry(0.58, 0.06, 6, 16).rotateY(Math.PI / 2).rotateZ(-0.25).translate(0.45, 2.0, 0));
    p.push(boxG(3.2, 0.4, 1.4).translate(0, 0.2 - 0.2, 0));
    return merge(p);
  }
  const horseMs = [];
  [-6.4, -9.2, -12, -14.8].forEach((z, i) => horseMs.push(mat4(PX1 + 9.5 + (i % 2) * 1.2, 0.2, z, 1.25, 0)));
  [6.4, 9.2, 12].forEach((z, i) => horseMs.push(mat4(PX1 + 9.5 + (i % 2) * 1.2, 0.2, z, 1.25, 0)));
  const horses = new THREE.InstancedMesh(horseGeo(), new THREE.MeshStandardMaterial({ color: 0x766450, map: grain, bumpMap: grain, bumpScale: 2, roughness: 0.9 }), 7);
  horseMs.forEach((m, i) => horses.setMatrixAt(i, m));
  horses.castShadow = horses.receiveShadow = true;
  scene.add(horses);

  // ------------------------------------------------------------ atmosphere
  const rays = godRays(scene, S.dir.clone().multiplyScalar(260).add(v3(0, 10, 0)), v3(-10, 0, 0), { count: 7, spread: 90, radius: 26, color: 0xffc080, opacity: 0.045, seed: 3 });
  const motes = dust(scene, { count: 1600, box: [90, 30, 90], center: [0, 10, 0], size: 0.25, color: '#ffd7a0', opacity: 0.55, seed: 21 });
  const sunGlow = glow('#ffb46a', 900, 0.25, 0.25);
  scene.add(sunGlow);
  const birds = kit.particles({ count: 24, box: [60, 12, 30], center: [0, 0, 0], size: 0.9, color: '#20140c', opacity: 0.9, additive: false, seed: 4 });
  scene.add(birds);

  const T1 = 5.05;
  const sunDirAt = (lt) => {
    if (lt < T1) return kit.sunDir(EL0, AZ0);
    const k = ease.inOut(seg(lt, T1 + 0.2, 10.6));
    return kit.sunDir(lerp(12, 42, k), lerp(82, 18, k));
  };
  const camA = kit.rig(
    [[47, 1.4, -27], [60, 5, -16], [78, 14, 18], [66, 24, 64], [28, 26, 96]],
    [[34, 3.2, -9], [28, 7, -4], [16, 13, 0], [4, 16, 2], [-6, 16, 0]]
  );

  let hudDir = v3();
  return {
    bloom: { strength: 0.6, radius: 0.55, threshold: 0.86 },
    exposure: 0.95,
    grade: { lift: 0x120804, gain: 0xffe0b8, contrast: 1.16, sat: 1.1, vig: 0.6 },
    update(lt, I) {
      const T = I.dur;
      const d = sunDirAt(lt);
      dome.material.uniforms.uDir.value.copy(d);
      sunGlow.position.copy(d).multiplyScalar(5000);
      motes.userData.drift(lt);
      birds.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + 40 - t * 6;
        o[1] = 45 + y + Math.sin(t * 6 + i) * 0.3;
        o[2] = z - 30;
      });
      camera.near = 0.3;
      if (lt < T1) {
        // epic wide: low by the horses, craning up and orbiting to the full chariot
        const u = ease.inOut(seg(lt, -0.3, T1 + 0.3));
        camA(camera, u);
        camera.fov = lerp(30, 36, u);
        fitShadow(light, d, v3(-4, 0, 0), 62, 300);
        light.shadow.normalBias = 0.25;
        rays.visible = true;
        rays.userData.tick(lt, 1);
        motes.position.set(30, 6, 0);
        light.intensity = 4.2;
        kit.shake(camera, lt, 0.0015);
      } else {
        // hero wheel close-up: slow push-in, sun sweeping the spoke shadows
        const k = ease.out(seg(lt, T1, T));
        const a = lerp(0.42, 0.18, k);
        const r = lerp(8.2, 5.4, k);
        camera.position.set(HC.x + Math.sin(a) * r, AXY + lerp(0.9, 0.45, k), HC.z + Math.cos(a) * r);
        camera.lookAt(HC.x + 0.15, AXY + 0.05, HC.z);
        camera.fov = 34;
        fitShadow(light, d, v3(HC.x, AXY, PZ), 5.5, 80);
        light.shadow.normalBias = 0.02;
        light.shadow.bias = -0.0003;
        rays.visible = false;
        motes.position.set(HC.x, AXY, HC.z + 3);
        light.intensity = lerp(4.2, 5, seg(lt, T1, T));
        kit.shake(camera, lt, 0.0012);
      }
      camera.updateProjectionMatrix();
      // shadow pointer: in-plane direction opposite to the sun (wheel faces +z)
      hudDir.set(-d.x, -d.y, 0).normalize();
    },
    overlay(g, lt, I, { ui, W, H }) {
      ui.label(g, lt, { title: 'KONARK SUN TEMPLE', sub: 'Odisha · 13th century', at: 0.9, dur: 3.6 });
      ui.caption(g, lt, { text: 'THE CHARIOT OF SURYA · 24 CARVED WHEELS · 7 HORSES', at: 2.2, dur: 2.5, x: 110, y: 70, align: 'left', size: 20, color: '#fff1d6', glow: 'rgba(255,170,60,0.8)', spacing: 5 });
      if (lt > T1 + 0.3) {
        const a = smooth(lt, T1 + 0.4, T1 + 1.2) * (1 - smooth(lt, I.dur - 0.25, I.dur));
        const P = (x, y, z = 0.36) => toScreen(camera, v3(HC.x + x, HC.y + y, HC.z + z), W, H);
        g.save();
        g.globalAlpha = a;
        g.strokeStyle = '#ffd27a';
        g.shadowColor = 'rgba(255,170,60,0.9)';
        g.shadowBlur = 8;
        // tick ring: 8 long (major spokes) + 8 short (minor spokes) + fine beads
        for (let k = 0; k < 64; k++) {
          const ang = (k / 64) * Math.PI * 2;
          const major = k % 8 === 0;
          const minor = k % 4 === 0;
          const r0 = 2.0, r1 = major ? 2.32 : minor ? 2.18 : 2.07;
          const p0 = P(Math.cos(ang) * r0, Math.sin(ang) * r0);
          const p1 = P(Math.cos(ang) * r1, Math.sin(ang) * r1);
          g.lineWidth = major ? 2.5 : 1.2;
          g.globalAlpha = a * (major ? 1 : minor ? 0.8 : 0.45) * smooth(lt, T1 + 0.5 + k * 0.012, T1 + 0.8 + k * 0.012);
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.stroke();
        }
        g.globalAlpha = a;
        // shadow pointer from the hub
        const c = P(0, 0, 1.1);
        const e = P(hudDir.x * 2.3, hudDir.y * 2.3);
        g.lineWidth = 2;
        g.setLineDash([10, 8]);
        g.beginPath();
        g.moveTo(c.x, c.y);
        g.lineTo(e.x, e.y);
        g.stroke();
        g.setLineDash([]);
        g.fillStyle = '#ffe6b0';
        g.beginPath();
        g.arc(e.x, e.y, 6, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
      ui.caption(g, lt, { text: 'THE WHEELS ARE SUNDIALS', at: T1 + 1.0, dur: I.dur - T1 - 1.5, x: 110, y: 80, align: 'left', size: 44, font: 'Cinzel', weight: 700, color: '#ffe9bf', glow: 'rgba(255,170,60,0.9)', spacing: 8 });
      ui.caption(g, lt, { text: 'SPOKE SHADOWS MARK THE HOURS OF THE DAY', at: T1 + 1.5, dur: I.dur - T1 - 2.0, x: 112, y: 128, align: 'left', size: 19, color: '#fff1d6', glow: 'rgba(255,170,60,0.6)', spacing: 5 });
    }
  };
}
