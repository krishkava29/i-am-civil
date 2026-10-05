// Bundles src/app.js (+ three.js, script.json, voice data) and the fonts into one self-contained
// NIRMAAN.html that opens straight from disk (file://) in Chrome — no server, no internet.
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FONTS = path.join(HERE, '..', 'fonts');
const SCRIPT = JSON.parse(fs.readFileSync(path.join(HERE, 'script.json'), 'utf8'));

const out = await build({
  entryPoints: [path.join(HERE, 'src', 'app.js')],
  bundle: true, format: 'iife', minify: true, write: false, target: 'chrome100',
  loader: { '.json': 'json' }, legalComments: 'none'
});
const js = out.outputFiles[0].text.replace(/<\/script/g, '<\\/script');
const font = (file, family, weight) => {
  const b64 = fs.readFileSync(path.join(FONTS, file)).toString('base64');
  return `@font-face{font-family:'${family}';font-weight:${weight};src:url(data:font/ttf;base64,${b64}) format('truetype');}`;
};

const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${SCRIPT.name} · ${SCRIPT.subtitle}</title>
<style>
${font('Cinzel-700.ttf', 'Cinzel', 700)}
${font('PlusJakartaSans-300.ttf', 'Jakarta', 300)}
${font('PlusJakartaSans-600.ttf', 'Jakarta', 600)}
html,body{margin:0;height:100%;background:#01040b;overflow:hidden;color:#eafcff;font-family:Jakarta,system-ui,sans-serif;cursor:none}
#stage canvas{display:block}
#capband{position:fixed;left:0;right:0;bottom:0;height:34%;background:linear-gradient(transparent,rgba(1,4,11,.82));pointer-events:none;opacity:0;transition:opacity .6s}
body.cap #capband{opacity:1}
#caption{position:fixed;left:10%;right:10%;bottom:5%;text-align:center;font:600 clamp(16px,1.9vw,34px)/1.35 Jakarta,sans-serif;
  letter-spacing:.01em;opacity:0;transform:translateY(12px);transition:opacity .5s,transform .5s;text-shadow:0 0 24px rgba(0,0,0,.9)}
#caption.show{opacity:1;transform:none}
#caption span{color:rgba(234,252,255,.38);transition:color .18s,text-shadow .18s}
#caption span.on{color:#fff;text-shadow:0 0 18px rgba(80,230,255,.55),0 0 2px #fff}
#onair{position:fixed;left:3.2%;top:5%;display:flex;align-items:center;gap:.7em;font:600 clamp(11px,.95vw,16px)/1 Jakarta;letter-spacing:.25em;color:#fff}
#onair .live{background:#d8232f;padding:.45em .8em;border-radius:3px;display:flex;align-items:center;gap:.5em;box-shadow:0 0 18px rgba(216,35,47,.5)}
#onair .live i{width:.6em;height:.6em;border-radius:50%;background:#fff;animation:blink 1.4s infinite}
@keyframes blink{50%{opacity:.25}}
#onair #clock{color:#d9ecff;letter-spacing:.12em}
#onair .ev{color:rgba(217,236,255,.75);font-weight:300;letter-spacing:.3em}
#strap{position:fixed;left:3.2%;bottom:22%;display:flex;flex-direction:column;opacity:0;transform:translateX(-30px);transition:all .7s cubic-bezier(.2,.8,.2,1)}
#strap.show{opacity:1;transform:none}
#strap .n{background:linear-gradient(90deg,#c8102e,#e23b3b);color:#fff;font:700 clamp(18px,2vw,34px)/1 Cinzel;letter-spacing:.2em;padding:.45em 1.2em .4em .9em;box-shadow:0 6px 24px rgba(0,0,0,.4)}
#strap .s{background:rgba(6,16,34,.92);color:#cfe9ff;font:400 clamp(11px,1vw,17px)/1 Jakarta;letter-spacing:.18em;padding:.65em 1.2em .6em .9em;border-left:4px solid #ffc46a}
#intro{position:fixed;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:1.2em;
  background:radial-gradient(circle at 50% 45%,rgba(20,60,90,.35),rgba(1,4,11,.96));transition:opacity .8s;z-index:5}
#intro.hide{opacity:0;pointer-events:none}
#intro .t{font:700 clamp(28px,4vw,64px)/1 Cinzel;letter-spacing:.3em;color:#ffe2a8}
#intro .h{font:300 clamp(12px,1.1vw,18px)/1.8 Jakarta;letter-spacing:.2em;color:#9feeff;text-align:center}
#film{position:fixed;inset:0;width:100%;height:100%;background:#000;object-fit:contain;opacity:0;pointer-events:none;transition:opacity 1.2s;z-index:3}
body.film #film{opacity:1}
#black{position:fixed;inset:0;background:#000;opacity:0;pointer-events:none;transition:opacity .8s;z-index:4}
body.black #black{opacity:1}
#hud{position:fixed;right:1.2%;top:1.2%;bottom:1.2%;width:min(560px,40vw);background:rgba(2,10,20,.92);border:1px solid rgba(80,230,255,.35);
  border-radius:10px;padding:14px 16px;font:400 13px/1.45 Jakarta;color:#cfefff;overflow:auto;display:none;z-index:10;cursor:auto}
#hud.show{display:block}
#hud h3{margin:0 0 8px;font:600 12px Jakarta;letter-spacing:.3em;color:#ffe2a8}
#hud .keys,#hud .quick,#hud .film-status{margin-bottom:10px;color:#9fc7d9}
#hud .quick span{display:inline-block;margin:2px 10px 2px 0}
#hud kbd{background:#0f2a3a;border:1px solid #2b6a86;border-radius:4px;padding:0 5px;font:600 11px Jakarta;color:#e9fbff}
#hud .row{padding:6px 8px;border-left:3px solid transparent;margin:2px 0;opacity:.6}
#hud .row.ai{color:#e9fbff}
#hud .row.host{color:#ffd9a0}
#hud .row.next{opacity:1;border-color:#3fe8ff;background:rgba(63,232,255,.08)}
#hud .row.now{opacity:1;border-color:#ffc46a;background:rgba(255,196,106,.12)}
#hud em{color:#ffc46a}
#hud .part{margin:12px 0 4px;font:600 11px Jakarta;letter-spacing:.2em;color:#3fe8ff}
#toast{position:fixed;left:50%;top:3%;transform:translate(-50%,-20px);background:rgba(2,14,26,.92);border:1px solid rgba(80,230,255,.4);
  padding:8px 16px;border-radius:8px;font:400 14px Jakarta;opacity:0;transition:all .3s;z-index:11}
#toast.show{opacity:1;transform:translate(-50%,0)}
</style>
</head>
<body>
<div id="stage"></div>
<div id="onair"><span class="live"><i></i>LIVE</span><span id="clock"></span><span class="ev">${SCRIPT.event.toUpperCase()}</span></div>
<div id="strap"><div class="n">${SCRIPT.name}</div><div class="s">AI CO-ANCHOR · ${SCRIPT.event}</div></div>
<div id="capband"></div>
<div id="caption"></div>
<video id="film" src="film.mp4" preload="auto" playsinline></video>
<div id="black"></div>
<div id="intro"><div class="t">${SCRIPT.name}</div><div class="h">PRESS ANY KEY OR CLICK TO BEGIN (ALLOW THE MICROPHONE)<br>F fullscreen · H operator panel · Space / clicker = next speech · S pause</div></div>
<div id="hud"></div>
<div id="toast"></div>
<input id="picker" type="file" accept="video/*" style="display:none">
<script>${js}</script>
</body>
</html>
`;
fs.writeFileSync(path.join(HERE, 'NIRMAAN.html'), html);
console.log(`NIRMAAN.html  ${(html.length / 1024 / 1024).toFixed(2)} MB`);
