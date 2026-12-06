// The demo: each scene is a screen recording with its voice track, captions from the script on top.
import { AbsoluteFill, Audio, OffthreadVideo, Sequence, staticFile, useCurrentFrame } from 'remotion';
import scenes from '../public/scenes.json';

export const FPS = 30;
type Scene = { video: string; audio: string | null; duration: number; captions: { text: string; start: number; end: number }[] };
const S = scenes as Scene[];
const frames = (s: number) => Math.round(s * FPS);
const starts = S.reduce<number[]>((a, s, i) => [...a, i ? a[i - 1] + frames(S[i - 1].duration) : 0], []);
export const totalFrames = starts.at(-1)! + frames(S.at(-1)!.duration);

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
  <AbsoluteFill style={{ background: '#1B2733' }}>
    {S.map((s, i) => (
      <Sequence key={i} from={starts[i]} durationInFrames={frames(s.duration)}>
        <OffthreadVideo src={staticFile(s.video)} muted />
        {s.audio && <Audio src={staticFile(s.audio)} />}
        <Caption captions={s.captions} />
      </Sequence>
    ))}
  </AbsoluteFill>
);
