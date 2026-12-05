import React, { useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame,
  useVideoConfig, interpolate, spring, delayRender, continueRender, Easing,
} from 'remotion';
import timing from '../public/timing_higgs3.json';

const FPS = 30;
const beatStart = {};
const beatDur = {};
timing.beats.forEach((b) => { beatStart[b.id] = b.start; beatDur[b.id] = b.dur; });
const HUMS = timing.events.humTimes;
const HUM_DUR = timing.events.humDur;
const GUSTS = timing.events.gustPeaks;
const BREATH_PERIOD = timing.events.breathPeriod;
const TWITCH_AT = timing.events.twitchAt;
const SPUTTER_AT = timing.events.sputterAt;
const DROP = timing.events.silenceDrop;
const CARD_AT = timing.events.cardAt;

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts-demo-higgs3'));
  useState(() => {
    const f = new FontFace('Montserrat', `url(${staticFile('fonts/Montserrat-ExtraBold.ttf')})`, { weight: '800' });
    f.load().then((lf) => { document.fonts.add(lf); continueRender(handle); }).catch(() => continueRender(handle));
  });
};

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
const lin = (f, a, b, c, d, e = ease) => interpolate(f, [a, b], [c, d], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e,
});

/* shared curves (mirror build_audio_higgs2.py exactly) */
const gustAt = (t) => {
  let g = 0;
  for (const p of GUSTS) g += Math.exp(-0.5 * ((t - p) / 0.9) ** 2);
  return Math.min(g, 1);
};
const breathAt = (t) => 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / BREATH_PERIOD);

/* ============ V3: ONE MASTER RAIN DRIVER — sampled curves exported by
   build_audio_higgs3.py from the SAME R(t) that gains the rain audio bed.
   Picture and sound gust together, never separately. ============ */
const RAIN_ENV = timing.events.rainEnv;
const RAIN_SLANT = timing.events.rainSlant;
const RAIN_DT = timing.events.rainEnvDt;
const FRONTS = timing.events.fronts;
const sampleCurve = (arr, t) => {
  const x = Math.max(0, t / RAIN_DT);
  const i = Math.min(Math.floor(x), arr.length - 2);
  const f = x - Math.floor(x);
  return arr[i] + (arr[i + 1] - arr[i]) * f;
};
const rainLevelAt = (t) => sampleCurve(RAIN_ENV, t);
const rainSlantAt = (t) => sampleCurve(RAIN_SLANT, t);
const frontXAt = (t, fr) => -25 + 145 * Math.min(Math.max((t - fr.t0) / (fr.t1 - fr.t0), 0), 1);
const hash = (i, s) => {
  const x = Math.sin(i * 127.1 + s * 311.7) * 43758.5453;
  return x - Math.floor(x);
};

/* ---------------- panel: camera wrapper carries panel-space overlays ---------------- */
const Panel = ({ src, dur, s0 = 1, s1 = 1.08, fx = 50, fy = 40, tx = 0, ty = 0,
                 sway = 0, fgSrc = null, fgMode = null, panelChildren, children, style }) => {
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
      <div style={{
        position: 'absolute', inset: 0,
        transform: `scale(${scale}) translate(${txx}px, ${tyy}px)`,
      }}>
        <Img
          src={staticFile(`panels/${src}`)}
          style={{
            width: '100%', height: '100%', objectFit: 'cover',
            objectPosition: `${fx}% ${fy}%`,
          }}
        />
        {panelChildren}
      </div>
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

/* ============ V3 RAIN SYSTEM (screen space, composition level — continuous
   across cuts). THREE depth layers + two gust fronts + front sheets. ============ */
const RAIN_LAYERS = [
  // far: fine dense mist-rain, slow, dim — depth backdrop
  { n: 120, seed: 11, lenMin: 13, lenVar: 17, wdt: 1.1, spdMin: 44, spdVar: 30, op: 0.14, blur: 0, near: false },
  // mid: clear diagonal streaks
  { n: 54, seed: 23, lenMin: 32, lenVar: 30, wdt: 2.2, spdMin: 76, spdVar: 36, op: 0.30, blur: 0, near: false },
  // near: sparse LARGE fast streaks close to camera, slightly soft — sells "moving" on a phone
  { n: 13, seed: 37, lenMin: 105, lenVar: 85, wdt: 3.6, spdMin: 160, spdVar: 65, op: 0.26, blur: 1.4, near: true },
];

const RainSystem = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  if (t > CARD_AT - 0.05) return null;
  const level = rainLevelAt(t);
  const slant = rainSlantAt(t);
  const vis = Math.min(Math.max((level - 0.02) / 1.35, 0), 1);
  const inS4 = t >= beatStart.s4 && t < beatStart.card;
  // gust fronts: horizontal position + per-drop proximity boost
  const fronts = FRONTS.map((fr) => (t >= fr.t0 && t <= fr.t1)
    ? { x: frontXAt(t, fr), p: (t - fr.t0) / (fr.t1 - fr.t0) } : null);
  const proxAt = (x) => {
    let pr = 0;
    for (const f of fronts) {
      if (f) pr = Math.max(pr, Math.exp(-(((x - f.x) / 17) ** 2)));
    }
    return pr;
  };
  const drops = [];
  RAIN_LAYERS.forEach((L, li) => {
    for (let i = 0; i < L.n; i++) {
      const h0 = hash(i, L.seed);
      const visGate = L.near ? vis : 0.03 + 0.97 * vis;
      if (hash(i, L.seed + 3) >= visGate) continue;
      const baseX = h0 * 106 - 3;
      const prox = proxAt(baseX);
      const speed = (L.spdMin + hash(i, L.seed + 1) * L.spdVar)
        * (0.72 + 0.5 * Math.min(level, 1.6)) * (1 + 0.75 * prox);
      const y = ((hash(i, L.seed + 2) * 130 + t * speed) % 125) - 12;
      const x = baseX + ((y + 12) / 125) * slant * 0.30 + prox * 2.2;
      let op = L.op * (0.30 + 0.70 * Math.min(level, 1.5) / 1.5) * (1 + 0.85 * prox);
      // payoff protection: near streaks thin out over the standing figure's zone
      if (L.near && inS4 && x > 4 && x < 54) op *= 0.15;
      drops.push(
        <div key={`${li}-${i}`} style={{
          position: 'absolute', left: `${x}%`, top: `${y}%`,
          width: L.wdt, height: L.lenMin + hash(i, L.seed + 4) * L.lenVar, borderRadius: 2,
          background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.92) 55%, rgba(255,255,255,0) 100%)',
          transform: `rotate(${slant + 9 * prox}deg)`,
          opacity: Math.max(0.02, op), pointerEvents: 'none',
          filter: L.blur ? `blur(${L.blur}px)` : undefined,
        }} />,
      );
    }
  });
  return (
    <>
      {fronts.map((f, i) => (f ? (
        <div key={`sheet${i}`} style={{
          position: 'absolute', left: `calc(${f.x}% - 18%)`, top: 0, width: '36%', height: '100%',
          background: 'linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.55) 50%, rgba(255,255,255,0) 100%)',
          filter: 'blur(17px)', mixBlendMode: 'screen', pointerEvents: 'none',
          opacity: 0.16 * Math.sin(Math.PI * Math.min(Math.max(f.p, 0), 1)),
        }} />
      ) : null))}
      {drops}
    </>
  );
};

/* drips falling from the lamp housing through its light cone (screen space) */
const LampDrips = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  if (t > CARD_AT - 0.05) return null;
  const level = rainLevelAt(t);
  const xs = [81.5, 84.3, 87.2];
  return (
    <>
      {xs.map((x, j) => {
        const cycle = (2.3 + 1.4 * hash(j, 71)) / (0.35 + 0.65 * Math.min(level, 1.5));
        const p = ((t / cycle) + hash(j, 72)) % 1;
        const op = 0.42 * Math.sin(Math.PI * Math.min(p * 1.12, 1)) * Math.min(Math.max(level, 0), 1.2);
        if (op <= 0.01) return null;
        return (
          <div key={j} style={{
            position: 'absolute', left: `${x}%`, top: `${15.5 + p * 71}%`,
            width: 2.4, height: 30 + 34 * p, borderRadius: 2, pointerEvents: 'none',
            background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.95) 60%, rgba(255,255,255,0) 100%)',
            opacity: op, filter: 'blur(0.5px)',
          }} />
        );
      })}
    </>
  );
};

/* ---------------- lamp flicker WITH CHARACTER: sputter event + pre-drop dip ---------------- */
const FlickerGlow = ({ beatId, x, y, r = 280, base = 0.10, amp = 0.05, extra = 0 }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const n = Math.sin(frame * 0.11) + Math.sin(frame * 0.043 + 1.7) * 0.7
    + Math.sin(frame * 0.31 + 0.4) * 0.35;
  let factor = (Math.sin(frame * 0.017 + 2.0) > 0.96) ? 0.45 : 1;
  if (Math.abs(absT - SPUTTER_AT) < 0.45) {
    factor *= 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(absT * 43) * Math.sin(absT * 29 + 1.3));
  }
  if (absT > DROP[0] - 0.55 && absT < DROP[0] - 0.05) {
    const k = Math.sin(((absT - (DROP[0] - 0.55)) / 0.5) * Math.PI);
    factor *= 1 - 0.6 * k;
  }
  const op = Math.max(0.012, (base + amp * n * 0.5) * factor + extra);
  return (
    <div style={{
      position: 'absolute', left: `calc(${x}% - ${r}px)`, top: `calc(${y}% - ${r}px)`,
      width: r * 2, height: r * 2, borderRadius: '50%', pointerEvents: 'none',
      background: 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 62%)',
      opacity: op, mixBlendMode: 'screen',
    }} />
  );
};

/* ---------------- the sleeper's breathing chest (panel space) ---------------- */
const ChestBreath = ({ beatId, x, y, r = 160, strength = 1 }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const b = breathAt(absT);
  return (
    <div style={{
      position: 'absolute', left: `calc(${x}% - ${r}px)`, top: `calc(${y}% - ${r * 0.7}px)`,
      width: r * 2, height: r * 1.4, borderRadius: '50%', pointerEvents: 'none',
      background: 'radial-gradient(circle, rgba(255,255,255,0.9) 0%, rgba(255,255,255,0) 65%)',
      opacity: (0.03 + 0.085 * b) * strength, mixBlendMode: 'screen',
      transform: `scale(${1 + 0.05 * b})`,
    }} />
  );
};

/* the flat shadow breathes WITH its owner, lagging 0.35 s (depicts "mengikuti pemiliknya") */
const ShadowBreath = ({ beatId }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const b = breathAt(absT - 0.35);
  return (
    <div style={{
      position: 'absolute', left: '2%', top: '68%', width: '34%', height: '11%',
      background: 'radial-gradient(ellipse, rgba(0,0,0,0.95) 30%, rgba(0,0,0,0) 70%)',
      filter: 'blur(9px)', pointerEvents: 'none',
      opacity: 0.10 + 0.13 * b, transform: `scale(${1 + 0.035 * b})`,
    }} />
  );
};

/* the sleeper's hand twitches ONCE (panel-space crop of the panel itself, exact pixels) */
const HandTwitch = ({ beatId, src }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const dt = absT - TWITCH_AT;
  let off = 0;
  if (dt > -0.03 && dt < 0.30) {
    const k = dt / 0.30;
    off = 3.5 * Math.sin(Math.min(k, 1) * Math.PI) * (k < 0.35 ? k / 0.35 : 1);
  }
  if (off === 0) return null;
  return (
    <div style={{
      position: 'absolute', left: '57.5%', top: '52%', width: '12%', height: '7.5%',
      backgroundImage: `url(${staticFile(`panels/${src}`)})`,
      backgroundSize: '1080px 1920px',
      backgroundPosition: '-621px -998px',
      transform: `translate(${off}px, ${off * 0.7}px)`,
      WebkitMaskImage: 'radial-gradient(ellipse at center, black 55%, transparent 78%)',
      maskImage: 'radial-gradient(ellipse at center, black 55%, transparent 78%)',
      pointerEvents: 'none',
    }} />
  );
};

/* ---------------- V3: puddle ripple rings — BIGGER, doubled, rate follows the driver ---------------- */
const Ripples2 = ({ beatId, spots }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const level = rainLevelAt(absT);
  return (
    <>
      {spots.map((s, i) => {
        const period = (1.5 + (i % 3) * 0.3) / (0.55 + 0.6 * Math.min(level, 1.6));
        return [0, 0.5].map((off) => {
          const p = ((absT / period) + i * 0.53 + off) % 1;
          return (
            <div key={`${i}-${off}`} style={{
              position: 'absolute', left: `calc(${s[0]}% - 55px)`, top: `calc(${s[1]}% - 21px)`,
              width: 110, height: 42, borderRadius: '50%', pointerEvents: 'none',
              border: '2px solid rgba(255,255,255,0.85)',
              opacity: (1 - p) * 0.5 * Math.min(Math.max(level, 0.05), 1.3),
              transform: `scale(${0.15 + 1.5 * p})`,
            }} />
          );
        });
      })}
    </>
  );
};

/* ---------------- V3: splash crowns where drops strike the pavement (panel space) ---------------- */
const SplashField = ({ beatId, count = 26 }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const level = rainLevelAt(absT);
  const gate = Math.min(Math.max(level / 1.35, 0.03), 1);
  const lvlOp = 0.35 + 0.65 * Math.min(level, 1.4) / 1.4;
  const out = [];
  for (let i = 0; i < count; i++) {
    if (hash(i, 55) >= gate) continue;
    const x = 3 + hash(i, 51) * 94;
    const y = 66 + Math.pow(hash(i, 52), 1.25) * 31;
    const period = (0.5 + 0.55 * hash(i, 53)) / (0.45 + 0.65 * Math.min(level, 1.6));
    const p = ((absT / period) + hash(i, 54)) % 1;
    const inPool = (((x - 74) / 31) ** 2 + ((y - 82) / 16) ** 2) < 1;
    const bright = inPool ? 1.75 : 1.0;
    const op = (1 - p) * 0.5 * bright * lvlOp;
    out.push(
      <div key={i} style={{ position: 'absolute', left: `${x}%`, top: `${y}%`, pointerEvents: 'none' }}>
        <div style={{
          position: 'absolute', left: -18, top: -6, width: 36, height: 13, borderRadius: '50%',
          border: '2px solid rgba(255,255,255,0.9)',
          opacity: op, transform: `scale(${0.25 + 1.1 * p})`,
        }} />
        <div style={{
          position: 'absolute', left: -2, top: -3, width: 4, height: 4, borderRadius: '50%',
          background: 'rgba(255,255,255,0.95)',
          opacity: op * 0.95, transform: `translate(0px, ${-16 * Math.sin(Math.PI * Math.min(p * 1.5, 1))}px)`,
        }} />
      </div>,
    );
  }
  return <>{out}</>;
};

/* ---------------- V3: droplets streaming off the bench's front edge (panel space) ---------------- */
const BenchDrips = ({ beatId }) => {
  const frame = useCurrentFrame();
  const absT = beatStart[beatId] + frame / FPS;
  const level = rainLevelAt(absT);
  const xs = [45, 57, 69, 80, 89];
  return (
    <>
      {xs.map((x, j) => {
        const cycle = (1.5 + 1.2 * hash(j, 61)) / (0.45 + 0.6 * Math.min(level, 1.6));
        const p = ((absT / cycle) + hash(j, 62)) % 1;
        const fall = p * p;
        const op = 0.5 * Math.min(level, 1.3) * (p > 0.88 ? (1 - p) / 0.12 : 1);
        if (op <= 0.01) return null;
        return (
          <div key={j} style={{
            position: 'absolute', left: `${x}%`, top: `${58.3 + fall * 6.8}%`,
            width: 2, height: 5 + 24 * fall, borderRadius: 2, pointerEvents: 'none',
            background: 'linear-gradient(180deg, rgba(255,255,255,0) 0%, rgba(255,255,255,0.9) 60%, rgba(255,255,255,0) 100%)',
            opacity: op,
          }} />
        );
      })}
    </>
  );
};

/* ---------------- drifting mist bands (screen space) ---------------- */
const Mist = ({ dur, y, reverse = false, opacity = 0.07 }) => {
  const frame = useCurrentFrame();
  const dx = lin(frame, 0, dur, reverse ? 5 : -5, reverse ? -5 : 5, Easing.linear);
  return (
    <div style={{
      position: 'absolute', left: '-12%', top: `${y}%`, width: '124%', height: '17%',
      background: 'linear-gradient(90deg, rgba(255,255,255,0) 8%, rgba(255,255,255,0.75) 38%, rgba(255,255,255,0.4) 62%, rgba(255,255,255,0) 92%)',
      filter: 'blur(24px)', opacity, mixBlendMode: 'screen', pointerEvents: 'none',
      transform: `translate(${dx}%, 0px)`,
    }} />
  );
};

/* ---------------- film grain + vignette ---------------- */
const Grain = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 97;
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.07, pointerEvents: 'none' }}>
        <filter id="grH3"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#grH3)" />
      </svg>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)',
      }} />
    </>
  );
};

/* ---------------- the hum pulse curve (mirrors build_audio_higgs2.hum_pulse) ---------------- */
const humPulseAt = (absSec) => {
  let p = 0;
  for (const h of HUMS) {
    const t = absSec - h;
    if (t >= 0 && t <= HUM_DUR) {
      const env = (1 - Math.exp(-t / 0.16)) * Math.exp(-t / 0.42);
      p = Math.max(p, env / 0.736);
    }
  }
  return Math.min(p, 1);
};

/* ---------------- A1: DENG... lettering (hooks first, then the early return) ---------------- */
const DengLettering = ({ beatId }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const absSec = beatStart[beatId] + frame / FPS;
  const first = HUMS[0];
  const pop = spring({
    frame: frame - Math.round((first - beatStart[beatId]) * FPS), fps,
    config: { damping: 14, stiffness: 200, mass: 0.8 },
  });
  if (absSec < first - 0.05) return null;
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

/* the peel wedge swells at the lifted shadow's base (s2) */
const PeelWedge = ({ dur }) => {
  const frame = useCurrentFrame();
  const grow = lin(frame, 0, dur, 0.94, 1.12, Easing.linear);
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

/* A2: motion crosses the cut — the panel arrives still settling upward and
   completes its stage exactly at the beat's end (= the key word's end) */
const SettleWrap = ({ frames, children }) => {
  const frame = useCurrentFrame();
  const k = Math.min(frame / frames, 1);
  const remaining = 26 * Math.pow(1 - k, 3);
  return (
    <div style={{ position: 'absolute', inset: 0, transform: `translate(0px, ${remaining}px)` }}>
      {children}
    </div>
  );
};

const RiseTrail = ({ strength = 1 }) => {
  const frame = useCurrentFrame();
  const op = lin(frame, 0, 15, 0.5 * strength, 0, Easing.linear);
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

/* s4: the stand's final weight-settle, completing in the first 0.45 s (= "berdiri") */
const WeightSettle = ({ children }) => {
  const frame = useCurrentFrame();
  const k = Math.min(frame / 12, 1);
  const rem = Math.pow(1 - k, 3);
  return (
    <div style={{
      position: 'absolute', inset: 0,
      transform: `translate(0px, ${12 * rem}px) scale(${1 + 0.012 * rem})`,
    }}>
      {children}
    </div>
  );
};

/* ---------------- VO caption: one tidy system across both lines ---------------- */
const Caption = () => {
  const frame = useCurrentFrame();
  const absSec = frame / FPS;
  for (const line of timing.lines) {
    const ph = line.phrases;
    const active = ph.findIndex((p) => absSec >= p.start && absSec < p.end);
    if (active >= 0) {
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
    }
  }
  return null;
};

/* ---------------- end card (slam-in, no fade) ---------------- */
const EndCard = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slam = spring({ frame: frame - 1, fps, config: { damping: 16, stiffness: 320, mass: 0.9 } });
  const subOp = lin(frame, 12, 20, 0, 1, Easing.linear);
  const drift = lin(frame, 0, 66, 1.0, 1.035, Easing.linear);
  const glowB = 0.07 + 0.03 * breathAt(beatStart.card + frame / FPS);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
      <div style={{
        position: 'absolute', left: 'calc(50% - 560px)', top: 'calc(46% - 560px)',
        width: 1120, height: 1120, borderRadius: '50%', pointerEvents: 'none',
        background: 'radial-gradient(circle, rgba(255,255,255,0.85) 0%, rgba(255,255,255,0) 62%)',
        opacity: glowB, mixBlendMode: 'screen',
      }} />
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
        }}>UMBRA — DEMO HIGGSFIELD-CRAFT V3</div>
      </div>
    </AbsoluteFill>
  );
};

/* ---------------- scenes ---------------- */
const F = (sec) => Math.round(sec * FPS);
const RIP1 = [[52, 68], [63, 71.5], [30, 84], [74, 88], [18, 93], [44, 76], [90, 64]];
const RIP2 = [[55, 70], [70, 79], [35, 88], [84, 68], [45, 82], [92, 90]];
const RIP23 = [[50, 75], [68, 83], [30, 90], [80, 72], [45, 68], [88, 92]];
const RIP4 = [[55, 77], [72, 87], [25, 93], [85, 80], [42, 84], [66, 68]];

const Scenes = {
  s1: (d) => (
    <Panel src="h1.png" dur={d} s0={1.0} s1={1.09} fx={50} fy={40} fgSrc="fg_h1.png" fgMode="normal"
      panelChildren={<>
        <Ripples2 beatId="s1" spots={RIP1} />
        <SplashField beatId="s1" />
        <BenchDrips beatId="s1" />
        <ChestBreath beatId="s1" x={63} y={49} r={150} />
        <ShadowBreath beatId="s1" />
        <HandTwitch beatId="s1" src="h1.png" />
      </>}>
      <FlickerGlow beatId="s1" x={85} y={12} r={270} />
      <Mist dur={d} y={33} />
      <Mist dur={d} y={57} reverse opacity={0.05} />
    </Panel>
  ),
  s2: (d) => (
    <Panel src="h2.png" dur={d} s0={1.03} s1={1.14} fx={46} fy={42} fgSrc="fg_h2.png" fgMode="reverse"
      panelChildren={<>
        <Ripples2 beatId="s2" spots={RIP2} />
        <SplashField beatId="s2" />
        <BenchDrips beatId="s2" />
        <ChestBreath beatId="s2" x={64} y={48} r={170} />
      </>}>
      <FlickerGlow beatId="s2" x={85} y={13} r={270} amp={0.06} />
      <PeelWedge dur={d} />
      <Mist dur={d} y={40} />
    </Panel>
  ),
  s2b: (d) => (
    <SettleWrap frames={d}>
      <Panel src="h2b.png" dur={d} s0={1.05} s1={1.10} fx={50} fy={44}
        panelChildren={<>
          <Ripples2 beatId="s2b" spots={RIP23} />
          <SplashField beatId="s2b" />
          <BenchDrips beatId="s2b" />
          <ChestBreath beatId="s2b" x={64} y={48} r={170} />
        </>}>
        <FlickerGlow beatId="s2b" x={86} y={12} r={260} />
        <RiseTrail strength={0.8} />
      </Panel>
    </SettleWrap>
  ),
  s3: (d) => (
    <SettleWrap frames={d}>
      <Panel src="h3.png" dur={d} s0={1.05} s1={1.11} fx={50} fy={44} ty={-6} sway={0.5}
        panelChildren={<>
          <Ripples2 beatId="s3" spots={RIP23} />
          <SplashField beatId="s3" />
          <BenchDrips beatId="s3" />
          <ChestBreath beatId="s3" x={64} y={48} r={170} />
        </>}>
        <FlickerGlow beatId="s3" x={86} y={12} r={260} />
        <RiseTrail strength={0.6} />
        <Mist dur={d} y={38} />
      </Panel>
    </SettleWrap>
  ),
  s4: (d) => {
    const HumGlow = () => {
      const frame = useCurrentFrame();
      const pulse = humPulseAt(beatStart.s4 + frame / FPS);
      return <FlickerGlow beatId="s4" x={85} y={12} r={300} extra={0.09 * pulse} />;
    };
    return (
      <WeightSettle>
        <Panel src="h4.png" dur={d} s0={1.0} s1={1.055} fx={50} fy={42}
          panelChildren={<>
            <Ripples2 beatId="s4" spots={RIP4} />
            <SplashField beatId="s4" />
            <BenchDrips beatId="s4" />
            <ChestBreath beatId="s4" x={61} y={47} r={170} strength={0.8} />
          </>}>
          <HumGlow />
          <ShadowTremor beatId="s4" />
          <Mist dur={d} y={36} />
          <DengLettering beatId="s4" />
        </Panel>
      </WeightSettle>
    );
  },
  card: () => <EndCard />,
};

export const DemoHiggsfieldCraftV3 = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Audio src={staticFile('mix_higgs3.mp3')} />
      {timing.beats.map((b) => {
        const Scene = Scenes[b.id];
        if (!Scene) return null;
        return (
          <Sequence key={b.id} from={F(b.start)} durationInFrames={F(b.dur) + 2}>
            {Scene(F(b.dur) + 2)}
          </Sequence>
        );
      })}
      <RainSystem />
      <LampDrips />
      <Caption />
      <Grain />
    </AbsoluteFill>
  );
};
