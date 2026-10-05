// NIRMAAN — a holographic AI co-host that speaks on cue.
// The human host talks; a clicker press (Space / → / PageDown / Enter / click) makes NIRMAAN answer
// with the next line of script.json. The hologram pulses with the recorded voice's loudness envelope.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import SCRIPT from '../script.json';
import { VOICE, ENV_RATE } from './voice-data.js';

const $ = (s) => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (x) => x * x * (3 - 2 * x);

// ------------------------------------------------------------------ renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
$('#stage').appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x020611, 0.035);
const camera = new THREE.PerspectiveCamera(38, innerWidth / innerHeight, 0.1, 200);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.7, 0.45, 0.62);
composer.addPass(bloom);
composer.addPass(new OutputPass());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

const CYAN = new THREE.Color(0x3fe8ff);
const GOLD = new THREE.Color(0xffc46a);

// backdrop: deep navy dome with a soft glow behind the hologram
const dome = new THREE.Mesh(new THREE.SphereGeometry(80, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  vertexShader: 'varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `varying vec3 vP; void main(){
    float g = smoothstep(1.2, 0.0, length(vP.xy - vec2(0.0, 0.05)) + max(vP.z, 0.0));
    vec3 c = mix(vec3(0.004, 0.012, 0.035), vec3(0.02, 0.07, 0.13), g);
    gl_FragColor = vec4(c, 1.0); }`
}));
scene.add(dome);

// glowing grid floor with ripples while NIRMAAN listens/speaks
const floorMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uT: { value: 0 }, uLevel: { value: 0 }, uOn: { value: 0 } },
  vertexShader: 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }',
  fragmentShader: `uniform float uT, uLevel, uOn; varying vec3 vW;
    void main(){
      vec2 g = abs(fract(vW.xz / 1.2) - 0.5);
      float line = smoothstep(0.47, 0.5, max(g.x, g.y));
      float r = length(vW.xz);
      float ripple = smoothstep(0.08, 0.0, abs(fract(r * 0.35 - uT * 0.35) - 0.5) - 0.42) * (0.25 + uLevel);
      float fade = exp(-r * 0.12);
      vec3 col = vec3(0.25, 0.9, 1.0);
      float a = (line * 0.22 + ripple * 0.3) * fade * (0.25 + uOn * 0.75);
      gl_FragColor = vec4(col * (0.7 + uLevel * 0.5), a); }`
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.position.y = -2.2;
scene.add(floor);

// hologram projector pedestal + beam
const pedestal = new THREE.Group();
const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.55, 0.35, 6), new THREE.MeshStandardMaterial({ color: 0x0b1622, metalness: 0.8, roughness: 0.35 }));
pedestal.add(ped);
const pedRing = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.03, 8, 6), new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(3) }));
pedRing.rotation.x = Math.PI / 2;
pedRing.rotation.z = Math.PI / 6;
pedRing.position.y = 0.18;
pedestal.add(pedRing);
pedestal.position.y = -2.05;
scene.add(pedestal);
scene.add(new THREE.HemisphereLight(0x3a6a9a, 0x050a12, 1.2));
const key = new THREE.PointLight(0x7fdcff, 30, 0, 2);
key.position.set(0, 1, 3);
scene.add(key);
const beamMat = new THREE.ShaderMaterial({
  transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
  uniforms: { uO: { value: 0 }, uT: { value: 0 } },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `uniform float uO, uT; varying vec2 vUv;
    void main(){ float s = 0.7 + 0.3*sin(vUv.y*40.0 - uT*6.0); gl_FragColor = vec4(vec3(0.3,0.85,1.0), uO * (1.0 - vUv.y) * s * 0.09); }`
});
const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.05, 3.6, 48, 1, true), beamMat);
beam.position.y = 0.0;
scene.add(beam);

// ------------------------------------------------------------------ NIRMAAN
const holo = new THREE.Group();
holo.position.y = 0.35;
scene.add(holo);
const coreMat = new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(2.5) });
const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 4), coreMat);
holo.add(core);
const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xffd9a0, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
halo.scale.setScalar(3.2);
holo.add(halo);

// geodesic shell made of points + edges, displaced by the voice in the vertex shader
const shellGeo = new THREE.IcosahedronGeometry(1.15, 5);
const shellUniforms = { uT: { value: 0 }, uLevel: { value: 0 }, uBuild: { value: 0 }, uColA: { value: CYAN.clone() }, uColB: { value: GOLD.clone() } };
const shellVS = `uniform float uT, uLevel, uBuild; varying float vH; varying float vA;
  float hash(vec3 p){ return fract(sin(dot(p, vec3(12.9898,78.233,37.719)))*43758.5453); }
  void main(){
    vec3 n = normalize(position);
    float w = sin(n.y*6.0 + uT*2.0)*0.5 + sin(n.x*5.0 - uT*1.6)*0.5 + sin(n.z*7.0 + uT*2.4)*0.5;
    float d = 1.0 + w * (0.015 + uLevel*0.10);
    float h = hash(position);
    float b = clamp((uBuild*1.6 - h*0.6 - (n.y*0.5+0.5)*0.5), 0.0, 1.0);
    vec3 p = n * 1.15 * d;
    p = mix(vec3(n.x*3.0, -2.6 + h*0.2, n.z*3.0), p, b);
    vH = n.y; vA = b;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_PointSize = (2.0 + uLevel*2.5) * (6.0 / -mv.z);
    gl_Position = projectionMatrix * mv; }`;
const shellPts = new THREE.Points(shellGeo, new THREE.ShaderMaterial({
  uniforms: shellUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: shellVS,
  fragmentShader: `uniform vec3 uColA, uColB; uniform float uLevel; varying float vH; varying float vA;
    void main(){ vec2 c = gl_PointCoord - 0.5; float a = smoothstep(0.5, 0.0, length(c));
      vec3 col = mix(uColA, uColB, smoothstep(-0.2, 1.0, vH)) * (0.85 + uLevel*0.9);
      gl_FragColor = vec4(col, a * vA); }`
}));
holo.add(shellPts);
const wire = new THREE.LineSegments(new THREE.WireframeGeometry(new THREE.IcosahedronGeometry(1.15, 2)), new THREE.ShaderMaterial({
  uniforms: shellUniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: shellVS.replace('gl_PointSize = (2.0 + uLevel*2.5) * (6.0 / -mv.z);', ''),
  fragmentShader: `uniform vec3 uColA; uniform float uLevel; varying float vA;
    void main(){ gl_FragColor = vec4(uColA * (0.7 + uLevel*0.8), 0.22 * vA); }`
}));
holo.add(wire);

// orbit rings
const rings = [[1.55, 0.012, 1.25, 0.3], [1.8, 0.008, -0.6, 1.1], [2.05, 0.006, 0.2, -0.8]].map(([r, t, rx, rz], k) => {
  const m = new THREE.Mesh(new THREE.TorusGeometry(r, t, 6, 200), new THREE.MeshBasicMaterial({ color: (k === 1 ? GOLD : CYAN).clone().multiplyScalar(1.3), transparent: true, opacity: 0 }));
  m.rotation.set(rx, 0, rz);
  const dot = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), new THREE.MeshBasicMaterial({ color: GOLD.clone().multiplyScalar(2.5), transparent: true, opacity: 0 }));
  dot.position.x = r;
  m.add(dot);
  holo.add(m);
  return m;
});

// voice equaliser: 96 bars on a ring facing the audience
const NB = 96;
const bars = new THREE.InstancedMesh(new THREE.BoxGeometry(0.025, 1, 0.025).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: CYAN.clone().multiplyScalar(1.4), transparent: true, opacity: 0 }), NB);
holo.add(bars);
const m4 = new THREE.Matrix4();
const q = new THREE.Quaternion();
const z = new THREE.Vector3(0, 0, 1);
const barSeed = Array.from({ length: NB }, (_, i) => Math.sin(i * 12.9898) * 43758.5453 % 1);

// floating dust
const dustN = 900;
const dustPos = new Float32Array(dustN * 3);
for (let i = 0; i < dustN; i++) {
  dustPos[i * 3] = (Math.random() - 0.5) * 24;
  dustPos[i * 3 + 1] = (Math.random() - 0.5) * 10;
  dustPos[i * 3 + 2] = (Math.random() - 0.5) * 16 - 3;
}
const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.035, color: 0x8fe9ff, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
scene.add(dust);

function glowTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  gr.addColorStop(0, 'rgba(255,255,255,1)');
  gr.addColorStop(0.25, 'rgba(255,255,255,0.35)');
  gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// ------------------------------------------------------------------ show state
const aiCues = SCRIPT.cues.map((c, i) => ({ ...c, index: i })).filter((c) => c.ai);
const quick = Object.fromEntries(SCRIPT.quick.map((c) => [c.key, c]));
const audio = {};
for (const c of [...aiCues, ...SCRIPT.quick]) {
  const a = new Audio(`audio/${c.id}.mp3`);
  a.preload = 'auto';
  audio[c.id] = a;
}
const S = {
  started: false, built: 0, buildTarget: 0, next: 0, speaking: null, speakStart: 0, lastSpoke: null,
  black: false, film: false, captionLine: null, captionUntil: 0
};

function speak(cue) {
  stopSpeaking();
  if (S.chainTimer && !aiCues.includes(cue)) {
    clearTimeout(S.chainTimer);
    S.chainTimer = null;
  }
  const a = audio[cue.id];
  a.currentTime = 0;
  a.playbackRate = S.rate || 1;
  a.play().catch((e) => toast('Audio blocked: click the page once, then try again (' + e.message + ')'));
  S.speaking = cue;
  S.lastSpoke = cue;
  S.captionLine = cue;
  S.captionUntil = Infinity;
  if (cue.entrance || S.buildTarget === 0) S.buildTarget = 1;
  a.onended = () => {
    if (S.speaking === cue) S.speaking = null;
    S.captionUntil = performance.now() + 2200;
    if (cue.then === 'film') setTimeout(() => playFilm(), 900);
    // paragraphs of one speech continue on their own after a short pause
    if (cue.chain != null && aiCues[S.next]) {
      S.captionUntil = Infinity;
      S.chainTimer = setTimeout(() => {
        S.chainTimer = null;
        speak(aiCues[S.next]);
        S.next++;
        updateHud();
      }, cue.chain * 1000);
    }
  };
  renderCaption(cue, 0);
  updateHud();
}
function stopSpeaking() {
  if (S.chainTimer) {
    clearTimeout(S.chainTimer);
    S.chainTimer = null;
    S.captionUntil = performance.now() + 600;
    toast('Paused — next click continues the speech');
  }
  if (!S.speaking) return;
  const a = audio[S.speaking.id];
  a.pause();
  a.onended = null;
  S.speaking = null;
  S.captionUntil = performance.now() + 600;
}
function nextCue(force = false) {
  if (S.film) return;
  if ((S.speaking || S.chainTimer) && !force) {
    toast('NIRMAAN is still speaking — S to pause, Shift+Space to skip ahead');
    return;
  }
  if (S.chainTimer) {
    clearTimeout(S.chainTimer);
    S.chainTimer = null;
  }
  if (S.next >= aiCues.length) {
    toast('End of script');
    return;
  }
  speak(aiCues[S.next]);
  S.next++;
  updateHud();
}

// ------------------------------------------------------------------ film playback
const video = $('#film');
function playFilm() {
  if (filmMissing || (!video.currentSrc && !video.src)) {
    toast('Film not found (put film.mp4 next to this page) — press O to choose the MP4');
    return;
  }
  S.film = true;
  document.body.classList.add('film');
  video.currentTime = 0;
  video.play().catch((e) => toast('Film could not start: ' + e.message));
  updateHud();
}
function stopFilm() {
  if (!S.film) return;
  video.pause();
  S.film = false;
  document.body.classList.remove('film');
  updateHud();
}
video.addEventListener('ended', stopFilm);
// look for the film next to this page under any of these names
const FILM_NAMES = ['film.mp4', 'CIVIL_ENGINEERING_3D_SHORT.mp4', 'CIVIL_ENGINEERING_3D.mp4'];
let filmTry = 0;
let filmMissing = false;
let picked = false;
video.addEventListener('error', () => {
  if (!picked && ++filmTry < FILM_NAMES.length) {
    video.src = FILM_NAMES[filmTry];
    return;
  }
  filmMissing = true;
  updateHud();
});
video.addEventListener('loadedmetadata', updateHud);
$('#picker').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  filmMissing = false;
  picked = true;
  video.src = URL.createObjectURL(f);
  toast('Film loaded: ' + f.name);
  updateHud();
});

// ------------------------------------------------------------------ captions + operator HUD
const cap = $('#caption');
function renderCaption(cue, t) {
  // highlight words in step with the voice, weighting by word length
  const words = cue.ai.split(' ');
  const total = words.reduce((s, w) => s + w.length + 2, 0);
  const dur = VOICE[cue.id].dur;
  let acc = 0;
  cap.innerHTML = words.map((w) => {
    acc += w.length + 2;
    const on = (acc / total) * dur * 0.97 <= t + 0.15;
    return `<span class="${on ? 'on' : ''}">${w}</span>`;
  }).join(' ');
}
const hud = $('#hud');
function updateHud() {
  const rows = SCRIPT.cues.map((c, i) => {
    const isNext = aiCues[S.next] && aiCues[S.next].index === i;
    const isNow = S.speaking && S.speaking.index === i;
    const who = c.ai ? `<b>${SCRIPT.name}</b>` : '<i>HOST</i>';
    const head = c.part && (!SCRIPT.cues[i - 1] || SCRIPT.cues[i - 1].part !== c.part) ? `<div class="part">▶ ${c.part} — one click plays the whole speech</div>` : '';
    return `${head}<div class="row ${c.ai ? 'ai' : 'host'} ${isNext ? 'next' : ''} ${isNow ? 'now' : ''}">${who} ${c.ai || c.host}${c.then === 'film' ? ' <em>→ film</em>' : ''}</div>`;
  }).join('');
  const quickRows = SCRIPT.quick.map((c) => `<span><kbd>${c.key}</kbd> ${c.ai}</span>`).join('');
  hud.innerHTML = `<h3>OPERATOR · press H to hide</h3>
    <div class="keys"><kbd>Space</kbd>/<kbd>→</kbd>/clicker next line · <kbd>←</kbd> back · <kbd>R</kbd> repeat · <kbd>S</kbd> stop ·
    <kbd>P</kbd> play film · <kbd>O</kbd> choose film · <kbd>Esc</kbd> exit film · <kbd>B</kbd> black · <kbd>F</kbd> fullscreen</div>
    <div class="quick">${quickRows}</div>
    <div class="film-status">Film: ${filmMissing ? 'film.mp4 NOT FOUND — press O to choose the MP4' : video.currentSrc || video.src ? decodeURIComponent((video.currentSrc || video.src).split('/').pop()).slice(0, 60) : 'not loaded'}${S.film ? ' — PLAYING' : ''}</div>
    <div class="script">${rows}</div>`;
  const nx = hud.querySelector('.next');
  if (nx) nx.scrollIntoView({ block: 'center' });
}
let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 3500);
}

// ------------------------------------------------------------------ input
addEventListener('keydown', (e) => {
  if (!S.started) {
    start();
    if (e.key !== 'f' && e.key !== 'F') return;
  }
  const k = e.key;
  if ([' ', 'ArrowRight', 'PageDown', 'Enter', 'ArrowDown'].includes(k)) {
    e.preventDefault();
    nextCue(e.shiftKey);
  } else if (['ArrowLeft', 'PageUp', 'Backspace', 'ArrowUp'].includes(k)) {
    e.preventDefault();
    if (S.speaking) stopSpeaking();
    S.next = Math.max(0, S.next - 1);
    toast('Next line: ' + aiCues[S.next].ai.slice(0, 70) + '…');
    updateHud();
  } else if (k === 'r' || k === 'R') {
    if (S.lastSpoke) speak(S.lastSpoke);
  } else if (k === 's' || k === 'S') {
    stopSpeaking();
  } else if (k === 'Escape') {
    stopFilm();
    stopSpeaking();
  } else if (k === 'p' || k === 'P') {
    playFilm();
  } else if (k === 'o' || k === 'O') {
    $('#picker').click();
  } else if (k === 'h' || k === 'H') {
    hud.classList.toggle('show');
    updateHud();
  } else if (k === 'b' || k === 'B') {
    S.black = !S.black;
    document.body.classList.toggle('black', S.black);
  } else if (k === 'f' || k === 'F') {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen().catch(() => {});
  } else if (quick[k]) {
    if (!S.film) speak(quick[k]);
  }
});
addEventListener('mousedown', (e) => {
  if (e.target.closest('#hud')) return;
  if (!S.started) return start();
  if (e.button === 0) nextCue(e.shiftKey);
});
function start() {
  S.started = true;
  $('#intro').classList.add('hide');
  // this first key press also gives the page permission to play sound
}

// ------------------------------------------------------------------ animation loop
const clock = new THREE.Clock();
let level = 0;
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  // voice loudness from the precomputed envelope at the audio's current time
  let target = 0;
  if (S.speaking) {
    const a = audio[S.speaking.id];
    const env = VOICE[S.speaking.id].env;
    const i = Math.floor(a.currentTime * ENV_RATE);
    target = env[Math.min(env.length - 1, i)] || 0;
    renderCaption(S.speaking, a.currentTime);
  }
  level = S.testLevel != null ? S.testLevel : lerp(level, target, target > level ? 0.55 : 0.18);
  S.built = lerp(S.built, S.buildTarget, dt * 0.9);
  const b = smooth(clamp(S.built * 1.05));
  shellUniforms.uT.value = t;
  shellUniforms.uLevel.value = level;
  shellUniforms.uBuild.value = b;
  holo.rotation.y = t * 0.12;
  holo.position.y = 0.35 + Math.sin(t * 0.9) * 0.06;
  core.scale.setScalar((0.3 + b * 0.7) * (1 + level * 0.35 + Math.sin(t * 2.2) * 0.02));
  coreMat.color.copy(GOLD).multiplyScalar((0.9 + level * 1.4) * (0.25 + b * 0.75));
  halo.material.opacity = (0.12 + level * 0.18) * b;
  halo.scale.setScalar(2.2 + level * 0.8);
  rings.forEach((r, k) => {
    r.rotation.y = t * (0.25 + k * 0.12) * (k % 2 ? -1 : 1) * (1 + level * 2);
    r.material.opacity = clamp(b * 1.3 - 0.3 - k * 0.1) * (0.55 + level * 0.45);
    r.children[0].material.opacity = clamp(b * 1.3 - 0.3 - k * 0.1);
  });
  const camQ = camera.quaternion;
  for (let i = 0; i < NB; i++) {
    const a = (i / NB) * Math.PI * 2;
    const h = 0.02 + level * (0.15 + 0.45 * Math.abs(Math.sin(i * 0.37 + t * 9 + barSeed[i] * 6))) * (0.6 + 0.4 * Math.sin(a * 3 + t * 2));
    q.setFromAxisAngle(z, a - Math.PI / 2);
    m4.compose(new THREE.Vector3(Math.cos(a) * 1.42, Math.sin(a) * 1.42, 0), q, new THREE.Vector3(1, h, 1));
    bars.setMatrixAt(i, m4);
  }
  bars.instanceMatrix.needsUpdate = true;
  bars.quaternion.copy(holo.quaternion).invert().multiply(camQ);
  bars.material.opacity = b * 0.9;
  wire.rotation.y = -t * 0.05;
  beamMat.uniforms.uO.value = 0.3 + b * 0.7 + level * 0.3;
  beamMat.uniforms.uT.value = t;
  pedRing.material.color.copy(CYAN).multiplyScalar(1.2 + level * 1.2 + Math.sin(t * 2) * 0.2);
  floorMat.uniforms.uT.value = t;
  floorMat.uniforms.uLevel.value = level;
  floorMat.uniforms.uOn.value = 0.35 + b * 0.65;
  key.intensity = 12 + level * 14;
  const p = dustGeo.attributes.position;
  for (let i = 0; i < dustN; i++) {
    let y = p.getY(i) + dt * (0.05 + (i % 5) * 0.02);
    if (y > 5) y -= 10;
    p.setY(i, y);
  }
  p.needsUpdate = true;
  // slow cinematic drift
  camera.position.set(Math.sin(t * 0.07) * 1.2, 0.55 + Math.sin(t * 0.11) * 0.15, 8.2 + Math.sin(t * 0.05) * 0.4);
  camera.lookAt(0, 0.2, 0);
  bloom.strength = 0.65 + level * 0.25;
  // captions fade out a moment after the line ends
  const capOn = !!S.captionLine && performance.now() < S.captionUntil;
  cap.classList.toggle('show', capOn);
  document.body.classList.toggle('cap', capOn);
  $('#nameplate').classList.toggle('show', b > 0.6);
  $('#nameplate').classList.toggle('talk', level > 0.15);
  composer.render();
}
updateHud();
frame();
// Test hook for automated screenshots: window.NIRMAAN.pose(build, level)
window.NIRMAAN = {
  rate: (r) => { S.rate = r; },
  state: () => ({ next: S.next, speaking: S.speaking && S.speaking.id, film: S.film, filmMissing, src: video.currentSrc, err: video.error && video.error.code, ready: video.readyState }),
  pose(build, lvl) {
    S.built = S.buildTarget = build;
    S.testLevel = lvl;
    S.started = true;
    document.querySelector('#intro').classList.add('hide');
  },
  caption(id, t) {
    const c = aiCues.find((x) => x.id === id) || SCRIPT.quick.find((x) => x.id === id);
    S.captionLine = c;
    S.captionUntil = Infinity;
    renderCaption(c, t);
  }
};
