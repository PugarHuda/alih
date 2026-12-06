// /record: a teleprompter for the demo narration. Each paragraph of docs/VIDEO.md is recorded on its own
// in the browser (MediaRecorder) and downloaded as NN.webm for video/prep.ts. Nothing is uploaded.
// The paragraphs come from a JSON copy of docs/VIDEO.md's narration (a JSON import is bundled on Vercel; a
// file read is not). agents/narration.test.ts fails when the two drift.
import NARRATION from './narration.json' with { type: 'json' };

export const PARAGRAPHS: string[] = NARRATION;
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);

export const recordPage = () => `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>alih: record the narration</title>
<link href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;600;800&display=swap" rel="stylesheet">
<style>
:root{--paper:#EEF1F4;--ink:#1B2733;--real:#1F7A6D;--slate:#6B7785;--rule:#CDD4DC;--bad:#B3261E;--link:#2B4FD8}
*{box-sizing:border-box}body{margin:0;background:var(--paper);color:var(--ink);font:17px/1.55 "Public Sans",system-ui,sans-serif;font-variant-numeric:tabular-nums}
main{max-width:920px;margin:0 auto;padding:48px 24px 120px}h1{font-size:clamp(30px,5vw,44px);line-height:1.05;font-weight:800;letter-spacing:-.02em;margin:0 0 14px}
p{max-width:68ch}.take{border-top:1px solid var(--rule);padding:28px 0}.take.done .n{color:var(--real)}
.n{font-weight:800;font-size:15px;color:var(--slate)}.text{font-size:26px;line-height:1.45;margin:8px 0 16px;max-width:none}
.take.live .text{color:#000}.take.live{background:#fff;margin:0 -24px;padding:28px 24px}
.row{display:flex;gap:12px;align-items:center;flex-wrap:wrap}
button{font:inherit;font-weight:600;padding:10px 18px;border:0;background:var(--ink);color:var(--paper);cursor:pointer}
button.rec{background:var(--bad)}button:focus-visible,a:focus-visible{outline:3px solid var(--link);outline-offset:2px}
.meta{color:var(--slate);font-size:15px}a{color:var(--link)}audio{height:36px}
#bar{position:fixed;left:0;right:0;bottom:0;background:var(--ink);color:var(--paper);padding:12px 24px;display:flex;gap:18px;align-items:center;justify-content:center;font-size:15px}
#bar button{background:var(--paper);color:var(--ink);padding:8px 14px}
</style>
<main>
<h1>Record the narration</h1>
<p>One paragraph per take. Press record, read it in your own voice at a calm pace, press stop. Listen back, redo it if you want, then download every take and put the files in <code>docs/video/narration/</code>. Your voice stays in this browser: nothing is uploaded.</p>
<p class="meta">Tip: a quiet room and a headset mic. Leave half a second of silence before you start and after you finish.</p>
${PARAGRAPHS.map((t, i) => {
  const n = String(i + 1).padStart(2, '0'), target = Math.round(t.split(/\s+/).length / 2.5);
  return `<section class="take" id="t${n}" data-n="${n}">
<div class="n">Take ${n} (about ${target} s)</div>
<p class="text">${esc(t)}</p>
<div class="row"><button class="go">Record</button><span class="meta time">not recorded</span><audio controls hidden></audio><a class="dl" hidden download="${n}.webm">Download ${n}.webm</a></div>
</section>`;
}).join('\n')}
</main>
<div id="bar"><span id="sum">0 of ${PARAGRAPHS.length} recorded</span><span id="len"></span><button id="all">Download all</button></div>
<script>
let stream, rec, chunks = [], current = null, started = 0, tick;
const takes = {};
const fmt = (s) => Math.floor(s / 60) + ':' + String(Math.round(s % 60)).padStart(2, '0');
function summary() {
  const done = Object.values(takes);
  document.getElementById('sum').textContent = done.length + ' of ${PARAGRAPHS.length} recorded';
  const total = done.reduce((a, t) => a + t.seconds + 0.6, 0);
  document.getElementById('len').textContent = done.length ? 'video length so far ' + fmt(total) + (total > 240 ? ' (over 4:00: read a little faster)' : '') : '';
}
async function start(sec) {
  stream ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
  chunks = []; current = sec; started = Date.now();
  rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus' } : {});
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.onstop = () => {
    const seconds = (Date.now() - started) / 1000, blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
    const url = URL.createObjectURL(blob), n = sec.dataset.n;
    takes[n] && URL.revokeObjectURL(takes[n].url);
    takes[n] = { url, seconds };
    const audio = sec.querySelector('audio'), dl = sec.querySelector('.dl');
    audio.src = url; audio.hidden = false; dl.href = url; dl.hidden = false;
    sec.querySelector('.time').textContent = fmt(seconds);
    sec.classList.add('done'); summary();
  };
  rec.start();
  sec.classList.add('live'); const b = sec.querySelector('.go'); b.textContent = 'Stop'; b.classList.add('rec');
  tick = setInterval(() => sec.querySelector('.time').textContent = 'recording ' + fmt((Date.now() - started) / 1000), 250);
}
function stop() {
  clearInterval(tick); rec.stop();
  current.classList.remove('live'); const b = current.querySelector('.go'); b.textContent = 'Record again'; b.classList.remove('rec');
  const next = current.nextElementSibling; current = null;
  next?.classList.contains('take') && next.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
document.querySelectorAll('.take .go').forEach((b) => b.onclick = async () => {
  const sec = b.closest('.take');
  if (current === sec) return stop();
  if (current) stop();
  try { await start(sec); } catch (e) { sec.querySelector('.time').textContent = 'microphone blocked: allow it in the address bar and try again'; }
});
document.getElementById('all').onclick = async () => {
  for (const sec of document.querySelectorAll('.take.done')) { sec.querySelector('.dl').click(); await new Promise((r) => setTimeout(r, 400)); }
};
</script>`;
