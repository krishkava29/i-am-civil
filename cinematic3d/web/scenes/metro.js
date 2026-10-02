// "Kolkata's underwater Metro passes beneath the Hooghly River."
// Above: the river at golden hour, country boats, the Howrah Bridge silhouette upstream.
// The camera dives through the surface into a cutaway: murky green water, the riverbed, a sectioned
// soil face with the lit tunnel cut open lengthwise and a metro train speeding through.
import { beams, train as makeTrain, mergeByMaterial, skyDome } from './_modern.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, lerp, clamp, rng, fbm } = kit;

  const FOG_AIR = new THREE.Color(0xb59a7c);
  const FOG_SEA = new THREE.Color(0x24504a);
  scene.fog = new THREE.FogExp2(FOG_AIR.getHex(), 0.00022);
  const uwKey = new THREE.DirectionalLight(0xfff6e8, 2.6);
  uwKey.position.set(20, 60, 50);
  scene.add(uwKey);
  const S = kit.sky(env, { elevation: 9, azimuth: 222, turbidity: 6, rayleigh: 2.6, mie: 0.006, mieG: 0.85, sun: 2.2, sunColor: 0xffc890, shadow: 0, envIntensity: 0.8 });
  S.sky.visible = false;
  const dome = skyDome({ zenith: 0x40618a, horizon: 0xd4a47a, glow: 0xffb070, sunDir: S.dir, glowPow: 6, glowAmt: 0.9, stars: 0, ground: 0x6a5a48 });
  for (const k of ['uZen', 'uHor', 'uGlow', 'uGround']) dome.material.uniforms[k].value.multiplyScalar(1.3);
  scene.add(dome);
  const hemi = new THREE.HemisphereLight(0xc8d8e8, 0x3a3020, 0.6);
  scene.add(hemi);
  const water = kit.ocean(env, { color: 0x24342a, sunColor: 0xffc890, dir: S.dir, distortion: 1.6, size: 12000, res: 512 });
  water.mesh.material.uniforms.size.value = 6;
  // underside of the surface (seen from below)
  const under = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x6fb59a).multiplyScalar(1.1), fog: true }));
  under.position.y = -0.05;
  scene.add(under);

  // ---------------------------------------------------------------- banks, city, boats, Howrah Bridge
  const above = new THREE.Group();
  scene.add(above);
  const bankM = new THREE.MeshStandardMaterial({ color: 0x5a5444, roughness: 1 });
  for (const s of [-1, 1]) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(3000, 8, 6000), bankM);
    b.position.set(s * (360 + 1500), 1, -2000);
    above.add(b);
  }
  const cityM = new THREE.MeshStandardMaterial({ color: 0x8a7a66, roughness: 0.9 });
  above.add(kit.city({ count: 500, area: [1200, 4000], center: [-1000, -2200], minH: 8, maxH: 45, footprint: [10, 26], mat: cityM, seed: 3 }));
  above.add(kit.city({ count: 500, area: [1200, 4000], center: [1000, -2200], minH: 8, maxH: 55, footprint: [10, 26], mat: cityM, seed: 4 }));
  // Howrah Bridge (cantilever truss) silhouette upstream
  {
    const steel = new THREE.MeshStandardMaterial({ color: 0x4a4e52, metalness: 0.5, roughness: 0.6 });
    const ZB = -1500;
    const pairs = [];
    const DY = 9;
    const top = (x) => {
      const a = Math.abs(x);
      if (a > 228) return lerp(82, 30, clamp((a - 228) / 100));
      if (a > 86) return lerp(52, 82, (a - 86) / 142);
      return 52 - (1 - (a / 86) ** 2) * 6;
    };
    for (const zz of [-11, 11]) {
      let prev = null;
      for (let x = -330; x <= 330; x += 15) {
        const t = v3(x, top(x), ZB + zz);
        const b = v3(x, DY, ZB + zz);
        pairs.push([t, b]);
        if (prev) {
          pairs.push([prev.t, t], [prev.b, b], [Math.round(x / 15) % 2 ? prev.t : prev.b, Math.round(x / 15) % 2 ? b : t]);
        }
        prev = { t, b };
      }
      for (const tx of [-228, 228]) pairs.push([v3(tx, -4, ZB + zz), v3(tx, 92, ZB + zz)]);
    }
    for (let x = -330; x <= 330; x += 30) pairs.push([v3(x, top(x), ZB - 11), v3(x, top(x), ZB + 11)]);
    above.add(beams(pairs, steel, { w: 1.4 }));
    const deck = new THREE.Mesh(new THREE.BoxGeometry(700, 2, 22), steel);
    deck.position.set(0, DY, ZB);
    above.add(deck);
  }
  // country boats + a ferry
  const boats = [];
  {
    const r = rng(12);
    const hullM = new THREE.MeshStandardMaterial({ color: 0x3b2a1c, roughness: 0.8 });
    const canopyM = new THREE.MeshStandardMaterial({ color: 0x8a6a3a, roughness: 0.9 });
    const hull = new THREE.CylinderGeometry(1.4, 0.6, 12, 8, 1).rotateZ(Math.PI / 2).scale(1, 0.5, 1);
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(hull, hullM));
      const c = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 4, 10, 1, true, 0, Math.PI), canopyM);
      c.rotation.z = Math.PI / 2;
      c.position.y = 0.6;
      g.add(c);
      const big = i === 0;
      if (big) g.scale.setScalar(2.6);
      g.position.set(big ? 60 : (r() - 0.5) * 520, 0.2, big ? -220 : -60 - r() * 900);
      if (i === 1) g.position.set(22, 0.2, 18);
      if (i === 2) g.position.set(-75, 0.2, -50);
      g.rotation.y = (r() - 0.5) * 0.8;
      g.userData = { x0: g.position.x, v: (r() - 0.5) * 3, ph: r() * 6 };
      above.add(g);
      boats.push(g);
    }
  }

  // ---------------------------------------------------------------- underwater cutaway
  const below = new THREE.Group();
  scene.add(below);
  const BED = -15;
  const TY = -32; // tunnel axis
  const R = 3.3;
  // riverbed top (behind the section) with sand ripples
  {
    const g = new THREE.PlaneGeometry(900, 260, 180, 52).rotateX(-Math.PI / 2).translate(0, BED, -130);
    const p = g.attributes.position;
    const col = [];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      const h = Math.sin(x * 0.35 + fbm(x * 0.02, z * 0.02, 2) * 4) * 0.25 + fbm(x * 0.01, z * 0.01, 4) * 2.5;
      p.setY(i, BED + (z > -1 ? 0 : h));
      c.set(0x6a6248).lerp(new THREE.Color(0x3d4a32), clamp(fbm(x * 0.05, z * 0.05, 3) + 0.5));
      col.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    below.add(new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 })));
    // stones on the bed
    const st = new THREE.InstancedMesh(new THREE.DodecahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0x4d5040, roughness: 1 }), 220);
    const r = rng(5);
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < 220; i++) {
      const s = 0.3 + r() * 1.2;
      m4.makeScale(s, s * 0.6, s).setPosition((r() - 0.5) * 300, BED + 0.1, -2 - r() * 120);
      st.setMatrixAt(i, m4);
    }
    below.add(st);
  }
  // section face: strata coloured by depth, with the tunnel slot
  const strata = (y, x) => {
    const n = fbm(x * 0.03, y * 0.2, 3) * 0.8;
    const yy = y + n * 1.2;
    const bands = [[-15, 0x4a4434], [-17.5, 0x6f6146], [-21, 0x8a7652], [-25, 0x5e5a4e], [-27.5, 0x7d6a4a], [-36, 0x6b5f4f], [-41, 0x8f7c5a], [-48, 0x5a5448], [-80, 0x4a463c]];
    let c = bands[0][1];
    for (const [d, col] of bands) if (yy < d) c = col;
    return c;
  };
  const face = (y0, y1) => {
    const g = new THREE.PlaneGeometry(900, y1 - y0, 300, Math.ceil((y1 - y0) * 1.5)).translate(0, (y0 + y1) / 2, 0);
    const p = g.attributes.position;
    const col = [];
    const c = new THREE.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      c.set(strata(y, x)).multiplyScalar(1.15 + fbm(x * 0.4, y * 0.4, 2) * 0.3);
      col.push(c.r, c.g, c.b);
      p.setZ(i, fbm(x * 0.2, y * 0.3, 2) * 0.15);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.computeVertexNormals();
    return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 }));
  };
  below.add(face(TY + R + 0.4, BED + 0.02), face(-80, TY - R - 0.4));
  // concrete lining bands on the face + the cut-open tube behind
  const concM = new THREE.MeshStandardMaterial({ color: 0xb0aca2, roughness: 0.8 });
  below.add(kit.box(900, 0.4, 0.6, concM, 0, TY + R + 0.2, -0.1, false), kit.box(900, 0.4, 0.6, concM, 0, TY - R - 0.2, -0.1, false));
  const segTex = kit.canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#a9a59b';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#5e5b55';
    g.lineWidth = 4;
    g.strokeRect(0, 0, w, h);
    g.beginPath();
    g.moveTo(0, h / 2);
    g.lineTo(w, h / 2);
    g.stroke();
  }, { repeat: [900 / 1.5, 3] });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 900, 40, 1, true, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: segTex, side: THREE.DoubleSide, roughness: 0.7 }));
  tube.position.set(0, TY, 0);
  below.add(tube);
  // track bed + rails, lights along the tunnel
  below.add(kit.box(900, 0.5, 4.2, new THREE.MeshStandardMaterial({ color: 0x4a4a48, roughness: 0.9 }), 0, TY - R + 0.55, -0.6, false));
  const railM = new THREE.MeshStandardMaterial({ color: 0x9aa0a6, metalness: 0.9, roughness: 0.3 });
  for (const z of [-1.4, 0.2]) below.add(kit.box(900, 0.18, 0.12, railM, 0, TY - R + 0.9, z, false));
  const lightM = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff4dc).multiplyScalar(5) });
  {
    const gs = [];
    for (let x = -440; x < 440; x += 6) {
      gs.push(new THREE.BoxGeometry(2.2, 0.18, 0.18).translate(x, TY + 1.6, -2.75));
    }
    below.add(new THREE.Mesh(kit.mergeGeometries(gs), lightM));
    const ls = new THREE.Mesh(new THREE.BoxGeometry(900, 0.08, 0.08), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x5ad1ff).multiplyScalar(2.5) }));
    ls.position.set(0, TY - R + 1.4, -2.95);
    below.add(ls);
  }
  // the metro train
  const tr = makeTrain({ cars: 6, carLen: 20, w: 2.9, h: 3.7, body: 0xc9ced4, stripe: 0x7a2a8a, windows: 0xfff2d6, windowGlow: 1.6 });
  below.add(tr);
  const trLight = new THREE.PointLight(0xfff0d8, 60, 0, 2);
  below.add(trLight);
  // light shafts from the surface + silt
  const shafts = [];
  {
    const r = rng(7);
    for (let i = 0; i < 9; i++) {
      const s = kit.lightShaft({ radius: 5 + r() * 6, length: 34, color: 0xbfffe0, opacity: 0.05 + r() * 0.04 });
      s.position.set((r() - 0.5) * 140, 0, 4 + r() * 40);
      s.rotation.z = (r() - 0.5) * 0.3;
      below.add(s);
      shafts.push(s);
    }
  }
  const silt = kit.particles({ count: 2500, box: [140, 40, 60], center: [0, -20, 25], size: 0.12, color: '#cfe8d0', opacity: 0.5, seed: 4, additive: true });
  below.add(silt);
  const bubbles = kit.particles({ count: 600, box: [8, 6, 8], center: [0, 0, 0], size: 0.25, color: '#e8fff4', opacity: 0.8, seed: 6 });
  scene.add(bubbles);

  const trainX = (lt) => -70 + 24 * lt;
  const ret = {
    bloom: { strength: 0.4, radius: 0.4, threshold: 0.95 },
    exposure: 0.8,
    grade: { lift: 0x061214, gain: 0xfff0dc, contrast: 1.12, sat: 1.12, vig: 0.6 },
    update(lt, I) {
      water.tick(lt);
      // camera: glide over the river, pitch down and plunge through the surface, then track the train
      const dive = ease.inOut(seg(lt, 1.15, 2.15));
      const glide = seg(lt, 0, 1.5);
      const fx = trainX(lt);
      const camAbove = v3(lerp(-30, -18, glide), lerp(10, 4, ease.in(glide)), lerp(80, 50, glide));
      const camBelow = v3(fx + 34 - 9 * clamp(lt - 2.1, 0, 3), TY + 11, 31);
      const p = camAbove.clone().lerp(camBelow, dive);
      if (dive > 0 && dive < 1) p.y = lerp(camAbove.y, camBelow.y, ease.in(dive));
      camera.position.copy(p);
      const lookAbove = v3(0, lerp(10, -10, ease.in(seg(lt, 0, 1.6))), lerp(-1500, -300, ease.in(seg(lt, 0, 1.6))));
      const lookBelow = v3(fx - 6, TY + 3, -4);
      camera.lookAt(lookAbove.lerp(lookBelow, ease.inOut(seg(lt, 1.0, 2.3))));
      camera.fov = lerp(36, 50, dive);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.002 + 0.006 * Math.sin(Math.PI * clamp((lt - 1.5) / 0.6)), 2);

      const uw = camera.position.y < 0;
      scene.fog.color.copy(uw ? FOG_SEA : FOG_AIR);
      scene.fog.density = uw ? 0.011 : 0.00022;
      uwKey.visible = uw;
      dome.visible = !uw;
      water.mesh.visible = !uw;
      under.visible = uw;
      scene.background = uw ? FOG_SEA : null;
      above.visible = !uw;
      below.visible = uw;
      hemi.color.set(uw ? 0xb8e8e0 : 0xc8d8e8);
      hemi.intensity = uw ? 0.8 : 0.6;
      ret.exposure = uw ? 0.9 : 0.8;
      S.light.intensity = uw ? 0.8 : 2.2;
      scene.environmentIntensity = uw ? 0.45 : 0.8;

      for (const b of boats) {
        b.position.x = b.userData.x0 + lt * b.userData.v;
        b.position.y = 0.2 + Math.sin(lt * 1.3 + b.userData.ph) * 0.12;
        b.rotation.z = Math.sin(lt * 1.1 + b.userData.ph) * 0.03;
      }
      tr.position.set(fx, TY - R + 0.95, -0.6);
      trLight.position.set(fx - 10, TY + 1.5, 1.2);
      shafts.forEach((s, i) => { s.material.uniforms.uOpacity.value = (0.05 + 0.03 * Math.sin(lt * 1.5 + i)) * (uw ? 1 : 0); });
      silt.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.3 + i) * 0.6 - t * 0.8;
        o[1] = y + Math.sin(t * 0.5 + i * 1.7) * 0.4;
        o[2] = z;
      });
      // bubble burst as the camera breaks the surface
      const bt = lt - 1.55;
      bubbles.visible = bt > 0 && bt < 1.4;
      if (bubbles.visible) {
        const c0 = camera.position;
        bubbles.position.set(0, 0, 0);
        bubbles.userData.animate(lt, (i, t, x, y, z, o) => {
          const k = (i % 13) / 13;
          o[0] = c0.x + x * (0.6 + bt) + Math.sin(bt * 6 + i) * 0.2;
          o[1] = Math.min(-0.2, c0.y - 2 + y + bt * (4 + k * 6));
          o[2] = c0.z - 5 + z * (0.6 + bt);
        });
        bubbles.material.opacity = 0.8 * (1 - seg(bt, 0.6, 1.4));
      }
    },
    overlay(g, lt, I, { W, H, ui }) {
      // waterline flash as the lens breaks the surface
      const k = 1 - Math.abs(lt - 1.72) / 0.18;
      if (k > 0) {
        g.save();
        g.globalAlpha = clamp(k) * 0.35;
        g.fillStyle = '#d8fff0';
        g.fillRect(0, 0, W, H);
        g.restore();
      }
      ui.label(g, lt, { title: 'KOLKATA UNDERWATER METRO', sub: 'Beneath the Hooghly River', at: 2.2, dur: I.dur - 2.9, size: 46 });
    }
  };
  return ret;
}
