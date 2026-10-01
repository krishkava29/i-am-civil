// One illustration per chapter. Each scene receives the canvas and an info object `I`:
//   I.t        absolute time (s)
//   I.p        progress through the section 0..1
//   I.rv(w,d)  0→1 eased reveal starting when the script line containing word `w` appears
//   I.on(w)    true while the line containing `w` is the one on screen
// Scenes draw line-art "blueprints" that build up in sync with the words.
import {
  W, H, GY, C, clamp, seg, lerp, easeOut, easeInOut, pulse, hash, rgba,
  rectPts, arcPts, circlePts, archPts, pointedArch, wavePts, cablePts,
  ink, fill, solid, glowDot, dot, windows, ground, vgrad
} from './lib.mjs';

const TAU = Math.PI * 2;

// ---------------------------------------------------------------- shared pieces
function stars(ctx, t, alpha, n = 140, maxY = 700) {
  for (let i = 0; i < n; i++) {
    const x = hash(i * 3 + 1) * W;
    const y = hash(i * 3 + 2) * maxY;
    const tw = 0.5 + 0.5 * Math.sin(t * (0.6 + hash(i) * 1.5) + i);
    dot(ctx, x, y, 0.6 + hash(i * 5) * 1.3, C.champagne, alpha * (0.2 + 0.6 * tw));
  }
}

function rain(ctx, t, alpha) {
  if (alpha <= 0) return;
  ctx.save();
  ctx.strokeStyle = rgba(C.mist, 0.35 * alpha);
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 220; i++) {
    const x = ((hash(i) * 2300 + t * 260) % 2300) - 200;
    const y = ((hash(i + 999) * 1250 + t * (900 + hash(i + 3) * 300)) % 1250) - 120;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 34);
  }
  ctx.stroke();
  ctx.restore();
}

function water(ctx, x0, x1, y, t, alpha, rows = 4, color = C.water) {
  for (let r = 0; r < rows; r++) {
    ink(ctx, wavePts(x0, x1, y + r * 22, 4 + r, 60 + r * 15, t * (1.2 + r * 0.3) + r * 2, 14), {
      color, width: 1.6, alpha: alpha * (0.75 - r * 0.12), glow: 0.25
    });
  }
}

// A rising stream of warm motes ("dreams", "memories", "hope").
function motes(ctx, t, alpha, { x0 = 0, x1 = W, y0 = GY, h = 600, n = 60, color = C.warm, seed = 1 } = {}) {
  if (alpha <= 0) return;
  for (let i = 0; i < n; i++) {
    const sp = 18 + hash(i + seed) * 40;
    const life = (t * sp / h + hash(i * 7 + seed)) % 1;
    const x = x0 + hash(i * 13 + seed) * (x1 - x0) + Math.sin(t * 0.8 + i) * 18;
    const y = y0 - life * h;
    const a = alpha * Math.sin(life * Math.PI);
    glowDot(ctx, x, y, 10, color, a * 0.6);
    dot(ctx, x, y, 1.6, C.ivory, a);
  }
}

// ---------------------------------------------------------------- 0. Prologue
function prologue(ctx, I) {
  const { t } = I;
  stars(ctx, t, seg(t, I.s, I.s + 4));
  glowDot(ctx, W / 2, GY + 40, 900, C.brass, 0.18 * seg(t, I.s + 2, I.s + 12) + 0.06 * I.rv('HUMAN NEED', 2));
  ground(ctx, GY, 0.8, C.champagne, seg(t, I.s + 0.5, I.s + 6));
  // Five small "needs" glyphs appear along the horizon.
  const needs = ['safety', 'shelter', 'water', 'connect', 'grow'];
  needs.forEach((w, i) => {
    const k = I.rv('need for ' + w, 1) || I.rv('need to ' + w, 1);
    const x = 560 + i * 200;
    const y = GY - 70;
    const a = k * 0.9;
    if (a <= 0) return;
    if (w === 'safety') ink(ctx, [[x - 30, y - 30], [x, y - 42], [x + 30, y - 30], [x + 26, y + 10], [x, y + 34], [x - 26, y + 10], [x - 30, y - 30]], { f: k, alpha: a });
    if (w === 'shelter') ink(ctx, [[x - 40, y + 30], [x, y - 30], [x + 40, y + 30], [x - 40, y + 30]], { f: k, alpha: a });
    if (w === 'water') ink(ctx, [[x, y - 40], [x + 24, y + 4], ...arcPts(x, y + 10, 25, 25, -0.25, Math.PI + 0.25, 16), [x, y - 40]], { f: k, alpha: a, color: C.water });
    if (w === 'connect') ink(ctx, [...arcPts(x, y + 30, 46, 50, Math.PI, TAU, 18)], { f: k, alpha: a });
    if (w === 'grow') ink(ctx, [[[x, y + 34], [x, y - 30]], [[x, y - 2], [x - 26, y - 22]], [[x, y + 10], [x + 24, y - 10]]], { f: k, alpha: a, color: C.green });
  });
}

// ---------------------------------------------------------------- 1. Cave → hut
const CAVE_OUT = [[60, GY], [110, 770], [190, 690], [290, 610], [410, 548], [560, 505], [700, 494], [840, 522], [950, 580], [1030, 660], [1080, 770], [1110, GY]];
const CAVE_IN = [[380, GY], [400, 790], [450, 720], [540, 668], [640, 660], [730, 690], [790, 750], [820, 820], [830, GY]];

function hut(ctx, I, x, k) {
  const { t } = I;
  const stone = I.rv('picked up stone', 1.4);
  const wood = I.rv('Then wood', 1.4);
  const mud = I.rv('Then mud', 1.6);
  const built = I.rv('started building', 1.6);
  const home = I.rv('PLACE TO CALL HOME', 2);
  const a = k;
  // Stones gathered
  for (let i = 0; i < 9; i++) {
    const sx = x - 210 + i * 52 + hash(i) * 10;
    const r = 12 + hash(i + 5) * 9;
    const kk = clamp(stone * 9 - i);
    if (kk > 0) solid(ctx, arcPts(sx, GY - r * 0.55, r * 1.3, r * 0.7, 0, TAU, 12), { f: kk, color: C.mist, fillColor: C.stone, alpha: a * (1 - mud * 0.6) });
  }
  // Wooden frame
  const poles = [[[x - 170, GY], [x, GY - 330]], [[x + 170, GY], [x, GY - 330]], [[x - 150, GY], [x - 150, GY - 170]], [[x + 150, GY], [x + 150, GY - 170]], [[x - 40, GY - 360], [x + 40, GY - 300]]];
  ink(ctx, poles, { f: wood, color: C.warm, width: 3, alpha: a * 0.9 });
  // Mud walls + thatch
  const walls = [[x - 150, GY], [x - 150, GY - 170], [x + 150, GY - 170], [x + 150, GY]];
  fill(ctx, [...walls, [x - 150, GY]], vgrad(ctx, GY - 170, GY, '#7a5a3a', 0.9, '#3a2a1c', 0.9), mud * a);
  ink(ctx, walls, { f: mud, color: C.champagne, alpha: a });
  const roof = [[x - 200, GY - 160], [x, GY - 340], [x + 200, GY - 160], [x - 200, GY - 160]];
  fill(ctx, roof, vgrad(ctx, GY - 340, GY - 160, '#c9a04e', 0.55, '#6e5326', 0.8), mud * a);
  ink(ctx, roof, { f: mud, color: C.gold, width: 2.4, alpha: a });
  const thatch = [];
  for (let i = 1; i < 12; i++) thatch.push([[x - 200 + i * 33, GY - 160], [x + (i - 6) * 6, GY - 300]]);
  ink(ctx, thatch, { f: mud, color: C.gold, width: 1, alpha: a * 0.45, glow: 0 });
  // Door + window
  const door = archPts(x, GY - 70, 36, 40, 14);
  ink(ctx, [[x - 36, GY], ...door, [x + 36, GY]], { f: built, alpha: a });
  ink(ctx, rectPts(x + 70, GY - 130, 46, 40), { f: built, alpha: a });
  const glow = home * (0.85 + 0.15 * Math.sin(t * 7) * Math.sin(t * 3.1));
  if (glow > 0) {
    fill(ctx, [[x - 34, GY], ...archPts(x, GY - 70, 34, 38, 14), [x + 34, GY]], C.warm, glow * 0.75 * a);
    fill(ctx, rectPts(x + 72, GY - 128, 42, 36), C.warm, glow * 0.8 * a);
    glowDot(ctx, x, GY - 60, 260, C.warm, glow * 0.35 * a);
  }
  motes(ctx, t, I.rv('memories', 2) * a, { x0: x - 260, x1: x + 260, y0: GY - 120, h: 420, n: 26 });
}

function cave(ctx, I) {
  const { t } = I;
  const k = I.rv('entered a cave', 3);
  stars(ctx, t, 0.4, 70, 500);
  rain(ctx, t, pulse(t, I.at('rain') - 0.5, I.at('picked up stone') + 0.5, 1, 2));
  ground(ctx, GY, 0.7);
  fill(ctx, CAVE_OUT, vgrad(ctx, 490, GY, '#27304a', 0.95, '#121828', 0.98), k);
  fill(ctx, CAVE_IN, '#04060c', k);
  ink(ctx, CAVE_OUT, { f: k, color: C.champagne, width: 2.4 });
  ink(ctx, CAVE_IN, { f: k, color: C.champagne, width: 2 });
  const cracks = [[[300, 640], [340, 700], [330, 760]], [[880, 560], [900, 620], [940, 650]], [[600, 520], [630, 580]], [[980, 700], [1010, 760], [1000, 820]]];
  ink(ctx, cracks, { f: k, color: C.mist, width: 1.2, alpha: 0.5, glow: 0 });
  // Fire inside the cave once it becomes shelter
  const fire = I.rv('first shelter', 2);
  if (fire > 0) {
    const fl = 0.85 + 0.15 * Math.sin(t * 11) * Math.sin(t * 4.3);
    glowDot(ctx, 610, GY - 30, 230 * fl, C.amber, 0.45 * fire);
    for (let i = 0; i < 5; i++) {
      const h = (40 + 25 * Math.sin(t * 9 + i * 2)) * fire;
      fill(ctx, [[590 + i * 9, GY - 4], [598 + i * 9 + Math.sin(t * 7 + i) * 4, GY - 4 - h], [606 + i * 9, GY - 4]], C.amber, 0.7 * fire);
    }
  }
  hut(ctx, I, 1480, 1);
}

// ---------------------------------------------------------------- 2. Brick
const BRICK = { w: 50, h: 24, x0: 760, cols: 8, rows: 10, gable: 6 };
let BRICKS = null;
function brickLayout() {
  if (BRICKS) return BRICKS;
  const out = [];
  const { w, h, x0, cols, rows, gable } = BRICK;
  const width = w * cols;
  const doorX = [x0 + width / 2 - 45, x0 + width / 2 + 45];
  for (let r = 0; r < rows + gable; r++) {
    let xa = x0;
    let xb = x0 + width;
    if (r >= rows) {
      const g = (r - rows + 1) / (gable + 1);
      xa = x0 + (width / 2) * g;
      xb = x0 + width - (width / 2) * g;
    }
    const off = r % 2 ? w / 2 : 0;
    for (let x = x0 - off; x < xb; x += w) {
      const bx0 = Math.max(x, xa);
      const bx1 = Math.min(x + w - 4, xb);
      if (bx1 - bx0 < 10) continue;
      const y = GY - (r + 1) * h;
      const inDoor = r < 6 && bx1 > doorX[0] && bx0 < doorX[1];
      const inWin = r >= 3 && r <= 5 && ((bx1 > x0 + 30 && bx0 < x0 + 110) || (bx1 > x0 + width - 110 && bx0 < x0 + width - 30));
      if (inDoor || inWin) continue;
      out.push({ x: bx0, y, w: bx1 - bx0, h: h - 4 });
    }
  }
  BRICKS = out;
  return out;
}

function houseOutline(cx, base, w, h, roofH) {
  return [
    [[cx - w / 2, base], [cx - w / 2, base - h], [cx, base - h - roofH], [cx + w / 2, base - h], [cx + w / 2, base]],
    rectPts(cx - 14, base - 44, 28, 44),
    rectPts(cx - w / 2 + 16, base - h + 18, 26, 22),
    rectPts(cx + w / 2 - 42, base - h + 18, 26, 22)
  ];
}

function brick(ctx, I) {
  const { t } = I;
  ground(ctx, GY, 0.7);
  const bricks = brickLayout();
  const t0 = I.at('came the brick') + 0.6;
  const t1 = I.at('Then another');
  const t2 = I.at('A wall');
  const t3 = I.at('A house') + 1.4;
  bricks.forEach((b, i) => {
    const ta = i === 0 ? t0 : i === 1 ? t1 : lerp(t2, t3, (i - 2) / (bricks.length - 2));
    const k = easeOut(seg(t, ta, ta + 0.35));
    if (k <= 0) return;
    const y = b.y - (1 - k) * 60;
    ctx.fillStyle = vgrad(ctx, y, y + b.h, '#d39a5b', 0.75 * k, '#8a5a32', 0.75 * k);
    ctx.fillRect(b.x, y, b.w, b.h);
    ctx.strokeStyle = rgba(C.champagne, 0.7 * k);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(b.x + 0.5, y + 0.5, b.w - 1, b.h - 1);
  });
  // The very first brick is presented large first.
  const solo = pulse(t, t0 - 0.6, t2, 0.5, 0.6);
  if (solo > 0) glowDot(ctx, bricks[0].x + 25, bricks[0].y + 12, 140, C.gold, 0.35 * solo);
  // Room: frame lines inside door/windows
  const room = I.rv('A room', 1.2);
  const { x0, w, cols } = BRICK;
  const cx = x0 + (w * cols) / 2;
  ink(ctx, [rectPts(cx - 45, GY - 6 * BRICK.h, 90, 6 * BRICK.h), rectPts(x0 + 30, GY - 6 * BRICK.h, 80, 3 * BRICK.h), rectPts(x0 + w * cols - 110, GY - 6 * BRICK.h, 80, 3 * BRICK.h)], { f: room, color: C.gold, width: 2 });
  // Street of houses
  const street = I.rv('A street', 2.4);
  [[260, 220, 170, 90], [520, 200, 150, 80], [1390, 200, 150, 80], [1650, 220, 170, 90]].forEach(([hx, hw, hh, rh], i) => {
    const f = clamp(street * 1.6 - i * 0.2);
    fill(ctx, houseOutline(hx, GY, hw, hh, rh)[0], C.ink, f * 0.8);
    ink(ctx, houseOutline(hx, GY, hw, hh, rh), { f, color: C.champagne, width: 1.8 });
  });
  // Distant settlement
  const settle = I.rv('settlement', 2.4);
  for (let i = 0; i < 26; i++) {
    const hx = 40 + i * 72 + hash(i) * 20;
    if (hx > 700 && hx < 1220) continue;
    const s = 0.28 + hash(i + 40) * 0.12;
    const f = clamp(settle * 2 - hash(i + 9));
    ink(ctx, houseOutline(hx, GY - 150 - hash(i + 2) * 20, 200 * s, 150 * s, 80 * s)[0], { f, color: C.mist, width: 1.2, alpha: 0.55, glow: 0 });
  }
  // Civilization: lights everywhere
  const civ = I.rv('CIVILIZATION', 2);
  if (civ > 0) {
    glowDot(ctx, cx, GY - 200, 700, C.gold, 0.22 * civ);
    [[260, 220, 170], [520, 200, 150], [1390, 200, 150], [1650, 220, 170]].forEach(([hx, hw, hh]) => {
      fill(ctx, rectPts(hx - hw / 2 + 16, GY - hh + 18, 26, 22), C.warm, civ * 0.9);
      fill(ctx, rectPts(hx + hw / 2 - 42, GY - hh + 18, 26, 22), C.warm, civ * 0.9);
    });
    fill(ctx, rectPts(cx - 45, GY - 6 * BRICK.h, 90, 6 * BRICK.h), C.warm, civ * 0.55);
    motes(ctx, t, civ, { n: 40 });
  }
}

// ---------------------------------------------------------------- 3. Harappa (city plan in perspective)
function harappa(ctx, I) {
  const { t } = I;
  const HZ = 600;
  const F = 900;
  const CH = 320;
  const drift = (t - I.s) * 18;
  const P = (x, z) => {
    const zz = Math.max(z - drift, 120);
    return [W / 2 + (x * F) / zz, HZ + (CH * F) / zz];
  };
  const fade = (z) => clamp(1.25 - (z - drift) / 4200) * clamp(((z - drift) - 150) / 250);
  ground(ctx, HZ, 0.6, C.champagne, 1);
  glowDot(ctx, W / 2, HZ, 700, C.brass, 0.12);

  const homes = I.rv('Homes became cities', 2.5);
  const streets = I.rv('Streets were planned', 3);
  const watr = I.rv('Water was managed', 2.5);
  const drain = I.rv('Drainage', 2.5);
  const org = I.rv('organized', 2);
  const plan = I.rv('PLANNING', 1.5);
  const built = I.rv('MUST BE BUILT', 2);
  const zMin = 300 + drift;
  const zMax = 5200 + drift;

  // Blocks of houses (plan view)
  for (let bx = -6; bx < 6; bx++) {
    for (let bz = 0; bz < 11; bz++) {
      for (let h = 0; h < 4; h++) {
        const id = bx * 131 + bz * 17 + h;
        const x = bx * 500 + 60 + (h % 2) * 210 + hash(id) * 20;
        const z = bz * 500 + 60 + Math.floor(h / 2) * 210 + hash(id + 1) * 20;
        if (z < zMin || z > zMax) continue;
        const a = fade(z) * clamp(homes * 2.2 - hash(id + 3) * 1.2);
        if (a <= 0.01) continue;
        const ww = 150 + hash(id + 4) * 30;
        const pts = [P(x, z), P(x + ww, z), P(x + ww, z + ww), P(x, z + ww), P(x, z)];
        fill(ctx, pts, org > 0 ? C.brass : '#2a3550', a * (0.25 + 0.25 * org));
        ink(ctx, pts, { color: C.champagne, width: 1, alpha: a * 0.7, glow: 0 });
      }
    }
  }
  // Streets
  const lines = [];
  for (let x = -3000; x <= 3000; x += 500) lines.push([P(x, zMin), P(x, zMax)]);
  for (let z = Math.ceil(zMin / 500) * 500; z < zMax; z += 500) lines.push([P(-3000, z), P(3000, z)]);
  ink(ctx, lines, { f: streets, color: C.champagne, width: 1.4 + plan * 1.2, alpha: 0.8, glow: 0.2 + plan * 0.3, stagger: 0.5 });
  // Drains: blue channels along the main streets with flowing light
  if (drain > 0) {
    for (let x = -3000; x <= 3000; x += 500) {
      ink(ctx, [P(x + 20, zMin), P(x + 20, zMax)], { f: drain, color: C.water, width: 1.6, alpha: 0.85 });
      for (let k = 0; k < 6; k++) {
        const z = zMin + (((t * 260 + k * 800 + (x + 3000) * 0.7) % 4800));
        const [px, py] = P(x + 20, z);
        glowDot(ctx, px, py, 10, C.water, drain * fade(z));
      }
    }
  }
  // Wells + Great Bath
  if (watr > 0) {
    for (let i = 0; i < 14; i++) {
      const x = (Math.floor(hash(i) * 12) - 6) * 500 + 470;
      const z = Math.floor(hash(i + 50) * 10) * 500 + 470 + Math.floor(drift / 500) * 500;
      const [px, py] = P(x, z);
      const s = F / Math.max(z - drift, 120);
      ink(ctx, arcPts(px, py, 22 * s, 9 * s, 0, TAU, 18), { color: C.water, alpha: watr * fade(z), width: 1.4 });
    }
    const bz = 1400 + Math.floor(drift / 2500) * 2500;
    const bath = [P(-180, bz), P(180, bz), P(180, bz + 260), P(-180, bz + 260), P(-180, bz)];
    fill(ctx, bath, C.water, 0.35 * watr * fade(bz));
    ink(ctx, bath, { f: watr, color: C.water, width: 2, alpha: fade(bz) });
  }
  if (built > 0) glowDot(ctx, W / 2, HZ + 120, 900, C.gold, 0.2 * built);
}

// ---------------------------------------------------------------- 4. Water
function waterScene(ctx, I) {
  const { t } = I;
  const HZ = 760;
  const VP = [W / 2, HZ];
  ground(ctx, HZ, 0.6);
  // Big droplet behind the word WATER
  const drop = pulse(t, I.at('WATER.'), I.at('For the family') + 0.5, 1.2, 1) * 0.9 + I.rv('carry hope', 2) * 0.6;
  if (drop > 0) {
    const d = [[960, 140], ...arcPts(960, 440, 170, 170, -0.32, Math.PI + 0.32, 40), [960, 140]];
    ink(ctx, d, { f: clamp(drop * 1.5), color: C.water, width: 2.4, alpha: drop * 0.7 });
    glowDot(ctx, 960, 420, 380, C.water, 0.12 * drop);
  }
  // Ripples for LIFE / CROP / SURVIVAL
  for (const w of ['MEANS LIFE', 'MEANS A CROP', 'MEANS SURVIVAL']) {
    const a0 = I.at(w);
    for (let r = 0; r < 3; r++) {
      const k = seg(t, a0 + r * 0.35, a0 + r * 0.35 + 2.6);
      if (k > 0 && k < 1) ink(ctx, arcPts(960, 900, 80 + k * 700, 14 + k * 110, 0, TAU, 60), { color: C.water, alpha: (1 - k) * 0.7, width: 1.6 });
    }
  }
  // Fields converging to the horizon
  const fields = I.rv('looks at a field', 2.5) + I.rv('CANALS', 2) * 0.5;
  const rows = [];
  for (let i = -16; i <= 16; i++) {
    if (Math.abs(i) < 2) continue;
    rows.push([[W / 2 + i * 150, H], VP]);
  }
  ink(ctx, rows, { f: clamp(fields), color: C.green, width: 1.2, alpha: 0.55, glow: 0, stagger: 0.3 });
  const crops = I.rv('future harvest', 3);
  if (crops > 0) {
    for (let i = 0; i < 260; i++) {
      const lane = (Math.floor(hash(i) * 30) - 15) || 3;
      if (Math.abs(lane) < 2) continue;
      const depth = Math.pow(hash(i + 7), 1.8);
      const y = lerp(H - 10, HZ + 12, depth);
      const x = lerp(W / 2 + lane * 150 + 75 * Math.sign(lane), W / 2, depth);
      const s = (1 - depth) * 26 * clamp(crops * 2 - hash(i + 3));
      if (s < 1) continue;
      ink(ctx, [[[x, y], [x - s * 0.5, y - s]], [[x, y], [x + s * 0.5, y - s]], [[x, y], [x, y - s * 1.2]]], { color: C.green, width: 1.4, alpha: 0.85, glow: 0.3 });
    }
  }
  // Canal: a channel of moving light toward the viewer
  const canal = I.rv('CANALS', 1.6);
  if (canal > 0) {
    const ch = [[880, H], [952, HZ], [968, HZ], [1040, H]];
    fill(ctx, ch, C.water, 0.35 * canal);
    ink(ctx, [[[880, H], [952, HZ]], [[1040, H], [968, HZ]]], { f: canal, color: C.water, width: 2 });
    for (let k = 0; k < 10; k++) {
      const d = 1 - ((t * 0.25 + k / 10) % 1);
      const y = lerp(H, HZ, d * d);
      glowDot(ctx, W / 2, y, 16 * (1 - d) + 4, C.water, canal * 0.8);
    }
  }
  // Well (left)
  const well = I.rv('WELLS', 1.4);
  const wx = 300;
  const wy = HZ + 60;
  ink(ctx, [arcPts(wx, wy - 70, 80, 20, 0, TAU, 30), [[wx - 80, wy - 70], [wx - 80, wy]], [[wx + 80, wy - 70], [wx + 80, wy]], arcPts(wx, wy, 80, 20, 0, Math.PI, 18),
    [[wx - 60, wy - 70], [wx - 60, wy - 220]], [[wx + 60, wy - 70], [wx + 60, wy - 220]], [[wx - 74, wy - 220], [wx + 74, wy - 220]], [[wx, wy - 220], [wx, wy - 120 + Math.sin(t * 1.5) * 10]], rectPts(wx - 16, wy - 120 + Math.sin(t * 1.5) * 10, 32, 26)],
  { f: well, color: C.champagne, width: 2 });
  for (let r = 0; r < 3; r++) ink(ctx, arcPts(wx, wy - 46 + r * 20, 80, 20, 0, Math.PI, 18), { f: well, color: C.mist, width: 1, alpha: 0.5, glow: 0 });
  // Reservoir on the horizon
  const res = I.rv('RESERVOIRS', 1.4);
  fill(ctx, arcPts(560, HZ - 4, 190, 16, 0, TAU, 40), C.water, 0.4 * res);
  ink(ctx, arcPts(560, HZ - 4, 190, 16, 0, TAU, 40), { f: res, color: C.water, width: 1.6 });
  // Dam (right) with spillway jets
  const dam = I.rv('DAMS', 1.6);
  const dx0 = 1290;
  const dx1 = 1790;
  const top = 520;
  ink(ctx, [[[1160, HZ], [1290, 560], [1330, 500]], [[1920, HZ], [1790, 560], [1760, 500]]], { f: dam, color: C.mist, width: 1.6, alpha: 0.6 });
  const body = [[dx0, top], [dx1, top], [dx1 + 40, HZ], [dx0 - 40, HZ], [dx0, top]];
  fill(ctx, body, vgrad(ctx, top, HZ, '#3a4560', 0.9, '#151c2c', 0.95), dam);
  ink(ctx, body, { f: dam, color: C.champagne, width: 2.2 });
  ink(ctx, wavePts(dx0, dx1, top - 8, 3, 30, t * 2, 10), { f: dam, color: C.water, width: 2 });
  for (let g = 0; g < 4; g++) {
    const gx = dx0 + 70 + g * 115;
    ink(ctx, rectPts(gx, top + 10, 60, 40), { f: dam, color: C.champagne, width: 1.4 });
    if (dam > 0.6) {
      for (let j = 0; j < 4; j++) {
        const yy = top + 50 + (((t * 300 + j * 50) % 190));
        ink(ctx, [[gx + 10 + j * 13, yy], [gx + 10 + j * 13 + 2, yy + 30]], { color: C.water, width: 2, alpha: 0.7, glow: 0.4 });
      }
    }
  }
  // Water systems: pipes linking everything with flowing light
  const sys = I.rv('WATER SYSTEMS', 2);
  if (sys > 0) {
    const pipes = [[[wx + 80, wy - 40], [700, wy - 40], [880, HZ + 70]], [[560, HZ + 12], [700, HZ + 40]], [[dx0 - 40, HZ - 20], [1150, HZ + 50], [1040, HZ + 70]]];
    ink(ctx, pipes, { f: sys, color: C.water, width: 2.2 });
    pipes.forEach((pp, i) => {
      for (let k = 0; k < 4; k++) {
        const f = (t * 0.3 + k / 4 + i * 0.13) % 1;
        const L = pp.length - 1;
        const s = f * L;
        const a = pp[Math.floor(s)];
        const b = pp[Math.min(L, Math.floor(s) + 1)];
        const q = s - Math.floor(s);
        glowDot(ctx, lerp(a[0], b[0], q), lerp(a[1], b[1], q), 12, C.water, sys);
      }
    });
  }
  motes(ctx, t, I.rv('carry hope', 2), { color: C.water, n: 40 });
}

// ---------------------------------------------------------------- 5. Fort
function crenels(x0, x1, y, mw = 26, mh = 22) {
  const pts = [[x0, y]];
  for (let x = x0; x < x1 - mw; x += mw * 2) pts.push([x, y - mh], [x + mw, y - mh], [x + mw, y], [x + mw * 2, y]);
  pts.push([x1, y]);
  return pts;
}
function fort(ctx, I) {
  const { t } = I;
  const hill = [[0, GY + 20], [300, GY - 10], [700, GY - 24], [1200, GY - 24], [1600, GY - 10], [1920, GY + 20]];
  ink(ctx, hill, { f: I.rv('needed protection', 3), color: C.mist, width: 1.4, alpha: 0.6 });
  ground(ctx, GY, 0.5);
  const walls = I.rv('Stone walls', 2.2);
  const gates = I.rv('Massive gates', 2);
  const bast = I.rv('Bastions', 1.6);
  const towers = I.rv('Towers', 1.6);
  const found = I.rv('Foundations', 1.6);
  const might = I.rv('STRENGTH', 1) * 0.5 + I.rv('RESILIENCE', 1.5) * 0.5;
  const top = GY - 210;
  // Foundations
  ink(ctx, [[[60, GY], [1860, GY]], [[40, GY + 22], [1880, GY + 22]], [[20, GY + 44], [1900, GY + 44]], [[20, GY + 44], [20, GY + 22]], [[1900, GY + 44], [1900, GY + 22]]], { f: found, color: C.gold, width: 2.4 });
  if (found > 0) glowDot(ctx, W / 2, GY + 30, 900, C.gold, 0.12 * found);
  // Curtain wall
  const wallPoly = [[100, GY], ...crenels(100, 1820, top), [1820, GY]];
  fill(ctx, [[100, GY], [100, top], [1820, top], [1820, GY]], vgrad(ctx, top, GY, '#3b4258', 0.9, '#171d2c', 0.95), walls);
  ink(ctx, wallPoly, { f: walls, color: C.champagne, width: 2 });
  // Masonry
  if (walls > 0.3) {
    ctx.save();
    ctx.strokeStyle = rgba(C.mist, 0.18 * walls);
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let y = top + 28, r = 0; y < GY; y += 28, r++) {
      ctx.moveTo(100, y);
      ctx.lineTo(1820, y);
      for (let x = 100 + (r % 2) * 40; x < 1820; x += 80) {
        ctx.moveTo(x, y - 28);
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    ctx.restore();
  }
  // Gate with flanking towers
  const gx = W / 2;
  for (const sx of [-1, 1]) {
    const x0 = gx + sx * 170 - 60;
    const tw = [[x0, GY], ...crenels(x0, x0 + 120, top - 90, 20, 18), [x0 + 120, GY]];
    fill(ctx, [[x0, GY], [x0, top - 90], [x0 + 120, top - 90], [x0 + 120, GY]], vgrad(ctx, top - 90, GY, '#444c64', 0.95, '#1a2030', 0.95), gates);
    ink(ctx, tw, { f: gates, color: C.champagne, width: 2 });
    ink(ctx, pointedArch(x0 + 60, top - 10, 40, 60), { f: gates, color: C.champagne, width: 1.4 });
  }
  const arch = pointedArch(gx, GY, 180, 300);
  fill(ctx, arch, '#05070d', gates);
  ink(ctx, arch, { f: gates, color: C.gold, width: 2.6 });
  if (gates > 0) {
    const planks = [];
    for (let x = gx - 80; x <= gx + 80; x += 20) planks.push([[x, GY], [x, GY - 160]]);
    ink(ctx, planks, { f: gates, color: C.brass, width: 1, alpha: 0.6, glow: 0 });
  }
  // Round bastions
  for (const bx of [330, 1590]) {
    const p = [[bx - 80, GY], [bx - 70, top - 30], ...arcPts(bx, top - 30, 70, 12, Math.PI, TAU, 10), [bx + 70, top - 30], [bx + 80, GY]];
    fill(ctx, p, vgrad(ctx, top - 30, GY, '#4a5168', 0.95, '#1b2131', 0.95), bast);
    ink(ctx, [p, crenels(bx - 70, bx + 70, top - 30, 16, 16)], { f: bast, color: C.champagne, width: 2 });
  }
  // Watch towers with domed pavilions + flags
  for (const tx of [600, 1320]) {
    const tp = [[tx - 40, GY], [tx - 40, top - 160], [tx + 40, top - 160], [tx + 40, GY]];
    fill(ctx, tp, vgrad(ctx, top - 160, GY, '#4a5168', 0.95, '#1b2131', 0.95), towers);
    ink(ctx, tp, { f: towers, color: C.champagne, width: 2 });
    const dome = [[tx - 46, top - 160], ...arcPts(tx, top - 160, 46, 50, Math.PI, TAU, 16), [tx + 46, top - 160]];
    ink(ctx, [dome, [[tx, top - 210], [tx, top - 280]]], { f: towers, color: C.gold, width: 2 });
    if (towers > 0.7) {
      const flag = [[tx, top - 280]];
      for (let i = 0; i <= 8; i++) flag.push([tx + i * 7, top - 280 + Math.sin(t * 4 + i * 0.7) * 4 * (i / 8)]);
      for (let i = 8; i >= 0; i--) flag.push([tx + i * 7, top - 254 + Math.sin(t * 4 + i * 0.7) * 4 * (i / 8)]);
      fill(ctx, flag, C.amber, 0.85);
    }
  }
  if (might > 0) {
    glowDot(ctx, gx, top, 900, C.gold, 0.18 * might);
    ink(ctx, wallPoly, { color: C.gold, width: 3, alpha: might * 0.6 });
  }
  // Light sweeping across: standing against time
  const time = I.rv('against time', 4);
  if (time > 0 && time < 1) {
    const x = lerp(-200, W + 200, time);
    const g = ctx.createLinearGradient(x - 200, 0, x + 200, 0);
    g.addColorStop(0, rgba(C.gold, 0));
    g.addColorStop(0.5, rgba(C.gold, 0.18));
    g.addColorStop(1, rgba(C.gold, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 200, top - 300, 400, GY - top + 300);
  }
}

// ---------------------------------------------------------------- 6. Monuments
function shikhara(cx, base, w, h) {
  const l = [];
  for (let i = 0; i <= 16; i++) {
    const k = i / 16;
    l.push([cx - (w / 2) * Math.pow(1 - k, 0.55) * (1 - 0.15 * Math.sin(k * Math.PI)), base - k * h]);
  }
  const r = l.map(([x, y]) => [2 * cx - x, y]).reverse();
  return [...l, ...r];
}
function onionDome(cx, base, w, h) {
  const l = [];
  for (let i = 0; i <= 20; i++) {
    const k = i / 20;
    const bulge = Math.sin(Math.min(1, k * 1.25) * Math.PI) * 0.18 + (1 - k);
    l.push([cx - (w / 2) * Math.max(0, bulge) * (k < 0.85 ? 1 : (1 - k) / 0.15 * 0.6), base - k * h]);
  }
  const r = l.map(([x, y]) => [2 * cx - x, y]).reverse();
  return [...l, ...r];
}
function monuments(ctx, I) {
  const { t } = I;
  ground(ctx, GY, 0.7);
  const style = { color: C.champagne, fillColor: C.ink, fillAlpha: 0.9, width: 2 };
  const all = I.rv('ancient wonders', 2) * 0.6 + I.rv('LEGACY', 2) * 0.4;
  // Temple
  const k1 = I.rv('Temples', 2);
  solid(ctx, shikhara(140, GY - 40, 130, 300), { ...style, f: k1 });
  solid(ctx, rectPts(60, GY - 40, 160, 40), { ...style, f: k1 });
  ink(ctx, [[[140, GY - 340], [140, GY - 380]], circlePts(140, GY - 348, 8, 12)], { f: k1, color: C.gold });
  for (let y = GY - 80; y > GY - 300; y -= 34) ink(ctx, [[140 - 60 * Math.pow((y - GY + 340) / 300, 0.55), y], [140 + 60 * Math.pow((y - GY + 340) / 300, 0.55), y]], { f: k1, color: C.brass, width: 1, alpha: 0.6, glow: 0 });
  // Stupa
  const k2 = I.rv('Stupas', 2);
  solid(ctx, rectPts(250, GY - 50, 200, 50), { ...style, f: k2 });
  solid(ctx, [[255, GY - 50], ...arcPts(350, GY - 50, 95, 100, Math.PI, TAU, 30)], { ...style, f: k2 });
  ink(ctx, [rectPts(335, GY - 170, 30, 20), [[350, GY - 170], [350, GY - 250]], arcPts(350, GY - 190, 28, 5, 0, TAU, 16), arcPts(350, GY - 212, 20, 4, 0, TAU, 16), arcPts(350, GY - 232, 12, 3, 0, TAU, 12)], { f: k2, color: C.gold });
  // Stepwell (descends below ground)
  const k3 = I.rv('Stepwells', 2);
  const sw = [];
  for (let s = 0; s < 6; s++) sw.push([[480 + s * 18, GY + s * 30], [700 - s * 18, GY + s * 30]], [[480 + s * 18, GY + s * 30], [480 + s * 18, GY + s * 30 + 30]], [[700 - s * 18, GY + s * 30], [700 - s * 18, GY + s * 30 + 30]]);
  fill(ctx, [[480, GY], [700, GY], [592, GY + 180], [588, GY + 180]], '#05070d', k3 * 0.9);
  ink(ctx, sw, { f: k3, color: C.champagne, width: 1.6, stagger: 0.4 });
  fill(ctx, rectPts(570, GY + 170, 40, 10), C.water, k3 * 0.6);
  ink(ctx, [[[480, GY], [480, GY - 90]], [[700, GY], [700, GY - 90]], [[470, GY - 90], [710, GY - 90]], archPts(590, GY - 90, 120, 30, 16)], { f: k3, color: C.champagne, width: 1.6 });
  // Palace
  const k4 = I.rv('Palaces', 2);
  solid(ctx, rectPts(740, GY - 160, 260, 160), { ...style, f: k4 });
  for (let i = 0; i < 5; i++) ink(ctx, pointedArch(770 + i * 50, GY - 20, 28, 80), { f: k4, color: C.brass, width: 1.4 });
  for (const x of [760, 980]) ink(ctx, [[[x - 18, GY - 160], [x - 18, GY - 200]], [[x + 18, GY - 160], [x + 18, GY - 200]], [[x - 22, GY - 200], ...arcPts(x, GY - 200, 22, 24, Math.PI, TAU, 10), [x + 22, GY - 200]]], { f: k4, color: C.gold });
  solid(ctx, [[820, GY - 160], ...arcPts(870, GY - 160, 50, 64, Math.PI, TAU, 18), [920, GY - 160]], { ...style, f: k4 });
  // Taj Mahal
  const k5 = I.rv('Taj', 2.6);
  const tx = 1170;
  solid(ctx, rectPts(tx - 230, GY - 30, 460, 30), { ...style, f: k5 });
  solid(ctx, [[tx - 120, GY - 30], [tx - 120, GY - 200], [tx + 120, GY - 200], [tx + 120, GY - 30]], { ...style, f: k5 });
  ink(ctx, [pointedArch(tx, GY - 30, 80, 140), pointedArch(tx - 80, GY - 30, 40, 70), pointedArch(tx + 80, GY - 30, 40, 70), pointedArch(tx - 80, GY - 110, 40, 70), pointedArch(tx + 80, GY - 110, 40, 70)], { f: k5, color: C.gold, width: 1.6 });
  solid(ctx, onionDome(tx, GY - 200, 150, 190), { ...style, f: k5 });
  ink(ctx, [[tx, GY - 390], [tx, GY - 430]], { f: k5, color: C.gold, width: 2 });
  for (const sx of [-1, 1]) {
    solid(ctx, onionDome(tx + sx * 90, GY - 200, 44, 60), { ...style, f: k5 });
    const mx = tx + sx * 205;
    solid(ctx, [[mx - 9, GY - 30], [mx - 7, GY - 300], [mx + 7, GY - 300], [mx + 9, GY - 30]], { ...style, f: k5 });
    ink(ctx, [[[mx - 14, GY - 300], ...arcPts(mx, GY - 300, 14, 20, Math.PI, TAU, 8), [mx + 14, GY - 300]], [[mx - 12, GY - 120], [mx + 12, GY - 120]], [[mx - 12, GY - 210], [mx + 12, GY - 210]]], { f: k5, color: C.gold, width: 1.4 });
  }
  // Great Wall over hills
  const k6 = I.rv('Great Wall', 2.6);
  const hillPts = [[1390, GY], [1430, GY - 50], [1480, GY - 120], [1530, GY - 90], [1580, GY - 160], [1620, GY - 140], [1650, GY - 90]];
  ink(ctx, hillPts, { f: k6, color: C.mist, width: 1.4, alpha: 0.7 });
  const wallTop = hillPts.map(([x, y]) => [x, y - 22]);
  ink(ctx, wallTop, { f: k6, color: C.champagne, width: 2.4 });
  for (const [x, y] of [[1480, GY - 120], [1580, GY - 160]]) solid(ctx, [[x - 14, y], ...crenels(x - 14, x + 14, y - 50, 7, 8), [x + 14, y]], { ...style, f: k6 });
  // Colosseum
  const k7 = I.rv('Colosseum', 2.6);
  const cx0 = 1680;
  const cx1 = 1900;
  solid(ctx, [[cx0, GY], [cx0, GY - 210], [cx1 - 50, GY - 210], [cx1 - 50, GY - 170], [cx1, GY - 150], [cx1, GY]], { ...style, f: k7 });
  for (let tier = 0; tier < 3; tier++) {
    const y = GY - tier * 56;
    const arches = [];
    for (let i = 0; i < 6; i++) {
      const ax = cx0 + 20 + i * 36;
      if (tier === 2 && ax > cx1 - 60) continue;
      arches.push([[ax - 12, y - 4], [ax - 12, y - 30], ...archPts(ax, y - 30, 12, 12, 8), [ax + 12, y - 30], [ax + 12, y - 4]]);
    }
    ink(ctx, arches, { f: k7, color: C.brass, width: 1.2 });
    ink(ctx, [[cx0, y - 54], [cx1 - (tier === 2 ? 50 : 0), y - 54]], { f: k7, color: C.champagne, width: 1.2, glow: 0 });
  }
  if (all > 0) {
    glowDot(ctx, W / 2, GY - 100, 1100, C.gold, 0.16 * all);
    motes(ctx, t, all, { n: 30, color: C.gold });
  }
  // Legacy: slow gold sweep
  const leg = I.rv('LEGACY', 3);
  if (leg > 0 && leg < 1) {
    const x = lerp(-300, W + 300, leg);
    const g = ctx.createLinearGradient(x - 250, 0, x + 250, 0);
    g.addColorStop(0, rgba(C.gold, 0));
    g.addColorStop(0.5, rgba(C.gold, 0.2));
    g.addColorStop(1, rgba(C.gold, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - 250, 380, 500, GY - 380 + 10);
  }
}

// ---------------------------------------------------------------- 7. Bridge
function bridge(ctx, I) {
  const { t } = I;
  const DECK = 820;
  const RIVER = 960;
  const rivers = I.rv('came rivers', 2);
  const mtn = I.rv('Mountains', 2.5);
  const val = I.rv('Valleys', 2);
  const dist = I.rv('Distances', 1.6);
  // Mountains / valleys behind
  const ridge = [[0, 700], [160, 560], [300, 640], [470, 470], [640, 610], [760, 540], [900, 650], [1060, 500], [1220, 620], [1380, 520], [1560, 640], [1720, 540], [1920, 660]];
  ink(ctx, ridge, { f: mtn, color: C.mist, width: 1.6, alpha: 0.6 });
  const ridge2 = ridge.map(([x, y], i) => [x + 60, y + 90 + (i % 2) * 30]);
  ink(ctx, ridge2, { f: val, color: C.mist, width: 1.2, alpha: 0.4, glow: 0 });
  // Banks
  const lb = [[0, DECK], [300, DECK], [340, 880], [380, RIVER], [0, RIVER]];
  const rb = lb.map(([x, y]) => [W - x, y]);
  fill(ctx, [...lb, [0, H], [0, DECK]], vgrad(ctx, DECK, H, '#283149', 0.95, '#0e1320', 1), rivers);
  fill(ctx, [...rb, [W, H], [W, DECK]], vgrad(ctx, DECK, H, '#283149', 0.95, '#0e1320', 1), rivers);
  ink(ctx, [lb.slice(0, 4), rb.slice(0, 4)], { f: rivers, color: C.champagne, width: 2 });
  water(ctx, 340, 1580, RIVER + 10, t, rivers, 4);
  // Distance annotation
  if (dist > 0) {
    const a = dist * (1 - I.rv('Stone arches', 1.5) * 0.7);
    ink(ctx, [[[310, 760], [1610, 760]], [[310, 745], [310, 775]], [[1610, 745], [1610, 775]], [[310, 760], [334, 750]], [[310, 760], [334, 770]], [[1610, 760], [1586, 750]], [[1610, 760], [1586, 770]]], { f: dist, color: C.gold, width: 1.6, alpha: a });
  }
  // First simple: rope-and-plank
  const simple = I.rv('First simple', 1.6) * (1 - I.rv('Stone arches', 1.5) * 0.85);
  if (simple > 0) {
    const rope = cablePts(300, DECK, 1620, DECK, 70, 40);
    ink(ctx, rope, { f: clamp(simple * 1.4), color: C.warm, width: 2, alpha: simple });
    const planks = rope.filter((_, i) => i % 2 === 0).map(([x, y]) => [[x, y - 8], [x, y + 8]]);
    ink(ctx, planks, { f: clamp(simple * 1.4), color: C.warm, width: 1.4, alpha: simple * 0.8, glow: 0 });
  }
  // Stone arches
  const susp = I.rv('Suspension', 2.4);
  const arches = I.rv('Stone arches', 2.4);
  const archA = arches * (1 - susp * 0.7);
  if (arches > 0) {
    const spans = 4;
    const sw = (1620 - 300) / spans;
    const body = [[300, DECK], [1620, DECK], [1620, DECK + 30]];
    for (let i = spans - 1; i >= 0; i--) {
      const cx = 300 + sw * (i + 0.5);
      body.push([cx + sw / 2 - 18, DECK + 30], [cx + sw / 2 - 18, RIVER], ...arcPts(cx, RIVER, sw / 2 - 18, 110, 0, -Math.PI, 20).slice(1), [cx - sw / 2 + 18, RIVER]);
    }
    body.push([300, DECK + 30]);
    fill(ctx, body, vgrad(ctx, DECK, RIVER, '#545b70', 0.95, '#262c3d', 0.95), archA);
    ink(ctx, body, { f: arches, color: C.champagne, width: 2, alpha: archA });
  }
  // Iron truss
  const iron = I.rv('Iron', 1.6);
  const truss = [];
  for (let x = 300; x < 1620; x += 66) truss.push([[x, DECK], [x + 33, DECK - 70], [x + 66, DECK]]);
  truss.push([[333, DECK - 70], [1587, DECK - 70]]);
  ink(ctx, truss, { f: iron, color: C.mist, width: 1.6, alpha: 1 - susp * 0.75, stagger: 0.5 });
  // Steel deck
  const steel = I.rv('Steel.', 1.4);
  ink(ctx, [[[260, DECK], [1660, DECK]], [[260, DECK + 10], [1660, DECK + 10]]], { f: steel, color: C.ivory, width: 2.4 });
  // Suspension
  if (susp > 0) {
    const towers = [640, 1280];
    const topY = 360;
    for (const x of towers) {
      const tp = [[x - 22, RIVER + 20], [x - 14, topY], [x + 14, topY], [x + 22, RIVER + 20]];
      fill(ctx, tp, vgrad(ctx, topY, RIVER, '#5a6480', 0.95, '#252b3d', 0.95), susp);
      ink(ctx, [tp, [[x - 18, 520], [x + 18, 520]], [[x - 20, 680], [x + 20, 680]]], { f: susp, color: C.champagne, width: 2 });
    }
    const main = [...cablePts(40, DECK - 10, 640, topY, 60, 20), ...cablePts(640, topY, 1280, topY, 400, 40).slice(1), ...cablePts(1280, topY, 1880, DECK - 10, 60, 20).slice(1)];
    ink(ctx, main, { f: susp, color: C.gold, width: 2.6 });
    const hangers = [];
    const sag = cablePts(640, topY, 1280, topY, 400, 64);
    sag.forEach(([x, y], i) => { if (i % 2 === 0 && i > 0 && i < 64) hangers.push([[x, y], [x, DECK]]); });
    ink(ctx, hangers, { f: clamp(susp * 1.3 - 0.3), color: C.champagne, width: 1, alpha: 0.7, glow: 0, stagger: 0.7 });
  }
  // Traffic
  const loads = I.rv('Greater loads', 2) + I.rv('connects people', 2);
  if (loads > 0) {
    for (let i = 0; i < 9; i++) {
      const dir = i % 2 ? 1 : -1;
      const x = dir > 0 ? ((t * 140 + i * 230) % 1800) + 60 : W - (((t * 120 + i * 260) % 1800) + 60);
      const y = DECK - 12 - (i % 2) * 6;
      fill(ctx, rectPts(x - 22, y - 10, 44, 14), C.ink, clamp(loads));
      ink(ctx, rectPts(x - 22, y - 10, 44, 14), { color: C.champagne, width: 1, alpha: clamp(loads), glow: 0 });
      glowDot(ctx, x + dir * 22, y - 3, 14, dir > 0 ? C.ivory : C.amber, clamp(loads));
    }
  }
  const people = I.rv('child going to school', 1.5);
  if (people > 0) {
    for (let i = 0; i < 14; i++) {
      const x = ((t * (30 + hash(i) * 30) + i * 140) % 1500) + 230;
      glowDot(ctx, x, DECK - 4, 9, C.warm, people);
    }
  }
  // Connection pulse
  const conn = I.rv('created a connection', 3);
  if (conn > 0) {
    const x = lerp(260, 1660, (conn * 1.2) % 1);
    glowDot(ctx, x, DECK, 120, C.gold, 0.5);
    ink(ctx, [[260, DECK], [1660, DECK]], { color: C.gold, width: 4, alpha: conn * 0.7 });
  }
}

// ---------------------------------------------------------------- 8. Steel & concrete
function lattice(x0, y0, x1, y1, n) {
  const out = [[[x0, y0], [x1, y1]]];
  return out.concat(Array.from({ length: n }, (_, i) => {
    const a = i / n;
    const b = (i + 1) / n;
    return [[lerp(x0, x1, a), lerp(y0, y1, a)], [lerp(x0, x1, b), lerp(y0, y1, b)]];
  }));
}
function steel(ctx, I) {
  const { t } = I;
  ground(ctx, GY, 0.7);
  const speed = 1 + I.rv('WORLD STARTED MOVING', 2) * 1.5;
  const iron = I.rv('IRON', 2.2);
  const st = I.rv('STEEL', 2.2);
  const conc = I.rv('CONCRETE', 2.2);
  const rcc = I.rv('RCC', 2);
  const fx0 = 700;
  const bays = 6;
  const bw = 88;
  const floors = 9;
  const fh = 46;
  const fx1 = fx0 + bays * bw;
  // Industrial skyline far behind
  const ind = I.rv('Industrial cities', 2.5);
  if (ind > 0) {
    for (let i = 0; i < 30; i++) {
      const x = i * 66 + hash(i) * 20;
      const h = 60 + hash(i + 4) * 130;
      ink(ctx, rectPts(x, GY - 140 - h, 46, h), { f: ind, color: C.mist, width: 1, alpha: 0.35, glow: 0 });
    }
  }
  // Columns
  const cols = [];
  for (let c = 0; c <= bays; c++) cols.push([[fx0 + c * bw, GY], [fx0 + c * bw, GY - floors * fh]]);
  ink(ctx, cols, { f: iron, color: C.mist, width: 3, stagger: 0.4 });
  // Beams floor by floor
  for (let f = 1; f <= floors; f++) {
    const k = clamp(st * floors - (f - 1));
    ink(ctx, [[fx0, GY - f * fh], [fx1, GY - f * fh]], { f: k, color: C.champagne, width: 2.4 });
    if (f % 3 === 0) ink(ctx, [[[fx0 + bw, GY - f * fh], [fx0 + 2 * bw, GY - (f - 1) * fh]], [[fx1 - 2 * bw, GY - (f - 1) * fh], [fx1 - bw, GY - f * fh]]], { f: k, color: C.mist, width: 1.4 });
  }
  // Concrete slabs + RCC rebar
  for (let f = 1; f <= floors; f++) {
    const k = clamp(conc * floors - (f - 1));
    if (k <= 0) continue;
    fill(ctx, rectPts(fx0 - 6, GY - f * fh - 2, (fx1 - fx0 + 12) * k, 9), '#9aa3b5', 0.75);
    if (rcc > 0) {
      for (let c = 0; c < bays; c++) {
        const x = fx0 + c * bw + 10;
        fill(ctx, rectPts(x - 14, GY - f * fh + 7, 8, fh - 7), '#9aa3b5', 0.45 * rcc);
      }
    }
  }
  if (rcc > 0) {
    const bars = [];
    for (let f = 1; f <= floors; f++) for (let x = fx0; x < fx1; x += 14) bars.push([[x, GY - f * fh + 2], [x + 6, GY - f * fh + 2]]);
    ink(ctx, bars, { f: rcc, color: C.amber, width: 1, alpha: 0.6, glow: 0 });
    windows(ctx, fx0, GY - floors * fh, fx1 - fx0, floors * fh, { cols: bays * 2, rows: floors, alpha: 0.5 * I.rv('higher', 2), seed: 3 });
  }
  // Piles below: deeper
  const deep = I.rv('Deeper', 1.6);
  const piles = [];
  for (let c = 0; c <= bays; c++) piles.push([[fx0 + c * bw, GY], [fx0 + c * bw, GY + 170]]);
  ink(ctx, piles, { f: deep, color: C.gold, width: 3 });
  // Tower crane
  const crane = I.rv('Suddenly', 2.5);
  const mx = 1330;
  const jy = 280;
  ink(ctx, [[[mx - 14, GY], [mx - 14, jy]], [[mx + 14, GY], [mx + 14, jy]], ...Array.from({ length: 22 }, (_, i) => [[mx - 14, GY - i * 27], [mx + 14, GY - (i + 1) * 27]])], { f: crane, color: C.amber, width: 1.6, stagger: 0.5 });
  ink(ctx, [[[980, jy], [1800, jy]], [[980, jy - 26], [1330, jy - 70]], [[1330, jy - 70], [1800, jy - 20]], [[1800, jy - 20], [1800, jy]], ...Array.from({ length: 24 }, (_, i) => [[980 + i * 34, jy], [997 + i * 34, jy - 22 + i * 0.4]])], { f: crane, color: C.amber, width: 1.6, stagger: 0.4 });
  fill(ctx, rectPts(1700, jy, 90, 36), C.amber, 0.35 * crane);
  if (crane > 0.8) {
    const tx = 1100 + Math.sin(t * 0.4 * speed) * 80;
    const sw = Math.sin(t * 1.3) * 6;
    ink(ctx, [[tx, jy], [tx + sw, jy + 240]], { color: C.champagne, width: 1.2 });
    ink(ctx, [[[tx + sw - 50, jy + 244], [tx + sw + 50, jy + 244]], [[tx + sw - 50, jy + 262], [tx + sw + 50, jy + 262]], [[tx + sw, jy + 244], [tx + sw, jy + 262]]], { color: C.ivory, width: 3 });
  }
  // Factory
  const fac = I.rv('Factories', 1.8);
  const fz = [[80, GY], [80, GY - 120]];
  for (let i = 0; i < 4; i++) fz.push([80 + i * 100 + 70, GY - 190], [80 + i * 100 + 100, GY - 120]);
  fz.push([480, GY - 120], [480, GY]);
  solid(ctx, fz, { f: fac, color: C.champagne });
  for (const cx of [140, 420]) {
    solid(ctx, rectPts(cx - 14, GY - 300, 28, 180), { f: fac, color: C.champagne });
    if (fac > 0.6) {
      for (let k = 0; k < 6; k++) {
        const life = (t * 0.25 * speed + k / 6 + cx) % 1;
        glowDot(ctx, cx + life * 60, GY - 310 - life * 200, 20 + life * 40, C.mist, 0.25 * (1 - life) * fac);
      }
    }
  }
  windows(ctx, 90, GY - 110, 380, 90, { cols: 8, rows: 2, alpha: fac * 0.8, seed: 11 });
  // Ports: container stacks
  const port = I.rv('Ports', 1.4);
  const cc = [C.amber, C.water, '#d0605a', C.green];
  for (let i = 0; i < 9; i++) {
    const x = 520 + (i % 3) * 52;
    const y = GY - 24 - Math.floor(i / 3) * 24;
    const k = clamp(port * 9 - i);
    if (k > 0) {
      fill(ctx, rectPts(x, y - (1 - k) * 40, 48, 22), cc[i % 4], 0.55 * k);
      ink(ctx, rectPts(x, y - (1 - k) * 40, 48, 22), { color: C.champagne, width: 1, alpha: k, glow: 0 });
    }
  }
  // Railway + train into tunnel
  const rail = I.rv('Railways', 1.6);
  ink(ctx, [[[0, 1010], [W, 1010]], [[0, 1024], [W, 1024]]], { f: rail, color: C.mist, width: 1.6 });
  if (rail > 0) {
    const sl = [];
    for (let x = 0; x < W; x += 26) sl.push([[x, 1006], [x + 6, 1028]]);
    ink(ctx, sl, { f: rail, color: C.mist, width: 1, alpha: 0.5, glow: 0 });
    const tx = ((t * 160 * speed) % 2600) - 700;
    for (let c = 0; c < 5; c++) {
      const x = tx - c * 112;
      const body = c === 0 ? [[x, 1004], [x, 958], [x + 80, 958], [x + 104, 980], [x + 104, 1004]] : rectPts(x, 964, 104, 40);
      fill(ctx, body, C.ink, rail);
      ink(ctx, body, { color: C.champagne, width: 1.4, alpha: rail, glow: 0 });
      windows(ctx, x + 8, 968, 86, 18, { cols: 4, rows: 1, alpha: rail, seed: c, on: 1 });
    }
    glowDot(ctx, tx + 104, 990, 60, C.ivory, rail * 0.6);
  }
  // Highway lights
  const hw = I.rv('Highways', 1.6);
  if (hw > 0) {
    ink(ctx, [[[0, 1056], [W, 1056]]], { f: hw, color: C.mist, width: 1, alpha: 0.5 });
    for (let i = 0; i < 16; i++) {
      const dir = i % 2 ? 1 : -1;
      const x = dir > 0 ? ((t * 300 * speed + i * 160) % 2100) - 100 : W - (((t * 260 * speed + i * 190) % 2100) - 100);
      glowDot(ctx, x, 1046 + (i % 2) * 16, 14, dir > 0 ? C.ivory : '#ff6a5a', hw);
    }
  }
  // Tunnel portal in a hill on the right
  const tun = I.rv('Tunnels', 1.8);
  const hill = [[1560, 1080], [1600, 900], [1700, 820], [1830, 790], [1920, 800], [1920, 1080]];
  fill(ctx, hill, vgrad(ctx, 790, 1080, '#283149', 1, '#0e1320', 1), tun);
  ink(ctx, hill.slice(0, 5), { f: tun, color: C.champagne, width: 1.8 });
  const portal = [[1680, 1030], [1680, 980], ...arcPts(1740, 980, 60, 56, Math.PI, TAU, 16), [1800, 980], [1800, 1030]];
  fill(ctx, portal, '#020308', tun);
  ink(ctx, portal, { f: tun, color: C.gold, width: 2.2 });
  // Airports: plane across the sky
  const air = I.rv('Airports', 1);
  if (air > 0) {
    const k = ((t - I.at('Airports')) * 0.12 * speed) % 1.2;
    const x = lerp(-150, W + 150, k);
    const y = 230 - k * 120;
    ink(ctx, [[[x - 46, y + 6], [x + 46, y - 6]], [[x - 4, y + 1], [x - 26, y - 28]], [[x - 4, y + 1], [x + 12, y + 28]], [[x - 46, y + 6], [x - 54, y - 12]]], { color: C.ivory, width: 2.4 });
    glowDot(ctx, x + 46, y - 6, 10, '#ff6a5a', 0.9 * (Math.sin(t * 10) > 0));
  }
}

// ---------------------------------------------------------------- 9. Height
const TOWERS = [
  [110, 120, 330], [250, 140, 470], [400, 110, 400], [530, 130, 560], [680, 120, 500],
  [1240, 130, 540], [1380, 110, 440], [1520, 150, 590], [1680, 120, 420], [1810, 130, 520]
];
function height(ctx, I) {
  const { t } = I;
  const quake = I.rv('EARTHQUAKE', 0.2) * (1 - seg(t, I.at('EARTHQUAKE') + 0.4, I.at('EARTHQUAKE') + 2.2));
  ctx.save();
  if (quake > 0) ctx.translate(Math.sin(t * 70) * 7 * quake, Math.sin(t * 53) * 3 * quake);
  ground(ctx, GY, 0.7);
  const found = I.rv('foundations went deeper', 2.4);
  const colm = I.rv('Columns became stronger', 2);
  const smart = I.rv('smarter', 2);
  const rise = I.rv('touching the sky', 4.5);
  const rose = I.rv('Skyscrapers rose', 2);
  const possible = I.rv('impossible became possible', 2);
  const all = [...TOWERS, [960, 150, 780]];
  // Piles
  const piles = [];
  all.forEach(([x, w]) => { for (let i = 0; i < 4; i++) piles.push([[x - w / 2 + 12 + i * ((w - 24) / 3), GY + 4], [x - w / 2 + 12 + i * ((w - 24) / 3), GY + 150]]); });
  ink(ctx, piles, { f: found, color: C.gold, width: 2.2, stagger: 0.6, alpha: 0.85 + 0.15 * I.rv('FOUNDATION.', 1) });
  all.forEach(([x, w], i) => ink(ctx, rectPts(x - w / 2 - 6, GY, w + 12, 18), { f: found, color: C.gold, width: 1.6 }));
  // Towers rise
  all.forEach(([x, w, h], i) => {
    const isMain = i === all.length - 1;
    const kk = isMain ? clamp(rise * 1.3 - 0.3) : clamp(rise * 1.6 - hash(i + 4) * 0.6);
    const stub = 0.12 * colm;
    const hh = h * Math.max(stub, easeOut(kk));
    if (hh < 2) return;
    const top = GY - hh;
    let body;
    if (isMain) {
      const s1 = GY - h * 0.55 * Math.max(stub / 0.12 * 0.12, easeOut(kk)) ;
      body = [[x - w / 2, GY], [x - w / 2, Math.max(top, GY - h * 0.5)], [x - w / 3, Math.max(top, GY - h * 0.5)], [x - w / 3, Math.max(top, GY - h * 0.75)], [x - w / 6, Math.max(top, GY - h * 0.75)], [x - w / 6, Math.max(top, GY - h * 0.92)], [x, top], [x + w / 6, Math.max(top, GY - h * 0.92)], [x + w / 6, Math.max(top, GY - h * 0.75)], [x + w / 3, Math.max(top, GY - h * 0.75)], [x + w / 3, Math.max(top, GY - h * 0.5)], [x + w / 2, Math.max(top, GY - h * 0.5)], [x + w / 2, GY]];
      void s1;
    } else body = [[x - w / 2, GY], [x - w / 2, top], [x + w / 2, top], [x + w / 2, GY]];
    fill(ctx, body, vgrad(ctx, top, GY, '#2c3956', 0.95, '#121a2c', 0.97), 1);
    ink(ctx, body, { color: isMain ? C.gold : C.champagne, width: isMain ? 2.4 : 1.8 });
    // Columns visible inside
    const cl = [];
    for (let c = 1; c < 4; c++) cl.push([[x - w / 2 + (c * w) / 4, GY], [x - w / 2 + (c * w) / 4, top]]);
    ink(ctx, cl, { color: C.mist, width: 1, alpha: 0.35 * colm, glow: 0 });
    windows(ctx, x - w / 2, top + 6, w, hh - 6, { cols: Math.round(w / 18), rows: Math.max(1, Math.round(hh / 18)), alpha: rose * 0.75, seed: i + 20, color: i % 3 ? C.warm : C.ivory, on: 0.55 });
    if (smart > 0) dot(ctx, x, top + 6, 3, C.cyan, smart * (0.5 + 0.5 * Math.sin(t * 4 + i)));
  });
  // Spire flash
  if (possible > 0) {
    glowDot(ctx, 960, GY - 780, 220, C.ivory, 0.7 * possible * (0.6 + 0.4 * Math.sin(t * 3)));
    ink(ctx, [[960, GY - 780], [960, GY - 850]], { color: C.ivory, width: 2, alpha: possible });
  }
  // Engineering annotations
  const hgt = I.rv('HEIGHT', 1.6);
  if (hgt > 0) {
    const ticks = [[[1080, GY], [1080, GY - 780]]];
    for (let y = GY; y >= GY - 780; y -= 52) ticks.push([[1072, y], [1088, y]]);
    ink(ctx, ticks, { f: hgt, color: C.gold, width: 1.6 });
  }
  const load = I.rv('LOAD', 1.4);
  if (load > 0) {
    all.forEach(([x, w, h], i) => {
      const y = GY - h - 70 + ((t * 60) % 20);
      ink(ctx, [[[x, y - 40], [x, y]], [[x - 10, y - 12], [x, y], [x + 10, y - 12]]], { color: C.amber, width: 2, alpha: load });
    });
  }
  const wind = I.rv('WIND', 1);
  if (wind > 0) {
    for (let i = 0; i < 10; i++) {
      const y = 200 + i * 52;
      const x0 = ((t * 500 + i * 230) % 2600) - 600;
      ink(ctx, wavePts(x0, x0 + 420, y, 10, 50, t * 3 + i, 14), { color: C.mist, width: 1.4, alpha: wind * 0.55 });
    }
  }
  if (quake > 0) ink(ctx, wavePts(0, W, GY + 6, 8 * quake, 12, t * 30, 8), { color: '#ff7a5a', width: 1.6, alpha: quake });
  const struct = I.rv('STRUCTURE', 1.6);
  if (struct > 0) {
    const dg = [];
    for (let y = GY; y > GY - 700; y -= 70) dg.push([[885, y], [1035, y - 70]], [[1035, y], [885, y - 70]]);
    ink(ctx, dg, { f: struct, color: C.cyan, width: 1.2, alpha: 0.7 });
  }
  const metre = I.rv('Every metre', 4);
  if (metre > 0 && metre < 1) glowDot(ctx, 960, GY - metre * 780, 90, C.gold, 0.6);
  ctx.restore();
}

// ---------------------------------------------------------------- 10. India builds the impossible
const STATUE = [[-0.62, 0], [-0.58, 0.2], [-0.5, 0.42], [-0.55, 0.58], [-0.6, 0.7], [-0.56, 0.78], [-0.4, 0.83], [-0.17, 0.86], [-0.12, 0.89], [-0.15, 0.94], [-0.09, 0.99], [0, 1], [0.09, 0.99], [0.15, 0.94], [0.12, 0.89], [0.17, 0.86], [0.4, 0.83], [0.56, 0.78], [0.6, 0.66], [0.62, 0.52], [0.54, 0.36], [0.56, 0.18], [0.62, 0]];
function india(ctx, I, opts = {}) {
  const { t } = I;
  const HZ = GY;
  const tri = I.rv('India started building', 3);
  if (tri > 0) {
    glowDot(ctx, 500, HZ - 40, 900, '#FF9933', 0.12 * tri);
    glowDot(ctx, 1500, HZ + 60, 900, '#138808', 0.1 * tri);
  }
  ground(ctx, HZ, 0.7);
  // High-rise skyline behind
  const hr = I.rv('High-rise', 2.4);
  for (let i = 0; i < 14; i++) {
    const x = 640 + i * 52;
    const h = 120 + hash(i + 70) * 230;
    const k = clamp(hr * 1.6 - hash(i) * 0.6);
    if (k <= 0) continue;
    fill(ctx, rectPts(x, HZ - 120 - h * k, 40, h * k), '#18213a', 0.9);
    ink(ctx, rectPts(x, HZ - 120 - h * k, 40, h * k), { color: C.mist, width: 1, alpha: 0.6, glow: 0 });
    windows(ctx, x, HZ - 120 - h * k, 40, h * k, { cols: 3, rows: Math.round((h * k) / 16), alpha: 0.5, seed: i + 300 });
  }
  // Dam on the horizon
  const dam = I.rv('Dams.', 1.6);
  const db = [[1060, HZ - 120], [1080, HZ - 200], [1300, HZ - 200], [1320, HZ - 120]];
  fill(ctx, db, '#2a3350', dam);
  ink(ctx, db, { f: dam, color: C.champagne, width: 1.6 });
  ink(ctx, wavePts(1080, 1300, HZ - 208, 2, 20, t * 2, 10), { f: dam, color: C.water, width: 1.6 });
  // Metro viaduct + train
  const metro = I.rv('Metro', 2.2);
  const VY = 690;
  ink(ctx, [[[560, VY], [1920, VY]], [[560, VY + 16], [1920, VY + 16]]], { f: metro, color: C.champagne, width: 2 });
  const piers = [];
  for (let x = 620; x < 1920; x += 160) piers.push([[x - 8, VY + 16], [x - 8, HZ]], [[x + 8, VY + 16], [x + 8, HZ]]);
  ink(ctx, piers, { f: metro, color: C.mist, width: 1.4, alpha: 0.8 });
  if (metro > 0.7) {
    const mx = 560 + ((t * 220) % 1700);
    for (let c = 0; c < 4; c++) {
      const x = mx - c * 96;
      if (x < 560) continue;
      fill(ctx, rectPts(x, VY - 34, 90, 32), C.ink, 1);
      ink(ctx, rectPts(x, VY - 34, 90, 32), { color: C.cyan, width: 1.4, glow: 0.3 });
      windows(ctx, x + 6, VY - 30, 78, 14, { cols: 5, rows: 1, alpha: 0.9, seed: c, on: 1, color: C.ivory });
    }
  }
  // Tunnel under hill
  const tun = I.rv('Tunnels', 1.8);
  const hill = [[640, HZ], [700, HZ - 80], [800, HZ - 120], [900, HZ - 90], [960, HZ]];
  fill(ctx, hill, '#1e2740', tun);
  ink(ctx, hill, { f: tun, color: C.champagne, width: 1.6 });
  ink(ctx, [[760, HZ], ...archPts(800, HZ - 10, 40, 44, 12).slice(0), [840, HZ]], { f: tun, color: C.gold, width: 2 });
  // Sea link (cable-stayed)
  const sea = I.rv('Sea links', 2.4);
  const SD = 800;
  if (sea > 0) {
    water(ctx, 1000, W, 935, t, sea, 4);
    ink(ctx, [[1000, SD], [W, SD]], { f: sea, color: C.ivory, width: 2.6 });
    for (const px of [1300, 1700]) {
      ink(ctx, [[[px - 16, 960], [px, 470]], [[px + 16, 960], [px, 470]]], { f: sea, color: C.champagne, width: 2.4 });
      const fan = [];
      for (let k = 1; k <= 9; k++) fan.push([[px, 480 + k * 8], [px - k * 22, SD]], [[px, 480 + k * 8], [px + k * 22, SD]]);
      ink(ctx, fan, { f: clamp(sea * 1.3 - 0.2), color: C.gold, width: 1, alpha: 0.85, glow: 0.2 });
    }
  }
  // Bridges (small arch near the statue)
  const br = I.rv('Bridges.', 1.6);
  ink(ctx, [[[560, HZ - 20], [960, HZ - 20]], archPts(760, HZ, 180, 70, 24)], { f: br, color: C.champagne, width: 2 });
  // Expressway lights at the bottom
  const ex = I.rv('Expressways', 1.6);
  if (ex > 0) {
    ink(ctx, [[[0, 1000], [W, 1000]], [[0, 1050], [W, 1050]]], { f: ex, color: C.mist, width: 1.2, alpha: 0.6 });
    for (let i = 0; i < 20; i++) {
      const dir = i % 2 ? 1 : -1;
      const x = dir > 0 ? ((t * 340 + i * 140) % 2100) - 100 : W - (((t * 300 + i * 170) % 2100) - 100);
      glowDot(ctx, x, 1015 + (i % 2) * 22, 14, dir > 0 ? C.ivory : '#ff6a5a', ex);
    }
  }
  // Airport: plane taking off
  const air = I.rv('Massive airports', 1);
  if (air > 0) {
    const k = ((t - I.at('Massive airports')) * 0.15) % 1.3;
    const x = lerp(300, W + 200, k);
    const y = 600 - k * k * 420;
    ink(ctx, [[[x - 50, y + 10], [x + 50, y - 10]], [[x - 4, y], [x - 30, y - 30]], [[x - 4, y], [x + 14, y + 30]], [[x - 50, y + 10], [x - 58, y - 10]]], { color: C.ivory, width: 2.6 });
  }
  // Statue of Unity with its 182 m dimension
  const su = opts.statue ?? I.rv('STATUE OF UNITY', 3.2);
  const sx = 330;
  const base = HZ;
  const ped = 110;
  const fh = 600;
  const sw = 120;
  for (let i = 0; i < 3; i++) solid(ctx, rectPts(sx - 150 + i * 30, base - (i + 1) * (ped / 3), 300 - i * 60, ped / 3), { f: su, color: C.champagne, fillColor: '#2a3048' });
  const body = STATUE.map(([u, v]) => [sx + u * sw, base - ped - v * fh]);
  fill(ctx, body, vgrad(ctx, base - ped - fh, base - ped, '#c9a04e', 0.85, '#5a4527', 0.95), clamp(su * 1.4 - 0.2));
  ink(ctx, body, { f: su, color: C.gold, width: 2.4 });
  ink(ctx, [[[sx - 30, base - ped - fh * 0.82], [sx + 50, base - ped - fh * 0.55], [sx + 66, base - ped - fh * 0.3]], [[sx - 50, base - ped - fh * 0.75], [sx - 10, base - ped - fh * 0.45], [sx - 30, base - ped]]], { f: su, color: C.brass, width: 1.4, alpha: 0.7, glow: 0 });
  const dim = I.rv('STATUE OF UNITY', 2.4);
  if (dim > 0) {
    const top = base - ped - fh;
    const dx = sx + 150;
    ink(ctx, [[[dx, base], [dx, top]], [[dx - 12, base], [dx + 12, base]], [[dx - 12, top], [dx + 12, top]], [[dx, top], [dx - 8, top + 16]], [[dx, top], [dx + 8, top + 16]], [[dx, base], [dx - 8, base - 16]], [[dx, base], [dx + 8, base - 16]]], { f: dim, color: C.gold, width: 1.6 });
    ctx.save();
    ctx.translate(dx + 22, (base + top) / 2);
    ctx.rotate(-Math.PI / 2);
    ctx.font = '600 26px "Plus Jakarta Sans"';
    ctx.textAlign = 'center';
    ctx.letterSpacing = '6px';
    ctx.fillStyle = rgba(C.gold, dim);
    ctx.fillText('182 m', 0, 0);
    ctx.restore();
  }
  // Pulses of connection
  const mil = I.rv('connecting millions', 2) + I.rv('PROGRESS', 1);
  if (mil > 0) motes(ctx, t, clamp(mil), { color: C.gold, n: 50 });
}

// ---------------------------------------------------------------- 11. The human icons (also used in Silence / Voice / Finale)
export const ICONS = ['house', 'school', 'hospital', 'office', 'road', 'bridge', 'dam', 'railway', 'airport', 'skyscraper', 'city'];
const ICON_X = { house: 150, school: 320, hospital: 490, office: 650, road: 800, bridge: 960, dam: 1120, railway: 1285, airport: 1445, skyscraper: 1600, city: 1765 };

export function drawIcon(ctx, name, { a = 1, lit = 0, color = C.champagne, glowColor = C.warm, f = 1, lift = 0 } = {}) {
  if (a <= 0.01) return;
  const x = ICON_X[name];
  const b = GY - lift;
  const st = { f, color, fillColor: C.ink, fillAlpha: 0.9, alpha: a, width: 2 };
  const win = (wx, wy, ww, wh, cols, rows, seed) => windows(ctx, wx, wy, ww, wh, { cols, rows, alpha: lit * a, seed, color: glowColor, on: 0.8 });
  if (lit > 0) glowDot(ctx, x, b - 60, 170, glowColor, 0.28 * lit * a);
  switch (name) {
    case 'house':
      solid(ctx, [[x - 60, b], [x - 60, b - 80], [x, b - 140], [x + 60, b - 80], [x + 60, b]], st);
      ink(ctx, rectPts(x - 14, b - 44, 28, 44), { f, color, alpha: a });
      fill(ctx, rectPts(x - 14, b - 44, 28, 44), glowColor, lit * a * 0.8);
      fill(ctx, rectPts(x - 46, b - 70, 22, 20), glowColor, lit * a);
      fill(ctx, rectPts(x + 24, b - 70, 22, 20), glowColor, lit * a);
      break;
    case 'school':
      solid(ctx, [[x - 75, b], [x - 75, b - 80], [x - 30, b - 80], [x, b - 115], [x + 30, b - 80], [x + 75, b - 80], [x + 75, b]], st);
      ink(ctx, [[[x, b - 115], [x, b - 170]], [[x, b - 170], [x + 28, b - 160], [x, b - 150]]], { f, color: C.gold, alpha: a });
      ink(ctx, circlePts(x, b - 92, 9, 14), { f, color, alpha: a });
      win(x - 70, b - 70, 140, 40, 7, 2, 4);
      break;
    case 'hospital':
      solid(ctx, rectPts(x - 55, b - 150, 110, 150), st);
      fill(ctx, [[x - 8, b - 140], [x + 8, b - 140], [x + 8, b - 124], [x + 24, b - 124], [x + 24, b - 108], [x + 8, b - 108], [x + 8, b - 92], [x - 8, b - 92], [x - 8, b - 108], [x - 24, b - 108], [x - 24, b - 124], [x - 8, b - 124]], '#ff6b6b', a * (0.5 + 0.5 * lit));
      win(x - 50, b - 85, 100, 80, 5, 4, 7);
      break;
    case 'office':
      solid(ctx, rectPts(x - 40, b - 230, 80, 230), st);
      win(x - 40, b - 224, 80, 220, 4, 12, 9);
      break;
    case 'road': {
      const rd = [[x - 70, H], [x - 6, b], [x + 6, b], [x + 70, H]];
      fill(ctx, rd, '#1a2236', a * f);
      ink(ctx, [[[x - 70, H], [x - 6, b]], [[x + 70, H], [x + 6, b]]], { f, color, alpha: a });
      const dash = [];
      for (let k = 0; k < 6; k++) {
        const d0 = ((k / 6 + 0.0) % 1);
        const y0 = lerp(b, H, d0 * d0);
        const y1 = lerp(b, H, Math.pow(d0 + 0.07, 2));
        dash.push([[x, y0], [x, y1]]);
      }
      ink(ctx, dash, { f, color: C.gold, alpha: a, width: 2 });
      if (lit > 0) glowDot(ctx, x, b + 60, 50, glowColor, lit * a);
      break;
    }
    case 'bridge':
      ink(ctx, [[[x - 80, b - 40], [x + 80, b - 40]], [[x - 80, b - 30], [x + 80, b - 30]], [[x - 66, b], ...arcPts(x, b, 66, 60, Math.PI, TAU, 20).slice(1)]], { f, color, alpha: a, width: 2 });
      ink(ctx, [[[x - 80, b - 40], [x - 80, b - 60]], [[x + 80, b - 40], [x + 80, b - 60]], [[x - 80, b - 60], ...cablePts(x - 80, b - 60, x + 80, b - 60, 18, 10).slice(1)]], { f, color: C.gold, alpha: a, width: 1.4 });
      if (lit > 0) for (let k = 0; k < 4; k++) glowDot(ctx, x - 70 + k * 46, b - 40, 10, glowColor, lit * a);
      break;
    case 'dam':
      fill(ctx, rectPts(x - 70, b - 96, 140, 12), C.water, a * 0.5);
      solid(ctx, [[x - 70, b - 90], [x + 70, b - 90], [x + 80, b], [x - 80, b]], st);
      for (let k = 0; k < 3; k++) ink(ctx, rectPts(x - 46 + k * 34, b - 76, 24, 20), { f, color: C.water, alpha: a, width: 1.2 });
      if (lit > 0) ink(ctx, [[[x - 34, b - 56], [x - 34, b]], [[x, b - 56], [x, b]], [[x + 34, b - 56], [x + 34, b]]], { color: C.water, alpha: lit * a, width: 3 });
      break;
    case 'railway':
      ink(ctx, [[[x - 80, b], [x + 80, b]], [[x - 80, b - 6], [x + 80, b - 6]]], { f, color: C.mist, alpha: a });
      solid(ctx, [[x - 70, b - 10], [x - 70, b - 60], [x + 10, b - 60], [x + 30, b - 40], [x + 30, b - 10]], st);
      solid(ctx, rectPts(x + 36, b - 54, 44, 44), st);
      win(x - 64, b - 54, 70, 16, 4, 1, 12);
      win(x + 38, b - 50, 40, 16, 2, 1, 13);
      break;
    case 'airport':
      solid(ctx, [[x - 50, b], [x - 50, b - 40], [x + 60, b - 40], [x + 60, b]], st);
      solid(ctx, [[x - 12, b - 40], [x - 10, b - 150], [x + 10, b - 150], [x + 12, b - 40]], st);
      solid(ctx, [[x - 26, b - 150], [x - 18, b - 180], [x + 18, b - 180], [x + 26, b - 150]], st);
      fill(ctx, rectPts(x - 18, b - 176, 36, 20), glowColor, lit * a);
      ink(ctx, [[[x + 10, b - 210], [x + 80, b - 236]], [[x + 40, b - 222], [x + 30, b - 250]], [[x + 40, b - 222], [x + 56, b - 200]]], { f, color, alpha: a, width: 2 });
      break;
    case 'skyscraper':
      solid(ctx, [[x - 34, b], [x - 34, b - 260], [x - 18, b - 300], [x, b - 340], [x + 18, b - 300], [x + 34, b - 260], [x + 34, b]], st);
      win(x - 34, b - 254, 68, 250, 3, 14, 15);
      break;
    case 'city':
      [[x - 60, 34, 170], [x - 22, 30, 240], [x + 14, 36, 190], [x + 52, 30, 130], [x + 80, 22, 90]].forEach(([cx, w, h], k) => {
        solid(ctx, rectPts(cx - w / 2, b - h, w, h), st);
        win(cx - w / 2, b - h + 4, w, h - 4, 2, Math.round(h / 20), 20 + k);
      });
      break;
  }
}

function human(ctx, I) {
  const { t } = I;
  const quiet = 1 - I.rv('Stop.', 0.6) * (1 - I.rv('Look beyond the concrete', 1.5));
  // Faint ghosts of concrete, steel and drawings
  const ghost = (I.rv('beyond the concrete', 1.5) + I.rv('Beyond the steel', 1.5) + I.rv('Beyond the drawings', 1.5)) / 3;
  const fadeG = 1 - I.rv('really build', 2);
  if (ghost > 0) {
    const g = [];
    for (let x = 0; x <= W; x += 120) g.push([[x, 0], [x, H]]);
    for (let y = 0; y <= H; y += 120) g.push([[0, y], [W, y]]);
    ink(ctx, g, { f: ghost * 1.2, color: C.mist, width: 1, alpha: 0.12 * fadeG, glow: 0, stagger: 0.8 });
  }
  ground(ctx, GY, 0.7 * I.rv('really build', 2));
  const words = { house: 'A HOUSE', school: 'A SCHOOL', hospital: 'A HOSPITAL', office: 'OFFICE', road: 'A ROAD', bridge: 'A BRIDGE', dam: 'A DAM', railway: 'A RAILWAY', airport: 'AIRPORT', skyscraper: 'A CITY', city: 'A CITY' };
  const dreams = I.rv('places where dreams happen', 2.5);
  const everyone = I.rv("don't just build structures", 2);
  for (const name of ICONS) {
    const k = I.rv(words[name], 1.6);
    const active = I.on(words[name]) ? 1 : 0;
    const act = active ? seg(t, I.at(words[name]), I.at(words[name]) + 0.8) : 0;
    const lit = Math.max(0.35 * k, act, everyone * 0.7, dreams);
    drawIcon(ctx, name, { a: k * quiet, lit, f: k, lift: act * 10 });
  }
  motes(ctx, t, dreams, { n: 80 });
}

// ---------------------------------------------------------------- 12. Green
function turbine(ctx, x, top, speed, t, a, f) {
  ink(ctx, [[x - 6, GY], [x - 2, top], [x + 2, top], [x + 6, GY]], { f, color: C.ivory, width: 1.6, alpha: a });
  if (f < 0.9) return;
  const ang = t * speed;
  const blades = [];
  for (let k = 0; k < 3; k++) {
    const q = ang + (k * TAU) / 3;
    blades.push([[x, top], [x + Math.cos(q) * 110, top + Math.sin(q) * 110]]);
  }
  ink(ctx, blades, { color: C.ivory, width: 2.6, alpha: a });
  dot(ctx, x, top, 5, C.ivory, a);
}
function green(ctx, I) {
  const { t } = I;
  // The old grey city recedes
  const old = 1 - I.rv('greener', 3);
  if (old > 0) TOWERS.forEach(([x, w, h]) => ink(ctx, rectPts(x - w / 2, GY - h, w, h), { color: C.mist, width: 1.2, alpha: 0.4 * old, glow: 0 }));
  ground(ctx, GY, 0.7, C.green);
  const greener = I.rv('greener', 2);
  const saveW = I.rv('save water', 2);
  const energy = I.rv('reduce energy', 2);
  const reuse = I.rv('reuse materials', 2);
  const resil = I.rv('more resilient', 2) * 0.5 + I.rv('RESILIENT CITIES', 2) * 0.5;
  const future = I.rv('without harming', 3);
  const gb = I.rv('GREEN BUILDINGS', 2);
  const sus = I.rv('SUSTAINABLE DESIGN', 2.5);
  const nz = I.rv('NET ZERO', 2);
  const rwh = I.rv('RAINWATER', 2);
  const ren = I.rv('RENEWABLE', 2);
  // Giant leaf outline in the background
  if (sus > 0) {
    const leaf = [];
    for (let i = 0; i <= 30; i++) {
      const k = i / 30;
      leaf.push([1350 - 520 * k, 700 - 420 * Math.sin(k * Math.PI) * 0.55 - 300 * k]);
    }
    for (let i = 30; i >= 0; i--) {
      const k = i / 30;
      leaf.push([1350 - 520 * k, 700 + 420 * Math.sin(k * Math.PI) * 0.25 - 300 * k]);
    }
    ink(ctx, leaf, { f: sus, color: C.green, width: 2, alpha: 0.3 });
    ink(ctx, [[1350, 700], [830, 400]], { f: sus, color: C.green, width: 1.4, alpha: 0.3 });
  }
  // Green tower
  const bx = 1060;
  const bw = 230;
  const floors = 10;
  const fh = 42;
  const top = GY - floors * fh;
  solid(ctx, rectPts(bx, top, bw, floors * fh), { f: greener, color: C.ivory, fillColor: '#10202a' });
  windows(ctx, bx, top, bw, floors * fh, { cols: 8, rows: floors, alpha: 0.4 * greener, seed: 42, color: C.ivory });
  for (let f = 0; f < floors; f += 2) {
    for (let k = 0; k < 6; k++) {
      const x = bx - 14 + k * 46 + hash(f * 9 + k) * 10;
      const y = GY - f * fh - 6;
      const r = (10 + hash(f + k * 3) * 8) * clamp(greener * 1.5 - f / floors) * (1 + gb * 0.4);
      if (r > 0.5) {
        dot(ctx, x, y, r, C.green, 0.65);
        dot(ctx, x + r * 0.6, y - r * 0.4, r * 0.7, '#a6e3b0', 0.55);
      }
    }
  }
  // Solar panels on the roof
  const panels = [];
  for (let k = 0; k < 5; k++) panels.push([[bx + 10 + k * 44, top - 4], [bx + 30 + k * 44, top - 34], [bx + 62 + k * 44, top - 34], [bx + 42 + k * 44, top - 4], [bx + 10 + k * 44, top - 4]]);
  panels.forEach((p) => fill(ctx, p, '#2a4fa0', energy * 0.8));
  ink(ctx, panels, { f: energy, color: C.cyan, width: 1.4 });
  if (energy > 0) glowDot(ctx, bx + bw / 2, top - 30, 200, C.amber, 0.2 * energy);
  // Wind turbines
  const tf = I.rv('reduce energy', 3);
  [[1520, 470], [1690, 530], [1850, 580]].forEach(([x, tp], i) => turbine(ctx, x, tp, 0.6 + ren * 2.2, t + i, 0.9, tf));
  // Rainwater harvesting (left)
  const rx = 260;
  const roof = [[rx - 150, GY - 150], [rx, GY - 250], [rx + 150, GY - 150]];
  solid(ctx, [[rx - 120, GY], [rx - 120, GY - 150], ...roof.slice(0), [rx + 120, GY - 150], [rx + 120, GY]], { f: saveW, color: C.ivory, fillColor: '#10202a' });
  ink(ctx, [[[rx + 150, GY - 150], [rx + 190, GY - 150], [rx + 190, GY - 140]], [[rx + 190, GY - 140], [rx + 190, GY - 110]]], { f: saveW, color: C.water, width: 2.4 });
  const tank = [[rx + 150, GY], [rx + 150, GY - 110], [rx + 240, GY - 110], [rx + 240, GY]];
  const lvl = clamp(saveW * 0.3 + rwh * 0.6);
  fill(ctx, rectPts(rx + 152, GY - 108 * lvl, 86, 108 * lvl), C.water, 0.55 * saveW);
  ink(ctx, tank, { f: saveW, color: C.water, width: 2 });
  if (saveW > 0) {
    ctx.save();
    ctx.strokeStyle = rgba(C.water, 0.5 * pulse(t, I.at('save water'), I.e, 1, 3));
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i < 60; i++) {
      const x = rx - 200 + hash(i) * 460;
      const y = ((hash(i + 5) * 600 + t * 500) % 600) + GY - 860;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 4, y + 22);
    }
    ctx.stroke();
    ctx.restore();
  }
  // Recycling loop
  if (reuse > 0) {
    const cx = 640;
    const cy = 690;
    for (let k = 0; k < 3; k++) {
      const a0 = t * 0.6 + (k * TAU) / 3;
      const arc = arcPts(cx, cy, 70, 70, a0, a0 + 1.6, 16);
      const [ex, ey] = arc[arc.length - 1];
      const q = a0 + 1.6 + Math.PI / 2;
      ink(ctx, [arc, [[ex, ey], [ex - Math.cos(q - 0.6) * 16, ey - Math.sin(q - 0.6) * 16]], [[ex, ey], [ex - Math.cos(q + 0.6) * 16, ey - Math.sin(q + 0.6) * 16]]], { f: reuse, color: C.green, width: 3 });
    }
  }
  // Sapling: building without harming the future
  if (future > 0) {
    const sx = 860;
    const hh = 150 * future;
    ink(ctx, [[sx, GY], [sx + Math.sin(t) * 3, GY - hh]], { color: C.green, width: 3 });
    for (let k = 1; k < 4; k++) {
      const y = GY - hh * (k / 4);
      const s = 26 * clamp(future * 4 - k);
      if (s > 0) {
        fill(ctx, arcPts(sx - s, y, s, s * 0.45, 0, TAU, 16), C.green, 0.8);
        fill(ctx, arcPts(sx + s, y - 12, s, s * 0.45, 0, TAU, 16), C.green, 0.8);
      }
    }
  }
  // Net zero: energy flowing into the tower
  if (nz > 0) {
    const srcs = [[1520, 470], [1690, 530], [1850, 580]];
    srcs.forEach(([x, y], i) => {
      for (let k = 0; k < 4; k++) {
        const f = (t * 0.35 + k / 4 + i * 0.2) % 1;
        glowDot(ctx, lerp(x, bx + bw, f), lerp(y, top + 60, f), 14, C.amber, nz);
      }
    });
  }
  // Resilient: protective arc over everything
  if (resil > 0) {
    ink(ctx, arcPts(W / 2, GY + 80, 1000, 720, Math.PI, TAU, 80), { f: resil, color: C.green, width: 2.4, alpha: 0.55, glow: 0.35 });
  }
  const prot = I.rv('must also be protected', 2.5);
  if (prot > 0) glowDot(ctx, W / 2, GY, 1000, C.green, 0.16 * prot);
}

// ---------------------------------------------------------------- 13. Digital
function boxEdges(w, d, h, floors) {
  const v = [];
  const e = [];
  for (let f = 0; f <= floors; f++) {
    const y = (f / floors) * h;
    const base = v.length;
    v.push([-w / 2, y, -d / 2], [w / 2, y, -d / 2], [w / 2, y, d / 2], [-w / 2, y, d / 2]);
    e.push([base, base + 1], [base + 1, base + 2], [base + 2, base + 3], [base + 3, base]);
    if (f > 0) for (let k = 0; k < 4; k++) e.push([base - 4 + k, base + k]);
  }
  return { v, e };
}
const MODEL = boxEdges(260, 180, 360, 6);
function digital(ctx, I) {
  const { t } = I;
  const pencil = I.rv('held a pencil', 2.5);
  const cad = I.rv('CAD', 1.6);
  const m3d = I.rv('3D MODELLING', 2);
  const bim = I.rv('BIM', 2);
  const twin = I.rv('DIGITAL TWINS', 2);
  const drones = I.rv('DRONES', 1.6);
  const sensors = I.rv('SENSORS', 1.6);
  const print = I.rv('3D PRINTING', 2);
  const robo = I.rv('ROBOTICS', 2);
  const ai = I.rv('AI.', 2);
  const data = I.rv('DATA', 2);
  // CAD grid
  if (cad > 0) {
    const g = [];
    for (let x = 0; x <= W; x += 40) g.push([[x, 0], [x, H]]);
    for (let y = 0; y <= H; y += 40) g.push([[0, y], [W, y]]);
    ink(ctx, g, { f: cad, color: C.cyan, width: 1, alpha: 0.08, glow: 0, stagger: 0.7 });
  }
  const cx = W / 2 - twin * 260;
  const cy = GY - 20;
  // 2D elevation (pencil → CAD)
  const flat = 1 - m3d;
  if (flat > 0 && pencil > 0) {
    const el = [rectPts(cx - 130, cy - 360, 260, 360)];
    for (let f = 1; f < 6; f++) el.push([[cx - 130, cy - f * 60], [cx + 130, cy - f * 60]]);
    for (let c = 1; c < 4; c++) el.push([[cx - 130 + c * 65, cy], [cx - 130 + c * 65, cy - 360]]);
    if (cad < 1) {
      for (let j = 0; j < 2; j++) {
        const jit = el.map((p) => p.map(([x, y], i) => [x + (hash(i * 7 + j * 31 + p.length) - 0.5) * 6, y + (hash(i * 11 + j * 17) - 0.5) * 6]));
        ink(ctx, jit, { f: pencil, color: '#c8c2b4', width: 1.3, alpha: (1 - cad) * flat * 0.8, glow: 0 });
      }
      // The pencil itself
      const pk = clamp(pencil);
      const px = cx - 130 + 260 * ((t * 0.4) % 1);
      const py = cy - 360 + 360 * pk;
      ink(ctx, [[px, py], [px + 120, py - 120]], { color: C.amber, width: 9, alpha: (1 - cad) * flat * pk });
      ink(ctx, [[px, py], [px + 14, py - 14]], { color: '#3a2a1c', width: 9, alpha: (1 - cad) * flat * pk, glow: 0 });
    }
    ink(ctx, el, { f: cad, color: C.cyan, width: 1.6, alpha: flat });
    if (cad > 0) {
      ink(ctx, [[[cx - 130, cy + 30], [cx + 130, cy + 30]], [[cx - 130, cy + 22], [cx - 130, cy + 38]], [[cx + 130, cy + 22], [cx + 130, cy + 38]], [[cx + 160, cy], [cx + 160, cy - 360]], [[cx + 152, cy], [cx + 168, cy]], [[cx + 152, cy - 360], [cx + 168, cy - 360]]], { f: cad, color: C.amber, width: 1.2, alpha: flat });
      const ux = cx - 200 + Math.sin(t * 0.9) * 260;
      const uy = cy - 200 + Math.cos(t * 0.7) * 140;
      ink(ctx, [[[ux - 24, uy], [ux + 24, uy]], [[ux, uy - 24], [ux, uy + 24]]], { color: C.ivory, width: 1.2, alpha: cad * flat });
    }
  }
  // 3D model
  if (m3d > 0) {
    const ang = (t - I.at('3D MODELLING')) * 0.35;
    const tilt = 0.32;
    const proj = ([x, y, z], explode = 0, floorIdx = 0) => {
      const xr = x * Math.cos(ang) - z * Math.sin(ang);
      const zr = x * Math.sin(ang) + z * Math.cos(ang);
      const yy = y + floorIdx * explode * 46;
      const yr = yy * Math.cos(tilt) - zr * Math.sin(tilt);
      const zz = yy * Math.sin(tilt) + zr * Math.cos(tilt);
      const s = 900 / (900 + zz);
      return [xr * s, -yr * s];
    };
    const explode = bim * (1 - twin);
    const layerCol = [C.cyan, C.amber, C.green, C.cyan, C.amber, C.green, C.cyan];
    const draw = (ox, mode) => {
      if (mode === 'points') {
        MODEL.e.forEach(([a, b], i) => {
          for (let k = 0; k <= 6; k++) {
            const pa = proj(MODEL.v[a]);
            const pb = proj(MODEL.v[b]);
            const x = ox + lerp(pa[0], pb[0], k / 6);
            const y = cy + lerp(pa[1], pb[1], k / 6);
            dot(ctx, x, y, 1.8, C.cyan, twin * (0.5 + 0.5 * Math.sin(t * 3 + i + k)));
          }
        });
        return;
      }
      const edges = MODEL.e.map(([a, b]) => {
        const fa = Math.floor(a / 4);
        const fb = Math.floor(b / 4);
        const pa = proj(MODEL.v[a], explode, fa);
        const pb = proj(MODEL.v[b], explode, fb);
        return [[ox + pa[0], cy + pa[1]], [ox + pb[0], cy + pb[1]]];
      });
      ink(ctx, edges, { f: m3d, color: C.cyan, width: 1.6, stagger: 0.5 });
      if (explode > 0) {
        for (let f = 0; f <= 6; f++) {
          const q = [0, 1, 2, 3].map((k) => proj(MODEL.v[f * 4 + k], explode, f)).map(([x, y]) => [ox + x, cy + y]);
          fill(ctx, [...q, q[0]], layerCol[f], 0.22 * explode);
        }
      }
    };
    draw(cx, 'lines');
    if (twin > 0) {
      draw(cx + 520, 'points');
      for (let k = 0; k < 5; k++) {
        const f = (t * 0.5 + k / 5) % 1;
        glowDot(ctx, lerp(cx + 150, cx + 370, f), cy - 180, 10, C.cyan, twin);
      }
      ink(ctx, [[cx + 150, cy - 180], [cx + 370, cy - 180]], { color: C.cyan, width: 1, alpha: twin * 0.5 });
    }
    // Sensors on the model
    if (sensors > 0) {
      [[0, 60, 90], [130, 180, 0], [-130, 300, -90], [0, 360, 0]].forEach(([x, y, z], i) => {
        const [px, py] = proj([x, y, z], explode, Math.round(y / 60));
        const ph = (t * 0.8 + i * 0.25) % 1;
        ink(ctx, circlePts(cx + px, cy + py, 6 + ph * 50, 24), { color: C.amber, width: 1.4, alpha: sensors * (1 - ph) });
        dot(ctx, cx + px, cy + py, 4, C.amber, sensors);
      });
    }
  }
  // Drones orbiting
  if (drones > 0) {
    for (let d = 0; d < 2; d++) {
      const q = t * 0.6 + d * Math.PI;
      const x = cx + Math.cos(q) * 330;
      const y = cy - 300 + Math.sin(q * 2) * 40 - d * 60;
      ink(ctx, [[[x - 26, y - 10], [x + 26, y + 10]], [[x - 26, y + 10], [x + 26, y - 10]]], { color: C.ivory, width: 2, alpha: drones });
      for (const [rx, ry] of [[-26, -10], [26, 10], [-26, 10], [26, -10]]) ink(ctx, arcPts(x + rx, y + ry - 4, 14, 3, 0, TAU, 12), { color: C.ivory, width: 1.2, alpha: drones });
      ink(ctx, [[[x, y + 6], [x - 60, cy - 40]], [[x, y + 6], [x + 60, cy - 40]]], { color: C.cyan, width: 1, alpha: drones * 0.35, glow: 0 });
    }
  }
  // 3D printer (left)
  if (print > 0) {
    const px = 260;
    ink(ctx, [[[px - 150, GY], [px - 150, GY - 300]], [[px + 150, GY], [px + 150, GY - 300]], [[px - 160, GY - 300], [px + 160, GY - 300]]], { f: print, color: C.mist, width: 2.4 });
    const layers = Math.floor(clamp((t - I.at('3D PRINTING')) / 14) * 14);
    for (let l = 0; l < layers; l++) fill(ctx, rectPts(px - 100, GY - (l + 1) * 12, 200, 10), C.amber, 0.55);
    const nx = px - 100 + 200 * (0.5 + 0.5 * Math.sin(t * 3));
    const ny = GY - (layers + 1) * 12 - 8;
    ink(ctx, [[[nx, GY - 300], [nx, ny]], [[nx - 10, ny], [nx + 10, ny], [nx, ny + 10], [nx - 10, ny]]], { color: C.ivory, width: 2, alpha: print });
    glowDot(ctx, nx, ny + 10, 22, C.amber, print);
  }
  // Robot arm (right)
  if (robo > 0) {
    const rx = 1660;
    const a1 = -1.2 + Math.sin(t * 0.9) * 0.35;
    const a2 = 0.9 + Math.sin(t * 1.3) * 0.4;
    const j1 = [rx + Math.cos(a1) * 170, GY - 60 + Math.sin(a1) * 170];
    const j2 = [j1[0] + Math.cos(a1 + a2) * 140, j1[1] + Math.sin(a1 + a2) * 140];
    solid(ctx, rectPts(rx - 50, GY - 60, 100, 60), { f: robo, color: C.ivory, fillColor: '#1a2236' });
    ink(ctx, [[[rx, GY - 60], j1, j2]], { color: C.amber, width: 10, alpha: robo, glow: 0.2 });
    dot(ctx, j1[0], j1[1], 9, C.ivory, robo);
    ink(ctx, [[[j2[0], j2[1]], [j2[0] - 14, j2[1] + 22]], [[j2[0], j2[1]], [j2[0] + 14, j2[1] + 22]]], { color: C.ivory, width: 3, alpha: robo });
  }
  // AI: neural mesh over everything
  const mesh = ai + data * 0.4;
  if (mesh > 0) {
    const nodes = [];
    for (let i = 0; i < 46; i++) nodes.push([hash(i + 500) * W, 80 + hash(i + 600) * 800]);
    const links = [];
    nodes.forEach((a, i) => nodes.forEach((b, j) => { if (j > i && Math.hypot(a[0] - b[0], a[1] - b[1]) < 260) links.push([a, b, i + j]); }));
    links.forEach(([a, b, s]) => {
      ink(ctx, [a, b], { color: C.cyan, width: 1, alpha: clamp(ai) * 0.22, glow: 0 });
      const f = (t * 0.6 + hash(s)) % 1;
      dot(ctx, lerp(a[0], b[0], f), lerp(a[1], b[1], f), 2, C.cyan, clamp(mesh) * 0.9);
    });
    nodes.forEach(([x, y], i) => {
      glowDot(ctx, x, y, 16, C.cyan, clamp(ai) * (0.4 + 0.4 * Math.sin(t * 2 + i)));
      dot(ctx, x, y, 2.6, C.ivory, clamp(ai));
    });
  }
  // Data streams
  if (data > 0) {
    for (let c = 0; c < 40; c++) {
      const x = hash(c + 900) * W;
      for (let k = 0; k < 8; k++) {
        const y = H - (((t * (120 + hash(c) * 160) + k * 70 + c * 37) % (H + 100)));
        dot(ctx, x, y, 1.8, C.cyan, data * (k / 8));
      }
    }
  }
  ground(ctx, GY, 0.5, C.cyan);
}

// ---------------------------------------------------------------- 14. Future
const FUTURE_TOWERS = [[560, 110, 360, 0.25], [700, 90, 470, -0.2], [830, 130, 560, 0.3], [990, 100, 640, 0], [1130, 120, 500, -0.3], [1260, 90, 400, 0.2]];
function future(ctx, I, opts = {}) {
  const { t } = I;
  const imagine = opts.full ? 1 : I.rv('Imagine', 3);
  glowDot(ctx, W / 2, GY, 1100, C.cyan, 0.12 * imagine);
  ground(ctx, GY, 0.7, C.cyan);
  const monitor = I.rv('monitors itself', 2);
  const brg = I.rv('bridge that tells', 2);
  const road = I.rv('communicates with vehicles', 2);
  const traffic = I.rv('traffic intelligently', 2);
  const byAI = I.rv('designed by AI', 2.5);
  const robots = I.rv('built by robots', 2);
  const printed = I.rv('printed layer', 2);
  const energy = I.rv('more energy than', 2);
  const planet = I.rv('the planet', 2.5) + I.rv('around people', 2) * 0.3;
  const begin = I.rv('next beginning', 3);
  // Organic towers with glowing edges
  FUTURE_TOWERS.forEach(([x, w, h, tw], i) => {
    const k = clamp(imagine * 1.5 - i * 0.08);
    if (k <= 0) return;
    const hh = h * easeOut(k);
    const L = [];
    const R = [];
    for (let s = 0; s <= 12; s++) {
      const q = s / 12;
      const half = (w / 2) * (1 - q * 0.45) * (1 + 0.12 * Math.sin(q * Math.PI * 2 + tw * 4));
      const off = tw * 40 * Math.sin(q * Math.PI);
      L.push([x - half + off, GY - q * hh]);
      R.push([x + half + off, GY - q * hh]);
    }
    const body = [...L, ...R.reverse()];
    fill(ctx, body, vgrad(ctx, GY - hh, GY, '#123048', 0.95, '#0a1424', 0.97), 1);
    ink(ctx, body, { color: i === 3 ? C.gold : C.cyan, width: 1.8 });
    windows(ctx, x - w * 0.3, GY - hh + 20, w * 0.6, hh - 30, { cols: 4, rows: Math.round(hh / 22), alpha: 0.4 * k, seed: 70 + i, color: C.cyan, on: 0.45 });
    dot(ctx, x + tw * 0, GY - hh - 6, 3.5, C.ivory, 0.6 + 0.4 * Math.sin(t * 3 + i));
  });
  // Network between tower tops
  if (imagine > 0.6) {
    const tops = FUTURE_TOWERS.map(([x, , h]) => [x, GY - h - 6]);
    for (let i = 0; i < tops.length - 1; i++) {
      const a = tops[i];
      const b = tops[i + 1];
      const arc = cablePts(a[0], a[1], b[0], b[1], -40, 16);
      ink(ctx, arc, { color: C.cyan, width: 1, alpha: 0.35, glow: 0 });
      const f = (t * 0.5 + i * 0.3) % 1;
      const p = arc[Math.floor(f * 16)];
      glowDot(ctx, p[0], p[1], 10, C.cyan, 0.9);
    }
  }
  // Building scanning itself
  if (monitor > 0) {
    const [x, w, h] = FUTURE_TOWERS[3];
    const y = GY - h * (0.5 + 0.5 * Math.sin(t * 1.2));
    ink(ctx, [[x - w / 2 - 20, y], [x + w / 2 + 20, y]], { color: C.ivory, width: 2, alpha: monitor * 0.9, glow: 0.5 });
  }
  // Smart bridge on the right with an attention pulse
  const BX0 = 1360;
  const BX1 = 1900;
  const BD = 820;
  ink(ctx, [[[BX0, BD], [BX1, BD]], arcPts((BX0 + BX1) / 2, BD, (BX1 - BX0) / 2, 200, Math.PI, TAU, 40)], { f: imagine, color: C.cyan, width: 2 });
  const hang = [];
  for (let x = BX0 + 30; x < BX1; x += 30) {
    const q = (x - (BX0 + BX1) / 2) / ((BX1 - BX0) / 2);
    hang.push([[x, BD - 200 * Math.sqrt(Math.max(0, 1 - q * q))], [x, BD]]);
  }
  ink(ctx, hang, { f: imagine, color: C.cyan, width: 1, alpha: 0.6, glow: 0 });
  if (brg > 0) {
    const ph = (t * 0.8) % 1;
    ink(ctx, circlePts(1700, BD, 10 + ph * 70, 30), { color: C.amber, width: 2, alpha: brg * (1 - ph) });
    glowDot(ctx, 1700, BD, 30, C.amber, brg);
  }
  // Smart road with talking vehicles
  const RY = 1000;
  ink(ctx, [[[0, RY - 30], [W, RY - 30]], [[0, RY + 30], [W, RY + 30]]], { f: imagine, color: C.mist, width: 1.2, alpha: 0.6 });
  const cars = [];
  for (let i = 0; i < 9; i++) {
    const dir = i % 2 ? 1 : -1;
    const sp = traffic > 0 ? 200 : 140 + hash(i) * 120;
    const x = dir > 0 ? ((t * sp + i * 240) % 2200) - 140 : W - (((t * sp + i * 260) % 2200) - 140);
    const y = RY + (dir > 0 ? 12 : -12);
    cars.push([x, y]);
    fill(ctx, rectPts(x - 20, y - 7, 40, 14), '#0a1424', imagine);
    ink(ctx, rectPts(x - 20, y - 7, 40, 14), { color: C.cyan, width: 1, alpha: imagine, glow: 0 });
    glowDot(ctx, x + dir * 20, y, 12, traffic > 0 ? C.green : C.ivory, imagine);
  }
  if (road > 0) {
    for (let i = 0; i < cars.length - 1; i++) {
      const a = cars[i];
      const b = cars[i + 1];
      if (Math.abs(a[0] - b[0]) < 400) ink(ctx, cablePts(a[0], a[1] - 8, b[0], b[1] - 8, -50, 12), { color: C.cyan, width: 1, alpha: road * 0.7, glow: 0.3 });
    }
  }
  // AI-generated wireframe tower + robot
  if (byAI > 0) {
    const x = 420;
    const tw = [];
    for (let s = 0; s < 10; s++) {
      const y0 = GY - s * 40;
      const y1 = GY - (s + 1) * 40;
      const r0 = 60 - s * 3;
      const r1 = 60 - (s + 1) * 3;
      const q0 = s * 0.25;
      const q1 = (s + 1) * 0.25;
      tw.push([[x + Math.cos(q0) * r0, y0], [x + Math.cos(q1) * r1, y1]], [[x - Math.cos(q0) * r0, y0], [x - Math.cos(q1) * r1, y1]], [[x + Math.cos(q0) * r0, y0], [x - Math.cos(q1) * r1, y1]], [[x - r1, y1], [x + r1, y1]]);
    }
    ink(ctx, tw, { f: byAI, color: C.cyan, width: 1.2, stagger: 0.7 });
  }
  if (robots > 0) {
    const rx = 270;
    const a1 = -1.0 + Math.sin(t * 1.1) * 0.3;
    const j1 = [rx + Math.cos(a1) * 140, GY - 40 + Math.sin(a1) * 140];
    const j2 = [j1[0] + Math.cos(a1 + 1.2) * 90, j1[1] + Math.sin(a1 + 1.2) * 90];
    ink(ctx, [[[rx, GY - 40], j1, j2]], { color: C.amber, width: 8, alpha: robots });
    solid(ctx, rectPts(rx - 34, GY - 40, 68, 40), { f: robots, color: C.ivory, fillColor: '#1a2236' });
    glowDot(ctx, j2[0], j2[1], 20, C.amber, robots);
  }
  // Printed house (left, front)
  if (printed > 0) {
    const hx = 140;
    const layers = Math.floor(clamp((t - I.at('printed layer')) / 3.5) * 16);
    for (let l = 0; l < layers; l++) {
      const w = l < 10 ? 160 : 160 - (l - 9) * 22;
      fill(ctx, rectPts(hx - w / 2, GY - (l + 1) * 11, w, 9), C.amber, 0.6);
    }
    const nx = hx + Math.sin(t * 4) * 70;
    ink(ctx, [[nx, GY - 230], [nx, GY - layers * 11 - 18]], { color: C.ivory, width: 2, alpha: printed });
    ink(ctx, [[[hx - 110, GY], [hx - 110, GY - 230]], [[hx + 110, GY], [hx + 110, GY - 230]], [[hx - 120, GY - 230], [hx + 120, GY - 230]]], { color: C.mist, width: 2, alpha: printed });
  }
  // Energy-positive building radiates
  if (energy > 0) {
    const [x, , h] = FUTURE_TOWERS[2];
    for (let k = 0; k < 18; k++) {
      const q = (k / 18) * TAU;
      const f = (t * 0.4 + hash(k)) % 1;
      glowDot(ctx, x + Math.cos(q) * f * 260, GY - h * 0.6 + Math.sin(q) * f * 180, 12, C.amber, energy * (1 - f));
    }
  }
  // People and the planet: trees + earth curve
  if (planet > 0) {
    for (let i = 0; i < 16; i++) {
      const x = 60 + i * 118;
      if (x > 1340 && x < 1380) continue;
      const s = 18 * clamp(planet * 2 - hash(i) * 0.8);
      if (s <= 0) continue;
      ink(ctx, [[x, GY], [x, GY - s * 1.4]], { color: C.green, width: 2, glow: 0 });
      dot(ctx, x, GY - s * 1.8, s, C.green, 0.7);
    }
    ink(ctx, arcPts(W / 2, GY + 2600, 2700, 2600, Math.PI * 1.25, Math.PI * 1.75, 60), { f: clamp(planet), color: C.green, width: 2, alpha: 0.5 });
  }
  if (begin > 0) glowDot(ctx, W / 2, GY, 1200, C.gold, 0.25 * begin);
}

// ---------------------------------------------------------------- Silence
function silence(ctx, I) {
  const { t } = I;
  const order = { FOUNDATION: null, HOME: 'house', SCHOOL: 'school', OFFICE: 'office', ROAD: 'road', BRIDGE: 'bridge', DAM: 'dam', RAILWAY: 'railway', AIRPORT: 'airport', SKYSCRAPER: 'skyscraper', CITY: 'city' };
  const gone = (w) => {
    const k = I.rv('NO ' + w, 0.7);
    // flicker on the way out
    return k > 0 && k < 1 ? (Math.sin(t * 60) > 0 ? 1 - k : 0.15) : 1 - k;
  };
  const appear = I.rv('WITHOUT ME', 1.5);
  const infra = gone('INFRASTRUCTURE.');
  const ground0 = gone('FOUNDATION');
  ground(ctx, GY, 0.6 * appear * ground0, '#9aa3b5');
  ink(ctx, [[[100, GY + 16], [1820, GY + 16]]], { color: '#9aa3b5', width: 3, alpha: 0.5 * appear * ground0 });
  for (const name of ICONS) {
    const key = Object.keys(order).find((k) => order[k] === name);
    const a = appear * (key ? gone(key) : 1) * infra * 0.75;
    drawIcon(ctx, name, { a, lit: 0, color: '#b9bfcc' });
  }
}

// ---------------------------------------------------------------- Voice (dawn) and the montage/finale backdrop
function dawn(ctx, I, k = 1) {
  const g = ctx.createLinearGradient(0, 300, 0, H);
  g.addColorStop(0, rgba('#000000', 0));
  g.addColorStop(0.7, rgba('#6b3f12', 0.35 * k));
  g.addColorStop(1, rgba('#c9862e', 0.35 * k));
  ctx.fillStyle = g;
  ctx.fillRect(0, 300, W, H - 300);
  glowDot(ctx, W / 2, GY + 20, 1000, C.gold, 0.3 * k);
  // Rays
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const q = Math.PI + (i + 0.5) * (Math.PI / 14) + Math.sin(I.t * 0.1 + i) * 0.02;
    const x2 = W / 2 + Math.cos(q) * 1400;
    const y2 = GY + Math.sin(q) * 1400;
    const rg = ctx.createLinearGradient(W / 2, GY, x2, y2);
    rg.addColorStop(0, rgba(C.gold, 0.08 * k));
    rg.addColorStop(1, rgba(C.gold, 0));
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.moveTo(W / 2, GY);
    ctx.lineTo(W / 2 + Math.cos(q - 0.03) * 1400, GY + Math.sin(q - 0.03) * 1400);
    ctx.lineTo(W / 2 + Math.cos(q + 0.03) * 1400, GY + Math.sin(q + 0.03) * 1400);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}

function goldIcons(ctx, I, k) {
  ground(ctx, GY, 0.8 * k, C.gold);
  ICONS.forEach((name, i) => drawIcon(ctx, name, { a: k * clamp(k * 3 - i * 0.12), lit: 0.7, color: C.gold, glowColor: C.warm }));
}

function voice(ctx, I) {
  const k = I.rv('call me a branch', 4);
  dawn(ctx, I, k);
  const beneath = I.rv('beneath your feet', 2);
  if (beneath > 0) {
    const lines = [];
    for (let y = GY + 20; y < H; y += 26) lines.push([[0, y], [W, y]]);
    ink(ctx, lines, { f: beneath, color: C.gold, width: 1, alpha: 0.35, glow: 0.3 });
  }
  goldIcons(ctx, I, I.rv('Around you', 3));
  const above = I.rv('Above you', 2.5);
  if (above > 0) {
    ink(ctx, cablePts(80, 420, 1840, 420, -260, 60), { f: above, color: C.gold, width: 1.6, alpha: 0.5 });
    stars(ctx, I.t, above * 0.6, 90, 400);
  }
  motes(ctx, I.t, k * 0.8, { color: C.gold, n: 50 });
}

function finale(ctx, I) {
  dawn(ctx, I, 0.8);
  goldIcons(ctx, I, 0.75);
  motes(ctx, I.t, 1, { color: C.gold, n: 90 });
}

export const SCENES = {
  prologue, cave, brick, harappa, water: waterScene, fort, monuments, bridge, steel, height, india,
  human, green, digital, future, silence, voice, finale
};

// Keyword → scene, used where the narration recalls an earlier chapter.
export const RECALL = [
  [/\bcave\b/i, 'cave'], [/harappa/i, 'harappa'], [/\bforts?\b/i, 'fort'], [/monuments|history/i, 'monuments'],
  [/\bdams?\b|\bwater\b/i, 'water'], [/bridges?|journey/i, 'bridge'], [/\bsteel\b|kept building/i, 'steel'],
  [/skyscrapers?|present/i, 'height'], [/green buildings?/i, 'green'], [/3D printing|cities|your future/i, 'future'],
  [/drawings|\bAI\b|can it be built/i, 'digital'], [/\bhome\b/i, 'cave'], [/dreams/i, 'human']
];
