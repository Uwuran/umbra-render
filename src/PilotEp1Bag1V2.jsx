import React, { useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame,
  useVideoConfig, interpolate, spring, delayRender, continueRender, Easing,
} from 'remotion';
import timing from '../public/timing2.json';

const FPS = 30;
const beatStart = {};
const beatDur = {};
timing.beats.forEach((b) => { beatStart[b.id] = b.start; beatDur[b.id] = b.dur; });
const lineAt = {};
timing.lines.forEach((l) => { lineAt[l.id] = l; });

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts-komik2'));
  useState(() => {
    const f = new FontFace('Montserrat', `url(${staticFile('fonts/Montserrat-ExtraBold.ttf')})`, { weight: '800' });
    f.load().then((lf) => { document.fonts.add(lf); continueRender(handle); }).catch(() => continueRender(handle));
  });
};

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
const lin = (f, a, b, c, d, e = ease) => interpolate(f, [a, b], [c, d], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e,
});

/* ---------------- panel with in-panel life ----------------
   layers: base painting (camera) / haze band drift / FG occluder (faster parallax)
   / dust motes / breathing / fear tremble — every panel declares >=1 internal motion */
const Panel = ({
  src, dur, s0 = 1, s1 = 1.08, fx = 50, fy = 40, tx = 0, ty = 0,
  fg = null, fgDrift = 26, haze = false, motes = false,
  breathe = 0, tremble = 0, freezeWin = null, children, style,
}) => {
  const frame = useCurrentFrame();
  let scale = lin(frame, 0, dur, s0, s1);
  if (freezeWin) { // hitstop: camera holds dead still inside the window
    const [a, b, sa] = freezeWin;
    if (frame >= a && frame < b) scale = sa;
    else if (frame >= b) scale = lin(frame, b, dur, sa, s1);
  }
  if (breathe) scale *= 1 + breathe * Math.sin(frame * 0.16);
  const txx = lin(frame, 0, dur, 0, tx) + (tremble ? Math.sin(frame * 2.7) * tremble : 0);
  const tyy = lin(frame, 0, dur, 0, ty) + (tremble ? Math.cos(frame * 3.4) * tremble * 0.7 : 0);
  const fgX = lin(frame, 0, dur, 0, -fgDrift);
  const hazeX = lin(frame, 0, dur, -60, 60, Easing.linear);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', overflow: 'hidden', ...style }}>
      <Img
        src={staticFile(`panels/${src}`)}
        style={{
          width: '100%', height: '100%', objectFit: 'cover',
          objectPosition: `${fx}% ${fy}%`,
          transform: `scale(${scale}) translate(${txx}px, ${tyy}px)`,
        }}
      />
      {haze && (
        <div style={{
          position: 'absolute', top: '18%', left: -200, width: 1480, height: 420,
          transform: `translateX(${hazeX}px)`, pointerEvents: 'none', opacity: 0.10,
          background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)',
          filter: 'blur(28px)', mixBlendMode: 'screen',
        }} />
      )}
      {motes && <Motes seed={src.length * 7 + src.charCodeAt(1)} />}
      {fg && (
        <Img
          src={staticFile(`panels/${fg}`)}
          style={{
            position: 'absolute', bottom: -30, left: '-7.5%', width: '115%',
            transform: `translateX(${fgX}px)`, pointerEvents: 'none',
          }}
        />
      )}
      {children}
    </AbsoluteFill>
  );
};

/* deterministic drifting dust motes */
const Motes = ({ seed = 5 }) => {
  const frame = useCurrentFrame();
  const dots = [];
  for (let i = 0; i < 14; i++) {
    const px = ((seed * 131 + i * 271) % 100) / 100;
    const py0 = ((seed * 57 + i * 173) % 100) / 100;
    const drift = ((frame * (0.14 + (i % 5) * 0.05) + i * 37) % 115) / 100;
    const py = 1.08 - drift;
    const op = 0.05 + 0.05 * Math.sin(frame * 0.05 + i * 1.7);
    dots.push(
      <div key={i} style={{
        position: 'absolute', left: `${(px * 100 + Math.sin(frame * 0.02 + i) * 1.2).toFixed(2)}%`,
        top: `${(py * 100).toFixed(2)}%`, width: 5 + (i % 3) * 3, height: 5 + (i % 3) * 3,
        borderRadius: '50%', backgroundColor: '#fff', opacity: Math.max(0.015, op),
        filter: 'blur(1.5px)', pointerEvents: 'none',
      }} />,
    );
  }
  return <>{dots}</>;
};

/* manga focus / speed lines radiating from a focal point */
const SpeedLines = ({ cx = 50, cy = 32, from = 0, hold = 16, peak = 0.34 }) => {
  const frame = useCurrentFrame();
  if (frame < from || frame > from + hold) return null;
  const t = (frame - from) / hold;
  const op = peak * Math.sin(Math.PI * Math.min(t * 1.15, 1));
  const lines = [];
  for (let i = 0; i < 44; i++) {
    const ang = (i / 44) * Math.PI * 2 + 0.06 * Math.sin(i * 7.3);
    const r0 = 120 + (i % 5) * 26;
    const r1 = 1050 + (i % 4) * 90;
    lines.push(
      <line key={i}
        x1={540 + Math.cos(ang) * r0} y1={960 * (cy / 50) + Math.sin(ang) * r0 * 1.4}
        x2={540 + Math.cos(ang) * r1} y2={960 * (cy / 50) + Math.sin(ang) * r1 * 1.4}
        stroke="#fff" strokeWidth={2 + (i % 3)} opacity={0.5 + (i % 4) * 0.14} />,
    );
  }
  return (
    <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: op, pointerEvents: 'none' }}
      viewBox="0 0 1080 1920" preserveAspectRatio="none">
      {lines}
    </svg>
  );
};

/* shadow-silhouette wipe (Nara's edge sweeps the frame) */
const ShadowWipe = ({ dur, mode }) => { // mode: 'in' covers at beat end, 'out' uncovers at beat start
  const frame = useCurrentFrame();
  const W = 8;
  let x = null;
  if (mode === 'in' && frame >= dur - W) x = lin(frame, dur - W, dur, -125, 0, Easing.in(ease));
  if (mode === 'out' && frame < W + 2) x = lin(frame, 0, W + 2, 0, 125, Easing.out(ease));
  if (x === null) return null;
  return (
    <div style={{
      position: 'absolute', top: -80, bottom: -80, left: 0, width: '125%',
      transform: `translateX(${x}%)`, pointerEvents: 'none',
      background: 'radial-gradient(ellipse 90% 60% at 30% 40%, #000 62%, rgba(0,0,0,0.92) 78%, rgba(0,0,0,0) 100%)',
      filter: 'blur(6px)',
    }} />
  );
};

/* dip to black — used ONCE (title -> story start, the time-passage) */
const Dip = ({ dur, edge }) => {
  const frame = useCurrentFrame();
  const op = edge === 'out'
    ? lin(frame, dur - 6, dur, 0, 1, Easing.linear)
    : lin(frame, 0, 5, 1, 0, Easing.linear);
  if (op <= 0) return null;
  return <AbsoluteFill style={{ backgroundColor: '#000', opacity: op, pointerEvents: 'none' }} />;
};

/* ---------------- light flicker glow (v1) ---------------- */
const Glow = ({ x, y, r = 300, base = 0.10, amp = 0.05, speed = 1 }) => {
  const frame = useCurrentFrame();
  const n = Math.sin(frame * 0.11 * speed) + Math.sin(frame * 0.043 * speed + 1.7) * 0.7
    + Math.sin(frame * 0.31 * speed + 0.4) * 0.35;
  const dip = (Math.sin(frame * 0.017 * speed + 2.0) > 0.96) ? 0.45 : 1;
  const op = Math.max(0.015, (base + amp * n * 0.5) * dip);
  return (
    <div style={{
      position: 'absolute', left: `calc(${x}% - ${r}px)`, top: `calc(${y}% - ${r}px)`,
      width: r * 2, height: r * 2, borderRadius: '50%', pointerEvents: 'none',
      background: 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 62%)',
      opacity: op, mixBlendMode: 'screen',
    }} />
  );
};

/* phone screen glow: swells on the buzz (already heard), settles, swells at the message */
const PhoneGlow = ({ strong = false }) => {
  const frame = useCurrentFrame();
  const a = strong ? 0.30 : 0.22;
  const env = Math.max(
    lin(frame, 0, 4, a, a * 0.45, Easing.linear),
    lin(frame, 15, 21, a * 0.4, a, Easing.linear) * lin(frame, 26, 40, 1, 0.55, Easing.linear),
  );
  return (
    <div style={{
      position: 'absolute', left: '18%', top: '30%', width: '64%', height: '34%',
      background: 'radial-gradient(ellipse, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 65%)',
      opacity: env, mixBlendMode: 'screen', pointerEvents: 'none', filter: 'blur(6px)',
    }} />
  );
};

/* ---------------- film grain + vignette (v1) ---------------- */
const Grain = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 97;
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.07, pointerEvents: 'none' }}>
        <filter id="gr2"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#gr2)" />
      </svg>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)',
      }} />
    </>
  );
};

/* ---------------- text furniture (v1 system, unchanged) ---------------- */
const NarrBox = ({ text, show }) => {
  const frame = useCurrentFrame();
  const op = lin(frame, show[0], show[0] + 5, 0, 1, Easing.linear)
    * lin(frame, show[1] - 4, show[1], 1, 0, Easing.linear);
  if (op <= 0) return null;
  return (
    <div style={{
      position: 'absolute', top: '5.5%', left: '7%', width: '86%', opacity: op,
      backgroundColor: 'rgba(8,8,8,0.93)', border: '3px solid #f2f2f2',
      padding: '26px 30px', boxSizing: 'border-box',
    }}>
      <div style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 39,
        lineHeight: 1.38, color: '#fff', letterSpacing: 0.3,
      }}>{text}</div>
    </div>
  );
};

const Balloon = ({ text, show, pos, nara = false, tail = 'down' }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - Math.max(show[0], 0), fps, config: { damping: 13, stiffness: 210, mass: 0.7 } });
  const op = lin(frame, show[1] - 4, show[1], 1, 0, Easing.linear);
  if (frame < show[0] || op <= 0) return null;
  const tailStyle = nara
    ? { backgroundColor: '#0a0a0a', borderRight: '4px solid #fff', borderBottom: '4px solid #fff' }
    : { backgroundColor: '#fff', borderRight: '4px solid #111', borderBottom: '4px solid #111' };
  return (
    <div style={{
      position: 'absolute', ...pos, opacity: op,
      transform: `scale(${0.7 + 0.3 * pop}) ${nara ? 'rotate(-1.2deg)' : ''}`,
      transformOrigin: tail === 'down' ? '50% 100%' : '50% 0%',
    }}>
      <div style={{
        backgroundColor: nara ? '#0a0a0a' : '#fff',
        border: nara ? '4px solid #fff' : '4px solid #111',
        borderRadius: nara ? 16 : 999,
        padding: nara ? '24px 32px' : '26px 36px',
        boxShadow: '0 10px 34px rgba(0,0,0,0.45)',
      }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800,
          fontSize: nara ? 41 : 43, lineHeight: 1.3, textAlign: 'center',
          color: nara ? '#fff' : '#111',
        }}>{text}</div>
      </div>
      <div style={{
        position: 'absolute', left: '50%', marginLeft: -13,
        ...(tail === 'down' ? { bottom: -17 } : { top: -17 }),
        width: 26, height: 26, transform: tail === 'down' ? 'rotate(45deg)' : 'rotate(225deg)',
        ...tailStyle,
      }} />
    </div>
  );
};

const ChatCard = ({ msgs }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <div style={{ position: 'absolute', left: '10%', bottom: '5.5%', width: '80%' }}>
      <div style={{
        backgroundColor: 'rgba(14,14,16,0.94)', border: '2px solid rgba(255,255,255,0.35)',
        borderRadius: 22, padding: '18px 22px 22px',
      }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 25,
          letterSpacing: 3, color: 'rgba(255,255,255,0.55)', marginBottom: 14,
        }}>NOMOR TAK DIKENAL</div>
        {msgs.map((m, i) => {
          const pop = spring({ frame: frame - m.at, fps, config: { damping: 14, stiffness: 240, mass: 0.6 } });
          if (frame < m.at) return null;
          return (
            <div key={i} style={{
              backgroundColor: '#fff', borderRadius: 16, padding: '16px 20px',
              marginTop: i ? 12 : 0, opacity: m.dim ? 0.55 : pop,
              transform: `scale(${0.85 + 0.15 * pop})`, transformOrigin: '0% 100%',
            }}>
              <div style={{
                fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 40,
                color: '#111', lineHeight: 1.25,
              }}>{m.text}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

const SfxText = ({ text, at, dur, pos, size = 96, rot = -6, growTo = 1 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < at) return null;
  const pop = spring({ frame: frame - at, fps, config: { damping: 11, stiffness: 260, mass: 0.8 } });
  const fade = lin(frame, at + dur - 5, at + dur, 1, 0, Easing.linear);
  return (
    <div style={{
      position: 'absolute', ...pos, opacity: fade,
      transform: `rotate(${rot}deg) scale(${(0.5 + 0.5 * pop) * growTo})`,
      fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontStyle: 'italic',
      fontSize: size, color: '#fff', letterSpacing: 2, whiteSpace: 'nowrap',
      WebkitTextStroke: '3px #000',
      textShadow: '4px 4px 0 #000, -2px -2px 0 #000, 2px -2px 0 #000, -2px 2px 0 #000',
    }}>{text}</div>
  );
};

/* ---------------- clock second hand (v1) ---------------- */
const SecondHand = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const sec = Math.floor(t);
  const frac = t - sec;
  const overshoot = Math.sin(Math.min(frac * 3.2, 1) * Math.PI) * 1.6;
  const angle = -72 + sec * 6 + overshoot;
  const pulse = 1 + 0.012 * Math.exp(-frac * 6);
  return (
    <div style={{ position: 'absolute', left: '50.0%', top: '48.7%', width: 0, height: 0, transform: `scale(${pulse})` }}>
      <div style={{
        position: 'absolute', left: -3, top: -414, width: 6, height: 452,
        backgroundColor: '#111', borderRadius: 4, transformOrigin: '50% 414px',
        transform: `rotate(${angle}deg)`,
        boxShadow: '0 0 0 1.5px rgba(255,255,255,0.65)',
      }} />
      <div style={{
        position: 'absolute', left: -15, top: -15, width: 30, height: 30, borderRadius: '50%',
        backgroundColor: '#111', border: '3px solid rgba(255,255,255,0.7)',
      }} />
    </div>
  );
};

/* ---------------- scenes ---------------- */
const F = (sec) => Math.round(sec * FPS);
const lineShow = (beatId, lineId, extraAfter = 0.45) => {
  const l = lineAt[lineId];
  const from = F(l.start - beatStart[beatId]) - 2;
  const to = F(l.start + l.dur + extraAfter - beatStart[beatId]);
  return [from, to];
};

const Scenes = {
  title: (d) => (
    <Panel src="p25.png" dur={d} s0={1.02} s1={1.09} fx={50} fy={36} fg="fg_p25.png" fgDrift={20} haze>
      <Glow x={88} y={47} r={300} base={0.10} amp={0.05} />
      <TitleBlock />
      <Dip dur={d} edge="out" />
    </Panel>
  ),
  h1p1: (d) => (
    <Panel src="p11.png" dur={d} s0={1.0} s1={1.08} fx={50} fy={30} fg="fg_p11.png" fgDrift={34} haze>
      <Dip dur={d} edge="in" />
      <NarrBox text={lineAt.n1.text} show={lineShow('h1p1', 'n1')} />
    </Panel>
  ),
  h1p2: (d) => (
    <Panel src="p12.png" dur={d} s0={1.07} s1={1.0} fx={50} fy={44} motes>
      <Glow x={46} y={13} r={330} base={0.13} amp={0.06} />
      <NarrBox text={lineAt.n2.text} show={lineShow('h1p2', 'n2')} />
    </Panel>
  ),
  h1p3: (d) => <FeetSteps dur={d} />,
  h2p1a: (d) => (
    <Panel src="p21.png" dur={d} s0={1.0} s1={1.05} fx={45} fy={44} fg="fg_p21.png" fgDrift={16} motes>
      <Glow x={97} y={66} r={260} base={0.09} amp={0.04} />
    </Panel>
  ),
  h2p1b: (d) => (
    <Panel src="p21b.png" dur={d} s0={1.02} s1={1.10} fx={50} fy={42}>
      <SecondHand />
    </Panel>
  ),
  h2p2: (d) => (
    <Panel src="p22.png" dur={d} s0={1.0} s1={1.06} fx={50} fy={38}>
      <PhoneGlow />
      <ChatCard msgs={[{ text: 'Jangan pulang malam ini.', at: F(0.75) }]} />
    </Panel>
  ),
  h2p3: (d) => (
    <Panel src="p23.png" dur={d} s0={1.03} s1={1.11} fx={50} fy={34} breathe={0.0035}>
      <Balloon text={lineAt.a1.text} show={lineShow('h2p3', 'a1')} pos={{ left: '6%', top: '7%', maxWidth: '64%' }} />
    </Panel>
  ),
  h2p4: (d) => (
    <Panel src="p22.png" dur={d} s0={1.5} s1={1.60} fx={44} fy={60} tremble={0.7}>
      <PhoneGlow strong />
      <ChatCard msgs={[
        { text: 'Jangan pulang malam ini.', at: -99, dim: true },
        { text: 'Dia sudah bangun.', at: F(0.70) },
      ]} />
      <ShadowWipe dur={d} mode="in" />
    </Panel>
  ),
  h2p5: (d) => (
    <Panel src="p25.png" dur={d} s0={1.0} s1={1.13} fx={50} fy={36} fg="fg_p25.png" fgDrift={24} haze>
      <Glow x={88} y={47} r={300} base={0.10} amp={0.055} />
      <SpeedLines cx={50} cy={30} from={3} hold={20} peak={0.30} />
      <ShadowWipe dur={d} mode="out" />
    </Panel>
  ),
  h3p1: (d) => (
    <Panel src="p31.png" dur={d} s0={1.02} s1={1.09} fx={50} fy={40} ty={-26}>
      <Glow x={97} y={52} r={260} base={0.08} amp={0.04} />
    </Panel>
  ),
  h3p2: (d) => <HandShadowLag dur={d} />,
  h3p3: (d) => (
    <Panel src="p33.png" dur={d} s0={1.05} s1={1.17} fx={50} fy={38}>
      <BlinkDip dur={d} />
      <Balloon text={lineAt.a2.text} show={lineShow('h3p3', 'a2')} pos={{ left: '8%', top: '6%', maxWidth: '56%' }} />
    </Panel>
  ),
  h3p4: (d) => <HeadRaise2 dur={d} />,
  h3p5: (d) => <PointBeat dur={d} />,
  h4p1: (d) => (
    <Panel src="p41.png" dur={d} s0={1.03} s1={1.10} fx={46} fy={36} breathe={0.0035}>
      <Glow x={96} y={22} r={280} base={0.10} amp={0.05} />
      <Balloon text={lineAt.a3.text} show={lineShow('h4p1', 'a3')} pos={{ left: '6%', top: '8%', maxWidth: '48%' }} />
    </Panel>
  ),
  h4p2: (d) => (
    <Panel src="p42.png" dur={d} s0={1.04} s1={1.13} fx={50} fy={36}>
      <Glow x={38} y={30} r={150} base={0.13} amp={0.07} speed={0.7} />
      <Glow x={62} y={30} r={150} base={0.13} amp={0.07} speed={0.7} />
      <Balloon nara text={lineAt.b1.text} show={lineShow('h4p2', 'b1')} pos={{ left: '15%', bottom: '9%', width: '70%' }} tail="up" />
    </Panel>
  ),
  h4p3: (d) => (
    <Panel src="p43.png" dur={d} s0={1.04} s1={1.14} fx={46} fy={34} breathe={0.005} tremble={1.1}>
      <Balloon text={lineAt.a4.text} show={lineShow('h4p3', 'a4')} pos={{ right: '7%', top: '8%', maxWidth: '42%' }} />
    </Panel>
  ),
  h4p4: (d) => (
    <Panel src="p34b.png" dur={d} s0={1.14} s1={1.26} fx={50} fy={20}>
      <Glow x={42} y={16} r={130} base={0.12} amp={0.06} speed={0.7} />
      <Glow x={58} y={16} r={130} base={0.12} amp={0.06} speed={0.7} />
      <Balloon nara text={lineAt.b2.text} show={lineShow('h4p4', 'b2')} pos={{ left: '13%', bottom: '9%', width: '74%' }} tail="up" />
    </Panel>
  ),
  h4p5: (d) => (
    <Panel src="p45.png" dur={d} s0={1.0} s1={1.16} fx={50} fy={44}>
      <Glow x={24} y={42} r={180} base={0.19} amp={0.14} speed={0.85} />
      <Glow x={76} y={42} r={180} base={0.19} amp={0.14} speed={0.85} />
      <Glow x={8} y={88} r={380} base={0.05} amp={0.03} speed={0.6} />
      <Glow x={92} y={85} r={380} base={0.05} amp={0.03} speed={0.6} />
      <Balloon nara text={lineAt.b3.text} show={lineShow('h4p5', 'b3')} pos={{ left: '8%', bottom: '8%', width: '84%' }} tail="up" />
    </Panel>
  ),
  end: (d) => <EndCard2 dur={d} />,
};

/* feet: step-synced micro-shake + dust puffs at each TAP */
const FeetSteps = ({ dur }) => {
  const frame = useCurrentFrame();
  const steps = [0.22, 0.55, 0.85].map((f) => Math.round(dur * f));
  let shake = 0;
  steps.forEach((s) => {
    const dt = frame - s;
    if (dt >= 0 && dt < 5) shake = Math.max(shake, (1 - dt / 5) * 3.2);
  });
  return (
    <Panel src="p13.png" dur={dur} s0={1.0} s1={1.13} fx={45} fy={58} tremble={0} style={{}}>
      <div style={{ position: 'absolute', inset: 0, transform: `translateY(${shake}px)` }} />
      {steps.map((s, i) => {
        const dt = frame - s;
        if (dt < 0 || dt > 12) return null;
        const op = 0.16 * (1 - dt / 12);
        return (
          <div key={i} style={{
            position: 'absolute', left: `${12 + i * 22}%`, top: `${66 + (i % 2) * 9}%`,
            width: 300 + dt * 16, height: 130 + dt * 7, borderRadius: '50%',
            background: 'radial-gradient(ellipse, rgba(255,255,255,0.8) 0%, rgba(255,255,255,0) 65%)',
            opacity: op, filter: 'blur(8px)', pointerEvents: 'none',
          }} />
        );
      })}
      <SfxText text="TAP..." at={steps[0]} dur={Math.round(dur * 0.34)} pos={{ left: '9%', top: '60%' }} size={92} rot={-7} />
      <SfxText text="TAP..." at={steps[1]} dur={Math.round(dur * 0.32)} pos={{ left: '34%', top: '74%' }} size={108} rot={-4} />
      <SfxText text="TAP" at={steps[2]} dur={Math.round(dur * 0.14)} pos={{ left: '55%', top: '58%' }} size={76} rot={-2} />
    </Panel>
  );
};

/* hand-raise: the painted shadow pool stays screen-anchored while the camera
   pushes — the shadow visibly does NOT follow the moving world */
const HandShadowLag = ({ dur }) => (
  <Panel src="p32.png" dur={dur} s0={1.06} s1={1.0} fx={55} fy={40}>
    <div style={{
      position: 'absolute', left: '16%', bottom: '-4%', width: '68%', height: '30%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.88) 30%, rgba(0,0,0,0) 70%)',
      filter: 'blur(10px)', pointerEvents: 'none',
    }} />
  </Panel>
);

/* one blink: brief vertical squash + shine sweep across the eyes */
const BlinkDip = ({ dur }) => {
  const frame = useCurrentFrame();
  const at = Math.round(dur * 0.52);
  const dt = frame - at;
  const sweep = lin(frame, Math.round(dur * 0.2), Math.round(dur * 0.45), -30, 120, Easing.linear);
  return (
    <>
      {dt >= 0 && dt <= 3 && (
        <div style={{
          position: 'absolute', left: '6%', top: '24%', width: '88%', height: '17%',
          background: 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.55) 45%, rgba(0,0,0,0.55) 55%, rgba(0,0,0,0) 100%)',
          pointerEvents: 'none',
        }} />
      )}
      <div style={{
        position: 'absolute', top: '22%', left: `${sweep}%`, width: '16%', height: '20%',
        background: 'linear-gradient(100deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.35) 50%, rgba(255,255,255,0) 100%)',
        mixBlendMode: 'screen', pointerEvents: 'none', filter: 'blur(4px)',
      }} />
    </>
  );
};

/* REAL head-raise: stepped painted frames (bowed -> m1 -> m2 reframed -> raised),
   eased hold lengths (long, shorter, shorter), continuous slow push. No crossfade. */
const HeadRaise2 = ({ dur }) => {
  const frame = useCurrentFrame();
  const steps = [
    { src: 'p34a.png', until: 0.40, s: 1.04 },
    { src: 'p34m1.png', until: 0.64, s: 1.06 },
    { src: 'p34m2.png', until: 0.84, s: 1.08 },
    { src: 'p34b.png', until: 1.01, s: 1.10 },
  ];
  const t = frame / dur;
  const cur = steps.find((s) => t < s.until) || steps[3];
  const push = lin(frame, 0, dur, 0, 1, Easing.linear);
  const scale = cur.s + push * 0.035;
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', overflow: 'hidden' }}>
      <Img src={staticFile(`panels/${cur.src}`)} style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        objectPosition: '50% 40%', transform: `scale(${scale})`,
      }} />
      <SfxText text="KRRR..." at={Math.round(dur * 0.14)} dur={Math.round(dur * 0.82)} pos={{ left: '16%', top: '9%' }}
        size={104} rot={-4} growTo={1 + 0.35 * lin(frame, Math.round(dur * 0.14), Math.round(dur * 0.95), 0, 1, Easing.linear)} />
    </AbsoluteFill>
  );
};

/* the point: speed lines + HITSTOP (camera frozen ~6 frames as the sub hit lands) */
const PointBeat = ({ dur }) => {
  const hitF = 5; // sub hit at beat+0.15s ~ frame 4.5
  const sAtHit = lin(hitF, 0, dur, 1.02, 1.13);
  return (
    <Panel src="p35.png" dur={dur} s0={1.02} s1={1.13} fx={42} fy={40}
      freezeWin={[hitF, hitF + 6, sAtHit]}>
      <SpeedLines cx={42} cy={36} from={hitF} hold={13} peak={0.38} />
    </Panel>
  );
};

const TitleBlock = () => {
  const frame = useCurrentFrame();
  const op = lin(frame, 3, 12, 0, 1, Easing.linear);
  return (
    <div style={{
      position: 'absolute', top: '30%', left: '6%', width: '88%', opacity: op,
      textAlign: 'center', pointerEvents: 'none',
    }}>
      <div style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 66,
        lineHeight: 1.16, color: '#fff', letterSpacing: 3,
        textShadow: '0 4px 22px rgba(0,0,0,0.95), 0 0 6px rgba(0,0,0,0.9)',
      }}>
        BAYANGAN YANG<br />MENOLAK<br />PEMILIKNYA
      </div>
      <div style={{ width: 120, height: 4, backgroundColor: '#fff', margin: '26px auto 20px', boxShadow: '0 2px 10px rgba(0,0,0,0.9)' }} />
      <div style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 37,
        letterSpacing: 5, color: '#fff', textShadow: '0 3px 14px rgba(0,0,0,0.95)',
      }}>EPISODE 1 — BAGIAN 1</div>
      <div style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 31,
        fontStyle: 'italic', letterSpacing: 1, color: 'rgba(255,255,255,0.85)',
        marginTop: 10, textShadow: '0 3px 14px rgba(0,0,0,0.95)',
      }}>“Gerakan yang Tidak Seharusnya”</div>
    </div>
  );
};

/* end card: SLAMS in on the sub hit (no fade), then poses Part 2's question */
const EndCard2 = ({ dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 1, fps, config: { damping: 16, stiffness: 320, mass: 0.9 } });
  const shake = frame < 6 ? Math.sin(frame * 4.2) * (6 - frame) * 0.7 : 0;
  const qOp = lin(frame, 14, 22, 0, 1, Easing.linear);
  const cardPush = lin(frame, 0, dur, 1.0, 1.045, Easing.linear);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
      <Glow x={50} y={44} r={620} base={0.075} amp={0.06} speed={0.8} />
      <div style={{ textAlign: 'center', transform: `scale(${(0.82 + 0.18 * slam) * cardPush}) translateX(${shake}px)` }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 88,
          letterSpacing: 10, color: '#fff',
        }}>BERSAMBUNG…</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 29,
          letterSpacing: 4, color: 'rgba(255,255,255,0.55)', marginTop: 34,
        }}>BAYANGAN YANG MENOLAK PEMILIKNYA</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 36,
          letterSpacing: 2, color: 'rgba(255,255,255,0.9)', marginTop: 18,
        }}>Bagian 2 — PELARIAN</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 33,
          fontStyle: 'italic', letterSpacing: 1, color: 'rgba(255,255,255,0.78)',
          marginTop: 30, opacity: qOp, padding: '0 70px', lineHeight: 1.35,
        }}>Siapa gadis yang tidak memiliki bayangan?</div>
      </div>
    </AbsoluteFill>
  );
};

export const PilotEp1Bag1V2 = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Audio src={staticFile('mix2.mp3')} />
      {timing.beats.map((b) => {
        const Scene = Scenes[b.id];
        if (!Scene) return null;
        return (
          <Sequence key={b.id} from={F(b.start)} durationInFrames={F(b.dur) + 2}>
            {Scene(F(b.dur) + 2)}
          </Sequence>
        );
      })}
      <Grain />
    </AbsoluteFill>
  );
};
