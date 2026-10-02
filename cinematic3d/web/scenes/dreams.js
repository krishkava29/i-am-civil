// "It is about dreams." — the emotional heart of the film. A child's crayon drawing on a wooden desk
// lifts into 3D and a golden-hour miniature world grows across the desk: each dream first appears
// as a glowing golden blueprint, then is built block by block — home, school, road, bridge,
// airport, metro, harbour — and finally stands firm against a storm.
import { Bricks, blueprint, keyCam, tiltShift, carGeometry, personGeometry, mergeGroup } from './_future.js';

export default async function (env) {
  const { THREE, scene, camera, kit, renderer } = env;
  const { v3, seg, smooth, ease, clamp, lerp, rng, mergeGeometries } = kit;

  // ---------------------------------------------------------------- room, light
  const BG = new THREE.Color(0x2b1a0e);
  scene.background = BG.clone();
  scene.fog = new THREE.Fog(0x3a2414, 40, 110);
  kit.studioEnv(env, 0.35);
  const hemi = new THREE.HemisphereLight(0xffe2b8, 0x4a2c18, 0.75);
  scene.add(hemi);
  const sunDir = v3(-0.62, 0.5, 0.6).normalize();
  const sun = new THREE.DirectionalLight(0xffc27e, 3.2);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  {
    const c = sun.shadow.camera;
    c.left = -34;
    c.right = 34;
    c.top = 22;
    c.bottom = -22;
    c.near = 1;
    c.far = 200;
  }
  sun.shadow.bias = -0.0005;
  sun.shadow.normalBias = 0.03;
  sun.target.position.set(18, 0, 0);
  sun.position.copy(sunDir).multiplyScalar(70).add(sun.target.position);
  scene.add(sun, sun.target);
  const flash = new THREE.DirectionalLight(0xcfe0ff, 0);
  flash.position.set(60, 40, 10);
  scene.add(flash);

  // desk
  const wood = kit.canvasTex(1024, 1024, (g, w, h) => {
    const r = rng(3);
    g.fillStyle = '#8a5530';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 260; i++) {
      const y = r() * h;
      g.strokeStyle = `rgba(${60 + r() * 40},${30 + r() * 20},${12},${0.12 + r() * 0.2})`;
      g.lineWidth = 1 + r() * 4;
      g.beginPath();
      g.moveTo(0, y);
      for (let x = 0; x <= w; x += 32) g.lineTo(x, y + Math.sin(x * 0.01 + i) * 6 + Math.sin(x * 0.043 + i * 3) * 2);
      g.stroke();
    }
    for (let i = 0; i < 4000; i++) {
      g.fillStyle = `rgba(255,220,170,${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 2 + r() * 10, 1);
    }
  }, { repeat: [6, 4] });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(160, 100).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: wood, roughness: 0.55, metalness: 0.0 }));
  desk.position.set(18, 0, 0);
  desk.receiveShadow = true;
  scene.add(desk);

  // ---------------------------------------------------------------- the crayon drawing
  const PW = 4.2;
  const PD = 3.0;
  const crayon = (g, pts, color, width, r, close = false) => {
    for (let pass = 0; pass < 3; pass++) {
      g.strokeStyle = color;
      g.globalAlpha = 0.55 + r() * 0.3;
      g.lineWidth = width * (0.7 + r() * 0.5);
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      pts.forEach(([x, y], i) => {
        const jx = x + (r() - 0.5) * 4;
        const jy = y + (r() - 0.5) * 4;
        i ? g.lineTo(jx, jy) : g.moveTo(jx, jy);
      });
      if (close) g.closePath();
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  const scribble = (g, x0, y0, x1, y1, color, r, dens = 9, ang = 0.5) => {
    g.save();
    g.beginPath();
    g.rect(x0, y0, x1 - x0, y1 - y0);
    g.clip();
    g.strokeStyle = color;
    g.lineWidth = 5;
    g.globalAlpha = 0.45;
    for (let k = -(y1 - y0); k < x1 - x0 + (y1 - y0); k += dens) {
      g.beginPath();
      g.moveTo(x0 + k + (r() - 0.5) * 6, y1);
      g.lineTo(x0 + k + (y1 - y0) * ang + (r() - 0.5) * 6, y0);
      g.stroke();
    }
    g.restore();
    g.globalAlpha = 1;
  };
  // the house, in canvas coordinates of the 1024x732 paper (offset for the sketch canvas)
  const drawHouse = (g, ox, oy, gold, r) => {
    const P = (x, y) => [x + ox, y + oy];
    const L = (pts, c, w, close) => crayon(g, pts.map(([x, y]) => P(x, y)), gold || c, gold ? w * 0.8 : w, r, close);
    if (!gold) {
      scribble(g, 372 + ox, 380 + oy, 652 + ox, 560 + oy, '#f2c53d', r);
      scribble(g, 350 + ox, 230 + oy, 674 + ox, 380 + oy, '#d9402b', r, 8, -0.4);
    }
    L([[372, 380], [652, 380], [652, 560], [372, 560]], '#b8741f', 7, true);
    L([[350, 382], [512, 222], [674, 382]], '#a62a1c', 8);
    L([[350, 382], [674, 382]], '#a62a1c', 7);
    L([[470, 560], [470, 465], [540, 465], [540, 560]], '#6b3a1a', 7);
    if (!gold) scribble(g, 472 + ox, 467 + oy, 538 + ox, 558 + oy, '#7a4420', r, 7);
    for (const wx of [395, 575]) {
      if (!gold) scribble(g, wx + ox, 410 + oy, wx + 55 + ox, 460 + oy, '#4aa3e0', r, 6);
      L([[wx, 410], [wx + 55, 410], [wx + 55, 460], [wx, 460]], '#2a6fb8', 6, true);
      L([[wx + 27, 410], [wx + 27, 460]], '#2a6fb8', 4);
      L([[wx, 435], [wx + 55, 435]], '#2a6fb8', 4);
    }
    L([[600, 300], [600, 250], [630, 250], [630, 330]], '#6b3a1a', 6);
  };
  const paperTex = kit.canvasTex(1024, 732, (g, w, h) => {
    const r = rng(17);
    g.fillStyle = '#f6efdf';
    g.fillRect(0, 0, w, h);
    for (let i = 0; i < 9000; i++) {
      g.fillStyle = `rgba(150,120,80,${r() * 0.05})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
    // sky band + sun
    scribble(g, 20, 20, 1004, 120, '#7fc4f0', r, 14, 0.8);
    g.globalAlpha = 1;
    crayon(g, Array.from({ length: 21 }, (_, k) => [880 + Math.cos(k / 20 * 6.283) * 60, 120 + Math.sin(k / 20 * 6.283) * 60]), '#f4b01e', 8, r);
    scribble(g, 830, 70, 930, 170, '#f7c531', r, 7);
    for (let k = 0; k < 10; k++) {
      const a = k / 10 * 6.283;
      crayon(g, [[880 + Math.cos(a) * 75, 120 + Math.sin(a) * 75], [880 + Math.cos(a) * 110, 120 + Math.sin(a) * 110]], '#f4a41e', 6, r);
    }
    // grass
    scribble(g, 20, 560, 1004, 640, '#5fb043', r, 8, 0.15);
    for (let x = 30; x < 1000; x += 16) crayon(g, [[x, 600], [x + 6, 560 - r() * 20]], '#3f8f2c', 4, r);
    // tree
    scribble(g, 168, 380, 196, 570, '#7a4420', r, 6);
    crayon(g, [[168, 570], [170, 380]], '#5a3014', 6, r);
    crayon(g, [[196, 570], [194, 380]], '#5a3014', 6, r);
    crayon(g, Array.from({ length: 25 }, (_, k) => [182 + Math.cos(k / 24 * 6.283) * 95 + Math.sin(k * 2.3) * 12, 330 + Math.sin(k / 24 * 6.283) * 80 + Math.cos(k * 1.7) * 10]), '#3f8f2c', 7, r);
    scribble(g, 100, 260, 270, 400, '#5fb043', r, 9);
    // family stick figures
    const stick = (x, s, c) => {
      crayon(g, Array.from({ length: 13 }, (_, k) => [x + Math.cos(k / 12 * 6.283) * 14 * s, 470 * 1 + (1 - s) * 70 + Math.sin(k / 12 * 6.283) * 14 * s]), c, 4, r);
      const y0 = 484 + (1 - s) * 70;
      crayon(g, [[x, y0], [x, y0 + 55 * s]], c, 4, r);
      crayon(g, [[x - 22 * s, y0 + 20 * s], [x + 22 * s, y0 + 20 * s]], c, 4, r);
      crayon(g, [[x - 16 * s, y0 + 85 * s], [x, y0 + 55 * s], [x + 16 * s, y0 + 85 * s]], c, 4, r);
    };
    stick(745, 1, '#c2306a');
    stick(800, 1, '#2a4fa8');
    stick(772, 0.62, '#e0641e');
    // the house
    drawHouse(g, 0, 0, null, r);
    // title in childish letters
    g.font = 'bold 54px Jakarta';
    g.fillStyle = '#d9402b';
    g.save();
    g.translate(300, 690);
    g.rotate(-0.03);
    g.globalAlpha = 0.85;
    g.fillText('MY DREAM HOME', 0, 0);
    g.restore();
  });
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(PW, PD).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: paperTex, roughness: 0.9 }));
  paper.position.set(0, 0.012, 0);
  paper.receiveShadow = true;
  scene.add(paper);
  // golden sketch that pops up out of the paper
  const SK = 1.64;
  const sketchTex = kit.canvasTex(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    g.shadowColor = '#ffcf6a';
    g.shadowBlur = 10;
    drawHouse(g, -256, -180, '#ffd889', rng(5));
  });
  const sketchMat = new THREE.MeshBasicMaterial({ map: sketchTex, color: new THREE.Color(0xffd27a).multiplyScalar(2.4), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const sketchPivot = new THREE.Group();
  sketchPivot.position.set(0, 0.03, (580 / 732 - 0.5) * PD);
  const sketch = new THREE.Mesh(new THREE.PlaneGeometry(SK, SK).translate(0, SK / 2, 0), sketchMat);
  sketchPivot.add(sketch);
  scene.add(sketchPivot);
  const sparkle = kit.particles({ count: 400, box: [3, 2.5, 3], center: [0, 1.2, 0.2], size: 0.07, color: '#ffd889', opacity: 0, seed: 21 });
  scene.add(sparkle);

  // desk props: crayons, pencil, scale (ruler), eraser
  {
    const cols = ['#d9402b', '#f2c53d', '#3f8f2c', '#2a6fb8', '#e0641e', '#7a4420'];
    cols.forEach((c, k) => {
      const m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.55 });
      const body = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1.1, 12), m);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.09, 0.22, 12).translate(0, 0.66, 0), m);
      const label = new THREE.Mesh(new THREE.CylinderGeometry(0.093, 0.093, 0.6, 12), new THREE.MeshStandardMaterial({ color: 0xf2ead8, roughness: 0.8 }));
      const g = new THREE.Group();
      g.add(body, tip, label);
      g.rotation.z = Math.PI / 2;
      g.rotation.y = 0.3 + k * 0.17;
      g.position.set(-4.0 - k * 0.12, 0.09, 1.3 + k * 0.24);
      kit.shadowAll(g);
      scene.add(g);
    });
    const pencil = new THREE.Group();
    pencil.add(new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), new THREE.MeshStandardMaterial({ color: 0xf2b51d, roughness: 0.5 })));
    pencil.add(new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.25, 6).translate(0, 1.32, 0), new THREE.MeshStandardMaterial({ color: 0xe8c9a0 })));
    pencil.rotation.z = Math.PI / 2;
    pencil.rotation.y = -0.4;
    pencil.position.set(2.6, 0.06, 2.3);
    kit.shadowAll(pencil);
    scene.add(pencil);
    const ruler = kit.box(5, 0.04, 0.6, new THREE.MeshStandardMaterial({ color: 0xe9dcc0, roughness: 0.4, transparent: true, opacity: 0.92 }), -3.4, 0.02, -2.4);
    ruler.rotation.y = 0.25;
    scene.add(ruler);
    scene.add(kit.box(0.5, 0.18, 0.3, new THREE.MeshStandardMaterial({ color: 0xf08aa0, roughness: 0.7 }), -2.6, 0.09, 2.6));
  }

  // ---------------------------------------------------------------- hex tile world
  const RIVER = 20;
  const COAST = 38.6;
  const HR = 0.55;
  const tiles = [];
  const tr = rng(41);
  const grass = ['#7cbf4f', '#8fca5a', '#6fb043', '#9ccf63', '#84c455'].map((c) => new THREE.Color(c));
  const hillC = ['#5f9e3c', '#6aa845', '#548f35'].map((c) => new THREE.Color(c));
  const sand = new THREE.Color('#e8d39a');
  for (let row = -11; row <= 11; row++) {
    const z = row * HR * 1.5;
    for (let col = -8; col <= 48; col++) {
      const x = col * HR * Math.sqrt(3) + (row & 1 ? HR * Math.sqrt(3) / 2 : 0);
      if (x < -4.6 || x > COAST - 0.3 || Math.abs(z) > 8.6) continue;
      if (Math.abs(x - RIVER) < 1.55) continue;
      // rounded corners
      const cx = clamp(x, -1.6, COAST - 3);
      const cz = clamp(z, -5.6, 5.6);
      if (Math.hypot(x - cx, z - cz) > 3.2) continue;
      let h = 0.28 + tr() * 0.06;
      let c = grass[(tr() * grass.length) | 0];
      const hill = smooth(-z, 4.8, 8) * (0.5 + 0.5 * Math.sin(x * 0.45 + 1)) * (x < 16 ? 1 : 0.6);
      if (hill > 0.05) {
        h += hill * 1.3;
        c = hillC[(tr() * hillC.length) | 0];
      }
      if (x > COAST - 1.6 || Math.abs(x - RIVER) < 2.3) c = sand.clone().offsetHSL(0, 0, (tr() - 0.5) * 0.05);
      tiles.push({ x, z, h, c, d: Math.hypot(x, z * 1.2) });
    }
  }
  const tileIM = new THREE.InstancedMesh(new THREE.CylinderGeometry(HR * 0.97, HR * 0.97, 1, 6).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 }), tiles.length);
  tiles.forEach((t, i) => tileIM.setColorAt(i, t.c));
  tileIM.castShadow = tileIM.receiveShadow = true;
  tileIM.frustumCulled = false;
  scene.add(tileIM);
  const tileT0 = 7.05;
  const tileAt = (d) => tileT0 + d * 0.085;
  const setTiles = (lt) => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    tiles.forEach((t, i) => {
      const u = seg(lt, tileAt(t.d), tileAt(t.d) + 0.5);
      const k = u <= 0 ? 0.0001 : ease.outBack(u);
      m4.compose(v3(t.x, 0, t.z), q, v3(Math.min(1, u * 3) + 0.0001, t.h * k, Math.min(1, u * 3) + 0.0001));
      tileIM.setMatrixAt(i, m4);
    });
    tileIM.instanceMatrix.needsUpdate = true;
  };
  const groundAt = (x, z) => {
    // top height of the land near (x,z) (for placing things on tiles)
    const hill = smooth(-z, 4.8, 8) * (0.5 + 0.5 * Math.sin(x * 0.45 + 1)) * (x < 16 ? 1 : 0.6);
    return 0.31 + hill * 1.3;
  };
  // river + sea
  const waterMat = new THREE.MeshStandardMaterial({ color: 0x2f8fc0, roughness: 0.12, metalness: 0.1, envMapIntensity: 1.2, transparent: true, opacity: 0.92 });
  const river = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 17.6, 1, 1).rotateX(-Math.PI / 2), waterMat);
  river.position.set(RIVER, 0.16, 0);
  river.receiveShadow = true;
  scene.add(river);
  const SEA = { x0: COAST - 0.4, w: 26, d: 30 };
  const seaGeo = new THREE.PlaneGeometry(SEA.w, SEA.d, 96, 100).rotateX(-Math.PI / 2).translate(SEA.x0 + SEA.w / 2, 0, 0);
  const seaBase = seaGeo.attributes.position.array.slice();
  const seaMat = new THREE.MeshStandardMaterial({ color: 0x1f6f9e, roughness: 0.14, metalness: 0.1, envMapIntensity: 1.3 });
  const sea = new THREE.Mesh(seaGeo, seaMat);
  sea.receiveShadow = true;
  scene.add(sea);
  const seaFoam = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0 });
  void seaFoam;

  // little trees on tiles
  const treeSpots = [];
  for (const t of tiles) {
    if (tr() < (t.z > 2.8 ? 0.05 : 0.1) && !(t.z > 2.8 && t.z < 4.8) && Math.abs(t.z - 2.2) > 1.0 && Math.abs(t.z - 5.5) > 0.6 && !(t.x > 23 && t.x < 34 && t.z < -1.5 && t.z > -8) && !(t.x > 33 && t.z < 2) && Math.hypot(t.x, t.z) > 2.3 && Math.hypot(t.x - 10, t.z + 1.2) > 4.2) treeSpots.push({ x: t.x + (tr() - 0.5) * 0.3, z: t.z + (tr() - 0.5) * 0.3, y: t.h, d: t.d, s: 0.13 + tr() * 0.09 });
  }
  const { trunk, foliage } = kit.treeGeometry();
  const trunkIM = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: 0x6b4426, roughness: 0.9 }), treeSpots.length);
  const leafIM = new THREE.InstancedMesh(foliage, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.8, flatShading: true }), treeSpots.length);
  const leafCols = ['#3f8f2c', '#4f9f35', '#5aa83a', '#2f7a28'].map((c) => new THREE.Color(c));
  treeSpots.forEach((t, i) => leafIM.setColorAt(i, leafCols[i % 4]));
  trunkIM.castShadow = leafIM.castShadow = true;
  trunkIM.frustumCulled = leafIM.frustumCulled = false;
  scene.add(trunkIM, leafIM);
  const setTrees = (lt) => {
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    treeSpots.forEach((t, i) => {
      const u = seg(lt, tileAt(t.d) + 0.35, tileAt(t.d) + 0.9);
      const s = t.s * (u <= 0 ? 0.0001 : ease.outBack(u));
      q.setFromAxisAngle(v3(0, 1, 0), i * 1.7);
      m4.compose(v3(t.x, t.y, t.z), q, v3(s, s, s));
      trunkIM.setMatrixAt(i, m4);
      leafIM.setMatrixAt(i, m4);
    });
    trunkIM.instanceMatrix.needsUpdate = true;
    leafIM.instanceMatrix.needsUpdate = true;
  };

  // ---------------------------------------------------------------- dream structures
  const BX = new Bricks(4200, { roughness: 0.6, drop: 1.6 });
  const PR = new Bricks(200, { geo: 'prism', roughness: 0.55, drop: 1.6 });
  const CY = new Bricks(200, { geo: 'cyl', roughness: 0.5, drop: 1.6 });
  scene.add(BX.mesh, PR.mesh, CY.mesh);
  const BPS = []; // blueprints: {grp, a (appear), out (fade start), out1}
  const G0 = 0.31; // tile top
  // helper: parts -> bricks on the right builder
  function build(parts, t0, t1, opts = {}) {
    const lists = { box: [], prism: [], cyl: [] };
    for (const p of parts) {
      const geo = p.geo || 'box';
      const b = (geo === 'prism' ? PR : geo === 'cyl' ? CY : BX).part(p);
      if (p.order !== undefined) b.forEach((x) => (x.k = p.order * 1000 + x.k * 0.001));
      lists[geo].push(...b);
    }
    // schedule all three sets over the same window, keeping relative order by height
    const all = [...lists.box.map((b) => [BX, b]), ...lists.prism.map((b) => [PR, b]), ...lists.cyl.map((b) => [CY, b])];
    if (opts.byX) all.sort((a, b) => a[1].x - b[1].x || a[1].y - b[1].y);
    else all.sort((a, b) => a[1].y - b[1].y || a[1].k - b[1].k);
    const n = all.length;
    const dur = opts.dur ?? 0.32;
    all.forEach(([B, b], i) => {
      b.t0 = t0 + (n > 1 ? (i / (n - 1)) * Math.max(0, t1 - t0 - dur) : 0);
      b.dur = dur;
      b.drop = opts.drop ?? B.drop;
      B.brick(b);
    });
  }
  function dream(parts, a, out, opts = {}) {
    const grp = blueprint(parts, { color: 0xffc35a, intensity: opts.intensity ?? 1.9 });
    scene.add(grp);
    BPS.push({ grp, a, out, rev: opts.rev ?? 1.0, out1: opts.out1 ?? out + 0.9 });
  }

  // HOME (lines 2–3)
  const home = [];
  {
    const y = G0;
    home.push({ x: 0, y, z: 0, w: 2.2, h: 1.4, d: 1.7, color: '#f3d27a', split: [4, 3, 3] });
    home.push({ geo: 'prism', x: 0, y: y + 1.4, z: 0, w: 2.6, h: 0.95, d: 1.95, color: '#d8452f', split: [1, 1, 4] });
    home.push({ x: -0.05, y, z: 0.86, w: 0.42, h: 0.78, d: 0.07, color: '#7a4420' });
    for (const wx of [-0.68, 0.62]) home.push({ x: wx, y: y + 0.62, z: 0.86, w: 0.42, h: 0.42, d: 0.06, color: '#5aa8e0' });
    home.push({ x: 0.62, y: y + 1.75, z: -0.3, w: 0.26, h: 0.6, d: 0.26, color: '#a24b2c' });
    // garden fence + path
    for (let k = 0; k < 9; k++) home.push({ x: -1.6 + k * 0.4, y, z: 1.55, w: 0.07, h: 0.32, d: 0.07, color: '#fbf3e4' });
    home.push({ x: -0.05, y, z: 1.35, w: 0.4, h: 0.03, d: 0.9, color: '#d8c7a4' });
  }
  dream(home, 9.4, 11.7);
  build(home, 11.5, 12.5);
  // family that appears in front of the home
  const people = new THREE.InstancedMesh(personGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6 }), 16);
  people.frustumCulled = false;
  people.castShadow = true;
  scene.add(people);
  const folk = [
    { x: 0.55, z: 1.15, s: 0.3, c: '#c2306a', at: 12.5 }, { x: 0.85, z: 1.2, s: 0.32, c: '#2a4fa8', at: 12.6 }, { x: 0.7, z: 1.32, s: 0.19, c: '#e0641e', at: 12.7 },
    { x: 11.2, z: 0.4, s: 0.2, c: '#e0641e', at: 16.3 }, { x: 11.6, z: 0.2, s: 0.2, c: '#3f8f2c', at: 16.35 }, { x: 13.4, z: -0.6, s: 0.2, c: '#2a4fa8', at: 16.4 },
    { x: 13.0, z: 0.5, s: 0.2, c: '#f2c53d', at: 16.45 }, { x: 12.2, z: -0.1, s: 0.2, c: '#c2306a', at: 16.5 }, { x: 9.6, z: 0.4, s: 0.3, c: '#5a4a8a', at: 16.4 },
    { x: 36.0, z: 0.6, s: 0.28, c: '#f2b51d', at: 29.8 }, { x: 35.4, z: -0.2, s: 0.28, c: '#e0641e', at: 29.9 }, { x: 26.6, z: -5.6, s: 0.25, c: '#2a4fa8', at: 24.6 },
    { x: 4.6, z: 3.1, s: 0.28, c: '#7a4420', at: 20.2 }, { x: 5.0, z: 3.15, s: 0.18, c: '#d9402b', at: 20.25 }, { x: 15.2, z: 3.2, s: 0.28, c: '#2a6fb8', at: 20.3 }, { x: 31, z: 3.2, s: 0.28, c: '#3f8f2c', at: 25.0 }
  ];
  folk.forEach((f, i) => people.setColorAt(i, new THREE.Color(f.c)));

  // SCHOOL with flag and playground (lines 4–5)
  const school = [];
  {
    const y = G0;
    const sx = 9.6;
    const sz = -1.6;
    school.push({ x: sx, y, z: sz, w: 4.8, h: 1.7, d: 1.9, color: '#f08a3c', split: [6, 2, 2] });
    school.push({ x: sx, y: y + 1.7, z: sz, w: 5.0, h: 0.16, d: 2.1, color: '#e8e0d0' });
    school.push({ x: sx, y: y + 1.86, z: sz, w: 1.4, h: 0.55, d: 1.0, color: '#f6b04a' });
    school.push({ geo: 'prism', x: sx, y: y + 2.41, z: sz, w: 1.6, h: 0.5, d: 1.1, color: '#c94a2c' });
    school.push({ x: sx, y: y + 2.1, z: sz + 0.52, w: 0.42, h: 0.42, d: 0.05, color: '#fbf3e4' }); // clock
    school.push({ x: sx, y, z: sz + 0.98, w: 0.9, h: 1.0, d: 0.06, color: '#6b3a1a' });
    for (const k of [-2, -1.3, -0.6, 0.6, 1.3, 2.0]) for (const yy of [0.35, 1.05]) school.push({ x: sx + k, y: y + yy, z: sz + 0.97, w: 0.45, h: 0.42, d: 0.05, color: '#5aa8e0' });
    // playground: field, slide, swings
    school.push({ x: 13.6, y, z: -0.9, w: 2.6, h: 0.03, d: 2.4, color: '#5fae45' });
    school.push({ x: 13.6, y: y + 0.03, z: -0.9, w: 2.2, h: 0.015, d: 0.05, color: '#ffffff' });
    school.push({ x: 13.6, y: y + 0.03, z: -0.9, w: 0.05, h: 0.015, d: 2.0, color: '#ffffff' });
    school.push({ x: 12.0, y, z: 0.6, w: 0.14, h: 0.7, d: 0.4, color: '#2a6fb8' });
    school.push({ x: 12.45, y: y + 0.32, z: 0.6, w: 0.85, h: 0.07, d: 0.34, color: '#f2c53d', rotY: 0 });
    for (const zz of [0.1, 1.0]) for (const xx of [14.6, 15.6]) school.push({ x: xx, y, z: zz * 0 + 0.6 + (zz - 0.55), w: 0.06, h: 0.9, d: 0.06, color: '#d9402b' });
    school.push({ x: 15.1, y: y + 0.88, z: 0.6, w: 1.1, h: 0.06, d: 0.06, color: '#d9402b' });
    school.push({ x: 14.9, y: y + 0.3, z: 0.6, w: 0.22, h: 0.04, d: 0.16, color: '#2a4fa8' });
    school.push({ x: 15.35, y: y + 0.3, z: 0.6, w: 0.22, h: 0.04, d: 0.16, color: '#2a4fa8' });
    school.push({ geo: 'cyl', x: 12.3, y, z: -0.3, w: 0.05, h: 2.6, d: 0.05, color: '#e8e8e8' });
  }
  dream(school, 13.2, 15.4);
  build(school, 15.2, 16.25);
  const flagTex = kit.canvasTex(192, 128, (g, w, h) => {
    g.fillStyle = '#ff9933';
    g.fillRect(0, 0, w, h / 3);
    g.fillStyle = '#ffffff';
    g.fillRect(0, h / 3, w, h / 3);
    g.fillStyle = '#138808';
    g.fillRect(0, 2 * h / 3, w, h / 3);
    g.strokeStyle = '#000080';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(w / 2, h / 2, h / 6 - 2, 0, Math.PI * 2);
    g.stroke();
    for (let k = 0; k < 24; k++) {
      const a = (k / 24) * Math.PI * 2;
      g.beginPath();
      g.moveTo(w / 2, h / 2);
      g.lineTo(w / 2 + Math.cos(a) * (h / 6 - 2), h / 2 + Math.sin(a) * (h / 6 - 2));
      g.lineWidth = 0.8;
      g.stroke();
    }
  });
  const flag = kit.flag({ w: 4, h: 2.667, color: 0xffffff, seg: 16 });
  flag.material.map = flagTex;
  flag.scale.setScalar(0.16);
  flag.position.set(12.33, G0 + 2.35, -0.3);
  scene.add(flag);

  // ROAD connecting home and school (lines 6–7), continues after the bridge (line 9)
  const RZ = 2.2;
  const road1 = [];
  const road2 = [];
  for (let x = -1.6; x < 16.6; x += 0.8) {
    road1.push({ x: x + 0.4, y: G0, z: RZ, w: 0.8, h: 0.05, d: 0.95, color: '#3b3f46', order: x });
    road1.push({ x: x + 0.4, y: G0 + 0.05, z: RZ, w: 0.38, h: 0.012, d: 0.06, color: '#f4f0e6', order: x + 0.01 });
  }
  for (let z = 0.95; z < 1.8; z += 0.4) road1.push({ x: -0.05, y: G0, z: z + 0.2, w: 0.45, h: 0.045, d: 0.4, color: '#4a4e55', order: 0 });
  for (let z = -0.6; z < 1.8; z += 0.4) road1.push({ x: 9.6, y: G0, z: z + 0.2, w: 0.6, h: 0.045, d: 0.4, color: '#4a4e55', order: 9.6 });
  for (let x = 23.4; x < 37.2; x += 0.8) {
    road2.push({ x: x + 0.4, y: G0, z: RZ, w: 0.8, h: 0.05, d: 0.95, color: '#3b3f46', order: x });
    road2.push({ x: x + 0.4, y: G0 + 0.05, z: RZ, w: 0.38, h: 0.012, d: 0.06, color: '#f4f0e6', order: x + 0.01 });
  }
  dream(road1, 16.95, 19.2, { intensity: 2.4 });
  build(road1, 19.05, 20.0, { byX: true, dur: 0.25, drop: 0.8 });

  // BRIDGE over the river, AIRPORT, METRO (lines 8–9)
  const bridge = [];
  const bx0 = 16.4;
  const bx1 = 23.6;
  const deckY = (x) => G0 + 0.42 * Math.sin(Math.PI * clamp((x - bx0) / (bx1 - bx0)));
  for (let x = bx0; x < bx1; x += 0.45) {
    const xm = x + 0.225;
    bridge.push({ x: xm, y: deckY(xm) - 0.06, z: RZ, w: 0.46, h: 0.12, d: 1.15, color: '#e9e4da', order: x });
    // arch ribs either side
    const a = Math.sin(Math.PI * clamp((xm - 17.6) / (22.4 - 17.6)));
    if (xm > 17.6 && xm < 22.4) {
      for (const zs of [-0.55, 0.55]) {
        bridge.push({ x: xm, y: deckY(xm) + 0.06 + a * 1.25, z: RZ + zs, w: 0.47, h: 0.14, d: 0.12, color: '#ffffff', order: x + 0.2 });
        bridge.push({ x: xm, y: deckY(xm) + 0.06, z: RZ + zs, w: 0.03, h: a * 1.25, d: 0.03, color: '#c9ced6', order: x + 0.3 });
      }
    }
  }
  for (const xx of [17.6, 22.4]) bridge.push({ x: xx, y: 0, z: RZ, w: 0.4, h: deckY(xx) - 0.06, d: 1.3, color: '#cfc8bb', order: xx - 1 });
  const airport = [];
  for (let x = 24.6; x < 33.4; x += 0.8) {
    airport.push({ x: x + 0.4, y: G0, z: -4.5, w: 0.8, h: 0.04, d: 1.2, color: '#34383e', order: x });
    airport.push({ x: x + 0.4, y: G0 + 0.04, z: -4.5, w: 0.4, h: 0.01, d: 0.07, color: '#ffffff', order: x + 0.01 });
  }
  airport.push({ x: 27.6, y: G0, z: -6.9, w: 3.2, h: 0.6, d: 1.1, color: '#9fd0ea', split: [4, 1, 1] });
  airport.push({ x: 27.6, y: G0 + 0.6, z: -6.9, w: 3.5, h: 0.1, d: 1.35, color: '#f2f2f2' });
  airport.push({ geo: 'cyl', x: 31.8, y: G0, z: -6.8, w: 0.32, h: 1.5, d: 0.32, color: '#eeeeee' });
  airport.push({ geo: 'cyl', x: 31.8, y: G0 + 1.5, z: -6.8, w: 0.62, h: 0.32, d: 0.62, color: '#5aa8e0' });
  airport.push({ geo: 'cyl', x: 31.8, y: G0 + 1.82, z: -6.8, w: 0.66, h: 0.06, d: 0.66, color: '#ffffff' });
  airport.push({ x: 25.2, y: G0, z: -6.0, w: 1.0, h: 0.03, d: 1.6, color: '#5d6168' });
  const metro = [];
  const MZ = 5.4;
  for (let x = -3; x <= 36; x += 2.2) {
    const gy = Math.abs(x - RIVER) < 1.6 ? 0.15 : G0;
    metro.push({ x, y: gy, z: MZ, w: 0.18, h: 1.32 - gy + G0 - 0.2, d: 0.18, color: '#d6d0c4', order: x });
    metro.push({ x: x + 1.1, y: G0 + 1.12, z: MZ, w: 2.2, h: 0.16, d: 0.55, color: '#e9e4da', order: x + 0.5 });
  }
  const trio = [...bridge, ...airport, ...metro];
  dream(trio, 20.85, 23.4);
  build(bridge, 22.95, 23.85, { byX: true, dur: 0.28 });
  build(road2, 23.4, 24.3, { byX: true, dur: 0.22, drop: 0.8 });
  build(airport, 23.5, 24.5, { dur: 0.28 });
  build(metro, 24.0, 25.2, { byX: true, dur: 0.28 });
  // plane
  const planeGrp = new THREE.Group();
  {
    const m = new THREE.MeshStandardMaterial({ color: 0xf6f6f6, roughness: 0.35, metalness: 0.2 });
    const blue = new THREE.MeshStandardMaterial({ color: 0x2a6fb8, roughness: 0.4 });
    const fus = new THREE.Mesh(new THREE.CapsuleGeometry(0.11, 1.3, 4, 10).rotateZ(Math.PI / 2), m);
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.03, 1.5), m);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.32, 0.03).translate(-0.62, 0.18, 0), blue);
    const tailW = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.55).translate(-0.64, 0.05, 0), m);
    const stripe = new THREE.Mesh(new THREE.CapsuleGeometry(0.113, 1.2, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.25, 1).translate(0, -0.02, 0), blue);
    planeGrp.add(fus, wing, tail, tailW, stripe);
    kit.shadowAll(planeGrp);
  }
  scene.add(planeGrp);
  // metro train
  const train = new THREE.Group();
  {
    const body = new THREE.MeshStandardMaterial({ color: 0xf4f4f4, roughness: 0.35, metalness: 0.3 });
    const band = new THREE.MeshStandardMaterial({ color: 0x1f4f9a, roughness: 0.3, emissive: 0x0a1a35 });
    for (let k = 0; k < 3; k++) {
      train.add(kit.box(1.15, 0.32, 0.4, body, -k * 1.22, 0.16, 0));
      train.add(kit.box(1.16, 0.09, 0.41, band, -k * 1.22, 0.22, 0));
    }
  }
  scene.add(train);
  // cars
  const NCAR = 10;
  const carIM = new THREE.InstancedMesh(carGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.35, metalness: 0.3 }), NCAR);
  const carCols = ['#d9402b', '#2a6fb8', '#f2c53d', '#f4f4f4', '#3f8f2c', '#e0641e', '#7a4ab0', '#2b2f36', '#f08aa0', '#4aa3e0'];
  for (let i = 0; i < NCAR; i++) carIM.setColorAt(i, new THREE.Color(carCols[i]));
  carIM.frustumCulled = false;
  carIM.castShadow = true;
  scene.add(carIM);

  // HARBOUR (lines 10–11): quay, containers, cranes; ships sail in
  const harbour = [];
  {
    for (let z = -8; z < 1.6; z += 0.8) harbour.push({ x: 37.9, y: 0, z: z + 0.4, w: 1.6, h: G0 + 0.05, d: 0.8, color: '#bdb6a8', order: z });
    const cc = ['#d9402b', '#2a6fb8', '#e0641e', '#3f8f2c', '#f2f2f2', '#f2c53d', '#7a4ab0'];
    const hr = rng(9);
    for (let ix = 0; ix < 4; ix++) for (let iz = 0; iz < 9; iz++) {
      const n = 1 + Math.floor(hr() * 3);
      for (let k = 0; k < n; k++) harbour.push({ x: 34.6 + ix * 0.62, y: G0 + k * 0.26, z: -7.4 + iz * 0.75, w: 0.56, h: 0.25, d: 0.7, color: cc[(hr() * cc.length) | 0] });
    }
    for (const cz of [-5.6, -2.2]) {
      for (const dz of [-0.45, 0.45]) for (const dx of [-0.5, 0.5]) harbour.push({ x: 37.9 + dx, y: G0 + 0.05, z: cz + dz, w: 0.1, h: 1.9, d: 0.1, color: '#e0641e' });
      harbour.push({ x: 38.6, y: G0 + 1.95, z: cz, w: 3.6, h: 0.16, d: 1.0, color: '#e0641e' });
      harbour.push({ x: 37.7, y: G0 + 2.11, z: cz, w: 0.6, h: 0.32, d: 0.5, color: '#f2f2f2' });
    }
  }
  dream(harbour, 26.3, 28.3);
  build(harbour, 28.2, 29.7, { dur: 0.28 });
  const ships = [];
  const mkShip = (len, hull, seed) => {
    const g = new THREE.Group();
    g.add(kit.box(0.8, 0.32, len, new THREE.MeshStandardMaterial({ color: hull, roughness: 0.5 }), 0, 0.06, 0));
    g.add(kit.box(0.82, 0.06, len, new THREE.MeshStandardMaterial({ color: 0x8a2a1c, roughness: 0.6 }), 0, -0.07, 0));
    const bow = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.6, 4, 1).rotateX(Math.PI / 2).rotateZ(Math.PI / 4).scale(1, 0.55, 1), new THREE.MeshStandardMaterial({ color: hull, roughness: 0.5 }));
    bow.position.set(0, 0.1, len / 2 + 0.3);
    g.add(bow);
    g.add(kit.box(0.6, 0.45, 0.45, new THREE.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.5 }), 0, 0.42, -len / 2 + 0.3));
    const sr = rng(seed);
    const cc = [0xd9402b, 0x2a6fb8, 0xe0641e, 0x3f8f2c, 0xf2c53d];
    for (let k = 0; k < Math.floor(len / 0.5) - 2; k++) for (let j = 0; j < 2; j++) g.add(kit.box(0.34, 0.2, 0.46, new THREE.MeshStandardMaterial({ color: cc[(sr() * 5) | 0], roughness: 0.6 }), j ? 0.18 : -0.18, 0.32, -len / 2 + 0.9 + k * 0.5));
    kit.shadowAll(g);
    scene.add(g);
    return g;
  };
  ships.push(mkShip(3.4, 0x1f3b5a, 3), mkShip(2.8, 0x2f2f2f, 7));
  // SEA WALL that rises in the storm (line 13)
  const wall = [];
  for (let z = 1.6; z < 8.4; z += 0.6) for (let k = 0; k < 3; k++) wall.push({ x: COAST - 0.05, y: 0.0 + k * 0.32, z: z + 0.3, w: 0.5, h: 0.32, d: 0.6, color: k === 2 ? '#d8d2c6' : '#b4ad9f', order: z });
  for (let z = -8; z < 1.6; z += 0.6) wall.push({ x: COAST + 0.75, y: 0.0, z: z + 0.3, w: 0.35, h: 0.75, d: 0.6, color: '#c8c1b4', order: z });
  dream(wall, 33.2, 34.6, { intensity: 2.6, out1: 35.4 });
  build(wall, 33.35, 34.35, { dur: 0.26, drop: 1.2 });

  // ---------------------------------------------------------------- storm
  const cloudGeo = (() => {
    const geos = [];
    const cr = rng(13);
    for (let k = 0; k < 9; k++) geos.push(new THREE.IcosahedronGeometry(0.9 + cr() * 0.9, 1).translate((cr() - 0.5) * 3.4, (cr() - 0.5) * 0.6, (cr() - 0.5) * 2));
    return mergeGeometries(geos);
  })();
  const NCL = 26;
  const cloudMat = new THREE.MeshStandardMaterial({ color: 0x59606b, roughness: 1, flatShading: true, transparent: true, opacity: 0 });
  const cloudIM = new THREE.InstancedMesh(cloudGeo, cloudMat, NCL);
  cloudIM.frustumCulled = false;
  scene.add(cloudIM);
  const clouds = [];
  const crr = rng(77);
  for (let i = 0; i < NCL; i++) clouds.push({ x: 26 + crr() * 30, z: -9 + crr() * 18, y: 5.2 + crr() * 1.4, s: 0.8 + crr() * 0.7, ph: crr() * 6 });
  const RN = 2600;
  const rainBase = new Float32Array(RN * 3);
  const rr = rng(5);
  for (let i = 0; i < RN; i++) {
    rainBase[i * 3] = 22 + rr() * 34;
    rainBase[i * 3 + 1] = rr() * 6;
    rainBase[i * 3 + 2] = -10 + rr() * 20;
  }
  const rainPos = new Float32Array(RN * 6);
  const rainGeo = new THREE.BufferGeometry();
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
  const rainMat = new THREE.LineBasicMaterial({ color: 0xc6d8ea, transparent: true, opacity: 0, depthWrite: false });
  const rain = new THREE.LineSegments(rainGeo, rainMat);
  rain.frustumCulled = false;
  scene.add(rain);
  const spray = kit.particles({ count: 900, box: [1.2, 1, 17], center: [COAST + 0.6, 0.6, 0], size: 0.14, color: '#ffffff', opacity: 0, seed: 33, additive: false });
  scene.add(spray);
  // god rays after the storm
  const rays = [];
  for (let k = 0; k < 4; k++) {
    const s = kit.lightShaft({ radius: 6 + k * 1.5, length: 60, color: 0xffd9a0, opacity: 0 });
    s.position.copy(sunDir).multiplyScalar(48).add(v3(10 + k * 9, 0, -2 + k));
    s.lookAt(v3(10 + k * 9, 0, -2 + k));
    s.rotateX(-Math.PI / 2);
    scene.add(s);
    rays.push(s);
  }
  // warm dust motes floating in the window light
  const motes = kit.particles({ count: 700, box: [60, 14, 26], center: [18, 6, 0], size: 0.06, color: '#ffe0a8', opacity: 0.8, seed: 8 });
  scene.add(motes);

  // ---------------------------------------------------------------- camera path
  const cam = keyCam([
    { t: 0.0, p: [-1.2, 6.4, 5.4], l: [0.1, 0, 0.15], fov: 30 },
    { t: 6.6, p: [-0.7, 5.0, 4.3], l: [0.1, 0, 0.15], fov: 30 },
    { t: 8.6, p: [-2.2, 6.0, 8.0], l: [0.6, 0.7, 0], fov: 32 },
    { t: 9.4, p: [-2.6, 3.9, 6.6], l: [0.0, 0.9, 0], fov: 32 },
    { t: 12.6, p: [-1.2, 3.4, 5.8], l: [0.7, 0.9, 0], fov: 32 },
    { t: 13.25, p: [5.0, 3.9, 7.0], l: [9.4, 0.9, -1.1], fov: 32 },
    { t: 16.4, p: [7.2, 3.8, 6.7], l: [11.2, 0.9, -1.0], fov: 32 },
    { t: 17.0, p: [5.8, 6.4, 10.4], l: [7.6, 0.4, 0.9], fov: 32 },
    { t: 20.3, p: [9.0, 6.8, 10.8], l: [10.2, 0.4, 0.9], fov: 32 },
    { t: 21.0, p: [15.6, 7.4, 12.4], l: [22.0, 0.6, -1.2], fov: 36 },
    { t: 25.8, p: [19.8, 8.2, 13.2], l: [25.4, 0.8, -1.6], fov: 36 },
    { t: 26.4, p: [30.0, 5.6, 10.6], l: [36.4, 0.6, -1.8], fov: 33 },
    { t: 30.2, p: [32.4, 5.8, 10.0], l: [38.4, 0.7, -1.2], fov: 33 },
    { t: 30.9, p: [33.2, 4.4, 9.8], l: [39.4, 0.9, 0.6], fov: 33 },
    { t: 33.6, p: [33.8, 4.0, 9.0], l: [39.2, 0.8, 1.4], fov: 33 },
    { t: 37.4, p: [19.5, 22, 33], l: [19.5, 0, -0.5], fov: 34 }
  ]);

  // ---------------------------------------------------------------- per-frame helpers
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = v3(0, 1, 0);
  const roadPath = (u) => {
    // param along road x; returns {x,y,z}
    const x = u;
    let y = G0 + 0.05;
    if (x > bx0 && x < bx1) y = deckY(x) + 0.0;
    return v3(x, y, RZ);
  };
  const storm = (lt, I) => smooth(lt, I.line(12) - 0.2, I.line(12) + 1.2) * (1 - smooth(lt, I.line(13) + 1.8, I.line(13) + 3.2));
  const waveH = (x, z, lt, s) => {
    const calm = 0.025 * Math.sin(x * 2.1 + lt * 1.6) + 0.02 * Math.sin(z * 1.7 - lt * 1.3 + x);
    const big = s * (0.32 * Math.pow(0.5 + 0.5 * Math.sin(x * 1.25 + lt * 3.4 + z * 0.15), 3) + 0.08 * Math.sin(z * 2.3 + lt * 2.1));
    return calm + big;
  };

  return {
    bloom: { strength: 0.3, radius: 0.45, threshold: 0.95 },
    exposure: 0.85,
    grade: { contrast: 1.1, sat: 1.22, lift: 0x140a04, gain: 0xffe6c4, vig: 0.5, ca: 0.0012 },
    grain: 0.07,
    update(lt, I) {
      setTiles(lt);
      setTrees(lt);
      BX.tick(lt);
      PR.tick(lt);
      CY.tick(lt);
      // blueprints
      for (const b of BPS) {
        const op = smooth(lt, b.a, b.a + 0.35) * (1 - smooth(lt, b.out, b.out1));
        const rev = ease.out(seg(lt, b.a, b.a + b.rev));
        b.grp.userData.set(lt, op, rev);
      }
      // the drawing: glows, pops up out of the paper (line 1), then fades into the 3D blueprint (line 2)
      const L1 = I.line(1);
      const glow = smooth(lt, L1 - 0.3, L1 + 0.4) * (1 - smooth(lt, 9.5, 10.4));
      const pop = ease.inOut(seg(lt, L1 + 0.2, L1 + 1.5));
      sketchMat.opacity = glow * 0.95;
      sketch.visible = glow > 0.002;
      sketchPivot.rotation.x = lerp(-Math.PI / 2, 0, pop);
      sketchPivot.scale.setScalar(1 + 0.5 * pop);
      sketchPivot.position.y = 0.03 + pop * 0.36 + Math.sin(lt * 2) * 0.02 * pop;
      sparkle.material.opacity = glow * 0.9;
      sparkle.visible = glow > 0.01;
      sparkle.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 1.3 + i) * 0.15;
        o[1] = kit.wrap(y + t * (0.3 + (i % 5) * 0.08), 2.5);
        o[2] = z + Math.cos(t + i) * 0.15;
      });
      paper.visible = lt < 9.8;
      // people pop in
      folk.forEach((f, i) => {
        const u = seg(lt, f.at, f.at + 0.35);
        const s = f.s * (u <= 0 ? 0.0001 : ease.outBack(u));
        const bob = Math.abs(Math.sin(lt * 5 + i)) * 0.03 * (i >= 3 && i < 8 ? 1 : 0);
        q.setFromAxisAngle(up, i * 0.9 + Math.sin(lt * 0.8 + i) * 0.4);
        m4.compose(v3(f.x, groundAt(f.x, f.z) + bob, f.z), q, v3(s, s, s));
        people.setMatrixAt(i, m4);
      });
      people.instanceMatrix.needsUpdate = true;
      // flag
      const flagOn = smooth(lt, 16.0, 16.4);
      flag.visible = flagOn > 0.01;
      flag.scale.setScalar(0.16 * Math.max(0.001, flagOn));
      const st = storm(lt, I);
      flag.userData.tick(lt, 0.7 + st * 0.6, 1);
      // cars along the road
      const roadMax = lt < 24.3 ? 16.4 : 37.0;
      for (let i = 0; i < NCAR; i++) {
        const on = seg(lt, 19.7 + i * 0.12, 20.0 + i * 0.12);
        const dir = i % 2 ? 1 : -1;
        const span = roadMax + 1.4;
        const u = ((i * 3.7 + lt * 1.6 * dir) % span + span) % span - 1.4;
        const p = roadPath(u);
        p.z += dir * 0.22;
        const p2 = roadPath(u + 0.05 * dir);
        q.setFromUnitVectors(v3(0, 0, 1), v3(p2.x - p.x, p2.y - p.y, 0).normalize());
        const s = 0.16 * (on <= 0 ? 0.0001 : ease.outBack(on));
        m4.compose(p, q, v3(s, s, s));
        carIM.setMatrixAt(i, m4);
      }
      carIM.instanceMatrix.needsUpdate = true;
      // plane: appears with the airport, takes off along the runway
      {
        const app = seg(lt, 24.0, 24.35);
        const roll = ease.in(seg(lt, 24.8, 26.4));
        const climb = ease.in(seg(lt, 26.0, 29.0));
        const x = 25.0 + roll * 5.5 + climb * 14;
        const y = G0 + 0.16 + climb * climb * 6 + climb * 1.2;
        planeGrp.position.set(x, y, -4.5 - climb * 2.5);
        planeGrp.rotation.set(0, 0.0 + climb * 0.25, 0.0 + Math.min(0.22, climb * 0.6));
        planeGrp.scale.setScalar(Math.max(0.0001, ease.outBack(app)));
        planeGrp.visible = app > 0 && lt < 30;
      }
      // metro train
      {
        const app = seg(lt, 25.0, 25.3);
        const x = -3 + ((lt - 25.0) * 4.2) % 42;
        train.position.set(x, G0 + 1.28, MZ);
        train.scale.setScalar(Math.max(0.0001, ease.outBack(app)));
        train.visible = app > 0;
      }
      // ships
      {
        const s1 = ease.out(seg(lt, 27.0, 30.0));
        const rock = st * 0.12;
        ships[0].position.set(lerp(49, 39.8, s1), 0.05 + Math.sin(lt * 2.2) * (0.01 + rock * 0.4), -3.8);
        ships[0].rotation.set(Math.sin(lt * 2.6) * rock, 0, Math.sin(lt * 1.9) * rock);
        ships[0].visible = lt > 26.5;
        const s2 = seg(lt, 27.4, 37.4);
        ships[1].position.set(lerp(51, 44, ease.out(clamp(s2 * 2))), 0.05 + Math.sin(lt * 2 + 1) * (0.01 + rock * 0.5), lerp(10, -1, s2));
        ships[1].rotation.set(Math.sin(lt * 2.3) * rock, 0.35, Math.sin(lt * 1.7 + 1) * rock);
        ships[1].visible = lt > 26.5;
      }
      // sea waves
      {
        const p = seaGeo.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const x = seaBase[i * 3];
          const z = seaBase[i * 3 + 2];
          const near = smooth(x, COAST - 0.4, COAST + 1.2);
          p.setY(i, 0.13 + waveH(x, z, lt, st) * (0.4 + 0.6 * near));
        }
        p.needsUpdate = true;
        seaGeo.computeVertexNormals();
        seaMat.color.setRGB(lerp(0.12, 0.2, st), lerp(0.43, 0.32, st), lerp(0.62, 0.4, st));
      }
      // storm: light, clouds, rain, lightning, spray
      const sunBack = smooth(lt, I.line(13) + 1.5, I.line(13) + 3.0);
      const dark = st;
      sun.intensity = lerp(3.2, 0.35, dark) + sunBack * 0.6;
      sun.color.setRGB(1, lerp(0.76, 0.85, dark), lerp(0.5, 0.8, dark));
      hemi.intensity = lerp(0.75, 0.45, dark);
      hemi.color.setRGB(lerp(1, 0.6, dark), lerp(0.89, 0.68, dark), lerp(0.72, 0.8, dark));
      const strike = Math.max(0, 1 - Math.abs(lt - (I.line(12) + 1.4)) / 0.07) + 0.6 * Math.max(0, 1 - Math.abs(lt - (I.line(12) + 1.62)) / 0.05);
      flash.intensity = strike * 6;
      scene.background.copy(BG).lerp(new THREE.Color(0x0e1218), dark * 0.8).lerp(new THREE.Color(0xcfdcff), strike * 0.4);
      scene.fog.color.copy(scene.background);
      cloudMat.opacity = Math.min(1, dark * 1.4);
      cloudIM.visible = dark > 0.01;
      clouds.forEach((c, i) => {
        const inX = lerp(c.x + 26, c.x, ease.out(smooth(lt, I.line(12) - 0.3, I.line(12) + 1.6)));
        const outX = sunBack * 30;
        m4.compose(v3(inX + outX + Math.sin(lt * 0.3 + c.ph) * 0.4, c.y + Math.sin(lt * 0.5 + c.ph) * 0.1, c.z), q.setFromAxisAngle(up, c.ph), v3(c.s, c.s * 0.7, c.s));
        cloudIM.setMatrixAt(i, m4);
      });
      cloudIM.instanceMatrix.needsUpdate = true;
      rainMat.opacity = 0.55 * dark;
      rain.visible = dark > 0.01;
      if (rain.visible) {
        for (let i = 0; i < RN; i++) {
          const x = rainBase[i * 3];
          const z = rainBase[i * 3 + 2];
          const y = ((rainBase[i * 3 + 1] - lt * 9) % 6 + 6) % 6;
          rainPos.set([x - 0.06, y + 0.35, z, x, y, z], i * 6);
        }
        rainGeo.attributes.position.needsUpdate = true;
      }
      const hit = smooth(lt, I.line(13) + 0.4, I.line(13) + 0.8) * (1 - smooth(lt, I.line(13) + 2.4, I.line(13) + 3.2));
      spray.material.opacity = 0.85 * hit;
      spray.visible = hit > 0.01;
      spray.userData.animate(lt, (i, t, x, y, z, o) => {
        const ph = ((t * 1.1 + (i % 17) / 17) % 1);
        const crest = Math.pow(0.5 + 0.5 * Math.sin(z * 0.6 + t * 3.4 + i * 0.01), 2);
        o[0] = x - ph * 0.6 * crest;
        o[1] = (y + 0.5) * ph * 2.4 * crest - ph * ph * 1.2;
        o[2] = z;
      });
      rays.forEach((r, k) => (r.material.uniforms.uOpacity.value = (0.05 + 0.02 * k % 2) * sunBack));
      motes.userData.animate(lt, (i, t, x, y, z, o) => {
        o[0] = x + Math.sin(t * 0.2 + i) * 0.6 + t * 0.1;
        o[1] = y + Math.sin(t * 0.3 + i * 1.3) * 0.4;
        o[2] = z + Math.cos(t * 0.25 + i) * 0.6;
      });
      motes.material.opacity = 0.8 * (1 - dark);
      // camera
      cam(camera, lt);
      kit.shake(camera, lt, 0.0009 + dark * 0.0015);
    },
    overlay(g, lt, I, { W, H, ui }) {
      // miniature tilt-shift: stronger once the diorama is up
      const amt = 0.55 + 0.45 * smooth(lt, 7, 9.5);
      tiltShift(g, renderer.domElement, W, H, { focus: 0.56, band: lt < 7 ? 0.2 : 0.13, soft: 0.28, amount: amt });
      ui.title(g, lt, { text: 'DREAMS', at: I.line(1) + 0.1, dur: I.lineEnd(1) - I.line(1) + 0.4, size: 120, y: H * 0.2 });
      ui.caption(g, lt, { text: 'STRENGTH  ·  WISDOM  ·  RESPONSIBILITY', at: I.line(13) + 0.6, dur: I.dur - I.line(13) - 0.9, x: W / 2, y: 92, size: 34, spacing: 12, color: '#fff2d0', glow: 'rgba(255,190,90,0.9)', font: 'Cinzel', weight: 700 });
    }
  };
}
