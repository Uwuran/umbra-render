import React, { useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame,
  useVideoConfig, interpolate, spring, delayRender, continueRender, Easing,
} from 'remotion';
import timing from '../public/timing_demo.json';

const FPS = 30;
const beatStart = {};
const beatDur = {};
timing.beats.forEach((b) => { beatStart[b.id] = b.start; beatDur[b.id] = b.dur; });
const lineAt = {};
timing.lines.forEach((l) => { lineAt[l.id] = l; });

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts-demo-mira'));
  useState(() => {
    const f = new FontFace('Montserrat', `url(${staticFile('fonts/Montserrat-ExtraBold.ttf')})`, { weight: '800' });
    f.load().then((lf) => { document.fonts.add(lf); continueRender(handle); }).catch(() => continueRender(handle));
  });
};

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
const lin = (f, a, b, c, d, e = ease) => interpolate(f, [a, b], [c, d], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e,
});

/* ---------------- panel (pilot-v2 pattern) ---------------- */
const Panel = ({ src, dur, s0 = 1, s1 = 1.08, fx = 50, fy = 40, tx = 0, ty = 0, sway = 0, children, style }) => {
  const frame = useCurrentFrame();
  const scale = lin(frame, 0, dur, s0, s1);
  const txx = lin(frame, 0, dur, 0, tx) + (sway ? Math.sin(frame * 0.5) * sway : 0);
  const tyy = lin(frame, 0, dur, 0, ty);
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
      {children}
    </AbsoluteFill>
  );
};

/* ---------------- rain: deterministic falling streaks, two densities ---------------- */
const Rain = ({ density = 46, speed = 1, opacity = 0.34 }) => {
  const frame = useCurrentFrame();
  const drops = [];
  for (let i = 0; i < density; i++) {
    const px = ((i * 173 + 41) % 104) - 2;
    const len = 34 + (i % 5) * 13;
    const sp = (0.9 + (i % 4) * 0.22) * speed;
    const py = ((frame * sp * 1.9 + i * 61) % 118) - 9;
    const op = opacity * (0.55 + 0.45 * Math.sin(i * 2.7));
    drops.push(
      <div key={i} style={{
        position: 'absolute', left: `${px}%`, top: `${py}%`,
        width: 2.2, height: len, borderRadius: 2,
        background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.9) 55%, rgba(255,255,255,0) 100%)',
        transform: 'rotate(7deg)', opacity: Math.max(0.05, op), pointerEvents: 'none',
      }} />,
    );
  }
  return <>{drops}</>;
};

/* ---------------- practical-light flicker glow (v1 pattern) ---------------- */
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

/* ---------------- film grain + vignette (v1 pattern) ---------------- */
const Grain = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 97;
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.07, pointerEvents: 'none' }}>
        <filter id="grD"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#grD)" />
      </svg>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)',
      }} />
    </>
  );
};

/* ---------------- OFF-PANEL balloon: at the frame edge, tail pointing OUT ----------------
   Mira's first line. She is not in the picture; the tail exits the frame toward her. */
const OffPanelBalloon = ({ text, show }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = spring({ frame: frame - Math.max(show[0], 0), fps, config: { damping: 13, stiffness: 210, mass: 0.7 } });
  const op = lin(frame, show[1] - 4, show[1], 1, 0, Easing.linear);
  if (frame < show[0] || op <= 0) return null;
  return (
    <div style={{
      position: 'absolute', top: '8%', right: -34, width: '74%', opacity: op,
      transform: `scale(${0.7 + 0.3 * pop})`, transformOrigin: '100% 50%',
    }}>
      <div style={{
        backgroundColor: '#fff', border: '4px solid #111', borderRadius: 999,
        padding: '26px 64px 26px 36px',
        boxShadow: '0 10px 34px rgba(0,0,0,0.45)',
      }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 43,
          lineHeight: 1.3, textAlign: 'center', color: '#111',
        }}>{text}</div>
      </div>
      {/* tail: rotated square on the balloon's right edge, pointing OUT of frame */}
      <div style={{
        position: 'absolute', right: 18, top: '50%', marginTop: -13,
        width: 26, height: 26, transform: 'rotate(45deg)',
        backgroundColor: '#fff', borderRight: '4px solid #111', borderTop: '4px solid #111',
      }} />
    </div>
  );
};

/* a wrong shadow swelling at the frame edge (the street still moves around Mira) */
const EdgeShadowCreep = () => {
  const frame = useCurrentFrame();
  const pulse = 0.5 + 0.5 * Math.sin(frame * 0.045);
  const grow = lin(frame, 0, 100, 0.92, 1.08, Easing.linear);
  return (
    <div style={{
      position: 'absolute', left: '-16%', top: '16%', width: '42%', height: '52%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.88) 26%, rgba(0,0,0,0) 68%)',
      filter: 'blur(12px)', pointerEvents: 'none',
      opacity: 0.34 + 0.22 * pulse, transform: `scale(${grow})`,
    }} />
  );
};

/* ---------------- scenes ---------------- */
const F = (sec) => Math.round(sec * FPS);
const lineShow = (beatId, lineId, extraAfter = 0.55) => {
  const l = lineAt[lineId];
  const from = F(l.start - beatStart[beatId]) - 2;
  const to = F(l.start + l.dur + extraAfter - beatStart[beatId]);
  return [from, to];
};

const Scenes = {
  b1: (d) => (
    <Panel src="m1.png" dur={d} s0={1.0} s1={1.07} fx={50} fy={42}>
      <Glow x={19} y={40} r={250} base={0.10} amp={0.05} />
      <Glow x={78} y={40} r={250} base={0.10} amp={0.05} speed={0.8} />
      <Rain density={46} />
    </Panel>
  ),
  b2: (d) => (
    <Panel src="m2.png" dur={d} s0={1.02} s1={1.06} fx={50} fy={40} tx={-16}>
      <Rain density={40} />
    </Panel>
  ),
  b3: (d) => (
    <Panel src="m3.png" dur={d} s0={1.0} s1={1.07} fx={50} fy={44}>
      <ShadowPulse />
      <Rain density={40} />
    </Panel>
  ),
  b4: (d) => (
    <Panel src="m4.png" dur={d} s0={1.02} s1={1.08} fx={50} fy={44}>
      <Rain density={40} />
    </Panel>
  ),
  b5: (d) => (
    <Panel src="m5.png" dur={d} s0={1.0} s1={1.06} fx={46} fy={42}>
      <Glow x={83} y={13} r={270} base={0.12} amp={0.06} />
      <Rain density={36} />
    </Panel>
  ),
  b6: (d) => (
    <Panel src="m1.png" dur={d} s0={1.06} s1={1.10} fx={74} fy={42}>
      <Glow x={64} y={40} r={240} base={0.09} amp={0.04} speed={0.7} />
      <Rain density={20} speed={0.7} opacity={0.26} />
      <OffPanelBalloon text={lineAt.mira1.text} show={lineShow('b6', 'mira1')} />
    </Panel>
  ),
  b7: (d) => (
    <Panel src="m6.png" dur={d} s0={1.03} s1={1.10} fx={50} fy={55} sway={0.6}>
      <Glow x={50} y={80} r={330} base={0.10} amp={0.055} speed={0.6} />
      <Rain density={30} />
    </Panel>
  ),
  b8: (d) => (
    /* Mira herself gets NO breathe/sway/tremble: she is still, the street moves. */
    <Panel src="m7.png" dur={d} s0={1.0} s1={1.035} fx={50} fy={42}>
      <Glow x={41} y={11} r={240} base={0.11} amp={0.05} />
      <EdgeShadowCreep />
      <Rain density={42} />
    </Panel>
  ),
  b9: (d) => <EndCardDemo dur={d} />,
};

/* the lagging shadow's pool breathes darker (b3 emphasis overlay) */
const ShadowPulse = () => {
  const frame = useCurrentFrame();
  const op = 0.16 + 0.07 * Math.sin(frame * 0.06);
  return (
    <div style={{
      position: 'absolute', left: '2%', bottom: '-6%', width: '80%', height: '34%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.9) 30%, rgba(0,0,0,0) 70%)',
      filter: 'blur(10px)', opacity: op, pointerEvents: 'none',
    }} />
  );
};

/* small end card: the question, not a title dump */
const EndCardDemo = ({ dur }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 1, fps, config: { damping: 16, stiffness: 320, mass: 0.9 } });
  const subOp = lin(frame, 12, 20, 0, 1, Easing.linear);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
      <Glow x={50} y={46} r={560} base={0.07} amp={0.05} speed={0.8} />
      <div style={{ textAlign: 'center', transform: `scale(${0.9 + 0.1 * slam})`, padding: '0 60px' }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontStyle: 'italic',
          fontSize: 54, letterSpacing: 1, color: '#fff', lineHeight: 1.3,
        }}>Bayangannya… mana?</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 25,
          letterSpacing: 4, color: 'rgba(255,255,255,0.55)', marginTop: 40, opacity: subOp,
        }}>UMBRA — EPISODE 1 BAGIAN 2 · PELARIAN</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 21,
          letterSpacing: 3, color: 'rgba(255,255,255,0.35)', marginTop: 14, opacity: subOp,
        }}>DEMO COMIC-CRAFT</div>
      </div>
    </AbsoluteFill>
  );
};

export const DemoMiraEntrance = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Audio src={staticFile('mix_demo.mp3')} />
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
