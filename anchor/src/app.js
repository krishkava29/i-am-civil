// NIRMAAN — a live 3D AI co-anchor. A clicker press (Space / → / PageDown / Enter / click) starts
// NIRMAAN's next speech; between speeches she listens to the room through the microphone (turns to the
// co-anchor, nods, smiles at applause). Lip-sync is driven by mouth-shape tracks analysed from the voice.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import SCRIPT from '../script.json';
import { VOICE, ENV_RATE } from './voice-data.js';
import { buildAvatar } from './avatar.js';
import { buildStudio } from './studio.js';

const $ = (s) => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, k) => a + (b - a) * k;
const smooth = (x) => x * x * (3 - 2 * x);

// ------------------------------------------------------------------ renderer + scene
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.localClippingEnabled = true;
$('#stage').appendChild(renderer.domElement);
const scene = new THREE.Scene();
const pm = new THREE.PMREMGenerator(renderer);
scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;
const camera = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.1, 200);
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.35, 0.5, 0.85);
composer.addPass(bloom);
composer.addPass(new OutputPass());
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  composer.setSize(innerWidth, innerHeight);
});

const studio = buildStudio(scene, SCRIPT);
const avatar = buildAvatar();
scene.add(avatar.root);

// materialise effect: a clipping plane rises through the avatar with a glowing scan ring
const clip = new THREE.Plane(new THREE.Vector3(0, -1, 0), -10);
avatar.root.traverse((m) => {
  if (m.isMesh) {
    m.material = m.material.clone();
    m.material.clippingPlanes = [clip];
  }
});
const scanRing = new THREE.Mesh(new THREE.TorusGeometry(1.95, 0.02, 8, 96), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fe3ff).multiplyScalar(1.6), transparent: true, opacity: 0 }));
scanRing.rotation.x = Math.PI / 2;
scene.add(scanRing);
const sparks = (() => {
  const n = 500;
  const p = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 1 + Math.random() * 1.2;
    p.set([Math.cos(a) * r, Math.random(), Math.sin(a) * r * 0.6], i * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(p, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ size: 0.06, color: 0x8ff0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(pts);
  return pts;
})();

// ------------------------------------------------------------------ camera: TV shots with cuts
const SHOTS = {
  wide: { pos: [-3.6, 0.2, 21], look: [0, -1.7, 0], fov: 36, drift: [0.9, 0.1, -0.8] },
  medium: { pos: [0, -0.55, 11.8], look: [0, -1.35, 0], fov: 30, drift: [0.35, 0.05, -0.6] },
  close: { pos: [0.45, -0.3, 8.4], look: [0, -0.5, 0], fov: 30, drift: [0.2, 0.03, -0.45] },
  angle: { pos: [5.6, -0.45, 9.8], look: [0, -0.85, 0], fov: 30, drift: [-0.4, 0.05, -0.35] }
};
const cam = { shot: 'medium', since: 0 };
function cut(name) {
  if (cam.shot === name || !SHOTS[name]) return;
  cam.shot = name;
  cam.since = performance.now() / 1000;
}
function placeCamera(t) {
  const s = SHOTS[cam.shot];
  const k = clamp((t - cam.since) / 14);
  camera.position.set(s.pos[0] + s.drift[0] * k, s.pos[1] + s.drift[1] * k, s.pos[2] + s.drift[2] * k);
  camera.position.x += Math.sin(t * 0.21) * 0.04;
  camera.position.y += Math.sin(t * 0.17) * 0.03;
  camera.fov = s.fov;
  camera.updateProjectionMatrix();
  camera.lookAt(...s.look);
}

// ------------------------------------------------------------------ microphone (room listening)
const mic = { ready: false, level: 0, slow: 0, analyser: null, buf: null, applause: 0, loudFor: 0, side: localStorage.getItem('nirmaan-side') || 'left' };
async function startMic() {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: true } });
    const ctx = new AudioContext();
    const src = ctx.createMediaStreamSource(stream);
    mic.analyser = ctx.createAnalyser();
    mic.analyser.fftSize = 1024;
    mic.buf = new Float32Array(mic.analyser.fftSize);
    src.connect(mic.analyser);
    mic.ready = true;
    updateHud();
  } catch (e) {
    toast('Microphone not available — NIRMAAN will use idle motions only');
  }
}
function readMic(dt) {
  if (!mic.ready) return;
  mic.analyser.getFloatTimeDomainData(mic.buf);
  let s = 0;
  for (let i = 0; i < mic.buf.length; i++) s += mic.buf[i] * mic.buf[i];
  const rms = Math.sqrt(s / mic.buf.length);
  const lvl = clamp((rms - 0.008) * 18);
  mic.level = lerp(mic.level, lvl, lvl > mic.level ? 0.4 : 0.08);
  mic.slow = lerp(mic.slow, mic.level, dt * 1.2);
  // applause: loud and sustained for over a second
  mic.loudFor = mic.level > 0.55 ? mic.loudFor + dt : Math.max(0, mic.loudFor - dt * 2);
  mic.applause = clamp(mic.applause + (mic.loudFor > 1.0 ? dt * 1.5 : -dt * 0.35));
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
const S = { started: false, next: 0, speaking: null, lastSpoke: null, black: false, film: false, captionLine: null, captionUntil: 0, chainTimer: null, present: 0, presentTarget: 0, captions: false, para: 0, lastSpeechEnd: -100 };

function speak(cue) {
  stopSpeaking(true);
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
  if (cue.entrance || S.presentTarget === 0) S.presentTarget = 1;
  // camera direction: open a speech wide → medium, then alternate medium / close / angle by paragraph
  const first = !aiCues[aiCues.indexOf(cue) - 1] || aiCues[aiCues.indexOf(cue) - 1].part !== cue.part || !aiCues.includes(cue);
  if (aiCues.includes(cue)) {
    if (first) {
      S.para = 0;
      showStrap();
      cut('medium');
    } else {
      S.para++;
      cut(['close', 'medium', 'angle', 'close', 'medium'][S.para % 5]);
    }
  }
  a.onended = () => {
    if (S.speaking === cue) S.speaking = null;
    S.lastSpeechEnd = performance.now() / 1000;
    S.captionUntil = performance.now() + 2200;
    if (cue.then === 'film') setTimeout(() => playFilm(), 900);
    if (cue.chain != null && aiCues[S.next]) {
      S.captionUntil = Infinity;
      S.chainTimer = setTimeout(() => {
        S.chainTimer = null;
        speak(aiCues[S.next]);
        S.next++;
        updateHud();
      }, cue.chain * 1000);
    } else if (aiCues.includes(cue)) {
      setTimeout(() => { if (!S.speaking) cut('medium'); }, 1500);
    }
  };
  renderCaption(cue, 0);
  updateHud();
}
function stopSpeaking(silent = false) {
  if (S.chainTimer) {
    clearTimeout(S.chainTimer);
    S.chainTimer = null;
    S.captionUntil = performance.now() + 600;
    if (!silent) toast('Paused — next click continues the speech');
  }
  if (!S.speaking) return;
  const a = audio[S.speaking.id];
  a.pause();
  a.onended = null;
  S.speaking = null;
  S.lastSpeechEnd = performance.now() / 1000;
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

// lower-third name strap, TV style
let strapTimer;
function showStrap() {
  const el = $('#strap');
  el.classList.add('show');
  clearTimeout(strapTimer);
  strapTimer = setTimeout(() => el.classList.remove('show'), 7000);
}

// ------------------------------------------------------------------ film playback
const video = $('#film');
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
video.addEventListener('loadedmetadata', () => updateHud());
function playFilm() {
  if (filmMissing || (!video.currentSrc && !video.src)) {
    toast('Film not found (put the MP4 next to this page) — press O to choose it');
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
$('#picker').addEventListener('change', (e) => {
  const f = e.target.files[0];
  if (!f) return;
  filmMissing = false;
  picked = true;
  video.src = URL.createObjectURL(f);
  toast('Film loaded: ' + f.name);
});

// ------------------------------------------------------------------ captions, HUD, clock
const cap = $('#caption');
function renderCaption(cue, t) {
  const words = cue.ai.split(' ');
  const total = words.reduce((s, w) => s + w.length + 2, 0);
  const dur = VOICE[cue.id].dur;
  let acc = 0;
  cap.innerHTML = words.map((w) => {
    acc += w.length + 2;
    return `<span class="${(acc / total) * dur * 0.97 <= t + 0.15 ? 'on' : ''}">${w}</span>`;
  }).join(' ');
}
const hud = $('#hud');
function updateHud() {
  const rows = SCRIPT.cues.map((c, i) => {
    const isNext = aiCues[S.next] && aiCues[S.next].index === i;
    const isNow = S.speaking && S.speaking.index === i;
    const who = c.ai ? `<b>${SCRIPT.name}</b>` : '<i>HOST</i>';
    const head = c.part && (!SCRIPT.cues[i - 1] || SCRIPT.cues[i - 1].part !== c.part) ? `<div class="part">▶ ${c.part} — one click plays the whole speech</div>` : '';
    return `${head}<div class="row ${c.ai ? 'ai' : 'host'} ${isNext ? 'next' : ''} ${isNow ? 'now' : ''}">${who} ${c.ai || c.host}</div>`;
  }).join('');
  const quickRows = SCRIPT.quick.map((c) => `<span><kbd>${c.key}</kbd> ${c.ai}</span>`).join('');
  hud.innerHTML = `<h3>OPERATOR · press H to hide</h3>
    <div class="keys"><kbd>Space</kbd>/<kbd>→</kbd>/clicker next speech · <kbd>S</kbd> pause · <kbd>←</kbd> back · <kbd>R</kbd> repeat ·
    <kbd>C</kbd> captions · <kbd>A</kbd> co-anchor side (${mic.side}) · <kbd>Shift</kbd>+<kbd>1</kbd>–<kbd>4</kbd> camera (wide/medium/close/angle) ·
    <kbd>P</kbd> film · <kbd>O</kbd> choose film · <kbd>Esc</kbd> exit film · <kbd>B</kbd> black · <kbd>F</kbd> fullscreen</div>
    <div class="quick">Quick replies: ${quickRows}</div>
    <div class="film-status">Microphone: ${mic.ready ? 'listening' : 'off (press M)'} · Film: ${filmMissing ? 'NOT FOUND — press O' : video.currentSrc ? decodeURIComponent(video.currentSrc.split('/').pop()).slice(0, 50) : '…'}</div>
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
setInterval(() => {
  const d = new Date();
  $('#clock').textContent = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}, 1000);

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
    stopSpeaking(true);
    S.next = Math.max(0, S.next - 1);
    toast('Next: ' + aiCues[S.next].ai.slice(0, 70) + '…');
    updateHud();
  } else if (k === 'r' || k === 'R') {
    if (S.lastSpoke) speak(S.lastSpoke);
  } else if (k === 's' || k === 'S') {
    stopSpeaking();
  } else if (k === 'Escape') {
    stopFilm();
    stopSpeaking(true);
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
  } else if (k === 'c' || k === 'C') {
    S.captions = !S.captions;
  } else if (k === 'a' || k === 'A') {
    mic.side = mic.side === 'left' ? 'right' : 'left';
    try { localStorage.setItem('nirmaan-side', mic.side); } catch (err) { /* private mode */ }
    toast('Co-anchor is on the ' + mic.side + ' of the screen');
    updateHud();
  } else if (k === 'm' || k === 'M') {
    if (!mic.ready) startMic();
  } else if (k === 'e' || k === 'E') {
    S.presentTarget = 1;
  } else if (e.shiftKey && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(e.code)) {
    cut(['wide', 'medium', 'close', 'angle'][+e.code.slice(5) - 1]);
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
  startMic();
}

// ------------------------------------------------------------------ frame loop
const clock = new THREE.Clock();
const mouth = { open: 0, wide: 0, round: 0, fric: 0 };
let level = 0;
const lookAt = new THREE.Vector3();
let nodPulse = 0;
let prevEnv = 0;
function sample(track, t) {
  const f = t * ENV_RATE;
  const i = Math.floor(f);
  const a = track[Math.min(track.length - 1, i)] || 0;
  const b = track[Math.min(track.length - 1, i + 1)] || 0;
  return a + (b - a) * (f - i);
}
function frame() {
  requestAnimationFrame(frame);
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;
  const now = performance.now() / 1000;
  readMic(dt);
  // voice-driven mouth shapes
  let target = { open: 0, wide: 0, round: 0, fric: 0 };
  let env = 0;
  if (S.speaking) {
    const a = audio[S.speaking.id];
    const v = VOICE[S.speaking.id];
    const at = a.currentTime + 0.03;
    env = sample(v.env, at);
    target = { open: sample(v.open, at), wide: sample(v.wide, at), round: sample(v.round, at), fric: sample(v.fric, at) };
    renderCaption(S.speaking, a.currentTime);
  }
  for (const k in mouth) mouth[k] = lerp(mouth[k], target[k], k === 'open' ? 0.6 : 0.35);
  level = lerp(level, env, env > level ? 0.5 : 0.15);
  // emphasis nods on syllable onsets
  if (env - prevEnv > 0.18 && env > 0.6) nodPulse = 1;
  prevEnv = env;
  nodPulse = Math.max(0, nodPulse - dt * 3);
  // who is she looking at? the audience (camera) while speaking; the co-anchor while the room is talking
  const speaking = !!S.speaking;
  const listening = !speaking && mic.ready && mic.level > 0.12 && now - S.lastSpeechEnd > 0.8 && mic.applause < 0.5;
  if (listening) {
    const sx = mic.side === 'left' ? -1 : 1;
    lookAt.lerp(new THREE.Vector3(sx * 9, -0.2, 6), dt * 2.5);
  } else {
    lookAt.lerp(camera.position.clone(), dt * 3);
  }
  // entrance: materialise from the desk upward
  S.present = S.presentTarget > S.present ? Math.min(S.presentTarget, S.present + dt / 2.6) : S.presentTarget;
  const p = smooth(clamp(S.present));
  const clipY = lerp(-4.5, 2.2, p);
  clip.constant = clipY;
  scanRing.position.set(0, clipY, 0.2);
  scanRing.material.opacity = p > 0.01 && p < 0.99 ? 0.55 : 0;
  sparks.position.y = clipY - 0.5;
  sparks.material.opacity = p > 0.01 && p < 0.98 ? 0.8 : 0;
  sparks.rotation.y = t;
  avatar.update(t, dt, { mouth, level, speaking, listening, applause: mic.applause, nod: nodPulse, lookAt });
  studio.update(t, level);
  placeCamera(now);
  const capOn = S.captions && !!S.captionLine && performance.now() < S.captionUntil;
  cap.classList.toggle('show', capOn);
  document.body.classList.toggle('cap', capOn);
  $('#onair').classList.toggle('talk', speaking);
  composer.render();
}
updateHud();
frame();

// hooks for automated checks
window.NIRMAAN = {
  rate: (r) => { S.rate = r; },
  state: () => ({ next: S.next, speaking: S.speaking && S.speaking.id, film: S.film, present: S.present, shot: cam.shot, mic: mic.ready }),
  pose(present, shot) {
    S.present = S.presentTarget = present;
    if (shot) cut(shot);
    S.started = true;
    document.querySelector('#intro').classList.add('hide');
  }
};
