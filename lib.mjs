// Drawing helpers shared by every scene. All coordinates are in a 1920×1080 frame.
export const W = 1920;
export const H = 1080;
export const GY = 880; // default ground line

export const C = {
  ivory: '#FBF6EA',
  champagne: '#F1DDB0',
  brass: '#C9A04E',
  gold: '#E8BE62',
  sapphire: '#2F5BD3',
  mist: '#8FA3C7',
  water: '#5DB7E8',
  green: '#7CCB8B',
  cyan: '#58D5E8',
  warm: '#F2B56B',
  amber: '#FFB547',
  stone: '#1A2235',
  ink: '#0A1124'
};

export const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const lerp = (a, b, k) => a + (b - a) * k;
export const easeOut = (x) => 1 - Math.pow(1 - clamp(x), 3);
export const easeInOut = (x) => {
  x = clamp(x);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};
// Rises 0→1 over [a, a+fadeIn], holds, falls back to 0 over [b-fadeOut, b].
export const pulse = (t, a, b, fi = 0.5, fo = 0.5) => Math.min(seg(t, a, a + fi), 1 - seg(t, b - fo, b));

// Deterministic pseudo-random in [0,1) for an integer seed.
export function hash(n) {
  let x = Math.imul((n | 0) ^ 0x9e3779b9, 0x85ebca6b);
  x ^= x >>> 13;
  x = Math.imul(x, 0xc2b2ae35);
  x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function rgba(hex, a = 1) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${clamp(a)})`;
}
export function mixHex(a, b, k) {
  const A = hexToRgb(a);
  const B = hexToRgb(b);
  const c = A.map((v, i) => Math.round(lerp(v, B[i], clamp(k))));
  return '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
}

// ---------- point builders ----------
export const rectPts = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y]];
export function arcPts(cx, cy, rx, ry, a0, a1, n = 32) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const a = a0 + ((a1 - a0) * i) / n;
    out.push([cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]);
  }
  return out;
}
export const circlePts = (cx, cy, r, n = 40) => arcPts(cx, cy, r, r, 0, Math.PI * 2, n);
// Upper half arch springing at y=base, opening upward.
export const archPts = (cx, base, rx, ry, n = 28) => arcPts(cx, base, rx, ry, Math.PI, Math.PI * 2, n);
// Pointed (Indo-Islamic) arch: two circular arcs meeting at the apex, on vertical jambs.
export function pointedArch(cx, base, w, h, n = 12) {
  const spring = base - h * 0.45;
  const hh = h - (base - spring);
  const left = [[cx - w / 2, base]];
  for (let i = 0; i <= n; i++) {
    const a = Math.PI + (Math.PI / 3) * (i / n);
    left.push([cx + w / 2 + w * Math.cos(a), spring + Math.sin(a) * w * (hh / (0.866 * w))]);
  }
  const right = left.map(([x, y]) => [2 * cx - x, y]).reverse();
  return [...left, ...right.slice(1)];
}
export function wavePts(x0, x1, y, amp, len, phase, step = 12) {
  const out = [];
  for (let x = x0; x <= x1; x += step) out.push([x, y + Math.sin(x / len + phase) * amp]);
  return out;
}
// Quadratic sag cable between two points.
export function cablePts(x0, y0, x1, y1, sag, n = 30) {
  const out = [];
  for (let i = 0; i <= n; i++) {
    const k = i / n;
    out.push([lerp(x0, x1, k), lerp(y0, y1, k) + sag * 4 * k * (1 - k)]);
  }
  return out;
}

// ---------- strokes ----------
function pathLen(pts) {
  let L = 0;
  for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
  return L;
}

// Traces the first fraction f of a polyline into the current path.
export function tracePartial(ctx, pts, f = 1) {
  if (pts.length < 2 || f <= 0) return;
  ctx.moveTo(pts[0][0], pts[0][1]);
  if (f >= 1) {
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
    return;
  }
  let left = pathLen(pts) * f;
  for (let i = 1; i < pts.length; i++) {
    const [ax, ay] = pts[i - 1];
    const [bx, by] = pts[i];
    const d = Math.hypot(bx - ax, by - ay);
    if (d >= left) {
      const k = d ? left / d : 0;
      ctx.lineTo(ax + (bx - ax) * k, ay + (by - ay) * k);
      return;
    }
    ctx.lineTo(bx, by);
    left -= d;
  }
}

// Line with a soft halo — the "blueprint ink" look used everywhere.
export function ink(ctx, polys, { f = 1, color = C.champagne, width = 2, alpha = 1, glow = 0.18, stagger = 0.6 } = {}) {
  if (alpha <= 0.002 || f <= 0) return;
  if (!Array.isArray(polys[0][0])) polys = [polys];
  const n = polys.length;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const passes = glow > 0 ? [[width * 4, alpha * glow], [width, alpha]] : [[width, alpha]];
  for (const [w, a] of passes) {
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const s = n > 1 ? (i / (n - 1)) * stagger : 0;
      const fi = n > 1 ? clamp((f - s) / (1 - stagger)) : f;
      tracePartial(ctx, polys[i], fi);
    }
    ctx.strokeStyle = rgba(color, a);
    ctx.lineWidth = w;
    ctx.stroke();
  }
  ctx.restore();
}

export function fill(ctx, pts, style, alpha = 1) {
  if (alpha <= 0.002) return;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  ctx.closePath();
  if (typeof style === 'string' && style[0] === '#') ctx.fillStyle = rgba(style, alpha);
  else {
    ctx.fillStyle = style;
    ctx.globalAlpha *= clamp(alpha);
  }
  ctx.fill();
  ctx.restore();
}

// Filled solid with an outline: the standard way monuments and buildings are drawn.
export function solid(ctx, pts, { f = 1, color = C.champagne, fillColor = C.ink, fillAlpha = 0.85, width = 2, alpha = 1 } = {}) {
  if (f <= 0) return;
  fill(ctx, pts, fillColor, fillAlpha * clamp(f * 1.5 - 0.3) * alpha);
  ink(ctx, pts, { f, color, width, alpha });
}

export function glowDot(ctx, x, y, r, color, alpha = 1) {
  if (alpha <= 0.002 || r <= 0) return;
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.35, rgba(color, alpha * 0.35));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(x - r, y - r, r * 2, r * 2);
}

export function dot(ctx, x, y, r, color, alpha = 1) {
  if (alpha <= 0.002) return;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = rgba(color, alpha);
  ctx.fill();
}

// Grid of lit windows inside a rectangle.
export function windows(ctx, x, y, w, h, { cols, rows, color = C.warm, alpha = 1, seed = 0, on = 0.7, pad = 0.28 }) {
  if (alpha <= 0.01) return;
  const cw = w / cols;
  const rh = h / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const hv = hash(seed * 977 + r * 31 + c);
      if (hv > on) continue;
      ctx.fillStyle = rgba(color, alpha * (0.55 + 0.45 * hash(seed + r * 7 + c * 13)));
      ctx.fillRect(x + c * cw + cw * pad, y + r * rh + rh * pad, cw * (1 - 2 * pad), rh * (1 - 2 * pad));
    }
  }
}

// Horizontal ground line that fades at the edges.
export function ground(ctx, y, alpha = 1, color = C.champagne, f = 1) {
  if (alpha <= 0) return;
  const half = (W / 2) * easeOut(f);
  const g = ctx.createLinearGradient(W / 2 - half, 0, W / 2 + half, 0);
  g.addColorStop(0, rgba(color, 0));
  g.addColorStop(0.2, rgba(color, alpha * 0.7));
  g.addColorStop(0.5, rgba(color, alpha));
  g.addColorStop(0.8, rgba(color, alpha * 0.7));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.fillRect(W / 2 - half, y - 1, half * 2, 2);
  const g2 = ctx.createLinearGradient(0, y, 0, y + 160);
  g2.addColorStop(0, rgba(color, alpha * 0.06));
  g2.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g2;
  ctx.fillRect(W / 2 - half, y, half * 2, 160);
}

// Vertical gradient fill helper for solids.
export function vgrad(ctx, y0, y1, c0, a0, c1, a1) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  g.addColorStop(0, rgba(c0, a0));
  g.addColorStop(1, rgba(c1, a1));
  return g;
}
