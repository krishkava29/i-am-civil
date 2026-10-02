// Shared helpers for the "ancient India" scenes (dwarka, harappa, konark, jagannath).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import * as kit from '../kit.js';

const { rng, glowSprite } = kit;

// Box-projected UVs in object units (so textures keep a constant real-world scale).
export function projUV(geo, scale = 1) {
  const p = geo.attributes.position;
  const n = geo.attributes.normal;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    let u;
    let v;
    if (ay >= ax && ay >= az) {
      u = p.getX(i);
      v = p.getZ(i);
    } else if (ax >= az) {
      u = p.getZ(i);
      v = p.getY(i);
    } else {
      u = p.getX(i);
      v = p.getY(i);
    }
    uv[i * 2] = u / scale;
    uv[i * 2 + 1] = v / scale;
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geo;
}

// Merge a list of geometries robustly (non-indexed, only position/normal/uv).
export function merge(list) {
  const gs = list.map((g) => {
    let q = g.index ? g.toNonIndexed() : g.clone();
    for (const k of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(k)) q.deleteAttribute(k);
    if (!q.attributes.uv) q.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(q.attributes.position.count * 2), 2));
    if (!q.attributes.normal) q.computeVertexNormals();
    return q;
  });
  return mergeGeometries(gs);
}

export const boxG = (w, h, d, x = 0, y = 0, z = 0) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);

// Flatten a Group of meshes into one geometry per material (in group space).
export function flatten(grp) {
  grp.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(grp.matrixWorld).invert();
  const byMat = new Map();
  grp.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    if (!byMat.has(o.material)) byMat.set(o.material, []);
    byMat.get(o.material).push(g);
  });
  return [...byMat.entries()].map(([mat, gs]) => ({ mat, geo: merge(gs) }));
}

// Turn a Group into InstancedMeshes (one per material) placed at the given matrices.
export function instanceGroup(grp, matrices, { cast = true, receive = true, colors } = {}) {
  const out = new THREE.Group();
  for (const { mat, geo } of flatten(grp)) {
    const im = new THREE.InstancedMesh(geo, mat, matrices.length);
    matrices.forEach((m, i) => im.setMatrixAt(i, m));
    if (colors) colors.forEach((c, i) => im.setColorAt(i, c));
    im.castShadow = cast;
    im.receiveShadow = receive;
    out.add(im);
  }
  return out;
}

export const mat4 = (x, y, z, s = 1, ry = 0, sy) => {
  const m = new THREE.Matrix4();
  m.compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, sy ?? s, s));
  return m;
};

// A soft additive glow billboard.
export function glow(color = '#ffd28a', size = 50, opacity = 0.5, soft = 0.3) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowSprite(color, soft), transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.set(size, size, 1);
  return s;
}

// Fan of volumetric light shafts streaming from `from` toward `to`.
export function godRays(scene, from, to, { count = 7, spread = 40, radius = 22, color = 0xffd49a, opacity = 0.06, seed = 5 } = {}) {
  const r = rng(seed);
  const grp = new THREE.Group();
  const dir = new THREE.Vector3().subVectors(to, from);
  const len = dir.length();
  dir.normalize();
  const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
  const up = new THREE.Vector3().crossVectors(side, dir).normalize();
  const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  const shafts = [];
  for (let i = 0; i < count; i++) {
    const rr = radius * (0.5 + r() * 0.9);
    const l = len * (0.8 + r() * 0.5);
    const s = kit.lightShaft({ radius: rr, length: l, color, opacity: opacity * (0.5 + r()) });
    s.quaternion.copy(q);
    s.position.copy(from).addScaledVector(side, (r() - 0.5) * spread).addScaledVector(up, (r() - 0.5) * spread * 0.4);
    s.userData.base = s.material.uniforms.uOpacity.value;
    s.userData.ph = r() * 6.28;
    s.renderOrder = 5;
    grp.add(s);
    shafts.push(s);
  }
  scene.add(grp);
  grp.userData.tick = (t, k = 1) => {
    for (const s of shafts) s.material.uniforms.uOpacity.value = s.userData.base * k * (0.75 + 0.25 * Math.sin(t * 0.7 + s.userData.ph));
  };
  return grp;
}

// Weathered stone texture with relief bands (used as map + bump).
export function carvedTex({ base = '#8a7258', dark = '#4a3b2d', bands = 6, seed = 7, size = 512, repeat = [1, 1] } = {}) {
  const r = rng(seed);
  return kit.canvasTex(size, size, (g, w, h) => {
    g.fillStyle = base;
    g.fillRect(0, 0, w, h);
    const bh = h / bands;
    for (let b = 0; b < bands; b++) {
      const y0 = b * bh;
      const type = b % 3;
      g.fillStyle = dark;
      g.fillRect(0, y0, w, 3);
      if (type === 0) {
        // niches with figures (abstract)
        const n = 8;
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5) * (w / n);
          g.fillStyle = 'rgba(30,22,15,0.55)';
          g.fillRect(x - w / n * 0.32, y0 + bh * 0.15, w / n * 0.64, bh * 0.75);
          g.fillStyle = 'rgba(200,170,130,0.45)';
          g.beginPath();
          g.ellipse(x, y0 + bh * 0.42, w / n * 0.12, bh * 0.25, 0, 0, Math.PI * 2);
          g.fill();
        }
      } else if (type === 1) {
        // scroll / lotus band
        g.strokeStyle = 'rgba(40,28,18,0.6)';
        g.lineWidth = 3;
        for (let x = 0; x < w; x += bh * 0.7) {
          g.beginPath();
          g.arc(x, y0 + bh / 2, bh * 0.3, 0, Math.PI * 2);
          g.stroke();
        }
      } else {
        for (let x = 0; x < w; x += 10) {
          g.fillStyle = `rgba(30,20,12,${0.3 + r() * 0.3})`;
          g.fillRect(x, y0 + bh * 0.2, 4, bh * 0.6);
        }
      }
    }
    for (let i = 0; i < 20000; i++) {
      const v = 60 + Math.floor(r() * 140);
      g.fillStyle = `rgba(${v},${v * 0.92},${v * 0.82},${0.13 * r()})`;
      g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3);
    }
  }, { repeat });
}

// Warm drifting dust motes (call .userData.drift(lt) each frame).
export function dust(scene, { count = 1500, box = [300, 80, 300], center = [0, 30, 0], size = 0.6, color = '#ffd9a0', opacity = 0.6, seed = 11, wind = [1.5, 0.3, 0.4] } = {}) {
  const p = kit.particles({ count, box, center, size, color, opacity, seed });
  scene.add(p);
  p.userData.drift = (t) => p.userData.animate(t, (i, tt, x, y, z, o) => {
    o[0] = kit.wrap(x + tt * wind[0] * (0.6 + (i % 5) * 0.2) + Math.sin(tt * 0.5 + i) * 1.2, box[0]);
    o[1] = kit.wrap(y + tt * wind[1] + Math.sin(tt * 0.7 + i * 0.37) * 0.8, box[1]);
    o[2] = kit.wrap(z + tt * wind[2] + Math.cos(tt * 0.4 + i * 0.21) * 1.2, box[2]);
  });
  return p;
}

// Project a world point to the 1920x804 overlay picture.
export function toScreen(camera, v, W = 1920, H = 804) {
  const p = v.clone().project(camera);
  return { x: (p.x * 0.5 + 0.5) * W, y: (-p.y * 0.5 + 0.5) * H, z: p.z, ok: p.z < 1 && p.z > -1 };
}

// Point the sun light shadow frustum at a region (tight shadows for close-ups).
export function fitShadow(light, dir, center, half, dist = 400) {
  light.position.copy(center).addScaledVector(dir, dist);
  light.target.position.copy(center);
  const c = light.shadow.camera;
  c.left = c.bottom = -half;
  c.right = c.top = half;
  c.near = 1;
  c.far = dist * 2;
  c.updateProjectionMatrix();
  light.target.updateMatrixWorld();
}

// Art-directed sky dome (gradient + sun halo + disk) with controlled brightness so bloom
// doesn't explode when the camera looks into the sun. Use with kit.sky(...) for IBL/light and
// hide its physical dome: S.sky.visible = false.
export function skyDome(scene, dir, { zenith = 0x3b5a86, mid = 0xe9a66a, horizon = 0xffc88a, below = 0x6a4a36, sun = 0xfff0d0, halo = 0xffb060, sunSize = 0.9995, haloPow = 6, haloK = 1.2, diskK = 6, radius = 40000 } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: {
      uDir: { value: dir.clone().normalize() }, uZ: { value: new THREE.Color(zenith) }, uM: { value: new THREE.Color(mid) },
      uH: { value: new THREE.Color(horizon) }, uB: { value: new THREE.Color(below) }, uS: { value: new THREE.Color(sun) },
      uHalo: { value: new THREE.Color(halo) }, uSize: { value: sunSize }, uHP: { value: haloPow }, uHK: { value: haloK }, uDK: { value: diskK }
    },
    vertexShader: 'varying vec3 vD; void main(){ vD = normalize(position); vec4 p = projectionMatrix*modelViewMatrix*vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: `uniform vec3 uDir, uZ, uM, uH, uB, uS, uHalo; uniform float uSize, uHP, uHK, uDK; varying vec3 vD;
      void main(){ vec3 d = normalize(vD); float h = d.y;
        vec3 c = h > 0.0 ? mix(uH, uM, smoothstep(0.0, 0.12, h)) : mix(uH, uB, smoothstep(0.0, -0.08, h));
        c = h > 0.0 ? mix(c, uZ, smoothstep(0.08, 0.7, h)) : c;
        float mu = max(dot(d, uDir), 0.0);
        c += uHalo * (pow(mu, uHP) * uHK * 0.5 + pow(mu, uHP * 12.0) * uHK);
        c += uS * smoothstep(uSize, uSize + 0.0003, mu) * uDK;
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 48, 24), m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  scene.add(s);
  return s;
}

// Low-poly kalasha (fewer lathe segments) — for instanced/background temples.
export function kalashaLP(h, mat, segs = 10) {
  const pts = [[0, 0], [0.25, 0], [0.32, 0.12], [0.22, 0.3], [0.38, 0.45], [0.3, 0.62], [0.12, 0.7], [0.14, 0.78], [0.06, 0.95], [0, 1]]
    .map(([x, y]) => new THREE.Vector2(x * h, y * h));
  return new THREE.Mesh(new THREE.LatheGeometry(pts, segs), mat);
}
// Same silhouette as kit.shikhara but with a low-poly amalaka/kalasha (kit's amalaka is ~2.7k tris).
export function shikharaLP({ height = 40, base = 12, layers = 26, mat, capMat, profile, rathas = 2, ribs = 10 } = {}) {
  const grp = new THREE.Group();
  const prof = profile || ((k) => base * (1 - 0.62 * Math.pow(k, 1.6)));
  const geos = [];
  const lh = height / layers;
  for (let i = 0; i < layers; i++) {
    const k = i / layers;
    const w = prof(k);
    const step = i % 3 === 2 ? 1.04 : 1;
    const y = i * lh + lh / 2;
    geos.push(new THREE.BoxGeometry(w * 2 * step, lh * 0.96, w * 2 * step).translate(0, y, 0));
    for (let r = 1; r <= rathas; r++) {
      const pw = w * (1 - r * 0.3);
      const out = w + (w * 0.09) * (rathas - r + 1);
      geos.push(new THREE.BoxGeometry(pw * 2, lh * 0.96, out * 2).translate(0, y, 0));
      geos.push(new THREE.BoxGeometry(out * 2, lh * 0.96, pw * 2).translate(0, y, 0));
    }
  }
  grp.add(new THREE.Mesh(mergeGeometries(geos), mat));
  const topW = prof(1);
  const am = kit.amalaka(topW * 1.35, topW * 0.9, capMat || mat, ribs);
  am.position.y = height + topW * 0.4;
  grp.add(am);
  const k = kalashaLP(topW * 1.6, capMat || mat);
  k.position.y = height + topW * 0.85;
  grp.add(k);
  kit.shadowAll(grp);
  grp.userData.top = height + topW * 0.85 + topW * 1.6;
  return grp;
}
export function pidhaLP({ base = 14, tiers = 7, tierH = 2.2, mat, capMat, ribs = 8 } = {}) {
  const grp = new THREE.Group();
  const geos = [];
  for (let i = 0; i < tiers; i++) {
    const w = base * (1 - i / (tiers + 1.5));
    geos.push(new THREE.BoxGeometry(w, tierH * 0.55, w).translate(0, i * tierH + tierH * 0.275, 0));
    geos.push(new THREE.BoxGeometry(w * 0.9, tierH * 0.45, w * 0.9).translate(0, i * tierH + tierH * 0.775, 0));
  }
  grp.add(new THREE.Mesh(mergeGeometries(geos), mat));
  const topW = base * (1 - tiers / (tiers + 1.5));
  const am = kit.amalaka(topW * 0.7, topW * 0.5, capMat || mat, ribs);
  am.position.y = tiers * tierH + topW * 0.2;
  grp.add(am);
  const k = kalashaLP(topW * 0.9, capMat || mat);
  k.position.y = tiers * tierH + topW * 0.45;
  grp.add(k);
  kit.shadowAll(grp);
  return grp;
}
// Put an object (and children) on a render layer only (e.g. 1 = hidden from Water reflections).
export function onLayer(obj, n) {
  obj.traverse((o) => o.layers.set(n));
  return obj;
}
