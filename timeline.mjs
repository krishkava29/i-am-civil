// Turns script.txt into a beat-quantised timeline shared by the renderer and the score.
import { readFileSync, writeFileSync } from 'node:fs';

export const BPM = 100;
export const BEAT = 60 / BPM;
export const FPS = 30;
const LEAD_IN = 4; // beats of black before the title

const words = (s) => s.split(/\s+/).filter(Boolean).length;
const isCaps = (s) => /[A-Z]/.test(s) && s === s.toUpperCase();
const endsSentence = (s) => /[.?!]$/.test(s.trim());

// Which illustration each section uses, in script order.
const SECTION_IDS = {
  '1': 'cave', '2': 'brick', '3': 'harappa', '4': 'water', '5': 'fort', '6': 'monuments',
  '7': 'bridge', '8': 'steel', '9': 'height', '10': 'india', '11': 'human', '12': 'green',
  '13': 'digital', '14': 'future', 'THE SILENCE': 'silence', 'VOICE': 'voice'
};

// Montage word -> illustration flashed behind it.
export const MONTAGE_SCENES = {
  CAVE: 'cave', BRICK: 'brick', HOME: 'human', HARAPPA: 'harappa', FORT: 'fort', MONUMENT: 'monuments',
  DAM: 'water', BRIDGE: 'bridge', STEEL: 'steel', RCC: 'steel', SKYSCRAPER: 'height',
  'STATUE OF UNITY': 'india', 'GREEN BUILDING': 'green', '3D PRINTING': 'future', BIM: 'digital',
  AI: 'digital', 'FUTURE CITY': 'future'
};

function lineBeats(text) {
  return Math.max(2, Math.min(9, Math.round(0.9 + 0.45 * words(text))));
}

export function buildTimeline(scriptPath = new URL('./script.txt', import.meta.url)) {
  const paras = readFileSync(scriptPath, 'utf8')
    .split(/\n\s*\n/)
    .map((p) => p.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((p) => p.length);

  const cues = [];
  const sections = [];
  const hits = []; // { beat, strength } musical accents
  let beat = LEAD_IN;
  let section = null;

  const openSection = (id) => {
    if (section) section.endBeat = beat;
    section = { id, startBeat: beat };
    sections.push(section);
  };

  // Title
  const [title, ...rest] = paras.shift();
  openSection('prologue');
  cues.push({ type: 'title', title, subtitle: rest.join(' '), startBeat: beat, endBeat: beat + 10 });
  hits.push({ beat, strength: 1 });
  beat += 10;

  // Group paragraphs into cards: a paragraph without closing punctuation runs on into the next.
  for (let i = 0; i < paras.length; i++) {
    const p = paras[i];
    const head = p[0];

    const chapter = head.match(/^CHAPTER (\d+) (.+)$/) || head.match(/^(FINAL) (.+)$/);
    if (chapter && p.length === 1) {
      const key = chapter[1] === 'FINAL' ? chapter[2] : chapter[1];
      openSection(SECTION_IDS[key]);
      const label = chapter[1] === 'FINAL' ? 'FINAL' : `CHAPTER ${chapter[1]}`;
      cues.push({ type: 'chapter', label, title: chapter[2], startBeat: beat, endBeat: beat + 6 });
      hits.push({ beat, strength: 1, riser: true });
      beat += 6;
      continue;
    }

    // The keyword montage: one word per beat.
    if (p.length > 8 && p.every((l) => isCaps(l) && !endsSentence(l))) {
      openSection('montage');
      p.forEach((w, k) => {
        const len = k === p.length - 1 ? 4 : 1;
        cues.push({ type: 'montage', text: w, scene: MONTAGE_SCENES[w] || 'future', startBeat: beat, endBeat: beat + len });
        hits.push({ beat, strength: k === p.length - 1 ? 1 : 0.6 });
        beat += len;
      });
      continue;
    }

    // The closing lockup: everything from "CIVIL ENGINEERING" to the end stays on screen together.
    if (head === 'CIVIL ENGINEERING') {
      openSection('finale');
      const lines = [p, ...paras.slice(i + 1)].flat();
      const card = { type: 'finale', lines: [], startBeat: beat };
      lines.forEach((text, k) => {
        card.lines.push({ text, atBeat: beat, caps: true });
        hits.push({ beat, strength: k === 0 ? 1 : 0.7 });
        beat += k === 0 ? 4 : 5;
      });
      beat += 8;
      card.endBeat = beat;
      cues.push(card);
      break;
    }

    const lines = [...p];
    while (!endsSentence(lines[lines.length - 1]) && i + 1 < paras.length && lines.length < 6) {
      const next = paras[i + 1];
      if (/^(CHAPTER \d+|FINAL) /.test(next[0]) || next[0] === 'CIVIL ENGINEERING') break;
      if (next.length > 8) break;
      lines.push(...next);
      i++;
    }

    const card = { type: 'card', lines: [], startBeat: beat };
    lines.forEach((text, k) => {
      card.lines.push({ text, atBeat: beat, caps: isCaps(text) });
      if (isCaps(text) && words(text) <= 6) hits.push({ beat, strength: lines.length === 1 ? 0.8 : 0.45 });
      // Short items inside a stacked list land quicker than standalone lines.
      const inList = lines.length > 2 && k < lines.length - 1 && words(text) <= 3;
      beat += inList ? 1.5 : lineBeats(text);
    });
    const last = lines[lines.length - 1];
    beat += isCaps(last) ? 2 : 1;
    card.endBeat = beat;
    cues.push(card);
  }
  section.endBeat = beat;

  const toSec = (b) => +(b * BEAT).toFixed(4);
  const out = {
    bpm: BPM,
    fps: FPS,
    duration: toSec(beat + 6), // tail for the fade-out
    sections: sections.map((s) => ({ id: s.id, start: toSec(s.startBeat), end: toSec(s.endBeat) })),
    cues: cues.map((c) => ({
      ...c,
      start: toSec(c.startBeat),
      end: toSec(c.endBeat),
      lines: c.lines?.map((l) => ({ ...l, at: toSec(l.atBeat) }))
    })),
    hits: hits.map((h) => ({ ...h, t: toSec(h.beat) }))
  };
  return out;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const tl = buildTimeline();
  writeFileSync(new URL('./timeline.json', import.meta.url), JSON.stringify(tl, null, 1));
  const m = Math.floor(tl.duration / 60);
  const s = Math.round(tl.duration % 60);
  console.log(`${tl.cues.length} cues, ${tl.sections.length} sections, ${m}m${String(s).padStart(2, '0')}s`);
  for (const s of tl.sections) console.log(`  ${s.id.padEnd(10)} ${s.start.toFixed(1)} → ${s.end.toFixed(1)}`);
}
