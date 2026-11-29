// Film 01, "Glue engineers". A lone figure on a floating island quietly ties golden threads to the islands of
// other teams. Nobody sees the threads; when they go dark he feels less valuable; then the quote; then
// "Alignment is." and every thread ignites.
//
// Scenes, line by line:
//   A hook     close on the backlit figure; on "connects" four threads shoot out to the team islands
//   B role     the camera pulls back to the whole sky of islands
//   C dots     each phrase lights its thread: requirements -> teal city, architecture -> old town, gaps -> lower islands
//   D api      push to the teal and blue islands: their link wavers out of tune; "I point it out" sends a gold pulse
//   E fix      the link settles into one line; "hidden": the gold threads fade to almost nothing
//   F felt     pull far back, colour drains, the figure is small and alone
//   G quote    the quote appears word by word in serif type, synced to the voice
//   H moat     slow push towards the figure
//   I align    "Alignment" ignites every thread; light leak; the islands brighten
//   J matters  warm push in on the figure; org: pull back to the lit network; cta: end card
import {useMemo} from 'react';
import {AbsoluteFill, staticFile, useCurrentFrame} from 'remotion';
import {Camera, Layer, handheld, shotTrack, type Shot} from '../../kit/Camera';
import {Captions} from '../../kit/Captions';
import {Finish} from '../../kit/Finish';
import {FORMATS, FPS, type FormatId} from '../../kit/formats';
import {EASE, ease, keys, wobble} from '../../kit/motion';
import {Music, Sfx, SoundProvider, Voice, type Mix} from '../../kit/Sound';
import {theme} from '../../kit/theme';
import {buildTimeline, type Timeline} from '../../kit/timeline';
import {script} from './script';

type FilmProps = {format: FormatId; mix: Mix | null};

const ART = (name: string) => staticFile(`films/${script.id}/art/${name}`);

// ---- the world: islands in world pixels (the 9:16 frame is 1080x1920 at zoom 1) ----

type Island = {id: string; src: string; w: number; h: number; x: number; y: number; flip?: boolean; hue?: number; seed: number; anchor: [number, number]; color: string};

// anchor: where a thread lands, as a fraction of the island image (top surface)
const ISLANDS: Island[] = [
  {id: 'teal', src: 'teal.png', w: 460, h: 746, x: 380, y: 640, seed: 1, anchor: [0.5, 0.47], color: theme.teal},
  {id: 'orange', src: 'orange.png', w: 540, h: 559, x: 1640, y: 760, seed: 2, anchor: [0.48, 0.42], color: theme.amber},
  {id: 'blue', src: 'teal.png', w: 400, h: 649, x: 330, y: 1780, flip: true, hue: 50, seed: 3, anchor: [0.5, 0.47], color: theme.blue},
  {id: 'purple', src: 'orange.png', w: 460, h: 476, x: 1690, y: 1820, flip: true, hue: 270, seed: 4, anchor: [0.52, 0.42], color: theme.magenta},
];
const HERO = {w: 760, h: 1038, x: 1000, y: 1200, seed: 0};
// the figure in hero.png: hands at 9% of the height, at 45% and 55% of the width; head at the top
const heroTop = HERO.y - HERO.h / 2;
const HANDS = {left: [HERO.x - HERO.w * 0.053, heroTop + HERO.h * 0.09], right: [HERO.x + HERO.w * 0.053, heroTop + HERO.h * 0.09]} as const;
const FIGURE = {x: HERO.x, y: heroTop + HERO.h * 0.08};

const bob = (frame: number, seed: number) => wobble(frame, 0.09, 9, `bob${seed}`);
const anchorOf = (isl: Island, frame: number): [number, number] => [isl.x - isl.w / 2 + isl.w * isl.anchor[0] * 1, isl.y - isl.h / 2 + isl.h * isl.anchor[1] + bob(frame, isl.seed)];

// a thread is a cubic Bezier from a hand to an island, arched like a cable
const threadCurve = (i: number, frame: number) => {
  const isl = ISLANDS[i];
  const hand = isl.x < HERO.x ? HANDS.left : HANDS.right;
  const hb = bob(frame, HERO.seed);
  const p0: [number, number] = [hand[0], hand[1] + hb];
  const p3 = anchorOf(isl, frame);
  const dx = p3[0] - p0[0];
  const up = p3[1] < p0[1];
  // upper islands: a cable arched over the gap; lower islands: swing out past the rock's edge first, then drop
  const p1: [number, number] = up ? [p0[0] + dx * 0.35, p0[1] - 240] : [p0[0] + dx * 0.62, p0[1] - 150];
  const p2: [number, number] = up ? [p3[0] - dx * 0.25, p3[1] - 180] : [p3[0] + dx * 0.08, p3[1] - 340];
  return [p0, p1, p2, p3] as const;
};
const bez = (c: readonly (readonly [number, number])[], t: number): [number, number] => {
  const m = 1 - t;
  const a = m * m * m, b = 3 * m * m * t, d = 3 * m * t * t, e = t * t * t;
  return [a * c[0][0] + b * c[1][0] + d * c[2][0] + e * c[3][0], a * c[0][1] + b * c[1][1] + d * c[2][1] + e * c[3][1]];
};
const polyline = (c: readonly (readonly [number, number])[], from: number, to: number, n = 48) => {
  const pts: string[] = [];
  for (let k = 0; k <= n; k++) {
    const [x, y] = bez(c, from + ((to - from) * k) / n);
    pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
  }
  return pts.join(' ');
};

// seeded randoms, so every frame renders the same on its own
const rand = (i: number, s = 0) => {
  const x = Math.sin((i + 1) * 12.9898 + s * 78.233) * 43758.5453;
  return x - Math.floor(x);
};

// ---- beats and state, all hung on spoken words ----

const beatsOf = (tl: Timeline) => {
  const w = tl.word;
  return {
    connects: w('hook', 'connects'),
    dots: w('hook', 'dots'),
    role: tl.line('role').from,
    roleEnd: tl.line('role').to,
    req: w('dots', 'Product'),
    arch: w('dots', 'architecture'),
    gaps: w('dots', 'gaps'),
    apiFrom: tl.line('api').from,
    api: w('api', 'API'),
    differently: w('api', 'differently'),
    point: w('api', 'point'),
    fix: w('fix', 'fix'),
    hidden: w('fix', 'hidden'),
    felt: tl.line('felt').from,
    feltEnd: tl.line('felt').to,
    quote: tl.line('quote').from,
    we: w('quote', 'we'),
    quoteEnd: tl.line('quote').to,
    moatFrom: tl.line('moat').from,
    moat: w('moat', 'moat'),
    align: w('align', 'Alignment'),
    alignEnd: tl.line('align').to,
    matters: w('matters', 'matters'),
    mattersFrom: tl.line('matters').from,
    org: tl.line('org').from,
    orgEnd: tl.line('org').to,
    cta: tl.line('cta').from,
    end: tl.total,
  };
};
type Beats = ReturnType<typeof beatsOf>;

/** Keyframes in time order: a faster voice take can squeeze two beats past each other; keep each key after the last. */
const ordered = <T extends [number, ...unknown[]]>(track: T[]): T[] => {
  let last = -Infinity;
  return track.map((k) => {
    const f = Math.max(k[0], last + 1);
    last = f;
    return [f, ...k.slice(1)] as T;
  });
};

/** How far each thread is drawn (0..1): they shoot out from the hands on "connects", staggered. */
const drawn = (frame: number, b: Beats, i: number) => ease(frame, [b.connects + i * 4, b.connects + i * 4 + 22], [0, 1]);

/** Overall brightness of the gold threads. */
const threadLevel = (frame: number, b: Beats) =>
  keys(frame, ordered([
    [b.connects, 1],
    [b.role + 10, 0.55],
    [b.hidden, 0.55],
    [b.hidden + 34, 0.07, EASE.inOut],
    [b.moatFrom, 0.07],
    [b.moat + 20, 0.22],
    [b.align - 2, 0.22],
    [b.align + 8, 1.5, EASE.out],
    [b.align + 50, 1.05],
  ]));

/** Extra glow on one thread while its phrase is spoken. */
const pulseOf = (frame: number, b: Beats, i: number) => {
  const at = [b.req, b.arch, b.gaps, b.gaps + 6][i];
  return ease(frame, [at - 2, at + 6], [0, 1]) * ease(frame, [at + 14, at + 40], [1, 0], EASE.inOut);
};

/** Colour and light of the world: 1 normal, lower = drained (felt), higher = lit (align). */
const worldLight = (frame: number, b: Beats) =>
  keys(frame, ordered([
    [0, 0.85],
    [b.hidden + 20, 0.85],
    [b.feltEnd, 0.5],
    [b.moatFrom, 0.5],
    [b.align - 2, 0.62],
    [b.align + 12, 1.18, EASE.out],
    [b.align + 60, 1.05],
  ]));

const camKeysOf = (b: Beats): ([number, Shot] | [number, Shot, (t: number) => number])[] => {
  const close = {x: FIGURE.x, y: FIGURE.y + 20, zoom: 2.05};
  const wide = {x: 1010, y: 1220, zoom: 0.62};
  return ordered([
    [0, close],
    [b.connects, {...close, zoom: 2.25}, EASE.linear],
    [b.roleEnd + 6, {x: 1005, y: 1150, zoom: 0.68}],
    [b.req + 4, {x: 880, y: 1080, zoom: 0.72}],
    [b.arch + 4, {x: 1130, y: 1060, zoom: 0.72}],
    [b.gaps + 10, wide],
    [b.api + 4, {x: 430, y: 1190, zoom: 0.98}],
    [b.fix, {x: 450, y: 1200, zoom: 1.04}, EASE.linear],
    [b.hidden + 40, {x: 1000, y: 1200, zoom: 0.62}],
    [b.feltEnd + 12, {x: 1000, y: 1190, zoom: 0.47}],
    [b.quoteEnd, {x: 1000, y: 1000, zoom: 0.74}, EASE.linear],
    [b.moat + 16, {x: 1000, y: 1020, zoom: 0.92}],
    [b.align - 2, {x: 1000, y: 1010, zoom: 0.95}, EASE.linear],
    [b.align + 24, {x: 1010, y: 1200, zoom: 0.64}, EASE.out],
    [b.matters + 14, {x: FIGURE.x, y: FIGURE.y + 70, zoom: 1.75}],
    [b.orgEnd + 10, wide],
    [b.end, {x: 1010, y: 1060, zoom: 0.5}, EASE.linear],
  ]);
};

// ---- pieces ----

const Backdrop = () => <image href={ART('backdrop.jpg')} x={1000 - 1888 / 2} y={1000 - 3360 / 2} width={1888} height={3360} preserveAspectRatio="none" />;

const Stars = ({frame}: {frame: number}) => (
  <g>
    {Array.from({length: 120}, (_, i) => {
      const x = -400 + rand(i, 1) * 2800;
      const y = -900 + rand(i, 2) * 3800;
      const r = 1 + rand(i, 3) * 2.2;
      const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(frame * (0.04 + rand(i, 4) * 0.06) + i));
      return <circle key={i} cx={x} cy={y} r={r} fill={theme.cream} opacity={0.5 * tw} />;
    })}
  </g>
);

/** Soft drifting mist banks: radial gradients only, no blur filters (cheap to render). */
const Mist = ({frame, tint, opacity, seed}: {frame: number; tint: string; opacity: number; seed: number}) => (
  <g opacity={opacity}>
    {Array.from({length: 6}, (_, i) => {
      const cx = -300 + rand(i, seed) * 2700 + ((frame * (0.25 + rand(i, seed + 1) * 0.35)) % 900) - 300;
      const cy = 200 + rand(i, seed + 2) * 2200;
      return <ellipse key={i} cx={cx} cy={cy} rx={520 + rand(i, seed + 3) * 380} ry={140 + rand(i, seed + 4) * 90} fill={`url(#mist-${tint})`} />;
    })}
  </g>
);

const IslandImage = ({isl, frame, light, glow}: {isl: Island; frame: number; light: number; glow: number}) => {
  const y = isl.y + bob(frame, isl.seed);
  const sat = Math.min(1.25, 0.35 + light * 0.7);
  return (
    <g>
      <defs>
        <filter id={`grade-${isl.id}`} colorInterpolationFilters="sRGB">
          {isl.hue ? <feColorMatrix type="hueRotate" values={String(isl.hue)} /> : null}
          <feColorMatrix type="saturate" values={sat.toFixed(3)} />
          <feComponentTransfer>
            <feFuncR type="linear" slope={light.toFixed(3)} />
            <feFuncG type="linear" slope={light.toFixed(3)} />
            <feFuncB type="linear" slope={light.toFixed(3)} />
          </feComponentTransfer>
        </filter>
      </defs>
      <ellipse cx={isl.x} cy={y - isl.h * 0.05} rx={isl.w * 0.75} ry={isl.h * 0.45} fill={`url(#halo-${isl.id})`} opacity={0.18 + 0.5 * glow} />
      <g transform={isl.flip ? `translate(${2 * isl.x} 0) scale(-1 1)` : undefined}>
        <image href={ART(isl.src)} x={isl.x - isl.w / 2} y={y - isl.h / 2} width={isl.w} height={isl.h} filter={`url(#grade-${isl.id})`} />
      </g>
    </g>
  );
};

const Hero = ({frame, light, figureGlow}: {frame: number; light: number; figureGlow: number}) => {
  const y = HERO.y + bob(frame, HERO.seed);
  return (
    <g>
      <defs>
        <filter id="grade-hero" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values={Math.min(1.2, 0.4 + light * 0.65).toFixed(3)} />
          <feComponentTransfer>
            <feFuncR type="linear" slope={light.toFixed(3)} />
            <feFuncG type="linear" slope={light.toFixed(3)} />
            <feFuncB type="linear" slope={light.toFixed(3)} />
          </feComponentTransfer>
        </filter>
      </defs>
      {/* a backlight behind the figure, so it reads as a silhouette against the glow */}
      <circle cx={FIGURE.x} cy={FIGURE.y - 10 + bob(frame, HERO.seed)} r={240} fill="url(#figure-glow)" opacity={figureGlow} />
      <image href={ART('hero.png')} x={HERO.x - HERO.w / 2} y={y - HERO.h / 2} width={HERO.w} height={HERO.h} filter="url(#grade-hero)" />
    </g>
  );
};

/** One gold thread: three strokes of falling width and rising opacity fake a glow; sparks travel along it. */
const Thread = ({i, frame, level, progress}: {i: number; frame: number; level: number; progress: number}) => {
  if (progress <= 0 || level <= 0.01) return null;
  const c = threadCurve(i, frame);
  const pts = polyline(c, 0, progress);
  const lv = Math.min(1.6, level);
  const sparks = Math.round(2 + lv * 4);
  return (
    <g style={{mixBlendMode: 'screen'}}>
      <polyline points={pts} fill="none" stroke={theme.amber} strokeWidth={34} strokeLinecap="round" opacity={0.08 * lv} />
      <polyline points={pts} fill="none" stroke={theme.gold} strokeWidth={12} strokeLinecap="round" opacity={0.3 * lv} />
      <polyline points={pts} fill="none" stroke="#FFF3CF" strokeWidth={3.5} strokeLinecap="round" opacity={Math.min(1, 0.9 * lv)} />
      {Array.from({length: sparks}, (_, k) => {
        const t = ((frame * (0.006 + rand(k, i) * 0.004) + rand(k, i + 9)) % 1) * progress;
        const [x, y] = bez(c, t);
        return <circle key={k} cx={x} cy={y} r={5 + rand(k, i + 3) * 4} fill="url(#spark)" opacity={Math.min(1, 0.8 * lv)} />;
      })}
    </g>
  );
};

/** The teal-to-blue link that two teams read differently: two strands out of tune, then one. */
const Discrepancy = ({frame, b}: {frame: number; b: Beats}) => {
  const on = ease(frame, [b.api - 4, b.api + 10], [0, 1]) * ease(frame, [b.hidden, b.hidden + 26], [1, 0]);
  if (on <= 0) return null;
  const [ax, ay] = anchorOf(ISLANDS[0], frame);
  const [bx, by] = anchorOf(ISLANDS[2], frame);
  const top: [number, number] = [ax - 10, ay + 260];
  const bot: [number, number] = [bx + 10, by - 30];
  const apart = keys(frame, ordered([
    [b.api, 14],
    [b.differently + 6, 34],
    [b.fix, 34],
    [b.fix + 16, 0, EASE.out],
  ]));
  const jitter = (k: number) => wobble(frame, 2.4, apart * 0.45, `j${k}`);
  const strand = (dx: number, col: string, k: number) => {
    const pts: string[] = [];
    for (let s = 0; s <= 24; s++) {
      const t = s / 24;
      const x = top[0] + (bot[0] - top[0]) * t + Math.sin(t * Math.PI) * (dx + jitter(k + s * 0.1));
      const y = top[1] + (bot[1] - top[1]) * t;
      pts.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    return <polyline points={pts.join(' ')} fill="none" stroke={col} strokeWidth={4} strokeLinecap="round" opacity={0.85 * on} />;
  };
  const tuned = ease(frame, [b.fix, b.fix + 16], [0, 1]);
  return (
    <g style={{mixBlendMode: 'screen'}}>
      {strand(-apart, tuned > 0.5 ? theme.teal : theme.teal, 1)}
      {strand(apart, tuned > 0.5 ? theme.teal : theme.dissonant, 2)}
    </g>
  );
};

/** "I point it out": a gold pulse runs from the figure's hand down to the out-of-tune link. */
const PointPulse = ({frame, b}: {frame: number; b: Beats}) => {
  const t = ease(frame, [b.point, b.point + 22], [0, 1], EASE.inOut);
  if (frame < b.point || frame > b.point + 34) return null;
  const c = threadCurve(2, frame);
  const fade = ease(frame, [b.point + 22, b.point + 34], [1, 0]);
  const [x, y] = bez(c, t * 0.9);
  return (
    <g style={{mixBlendMode: 'screen'}}>
      <polyline points={polyline(c, 0, t * 0.9)} fill="none" stroke={theme.gold} strokeWidth={4} opacity={0.9 * fade} />
      <circle cx={x} cy={y} r={34} fill="url(#spark)" opacity={fade} />
    </g>
  );
};

/** Gold embers rising slowly around the figure. */
const Embers = ({frame, level}: {frame: number; level: number}) => (
  <g style={{mixBlendMode: 'screen'}} opacity={level}>
    {Array.from({length: 36}, (_, i) => {
      const period = 240 + rand(i, 5) * 260;
      const t = ((frame + rand(i, 6) * period) % period) / period;
      const x = HERO.x - 700 + rand(i, 7) * 1400 + Math.sin(t * 6 + i) * 30;
      const y = HERO.y + 500 - t * 1300;
      return <circle key={i} cx={x} cy={y} r={2 + rand(i, 8) * 3} fill={theme.gold} opacity={Math.sin(t * Math.PI) * 0.8} />;
    })}
  </g>
);

const Defs = () => (
  <defs>
    {[
      ['violet', '120,90,200'],
      ['blue', '70,100,190'],
    ].map(([id, rgb]) => (
      <radialGradient key={id} id={`mist-${id}`}>
        <stop offset="0" stopColor={`rgb(${rgb})`} stopOpacity={0.55} />
        <stop offset="1" stopColor={`rgb(${rgb})`} stopOpacity={0} />
      </radialGradient>
    ))}
    {ISLANDS.map((isl) => (
      <radialGradient key={isl.id} id={`halo-${isl.id}`}>
        <stop offset="0" stopColor={isl.color} stopOpacity={0.55} />
        <stop offset="1" stopColor={isl.color} stopOpacity={0} />
      </radialGradient>
    ))}
    <radialGradient id="figure-glow">
      <stop offset="0" stopColor="#FFE2A0" stopOpacity={0.9} />
      <stop offset="0.35" stopColor={theme.amber} stopOpacity={0.35} />
      <stop offset="1" stopColor={theme.amber} stopOpacity={0} />
    </radialGradient>
    <radialGradient id="spark">
      <stop offset="0" stopColor="#FFFBEA" stopOpacity={1} />
      <stop offset="0.3" stopColor={theme.gold} stopOpacity={0.7} />
      <stop offset="1" stopColor={theme.amber} stopOpacity={0} />
    </radialGradient>
  </defs>
);

/** The whole world at one frame, through the camera. */
const World = ({frame, b, shot, prev, format}: {frame: number; b: Beats | null; shot: Shot; prev: Shot; format: FormatId}) => {
  const light = b ? worldLight(frame, b) : 1.05;
  const level = b ? threadLevel(frame, b) : 1.05;
  const figureGlow = b
    ? keys(frame, ordered([
        [0, 0.7],
        [b.connects, 0.95],
        [b.hidden + 30, 0.3],
        [b.align - 2, 0.35],
        [b.align + 10, 1.1, EASE.out],
        [b.mattersFrom, 0.9],
        [b.matters + 10, 1.15],
      ]))
    : 1;
  return (
    <Camera shot={shot} prev={prev} format={format}>
      <Defs />
      <Layer depth={0.12}>
        <Backdrop />
      </Layer>
      <Layer depth={0.2}>
        <Stars frame={frame} />
      </Layer>
      <Layer depth={0.55}>
        <Mist frame={frame} tint="violet" opacity={0.5} seed={11} />
      </Layer>
      <Layer>
        {ISLANDS.map((isl, i) => (
          <IslandImage key={isl.id} isl={isl} frame={frame} light={light} glow={b ? Math.min(1.2, level * 0.6 + pulseOf(frame, b, i)) : 1} />
        ))}
        {ISLANDS.map((_, i) => (
          <Thread key={i} i={i} frame={frame} level={b ? level + pulseOf(frame, b, i) * 0.9 : 1.1} progress={b ? drawn(frame, b, i) : 1} />
        ))}
        {b ? <Discrepancy frame={frame} b={b} /> : null}
        {b ? <PointPulse frame={frame} b={b} /> : null}
        <Hero frame={frame} light={light} figureGlow={figureGlow} />
        <Embers frame={frame} level={Math.min(1, 0.3 + level * 0.5)} />
      </Layer>
      <Layer depth={1.3}>
        <Mist frame={frame} tint="blue" opacity={0.35} seed={23} />
      </Layer>
    </Camera>
  );
};

// ---- screen-space type ----

const serif = theme.fonts.serif;

/** The Netflix line, word by word with the voice, and its attribution. */
const QuoteCard = ({frame, tl, b, format}: {frame: number; tl: Timeline; b: Beats; format: FormatId}) => {
  if (frame < b.quote - 4 || frame > b.moatFrom + 6) return null;
  const {width: W} = FORMATS[format];
  const out = ease(frame, [Math.min(b.quoteEnd + 24, b.moatFrom - 10), b.moatFrom + 4], [1, 0], EASE.inOut);
  const words = tl.line('quote').words;
  const startIdx = words.findIndex((w) => w.from === b.we);
  const quoted = words.slice(startIdx);
  const top = format === 'shorts' ? 560 : 300;
  return (
    <AbsoluteFill style={{opacity: out}}>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 80% 45% at 50% 38%, rgba(8,10,26,0.62), rgba(8,10,26,0) 75%)', opacity: ease(frame, [b.quote, b.quote + 20], [0, 1])}} />
      <div style={{position: 'absolute', top, left: 90, width: W - 180, textAlign: 'center'}}>
        <div
          style={{
            fontFamily: theme.fonts.body,
            fontSize: 30,
            letterSpacing: 6,
            textTransform: 'uppercase',
            color: theme.gold,
            opacity: ease(frame, [b.quote + 6, b.quote + 26], [0, 0.95]),
            marginBottom: 34,
          }}
        >
          Elizabeth Stone · Netflix
        </div>
        <div style={{fontFamily: serif, fontWeight: 500, fontSize: 86, lineHeight: 1.08, color: theme.cream, textShadow: '0 4px 30px rgba(5,6,18,0.8)'}}>
          {quoted.map((w, i) => {
            const o = ease(frame, [w.from - 3, w.from + 9], [0, 1]);
            return (
              <span key={i} style={{opacity: o, display: 'inline-block', transform: `translateY(${(1 - o) * 12}px)`, marginRight: '0.24em'}}>
                {i === 0 ? '“We' : w.text.replace(/\.$/, '') + (i === quoted.length - 1 ? '.”' : '')}
              </span>
            );
          })}
        </div>
      </div>
    </AbsoluteFill>
  );
};

const EndCard = ({frame, from, format}: {frame: number; from: number; format: FormatId}) => {
  if (frame < from) return null;
  const {width: W} = FORMATS[format];
  const a = ease(frame, [from, from + 24], [0, 1]);
  const c = ease(frame, [from + 14, from + 40], [0, 1]);
  const top = format === 'shorts' ? 640 : 380;
  return (
    <AbsoluteFill>
      <AbsoluteFill style={{background: 'radial-gradient(ellipse 85% 40% at 50% 40%, rgba(8,10,26,0.66), rgba(8,10,26,0) 78%)', opacity: a}} />
      <div style={{position: 'absolute', top, left: 80, width: W - 160, textAlign: 'center', color: theme.cream}}>
        <div style={{fontFamily: serif, fontWeight: 600, fontSize: 112, lineHeight: 1, opacity: a, transform: `translateY(${(1 - a) * 16}px)`}}>Systems thinkers</div>
        <div style={{fontFamily: serif, fontStyle: 'italic', fontWeight: 400, fontSize: 50, lineHeight: 1.2, marginTop: 22, opacity: c}}>how to spot them, grow them, and become one</div>
        <div style={{fontFamily: theme.fonts.body, fontSize: 36, letterSpacing: 5, color: theme.gold, marginTop: 46, opacity: c}}>AI.KSOPYLA.COM</div>
      </div>
    </AbsoluteFill>
  );
};

// ---- the film ----

export const Film = ({format, mix}: FilmProps) => {
  if (!mix) throw new Error(`No audio yet for ${script.id}: run npm run voice, sfx and music`);
  const frame = useCurrentFrame();
  const tl = useMemo(() => buildTimeline(script, mix.voice, FPS), [mix.voice]);
  const b = useMemo(() => beatsOf(tl), [tl]);
  const camKeys = useMemo(() => camKeysOf(b), [b]);
  const shot = handheld(frame, shotTrack(frame, camKeys), [], 2.5);
  const prev = handheld(frame - 1, shotTrack(frame - 1, camKeys), [], 2.5);
  const fadeIn = ease(frame, [0, 10], [0, 1]);
  return (
    <SoundProvider mix={mix}>
      <AbsoluteFill style={{background: theme.ink}}>
        <AbsoluteFill style={{opacity: fadeIn}}>
          <World frame={frame} b={b} shot={shot} prev={prev} format={format} />
        </AbsoluteFill>
        <QuoteCard frame={frame} tl={tl} b={b} format={format} />
        <EndCard frame={frame} from={b.cta} format={format} />
        <Captions tl={tl} format={format} hide={['quote', 'cta']} look="cinema" />
        <Finish leaks={[{from: b.align - 4, dur: 46}]} tint="8,10,26" vignette={0.55} />
      </AbsoluteFill>
      <Voice tl={tl} />
      <Music tl={tl} fadeOutFrom={tl.total - 45} fadeOutTo={tl.total - 2} />
      <Sfx name="wind" at={0} db={-9} frames={660} fade={45} />
      <Sfx name="wind" at={600} db={-9} frames={660} fade={45} />
      <Sfx name="wind" at={1200} db={-9} frames={Math.max(60, tl.total - 1200)} fade={45} />
      {ISLANDS.map((_, i) => (
        <Sfx key={`t${i}`} name="thread" at={b.connects + i * 4 + 6} take={i % 3} db={-10 - i * 2} frames={45} />
      ))}
      <Sfx name="whoosh" at={b.dots + 4} take={0} db={-8} frames={48} />
      <Sfx name="thread" at={b.req} take={0} db={-12} frames={45} />
      <Sfx name="thread" at={b.arch} take={1} db={-12} frames={45} />
      <Sfx name="thread" at={b.gaps} take={2} db={-12} frames={45} />
      <Sfx name="whoosh" at={b.apiFrom + 2} take={1} db={-10} frames={48} />
      <Sfx name="glitch" at={b.differently} db={-8} frames={30} />
      <Sfx name="thread" at={b.point + 2} take={2} db={-9} frames={45} />
      <Sfx name="resolve" at={b.fix + 2} db={-6} frames={42} />
      <Sfx name="whoosh" at={b.hidden + 4} take={0} db={-11} frames={48} />
      <Sfx name="swell" at={b.align - 48} db={-3} frames={120} fade={6} />
      <Sfx name="thread" at={b.cta + 6} take={0} db={-10} frames={45} />
    </SoundProvider>
  );
};

/** Cover: the lit network, wide, with the title. */
export const Cover = ({format}: {format: FormatId}) => {
  const frame = 40;
  const shot = format === 'shorts' ? {x: 1010, y: 1150, zoom: 0.6} : {x: 1010, y: 1130, zoom: 0.66};
  const {width: W} = FORMATS[format];
  const top = format === 'shorts' ? 260 : 70;
  return (
    <AbsoluteFill style={{background: theme.ink}}>
      <World frame={frame} b={null} shot={shot} prev={shot} format={format} />
      <AbsoluteFill style={{background: 'linear-gradient(180deg, rgba(8,10,26,0.75), rgba(8,10,26,0) 32%)'}} />
      <div style={{position: 'absolute', top, left: 70, width: W - 140, textAlign: 'center', color: theme.cream}}>
        <div style={{fontFamily: serif, fontWeight: 600, fontSize: 116, lineHeight: 1}}>Glue engineers</div>
        <div style={{fontFamily: serif, fontStyle: 'italic', fontSize: 50, lineHeight: 1.15, marginTop: 16}}>the people your organization needs in a world with AI</div>
      </div>
      <Finish tint="8,10,26" vignette={0.5} />
    </AbsoluteFill>
  );
};
