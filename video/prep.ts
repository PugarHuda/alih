// Builds public/ for the Remotion video: one clip per narration paragraph, cut from the silent screen
// recordings in docs/video/ and fitted to that paragraph's voice track (trimmed, or the last frame held;
// never sped up), plus captions from the script, timed by each sentence's share of the track.
//
// Voice tracks: docs/video/narration/01.(m4a|mp3|wav|webm) … 10.* (record them at /record), one per paragraph of docs/VIDEO.md's
// narration. A missing track is estimated at 150 words a minute, so the cut can be previewed silent.
//   node prep.ts && npx remotion studio src/index.ts
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const ROOT = new URL('../', import.meta.url);
const CLIPS = new URL('docs/video/', ROOT);
const PUB = new URL('public/', import.meta.url);
mkdirSync(new URL('scenes/', PUB), { recursive: true });
mkdirSync(new URL('audio/', PUB), { recursive: true });
const p = (u: URL) => decodeURIComponent(u.pathname).replace(/^\/([A-Za-z]:)/, '$1');

const md = readFileSync(new URL('docs/VIDEO.md', ROOT), 'utf8');
const paras = [...md.split('## Narration')[1].matchAll(/^\d+\. (.+)$/gm)].map((m) => m[1]);

// [file, from, to] segments per paragraph. 7c is used once it has been recorded.
const SEG: [string, number, number][][] = [
  [['01-02-hero', 0, 14]],
  [['01-02-hero', 14, 32.4]],
  [['verify-in-browser', 0.5, 26.4]],
  [['04-businesses', 1, 22.1]],
  [['05a-hcs-decisions', 3, 13.5], ['05b-vault-schedule', 2, 13]],
  [['06-08-timeline', 0, 22]],
  [['07a-refused', 1, 15], ['07b-before-release', 1, 12.1], ...(existsSync(new URL('7c-approve.mp4', CLIPS)) ? [['7c-approve', 0, 9999] as [string, number, number]] : [])],
  [['06-08-timeline', 22, 39.4]],
  [['09a-earnout', 2, 19], ['09b-bazaar', 2, 12], ['09c-books', 0, 12.2]],
  [['01-02-hero', 0, 10]],
];
if (SEG.length !== paras.length) throw new Error(`${paras.length} paragraphs but ${SEG.length} scenes`);

const probe = (f: string) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
const GAP = 0.35; // breath after each paragraph
// Cut the silence before and after each take (the countdown, the tap on Stop), keep 0.15 s of air, and even
// out the loudness across takes. Nothing is sped up.
const TRIM = 'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.15,areverse,loudnorm=I=-16:TP=-1.5:LRA=11';
const VF = 'scale=1920:934,pad=1920:1080:0:73:color=0x1B2733,fps=30,format=yuv420p';

const scenes = paras.map((text, i) => {
  const n = String(i + 1).padStart(2, '0');
  const ext = ['m4a', 'mp3', 'wav', 'webm'].find((e) => existsSync(new URL(`narration/${n}.${e}`, CLIPS)));
  let audio: string | null = null, voice: number;
  if (ext) {
    // Browser recordings (webm from /record) carry no duration header: re-encode every track to m4a.
    audio = `audio/${n}.m4a`;
    execFileSync('ffmpeg', ['-v', 'error', '-y', '-i', p(new URL(`narration/${n}.${ext}`, CLIPS)), '-af', TRIM, '-ac', '1', '-ar', '48000', '-c:a', 'aac', '-b:a', '160k', p(new URL(audio, PUB))]);
    voice = probe(p(new URL(audio, PUB)));
  } else voice = text.split(/\s+/).length / 2.5;
  const duration = voice + GAP;

  // Concatenate the segments, then trim to the scene or hold the last frame up to it.
  const inputs = SEG[i].flatMap(([f, a, b]) => ['-ss', String(a), '-to', String(Math.min(b, probe(p(new URL(`${f}.mp4`, CLIPS))))), '-i', p(new URL(`${f}.mp4`, CLIPS))]);
  const k = SEG[i].length;
  const chain = SEG[i].map((_, j) => `[${j}:v]${VF}[v${j}]`).join(';') + ';' + SEG[i].map((_, j) => `[v${j}]`).join('') + `concat=n=${k}:v=1:a=0,tpad=stop_mode=clone:stop_duration=${Math.ceil(duration)}[out]`;
  execFileSync('ffmpeg', ['-v', 'error', '-y', ...inputs, '-filter_complex', chain, '-map', '[out]', '-t', duration.toFixed(3), '-an', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', p(new URL(`scenes/${n}.mp4`, PUB))]);

  // Captions: sentences, long ones split near 14 words, each timed by its share of the characters.
  const lines = text.match(/[^.!?:]+[.!?:]+["”]?|[^.!?:]+$/g)!.map((s) => s.trim()).flatMap((s) => {
    const w = s.split(' ');
    if (w.length <= 16) return [s];
    const parts = Math.ceil(w.length / 14), size = Math.ceil(w.length / parts);
    return Array.from({ length: parts }, (_, j) => w.slice(j * size, (j + 1) * size).join(' '));
  });
  const total = lines.reduce((a, l) => a + l.length, 0);
  let t = 0;
  const captions = lines.map((l) => { const c = { text: l, start: t, end: t + (voice * l.length) / total }; t = c.end; return c; });
  return { video: `scenes/${n}.mp4`, audio, duration, captions };
});

writeFileSync(new URL('scenes.json', PUB), JSON.stringify(scenes, null, 1));
const total = scenes.reduce((a, s) => a + s.duration, 0);
console.log(scenes.map((s, i) => `${i + 1}: ${s.duration.toFixed(1)}s ${s.audio ? 'voice' : 'estimated'}`).join('\n'));
console.log(`total ${Math.floor(total / 60)}:${String(Math.round(total % 60)).padStart(2, '0')}${total > 240 ? '  OVER 4:00, trim the script' : ''}`);
