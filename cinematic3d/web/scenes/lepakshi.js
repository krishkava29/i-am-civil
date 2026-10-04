// Closing question: the hanging pillar of the Veerabhadra temple, Lepakshi (16th century, Vijayanagara).
// A torch-lit granite mandapa; the camera glides to the one pillar whose base does not fully touch the
// floor, drops to floor level as a cloth slides through the gap, and ends on the question. No answer.
export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { seg, smooth, ease, lerp, clamp, rng, v3, mergeGeometries, particles } = kit;

  scene.background = new THREE.Color(0x0a0705);
  scene.fog = new THREE.FogExp2(0x2a1d12, 0.022);
  kit.studioEnv(env, 0.25);

  const granite = new THREE.MeshStandardMaterial({ color: 0x9a8a78, roughness: 0.92, map: kit.stoneTex({ base: '#9b8c7a', dark: '#5e5246', blocks: false, repeat: [1, 3] }) });
  const floorMat = new THREE.MeshStandardMaterial({ color: 0x8c7d6c, roughness: 0.85, map: kit.stoneTex({ base: '#8d7e6c', dark: '#3e352c', repeat: [8, 8] }) });

  // one Vijayanagara-style pillar: plinth, square blocks with octagonal/sixteen-sided transitions, banded
  // carvings, and a bracket capital (pushpa-potika) carrying the beams
  function pillarGeometry() {
    const g = [];
    const H = 4.6;
    g.push(new THREE.BoxGeometry(0.95, 0.35, 0.95).translate(0, 0.175, 0));
    let y = 0.35;
    const block = (h, w) => {
      g.push(new THREE.BoxGeometry(w, h, w).translate(0, y + h / 2, 0));
      y += h;
    };
    const oct = (h, r, sides = 8) => {
      g.push(new THREE.CylinderGeometry(r, r, h, sides).rotateY(Math.PI / sides).translate(0, y + h / 2, 0));
      y += h;
    };
    const band = () => {
      g.push(new THREE.BoxGeometry(0.74, 0.07, 0.74).translate(0, y + 0.035, 0));
      y += 0.07;
    };
    block(0.75, 0.66); band(); oct(0.45, 0.33); oct(0.3, 0.31, 16); band();
    block(0.7, 0.62); band(); oct(0.45, 0.32); oct(0.28, 0.3, 16); band();
    block(0.55, 0.6);
    // capital: inverted lotus + cross brackets
    g.push(new THREE.CylinderGeometry(0.42, 0.3, 0.22, 16).translate(0, y + 0.11, 0));
    y += 0.22;
    for (const rot of [0, Math.PI / 2]) {
      g.push(new THREE.BoxGeometry(1.5, 0.22, 0.42).rotateY(rot).translate(0, y + 0.11, 0));
      for (const s of [-1, 1]) {
        const drop = new THREE.CylinderGeometry(0.08, 0.13, 0.22, 8);
        drop.translate(s * 0.62, y - 0.06, 0).rotateY(rot);
        g.push(drop);
      }
    }
    y += 0.22;
    const geo = mergeGeometries(g.map((x) => x.toNonIndexed()));
    geo.computeVertexNormals();
    geo.userData.height = y;
    void H;
    return geo;
  }
  const pg = pillarGeometry();
  const PH = pg.userData.height;

  // hall: 6 x 5 grid of pillars; the hanging pillar stands in the front row, left of centre
  const SP = 3.4;
  const pos = [];
  for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) pos.push([(i - 2.5) * SP, -j * SP]);
  const HANG = [-0.5 * SP, -SP];
  const others = pos.filter(([x, z]) => Math.hypot(x - HANG[0], z - HANG[1]) > 0.1);
  const im = new THREE.InstancedMesh(pg, granite, others.length);
  const m4 = new THREE.Matrix4();
  others.forEach(([x, z], k) => {
    m4.makeTranslation(x, 0, z);
    im.setMatrixAt(k, m4);
  });
  im.castShadow = im.receiveShadow = true;
  scene.add(im);
  const GAP = 0.06; // exaggerated slightly so it reads on screen
  const hanging = new THREE.Mesh(pg, granite);
  hanging.position.set(HANG[0], GAP, HANG[1]);
  hanging.castShadow = hanging.receiveShadow = true;
  scene.add(hanging);

  // floor slabs, beams and ceiling
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);
  const beams = [];
  for (let i = 0; i < 6; i++) beams.push(new THREE.BoxGeometry(0.5, 0.45, 5 * SP).translate((i - 2.5) * SP, PH + 0.22, -2 * SP));
  for (let j = 0; j < 5; j++) beams.push(new THREE.BoxGeometry(6 * SP, 0.45, 0.5).translate(0, PH + 0.22, -j * SP));
  const beamMesh = new THREE.Mesh(mergeGeometries(beams), granite);
  beamMesh.castShadow = beamMesh.receiveShadow = true;
  scene.add(beamMesh);
  const ceil = new THREE.Mesh(new THREE.BoxGeometry(6 * SP + 2, 0.4, 5 * SP + 2), granite);
  ceil.position.set(0, PH + 0.65, -2 * SP);
  ceil.receiveShadow = true;
  scene.add(ceil);
  // carved lotus medallions in the ceiling bays
  const lotus = new THREE.CylinderGeometry(0.8, 0.95, 0.12, 24);
  const lm = new THREE.InstancedMesh(lotus, granite, 20);
  let n = 0;
  for (let i = 0; i < 5; i++) for (let j = 0; j < 4; j++) {
    m4.makeTranslation((i - 2) * SP, PH + 0.4, -(j + 0.5) * SP);
    lm.setMatrixAt(n++, m4);
  }
  scene.add(lm);
  // back wall with openings
  const wall = new THREE.Group();
  for (let i = -4; i <= 4; i++) {
    if (Math.abs(i) % 2 === 1) continue;
    const w = kit.box(SP * 0.9, PH + 0.9, 0.8, granite, i * SP * 0.6, (PH + 0.9) / 2, -5.2 * SP);
    wall.add(w);
  }
  scene.add(wall);

  // light: low afternoon sun through the openings, oil lamps, warm bounce
  const sun = new THREE.DirectionalLight(0xffc27a, 4.2);
  sun.position.set(-14, 9, -30);
  sun.target.position.set(0, 0, -2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 80 });
  sun.shadow.bias = -0.0006;
  scene.add(sun, sun.target);
  scene.add(new THREE.HemisphereLight(0x8a7058, 0x2a1d12, 1.1));
  const fill = new THREE.DirectionalLight(0xffd8a8, 1.2);
  fill.position.set(6, 5, 10);
  scene.add(fill);
  const lamps = [[-3.2, 0.6, 1.2], [2.4, 0.6, -0.4], [-0.4, 0.6, -5.8]].map(([x, y, z]) => {
    const l = new THREE.PointLight(0xff9a40, 14, 0, 2);
    l.position.set(x, y, z);
    scene.add(l);
    const flame = new THREE.Mesh(new THREE.SphereGeometry(0.05, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(8) }));
    flame.position.set(x, y, z);
    scene.add(flame);
    const stand = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, y - 0.05, 12), kit.goldMaterial({ roughness: 0.5, color: 0xb07a3a }));
    stand.position.set(x, (y - 0.05) / 2, z);
    scene.add(stand);
    return l;
  });
  for (let k = 0; k < 4; k++) {
    const shaft = kit.lightShaft({ radius: 2.2, length: 26, color: 0xffcc88, opacity: 0.07 });
    shaft.position.set(-10 + k * 4.5, 12, -20);
    shaft.rotation.set(-0.95, 0, 0.35);
    scene.add(shaft);
  }
  const dust = particles({ count: 1800, box: [24, 6, 20], center: [0, 2.8, -4], size: 0.035, color: '#ffd9a0', opacity: 0.7, seed: 31 });
  scene.add(dust);

  // the cloth that slides under the hanging pillar
  const clothGeo = new THREE.PlaneGeometry(2.2, 0.6, 30, 6);
  const clothBase = clothGeo.attributes.position.array.slice();
  const cloth = new THREE.Mesh(clothGeo, new THREE.MeshStandardMaterial({ color: 0xff6a1a, roughness: 0.75, side: THREE.DoubleSide, emissive: 0x3a1004 }));
  cloth.rotation.x = -Math.PI / 2;
  scene.add(cloth);
  // glowing line marking the gap
  const gapGlow = new THREE.Mesh(new THREE.BoxGeometry(0.97, 0.004, 0.97), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffc060).multiplyScalar(2), transparent: true, opacity: 0, depthWrite: false }));
  gapGlow.position.set(HANG[0], GAP * 0.5, HANG[1]);
  scene.add(gapGlow);

  const P = v3();
  let st = {};
  return {
    bloom: { strength: 0.55, radius: 0.5, threshold: 0.85 },
    exposure: 1.4,
    grade: { lift: 0x120a04, gain: 0xffe4c0, contrast: 1.12, sat: 1.05, vig: 0.75 },
    update(lt, I) {
      const L0 = I.line(0);
      const L1 = I.line(1);
      lamps.forEach((l, k) => (l.intensity = 12 + Math.sin(lt * 9 + k * 2) * 1.5 + Math.sin(lt * 23 + k) * 1));
      dust.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.2 + i) * 0.3;
        o[1] = kit.wrap(y + t * 0.08 * (1 + (i % 3)), 6);
        o[2] = z + Math.cos(t * 0.17 + i) * 0.3;
      });
      // camera: glide through the hall to the pillar (line 0), drop to floor level for the cloth (line 1),
      // then rise and pull back for the question
      const glide = ease.inOut(seg(lt, 0, L1 + 0.6));
      const low = ease.inOut(seg(lt, L1 - 0.2, L1 + 2.2)) * (1 - ease.inOut(seg(lt, I.lineEnd(1) - 1.0, I.lineEnd(1) + 1.6)));
      const back = ease.inOut(seg(lt, I.lineEnd(1) - 1.0, I.dur));
      const target = v3(HANG[0], lerp(lerp(2.2, 1.4, glide), 0.3, low), HANG[1]);
      const ang = lerp(0.55, 0.15, glide) + back * 0.25;
      const dist = lerp(lerp(11, 4.2, glide), 2.6, low) + back * 2.5;
      const h = lerp(lerp(2.4, 1.6, glide), 0.32, low) + back * 0.8;
      camera.position.set(HANG[0] + Math.sin(ang) * dist, h, HANG[1] + Math.cos(ang) * dist);
      camera.lookAt(target.x, lerp(target.y, 1.7, back), target.z);
      camera.fov = lerp(40, 34, low);
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.001);
      // cloth slides through the gap while the narrator asks the question
      const slide = ease.inOut(seg(lt, L1 + 1.0, L1 + 4.6));
      cloth.position.set(HANG[0] + lerp(-2.0, 2.0, slide), GAP * 0.4, HANG[1] + 0.05);
      const p = clothGeo.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const x = clothBase[i * 3];
        const y = clothBase[i * 3 + 1];
        // the ends lift outside the pillar's footprint, as if pulled through by two people
        const out = Math.max(0, Math.abs(cloth.position.x + x - HANG[0]) - 0.52);
        p.setZ(i, Math.min(out * 0.55, 0.28) + Math.sin(x * 4 - lt * 6) * 0.004 * (1 + out * 6) + Math.sin(y * 9 + lt * 3) * 0.002);
      }
      p.needsUpdate = true;
      gapGlow.material.opacity = smooth(lt, L1 + 0.6, L1 + 1.4) * (0.35 + 0.15 * Math.sin(lt * 4)) * (1 - back);
      st = { back, low };
    },
    overlay(g, lt, I, { ui, W, H }) {
      const L0 = I.line(0);
      const L1 = I.line(1);
      ui.label(g, lt, { title: 'LEPAKSHI · HANGING PILLAR', sub: 'Veerabhadra Temple, Andhra Pradesh · 16th century', at: 0.3, dur: L1 - 0.6, H });
      ui.title(g, lt, { text: 'IS IT MAGIC OR ENGINEERING?', at: L0, dur: L1 - L0 - 0.2, y: 110, size: 64, spacingFrom: 34, spacingTo: 8, out: 0.4 });
      // gap callout during the cloth pass
      if (st.low > 0.6) {
        hanging.localToWorld(P.set(0.5, -GAP * 0.4, 0.5));
        P.project(camera);
        const x = (P.x + 1) / 2 * W;
        const y = (1 - P.y) / 2 * H;
        ui.caption(g, lt, { text: 'A GAP UNDER THE PILLAR', at: L1 + 1.2, dur: 2.6, x: Math.min(W - 260, x + 200), y: y - 70, size: 24, color: '#ffe7b8', glow: 'rgba(255,170,70,0.8)' });
      }
      // the question, written on screen as it is spoken
      const q = 'How does the famous hanging pillar of Lepakshi remain standing without fully touching the ground?';
      const a = clamp(seg(lt, L1 - 0.1, L1 + 0.4));
      if (a > 0) {
        const nChars = Math.floor(q.length * clamp((lt - L1) / (I.lineEnd(1) - L1 - 0.3)));
        g.save();
        g.globalAlpha = a;
        g.font = 'italic 400 46px Playfair';
        g.fillStyle = '#fff3dc';
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,0,0,0.85)';
        g.shadowBlur = 18;
        const lines = ui.wrapLines(g, q, 1500);
        let left = nChars;
        lines.forEach((l, k) => {
          g.fillText(l.slice(0, Math.max(0, left)), W / 2 - g.measureText(l).width / 2 + g.measureText(l.slice(0, Math.max(0, left))).width / 2, H - 150 + k * 62);
          left -= l.length + 1;
        });
        g.restore();
      }
      // final big question mark
      ui.title(g, lt, { text: '?', at: I.lineEnd(1) + 0.4, dur: I.dur, y: H / 2 - 40, size: 260, spacingFrom: 0, spacingTo: 0, out: 0.1 });
    }
  };
}
