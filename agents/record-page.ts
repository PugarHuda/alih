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
#bar button{background:var(--paper);color:var(--ink);padding:8px 14px}#bar select{font:inherit;padding:6px}
.w{transition:color .15s}.take.live .w.past{color:var(--slate)}.take.live .w.now{background:#FDE68A;box-shadow:0 0 0 3px #FDE68A;border-radius:2px}
#count{position:fixed;inset:0;display:none;align-items:center;justify-content:center;background:rgba(27,39,51,.82);color:#fff;font-size:min(40vw,320px);font-weight:800;z-index:9}
#count.on{display:flex}
@media (prefers-reduced-motion:reduce){.w{transition:none}}
</style>
<main>
<h1>Record the narration</h1>
<p>One paragraph per take. Press record, read it in your own voice at a calm pace, press stop. Listen back, redo it if you want, each take is sent to Claude as soon as you stop (iPhone works: open the owner link in Safari). Without the owner link, download each take instead.</p>
<p class="meta">After you press record, a 3-second countdown runs, then recording starts. The highlighted word shows the pace to read at; it pauses a little at each full stop. Set the pace at the bottom. Tip: a quiet room and a headset mic.</p>
${PARAGRAPHS.map((t, i) => {
  const n = String(i + 1).padStart(2, '0'), target = Math.round(t.split(/\s+/).length / 2.5);
  return `<section class="take" id="t${n}" data-n="${n}">
<div class="n">Take ${n} (about ${target} s)</div>
<p class="text">${t.split(' ').map((w) => `<span class="w">${esc(w)}</span>`).join(' ')}</p>
<div class="row"><button class="go">Record</button><span class="meta time">not recorded</span><audio controls hidden></audio><a class="dl" hidden download="${n}">Download take ${n}</a></div>
</section>`;
}).join('\n')}
</main>
<div id="count" aria-live="assertive"></div>
<div id="bar"><label>Pace <select id="pace"><option value="135">slower (135 wpm)</option><option value="150" selected>normal (150 wpm)</option><option value="165">faster (165 wpm)</option></select></label><span id="sum">0 of ${PARAGRAPHS.length} recorded</span><span id="len"></span><button id="send">Send to Claude</button><span id="sent"></span></div>
<script>
let stream, rec, chunks = [], current = null, started = 0, tick, busy = false;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function countdown() {
  const c = document.getElementById('count');
  c.classList.add('on');
  for (const n of [3, 2, 1]) { c.textContent = n; await sleep(1000); }
  c.classList.remove('on');
}
// Word start times at the chosen pace, with a short pause after each sentence or clause.
function schedule(words) {
  const per = 60 / Number(document.getElementById('pace').value);
  let t = 0;
  return words.map((w) => { const at = t; t += per + (/[.?!]$/.test(w.textContent) ? 0.45 : /[,:;]$/.test(w.textContent) ? 0.2 : 0); return at; });
}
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
  busy = true; sec.querySelector('.go').disabled = true;
  sec.scrollIntoView({ behavior: 'smooth', block: 'center' });
  await countdown();
  sec.querySelector('.go').disabled = false; busy = false;
  chunks = []; current = sec; started = Date.now();
  const words = [...sec.querySelectorAll('.w')], at = schedule(words);
  words.forEach((w) => w.classList.remove('past', 'now'));
  rec = new MediaRecorder(stream, MediaRecorder.isTypeSupported('audio/webm;codecs=opus') ? { mimeType: 'audio/webm;codecs=opus' } : {});
  rec.ondataavailable = (e) => chunks.push(e.data);
  rec.onstop = () => {
    const seconds = (Date.now() - started) / 1000, blob = new Blob(chunks, { type: rec.mimeType || 'audio/webm' });
    const url = URL.createObjectURL(blob), n = sec.dataset.n;
    takes[n] && URL.revokeObjectURL(takes[n].url);
    takes[n] = { url, seconds, blob };
    send(n).then(sentStatus);
    const audio = sec.querySelector('audio'), dl = sec.querySelector('.dl');
    audio.src = url; audio.hidden = false; dl.href = url; dl.hidden = false;
    sec.querySelector('.time').textContent = fmt(seconds);
    sec.classList.add('done'); summary();
  };
  rec.start();
  sec.classList.add('live'); const b = sec.querySelector('.go'); b.textContent = 'Stop'; b.classList.add('rec');
  tick = setInterval(() => {
    const e = (Date.now() - started) / 1000, i = at.filter((x) => x <= e).length - 1;
    words.forEach((w, j) => { w.classList.toggle('past', j < i); w.classList.toggle('now', j === i); });
    sec.querySelector('.time').textContent = 'recording ' + fmt(e) + (i >= words.length - 1 ? ' (end of text: press stop)' : '');
  }, 100);
}
function stop() {
  clearInterval(tick); rec.stop();
  current.querySelectorAll('.w').forEach((w) => w.classList.remove('past', 'now'));
  current.classList.remove('live'); const b = current.querySelector('.go'); b.textContent = 'Record again'; b.classList.remove('rec');
  const next = current.nextElementSibling; current = null;
  next?.classList.contains('take') && next.scrollIntoView({ behavior: 'smooth', block: 'center' });
}
document.querySelectorAll('.take .go').forEach((b) => b.onclick = async () => {
  const sec = b.closest('.take');
  if (busy) return;
  if (current === sec) return stop();
  if (current) stop();
  try { await start(sec); } catch (e) { sec.querySelector('.time').textContent = 'microphone blocked: allow it in the address bar and try again'; }
});
// Send takes to the local server, which saves them for video/prep.ts. Each take is also sent as soon as it stops.
let local = false;
// The owner's link carries #t=<token>; it is sent as a header, never in a URL the server logs.
const token = new URLSearchParams(location.hash.slice(1)).get('t') || '';
const auth = token ? { 'x-record-token': token } : {};
fetch('/record/can-send', { headers: auth }).then((r) => { local = r.status === 204; if (!local) { const b = document.getElementById('send'); b.disabled = true; b.title = 'open the owner link to send takes'; document.getElementById('sent').textContent = 'no send link: download each take'; } });
async function send(n) {
  const t = takes[n]; if (!local || !t) return false;
  const r = await fetch('/record/take/' + n, { method: 'POST', headers: { ...auth, 'content-type': (t.blob.type || 'audio/webm').split(';')[0] }, body: t.blob });
  t.sent = r.ok; return r.ok;
}
function sentStatus() { const s = Object.keys(takes).filter((n) => takes[n].sent); document.getElementById('sent').textContent = local ? s.length + ' sent to Claude' : 'no send link: download each take'; }
document.getElementById('send').onclick = async () => { for (const n of Object.keys(takes)) await send(n); sentStatus(); };
</script>`;
