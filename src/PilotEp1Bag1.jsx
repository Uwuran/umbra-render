import React, { useState } from 'react';
import {
  AbsoluteFill, Audio, Img, Sequence, staticFile, useCurrentFrame,
  useVideoConfig, interpolate, spring, delayRender, continueRender, Easing,
} from 'remotion';
import timing from '../public/timing.json';

const FPS = 30;
const beatStart = {};
const beatDur = {};
timing.beats.forEach((b) => { beatStart[b.id] = b.start; beatDur[b.id] = b.dur; });
const lineAt = {};
timing.lines.forEach((l) => { lineAt[l.id] = l; });

const useFonts = () => {
  const [handle] = useState(() => delayRender('fonts-komik'));
  useState(() => {
    const f = new FontFace('Montserrat', `url(${staticFile('fonts/Montserrat-ExtraBold.ttf')})`, { weight: '800' });
    f.load().then((lf) => { document.fonts.add(lf); continueRender(handle); }).catch(() => continueRender(handle));
  });
};

const ease = Easing.bezier(0.25, 0.1, 0.25, 1);
const lin = (f, a, b, c, d, e = ease) => interpolate(f, [a, b], [c, d], {
  extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: e,
});

/* ---------------- panel with camera move ---------------- */
const Panel = ({ src, dur, s0 = 1, s1 = 1.08, fx = 50, fy = 40, tx = 0, ty = 0, children, style }) => {
  const frame = useCurrentFrame();
  const scale = lin(frame, 0, dur, s0, s1);
  const txx = lin(frame, 0, dur, 0, tx);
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

/* ---------------- light flicker glow ---------------- */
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

/* ---------------- film grain + vignette ---------------- */
const Grain = () => {
  const frame = useCurrentFrame();
  const seed = Math.floor(frame / 2) % 97;
  return (
    <>
      <svg style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', opacity: 0.05, pointerEvents: 'none' }}>
        <filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed={seed} /></filter>
        <rect width="100%" height="100%" filter="url(#gr)" />
      </svg>
      <div style={{
        position: 'absolute', inset: 0, pointerEvents: 'none',
        background: 'radial-gradient(ellipse at center, rgba(0,0,0,0) 58%, rgba(0,0,0,0.42) 100%)',
      }} />
    </>
  );
};

/* ---------------- text furniture ---------------- */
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
  const pop = spring({ frame: frame - show[0], fps, config: { damping: 13, stiffness: 210, mass: 0.7 } });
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
        ...(tail === 'down' ? { bottom: -17 } : { top: -17, transform: 'rotate(225deg)' }),
        width: 26, height: 26, transform: tail === 'down' ? 'rotate(45deg)' : 'rotate(225deg)',
        ...tailStyle,
      }} />
    </div>
  );
};

const ChatCard = ({ msgs, showFrom }) => {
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

/* ---------------- clock second hand ---------------- */
const SecondHand = () => {
  const frame = useCurrentFrame();
  const t = frame / FPS;
  const sec = Math.floor(t);
  const frac = t - sec;
  const overshoot = Math.sin(Math.min(frac * 3.2, 1) * Math.PI) * 1.6;
  const angle = -72 + sec * 6 + overshoot; // starts at ~48s mark, ticks forward
  return (
    <div style={{ position: 'absolute', left: '50.0%', top: '48.7%', width: 0, height: 0 }}>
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
    <Panel src="p25.png" dur={d} s0={1.02} s1={1.10} fx={50} fy={36}>
      <Glow x={88} y={47} r={300} base={0.10} amp={0.05} />
      <TitleBlock />
    </Panel>
  ),
  h1p1: (d) => (
    <Panel src="p11.png" dur={d} s0={1.0} s1={1.09} fx={50} fy={30}>
      <NarrBox text={lineAt.n1.text} show={lineShow('h1p1', 'n1')} />
    </Panel>
  ),
  h1p2: (d) => (
    <Panel src="p12.png" dur={d} s0={1.07} s1={1.0} fx={50} fy={44}>
      <Glow x={46} y={13} r={330} base={0.13} amp={0.06} />
      <NarrBox text={lineAt.n2.text} show={lineShow('h1p2', 'n2')} />
    </Panel>
  ),
  h1p3: (d) => (
    <Panel src="p13.png" dur={d} s0={1.0} s1={1.13} fx={45} fy={58}>
      <SfxText text="TAP..." at={Math.round(d * 0.22)} dur={Math.round(d * 0.38)} pos={{ left: '9%', top: '63%' }} size={92} rot={-7} />
      <SfxText text="TAP..." at={Math.round(d * 0.58)} dur={Math.round(d * 0.38)} pos={{ left: '34%', top: '76%' }} size={108} rot={-4} />
      <SfxText text="TAP" at={Math.round(d * 0.84)} dur={Math.round(d * 0.15)} pos={{ left: '55%', top: '60%' }} size={76} rot={-2} />
    </Panel>
  ),
  h2p1a: (d) => (
    <Panel src="p21.png" dur={d} s0={1.0} s1={1.05} fx={45} fy={44}>
      <Glow x={97} y={66} r={260} base={0.09} amp={0.04} />
    </Panel>
  ),
  h2p1b: (d) => (
    <Panel src="p21b.png" dur={d} s0={1.02} s1={1.09} fx={50} fy={42}>
      <SecondHand />
    </Panel>
  ),
  h2p2: (d) => (
    <Panel src="p22.png" dur={d} s0={1.0} s1={1.06} fx={50} fy={38}>
      <ChatCard msgs={[{ text: 'Jangan pulang malam ini.', at: F(0.6) }]} />
    </Panel>
  ),
  h2p3: (d) => (
    <Panel src="p23.png" dur={d} s0={1.03} s1={1.11} fx={50} fy={34}>
      <Balloon text={lineAt.a1.text} show={lineShow('h2p3', 'a1')} pos={{ left: '6%', top: '7%', maxWidth: '64%' }} />
    </Panel>
  ),
  h2p4: (d) => (
    <Panel src="p22.png" dur={d} s0={1.5} s1={1.62} fx={44} fy={60}>
      <ChatCard msgs={[
        { text: 'Jangan pulang malam ini.', at: -99, dim: true },
        { text: 'Dia sudah bangun.', at: F(0.65) },
      ]} />
    </Panel>
  ),
  h2p5: (d) => (
    <Panel src="p25.png" dur={d} s0={1.0} s1={1.14} fx={50} fy={36}>
      <Glow x={88} y={47} r={300} base={0.10} amp={0.055} />
    </Panel>
  ),
  h3p1: (d) => (
    <Panel src="p31.png" dur={d} s0={1.02} s1={1.09} fx={50} fy={40}>
      <Glow x={97} y={52} r={260} base={0.08} amp={0.04} />
    </Panel>
  ),
  h3p2: (d) => (
    <Panel src="p32.png" dur={d} s0={1.06} s1={1.0} fx={55} fy={40} />
  ),
  h3p3: (d) => (
    <Panel src="p33.png" dur={d} s0={1.05} s1={1.17} fx={50} fy={38}>
      <Balloon text={lineAt.a2.text} show={lineShow('h3p3', 'a2')} pos={{ left: '8%', top: '6%', maxWidth: '56%' }} />
    </Panel>
  ),
  h3p4: (d) => <HeadRaise dur={d} />,
  h3p5: (d) => (
    <Panel src="p35.png" dur={d} s0={1.02} s1={1.13} fx={42} fy={40} />
  ),
  h4p1: (d) => (
    <Panel src="p41.png" dur={d} s0={1.03} s1={1.10} fx={46} fy={36}>
      <Glow x={96} y={22} r={280} base={0.10} amp={0.05} />
      <Balloon text={lineAt.a3.text} show={lineShow('h4p1', 'a3')} pos={{ left: '6%', top: '8%', maxWidth: '48%' }} />
    </Panel>
  ),
  h4p2: (d) => (
    <Panel src="p42.png" dur={d} s0={1.04} s1={1.13} fx={50} fy={36}>
      <Balloon nara text={lineAt.b1.text} show={lineShow('h4p2', 'b1')} pos={{ left: '15%', bottom: '9%', width: '70%' }} tail="up" />
    </Panel>
  ),
  h4p3: (d) => (
    <Panel src="p43.png" dur={d} s0={1.04} s1={1.14} fx={46} fy={34}>
      <Balloon text={lineAt.a4.text} show={lineShow('h4p3', 'a4')} pos={{ right: '7%', top: '8%', maxWidth: '42%' }} />
    </Panel>
  ),
  h4p4: (d) => (
    <Panel src="p34b.png" dur={d} s0={1.14} s1={1.26} fx={50} fy={20}>
      <Balloon nara text={lineAt.b2.text} show={lineShow('h4p4', 'b2')} pos={{ left: '13%', bottom: '9%', width: '74%' }} tail="up" />
    </Panel>
  ),
  h4p5: (d) => (
    <Panel src="p45.png" dur={d} s0={1.0} s1={1.16} fx={50} fy={44}>
      <Glow x={24} y={42} r={180} base={0.17} amp={0.09} speed={0.85} />
      <Glow x={76} y={42} r={180} base={0.17} amp={0.09} speed={0.85} />
      <Glow x={8} y={88} r={380} base={0.05} amp={0.03} speed={0.6} />
      <Glow x={92} y={85} r={380} base={0.05} amp={0.03} speed={0.6} />
      <Balloon nara text={lineAt.b3.text} show={lineShow('h4p5', 'b3')} pos={{ left: '8%', bottom: '8%', width: '84%' }} tail="up" />
    </Panel>
  ),
  end: (d) => <EndCard dur={d} />,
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

const HeadRaise = ({ dur }) => {
  const frame = useCurrentFrame();
  const mix = lin(frame, Math.round(dur * 0.22), Math.round(dur * 0.85), 0, 1);
  const sA = lin(frame, 0, dur, 1.03, 1.07);
  const sB = lin(frame, 0, dur, 1.05, 1.11);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', overflow: 'hidden' }}>
      <Img src={staticFile('panels/p34a.png')} style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        objectPosition: '50% 40%', transform: `scale(${sA})`, opacity: 1 - mix,
      }} />
      <Img src={staticFile('panels/p34b.png')} style={{
        position: 'absolute', width: '100%', height: '100%', objectFit: 'cover',
        objectPosition: '50% 40%', transform: `scale(${sB}) translateY(${-16 * mix}px)`, opacity: mix,
      }} />
      <SfxText text="KRRR..." at={Math.round(dur * 0.18)} dur={Math.round(dur * 0.78)} pos={{ left: '16%', top: '9%' }}
        size={104} rot={-4} growTo={1 + 0.35 * lin(frame, Math.round(dur * 0.18), Math.round(dur * 0.95), 0, 1, Easing.linear)} />
    </AbsoluteFill>
  );
};

const EndCard = ({ dur }) => {
  const frame = useCurrentFrame();
  const op = lin(frame, 2, 12, 0, 1, Easing.linear);
  return (
    <AbsoluteFill style={{ backgroundColor: '#000', justifyContent: 'center', alignItems: 'center' }}>
      <Glow x={50} y={44} r={620} base={0.055} amp={0.035} speed={0.8} />
      <div style={{ opacity: op, textAlign: 'center' }}>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 88,
          letterSpacing: 10, color: '#fff',
        }}>BERSAMBUNG…</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 29,
          letterSpacing: 4, color: 'rgba(255,255,255,0.55)', marginTop: 34,
        }}>BAYANGAN YANG MENOLAK PEMILIKNYA</div>
        <div style={{
          fontFamily: 'Montserrat, sans-serif', fontWeight: 800, fontSize: 34,
          letterSpacing: 2, color: 'rgba(255,255,255,0.85)', marginTop: 16,
        }}>Bagian 2 — PELARIAN</div>
      </div>
    </AbsoluteFill>
  );
};

export const PilotEp1Bag1 = () => {
  useFonts();
  return (
    <AbsoluteFill style={{ backgroundColor: '#000' }}>
      <Audio src={staticFile('mix.mp3')} />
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
