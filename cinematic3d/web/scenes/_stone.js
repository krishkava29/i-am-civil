// Shared helpers for the somnath / kedarnath / fort / evolution scenes:
// soft cloud sprites, displaced rocks, world->screen projection, reveal-by-height line
// materials, terrain overlays (contour lines) and HUD callouts.
import * as THREE from 'three';
import { canvasTex, rng, fbm, noise3, clamp, seg, ease, mergeGeometries } from '../kit.js';

// Soft, lumpy cloud/mist puff (white, alpha in the canvas).
const _cloud = {};
export function cloudTex(seed = 1) {
  if (_cloud[seed]) return _cloud[seed];
  const r = rng(seed);
  const t = canvasTex(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const a = r() * Math.PI * 2;
      const d = Math.pow(r(), 0.7) * w * 0.26;
      const x = w / 2 + Math.cos(a) * d;
      const y = h / 2 + Math.sin(a) * d * 0.55;
      const rad = w * (0.1 + r() * 0.16);
      const gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.32)');
      gr.addColorStop(0.6, 'rgba(255,255,255,0.12)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr;
      g.fillRect(0, 0, w, h);
    }
  });
  t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
  _cloud[seed] = t;
  return t;
}

// A field of mist sprites. items: [{x,y,z,s,o}] ; returns group with tick(lt, fn?)
export function mist(items, { color = 0xffffff, opacity = 0.5, seed = 1, fog = true, depthTest = true } = {}) {
  const grp = new THREE.Group();
  const texs = [cloudTex(seed), cloudTex(seed + 1), cloudTex(seed + 2)];
  items.forEach((it, i) => {
    const m = new THREE.SpriteMaterial({ map: texs[i % 3], color, transparent: true, opacity: (it.o ?? 1) * opacity, depthWrite: false, fog, depthTest });
    const s = new THREE.Sprite(m);
    s.position.set(it.x, it.y, it.z);
    s.scale.set(it.s * (it.ar || 2.2), it.s, 1);
    s.material.rotation = it.rot || 0;
    s.userData = { ...it, base: s.material.opacity };
    s.renderOrder = 2;
    grp.add(s);
  });
  return grp;
}

// Irregular boulder geometry.
export function rockGeo(radius = 1, { detail = 3, seed = 1, rough = 0.35, squash = [1, 0.8, 1] } = {}) {
  const g = new THREE.IcosahedronGeometry(radius, detail);
  const p = g.attributes.position;
  const o = seed * 13.7;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const n = noise3(x / radius * 0.9 + o, y / radius * 0.9, z / radius * 0.9) * 0.7 + noise3(x / radius * 2.3, y / radius * 2.3 + o, z / radius * 2.3) * 0.3;
    const k = 1 + n * rough;
    p.setXYZ(i, x * k * squash[0], y * k * squash[1], z * k * squash[2]);
  }
  g.computeVertexNormals();
  return g;
}

// Project a world point to overlay pixels (W x H picture). Returns {x,y,vis}.
const _v = new THREE.Vector3();
export function toScreen(camera, p, W = 1920, H = 804) {
  _v.copy(p).project(camera);
  return { x: (_v.x * 0.5 + 0.5) * W, y: (-_v.y * 0.5 + 0.5) * H, vis: _v.z < 1 && _v.z > -1 };
}

// Additive line material revealed along world Y (or any axis): fragments above uReveal are cut,
// with a bright scanning front.
export function traceMaterial({ color = 0xffc56b, intensity = 3, axis = 'y', opacity = 1 } = {}) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uColor: { value: new THREE.Color(color) }, uInt: { value: intensity }, uReveal: { value: -1e4 }, uOp: { value: opacity }, uFront: { value: 3 } },
    vertexShader: `varying float vA; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vA = w.${axis}; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uInt, uReveal, uOp, uFront; varying float vA;
      void main(){ if (vA > uReveal) discard; float f = smoothstep(uFront, 0.0, uReveal - vA);
      gl_FragColor = vec4(uColor*(uInt + f*uInt*2.5), uOp); }`
  });
}
// Edge lines of an Object3D tree (meshes) merged into one LineSegments in world space.
export function edgeLines(root, mat, angle = 25) {
  root.updateMatrixWorld(true);
  const geos = [];
  root.traverse((o) => {
    if (o.isMesh && o.visible) {
      const e = new THREE.EdgesGeometry(o.geometry, angle);
      e.applyMatrix4(o.matrixWorld);
      geos.push(e);
    }
  });
  return new THREE.LineSegments(mergeGeometries(geos), mat);
}

// HUD callout: dot at anchor, elbow leader line to a label box. k = 0..1 reveal.
export function callout(g, { ax, ay, lx, ly, title, sub, k = 1, color = '#ffd27a', align = 'left' }) {
  if (k <= 0) return;
  const kk = ease.outExpo(clamp(k));
  g.save();
  g.globalAlpha = clamp(k * 3);
  g.strokeStyle = color;
  g.fillStyle = color;
  g.lineWidth = 2;
  g.shadowColor = 'rgba(255,190,80,0.9)';
  g.shadowBlur = 12;
  // anchor: ring + dot
  g.beginPath();
  g.arc(ax, ay, 5 + 10 * (1 - kk), 0, Math.PI * 2);
  g.stroke();
  g.beginPath();
  g.arc(ax, ay, 3, 0, Math.PI * 2);
  g.fill();
  // leader: anchor -> elbow -> label
  const ex = lx, ey = ly;
  const p1 = clamp(kk * 2);
  const p2 = clamp(kk * 2 - 1);
  g.beginPath();
  g.moveTo(ax, ay);
  const mx = ax + (ex - ax) * p1, my = ay + (ey - ay) * p1;
  g.lineTo(mx, my);
  const dir = align === 'left' ? 1 : -1;
  const len = 300;
  if (p2 > 0) g.lineTo(ex + dir * len * p2, ey);
  g.stroke();
  if (p2 > 0) {
    g.globalAlpha = clamp(p2 * 1.5);
    g.textBaseline = 'alphabetic';
    g.textAlign = align;
    g.font = '700 34px Cinzel';
    g.letterSpacing = '7px';
    g.fillStyle = '#fff3d6';
    g.fillText(title, ex + dir * 6, ey - 12);
    if (sub) {
      g.shadowBlur = 6;
      g.font = '300 19px Jakarta';
      g.letterSpacing = '4px';
      g.fillStyle = 'rgba(255,232,190,0.92)';
      g.fillText(sub.toUpperCase(), ex + dir * 6, ey + 28);
    }
    g.letterSpacing = '0px';
  }
  g.restore();
}

// Add a world-space varying + custom emissive chunk to a MeshStandardMaterial.
// glsl: code run in the fragment shader with vec3 vWP available, adding to totalEmissiveRadiance.
export function worldEmissive(mat, uniforms, glsl, key = 'we') {
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    const decl = Object.entries(uniforms).map(([k, u]) => {
      const v = u.value;
      const t = typeof v === 'number' ? 'float' : v.isColor ? 'vec3' : v.isVector3 ? 'vec3' : v.isVector2 ? 'vec2' : 'float';
      return `uniform ${t} ${k};`;
    }).join('\n');
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\n{ vec4 q = vec4(transformed,1.0);\n#ifdef USE_INSTANCING\nq = instanceMatrix*q;\n#endif\nvWP = (modelMatrix*q).xyz; }');
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWP;\n' + decl)
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n{\n' + glsl + '\n}');
  };
  mat.customProgramCacheKey = () => key;
  return mat;
}

export { clamp, seg, ease, rng, fbm };

// Heightfield with a denser grid near the centre (cubic warp), so big landscapes keep
// detail where the camera works. colorFn(c, y, slope, x, z) writes a THREE.Color.
export function warpTerrain({ size = 20000, seg = 300, center = [0, 0], height, colorFn, warp = 0.3, mat } = {}) {
  const g = new THREE.PlaneGeometry(2, 2, seg, seg);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  const f = (u) => (size / 2) * (warp * u + (1 - warp) * u * u * u);
  for (let i = 0; i < p.count; i++) {
    const x = f(p.getX(i)) + center[0];
    const z = f(p.getZ(i)) + center[1];
    p.setXYZ(i, x, height(x, z), z);
  }
  g.computeVertexNormals();
  const n = g.attributes.normal;
  const col = new Float32Array(p.count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < p.count; i++) {
    colorFn(c, p.getY(i), 1 - n.getY(i), p.getX(i), p.getZ(i));
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.Mesh(g, mat || new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0 }));
  m.receiveShadow = true;
  m.castShadow = true;
  return m;
}
