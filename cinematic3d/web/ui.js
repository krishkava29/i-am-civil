// 2D cinematic typography drawn over the 3D picture: subtitles, documentary location cards,
// trailer titles and HUD callouts. All functions are pure functions of time.
import { clamp, seg, ease, smooth } from './kit.js';

const GOLD = ['#fff2c4', '#f3c86a', '#b98a2e'];

function fit(g, text, font, maxW) {
  g.font = font;
  return g.measureText(text).width <= maxW;
}
function wrapLines(g, text, maxW) {
  const words = text.split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? cur + ' ' + w : w;
    if (g.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
    } else cur = test;
  }
  if (cur) lines.push(cur);
  return lines;
}
function spaced(g, text, x, y, spacing, align = 'left', mode = 'fill') {
  // canvas letterSpacing is supported in Chromium
  g.letterSpacing = spacing + 'px';
  g.textAlign = align;
  if (mode === 'fill') g.fillText(text, x, y);
  else g.strokeText(text, x, y);
  g.letterSpacing = '0px';
}

export function subtitles(g, shot, I, { W, H, BAR, fade }) {
  const line = I.lines.find((l) => l.sub && I.lt >= l.s - 0.05 && I.lt <= l.e + 0.35);
  if (!line) return;
  const a = clamp(Math.min(seg(I.lt, line.s - 0.05, line.s + 0.15), 1 - seg(I.lt, line.e + 0.1, line.e + 0.35))) * Math.max(fade, 0.6);
  if (a <= 0) return;
  g.save();
  g.globalAlpha = a;
  g.fillStyle = '#ece8df';
  g.textBaseline = 'middle';
  g.textAlign = 'center';
  let size = 34;
  let font = `600 ${size}px Jakarta`;
  let lines = [line.text];
  if (!fit(g, line.text, font, W - 240)) {
    size = 29;
    font = `600 ${size}px Jakarta`;
    g.font = font;
    lines = wrapLines(g, line.text, W - 300);
  }
  g.font = font;
  const cy = H - BAR / 2;
  const lh = size * 1.35;
  lines.forEach((l, k) => g.fillText(l, W / 2, cy + (k - (lines.length - 1) / 2) * lh));
  g.restore();
}

// Documentary location card: gold rule + title + small caps subtitle, lower-left.
export function label(g, lt, { title, sub, at = 0.6, dur = 4.5, x = 110, y = null, H = 804, align = 'left', size = 54 }) {
  const t = lt - at;
  if (t < 0 || t > dur + 0.8) return;
  const a = clamp(Math.min(seg(t, 0, 0.5), 1 - seg(t, dur, dur + 0.8)));
  const k = ease.outExpo(seg(t, 0, 1.2));
  y ??= H - 150;
  g.save();
  g.globalAlpha = a;
  g.shadowColor = 'rgba(0,0,0,0.7)';
  g.shadowBlur = 18;
  const dir = align === 'right' ? -1 : 1;
  g.fillStyle = GOLD[1];
  g.fillRect(align === 'right' ? x - 380 * k : x, y + 18, 380 * k, 2);
  g.font = `700 ${size}px Cinzel`;
  g.fillStyle = '#fbf3df';
  g.textBaseline = 'alphabetic';
  spaced(g, title, x + dir * (1 - k) * -30, y, 6 * k + 2, align);
  if (sub) {
    g.font = '300 22px Jakarta';
    g.fillStyle = 'rgba(255,240,210,0.85)';
    spaced(g, sub.toUpperCase(), x, y + 56, 7, align);
  }
  g.restore();
}

// Trailer title: gold gradient letters that track in from wide spacing, with glow.
export function title(g, lt, { text, at = 0, dur = 3, W = 1920, H = 804, y = null, size = 110, spacingFrom = 60, spacingTo = 14, font = 'Cinzel', weight = 900, out = 0.6, color }) {
  const t = lt - at;
  if (t < 0 || t > dur + out) return;
  const a = clamp(Math.min(seg(t, 0, 0.45), 1 - seg(t, dur, dur + out)));
  const k = ease.outExpo(seg(t, 0, dur + out));
  y ??= H / 2;
  g.save();
  g.globalAlpha = a;
  g.font = `${weight} ${size}px ${font}`;
  g.textBaseline = 'middle';
  const sp = spacingFrom + (spacingTo - spacingFrom) * k;
  const grad = g.createLinearGradient(0, y - size / 2, 0, y + size / 2);
  if (color) {
    grad.addColorStop(0, color);
    grad.addColorStop(1, color);
  } else {
    grad.addColorStop(0, GOLD[0]);
    grad.addColorStop(0.5, GOLD[1]);
    grad.addColorStop(1, GOLD[2]);
  }
  g.shadowColor = color ? color : 'rgba(255,190,90,0.65)';
  g.shadowBlur = 40;
  g.fillStyle = grad;
  spaced(g, text, W / 2 + sp / 2, y, sp, 'center');
  g.shadowBlur = 0;
  spaced(g, text, W / 2 + sp / 2, y, sp, 'center');
  g.restore();
}

// Small spaced caption (e.g. "182 m", "1:2:4"), anywhere.
export function caption(g, lt, { text, at = 0, dur = 3, x, y, size = 26, color = '#dff8ff', align = 'center', weight = 600, font = 'Jakarta', spacing = 6, glow = 'rgba(80,220,255,0.8)' }) {
  const t = lt - at;
  if (t < 0 || t > dur + 0.5) return;
  const a = clamp(Math.min(seg(t, 0, 0.3), 1 - seg(t, dur, dur + 0.5)));
  g.save();
  g.globalAlpha = a;
  g.font = `${weight} ${size}px ${font}`;
  g.fillStyle = color;
  g.textBaseline = 'middle';
  g.shadowColor = glow;
  g.shadowBlur = 16;
  spaced(g, text, x, y, spacing, align);
  g.restore();
}

// HUD bracket box around a screen-space point.
export function bracket(g, x, y, w, h, a = 1, color = 'rgba(110,240,255,0.95)') {
  if (a <= 0) return;
  const c = Math.min(w, h) * 0.22;
  g.save();
  g.globalAlpha = a;
  g.strokeStyle = color;
  g.lineWidth = 2.5;
  g.shadowColor = color;
  g.shadowBlur = 12;
  g.beginPath();
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const px = x + sx * w / 2;
    const py = y + sy * h / 2;
    g.moveTo(px, py - sy * c);
    g.lineTo(px, py);
    g.lineTo(px - sx * c, py);
  }
  g.stroke();
  g.restore();
}

export { smooth, seg, ease, clamp, GOLD, spaced, wrapLines };
