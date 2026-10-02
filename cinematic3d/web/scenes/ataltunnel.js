// "Atal Tunnel cuts through the Himalayas."
// Snowy Himalayan mountainside at the south portal: a road cut leads to the concrete headwall with its
// horseshoe portal and lights; snow is falling. The camera rushes into the bore and the lights streak past.
import { sweep, skyDome } from './_modern.js';

export default async function (env) {
  const { THREE, scene, camera, kit } = env;
  const { v3, seg, smooth, ease, lerp, clamp, rng, fbm, ridge } = kit;

  const FOG = new THREE.Color(0xaab8c8);
  scene.fog = new THREE.FogExp2(FOG.getHex(), 0.0016);
  const dome = skyDome({ zenith: 0x56698a, horizon: 0xaebccc, glow: 0xfff2e0, sunDir: v3(-0.4, 0.25, -1).normalize(), glowPow: 5, glowAmt: 0.35, stars: 0, ground: 0xb0bccb });
  scene.add(dome);
  kit.studioEnv(env, 0.35);
  const hemi = new THREE.HemisphereLight(0xdfe8f4, 0x8a8f96, 1.0);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0e0, 1.4);
  sun.position.set(-120, 160, 80);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, near: 1, far: 600 });
  sun.shadow.normalBias = 0.5;
  scene.add(sun);

  // ---------------------------------------------------------------- mountainside with a road cutting
  const TW = 9; // half-width of the cutting floor
  const height = (x, z) => {
    let h;
    if (z > 0) h = Math.max(0, 4 - z * 0.06) + fbm(x * 0.01, z * 0.01, 3) * 3;
    else h = 6 + (-z) * 1.35 + ridge(x * 0.004, z * 0.004, 5) * 160 * clamp(-z / 120) + fbm(x * 0.02, z * 0.02, 3) * 6;
    h += Math.abs(x) * 0.12 * clamp(1 - z / 200) + ridge(x * 0.003 + 5, z * 0.003, 4) * 90 * clamp(Math.abs(x) / 300);
    if (z > -1.5 && z < 420) {
      const w = TW + Math.max(0, z) * 0.1;
      const k = clamp((Math.abs(x) - w) / 7);
      h = lerp(0, h, k * k);
    }
    return h;
  };
  const colorFn = (c, y, slope, x, z, j, C) => {
    c.copy(C.snow).lerp(C.rock, clamp((slope - 0.3) * 3.2 + j * 0.9));
    if (Math.abs(x) < TW - 1 && z > -2 && z < 420) c.set(0x3a3d42);
  };
  const near = kit.terrain({ size: 900, seg: 300, height, center: [0, -250], colors: { fn: colorFn, rock: '#4c4a4a', snow: '#dfe6ee' } });
  scene.add(near);
  const far = kit.terrain({ size: 7000, seg: 140, height: (x, z) => (Math.abs(x) < 460 && z > -700 && z < 210 ? -50 : height(x, z) * 1.25 + ridge(x * 0.0012, z * 0.0012, 5) * 600 * clamp((Math.hypot(x, z) - 500) / 800)), center: [0, -1500], colors: { fn: colorFn, rock: '#55525a', snow: '#eef3f8' } });
  far.receiveShadow = false;
  far.castShadow = false;
  scene.add(far);
  // road with markings + snow banks
  const roadTex = kit.canvasTex(128, 256, (g, w, h) => {
    g.fillStyle = '#2b2d31';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#e8d070';
    g.fillRect(w / 2 - 3, 0, 6, h * 0.5);
    g.fillStyle = '#eeeeee';
    g.fillRect(6, 0, 4, h);
    g.fillRect(w - 10, 0, 4, h);
  }, { repeat: [1, 40] });
  const road = new THREE.Mesh(new THREE.PlaneGeometry(9, 1300).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: roadTex, roughness: 0.6, metalness: 0.1 }));
  road.position.set(0, 0.05, -500);
  road.receiveShadow = true;
  scene.add(road);

  // ---------------------------------------------------------------- portal: headwall with horseshoe opening + canopy
  const horseshoe = (w, h, n = 24) => {
    // springline at h - w/2; semicircular crown, slightly splayed walls
    const r = w / 2;
    const pts = [[-r * 0.96, 0]];
    for (let i = 0; i <= n; i++) {
      const a = Math.PI - (i / n) * Math.PI;
      pts.push([Math.cos(a) * r, h - r + Math.sin(a) * r]);
    }
    pts.push([r * 0.96, 0]);
    return pts;
  };
  const conc = new THREE.MeshStandardMaterial({ color: 0xb9b4aa, roughness: 0.85 });
  const OW = 11;
  const OH = 8.2;
  {
    const sh = new THREE.Shape();
    sh.moveTo(-17, -1);
    sh.lineTo(17, -1);
    sh.lineTo(17, 13);
    sh.lineTo(-17, 13);
    sh.closePath();
    const hole = new THREE.Path();
    const hp = horseshoe(OW, OH);
    hp.forEach(([x, y], i) => (i ? hole.lineTo(x, y) : hole.moveTo(x, y)));
    hole.closePath();
    sh.holes.push(hole);
    const wall = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 2.5, bevelEnabled: false, curveSegments: 24 }), conc);
    wall.position.z = -1.5;
    wall.castShadow = wall.receiveShadow = true;
    scene.add(wall);
    // cornice + pilasters
    scene.add(kit.box(36, 1.2, 4, conc, 0, 13.4, 0.5), kit.box(2.2, 14, 3.4, conc, -8.6, 6, 1.2), kit.box(2.2, 14, 3.4, conc, 8.6, 6, 1.2));
    // canopy ring (portal hood) projecting out
    const ring = horseshoe(OW + 2.6, OH + 1.3).map(([x, y]) => [x, y]);
    const hood = new THREE.Shape();
    ring.forEach(([x, y], i) => (i ? hood.lineTo(x, y) : hood.moveTo(x, y)));
    hood.closePath();
    const hh = new THREE.Path();
    horseshoe(OW, OH).forEach(([x, y], i) => (i ? hh.lineTo(x, y) : hh.moveTo(x, y)));
    hh.closePath();
    hood.holes.push(hh);
    const hoodM = new THREE.Mesh(new THREE.ExtrudeGeometry(hood, { depth: 6, bevelEnabled: false, curveSegments: 24 }), conc);
    hoodM.position.z = 0.8;
    hoodM.castShadow = true;
    scene.add(hoodM);
  }
  // sign
  const font = await kit.loadFont('Cinzel-700.ttf');
  const signGeo = kit.text3d(font, 'ATAL TUNNEL', { size: 1.1, depth: 0.25, bevel: 0.04, letterSpacing: 0.25 });
  const sign = new THREE.Mesh(signGeo, new THREE.MeshStandardMaterial({ color: 0xffd28a, emissive: 0xffb050, emissiveIntensity: 0.9, metalness: 0.6, roughness: 0.3 }));
  sign.position.set(0, 11, 3.2);
  scene.add(sign);
  scene.add(kit.box(15, 2.2, 0.3, new THREE.MeshStandardMaterial({ color: 0x23324a, roughness: 0.6 }), 0, 11, 2.95, false));
  // portal floodlights
  const flood = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd6a0).multiplyScalar(10) });
  for (const x of [-12.5, -6, 6, 12.5]) scene.add(kit.box(0.9, 0.5, 0.5, flood, x, 13.0, 2.6, false));
  const glowT = kit.glowSprite('#ffd9a8', 0.25);
  const halos = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([-12.5, 12.8, 2.8, -6, 12.8, 2.8, 6, 12.8, 2.8, 12.5, 12.8, 2.8], 3)), new THREE.PointsMaterial({ size: 7, map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.7 }));
  scene.add(halos);
  // road lamps on the approach
  {
    const pm = new THREE.MeshStandardMaterial({ color: 0x5c6066, metalness: 0.6, roughness: 0.4 });
    const head = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffd6a0).multiplyScalar(9) });
    const pos = [];
    for (let z = 14; z < 200; z += 26) {
      for (const s of [-1, 1]) {
        scene.add(kit.box(0.25, 9, 0.25, pm, s * 7.5, 4.5, z));
        scene.add(kit.box(0.5, 0.25, 1.2, head, s * 6.5, 9, z, false));
        pos.push(s * 6.5, 8.8, z);
      }
    }
    scene.add(new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)), new THREE.PointsMaterial({ size: 5, map: glowT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })));
  }

  // ---------------------------------------------------------------- the bore: lining, lights that streak
  const LEN = 900;
  const bore = new THREE.CatmullRomCurve3([v3(0, 0, 0.5), v3(0, 0, -LEN)]);
  const lining = new THREE.Mesh(sweep(new THREE.LineCurve3(v3(0, 0, 0.5), v3(0, 0, -LEN)), horseshoe(OW, OH).reverse(), 1, { closed: false }), new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: 0.6, side: THREE.DoubleSide }));
  scene.add(lining);
  const walkway = new THREE.MeshStandardMaterial({ color: 0x8c8a86, roughness: 0.9 });
  scene.add(kit.box(1.2, 0.6, LEN, walkway, -5.0, 0.3, -LEN / 2, false), kit.box(1.2, 0.6, LEN, walkway, 5.0, 0.3, -LEN / 2, false));
  const LN = Math.floor(LEN / 7);
  const tubeLights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.18, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xf4f8ff).multiplyScalar(9) }), LN * 2);
  const amberLights = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.2, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffa040).multiplyScalar(6) }), LN * 2);
  tubeLights.frustumCulled = amberLights.frustumCulled = false;
  scene.add(tubeLights, amberLights);
  const setLights = (stretch) => {
    const m4 = new THREE.Matrix4();
    for (let i = 0; i < LN; i++) {
      const z = -6 - i * 7;
      for (const [k, s] of [[0, -1], [1, 1]]) {
        m4.makeScale(1, 1, 2.6 * stretch).setPosition(s * 3.3, 6.5, z);
        tubeLights.setMatrixAt(i * 2 + k, m4);
        m4.makeScale(1, 1, 0.6 * stretch).setPosition(s * 5.3, 0.9, z - 3.5);
        amberLights.setMatrixAt(i * 2 + k, m4);
      }
    }
    tubeLights.instanceMatrix.needsUpdate = true;
    amberLights.instanceMatrix.needsUpdate = true;
  };
  const inner = new THREE.PointLight(0xf0f4ff, 12, 0, 2);
  scene.add(inner);

  // ---------------------------------------------------------------- falling snow (wrapped around the camera)
  const SN = 7000;
  const snow = kit.particles({ count: SN, box: [90, 50, 160], center: [0, 0, 0], size: 0.1, color: '#ffffff', opacity: 0.85, additive: false, seed: 31 });
  scene.add(snow);
  const sv = Array.from({ length: SN }, (_, i) => 2.5 + (i % 17) * 0.12);

  const camZ = (lt) => lerp(150, -160, Math.pow(seg(lt, 0, 3.1), 1.7));
  return {
    bloom: { strength: 0.6, radius: 0.45, threshold: 1.6 },
    exposure: 0.75,
    grade: { lift: 0x0a1018, gain: 0xf6f8ff, contrast: 1.1, sat: 1.02, vig: 0.55 },
    update(lt, I) {
      const z = camZ(lt);
      const speed = (camZ(lt - 0.02) - camZ(lt + 0.02)) / 0.04; // m/s
      const inside = z < 0;
      const ap = seg(z, 150, 8);
      camera.position.set(lerp(7, 0.3, ease.inOut(ap)), lerp(15, 3.4, ease.inOut(ap)), z);
      camera.lookAt(lerp(0, 0.2, ap), lerp(6, 3.6, ap), z - 70);
      camera.fov = lerp(40, 60, smooth(z, 30, -40));
      camera.updateProjectionMatrix();
      kit.shake(camera, lt, 0.003 + speed * 0.00004, 3);
      setLights(1 + Math.max(0, speed - 20) * 0.03);
      inner.position.set(0, 5, z - 10);
      scene.fog.density = inside ? 0.006 : 0.0011;
      const kin = smooth(z, 4, -14);
      hemi.intensity = lerp(1.0, 0.06, kin);
      sun.intensity = lerp(1.4, 0, kin);
      scene.environmentIntensity = lerp(0.35, 0.05, kin);
      scene.fog.color.copy(FOG).lerp(new THREE.Color(0x14161a), kin);
      const cp = camera.position;
      snow.visible = z > -40;
      snow.userData.animate(lt, (i, t, x, y, zz, o) => {
        const yy = y - t * sv[i];
        o[0] = cp.x + kit.wrap(x + Math.sin(t * 0.7 + i) * 0.6 + t * 1.2 - cp.x, 90);
        o[1] = cp.y + kit.wrap(yy - cp.y + 10, 50);
        o[2] = cp.z + kit.wrap(zz - cp.z - 60, 160) - 60;
        if (o[2] < 1 && Math.abs(o[0]) < 6) o[1] = -50; // no snow inside the bore
      });
    },
    overlay(g, lt, I, { ui }) {
      ui.label(g, lt, { title: 'ATAL TUNNEL', sub: '9.02 km · under the Rohtang Pass', at: 0.35, dur: I.dur - 1.0 });
    }
  };
}
