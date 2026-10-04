// The film engine: loads the voice-driven timeline, builds each shot's 3D scene on demand,
// renders it through bloom + a cinematic grade, then composites letterbox, grain,
// transitions, titles and subtitles into the final 1920x1080 frame.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import * as kit from './kit.js';
import * as ui from './ui.js';

const W = 1920;
const H = 1080;
const BAR = 138; // 2.39:1 letterbox
const PH = H - 2 * BAR; // picture height
const params = new URLSearchParams(location.search);
const SCALE = +(params.get('scale') || 1);

const TL = await (await fetch('/cinematic3d/out/' + (params.get('tl') || 'timeline.json'))).json();
const FPS = TL.fps;

// ------------------------------------------------------------------ renderer + post
const renderer = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(1);
renderer.setSize(W * SCALE, PH * SCALE, false);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null }, uTime: { value: 0 }, uContrast: { value: 1.08 }, uSat: { value: 1.05 },
    uLift: { value: new THREE.Color(0x0a1420) }, uGain: { value: new THREE.Color(0xfff4e6) }, uVig: { value: 0.55 },
    uCA: { value: 0.0015 }, uWhip: { value: 0 }, uGlitch: { value: 0 }, uFlash: { value: 0 }, uFade: { value: 1 },
    uAspect: { value: W / PH }
  },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
  fragmentShader: `
    uniform sampler2D tDiffuse; uniform float uTime, uContrast, uSat, uVig, uCA, uWhip, uGlitch, uFlash, uFade, uAspect;
    uniform vec3 uLift, uGain; varying vec2 vUv;
    float h(float n){ return fract(sin(n)*43758.5453); }
    vec3 samp(vec2 uv){
      vec2 d = (uv-0.5); float ca = uCA + uGlitch*0.012;
      return vec3(texture2D(tDiffuse, uv - d*ca).r, texture2D(tDiffuse, uv).g, texture2D(tDiffuse, uv + d*ca).b);
    }
    void main(){
      vec2 uv = vUv;
      if (uGlitch > 0.0) {
        float row = floor(uv.y*24.0); float tt = floor(uTime*30.0);
        float k = step(1.0-uGlitch*0.6, h(row*7.1+tt));
        uv.x += (h(row+tt)-0.5)*0.12*k*uGlitch;
      }
      vec3 c;
      if (uWhip > 0.001) {
        c = vec3(0.0);
        for (int i=0;i<16;i++){ float o = (float(i)/15.0-0.5)*uWhip*0.22; c += samp(uv+vec2(o,0.0)); }
        c /= 16.0;
      } else c = samp(uv);
      // grade: lift / gain / contrast / saturation (teal shadows, warm highlights)
      float l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(c, c*uGain, smoothstep(0.3,1.0,l));
      c = c + uLift*(1.0-l)*0.6;
      c = (c-0.5)*uContrast+0.5;
      l = dot(c, vec3(0.2126,0.7152,0.0722));
      c = mix(vec3(l), c, uSat);
      vec2 d = (vUv-0.5)*vec2(uAspect/1.6,1.0);
      c *= 1.0 - uVig*smoothstep(0.35, 1.05, length(d)*1.35);
      c = mix(c, vec3(1.0,0.97,0.92), clamp(uFlash,0.0,1.0));
      c *= uFade;
      gl_FragColor = vec4(clamp(c,0.0,1.0),1.0);
    }`
};

const composer = new EffectComposer(renderer);
composer.setPixelRatio(1);
composer.setSize(W * SCALE, PH * SCALE);
const renderPass = new RenderPass(new THREE.Scene(), new THREE.PerspectiveCamera());
const bloom = new UnrealBloomPass(new THREE.Vector2(W * SCALE / 2, PH * SCALE / 2), 0.6, 0.6, 0.85);
const grade = new ShaderPass(GradeShader);
composer.addPass(renderPass);
composer.addPass(bloom);
composer.addPass(new OutputPass());
composer.addPass(grade);

// ------------------------------------------------------------------ 2D compositor
const out = document.createElement('canvas');
out.width = W;
out.height = H;
const g = out.getContext('2d');
await Promise.all([
  ['Cinzel', 'Cinzel-400.ttf', '400'], ['Cinzel', 'Cinzel-700.ttf', '700'], ['Cinzel', 'Cinzel-900.ttf', '900'],
  ['Jakarta', 'PlusJakartaSans-300.ttf', '300'], ['Jakarta', 'PlusJakartaSans-600.ttf', '600'],
  ['Playfair', 'PlayfairDisplay-400-Italic.ttf', '400', 'italic'], ['Playfair', 'PlayfairDisplay-700.ttf', '700']
].map(async ([fam, file, weight, style = 'normal']) => {
  const f = new FontFace(fam, `url(/fonts/${file})`, { weight, style });
  await f.load();
  document.fonts.add(f);
}));
const grains = Array.from({ length: 6 }, (_, k) => {
  const c = document.createElement('canvas');
  c.width = 480;
  c.height = 270;
  const x = c.getContext('2d');
  const img = x.createImageData(480, 270);
  const r = kit.rng(100 + k);
  for (let i = 0; i < img.data.length; i += 4) {
    const v = 128 + (r() + r() + r() - 1.5) * 120;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    img.data[i + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  return c;
});

// ------------------------------------------------------------------ shots
const shots = TL.shots;
const built = new Map();

async function build(i) {
  if (built.has(i)) return built.get(i);
  const shot = shots[i];
  const mod = await import(`./scenes/${shot.scene}.js`);
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, W / PH, 0.5, 60000);
  const env = { THREE, renderer, scene, camera, kit, shot, W, H: PH };
  const inst = (await mod.default(env)) || {};
  const s = { scene, camera, inst, shot, i };
  built.set(i, s);
  return s;
}
function dispose(i) {
  const s = built.get(i);
  if (!s) return;
  s.inst.dispose?.();
  s.scene.traverse((o) => {
    o.geometry?.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of mats) {
      for (const k in m) if (m[k]?.isTexture) m[k].dispose();
      m.dispose();
    }
  });
  s.scene.environment?.dispose?.();
  built.delete(i);
}

function shotIndexAt(t) {
  let idx = 0;
  for (let k = 0; k < shots.length; k++) if (shots[k].start <= t + 1e-6) idx = k;
  return idx;
}

function transitionFx(i, t) {
  const fx = { whip: 0, glitch: 0, flash: 0, fade: 1 };
  const s = shots[i];
  const lt = t - s.start;
  const left = s.end - t;
  const tin = s.transition;
  const next = shots[i + 1];
  const tout = next?.transition;
  if (tin === 'fade') fx.fade *= kit.smooth(lt, 0, 2.0);
  if (tin === 'dip') fx.fade *= kit.smooth(lt, 0, 0.6);
  if (tin === 'flash') fx.flash = Math.max(fx.flash, 1 - kit.ease.out(kit.seg(lt, 0, 0.55)));
  if (tin === 'whip') fx.whip = Math.max(fx.whip, 1 - kit.ease.out(kit.seg(lt, 0, 0.3)));
  if (tin === 'glitch') fx.glitch = Math.max(fx.glitch, 1 - kit.seg(lt, 0, 0.45));
  if (tout === 'dip') fx.fade *= kit.smooth(left, 0, 0.4);
  if (tout === 'flash') fx.flash = Math.max(fx.flash, 0.7 * (1 - kit.seg(left, 0, 0.18)));
  if (tout === 'whip') fx.whip = Math.max(fx.whip, kit.ease.in(1 - kit.seg(left, 0, 0.22)));
  if (tout === 'glitch') fx.glitch = Math.max(fx.glitch, 1 - kit.seg(left, 0, 0.18));
  if (!next) fx.fade *= kit.smooth(left, 0.3, 2.6);
  return fx;
}

function shotInfo(s, t) {
  const lt = t - s.start;
  const dur = s.end - s.start;
  const lines = s.lines.map((l) => ({ ...l, s: l.start - s.start, e: l.end - s.start }));
  return {
    t, lt, dur, p: lt / dur, lines,
    line: (k) => lines[Math.min(k, lines.length - 1)].s,
    lineEnd: (k) => lines[Math.min(k, lines.length - 1)].e,
    since: (k) => lt - lines[Math.min(k, lines.length - 1)].s
  };
}

let last = -1;
async function frame(f) {
  const t = f / FPS;
  const i = shotIndexAt(t);
  const s = await build(i);
  for (const k of [...built.keys()]) if (k < i) dispose(k);
  const I = shotInfo(s.shot, t);
  const inst = s.inst;
  inst.update?.(I.lt, I);
  const fx = transitionFx(i, t);

  renderPass.scene = s.scene;
  renderPass.camera = s.camera;
  const b = { strength: 0.6, radius: 0.55, threshold: 0.82, ...(inst.bloom || {}) };
  bloom.strength = b.strength;
  bloom.radius = b.radius;
  bloom.threshold = b.threshold;
  renderer.toneMappingExposure = inst.exposure ?? 1;
  const gr = { contrast: 1.08, sat: 1.05, lift: 0x0a1420, gain: 0xfff4e6, vig: 0.55, ca: 0.0015, ...(inst.grade || {}) };
  const u = grade.uniforms;
  u.uTime.value = t;
  u.uContrast.value = gr.contrast;
  u.uSat.value = gr.sat;
  u.uLift.value.set(gr.lift);
  u.uGain.value.set(gr.gain);
  u.uVig.value = gr.vig;
  u.uCA.value = gr.ca;
  u.uWhip.value = fx.whip;
  u.uGlitch.value = fx.glitch;
  u.uFlash.value = fx.flash;
  u.uFade.value = fx.fade;
  composer.render();

  // composite
  g.fillStyle = '#000';
  g.fillRect(0, 0, W, H);
  g.drawImage(renderer.domElement, 0, BAR, W, PH);
  g.save();
  g.beginPath();
  g.rect(0, BAR, W, PH);
  g.clip();
  g.translate(0, BAR);
  if (inst.overlay) {
    g.save();
    g.globalAlpha = 1;
    inst.overlay(g, I.lt, I, { W, H: PH, ui, fade: fx.fade });
    g.restore();
  }
  // film grain: off by default (noise ruins compression and reads as "old video" on screens)
  const grainAmt = params.has('grain') ? +params.get('grain') : 0;
  if (grainAmt > 0) {
    g.globalCompositeOperation = 'overlay';
    g.globalAlpha = grainAmt;
    g.drawImage(grains[f % grains.length], 0, 0, W, PH);
    g.globalCompositeOperation = 'source-over';
    g.globalAlpha = 1;
  }
  if (fx.fade < 1) {
    g.fillStyle = `rgba(0,0,0,${1 - fx.fade})`;
    g.fillRect(0, 0, W, PH);
  }
  g.restore();
  // subtitles in the lower bar
  ui.subtitles(g, s.shot, I, { W, H, BAR, fade: fx.fade });
  last = f;
  return out.toDataURL('image/jpeg', 0.93);
}

window.FILM = { ready: true, frame, fps: FPS, frames: Math.ceil(TL.duration * FPS), shots, timeline: TL };
