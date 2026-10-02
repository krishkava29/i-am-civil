// Shared helpers for the "future" group of scenes (green, digital, dreams, mother).
// Everything here is deterministic: build-time randomness comes from kit.rng, and all
// per-frame functions are pure functions of the time they are given.
import * as THREE from 'three';
import * as kit from '../kit.js';

const { clamp, seg, ease, v3, mergeGeometries } = kit;

// Gradient sky dome (BackSide sphere) — cheap alternative to the physical sky for night/tech looks.
export function gradientSky({ top = 0x0a1a33, mid = 0x1d4a6e, bottom = 0x050a12, radius = 30000, horizon = 0.0, exp = 0.6, sunDir = null, halo = 0xfff0d0, haloK = 0, diskK = 0 } = {}) {
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color(top) }, uMid: { value: new THREE.Color(mid) }, uBot: { value: new THREE.Color(bottom) }, uH: { value: horizon }, uExp: { value: exp },
      uSun: { value: (sunDir || new THREE.Vector3(0, 1, 0)).clone().normalize() }, uHalo: { value: new THREE.Color(halo) }, uHK: { value: haloK }, uDK: { value: diskK } },
    vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); vec4 p = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*p; gl_Position.z = gl_Position.w*0.99999; }',
    fragmentShader: `uniform vec3 uTop, uMid, uBot, uSun, uHalo; uniform float uH, uExp, uHK, uDK; varying vec3 vP;
      void main(){ vec3 d = normalize(vP); float y = d.y - uH; vec3 c = y > 0.0 ? mix(uMid, uTop, pow(clamp(y,0.0,1.0), uExp)) : mix(uMid, uBot, pow(clamp(-y*3.0,0.0,1.0), 0.7));
      float mu = max(dot(d, uSun), 0.0);
      c += uHalo * (pow(mu, 8.0) * 0.35 + pow(mu, 90.0) * 0.8) * uHK + uHalo * smoothstep(0.9993, 0.9996, mu) * uDK;
      gl_FragColor = vec4(c, 1.0); }`
  });
  const s = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 16), m);
  s.frustumCulled = false;
  s.renderOrder = -10;
  return s;
}

// Merge a Group of meshes (all indexed, position/normal/uv) into one geometry in group space.
export function mergeGroup(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const geos = [];
  group.traverse((o) => {
    if (!o.isMesh) return;
    let g = o.geometry.clone();
    if (!g.index) g = g.toNonIndexed();
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld));
    geos.push(g.index ? g.toNonIndexed() : g);
  });
  return mergeGeometries(geos);
}

// Person silhouette as one geometry (for InstancedMesh crowds).
let _personGeo;
export function personGeometry() {
  if (_personGeo) return _personGeo;
  const p = kit.person({ hat: false });
  _personGeo = mergeGroup(p);
  return _personGeo;
}

// Wind turbine: returns group with userData.rotor (rotate around local z).
export function windTurbine({ h = 60, r = 22, mat } = {}) {
  const g = new THREE.Group();
  const m = mat || new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.45, metalness: 0.1 });
  const tower = new THREE.Mesh(new THREE.CylinderGeometry(h * 0.018, h * 0.035, h, 16).translate(0, h / 2, 0), m);
  g.add(tower);
  const nac = new THREE.Mesh(new THREE.BoxGeometry(h * 0.05, h * 0.05, h * 0.13).translate(0, 0, -h * 0.03), m);
  nac.position.y = h;
  g.add(nac);
  const rotor = new THREE.Group();
  rotor.position.set(0, h, h * 0.045);
  const hub = new THREE.Mesh(new THREE.SphereGeometry(h * 0.03, 12, 8), m);
  hub.scale.z = 1.6;
  rotor.add(hub);
  const bladeShape = new THREE.Shape();
  bladeShape.moveTo(-0.5, 0);
  bladeShape.quadraticCurveTo(-1.1, 0.25 * r, -0.25, r);
  bladeShape.lineTo(0.15, r);
  bladeShape.quadraticCurveTo(0.6, 0.3 * r, 0.5, 0);
  const bg = new THREE.ExtrudeGeometry(bladeShape, { depth: 0.25, bevelEnabled: false, curveSegments: 6 }).translate(0, 0, -0.12);
  const blades = [];
  for (let k = 0; k < 3; k++) {
    const b = new THREE.Mesh(bg, m);
    b.rotation.z = (k / 3) * Math.PI * 2;
    rotor.add(b);
    blades.push(b);
  }
  g.add(rotor);
  kit.shadowAll(g);
  g.userData.rotor = rotor;
  return g;
}

// Simple low-poly car geometry (body + cabin), ~4.2 long along +z, at y=0.
let _carGeo;
export function carGeometry() {
  if (_carGeo) return _carGeo;
  const body = new THREE.BoxGeometry(1.8, 0.6, 4.2).translate(0, 0.55, 0);
  const cab = new THREE.BoxGeometry(1.6, 0.55, 2.2).translate(0, 1.1, -0.2);
  const wheels = [];
  for (const [x, z] of [[-0.85, 1.3], [0.85, 1.3], [-0.85, -1.3], [0.85, -1.3]]) wheels.push(new THREE.CylinderGeometry(0.33, 0.33, 0.25, 10).rotateZ(Math.PI / 2).translate(x, 0.33, z));
  _carGeo = mergeGeometries([body, cab, ...wheels].map((g) => g.toNonIndexed()));
  return _carGeo;
}

// Camera from timed keyframes [{t, p:[x,y,z], l:[x,y,z], fov}] with Catmull-Rom between keys.
export function keyCam(keys) {
  const cr = (a, b, c, d, u) => {
    const u2 = u * u;
    const u3 = u2 * u;
    return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  };
  const n = keys.length;
  return (camera, t, smoothEnds = true) => {
    let i = 0;
    while (i < n - 2 && t > keys[i + 1].t) i++;
    let u = clamp((t - keys[i].t) / (keys[i + 1].t - keys[i].t));
    if (keys[i].ease) u = ease.inOutSine(u);
    const B = keys[i];
    const C = keys[i + 1];
    // keys closer than 0.1 s apart are hard cuts: don't let the spline bend across them
    const A = i > 0 && B.t - keys[i - 1].t >= 0.1 ? keys[i - 1] : B;
    const D = i + 2 < n && keys[i + 2].t - C.t >= 0.1 ? keys[i + 2] : C;
    const P = [0, 1, 2].map((k) => cr(A.p[k], B.p[k], C.p[k], D.p[k], u));
    const L = [0, 1, 2].map((k) => cr(A.l[k], B.l[k], C.l[k], D.l[k], u));
    camera.position.set(...P);
    camera.lookAt(...L);
    const f0 = B.fov ?? 35;
    const f1 = C.fov ?? f0;
    camera.fov = f0 + (f1 - f0) * u;
    camera.updateProjectionMatrix();
  };
}

// Tilt-shift miniature blur: blurs the picture above and below a horizontal focus band.
let _tsA, _tsB;
export function tiltShift(g, src, W, H, { focus = 0.55, band = 0.14, soft = 0.3, amount = 1 } = {}) {
  if (amount <= 0) return;
  const w = Math.round(W / 4);
  const h = Math.round(H / 4);
  if (!_tsA) {
    _tsA = document.createElement('canvas');
    _tsB = document.createElement('canvas');
  }
  _tsA.width = w;
  _tsA.height = h;
  _tsB.width = w;
  _tsB.height = h;
  const a = _tsA.getContext('2d');
  a.filter = 'blur(2.5px)';
  a.drawImage(src, 0, 0, w, h);
  a.filter = 'none';
  const b = _tsB.getContext('2d');
  b.clearRect(0, 0, w, h);
  b.drawImage(_tsA, 0, 0);
  b.globalCompositeOperation = 'destination-in';
  const gr = b.createLinearGradient(0, 0, 0, h);
  const f0 = clamp(focus - band);
  const f1 = clamp(focus + band);
  gr.addColorStop(0, `rgba(0,0,0,${amount})`);
  gr.addColorStop(clamp(f0 - soft * 0.01), `rgba(0,0,0,${amount})`);
  gr.addColorStop(clamp(f0 - 0.001), 'rgba(0,0,0,0)');
  gr.addColorStop(clamp(f1 + 0.001), 'rgba(0,0,0,0)');
  gr.addColorStop(1, `rgba(0,0,0,${amount})`);
  // smooth ramps
  const g2 = b.createLinearGradient(0, 0, 0, h);
  g2.addColorStop(0, `rgba(0,0,0,${amount})`);
  g2.addColorStop(clamp(f0 - soft), `rgba(0,0,0,${amount * 0.85})`);
  g2.addColorStop(f0, 'rgba(0,0,0,0)');
  g2.addColorStop(f1, 'rgba(0,0,0,0)');
  g2.addColorStop(clamp(f1 + soft), `rgba(0,0,0,${amount * 0.85})`);
  g2.addColorStop(1, `rgba(0,0,0,${amount})`);
  b.fillStyle = g2;
  b.fillRect(0, 0, w, h);
  b.globalCompositeOperation = 'source-over';
  g.save();
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.drawImage(_tsB, 0, 0, W, H);
  g.restore();
}

// Project a world point to overlay pixel coordinates (W x H picture). Returns null if behind camera.
const _pv = new THREE.Vector3();
export function toScreen(camera, p, W, H) {
  _pv.copy(p).project(camera);
  if (_pv.z > 1) return null;
  return { x: (_pv.x + 1) / 2 * W, y: (1 - _pv.y) / 2 * H, z: _pv.z };
}

// Points with per-point colour (additive glow sprites) — brightness per point via colour.
export function glowPoints(count, { size = 1, sprite, opacity = 1, attenuate = true } = {}) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(count * 3);
  const col = new Float32Array(count * 3);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const m = new THREE.PointsMaterial({ size, map: sprite || kit.glowSprite('#ffffff', 0.3), vertexColors: true, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, sizeAttenuation: attenuate });
  const pts = new THREE.Points(g, m);
  pts.frustumCulled = false;
  pts.userData = { pos, col, update: () => { g.attributes.position.needsUpdate = true; g.attributes.color.needsUpdate = true; } };
  return pts;
}

// Fast instanced brick builder: parts are split into bricks that drop into place in sequence.
// part: {x,y,z (centre of base), w,h,d, color, split:[nx,ny,nz], t0, t1, geo:'box'|'prism', rotY}
export class Bricks {
  constructor(max, { geo = 'box', roughness = 0.7, metalness = 0.0, drop = 3, emissive } = {}) {
    let G;
    if (geo === 'prism') {
      // triangular prism: base 1 wide (x), 1 tall (y), 1 deep (z), base at y=0
      const s = new THREE.Shape();
      s.moveTo(-0.5, 0);
      s.lineTo(0.5, 0);
      s.lineTo(0, 1);
      s.closePath();
      G = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    } else if (geo === 'cyl') G = new THREE.CylinderGeometry(0.5, 0.5, 1, 14).translate(0, 0.5, 0);
    else G = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    this.mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness, metalness });
    if (emissive) this.mat.emissive = new THREE.Color(emissive);
    this.mesh = new THREE.InstancedMesh(G, this.mat, max);
    this.mesh.castShadow = true;
    this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.list = [];
    this.drop = drop;
    this.m4 = new THREE.Matrix4();
    this.q = new THREE.Quaternion();
    this.max = max;
  }
  // add one brick directly
  brick(b) {
    if (this.list.length >= this.max) return;
    const i = this.list.length;
    this.list.push(b);
    this.mesh.setColorAt(i, new THREE.Color(b.color ?? 0xffffff));
  }
  // split a part into bricks and schedule them between t0 and t1 (each brick takes `dur` s)
  part(p, { dur = 0.35, order = 'y' } = {}) {
    const [nx, ny, nz] = p.split || [1, 1, 1];
    const out = [];
    const rot = p.rotY || 0;
    const c = Math.cos(rot);
    const s = Math.sin(rot);
    for (let iy = 0; iy < ny; iy++) {
      for (let ix = 0; ix < nx; ix++) {
        for (let iz = 0; iz < nz; iz++) {
          const lx = -p.w / 2 + (ix + 0.5) * p.w / nx;
          const lz = -p.d / 2 + (iz + 0.5) * p.d / nz;
          out.push({
            x: p.x + lx * c + lz * s, y: p.y + iy * p.h / ny, z: p.z - lx * s + lz * c,
            sx: p.w / nx * (p.gap ?? 0.96), sy: p.h / ny * (p.gapY ?? 0.97), sz: p.d / nz * (p.gap ?? 0.96),
            color: p.color, rotY: rot, k: iy * 1000 + ix * 7 + iz * 13
          });
        }
      }
    }
    return out;
  }
  // schedule a set of bricks (from part() calls) to build between t0 and t1
  schedule(bricks, t0, t1, { dur = 0.35, drop } = {}) {
    bricks.sort((a, b) => a.y - b.y || a.k - b.k);
    const n = bricks.length;
    bricks.forEach((b, i) => {
      b.t0 = t0 + (n > 1 ? (i / (n - 1)) * Math.max(0, t1 - t0 - dur) : 0);
      b.dur = dur;
      b.drop = drop ?? this.drop;
      this.brick(b);
    });
  }
  tick(lt) {
    const { m4, q } = this;
    const pos = v3();
    const scl = v3();
    const up = v3(0, 1, 0);
    for (let i = 0; i < this.list.length; i++) {
      const b = this.list[i];
      const u = seg(lt, b.t0, b.t0 + b.dur);
      if (u <= 0) {
        m4.makeScale(0, 0, 0);
      } else {
        const k = ease.outBack(u);
        const sc = Math.min(1, u * 2.2);
        pos.set(b.x, b.y + (1 - ease.out(u)) * b.drop, b.z);
        q.setFromAxisAngle(up, (b.rotY || 0) + (1 - u) * 0.6);
        scl.set(b.sx * sc, b.sy * (0.6 + 0.4 * k) * sc, b.sz * sc);
        m4.compose(pos, q, scl);
      }
      this.mesh.setMatrixAt(i, m4);
    }
    this.mesh.count = this.list.length;
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = false;
  }
}

// Glowing blueprint (gold wireframe) of a set of boxes; reveal() sweeps it upward.
export function blueprint(parts, { color = 0xffc35a, intensity = 3 } = {}) {
  const segs = [];
  const fills = [];
  for (const p of parts) {
    let g;
    if (p.geo === 'prism') {
      const s = new THREE.Shape();
      s.moveTo(-0.5, 0);
      s.lineTo(0.5, 0);
      s.lineTo(0, 1);
      s.closePath();
      g = new THREE.ExtrudeGeometry(s, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5);
    } else if (p.geo === 'cyl') g = new THREE.CylinderGeometry(0.5, 0.5, 1, 12).translate(0, 0.5, 0);
    else g = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    g.scale(p.w, p.h, p.d);
    if (p.rotY) g.rotateY(p.rotY);
    g.translate(p.x, p.y, p.z);
    const e = new THREE.EdgesGeometry(g, 20);
    segs.push(e);
    const ng = g.index ? g.toNonIndexed() : g;
    for (const k of Object.keys(ng.attributes)) if (k !== 'position' && k !== 'normal') ng.deleteAttribute(k);
    fills.push(ng);
  }
  const lineGeo = mergeGeometries(segs);
  const uni = { uColor: { value: new THREE.Color(color).multiplyScalar(intensity) }, uOp: { value: 0 }, uRev: { value: -100 }, uTime: { value: 0 } };
  const lineMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: uni,
    vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 uColor; uniform float uOp, uRev, uTime; varying vec3 vW;
      void main(){ float r = step(vW.y, uRev); float edge = smoothstep(0.25, 0.0, abs(vW.y-uRev));
      float fl = 0.85 + 0.15*sin(uTime*23.0 + vW.x*3.0);
      gl_FragColor = vec4(uColor*(fl + edge*2.0), uOp*r); }`
  });
  const fillUni = { uColor: { value: new THREE.Color(color) }, uOp: uni.uOp, uRev: uni.uRev };
  const fillMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: fillUni,
    vertexShader: 'varying vec3 vW; varying vec3 vN; varying vec3 vV; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix)*normal); vV = normalize(cameraPosition-w.xyz); gl_Position = projectionMatrix*viewMatrix*w; }',
    fragmentShader: `uniform vec3 uColor; uniform float uOp, uRev; varying vec3 vW; varying vec3 vN; varying vec3 vV;
      void main(){ float r = step(vW.y, uRev); float f = pow(1.0-abs(dot(normalize(vN), vV)), 2.0);
      float grid = max(step(0.93, fract(vW.x*4.0)), step(0.93, fract(vW.y*4.0)));
      gl_FragColor = vec4(uColor*(0.2+f*0.9+grid*0.6), uOp*r*0.16); }`
  });
  const grp = new THREE.Group();
  const lines = new THREE.LineSegments(lineGeo, lineMat);
  const fill = new THREE.Mesh(mergeGeometries(fills), fillMat);
  lines.frustumCulled = fill.frustumCulled = false;
  lines.renderOrder = fill.renderOrder = 5;
  grp.add(fill, lines);
  let ymin = Infinity;
  let ymax = -Infinity;
  for (const p of parts) {
    ymin = Math.min(ymin, p.y);
    ymax = Math.max(ymax, p.y + p.h);
  }
  grp.userData.set = (lt, op, rev01) => {
    uni.uOp.value = op;
    uni.uTime.value = lt;
    uni.uRev.value = ymin - 0.01 + (ymax - ymin + 0.3) * rev01;
    grp.visible = op > 0.001;
  };
  return grp;
}
