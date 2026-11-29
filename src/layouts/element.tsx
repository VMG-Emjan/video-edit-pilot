import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Background } from "../blocks";
import { SpriteAnim, SheetSpec } from "./sprites";

// ============================================================================
// element.tsx — Layout: element-demo. Unshaped "Element Etkileşimleri" serisinin
// TEK kalibre bloğu. Her element videosu (ateş/su/toprak/...) 4 sahne = bu
// layout'un layoutParams kombinasyonlarıyla kurulur. Metinsiz + sessiz.
//
// Ortak görsel dil:
//   - attacker (element kullanan) + target (dummy) spriteları zemin bandında
//   - Kor/status YÜKÜ = hedefin üstünde yörüngede biriken element-renkli pipler
//     (count zamanla artar; consumeAt'te merkeze süzülüp patlar)
//   - element bolt = SVG çizili mermi (sprite yok — kind'e göre glyph)
//   - burst = genişleyen halka + parçacık; reaction = tam ekran renk flaşı
// ============================================================================

export type ElementKind =
  | "fire" | "water" | "earth" | "electric" | "metal"
  | "ice" | "air" | "chem" | "plant" | "blood" | "sound";

export const ELEMENT_COLORS: Record<ElementKind, { main: string; glow: string }> = {
  fire:     { main: "#ff6a2a", glow: "#ffb04a" },
  water:    { main: "#3aa0ff", glow: "#8fd0ff" },
  earth:    { main: "#b07a3a", glow: "#e0b070" },
  electric: { main: "#ffe14a", glow: "#fff4a0" },
  metal:    { main: "#b9c0c8", glow: "#eef2f6" },
  ice:      { main: "#7fdcff", glow: "#d4f4ff" },
  air:      { main: "#cfe8ff", glow: "#ffffff" },
  chem:     { main: "#9be24b", glow: "#d4ff8a" },
  plant:    { main: "#4bd66b", glow: "#a0ffb0" },
  blood:    { main: "#d63a3a", glow: "#ff7a6a" },
  sound:    { main: "#c08bff", glow: "#e8d0ff" },
};

type ActorSpec = SheetSpec & {
  id: string;
  x: number; y: number; scale?: number; flip?: boolean; animFps?: number;
  enterAt?: number;
  enterFx?: "left" | "right" | "none";
  moveTo?: { x: number; y: number; at: number; dur: number };
  switchTo?: SheetSpec & { at: number };   // hit → dummy_hit vb.
};

type Bolt = {
  at: number; kind: ElementKind; color?: string;
  fromX: number; fromY: number; toX: number; toY: number;
  dur?: number; size?: number;
};

type ChargeSpec = {
  kind: ElementKind; color?: string;
  cx: number; cy: number; r?: number;
  count: number; appearFrom?: number; per?: number;   // pip başı gecikme sn
  consumeAt?: number;                                  // merkeze süzülüp yok olur
  shrinkFrom?: number;                                 // su teması gibi: r küçülür
};

type BurstSpec = { at: number; x: number; y: number; kind?: ElementKind; color?: string; scale?: number; sprite?: boolean };
type ChipSpec = { x: number; y: number; icon: string; at?: number };
type ReactionSpec = { at: number; kind: ElementKind; color?: string; dur?: number };

export type ElementDemoParams = {
  actors?: ActorSpec[];
  bolts?: Bolt[];
  charges?: ChargeSpec[];
  bursts?: BurstSpec[];
  chips?: ChipSpec[];
  reactions?: ReactionSpec[];
  shake?: { amp: number; from?: number; until?: number };
  zoomTo?: number;
  darken?: number;
  flashAt?: number;
};

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.max(0, Math.min(1, k));

// Element glyph — SVG, kind'e özgü şekil. size = kutu kenarı px, (0,0) merkez.
export const ElementGlyph: React.FC<{ kind: ElementKind; size: number; color: string; glow: string; spin?: number }> = ({ kind, size, color, glow, spin = 0 }) => {
  const s = size / 2;
  const filt = { filter: `drop-shadow(0 0 ${size * 0.4}px ${glow})` } as React.CSSProperties;
  let body: React.ReactNode;
  switch (kind) {
    case "fire":
      body = <path d={`M0 ${-s} C ${s * 0.7} ${-s * 0.2}, ${s * 0.5} ${s * 0.8}, 0 ${s} C ${-s * 0.5} ${s * 0.8}, ${-s * 0.7} ${-s * 0.2}, 0 ${-s} Z`} fill={color} />;
      break;
    case "water":
    case "blood":
      body = <path d={`M0 ${-s} C ${s} ${-s * 0.1}, ${s * 0.75} ${s}, 0 ${s} C ${-s * 0.75} ${s}, ${-s} ${-s * 0.1}, 0 ${-s} Z`} fill={color} />;
      break;
    case "earth":
      body = <polygon points={`0,${-s} ${s * 0.9},${-s * 0.2} ${s * 0.6},${s * 0.9} ${-s * 0.55},${s * 0.85} ${-s * 0.95},${-s * 0.1}`} fill={color} stroke={glow} strokeWidth={size * 0.06} />;
      break;
    case "metal":
      body = <polygon points={`0,${-s} ${s * 0.55},0 0,${s} ${-s * 0.55},0`} fill={color} stroke={glow} strokeWidth={size * 0.05} />;
      break;
    case "ice":
      body = <g stroke={color} strokeWidth={size * 0.14} strokeLinecap="round">{[0, 60, 120].map((a) => <line key={a} x1={-s * Math.cos(a * Math.PI / 180)} y1={-s * Math.sin(a * Math.PI / 180)} x2={s * Math.cos(a * Math.PI / 180)} y2={s * Math.sin(a * Math.PI / 180)} />)}</g>;
      break;
    case "electric":
      body = <polyline points={`${-s * 0.3},${-s} ${s * 0.25},${-s * 0.2} ${-s * 0.15},${-s * 0.1} ${s * 0.4},${s}`} fill="none" stroke={color} strokeWidth={size * 0.16} strokeLinejoin="round" strokeLinecap="round" />;
      break;
    case "air":
      body = <g fill="none" stroke={color} strokeWidth={size * 0.12} strokeLinecap="round">{[-s * 0.4, 0, s * 0.4].map((y, i) => <path key={i} d={`M${-s} ${y} q ${s * 1.3} ${-s * 0.5}, ${s * 1.8} ${i === 1 ? 0 : s * 0.15}`} />)}</g>;
      break;
    case "chem":
      body = <g><circle cx={0} cy={s * 0.2} r={s * 0.75} fill={color} /><circle cx={-s * 0.35} cy={-s * 0.35} r={s * 0.28} fill={glow} /></g>;
      break;
    case "plant":
      body = <path d={`M0 ${s} C ${-s} ${s * 0.2}, ${-s * 0.4} ${-s}, 0 ${-s} C ${s * 0.4} ${-s}, ${s} ${s * 0.2}, 0 ${s} Z M0 ${s} L0 ${-s * 0.4}`} fill={color} stroke={glow} strokeWidth={size * 0.05} />;
      break;
    case "sound":
      body = <g fill="none" stroke={color} strokeLinecap="round">{[0.4, 0.7, 1].map((k, i) => <circle key={i} cx={0} cy={0} r={s * k} strokeWidth={size * 0.08} opacity={1 - i * 0.25} />)}</g>;
      break;
  }
  return (
    <svg width={size * 2.4} height={size * 2.4} viewBox={`${-size * 1.2} ${-size * 1.2} ${size * 2.4} ${size * 2.4}`} style={{ ...filt, transform: spin ? `rotate(${spin}deg)` : undefined }}>
      {body}
    </svg>
  );
};

const BoltFx: React.FC<{ b: Bolt; frame: number; fps: number }> = ({ b, frame, fps }) => {
  const t = frame / fps - b.at;
  const dur = b.dur ?? 0.32;
  if (t < 0 || t > dur + 0.3) return null;
  const k = smooth(clamp01(t / dur));
  const x = b.fromX + (b.toX - b.fromX) * k;
  const y = b.fromY + (b.toY - b.fromY) * k;
  const c = b.color ? { main: b.color, glow: b.color } : ELEMENT_COLORS[b.kind];
  const size = b.size ?? 90;
  const ang = Math.atan2(b.toY - b.fromY, b.toX - b.fromX) * 180 / Math.PI;
  const arrived = t >= dur;
  return (
    <div style={{ position: "absolute", left: x, top: y, transform: "translate(-50%,-50%)", zIndex: 4 }}>
      {!arrived && (
        <>
          {/* iz */}
          <div style={{ position: "absolute", left: -size * 1.3, top: -size * 0.12, width: size * 1.3, height: size * 0.24, background: `linear-gradient(90deg, transparent, ${c.glow}aa)`, transform: `rotate(${ang}deg)`, transformOrigin: "100% 50%", borderRadius: size }} />
          <div style={{ transform: "translate(-50%,-50%)" }}><ElementGlyph kind={b.kind} size={size / 2} color={c.main} glow={c.glow} spin={b.kind === "earth" || b.kind === "metal" ? (frame * 12) % 360 : 0} /></div>
        </>
      )}
      {arrived && t < dur + 0.24 && (
        <div style={{ position: "absolute", left: 0, top: 0, width: size * (1 + (t - dur) * 8), height: size * (1 + (t - dur) * 8), borderRadius: "50%", border: `${Math.max(2, 10 - (t - dur) * 30)}px solid ${c.glow}`, transform: "translate(-50%,-50%)", opacity: 1 - (t - dur) / 0.24 }} />
      )}
    </div>
  );
};

// Kor/status yükü — hedef üstünde yörüngede biriken pipler.
const ChargeStack: React.FC<{ c: ChargeSpec; frame: number; fps: number }> = ({ c, frame, fps }) => {
  const t = frame / fps;
  const col = c.color ? { main: c.color, glow: c.color } : ELEMENT_COLORS[c.kind];
  const appearFrom = c.appearFrom ?? 0;
  const per = c.per ?? 0.35;
  let r = c.r ?? 120;
  if (c.shrinkFrom != null && t > c.shrinkFrom) r = r * Math.max(0.35, 1 - (t - c.shrinkFrom) * 0.7);
  const pips: React.ReactNode[] = [];
  for (let i = 0; i < c.count; i++) {
    const bornAt = appearFrom + i * per;
    let ap = smooth(clamp01((t - bornAt) / 0.28));
    if (ap <= 0) continue;
    let cx = c.cx, cy = c.cy, scale = 1, opacity = 1;
    // consume: merkeze süzül + yok ol
    if (c.consumeAt != null && t >= c.consumeAt) {
      const ck = smooth(clamp01((t - c.consumeAt - i * 0.05) / 0.3));
      cx = c.cx + (c.cx - cx) * 0; // merkeze
      scale = 1 - ck;
      opacity = 1 - ck;
    }
    const a = (i / Math.max(1, c.count)) * Math.PI * 2 + t * 1.4;
    const px = c.cx + Math.cos(a) * r * ap;
    const py = c.cy + Math.sin(a) * r * ap * 0.55;   // eliptik yörünge
    pips.push(
      <div key={i} style={{ position: "absolute", left: px, top: py, transform: `translate(-50%,-50%) scale(${scale})`, opacity, zIndex: 5 }}>
        <ElementGlyph kind={c.kind} size={22} color={col.main} glow={col.glow} />
      </div>
    );
  }
  return <>{pips}</>;
};

const RingBurst: React.FC<{ b: BurstSpec; frame: number; fps: number }> = ({ b, frame, fps }) => {
  const t = frame / fps - b.at;
  if (t < 0 || t > 0.7) return null;
  const c = b.color ? { main: b.color, glow: b.color } : ELEMENT_COLORS[b.kind ?? "fire"];
  const sc = b.scale ?? 1;
  const k = clamp01(t / 0.5);
  return (
    <div style={{ position: "absolute", left: b.x, top: b.y, zIndex: 8 }}>
      {b.sprite && (
        <SpriteAnim sheet="fireball_expl_6.png" frames={6} frameW={96} frame={Math.round(t * fps)} fps={fps} animFps={16} loop={false}
          x={-96 * 3 * sc / 2} y={-96 * 3 * sc / 2} scale={3 * sc} zIndex={7} filter={`brightness(1.2) drop-shadow(0 0 30px ${c.glow})`} />
      )}
      <div style={{ position: "absolute", left: -60 * sc, top: -60 * sc, width: 120 * sc, height: 120 * sc, borderRadius: "50%", border: `${(1 - k) * 22 * sc}px solid ${c.glow}`, transform: `scale(${0.3 + k * 4})`, opacity: 1 - k }} />
      <svg width={600 * sc} height={600 * sc} style={{ position: "absolute", left: -300 * sc, top: -300 * sc }}>
        {Array.from({ length: 12 }).map((_, i) => {
          const a = (i / 12) * Math.PI * 2;
          const rr = k * 220 * sc;
          return <circle key={i} cx={300 * sc + Math.cos(a) * rr} cy={300 * sc + Math.sin(a) * rr} r={9 * sc * (1 - k)} fill={i % 2 ? c.glow : c.main} opacity={1 - k} />;
        })}
      </svg>
    </div>
  );
};

export const ElementDemo: React.FC<ElementDemoParams> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const zoom = p.zoomTo ? interpolate(frame, [0, fps * 3], [1, p.zoomTo], { extrapolateRight: "clamp" }) : 1;
  let sx = 0, sy = 0;
  if (p.shake) {
    const from = p.shake.from ?? 0, until = p.shake.until ?? 9999;
    if (t >= from && t <= until) { sx = Math.sin(frame * 1.7) * p.shake.amp; sy = Math.cos(frame * 2.3) * p.shake.amp * 0.7; }
  }
  const flashT = p.flashAt != null && t >= p.flashAt ? Math.max(0, 1 - (t - p.flashAt) / 0.4) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom}) translate(${sx}px, ${sy}px)`, transformOrigin: "50% 55%" }}>
        <Background />
        <AbsoluteFill style={{ background: `rgba(8,6,16,${p.darken ?? 0.4})` }} />
        {/* zemin bandı */}
        <div style={{ position: "absolute", left: 0, top: 1560, width: 1080, height: 360, background: "linear-gradient(180deg, rgba(30,24,52,0.9), rgba(12,10,22,0.95))", borderTop: "6px solid rgba(140,120,200,0.35)" }} />

        {p.actors?.map((a) => {
          const enterAt = a.enterAt ?? 0;
          if (frame < enterAt * fps - 2) return null;
          const ap = smooth(clamp01((t - enterAt) / 0.33));
          const scale = a.scale ?? 5;
          const w = (a.frameW ?? 96) * scale;
          let x = a.x, y = a.y;
          if (a.enterFx === "left") x = a.x - (1 - ap) * 800;
          if (a.enterFx === "right") x = a.x + (1 - ap) * 800;
          if (a.moveTo && t > a.moveTo.at) {
            const k = smooth(clamp01((t - a.moveTo.at) / a.moveTo.dur));
            x = x + (a.moveTo.x - a.x) * k; y = y + (a.moveTo.y - a.y) * k;
          }
          const useSwitch = a.switchTo && t >= a.switchTo.at;
          const sheet = useSwitch ? a.switchTo! : a;
          return (
            <SpriteAnim key={a.id} sheet={sheet.sheet} frames={sheet.frames} frameW={sheet.frameW ?? a.frameW ?? 96} frameH={sheet.frameH ?? a.frameH}
              frame={useSwitch ? frame - a.switchTo!.at * fps : frame} fps={fps} animFps={a.animFps ?? 10}
              x={x} y={y} scale={scale} flip={a.flip} />
          );
        })}

        {p.charges?.map((c, i) => <ChargeStack key={i} c={c} frame={frame} fps={fps} />)}
        {p.bolts?.map((b, i) => <BoltFx key={i} b={b} frame={frame} fps={fps} />)}
        {p.bursts?.map((b, i) => <RingBurst key={i} b={b} frame={frame} fps={fps} />)}
      </div>

      {/* durum ikonları (kamera dışı) */}
      {p.chips?.map((ch, i) => {
        const ap = smooth(clamp01((t - (ch.at ?? 0.3)) / 0.3));
        if (ap <= 0) return null;
        return (
          <div key={i} style={{ position: "absolute", left: ch.x, top: ch.y, width: 120, height: 120, transform: `scale(${ap})`, opacity: ap, zIndex: 9, filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.5))" }}>
            <ChipIcon icon={ch.icon} />
          </div>
        );
      })}

      {/* element reaksiyon flaşı (tam ekran renk) */}
      {p.reactions?.map((r, i) => {
        const dur = r.dur ?? 0.5;
        const rt = t - r.at;
        if (rt < 0 || rt > dur) return null;
        const c = r.color ? { main: r.color } : ELEMENT_COLORS[r.kind];
        const op = Math.sin((rt / dur) * Math.PI) * 0.32;
        return <AbsoluteFill key={i} style={{ background: c.main, mixBlendMode: "screen", opacity: op, zIndex: 10 }} />;
      })}

      {flashT > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flashT * 0.8, zIndex: 12 }} />}
    </AbsoluteFill>
  );
};

// staticFile ikon (framed_400) — chip
const ChipIcon: React.FC<{ icon: string }> = ({ icon }) => (
  <div style={{ background: "rgba(14,12,28,0.85)", border: "5px solid #f2ede4", borderRadius: 20, padding: 10, width: "100%", height: "100%", boxSizing: "border-box" }}>
    <Img src={staticFile(icon)} style={{ width: "100%", height: "100%", imageRendering: "pixelated", objectFit: "contain" }} />
  </div>
);
