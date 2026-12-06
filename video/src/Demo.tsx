// The demo: each scene is a screen recording with its voice track, captions from the script on top, a chapter
// label in the top band, and zoom-and-box callouts (src/highlights.ts) on the part the voice is talking about.
import { AbsoluteFill, Audio, Easing, interpolate, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import scenes from '../public/scenes.json';
import { CALLOUTS, type Callout } from './highlights';

export const FPS = 30;
type Scene = { video: string; audio: string | null; duration: number; captions: { text: string; start: number; end: number }[] };
const S = scenes as Scene[];
const frames = (s: number) => Math.round(s * FPS);
const starts = S.reduce<number[]>((a, s, i) => [...a, i ? a[i - 1] + frames(S[i - 1].duration) : 0], []);
export const totalFrames = starts.at(-1)! + frames(S.at(-1)!.duration);
const CHAPTERS = ['The claim and the audit', 'Why revenue is easy to fake', 'Check it yourself', 'The business is its ENS name', 'The buyer agent on Hedera',
  'The court', 'Governed by Bloxchain', 'A clean sale', 'Earn-out and the bazaar', 'alih'];
const TEAL = '#3FC1A8';
const EASE = Easing.bezier(0.33, 0, 0.2, 1);

/** 0 → 1 → 0 over a callout: half a second in, half a second out. */
const amount = (t: number, c: Callout) =>
  interpolate(t, [c.from, c.from + 0.5, c.to - 0.5, c.to], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: EASE });

const Shot = ({ video, callouts }: { video: string; callouts: Callout[] }) => {
  const t = useCurrentFrame() / FPS;
  const live = callouts.map((c) => ({ c, p: amount(t, c) })).filter((x) => x.p > 0);
  const z = live.find((x) => x.c.zoom);
  const [x, y, w, h] = z?.c.box ?? [960, 540, 0, 0];
  const scale = z ? 1 + (z.c.zoom! - 1) * z.p : 1;
  return (
    <AbsoluteFill style={{ transform: `scale(${scale})`, transformOrigin: `${x + w / 2}px ${y + h / 2}px` }}>
      <OffthreadVideo src={staticFile(video)} muted />
      {live.map(({ c, p }, i) => (
        <div key={i} style={{ position: 'absolute', left: c.box[0], top: c.box[1], width: c.box[2], height: c.box[3], borderRadius: 10,
          border: `4px solid ${TEAL}`, opacity: p, boxShadow: `0 0 0 9999px rgba(15,23,31,${0.22 * p}), 0 0 24px rgba(63,193,168,${0.55 * p})`,
          transform: `scale(${0.96 + 0.04 * p})` }} />
      ))}
    </AbsoluteFill>
  );
};

const Chapter = ({ n, text }: { n: number; text: string }) => {
  const f = useCurrentFrame();
  const o = interpolate(f, [0, 12], [0, 1], { extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 48, top: 18, display: 'flex', alignItems: 'center', gap: 14, opacity: o,
      fontFamily: 'Segoe UI, Arial, sans-serif', color: '#EEF1F4', fontSize: 26, fontWeight: 600 }}>
      <span style={{ background: TEAL, color: '#1B2733', borderRadius: 8, padding: '2px 12px', fontWeight: 800 }}>{n}</span>{text}
    </div>
  );
};

const Caption = ({ captions }: { captions: Scene['captions'] }) => {
  const t = useCurrentFrame() / FPS;
  const c = captions.find((c) => t >= c.start && t < c.end);
  if (!c) return null;
  return (
    <AbsoluteFill style={{ justifyContent: 'flex-end', alignItems: 'center', paddingBottom: 18 }}>
      <div style={{ maxWidth: 1500, padding: '10px 22px', borderRadius: 10, background: 'rgba(27,39,51,0.88)', color: '#EEF1F4',
        fontFamily: 'Segoe UI, Arial, sans-serif', fontSize: 38, fontWeight: 600, lineHeight: 1.3, textAlign: 'center' }}>{c.text}</div>
    </AbsoluteFill>
  );
};

export const Demo = () => (
  <AbsoluteFill style={{ background: '#1B2733', overflow: 'hidden' }}>
    {S.map((s, i) => (
      <Sequence key={i} from={starts[i]} durationInFrames={frames(s.duration)}>
        <Shot video={s.video} callouts={CALLOUTS[i] ?? []} />
        <AbsoluteFill style={{ background: 'linear-gradient(#1B2733 0, #1B2733 73px, transparent 73px)' }} />
        <Chapter n={i + 1} text={CHAPTERS[i] ?? ''} />
        {s.audio && <Audio src={staticFile(s.audio)} />}
        <Caption captions={s.captions} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
