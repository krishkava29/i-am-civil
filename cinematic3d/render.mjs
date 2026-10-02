// Drives headless Chromium (SwiftShader WebGL) to render the film frame by frame.
//   node render.mjs                         full film -> out/CIVIL_ENGINEERING_3D.mp4 (resumable)
//   node render.mjs --workers=2             parallel browsers (SwiftShader is already multithreaded)
//   node render.mjs --preview=12,40.5       PNG stills at global seconds -> out/preview/
//   node render.mjs --scene=konark --at=0.1,0.5,0.9   stills at fractions of one shot
//   node render.mjs --scale=0.5 ...         lower resolution for quick looks
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.dirname(HERE); // repo root, so /fonts and /cinematic3d are both served
const OUT = path.join(HERE, 'out');
const args = Object.fromEntries(process.argv.slice(2).map((a) => {
  const [k, v] = a.replace(/^--/, '').split('=');
  return [k, v ?? true];
}));
const CHROME = process.env.CHROME || (fs.existsSync('/opt/pw-browsers/chromium-1194/chrome-linux/chrome') ? '/opt/pw-browsers/chromium-1194/chrome-linux/chrome' : undefined);
const CHUNK = 240;

const TYPES = { '.js': 'text/javascript', '.mjs': 'text/javascript', '.html': 'text/html', '.json': 'application/json', '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg' };
function serve() {
  return new Promise((res) => {
    const srv = http.createServer((q, s) => {
      const f = path.join(ROOT, decodeURIComponent(q.url.split('?')[0]));
      if (!f.startsWith(ROOT)) return s.writeHead(403).end();
      fs.readFile(f, (e, d) => {
        if (e) return s.writeHead(404).end();
        s.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-store' });
        s.end(d);
      });
    });
    srv.listen(0, () => res(srv));
  });
}

async function openPage(port) {
  const browser = await chromium.launch({
    executablePath: CHROME,
    args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-gpu-sandbox', '--js-flags=--max-old-space-size=6144']
  });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('  [page]', m.text().slice(0, 300)); });
  page.on('pageerror', (e) => console.log('  [pageerror]', e.message));
  await page.goto(`http://localhost:${port}/cinematic3d/web/index.html?scale=${args.scale || 1}`);
  await page.waitForFunction(() => window.FILM?.ready || window.FILM_ERROR, null, { timeout: 120000 });
  const err = await page.evaluate(() => window.FILM_ERROR);
  if (err) throw new Error(err);
  return { browser, page };
}
const grab = async (page, f) => {
  const url = await page.evaluate((f) => window.FILM.frame(f), f);
  return Buffer.from(url.slice(url.indexOf(',') + 1), 'base64');
};

function ffmpeg(argv) {
  return new Promise((res, rej) => {
    const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...argv], { stdio: ['pipe', 'inherit', 'inherit'] });
    p.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c))));
  });
}
function encoder(file, fps) {
  const p = spawn('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '17', '-pix_fmt', 'yuv420p', '-r', String(fps), file], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((res, rej) => p.on('exit', (c) => (c === 0 ? res() : rej(new Error('ffmpeg exit ' + c)))));
  return { write: (buf) => new Promise((r) => (p.stdin.write(buf) ? r() : p.stdin.once('drain', r))), end: () => { p.stdin.end(); return done; } };
}

// Final film: two-pass x264 sized to stay under GitHub's 100 MB file limit, plus a small 720p copy.
async function mux(video) {
  const final = path.join(HERE, 'CIVIL_ENGINEERING_3D.mp4');
  const audioK = 192;
  const videoK = Math.floor((93 * 8 * 1024) / TL.duration - audioK);
  const common = ['-i', video, '-vf', 'hqdn3d=1.2:1.2:2.5:2.5', '-c:v', 'libx264', '-preset', 'slow', '-b:v', `${videoK}k`, '-pix_fmt', 'yuv420p'];
  const log = path.join(OUT, 'x264pass');
  await ffmpeg([...common, '-pass', '1', '-passlogfile', log, '-an', '-f', 'mp4', '/dev/null']);
  await ffmpeg([...common, '-pass', '2', '-passlogfile', log, '-i', path.join(OUT, 'mix.wav'), '-map', '0:v', '-map', '1:a',
    '-af', 'loudnorm=I=-14:TP=-1.0:LRA=11', '-c:a', 'aac', '-b:a', `${audioK}k`, '-ar', '48000', '-shortest', '-movflags', '+faststart', final]);
  const small = path.join(HERE, 'preview', 'CIVIL_ENGINEERING_3D_720p.mp4');
  fs.mkdirSync(path.dirname(small), { recursive: true });
  await ffmpeg(['-i', final, '-vf', 'scale=1280:720', '-c:v', 'libx264', '-preset', 'medium', '-crf', '28', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', small]);
  console.log('wrote', final, 'and', small);
}

const srv = await serve();
const port = srv.address().port;
const TL = JSON.parse(fs.readFileSync(path.join(OUT, 'timeline.json'), 'utf8'));
const FPS = TL.fps;
const TOTAL = Math.ceil(TL.duration * FPS);

try {
  if (args.mux) {
    await mux(path.join(OUT, 'video.mp4'));
  } else if (args.clip) {
    // a standalone preview clip with sound: --clip=startSec,endSec [--out=name.mp4]
    const [a, b] = String(args.clip).split(',').map(Number);
    const out = path.join(HERE, 'preview', args.out || `clip_${a}-${b}.mp4`);
    fs.mkdirSync(path.dirname(out), { recursive: true });
    const tmp = path.join(OUT, 'clip_video.mp4');
    const { browser, page } = await openPage(port);
    const enc = encoder(tmp, FPS);
    const f0 = Math.round(a * FPS);
    const f1 = Math.min(TOTAL, Math.round(b * FPS));
    const t0 = Date.now();
    for (let f = f0; f < f1; f++) {
      await enc.write(await grab(page, f));
      if ((f - f0) % 48 === 47) console.log(`  ${f - f0 + 1}/${f1 - f0} frames, ${((Date.now() - t0) / (f - f0 + 1) / 1000).toFixed(2)}s/frame`);
    }
    await enc.end();
    await browser.close();
    await ffmpeg(['-i', tmp, '-ss', String(f0 / FPS), '-t', String((f1 - f0) / FPS), '-i', path.join(OUT, 'mix.wav'), '-map', '0:v', '-map', '1:a',
      '-c:v', 'libx264', '-crf', '22', '-preset', 'medium', '-pix_fmt', 'yuv420p', '-af', 'loudnorm=I=-14:TP=-1.0', '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-shortest', '-movflags', '+faststart', out]);
    console.log('wrote', out);
  } else if (args.preview || args.scene) {
    const dir = path.join(OUT, 'preview');
    fs.mkdirSync(dir, { recursive: true });
    let times;
    if (args.scene) {
      const shot = TL.shots.find((s) => s.scene === args.scene);
      if (!shot) throw new Error('no scene ' + args.scene);
      const at = String(args.at || '0.1,0.5,0.9').split(',').map(Number);
      times = at.map((a) => (a <= 1 ? shot.start + a * (shot.end - shot.start) : shot.start + a));
    } else times = String(args.preview).split(',').map(Number);
    const { browser, page } = await openPage(port);
    for (const t of times) {
      const t0 = Date.now();
      const buf = await grab(page, Math.round(t * FPS));
      const name = `${args.scene || 'film'}_${t.toFixed(2)}.jpg`;
      fs.writeFileSync(path.join(dir, name), buf);
      console.log(`  ${name}  ${Date.now() - t0}ms`);
    }
    await browser.close();
  } else {
    const from = Math.floor((+args.from || 0) * FPS);
    const to = Math.min(TOTAL, args.to ? Math.ceil(+args.to * FPS) : TOTAL);
    const cdir = path.join(OUT, 'chunks');
    fs.mkdirSync(cdir, { recursive: true });
    const chunks = [];
    for (let c = Math.floor(from / CHUNK); c * CHUNK < to; c++) chunks.push(c);
    const todo = chunks.filter((c) => !fs.existsSync(path.join(cdir, `c_${String(c).padStart(4, '0')}.mp4`)));
    console.log(`${TOTAL} frames total, ${chunks.length} chunks in range, ${todo.length} to render`);
    const started = Date.now();
    let doneFrames = 0;
    const workers = Math.max(1, +(args.workers || 1));
    await Promise.all(Array.from({ length: workers }, async (_, w) => {
      let ctx = null;
      while (todo.length) {
        const c = todo.shift();
        ctx ||= await openPage(port);
        const file = path.join(cdir, `c_${String(c).padStart(4, '0')}.mp4`);
        const tmp = file.replace('.mp4', '.tmp.mp4');
        const enc = encoder(tmp, FPS);
        const a = c * CHUNK;
        const b = Math.min(TOTAL, a + CHUNK);
        for (let f = a; f < b; f++) {
          await enc.write(await grab(ctx.page, f));
          doneFrames++;
        }
        await enc.end();
        fs.renameSync(tmp, file);
        const el = (Date.now() - started) / 1000;
        const left = todo.length * CHUNK / (doneFrames / el);
        console.log(`  [w${w}] chunk ${c} (${(a / FPS).toFixed(1)}–${(b / FPS).toFixed(1)}s) ${(el / doneFrames).toFixed(2)}s/frame, ~${(left / 60).toFixed(0)} min left`);
        // fresh browser every few chunks keeps memory flat
        if (c % 6 === 5) {
          await ctx.browser.close();
          ctx = null;
        }
      }
      if (ctx) await ctx.browser.close();
    }));
    const all = [];
    for (let c = 0; c * CHUNK < TOTAL; c++) all.push(path.join(cdir, `c_${String(c).padStart(4, '0')}.mp4`));
    if (all.every((f) => fs.existsSync(f))) {
      fs.writeFileSync(path.join(cdir, 'list.txt'), all.map((f) => `file '${f}'`).join('\n'));
      const video = path.join(OUT, 'video.mp4');
      await ffmpeg(['-f', 'concat', '-safe', '0', '-i', path.join(cdir, 'list.txt'), '-c', 'copy', video]);
      await mux(video);
    } else console.log('range done; other chunks still missing, so no final mux yet');
  }
} finally {
  srv.close();
}
