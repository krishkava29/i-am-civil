// Shared toolkit for every scene: maths, procedural textures, sky, water, terrain,
// particles, 3D text and a library of parametric builders (temples, cities, cranes, people...).
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { Water } from 'three/addons/objects/Water.js';
import { SimplexNoise } from 'three/addons/math/SimplexNoise.js';
import { TTFLoader } from 'three/addons/loaders/TTFLoader.js';
import { Font } from 'three/addons/loaders/FontLoader.js';
import { TextGeometry } from 'three/addons/geometries/TextGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export { THREE, mergeGeometries };

// ------------------------------------------------------------------ maths
export const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const lerp = (a, b, k) => a + (b - a) * k;
export const seg = (t, a, b) => clamp((t - a) / (b - a));
export const smooth = (t, a, b) => {
  const x = seg(t, a, b);
  return x * x * (3 - 2 * x);
};
export const ease = {
  inOut: (x) => (x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2),
  out: (x) => 1 - Math.pow(1 - x, 3),
  in: (x) => x * x * x,
  outExpo: (x) => (x >= 1 ? 1 : 1 - Math.pow(2, -10 * x)),
  outBack: (x) => 1 + 2.70158 * Math.pow(x - 1, 3) + 1.70158 * Math.pow(x - 1, 2),
  inOutSine: (x) => -(Math.cos(Math.PI * x) - 1) / 2
};
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const simplex = new SimplexNoise({ random: rng(42) });
export const noise2 = (x, y) => simplex.noise(x, y);
export const noise3 = (x, y, z) => simplex.noise3d(x, y, z);
export function fbm(x, y, oct = 5, lac = 2, gain = 0.5) {
  let s = 0;
  let a = 1;
  let f = 1;
  let n = 0;
  for (let i = 0; i < oct; i++) {
    s += a * simplex.noise(x * f, y * f);
    n += a;
    a *= gain;
    f *= lac;
  }
  return s / n;
}
export const ridge = (x, y, oct = 5) => {
  let s = 0;
  let a = 0.5;
  let f = 1;
  for (let i = 0; i < oct; i++) {
    s += a * (1 - Math.abs(simplex.noise(x * f, y * f)));
    a *= 0.5;
    f *= 2.03;
  }
  return s;
};
export const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

// Smooth camera rig: a spline for position and one for the look target.
export function rig(points, targets, { tension = 0.5 } = {}) {
  const P = new THREE.CatmullRomCurve3(points.map((p) => v3(...p)), false, 'catmullrom', tension);
  const T = new THREE.CatmullRomCurve3(targets.map((p) => v3(...p)), false, 'catmullrom', tension);
  return (camera, u) => {
    u = clamp(u);
    camera.position.copy(P.getPoint(u));
    camera.lookAt(T.getPoint(u));
  };
}
// Subtle handheld shake for a documentary feel.
export function shake(camera, t, amt = 0.002, freq = 1) {
  camera.rotation.x += noise2(t * 0.7 * freq, 3.1) * amt;
  camera.rotation.y += noise2(t * 0.6 * freq, 7.7) * amt;
  camera.rotation.z += noise2(t * 0.5 * freq, 1.3) * amt * 0.6;
}

// ------------------------------------------------------------------ procedural textures
export function canvasTex(w, h, draw, { repeat = [1, 1], srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  draw(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(...repeat);
  t.anisotropy = 4;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
function speckle(g, w, h, n, alpha, r = rng(9)) {
  for (let i = 0; i < n; i++) {
    const v = Math.floor(r() * 255);
    g.fillStyle = `rgba(${v},${v},${v},${alpha * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
  }
}
export function brickTex({ base = '#9a4f2c', mortar = '#6b5a48', rows = 16, cols = 4, repeat = [1, 1], seed = 3 } = {}) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, w, h);
    const bh = h / rows;
    const bw = w / cols;
    const c = new THREE.Color(base);
    for (let y = 0; y < rows; y++) {
      for (let x = -1; x < cols + 1; x++) {
        const off = y % 2 ? bw / 2 : 0;
        const k = 0.75 + r() * 0.45;
        g.fillStyle = `rgb(${(c.r * 255 * k) | 0},${(c.g * 255 * k) | 0},${(c.b * 255 * k) | 0})`;
        g.fillRect(x * bw + off + 3, y * bh + 3, bw - 6, bh - 6);
      }
    }
    speckle(g, w, h, 5000, 0.25, r);
  }, { repeat });
}
export function stoneTex({ base = '#8a8378', dark = '#4c473f', repeat = [1, 1], seed = 5, blocks = true } = {}) {
  const r = rng(seed);
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = dark;
    g.fillRect(0, 0, w, h);
    const c = new THREE.Color(base);
    if (blocks) {
      let y = 0;
      while (y < h) {
        const bh = 40 + r() * 50;
        let x = -r() * 80;
        while (x < w) {
          const bw = 60 + r() * 110;
          const k = 0.7 + r() * 0.5;
          g.fillStyle = `rgb(${(c.r * 255 * k) | 0},${(c.g * 255 * k) | 0},${(c.b * 255 * k) | 0})`;
          g.fillRect(x + 2, y + 2, bw - 4, bh - 4);
          x += bw;
        }
        y += bh;
      }
    } else {
      g.fillStyle = base;
      g.fillRect(0, 0, w, h);
    }
    for (let i = 0; i < 30000; i++) {
      const v = 80 + Math.floor(r() * 120);
      g.fillStyle = `rgba(${v},${v * 0.97},${v * 0.92},${0.12 * r()})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
    }
  }, { repeat });
}
export function noiseTex({ size = 256, scale = 8, repeat = [1, 1], lo = 0.6, hi = 1.0, tint = [1, 1, 1] } = {}) {
  return canvasTex(size, size, (g, w, h) => {
    const img = g.createImageData(w, h);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        // tileable via 4D torus trick approximated with 3D noise on a cylinder
        const a = (x / w) * Math.PI * 2;
        const n = fbm(Math.cos(a) * scale / 6.28 + 10, y / h * scale, 4) * 0.5 + 0.5;
        const v = lo + (hi - lo) * n;
        const i = (y * w + x) * 4;
        img.data[i] = 255 * v * tint[0];
        img.data[i + 1] = 255 * v * tint[1];
        img.data[i + 2] = 255 * v * tint[2];
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { repeat });
}
export function waterNormals() {
  // Tileable normal map from summed sines for the Water shader.
  return canvasTex(256, 256, (g, w, h) => {
    const img = g.createImageData(w, h);
    const r = rng(11);
    const waves = Array.from({ length: 14 }, () => ({
      kx: Math.round((r() - 0.5) * 16), ky: Math.round((r() - 0.5) * 16), p: r() * 6.28, a: 0.3 + r()
    }));
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        let dx = 0;
        let dy = 0;
        for (const wv of waves) {
          const ph = (wv.kx * x / w + wv.ky * y / h) * Math.PI * 2 + wv.p;
          dx += wv.a * wv.kx * Math.cos(ph) * 0.05;
          dy += wv.a * wv.ky * Math.cos(ph) * 0.05;
        }
        const n = v3(-dx, -dy, 1).normalize();
        const i = (y * w + x) * 4;
        img.data[i] = (n.x * 0.5 + 0.5) * 255;
        img.data[i + 1] = (n.y * 0.5 + 0.5) * 255;
        img.data[i + 2] = (n.z * 0.5 + 0.5) * 255;
        img.data[i + 3] = 255;
      }
    }
    g.putImageData(img, 0, 0);
  }, { srgb: false });
}
export function glowSprite(color = '#ffffff', soft = 0.5) {
  return canvasTex(128, 128, (g, w) => {
    const gr = g.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
    gr.addColorStop(0, color);
    gr.addColorStop(soft, color + '55');
    gr.addColorStop(1, color + '00');
    g.fillStyle = gr;
    g.fillRect(0, 0, w, w);
  });
}

// ------------------------------------------------------------------ environment
export function sunDir(elevationDeg, azimuthDeg) {
  const phi = THREE.MathUtils.degToRad(90 - elevationDeg);
  const theta = THREE.MathUtils.degToRad(azimuthDeg);
  return new THREE.Vector3().setFromSphericalCoords(1, phi, theta);
}
// Physical sky dome + matching sun light + image-based lighting from the sky.
export function sky(env, { elevation = 10, azimuth = 180, turbidity = 6, rayleigh = 2, mie = 0.005, mieG = 0.8, sun = 3, sunColor = 0xffe2c0, shadow = 120, envIntensity = 1, exposure } = {}) {
  const { scene, renderer } = env;
  const s = new Sky();
  s.scale.setScalar(45000);
  const u = s.material.uniforms;
  u.turbidity.value = turbidity;
  u.rayleigh.value = rayleigh;
  u.mieCoefficient.value = mie;
  u.mieDirectionalG.value = mieG;
  const dir = sunDir(elevation, azimuth);
  u.sunPosition.value.copy(dir);
  scene.add(s);
  // IBL from the sky
  const pm = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  const s2 = new Sky();
  s2.scale.setScalar(1000);
  Object.assign(s2.material.uniforms.sunPosition.value, dir);
  s2.material.uniforms.turbidity.value = turbidity;
  s2.material.uniforms.rayleigh.value = rayleigh;
  s2.material.uniforms.mieCoefficient.value = mie;
  s2.material.uniforms.mieDirectionalG.value = mieG;
  skyScene.add(s2);
  const rt = pm.fromScene(skyScene, 0, 0.1, 2000);
  scene.environment = rt.texture;
  scene.environmentIntensity = envIntensity;
  pm.dispose();
  const light = new THREE.DirectionalLight(sunColor, sun);
  light.position.copy(dir).multiplyScalar(400);
  if (shadow) {
    light.castShadow = true;
    light.shadow.mapSize.set(2048, 2048);
    const c = light.shadow.camera;
    c.left = c.bottom = -shadow;
    c.right = c.top = shadow;
    c.near = 1;
    c.far = 1200;
    light.shadow.bias = -0.0004;
    light.shadow.normalBias = 0.6;
  }
  scene.add(light);
  scene.add(light.target);
  return { sky: s, light, dir, envRT: rt };
}
export function studioEnv(env, intensity = 1) {
  const pm = new THREE.PMREMGenerator(env.renderer);
  const rt = pm.fromScene(new RoomEnvironment(), 0.04);
  env.scene.environment = rt.texture;
  env.scene.environmentIntensity = intensity;
  pm.dispose();
  return rt;
}
let _waterNormals;
export function ocean(env, { size = 20000, color = 0x0b2a3a, sunColor = 0xffffff, dir = v3(0.7, 0.4, 0), distortion = 3.7, y = 0, res = 512 } = {}) {
  _waterNormals ||= waterNormals();
  const w = new Water(new THREE.PlaneGeometry(size, size), {
    textureWidth: res, textureHeight: res, waterNormals: _waterNormals,
    sunDirection: dir.clone().normalize(), sunColor, waterColor: color, distortionScale: distortion, fog: !!env.scene.fog
  });
  w.rotation.x = -Math.PI / 2;
  w.position.y = y;
  env.scene.add(w);
  return { mesh: w, tick: (t) => { w.material.uniforms.time.value = t * 0.6; } };
}
// Heightfield terrain with slope/height based vertex colours.
export function terrain({ size = 800, seg = 200, height = (x, z) => 0, colors, center = [0, 0] } = {}) {
  const g = new THREE.PlaneGeometry(size, size, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + center[0];
    const z = p.getZ(i) + center[1];
    p.setY(i, height(x, z));
    p.setX(i, x);
    p.setZ(i, z);
  }
  g.computeVertexNormals();
  const col = new Float32Array(p.count * 3);
  const n = g.attributes.normal;
  const c = new THREE.Color();
  const pal = { rock: '#5f574d', dirt: '#6d5a40', grass: '#4a5a2c', snow: '#f2f5fa', ...colors };
  const C = Object.fromEntries(Object.entries(pal).map(([k, v]) => [k, new THREE.Color(v)]));
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i);
    const slope = 1 - n.getY(i);
    const x = p.getX(i);
    const z = p.getZ(i);
    const jitter = fbm(x * 0.02, z * 0.02, 3) * 0.5;
    if (pal.fn) pal.fn(c, y, slope, x, z, jitter, C);
    else {
      c.copy(C.grass).lerp(C.dirt, clamp(slope * 2.5 + jitter));
      c.lerp(C.rock, clamp((slope - 0.25) * 3 + jitter));
    }
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, flatShading: false }));
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}

// ------------------------------------------------------------------ particles
export function particles({ count = 2000, box = [200, 100, 200], center = [0, 50, 0], size = 1, color = '#ffffff', opacity = 0.8, additive = true, seed = 1, sprite } = {}) {
  const r = rng(seed);
  const pos = new Float32Array(count * 3);
  const base = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    base[i * 3] = (r() - 0.5) * box[0];
    base[i * 3 + 1] = (r() - 0.5) * box[1];
    base[i * 3 + 2] = (r() - 0.5) * box[2];
  }
  pos.set(base);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const m = new THREE.PointsMaterial({
    size, map: sprite || glowSprite(color), transparent: true, opacity, depthWrite: false,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, sizeAttenuation: true, color: 0xffffff
  });
  const pts = new THREE.Points(g, m);
  pts.position.set(...center);
  pts.frustumCulled = false;
  // motion: fn(i, t, base) -> writes into out [x,y,z]
  pts.userData.animate = (t, fn) => {
    const o = [0, 0, 0];
    for (let i = 0; i < count; i++) {
      fn(i, t, base[i * 3], base[i * 3 + 1], base[i * 3 + 2], o);
      pos[i * 3] = o[0];
      pos[i * 3 + 1] = o[1];
      pos[i * 3 + 2] = o[2];
    }
    g.attributes.position.needsUpdate = true;
  };
  return pts;
}
export const wrap = (v, size) => ((((v + size / 2) % size) + size) % size) - size / 2;

// ------------------------------------------------------------------ 3D text
let fontPromise = {};
export function loadFont(file = 'Cinzel-900.ttf') {
  fontPromise[file] ||= new Promise((res, rej) => new TTFLoader().load('/fonts/' + file, (json) => res(new Font(json)), undefined, rej));
  return fontPromise[file];
}
export function text3d(font, str, { size = 10, depth = 2, bevel = 0.3, curve = 6, letterSpacing = 0 } = {}) {
  let geo;
  if (!letterSpacing) {
    geo = new TextGeometry(str, { font, size, depth, curveSegments: curve, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 3 });
  } else {
    const parts = [];
    let x = 0;
    for (const ch of str) {
      if (ch === ' ') {
        x += size * 0.45 + letterSpacing;
        continue;
      }
      const g = new TextGeometry(ch, { font, size, depth, curveSegments: curve, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel * 0.7, bevelSegments: 3 });
      g.computeBoundingBox();
      g.translate(x - g.boundingBox.min.x, 0, 0);
      x += g.boundingBox.max.x - g.boundingBox.min.x + letterSpacing;
      parts.push(g);
    }
    geo = mergeGeometries(parts);
  }
  geo.computeBoundingBox();
  const b = geo.boundingBox;
  geo.translate(-(b.max.x + b.min.x) / 2, -(b.max.y + b.min.y) / 2, -(b.max.z + b.min.z) / 2);
  return geo;
}
export function goldMaterial(opts = {}) {
  return new THREE.MeshStandardMaterial({ color: 0xffc56b, metalness: 1, roughness: 0.22, envMapIntensity: 1.4, ...opts });
}
export function chromeMaterial(opts = {}) {
  return new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: 0.12, envMapIntensity: 1.5, ...opts });
}

// ------------------------------------------------------------------ builders
export function box(w, h, d, mat, x = 0, y = 0, z = 0, cast = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
export function shadowAll(obj, cast = true, receive = true) {
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = cast;
      o.receiveShadow = receive;
    }
  });
  return obj;
}
// A ribbed amalaka disc crowning a Nagara temple.
export function amalaka(radius, height, mat, ribs = 28) {
  const g = new THREE.CylinderGeometry(radius, radius, height, ribs * 4, 6);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i);
    const z = p.getZ(i);
    const y = p.getY(i) / height;
    const a = Math.atan2(z, x);
    const bulge = Math.cos(y * Math.PI) * 0.35 + 0.65;
    const rib = 1 + 0.08 * Math.max(0, Math.cos(a * ribs));
    p.setX(i, x * bulge * rib);
    p.setZ(i, z * bulge * rib);
  }
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}
export function kalasha(h, mat) {
  const pts = [[0, 0], [0.25, 0], [0.32, 0.12], [0.22, 0.3], [0.38, 0.45], [0.3, 0.62], [0.12, 0.7], [0.14, 0.78], [0.06, 0.95], [0, 1]]
    .map(([x, y]) => new THREE.Vector2(x * h, y * h));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, 24), mat);
}
// Nagara / Rekha-deula style curvilinear spire built from stacked, projected (ratha) layers.
// profile(k) gives the half-width at normalised height k.
export function shikhara({ height = 40, base = 12, layers = 26, mat, capMat, profile, rathas = 2 } = {}) {
  const grp = new THREE.Group();
  const prof = profile || ((k) => base * (1 - 0.62 * Math.pow(k, 1.6)));
  const geos = [];
  const lh = height / layers;
  for (let i = 0; i < layers; i++) {
    const k = i / layers;
    const w = prof(k);
    const step = i % 3 === 2 ? 1.04 : 1; // a ridge every third course
    const y = i * lh + lh / 2;
    geos.push(new THREE.BoxGeometry(w * 2 * step, lh * 0.96, w * 2 * step).translate(0, y, 0));
    for (let r = 1; r <= rathas; r++) {
      const pw = w * (1 - r * 0.3);
      const out = w + (w * 0.09) * (rathas - r + 1);
      geos.push(new THREE.BoxGeometry(pw * 2, lh * 0.96, out * 2).translate(0, y, 0));
      geos.push(new THREE.BoxGeometry(out * 2, lh * 0.96, pw * 2).translate(0, y, 0));
    }
  }
  const body = new THREE.Mesh(mergeGeometries(geos), mat);
  grp.add(body);
  const topW = prof(1);
  const am = amalaka(topW * 1.35, topW * 0.9, capMat || mat);
  am.position.y = height + topW * 0.4;
  grp.add(am);
  const k = kalasha(topW * 1.6, capMat || mat);
  k.position.y = height + topW * 0.85;
  grp.add(k);
  shadowAll(grp);
  grp.userData.top = height + topW * 0.85 + topW * 1.6;
  return grp;
}
// Pyramidal pidha-deula (stepped roof) used for mandapas.
export function pidha({ base = 14, tiers = 7, tierH = 2.2, mat, capMat } = {}) {
  const grp = new THREE.Group();
  const geos = [];
  for (let i = 0; i < tiers; i++) {
    const w = base * (1 - i / (tiers + 1.5));
    geos.push(new THREE.BoxGeometry(w, tierH * 0.55, w).translate(0, i * tierH + tierH * 0.275, 0));
    geos.push(new THREE.BoxGeometry(w * 0.9, tierH * 0.45, w * 0.9).translate(0, i * tierH + tierH * 0.775, 0));
  }
  grp.add(new THREE.Mesh(mergeGeometries(geos), mat));
  const topW = base * (1 - tiers / (tiers + 1.5));
  const am = amalaka(topW * 0.7, topW * 0.5, capMat || mat);
  am.position.y = tiers * tierH + topW * 0.2;
  grp.add(am);
  const k = kalasha(topW * 0.9, capMat || mat);
  k.position.y = tiers * tierH + topW * 0.45;
  grp.add(k);
  shadowAll(grp);
  return grp;
}

// Material whose windows are generated from world position: lit windows glow at night.
export function buildingMaterial({ color = 0x2a3240, lit = 0xffc98a, litRatio = 0.45, floorH = 3.6, bayW = 3.0, emissive = 2.2, seed = 1, glass = 0x0d1824, roughness = 0.6, metalness = 0.2 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
  m.userData.uniforms = { uLit: { value: litRatio }, uGlow: { value: emissive }, uTime: { value: 0 } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.uniforms, {
      uLitCol: { value: new THREE.Color(lit) }, uGlass: { value: new THREE.Color(glass) },
      uFloor: { value: floorH }, uBay: { value: bayW }, uSeed: { value: seed }
    });
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWPos;\nvarying vec3 vWNorm;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvec4 wp4 = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nwp4 = instanceMatrix * wp4;\n#endif\nwp4 = modelMatrix * wp4;\nvWPos = wp4.xyz;\nvWNorm = normalize(mat3(modelMatrix) * objectNormal);');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
varying vec3 vWPos; varying vec3 vWNorm;
uniform float uLit, uGlow, uFloor, uBay, uSeed, uTime; uniform vec3 uLitCol, uGlass;
float h21(vec2 p){ p = fract(p*vec2(123.34, 456.21)+uSeed); p += dot(p, p+45.32); return fract(p.x*p.y); }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
{
  vec3 n = abs(vWNorm);
  float side = step(n.y, 0.5);
  float u = n.x > n.z ? vWPos.z : vWPos.x;
  float v = vWPos.y;
  vec2 cell = vec2(floor(u/uBay), floor(v/uFloor));
  vec2 f = vec2(fract(u/uBay), fract(v/uFloor));
  float win = step(0.14, f.x)*step(f.x, 0.86)*step(0.22, f.y)*step(f.y, 0.82)*side;
  float rnd = h21(cell + floor(vWPos.xz/40.0)*7.0);
  float on = step(1.0-uLit, rnd);
  vec3 lc = uLitCol * (0.6 + 0.8*h21(cell*1.7));
  diffuseColor.rgb = mix(diffuseColor.rgb, uGlass, win*0.85);
  totalEmissiveRadiance += win*on*lc*uGlow;
}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n');
  };
  m.customProgramCacheKey = () => 'bld' + seed;
  return m;
}
// Instanced block city. Returns the instanced mesh; heights drawn from fn(x,z).
export function city({ count = 600, area = [600, 600], center = [0, 0], minH = 8, maxH = 90, footprint = [10, 24], mat, seed = 2, avoid = () => false, heightFn } = {}) {
  const r = rng(seed);
  const geo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  const im = new THREE.InstancedMesh(geo, mat || buildingMaterial({ seed }), count);
  const m4 = new THREE.Matrix4();
  let n = 0;
  let tries = 0;
  while (n < count && tries < count * 20) {
    tries++;
    const x = center[0] + (r() - 0.5) * area[0];
    const z = center[1] + (r() - 0.5) * area[1];
    if (avoid(x, z)) continue;
    const w = footprint[0] + r() * (footprint[1] - footprint[0]);
    const d = footprint[0] + r() * (footprint[1] - footprint[0]);
    const hh = heightFn ? heightFn(x, z, r) : minH + Math.pow(r(), 2.2) * (maxH - minH);
    m4.makeScale(w, hh, d);
    m4.setPosition(x, 0, z);
    im.setMatrixAt(n++, m4);
  }
  im.count = n;
  im.castShadow = true;
  im.receiveShadow = true;
  return im;
}
// Streams of head/tail lights along a curve (bloom turns them into light trails).
export function trafficStream(curve, { count = 120, color = 0xffeedd, size = 0.5, speed = 0.02, offset = 0, seed = 4, intensity = 6 } = {}) {
  const r = rng(seed);
  const geo = new THREE.SphereGeometry(size, 6, 4);
  geo.scale(1, 0.6, 2.4);
  const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(intensity) });
  const im = new THREE.InstancedMesh(geo, mat, count);
  const phase = Array.from({ length: count }, () => r());
  const lane = Array.from({ length: count }, () => (r() < 0.5 ? -1 : 1) * (0.6 + r() * 1.4));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const p = v3();
  const tan = v3();
  const side = v3();
  const up = v3(0, 1, 0);
  im.frustumCulled = false;
  im.userData.tick = (t) => {
    for (let i = 0; i < count; i++) {
      const u = (phase[i] + t * speed * (0.8 + phase[i] * 0.4)) % 1;
      curve.getPointAt(u, p);
      curve.getTangentAt(u, tan);
      side.crossVectors(tan, up).normalize().multiplyScalar(lane[i] + offset);
      p.add(side);
      q.setFromUnitVectors(v3(0, 0, 1), tan);
      m4.compose(p, q, v3(1, 1, 1));
      im.setMatrixAt(i, m4);
    }
    im.instanceMatrix.needsUpdate = true;
  };
  return im;
}
// Tower crane (mast + jib + counter-jib + hook), ~h tall.
export function crane({ h = 60, jib = 45, color = 0xf2b51d, mat } = {}) {
  const g = new THREE.Group();
  const m = mat || new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.6 });
  // lattice mast: four chords + diagonals
  const s = 2;
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) g.add(box(0.25, h, 0.25, m, x * s / 2, h / 2, z * s / 2));
  for (let y = 0; y < h; y += 2.5) {
    const d1 = box(0.12, 3.2, 0.12, m, 0, y + 1.25, s / 2);
    d1.rotation.z = 0.68;
    const d2 = box(0.12, 3.2, 0.12, m, 0, y + 1.25, -s / 2);
    d2.rotation.z = -0.68;
    const d3 = box(0.12, 3.2, 0.12, m, s / 2, y + 1.25, 0);
    d3.rotation.x = 0.68;
    const d4 = box(0.12, 3.2, 0.12, m, -s / 2, y + 1.25, 0);
    d4.rotation.x = -0.68;
    g.add(d1, d2, d3, d4);
  }
  const top = new THREE.Group();
  top.position.y = h;
  top.add(box(jib, 1.4, 1.4, m, jib / 2 - 2, 0.7, 0));
  top.add(box(14, 1.2, 1.4, m, -9, 0.6, 0));
  top.add(box(4, 3, 2.4, dark, -13, -0.8, 0)); // counterweight
  top.add(box(2.4, 2.4, 2.4, dark, 1.5, -1.0, 1.5)); // cab
  const apex = box(0.4, 8, 0.4, m, 0, 4, 0);
  top.add(apex);
  const trolley = new THREE.Group();
  trolley.position.set(jib * 0.6, 0, 0);
  const cable = box(0.06, 20, 0.06, dark, 0, -10, 0);
  const hook = box(0.8, 1.2, 0.8, dark, 0, -20, 0);
  trolley.add(cable, hook);
  top.add(trolley);
  g.add(top);
  g.userData = { top, trolley, cable, hook };
  shadowAll(g);
  return g;
}
// Simple stylised person (silhouette quality), ~1.8 units tall, optional hard hat.
export function person({ mat, hat = true, hatColor = 0xffc21a, pose = 'stand' } = {}) {
  const g = new THREE.Group();
  const m = mat || new THREE.MeshStandardMaterial({ color: 0x1d2230, roughness: 0.7 });
  const cap = (r, l, x, y, z, rz = 0) => {
    const c = new THREE.Mesh(new THREE.CapsuleGeometry(r, l, 4, 10), m);
    c.position.set(x, y, z);
    c.rotation.z = rz;
    g.add(c);
    return c;
  };
  cap(0.085, 0.72, -0.11, 0.46, 0);
  cap(0.085, 0.72, 0.11, 0.46, 0);
  const torso = cap(0.2, 0.42, 0, 1.18, 0);
  torso.scale.set(1, 1, 0.65);
  const la = cap(0.065, 0.55, -0.29, 1.13, 0, pose === 'point' ? 0 : 0.12);
  const ra = cap(0.065, 0.55, 0.29, 1.13, 0, pose === 'point' ? 1.9 : -0.12);
  if (pose === 'point') ra.position.set(0.55, 1.42, 0);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), m);
  head.position.y = 1.62;
  g.add(head);
  if (hat) {
    const hm = new THREE.MeshStandardMaterial({ color: hatColor, roughness: 0.4 });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(0.135, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), hm);
    dome.position.y = 1.66;
    const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.015, 20), hm);
    brim.position.y = 1.665;
    g.add(dome, brim);
  }
  shadowAll(g);
  g.userData = { la, ra, head };
  return g;
}
// Quadcopter drone with spinning rotors and a status light.
export function drone({ scale = 1 } = {}) {
  const g = new THREE.Group();
  const body = new THREE.MeshStandardMaterial({ color: 0xe8ecf0, roughness: 0.35, metalness: 0.4 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x151515, roughness: 0.5 });
  g.add(box(0.5, 0.16, 0.7, body));
  const rotors = [];
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const arm = box(0.06, 0.05, 0.75, dark, x * 0.28, 0.02, z * 0.28);
    arm.rotation.y = Math.atan2(x, z);
    g.add(arm);
    const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 10), dark);
    motor.position.set(x * 0.52, 0.06, z * 0.52);
    g.add(motor);
    const rotor = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.005, 24), new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0.25 }));
    rotor.position.set(x * 0.52, 0.11, z * 0.52);
    g.add(rotor);
    rotors.push(rotor);
  }
  const cam = new THREE.Mesh(new THREE.SphereGeometry(0.08, 12, 8), dark);
  cam.position.set(0, -0.12, 0.25);
  g.add(cam);
  const led = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x00ffcc).multiplyScalar(5) }));
  led.position.set(0, 0.1, -0.35);
  g.add(led);
  g.scale.setScalar(scale);
  shadowAll(g, true, false);
  return g;
}
// Low-poly tree (trunk + two foliage blobs).
export function treeGeometry() {
  const trunk = new THREE.CylinderGeometry(0.15, 0.22, 2, 6).translate(0, 1, 0);
  const f1 = new THREE.IcosahedronGeometry(1.3, 1).translate(0, 2.6, 0);
  const f2 = new THREE.IcosahedronGeometry(0.9, 1).translate(0.4, 3.4, 0.2);
  return { trunk, foliage: mergeGeometries([f1, f2]) };
}
export function forest(positions, { scale = [0.8, 1.6], seed = 3, leaf = 0x3d6b2a, bark = 0x4a3524 } = {}) {
  const r = rng(seed);
  const { trunk, foliage } = treeGeometry();
  const tm = new THREE.InstancedMesh(trunk, new THREE.MeshStandardMaterial({ color: bark, roughness: 0.9 }), positions.length);
  const fm = new THREE.InstancedMesh(foliage, new THREE.MeshStandardMaterial({ color: leaf, roughness: 0.85, flatShading: true }), positions.length);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  positions.forEach((p, i) => {
    const s = scale[0] + r() * (scale[1] - scale[0]);
    q.setFromAxisAngle(v3(0, 1, 0), r() * 6.28);
    m4.compose(v3(...p), q, v3(s, s * (0.9 + r() * 0.3), s));
    tm.setMatrixAt(i, m4);
    fm.setMatrixAt(i, m4);
  });
  tm.castShadow = fm.castShadow = true;
  fm.receiveShadow = true;
  const g = new THREE.Group();
  g.add(tm, fm);
  return g;
}
// Holographic material: fresnel-glow wireframe look for digital twins.
export function holoMaterial({ color = 0x29e0ff, opacity = 0.5 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity }, uTime: { value: 0 }, uScan: { value: -1000 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ vec4 w = modelMatrix * vec4(position,1.0);
      #ifdef USE_INSTANCING
      w = modelMatrix * instanceMatrix * vec4(position,1.0);
      #endif
      vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition - w.xyz);
      gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity, uTime, uScan; varying vec3 vN; varying vec3 vV; varying vec3 vW;
      void main(){ float f = pow(1.0 - abs(dot(normalize(vN), vV)), 2.0);
      float lines = smoothstep(0.92, 1.0, fract(vW.y*0.5 - uTime*0.4));
      float scan = smoothstep(2.5, 0.0, abs(vW.y - uScan));
      gl_FragColor = vec4(uColor * (0.25 + f*1.6 + lines*0.6 + scan*3.0), uOpacity*(0.25+f+scan)); }`
  });
}
export function edgesOf(mesh, color = 0x6ff6ff, opacity = 0.9) {
  const e = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry, 20), new THREE.LineBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false }));
  e.position.copy(mesh.position);
  e.rotation.copy(mesh.rotation);
  e.scale.copy(mesh.scale);
  return e;
}
// Light-shaft cone (volumetric look), additive.
export function lightShaft({ radius = 10, length = 80, color = 0xffd9a0, opacity = 0.12 } = {}) {
  const g = new THREE.CylinderGeometry(radius * 0.15, radius, length, 32, 1, true).translate(0, -length / 2, 0);
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(color) }, uOpacity: { value: opacity } },
    vertexShader: 'varying float vY; varying vec3 vN; varying vec3 vV; void main(){ vY = uv.y; vec4 w = modelMatrix*vec4(position,1.0); vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying float vY; varying vec3 vN; varying vec3 vV; void main(){ float f = abs(dot(normalize(vN), vV)); gl_FragColor = vec4(uColor, uOpacity * vY * f * f); }'
  });
  return new THREE.Mesh(g, m);
}
// Waving cloth flag (vertex animated each frame).
export function flag({ w = 4, h = 2.5, color = 0xff7a00, seg = 20 } = {}) {
  const g = new THREE.PlaneGeometry(w, h, seg, Math.ceil(seg / 2)).translate(w / 2, 0, 0);
  const base = g.attributes.position.array.slice();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, side: THREE.DoubleSide, roughness: 0.8 }));
  m.castShadow = true;
  m.userData.tick = (t, strength = 1, dir = 1) => {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = base[i * 3];
      const y = base[i * 3 + 1];
      const k = x / w;
      p.setZ(i, Math.sin(x * 1.6 - t * 7 * dir + y * 0.6) * 0.35 * k * strength + Math.sin(x * 3.1 - t * 11) * 0.08 * k);
      p.setY(i, y - k * k * 0.3 * (1 - strength * 0.7));
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
  };
  return m;
}
