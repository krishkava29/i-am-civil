// Renders the film frame by frame with @napi-rs/canvas and pipes raw frames into ffmpeg.
//   node render.mjs                     render the whole film (parallel workers) + mux music
//   node render.mjs --preview 12,40.5   write PNG stills at those timestamps to out/preview/
//   node render.mjs --check             list scene keywords that never match a script line
import { createCanvas, GlobalFonts } from '@napi-rs/canvas';
import { spawn, fork } from 'node:child_process';
import { mkdirSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { cpus } from 'node:os';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { buildTimeline, FPS } from './timeline.mjs';
import { W, H, C, clamp, seg, easeOut, lerp, rgba, mixHex, glowDot, ink, archPts, rectPts } from './lib.mjs';
import { SCENES, RECALL } from './scenes.mjs';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(DIR, 'out');
for (const f of readdirSync(path.join(DIR, 'fonts'))) GlobalFonts.registerFromPath(path.join(DIR, 'fonts', f));

const TL = buildTimeline();
const SECTIONS = TL.sections;
const CUES = TL.cues;

// ---------------------------------------------------------------- per-section keyword lookup
const missing = new Set();
const LINES = {};
for (const s of SECTIONS) LINES[s.id] = [];
for (const c of CUES) {
  const sec = SECTIONS.find((s) => c.start >= s.start - 1e-6 && c.start < s.end - 1e-6);
  if (!sec) continue;
  c.section = sec.id;
  if (c.type === 'card' || c.type === 'finale') c.lines.forEach((l, i) => LINES[sec.id].push({ text: l.text, at: l.at, cue: c, i }));
  if (c.type === 'montage') LINES[sec.id].push({ text: c.text, at: c.start, cue: c, i: 0 });
}
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const reCache = new Map();
function findLine(secId, word) {
  const key = secId + '|' + word;
  if (reCache.has(key)) return reCache.get(key);
  const lead = /^[A-Za-z]/.test(word) ? '(?<![A-Za-z])' : '';
  const strict = new RegExp(lead + esc(word));
  const loose = new RegExp(lead + esc(word), 'i');
  const lines = LINES[secId] || [];
  const hit = lines.find((l) => strict.test(l.text)) || lines.find((l) => loose.test(l.text)) || null;
  if (!hit) missing.add(`${secId}: "${word}"`);
  reCache.set(key, hit);
  return hit;
}

function activeCue(t) {
  // Last cue that has started and not ended.
  let lo = 0;
  let hi = CUES.length - 1;
  let idx = -1;
  while (lo <= hi) {
    const m = (lo + hi) >> 1;
    if (CUES[m].start <= t) {
      idx = m;
      lo = m + 1;
    } else hi = m - 1;
  }
  const c = CUES[idx];
  return c && t < c.end ? c : null;
}
function currentLine(cue, t) {
  if (!cue) return null;
  if (cue.type === 'montage') return cue.text;
  if (!cue.lines) return cue.title;
  let txt = null;
  for (const l of cue.lines) if (l.at <= t) txt = l.text;
  return txt;
}

function makeInfo(sec, t, complete = false) {
  const p = clamp((t - sec.start) / (sec.end - sec.start));
  const cue = activeCue(t);
  const line = currentLine(cue, t);
  const I = {
    t, p, s: sec.start, e: sec.end, cue,
    at: (w) => {
      if (complete) return -1e9;
      const h = findLine(sec.id, w);
      return h ? h.at : Infinity;
    },
    rv: (w, d = 1.6) => easeOut(seg(t, I.at(w), I.at(w) + d)),
    on: (w) => {
      if (!line) return false;
      const h = findLine(sec.id, w);
      return !!h && h.text === line;
    }
  };
  return I;
}

const sectionAt = (t) => {
  let s = SECTIONS[0];
  for (const x of SECTIONS) if (x.start <= t) s = x;
  return s;
};

// ---------------------------------------------------------------- background
const TINT = {
  prologue: ['#02040a', '#0a1630'], cave: ['#03050a', '#151a2a'], brick: ['#05050a', '#1f1720'],
  harappa: ['#03060e', '#10203a'], water: ['#020812', '#0a2542'], fort: ['#04050b', '#171c2d'],
  monuments: ['#05040a', '#1f1a2b'], bridge: ['#030710', '#0e1d36'], steel: ['#04060c', '#161e31'],
  height: ['#02040c', '#0c1834'], india: ['#04050b', '#1d1a2c'], human: ['#07050a', '#24182a'],
  green: ['#020a0a', '#0b2a2a'], digital: ['#01070c', '#06222f'], future: ['#02060e', '#08203a'],
  silence: ['#000000', '#04060a'], voice: ['#06040a', '#26170f'], montage: ['#04040a', '#1d160f'],
  finale: ['#05040a', '#2b1a0c']
};
function background(ctx, t) {
  const s = sectionAt(t);
  const i = SECTIONS.indexOf(s);
  const prev = SECTIONS[i - 1];
  const k = prev ? seg(t, s.start, s.start + 1.6) : 1;
  const [a0, b0] = TINT[prev?.id] || TINT[s.id];
  const [a1, b1] = TINT[s.id];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, mixHex(a0, a1, k));
  g.addColorStop(1, mixHex(b0, b1, k));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  // Blueprint grid (absent in the silence)
  const gridA = s.id === 'silence' ? 0.012 * (1 - k) : 0.03;
  if (gridA > 0) {
    const off = (t * 6) % 80;
    ctx.beginPath();
    for (let x = -off; x < W; x += 80) {
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
    }
    for (let y = -off * 0.5; y < H; y += 80) {
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
    }
    ctx.strokeStyle = rgba(C.mist, gridA);
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}
function vignette(ctx) {
  const g = ctx.createRadialGradient(W / 2, H * 0.48, H * 0.35, W / 2, H * 0.5, H * 1.05);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.72)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
}
function dust(ctx, t, alpha) {
  for (let i = 0; i < 70; i++) {
    const h1 = (Math.sin(i * 127.1) * 43758.5453) % 1;
    const h2 = (Math.sin(i * 311.7) * 12543.123) % 1;
    const x = ((Math.abs(h1) * W + t * (8 + i % 7)) % W);
    const y = H - ((Math.abs(h2) * H + t * (10 + (i % 5) * 4)) % H);
    const a = alpha * (0.25 + 0.25 * Math.sin(t * 0.7 + i));
    ctx.fillStyle = rgba(C.champagne, a);
    ctx.fillRect(x, y, 2, 2);
  }
}

// ---------------------------------------------------------------- scenes layer
function drawScene(ctx, id, I, alpha, push = 0) {
  const fn = SCENES[id];
  if (!fn || alpha <= 0.01) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  if (push) {
    ctx.translate(W / 2, 620);
    ctx.scale(1 + push, 1 + push);
    ctx.translate(-W / 2, -620);
  }
  fn(ctx, I);
  ctx.restore();
}

function recallScene(text) {
  if (!text) return null;
  for (const [re, id] of RECALL) if (re.test(text)) return id;
  return null;
}

function scenesLayer(ctx, t) {
  const s = sectionAt(t);
  const i = SECTIONS.indexOf(s);
  const prev = SECTIONS[i - 1];
  const k = prev ? seg(t, s.start, s.start + 1.4) : 1;
  if (prev && k < 1 && SCENES[prev.id]) drawScene(ctx, prev.id, makeInfo(prev, t), 0.85 * (1 - k), 0.04);
  const cue = activeCue(t);
  if (s.id === 'montage') {
    if (cue?.type === 'montage') {
      const punch = 0.08 * (1 - easeOut(seg(t, cue.start, cue.start + 0.5)));
      const sec = SECTIONS.find((x) => x.id === cue.scene);
      drawScene(ctx, cue.scene, makeInfo(sec, t, true), 0.75, punch);
    } else drawScene(ctx, 'finale', makeInfo(s, t), 0.9 * k);
    return;
  }
  drawScene(ctx, s.id, makeInfo(s, t), 0.9 * k, 0.04 * makeInfo(s, t).p);
  if (s.id === 'voice' && cue?.lines) {
    // The narration recalls earlier chapters: show the one each line names.
    let shown = null;
    let at = 0;
    for (const l of cue.lines) if (l.at <= t) {
      const r = recallScene(l.text);
      if (r) { shown = r; at = l.at; }
    }
    if (shown) {
      const a = 0.42 * easeOut(seg(t, at, at + 0.7)) * (1 - seg(t, cue.end - 0.4, cue.end));
      const sec = SECTIONS.find((x) => x.id === shown);
      drawScene(ctx, shown, makeInfo(sec, t, true), a, 0.02);
    }
  }
}

// ---------------------------------------------------------------- typography
const FONT = {
  caps: (s) => `700 ${s}px Cinzel`,
  capsHeavy: (s) => `900 ${s}px Cinzel`,
  serif: (s) => `italic 400 ${s}px "Playfair Display"`,
  serifBold: (s) => `italic 600 ${s}px "Playfair Display"`,
  sans: (s, w = 600) => `${w} ${s}px "Plus Jakarta Sans"`
};
const isCapsWord = (w) => {
  const core = w.replace(/[^A-Za-z0-9]/g, '');
  return core.length >= 2 && /[A-Z]/.test(core) && core === core.toUpperCase();
};

function gleam(ctx, x0, x1, t0, t, base = C.brass, hi = C.ivory, mid = C.gold) {
  const g = ctx.createLinearGradient(x0, 0, x1, 0);
  const p = ((t - t0) * 0.45) % 2.2 - 0.4;
  const stops = [[0, base], [clamp(p - 0.14), mid], [clamp(p), hi], [clamp(p + 0.14), mid], [1, base]];
  let last = 0;
  for (const [o, c] of stops) {
    last = Math.max(last, o);
    g.addColorStop(last, c);
  }
  return g;
}

function setShadow(ctx, a = 0.9, blur = 26) {
  ctx.shadowColor = `rgba(0,0,0,${a})`;
  ctx.shadowBlur = blur;
  ctx.shadowOffsetY = 2;
}
function noShadow(ctx) {
  ctx.shadowColor = 'rgba(0,0,0,0)';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

// Where each section's text block is centred, keeping words clear of tall artwork.
const TEXT_Y = {
  prologue: 445, cave: 400, brick: 350, harappa: 400, water: 400, fort: 320, monuments: 330, bridge: 330,
  steel: 390, height: 320, india: 320, human: 400, green: 370, digital: 330, future: 330, silence: 445,
  voice: 400, montage: 430
};
const layoutCache = new Map();
function cardLayout(ctx, cue) {
  if (layoutCache.has(cue)) return layoutCache.get(cue);
  const n = cue.lines.length;
  const items = cue.lines.map((l) => {
    const w = l.text.split(/\s+/).length;
    let size;
    if (l.text === 'YES.') size = 280;
    else if (l.caps) size = n === 1 ? (w <= 3 ? 128 : 96) : n === 2 ? 80 : n <= 4 ? 70 : 60;
    else size = n === 1 ? 70 : n <= 3 ? 62 : 54;
    const font = l.caps ? FONT.caps : FONT.serif;
    ctx.font = font(size);
    ctx.letterSpacing = l.caps ? `${size * 0.08}px` : '0px';
    const mw = ctx.measureText(l.text).width;
    if (mw > 1640) size *= 1640 / mw;
    return { ...l, size, font };
  });
  let total = 0;
  items.forEach((it, i) => {
    it.lh = it.size * (it.caps ? 1.28 : 1.42);
    total += it.lh;
  });
  let y = (TEXT_Y[cue.section] ?? 445) - total / 2;
  items.forEach((it) => {
    it.y = y + it.lh * 0.72;
    y += it.lh;
  });
  layoutCache.set(cue, items);
  return items;
}

function drawRichLine(ctx, it, x, y, t, alpha) {
  ctx.textBaseline = 'alphabetic';
  if (it.caps) {
    const k = easeOut(seg(t, it.at, it.at + 1.0));
    ctx.font = it.font(it.size);
    ctx.letterSpacing = `${it.size * lerp(0.3, 0.08, k)}px`;
    const w = ctx.measureText(it.text).width;
    ctx.textAlign = 'left';
    ctx.globalAlpha = alpha;
    setShadow(ctx);
    ctx.fillStyle = gleam(ctx, x - w / 2, x + w / 2, it.at, t);
    ctx.fillText(it.text, x - w / 2, y);
    noShadow(ctx);
    ctx.globalAlpha = 1;
    return;
  }
  // Serif line; upper-case words are picked out in gold.
  const words = it.text.split(' ');
  ctx.letterSpacing = '0px';
  const parts = words.map((wd) => {
    const hi = isCapsWord(wd);
    ctx.font = hi ? FONT.serifBold(it.size) : FONT.serif(it.size);
    return { wd, hi, w: ctx.measureText(wd).width };
  });
  ctx.font = FONT.serif(it.size);
  const space = ctx.measureText(' ').width;
  const total = parts.reduce((s, p) => s + p.w, 0) + space * (parts.length - 1);
  let cx = x - total / 2;
  ctx.textAlign = 'left';
  ctx.globalAlpha = alpha;
  setShadow(ctx);
  for (const p of parts) {
    ctx.font = p.hi ? FONT.serifBold(it.size) : FONT.serif(it.size);
    ctx.fillStyle = p.hi ? gleam(ctx, cx, cx + p.w, it.at, t, C.gold, C.ivory, C.champagne) : C.ivory;
    ctx.fillText(p.wd, cx, y);
    cx += p.w + space;
  }
  noShadow(ctx);
  ctx.globalAlpha = 1;
}

function drawCard(ctx, cue, t) {
  const items = cardLayout(ctx, cue);
  const out = 1 - seg(t, cue.end - 0.42, cue.end);
  items.forEach((it, i) => {
    if (t < it.at) return;
    const k = easeOut(seg(t, it.at, it.at + 0.65));
    const next = items[i + 1];
    const dim = !it.caps && next ? 1 - 0.35 * seg(t, next.at, next.at + 0.5) : 1;
    const a = k * out * dim;
    if (a <= 0.003) return;
    drawRichLine(ctx, it, W / 2, it.y + (1 - k) * 28 - (1 - out) * 10, t, a);
  });
}

function drawChapter(ctx, cue, t) {
  const k = easeOut(seg(t, cue.start, cue.start + 1.1));
  const out = 1 - seg(t, cue.end - 0.6, cue.end);
  const a = k * out;
  const num = cue.label.replace(/\D/g, '');
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  if (num) {
    ctx.font = FONT.capsHeavy(560);
    ctx.letterSpacing = '0px';
    ctx.fillStyle = rgba(C.brass, 0.07 * a);
    ctx.fillText(num.padStart(2, '0'), W / 2, 660 + (1 - k) * 30);
  }
  ctx.font = FONT.sans(28);
  ctx.letterSpacing = `${lerp(24, 12, k)}px`;
  ctx.globalAlpha = a;
  ctx.fillStyle = C.gold;
  setShadow(ctx, 0.8, 16);
  ctx.fillText(cue.label, W / 2, 380);
  let size = 88;
  ctx.font = FONT.caps(size);
  ctx.letterSpacing = `${size * 0.08}px`;
  const mw = ctx.measureText(cue.title).width;
  if (mw > 1600) size *= 1600 / mw;
  const k2 = easeOut(seg(t, cue.start + 0.25, cue.start + 1.4));
  ctx.font = FONT.caps(size);
  ctx.letterSpacing = `${size * lerp(0.25, 0.08, k2)}px`;
  ctx.globalAlpha = k2 * out;
  ctx.fillStyle = gleam(ctx, 200, W - 200, cue.start, t, C.champagne, C.ivory, C.ivory);
  ctx.fillText(cue.title, W / 2, 490);
  noShadow(ctx);
  ctx.globalAlpha = 1;
  const lw = 560 * easeOut(seg(t, cue.start + 0.4, cue.start + 1.6)) * out;
  const g = ctx.createLinearGradient(W / 2 - lw / 2, 0, W / 2 + lw / 2, 0);
  g.addColorStop(0, rgba(C.gold, 0));
  g.addColorStop(0.5, rgba(C.gold, 0.9));
  g.addColorStop(1, rgba(C.gold, 0));
  ctx.fillStyle = g;
  ctx.fillRect(W / 2 - lw / 2, 540, lw, 2);
  glowDot(ctx, W / 2, 541, 60, C.gold, 0.3 * a);
}

function drawTitle(ctx, cue, t) {
  const out = 1 - seg(t, cue.end - 0.8, cue.end);
  const k = easeOut(seg(t, cue.start, cue.start + 3.5));
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = FONT.capsHeavy(170);
  ctx.letterSpacing = `${lerp(70, 26, k)}px`;
  const w = ctx.measureText(cue.title).width;
  ctx.globalAlpha = seg(t, cue.start, cue.start + 2) * out;
  setShadow(ctx, 0.9, 40);
  ctx.fillStyle = gleam(ctx, W / 2 - w / 2, W / 2 + w / 2, cue.start + 0.5, t);
  ctx.fillText(cue.title, W / 2 - w / 2 + 13, 500);
  ctx.textAlign = 'center';
  const [a, b] = cue.subtitle.split(/\s(?=The Story)/);
  ctx.globalAlpha = easeOut(seg(t, cue.start + 2.2, cue.start + 3.4)) * out;
  ctx.font = FONT.serif(54);
  ctx.letterSpacing = '0px';
  ctx.fillStyle = C.champagne;
  ctx.fillText(a, W / 2, 620);
  ctx.globalAlpha = easeOut(seg(t, cue.start + 3.2, cue.start + 4.4)) * out;
  ctx.font = FONT.sans(28, 300);
  ctx.letterSpacing = '10px';
  ctx.fillStyle = C.ivory;
  ctx.fillText((b || '').toUpperCase(), W / 2, 680);
  noShadow(ctx);
  ctx.globalAlpha = 1;
  const lw = 700 * easeOut(seg(t, cue.start + 1, cue.start + 3)) * out;
  ctx.fillStyle = rgba(C.gold, 0.8);
  ctx.fillRect(W / 2 - lw / 2, 548, lw, 2);
}

function drawMontage(ctx, cue, t) {
  const k = easeOut(seg(t, cue.start, cue.start + 0.35));
  const last = cue.end - cue.start > 1;
  const out = last ? 1 - seg(t, cue.end - 0.4, cue.end) : 1;
  let size = 150;
  ctx.font = FONT.capsHeavy(size);
  ctx.letterSpacing = `${size * 0.06}px`;
  const mw = ctx.measureText(cue.text).width;
  if (mw > 1600) size *= 1600 / mw;
  ctx.save();
  ctx.translate(W / 2, 470);
  const s = lerp(1.18, 1, k);
  ctx.scale(s, s);
  ctx.font = FONT.capsHeavy(size);
  ctx.textAlign = 'center';
  ctx.globalAlpha = out;
  setShadow(ctx, 0.95, 36);
  ctx.fillStyle = gleam(ctx, -600, 600, cue.start, t, C.gold, C.ivory, C.champagne);
  ctx.fillText(cue.text, 0, size * 0.35);
  noShadow(ctx);
  ctx.restore();
  // Cut flash
  const fl = 1 - seg(t, cue.start, cue.start + 0.22);
  if (fl > 0) {
    ctx.fillStyle = rgba(C.ivory, 0.16 * fl);
    ctx.fillRect(0, 0, W, H);
  }
}

function emblem(ctx, t, t0) {
  const k = easeOut(seg(t, t0, t0 + 2.5));
  const cx = W / 2;
  const base = 250;
  ink(ctx, [
    [[cx - 150, base], [cx + 150, base]],
    [[cx - 170, base + 12], [cx + 170, base + 12]],
    [[cx - 110, base], ...archPts(cx, base, 110, 120, 30).slice(1)],
    [[cx - 110, base], [cx - 110, base - 6]],
    rectPts(cx - 18, base - 80, 36, 80),
    rectPts(cx - 62, base - 50, 30, 50),
    rectPts(cx + 32, base - 60, 30, 60)
  ], { f: k, color: C.gold, width: 2.4 });
  glowDot(ctx, cx, base - 60, 200, C.gold, 0.25 * k);
}

function drawFinale(ctx, cue, t) {
  emblem(ctx, t, cue.start);
  cue.lines.forEach((l, i) => {
    if (t < l.at) return;
    const k = easeOut(seg(t, l.at, l.at + 1.1));
    const first = i === 0;
    let size = first ? 118 : 46;
    ctx.font = first ? FONT.capsHeavy(size) : FONT.caps(size);
    ctx.letterSpacing = `${size * lerp(0.3, first ? 0.08 : 0.12, k)}px`;
    const y = first ? 430 : 530 + (i - 1) * 74;
    const w = ctx.measureText(l.text).width;
    ctx.textAlign = 'left';
    ctx.globalAlpha = k;
    setShadow(ctx, 0.9, 30);
    ctx.fillStyle = first || i === cue.lines.length - 1 ? gleam(ctx, W / 2 - w / 2, W / 2 + w / 2, l.at, t) : C.champagne;
    ctx.fillText(l.text, W / 2 - w / 2, y + (1 - k) * 20);
    noShadow(ctx);
    ctx.globalAlpha = 1;
  });
}

function textLayer(ctx, t) {
  const cue = activeCue(t);
  if (!cue) return;
  if (cue.type === 'title') drawTitle(ctx, cue, t);
  else if (cue.type === 'chapter') drawChapter(ctx, cue, t);
  else if (cue.type === 'card') drawCard(ctx, cue, t);
  else if (cue.type === 'montage') drawMontage(ctx, cue, t);
  else if (cue.type === 'finale') drawFinale(ctx, cue, t);
}

// Darkens the area behind the text so lines always read over the artwork.
function textBed(ctx, t) {
  const cue = activeCue(t);
  if (!cue || cue.type === 'montage') return;
  const cy = (TEXT_Y[cue.section] ?? 445) * 2;
  const g = ctx.createRadialGradient(W / 2, cy, 50, W / 2, cy, 900);
  g.addColorStop(0, 'rgba(2,4,10,0.62)');
  g.addColorStop(0.5, 'rgba(2,4,10,0.34)');
  g.addColorStop(1, 'rgba(2,4,10,0)');
  ctx.save();
  ctx.translate(0, 0);
  ctx.scale(1, 0.5);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H * 2);
  ctx.restore();
}

// ---------------------------------------------------------------- frame
export function renderFrame(ctx, t) {
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = 'source-over';
  background(ctx, t);
  scenesLayer(ctx, t);
  textBed(ctx, t);
  dust(ctx, t, sectionAt(t).id === 'silence' ? 0.2 : 0.6);
  vignette(ctx);
  textLayer(ctx, t);
  // Accent flashes on strong musical hits
  for (const h of TL.hits) {
    if (h.strength < 0.8 || t < h.t || t > h.t + 0.8) continue;
    ctx.fillStyle = rgba(C.gold, 0.05 * (1 - seg(t, h.t, h.t + 0.8)));
    ctx.fillRect(0, 0, W, H);
  }
  // Fade in from / out to black
  const black = Math.max(1 - seg(t, 0, 2.4), seg(t, TL.duration - 3.2, TL.duration - 0.2));
  if (black > 0) {
    ctx.fillStyle = `rgba(0,0,0,${black})`;
    ctx.fillRect(0, 0, W, H);
  }
}

// ---------------------------------------------------------------- drivers
async function renderRange(f0, f1, file) {
  const canvas = createCanvas(W, H);
  const ctx = canvas.getContext('2d');
  const ff = spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgba', '-s', `${W}x${H}`, '-r', String(FPS), '-i', '-',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '19', '-tune', 'film', '-pix_fmt', 'yuv420p', '-g', String(FPS * 4), file], { stdio: ['pipe', 'inherit', 'inherit'] });
  for (let f = f0; f < f1; f++) {
    renderFrame(ctx, f / FPS);
    const buf = canvas.data();
    if (!ff.stdin.write(Buffer.from(buf))) await new Promise((r) => ff.stdin.once('drain', r));
    if (process.send && (f - f0) % 30 === 0) process.send({ done: f - f0 });
  }
  ff.stdin.end();
  await new Promise((r, j) => ff.on('close', (c) => (c === 0 ? r() : j(new Error('ffmpeg exited ' + c)))));
}

function run(cmd, args) {
  return new Promise((r, j) => {
    const p = spawn(cmd, args, { stdio: 'inherit' });
    p.on('close', (c) => (c === 0 ? r() : j(new Error(`${cmd} exited ${c}`))));
  });
}

async function main() {
  const args = process.argv.slice(2);
  mkdirSync(OUT, { recursive: true });

  if (args[0] === '--check') {
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    for (let t = 0; t < TL.duration; t += 0.5) renderFrame(ctx, t);
    console.log(missing.size ? [...missing].join('\n') : 'all keywords matched');
    return;
  }

  if (args[0] === '--preview') {
    const dir = path.join(OUT, 'preview');
    mkdirSync(dir, { recursive: true });
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d');
    for (const ts of args[1].split(',')) {
      const t = parseFloat(ts);
      renderFrame(ctx, t);
      writeFileSync(path.join(dir, `t${t.toFixed(1).padStart(6, '0')}.png`), canvas.toBuffer('image/png'));
    }
    if (missing.size) console.log('unmatched:', [...missing].join(', '));
    return;
  }

  if (args[0] === '--worker') {
    const [f0, f1, file] = [Number(args[1]), Number(args[2]), args[3]];
    await renderRange(f0, f1, file);
    return;
  }

  // Full render: split frames across workers, then concatenate and add the score.
  const total = Math.round(TL.duration * FPS);
  const start = Number(args.find((a) => a.startsWith('--from='))?.slice(7) || 0) * FPS;
  const end = Number(args.find((a) => a.startsWith('--to='))?.slice(5) || TL.duration) * FPS;
  const n = Math.max(1, Math.min(cpus().length, 8));
  const per = Math.ceil((Math.min(end, total) - start) / n);
  const parts = [];
  const progress = new Array(n).fill(0);
  const t0 = Date.now();
  await Promise.all(Array.from({ length: n }, (_, i) => {
    const f0 = start + i * per;
    const f1 = Math.min(start + (i + 1) * per, Math.min(end, total));
    const file = path.join(OUT, `part${String(i).padStart(2, '0')}.mp4`);
    parts.push(file);
    return new Promise((r, j) => {
      const w = fork(fileURLToPath(import.meta.url), ['--worker', f0, f1, file]);
      w.on('message', (m) => {
        progress[i] = m.done;
        const done = progress.reduce((a, b) => a + b, 0);
        if (i === 0) process.stdout.write(`\r  ${done}/${end - start} frames  ${((Date.now() - t0) / 1000).toFixed(0)}s`);
      });
      w.on('exit', (c) => (c === 0 ? r() : j(new Error('worker failed'))));
    });
  }));
  console.log('\n  frames done');
  writeFileSync(path.join(OUT, 'parts.txt'), parts.map((p) => `file '${p}'`).join('\n'));
  const music = path.join(OUT, 'music.wav');
  const final = path.join(OUT, 'I_AM_CIVIL.mp4');
  const audioArgs = existsSync(music) ? ['-ss', String(start / FPS), '-i', music, '-c:a', 'aac', '-b:a', '192k', '-shortest'] : [];
  await run('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'concat', '-safe', '0', '-i', path.join(OUT, 'parts.txt'), ...audioArgs, '-c:v', 'copy', '-movflags', '+faststart', final]);
  console.log('  wrote', final);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => {
  console.error(e);
  process.exit(1);
});
