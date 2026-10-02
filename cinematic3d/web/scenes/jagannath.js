// "Jagannath Temple, surrounded by fascinating traditional observations about its flag and shadow."
// Shree Jagannath Temple, Puri at high noon: the white Rekha deula with its mandapas, the Neela Chakra and the
// flag on top. The camera orbits low and climbs the tower to end on the chakra and flag against the sky; dust and
// leaves drift one way while the flag streams the other, and the noon sun leaves the tower without a shadow.
import { projUV, merge, boxG, instanceGroup, mat4, glow, toScreen, fitShadow, skyDome, carvedTex } from './_ancient.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, clamp, lerp, rng, v3 } = kit;

  // ------------------------------------------------------------ high noon
  const S = kit.sky(env, { elevation: 80, azimuth: 200, turbidity: 3, rayleigh: 1.2, mie: 0.004, mieG: 0.8, sun: 3.6, sunColor: 0xfff1dc, shadow: 110, envIntensity: 0.7 });
  S.sky.visible = false;
  skyDome(scene, S.dir, { zenith: 0x1d4f9a, mid: 0x6f9ccc, horizon: 0xd8d6c8, below: 0x8a7a64, halo: 0xfff0d0, haloK: 0.7, haloPow: 18, diskK: 6, sunSize: 0.9993 });
  const light = S.light;
  scene.fog = new THREE.FogExp2(0xc9cfd2, 0.0007);
  scene.add(new THREE.HemisphereLight(0xcfe0ff, 0x8a6a50, 0.35));

  // ------------------------------------------------------------ materials
  const limeTex = kit.stoneTex({ base: '#f1e9db', dark: '#c9bca6', seed: 12 });
  const lime = new THREE.MeshStandardMaterial({ color: 0xd6cdbf, map: limeTex, bumpMap: limeTex, bumpScale: 1.2, roughness: 0.82 });
  const carved = carvedTex({ base: '#efe6d6', dark: '#a89a84', bands: 6, seed: 14 });
  const limeCarved = new THREE.MeshStandardMaterial({ color: 0xd8cfc2, map: carved, bumpMap: carved, bumpScale: 2.5, roughness: 0.82 });
  const sandstone = new THREE.MeshStandardMaterial({ color: 0xc9a77c, map: kit.stoneTex({ base: '#c4a27a', dark: '#7a6248', seed: 13 }), roughness: 0.9 });
  const laterite = new THREE.MeshStandardMaterial({ color: 0xa8705a, map: kit.stoneTex({ base: '#a46c52', dark: '#5a3a2c', seed: 15 }), roughness: 0.92 });
  const metal = new THREE.MeshStandardMaterial({ color: 0x4a5a6c, metalness: 0.75, roughness: 0.42 });

  // ------------------------------------------------------------ ground + walls
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xcdb592, map: kit.noiseTex({ size: 256, scale: 8, lo: 0.8, hi: 1, repeat: [200, 200] }), roughness: 1 }));
  ground.receiveShadow = true;
  scene.add(ground);
  const P0 = 2.4; // platform height
  const plat = new THREE.Mesh(projUV(merge([boxG(110, P0, 64, 18, P0 / 2, 0), boxG(116, 0.6, 70, 18, 0.3, 0)]), 3), sandstone);
  plat.receiveShadow = plat.castShadow = true;
  scene.add(plat);
  // inner (Kurma bheda) and outer (Meghanada pacheri) compound walls
  const walls = [];
  for (const [hw, h, t] of [[95, 6, 2], [150, 9, 3]]) {
    walls.push(boxG(hw * 2, h, t, 10, h / 2, -hw), boxG(hw * 2, h, t, 10, h / 2, hw), boxG(t, h, hw * 2, 10 - hw, h / 2, 0));
    walls.push(boxG(t, h, hw - 8, 10 + hw, h / 2, -(hw + 8) / 2), boxG(t, h, hw - 8, 10 + hw, h / 2, (hw + 8) / 2));
  }
  const wallMesh = new THREE.Mesh(projUV(merge(walls), 3), laterite);
  wallMesh.castShadow = wallMesh.receiveShadow = true;
  scene.add(wallMesh);
  // east gate (Singhadwara) pidha roof
  const gate = kit.pidha({ base: 16, tiers: 6, tierH: 1.5, mat: lime, capMat: lime });
  gate.position.set(160, 9, 0);
  scene.add(gate);
  const gateB = new THREE.Mesh(projUV(boxG(16, 9, 16, 160, 4.5, 0), 3), limeCarved);
  gateB.castShadow = true;
  scene.add(gateB);

  // ------------------------------------------------------------ the main Rekha deula
  const BASE = 10.5, HT = 58;
  const temple = new THREE.Group();
  scene.add(temple);
  const prof = (k) => BASE * (k < 0.28 ? 1 : 1 - 0.46 * Math.pow((k - 0.28) / 0.72, 1.7));
  const deula = kit.shikhara({ height: HT, base: BASE, layers: 46, mat: limeCarved, capMat: lime, profile: prof, rathas: 3 });
  deula.position.y = P0 + 1.2;
  temple.add(deula);
  const pista = new THREE.Mesh(projUV(boxG(BASE * 2 + 6, 1.2, BASE * 2 + 6, 0, P0 + 0.6, 0), 3), sandstone);
  temple.add(pista);
  const TOP = P0 + 1.2 + deula.userData.top;
  // Neela Chakra (eight-spoked wheel) on the kalasha + flag mast
  const chakra = new THREE.Group();
  const cparts = [new THREE.TorusGeometry(1.8, 0.19, 8, 48), new THREE.TorusGeometry(1.45, 0.08, 6, 48), new THREE.CylinderGeometry(0.28, 0.28, 0.3, 16).rotateX(Math.PI / 2)];
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI * 2;
    cparts.push(boxG(1.8, 0.15, 0.15).translate(0.9, 0, 0).rotateZ(a));
    cparts.push(new THREE.SphereGeometry(0.11, 8, 6).translate(Math.cos(a) * 1.8, Math.sin(a) * 1.8, 0));
  }
  chakra.add(new THREE.Mesh(merge(cparts), metal));
  const CY = TOP + 1.9;
  chakra.position.set(0, CY, 0);
  chakra.rotation.y = 0;
  temple.add(chakra);
  const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.13, 10, 8), new THREE.MeshStandardMaterial({ color: 0x4a3626, roughness: 0.7 }));
  mast.position.set(0, CY + 3.5, 0);
  temple.add(mast);
  const FLAG_W = 6.5;
  const flag = kit.flag({ w: FLAG_W, h: 3.2, color: 0xd8261a, seg: 28 });
  flag.material.emissive = new THREE.Color(0x801008);
  flag.material.emissiveIntensity = 0.25;
  flag.position.set(0, CY + 7.5, 0);
  flag.rotation.y = Math.PI; // streams toward -x (into the wind)
  temple.add(flag);
  const flag2 = kit.flag({ w: 4.5, h: 1.6, color: 0xf2a516, seg: 20 });
  flag2.position.set(0, CY + 5.2, 0);
  flag2.rotation.y = Math.PI - 0.15;
  temple.add(flag2);
  kit.shadowAll(temple);

  // mandapas in front (east): jagamohana, nata mandapa, bhoga mandapa
  const mands = [[26, 22, 9, 7, 2.0], [46, 18, 7, 6, 1.7], [62, 15, 6, 5, 1.5]];
  for (const [x, b, bh, tiers, th] of mands) {
    const bada = new THREE.Mesh(projUV(boxG(b, bh, b, x, P0 + bh / 2, 0), 3.5), limeCarved);
    bada.castShadow = bada.receiveShadow = true;
    scene.add(bada);
    const roof = kit.pidha({ base: b * 1.06, tiers, tierH: th, mat: lime, capMat: lime });
    roof.position.set(x, P0 + bh, 0);
    scene.add(roof);
  }
  // small shrines around the courtyard
  const shrine = kit.shikhara({ height: 9, base: 2.4, layers: 14, mat: lime, capMat: lime });
  const shrineMs = [];
  const rs = rng(31);
  for (let i = 0; i < 26; i++) {
    const a = rs() * Math.PI * 2;
    const rr = 50 + rs() * 35;
    const x = 10 + Math.cos(a) * rr * 1.1;
    const z = Math.sin(a) * rr;
    if (Math.abs(z) < 36 && x > -45 && x < 75) continue;
    shrineMs.push(mat4(x, 0, z, 0.7 + rs() * 0.7));
  }
  scene.add(instanceGroup(shrine, shrineMs));
  const trees = [];
  for (let i = 0; i < 70; i++) {
    const a = rs() * Math.PI * 2;
    const rr = 160 + rs() * 260;
    trees.push([Math.cos(a) * rr, 0, Math.sin(a) * rr]);
  }
  for (let i = 0; i < 18; i++) trees.push([-60 + rs() * 140, 0, (rs() < 0.5 ? -1 : 1) * (40 + rs() * 45)]);
  scene.add(kit.forest(trees, { scale: [2.5, 4.2], leaf: 0x3f6a2a }));
  // town roofs beyond the outer wall
  const town = new THREE.InstancedMesh(projUV(boxG(1, 1, 1, 0, 0.5, 0), 0.3), new THREE.MeshStandardMaterial({ color: 0xe8dccb, roughness: 0.9 }), 500);
  const rtn = rng(4);
  const m4 = new THREE.Matrix4();
  let n = 0;
  while (n < 500) {
    const x = (rtn() - 0.5) * 900;
    const z = (rtn() - 0.5) * 900;
    if (Math.abs(x - 10) < 170 && Math.abs(z) < 170) continue;
    m4.makeScale(8 + rtn() * 10, 4 + rtn() * 9, 8 + rtn() * 10);
    m4.setPosition(x, 0, z);
    town.setMatrixAt(n++, m4);
  }
  town.castShadow = town.receiveShadow = true;
  scene.add(town);
  // pilgrims
  const pp = kit.person({ mat: new THREE.MeshStandardMaterial({ color: 0x9a3a22, roughness: 0.9 }), hat: false });
  const fm = [];
  const rp = rng(8);
  for (let i = 0; i < 60; i++) fm.push(mat4(80 + rp() * 70, 0, (rp() - 0.5) * 60, 1, rp() * 6.28));
  for (let i = 0; i < 30; i++) fm.push(mat4(-20 + rp() * 90, P0, (rp() < 0.5 ? -1 : 1) * (14 + rp() * 14), 1, rp() * 6.28));
  scene.add(instanceGroup(pp, fm));

  // ------------------------------------------------------------ wind: dust + leaves drifting toward +z
  const WIND = 7; // m/s toward +x
  const dustLow = kit.particles({ count: 2500, box: [160, 14, 160], center: [20, 6, 0], size: 0.35, color: '#fff0d8', opacity: 0.5, seed: 2 });
  scene.add(dustLow);
  const dustHigh = kit.particles({ count: 1800, box: [60, 26, 40], center: [0, CY, 0], size: 0.22, color: '#fff3e0', opacity: 0.7, seed: 5 });
  scene.add(dustHigh);
  const leafTex = kit.canvasTex(64, 64, (g) => {
    g.fillStyle = '#ffffff';
    g.beginPath();
    g.ellipse(32, 32, 26, 12, 0.6, 0, Math.PI * 2);
    g.fill();
  });
  const leaves = kit.particles({ count: 260, box: [60, 26, 40], center: [0, CY - 2, 0], size: 0.55, color: '#ffffff', opacity: 0.95, additive: false, seed: 6, sprite: leafTex });
  leaves.material.color = new THREE.Color(0xd88a2a);
  scene.add(leaves);
  const sunFlare = glow('#fff6e0', 900, 0.35, 0.2);
  sunFlare.position.copy(S.dir).multiplyScalar(5000);
  scene.add(sunFlare);

  const windAnim = (pts, box, speed) => (t) => pts.userData.animate(t, (i, tt, x, y, z, o) => {
    o[0] = kit.wrap(x + tt * speed * (0.7 + (i % 7) * 0.08), box[0]);
    o[1] = y + Math.sin(tt * 2.1 + i * 0.7) * 0.5;
    o[2] = z + Math.sin(tt * 1.3 + i) * 0.6;
  });
  const animLow = windAnim(dustLow, [160, 14, 160], WIND);
  const animHigh = windAnim(dustHigh, [60, 26, 40], WIND * 1.2);
  const animLeaf = windAnim(leaves, [60, 26, 40], WIND * 1.1);

  const R = {
    bloom: { strength: 0.45, radius: 0.5, threshold: 0.95 },
    exposure: 0.78,
    grade: { lift: 0x0a0c12, gain: 0xfff2e0, contrast: 1.14, sat: 1.12, vig: 0.5 },
    update(lt, I) {
      const T = I.dur;
      flag.userData.tick(lt, 1, 1);
      flag2.userData.tick(lt + 0.4, 0.9, 1);
      animLow(lt);
      animHigh(lt);
      animLeaf(lt);
      // low-angle orbit that climbs the tower and ends on the chakra + flag
      const k = ease.inOut(seg(lt, -0.4, T));
      const a = lerp(0.35, 1.62, k);
      const r = lerp(78, 17, ease.inOut(seg(lt, 0.5, T)));
      const h = lerp(5, CY - 3, ease.inOut(seg(lt, 1.0, T)));
      camera.position.set(Math.cos(a) * r + 6, h, Math.sin(a) * r);
      const ty = lerp(16, CY + 4.4, ease.inOut(seg(lt, 0.3, T)));
      camera.lookAt(lerp(0, -1.5, k), ty, 0);
      camera.fov = lerp(40, 33, k);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.0018, 1.2);
      fitShadow(light, S.dir, v3(15, 0, 0), 80, 400);
      light.shadow.normalBias = 0.2;
    },
    overlay(g, lt, I, { ui, W, H }) {
      ui.label(g, lt, { title: 'JAGANNATH TEMPLE', sub: 'Puri, Odisha · 12th century', at: 0.5, dur: 3.6 });
      const cap = (text, at, dur, y) => ui.caption(g, lt, { text, at, dur, x: 110, y, align: 'left', size: 21, color: '#fff6e6', glow: 'rgba(255,190,90,0.85)', spacing: 5 });
      cap('AT NOON THE TOWER IS SAID TO CAST NO VISIBLE SHADOW', 1.4, 2.6, 72);
      cap('THE FLAG IS SAID TO FLY AGAINST THE WIND', 4.7, I.dur - 5.0, H - 80);
      // wind vs flag arrows near the flag
      const a = smooth(lt, 4.5, 5.0) * (1 - smooth(lt, I.dur - 0.3, I.dur));
      if (a > 0) {
        const F = v3(0, CY + 7.5, 0);
        const p0 = toScreen(camera, F.clone().add(v3(1.2, -4.6, 1)), W, H);
        const p1 = toScreen(camera, F.clone().add(v3(7, -4.6, 1)), W, H);
        const q0 = toScreen(camera, F.clone().add(v3(-0.3, 2.5, 0)), W, H);
        const q1 = toScreen(camera, F.clone().add(v3(-6.2, 2.5, 0)), W, H);
        const arrow = (s, e, col, label) => {
          g.strokeStyle = col;
          g.fillStyle = col;
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(s.x, s.y);
          g.lineTo(e.x, e.y);
          g.stroke();
          const ang = Math.atan2(e.y - s.y, e.x - s.x);
          g.beginPath();
          g.moveTo(e.x, e.y);
          g.lineTo(e.x - 16 * Math.cos(ang - 0.45), e.y - 16 * Math.sin(ang - 0.45));
          g.lineTo(e.x - 16 * Math.cos(ang + 0.45), e.y - 16 * Math.sin(ang + 0.45));
          g.closePath();
          g.fill();
          g.font = '600 18px Jakarta';
          g.letterSpacing = '4px';
          g.textAlign = 'center';
          g.fillText(label, (s.x + e.x) / 2, (s.y + e.y) / 2 - 16);
          g.letterSpacing = '0px';
        };
        g.save();
        g.globalAlpha = a;
        g.shadowColor = 'rgba(0,0,0,0.6)';
        g.shadowBlur = 8;
        arrow(p0, p1, '#dff4ff', 'WIND');
        arrow(q0, q1, '#ffcf7a', 'FLAG');
        g.restore();
      }
    }
  };
  return R;
}
