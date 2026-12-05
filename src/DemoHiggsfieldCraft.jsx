import React, { useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame,
  useVideoConfig, interpolate, spring, delayRender, continueRender, Easing,
} from 'remotion';
import timing from '../public/timing_higgs.json';

const FPS = 30;
const beatStart = {};
const beatDur = {};
timing.beats.forEach((b) => { beatStart[b.id] = b.start; beatDur[b.id] = b.dur; });
const line = timing.lines[0];
const HUMS = timing.events.humTimes;
const HUM_DUR = timing.events.humDur;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts-demo-higgs'));
  useState(() => {
    const f = new FontFace('Montserrat', `url(${staticFile('fonts/Montserrat-ExtraBold.ttf')})`, { weight: '800' });
    f.load().then((lf) => { document.fonts.add(lf); continueRender(handle); }).catch(() => continueRender(handle));
  });
};

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
const lin = (f, a, b, c, d, e = ease) => interpolate(f, [a, b], [c, d], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e,
});

/* ---------------- panel with an FG occluder plane (parallax) ----------------
   fgMode 'normal'  : FG drifts WITH the push, faster than the BG (s1, the control)
   fgMode 'reverse' : FG crawls AGAINST the push while the BG races (s2, A3 -
                      reverse parallax, the impossible setting, one use) */
const Panel = ({ src, dur, s0 = 1, s1 = 1.08, fx = 50, fy = 40, tx = 0, ty = 0,
                 sway = 0, fgSrc = null, fgMode = null, children, style }) => {
  const frame = useCurrentFrame();
  const scale = lin(frame, 0, dur, s0, s1);
  const txx = lin(frame, 0, dur, 0, tx) + (sway ? Math.sin(frame * 0.5) * sway : 0);
  const tyy = lin(frame, 0, dur, 0, ty);
  let fgT = null;
  if (fgSrc && fgMode === 'normal') {
    const ftx = lin(frame, 0, dur, 16, -34, Easing.linear);
    const fs = lin(frame, 0, dur, 1.03, 1.12, Easing.linear);
    fgT = `scale(${fs}) translate(${ftx}px, 0px)`;
  } else if (fgSrc && fgMode === 'reverse') {
    const ftx = lin(frame, 0, dur, -8, 24, Easing.linear);
    const fs = lin(frame, 0, dur, 1.07, 1.0, Easing.linear);
    fgT = `scale(${fs}) translate(${ftx}px, 0px)`;
  }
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
      {fgSrc && (
        <Img
          src={staticFile(`panels/${fgSrc}`)}
          style={{
            position: 'absolute', inset: 0, width: '100%', height: '100%',
            objectFit: 'cover', transform: fgT, pointerEvents: 'none',
          }}
        />
      )}
      {children}
    </AbsoluteFill>
  );
};

/* ---------------- rain (pilot pattern) ---------------- */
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

/* ---------------- practical-light flicker glow (pilot pattern) ---------------- */
const Glow = ({ x, y, r = 300, base = 0.10, amp = 0.05, speed = 1, extra = 0 }) => {
  const frame = useCurrentFrame();
  const n = Math.sin(frame * 0.11 * speed) + Math.sin(frame * 0.043 * speed + 1.7) * 0.7
    + Math.sin(frame * 0.31 * speed + 0.4) * 0.35;
  const dip = (Math.sin(frame * 0.017 * speed + 2.0) > 0.96) ? 0.45 : 1;
  const op = Math.max(0.015, (base + amp * n * 0.5) * dip + extra);
  return (
    <div style={{
      position: 'absolute', left: `calc(${x}% - ${r}px)`, top: `calc(${y}% - ${r}px)`,
      width: r * 2, height: r * 2, borderRadius: '50%', pointerEvents: 'none',
      background: 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 62%)',
      opacity: op, mixBlendMode: 'screen',
    }} />
  );
};

/* ---------------- film grain + vignette (pilot pattern) ---------------- */
const Grain = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 97;
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.07, pointerEvents: 'none' }}>
        <filter id="grH"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#grH)" />
      </svg>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)',
      }} />
    </>
  );
};

/* ---------------- the hum pulse curve (mirrors build_audio_higgs.hum_pulse) ---------------- */
const humPulseAt = (absSec) => {
  let p = 0;
  for (const h of HUMS) {
    const t = absSec - h;
    if (t >= 0 && t <= HUM_DUR) {
      const env = (1 - Math.exp(-t / 0.16)) * Math.exp(-t / 0.42);
      p = Math.max(p, env / 0.736); // 0.736 ~= env peak, normalize to ~1
    }
  }
  return Math.min(p, 1);
};

/* ---------------- A1: the lettered word DENG... ----------------
   Environmental/hum class -> the lettering's rhythm drives the scene:
   its pulse IS the lamp swell and the shadow tremor (same curve as the audio). */
const DengLettering = ({ beatId }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const absSec = beatStart[beatId] + frame / FPS;
  const first = HUMS[0];
  if (absSec < first - 0.05) return null;
  const pop = spring({
    frame: frame - Math.round((first - beatStart[beatId]) * FPS), fps,
    config: { damping: 14, stiffness: 200, mass: 0.8 },
  });
  const pulse = humPulseAt(absSec);
  const sc = (0.75 + 0.25 * pop) * (1 + 0.07 * pulse);
  return (
    <div style={{
      position: 'absolute', left: '7%', top: '71.5%',
      transform: `rotate(-5deg) scale(${sc})`, transformOrigin: '0% 50%',
      opacity: 0.35 + 0.65 * pop,
      fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontStyle: 'italic',
      fontSize: 96, letterSpacing: 7, color: '#f2f2f2',
      textShadow: '3px 3px 0 #000, -3px 3px 0 #000, 3px -3px 0 #000, -3px -3px 0 #000, 0 0 26px rgba(0,0,0,0.9)',
      pointerEvents: 'none',
    }}>DENG…</div>
  );
};

/* the standing shadow's mass trembles on the hum curve (A1 amplitude) */
const ShadowTremor = ({ beatId }) => {
  const frame = useCurrentFrame();
  const absSec = beatStart[beatId] + frame / FPS;
  const pulse = humPulseAt(absSec);
  const jx = Math.sin(frame * 2.1) * 1.7 * pulse;
  return (
    <div style={{
      position: 'absolute', left: '13%', top: '26%', width: '34%', height: '48%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.92) 30%, rgba(0,0,0,0) 68%)',
      filter: 'blur(13px)', pointerEvents: 'none',
      opacity: 0.16 + 0.26 * pulse, transform: `translate(${jx}px, 0px)`,
    }} />
  );
};

/* the peel wedge swells slowly at the lifted shadow's base (s2) */
const PeelWedge = () => {
  const frame = useCurrentFrame();
  const grow = lin(frame, 0, 108, 0.94, 1.10, Easing.linear);
  const op = 0.20 + 0.05 * Math.sin(frame * 0.05);
  return (
    <div style={{
      position: 'absolute', left: '0%', top: '42%', width: '38%', height: '38%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.9) 26%, rgba(0,0,0,0) 66%)',
      filter: 'blur(11px)', pointerEvents: 'none',
      opacity: op, transform: `scale(${grow})`,
    }} />
  );
};

/* A2: the rise crosses the cut - a dark trail sweeps UP in s3's first frames
   while the panel itself is still settling upward (motion not restarted) */
const SettleWrap = ({ children }) => {
  const frame = useCurrentFrame();
  const k = Math.min(frame / 15, 1);
  const off = (1 - (1 - Math.pow(1 - k, 3))) * 26; // easeOutCubic tail of the rise
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translate(0px, ${off}px)` }}>
      {children}
    </div>
  );
};

const RiseTrail = () => {
  const frame = useCurrentFrame();
  const op = lin(frame, 0, 15, 0.5, 0, Easing.linear);
  const tyv = lin(frame, 0, 15, 74, 0, ease);
  if (op <= 0) return null;
  return (
    <div style={{
      position: 'absolute', left: '5%', top: '34%', width: '36%', height: '46%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.88) 24%, rgba(0,0,0,0) 66%)',
      filter: 'blur(12px)', pointerEvents: 'none',
      opacity: op, transform: `translate(0px, ${tyv}px)`,
    }} />
  );
};

/* ---------------- VO caption: one tidy system, current phrase in yellow ---------------- */
const Caption = () => {
  const frame = useCurrentFrame();
  const absSec = frame / FPS;
  const ph = line.phrases;
  const active = ph.findIndex((p) => absSec >= p.start && absSec < p.end);
  if (active < 0) return null;
  return (
    <div style={{
      position: 'absolute', left: 0, right: 0, bottom: 148, textAlign: 'center',
      padding: '0 70px', pointerEvents: 'none',
    }}>
      <div style={{
        fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 55,
        lineHeight: 1.28,
        textShadow: '3px 3px 0 rgba(0,0,0,0.92), -2px 2px 0 rgba(0,0,0,0.92), 2px -2px 0 rgba(0,0,0,0.92), -2px -2px 0 rgba(0,0,0,0.92)',
      }}>
        {ph.map((p, i) => (
          <span key={i} style={{ color: i === active ? '#FFD21F' : 'rgba(255,255,255,0.88)' }}>
            {p.text}{' '}
          </span>
        ))}
      </div>
    </div>
  );
};

/* ---------------- end card (slam-in, no fade - pilot pattern) ---------------- */
const EndCard = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 1, fps, config: { damping: 16, stiffness: 320, mass: 0.9 } });
  const subOp = lin(frame, 12, 20, 0, 1, Easing.linear);
  const drift = lin(frame, 0, 66, 1.0, 1.035, Easing.linear); // slow push: the card never sits frozen
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
      <Glow x={50} y={46} r={560} base={0.07} amp={0.05} speed={0.8} />
      <div style={{ textAlign: 'center', transform: `scale(${(0.9 + 0.1 * slam) * drift})`, padding: '0 60px' }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 27,
          letterSpacing: 5, color: 'rgba(255,255,255,0.55)', marginBottom: 44, opacity: subOp,
        }}>BAYANGAN YANG MENOLAK PEMILIKNYA</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontStyle: 'italic',
          fontSize: 56, letterSpacing: 1, color: '#fff', lineHeight: 1.32,
        }}>Kalau bayanganmu berdiri… siapa yang sedang tidur?</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 21,
          letterSpacing: 3, color: 'rgba(255,255,255,0.35)', marginTop: 46, opacity: subOp,
        }}>UMBRA — DEMO HIGGSFIELD-CRAFT</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- scenes ---------------- */
const F = (sec) => Math.round(sec * FPS);

const Scenes = {
  s1: (d) => (
    <Panel src="h1.png" dur={d} s0={1.0} s1={1.07} fx={50} fy={40} fgSrc="fg_h1.png" fgMode="normal">
      <Glow x={85} y={12} r={270} base={0.10} amp={0.05} />
      <Rain density={46} />
    </Panel>
  ),
  s2: (d) => (
    <Panel src="h2.png" dur={d} s0={1.03} s1={1.14} fx={46} fy={42} fgSrc="fg_h2.png" fgMode="reverse">
      <Glow x={85} y={13} r={270} base={0.10} amp={0.055} speed={1.15} />
      <PeelWedge />
      <Rain density={40} />
    </Panel>
  ),
  s3: (d) => (
    <SettleWrap>
      <Panel src="h3.png" dur={d} s0={1.05} s1={1.10} fx={50} fy={44} sway={0.5}>
        <Glow x={86} y={12} r={260} base={0.10} amp={0.05} />
        <RiseTrail />
        <Rain density={40} />
      </Panel>
    </SettleWrap>
  ),
  s4: (d) => {
    const HumGlow = () => {
      const frame = useCurrentFrame();
      const pulse = humPulseAt(beatStart.s4 + frame / FPS);
      return <Glow x={85} y={12} r={300} base={0.10} amp={0.05} extra={0.09 * pulse} />;
    };
    return (
      <Panel src="h4.png" dur={d} s0={1.0} s1={1.045} fx={50} fy={42}>
        <HumGlow />
        <ShadowTremor beatId="s4" />
        <Rain density={42} />
        <DengLettering beatId="s4" />
      </Panel>
    );
  },
  card: () => <EndCard />,
};

export const DemoHiggsfieldCraft = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Audio src={staticFile('mix_higgs.mp3')} />
      {timing.beats.map((b) => {
        const Scene = Scenes[b.id];
        if (!Scene) return null;
        return (
          <Sequence key={b.id} from={F(b.start)} durationInFrames={F(b.dur) + 2}>
            {Scene(F(b.dur) + 2)}
          </Sequence>
        );
      })}
      <Caption />
      <Grain />
    </AbsoluteFill>
  );
};
