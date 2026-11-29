import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Background } from "../blocks";
import { snap, bouncy } from "./core";
import { SpriteAnim, SelectionRing, Cursor, SheetSpec } from "./sprites";
import { ElementGlyph, ELEMENT_COLORS, ElementKind } from "./element";

// ============================================================================
// ability.tsx — Layout: ability-stage. Unshaped "Yetenek Türleri" serisi
// (metinsiz + sessiz). Point-and-click / Focus / Totem / Duvar / Alan-zemin
// mekaniklerinin tamamı bu TEK layout'un layoutParams kombinasyonlarıyla kurulur.
// Zemine-yerleşen efekt sprite'ları (totem/duvar/yanan zemin/bataklık) baseline
// (y = alt kenar) ile hizalanır. battle-stage ile aynı sahne tabanı (ground band).
// ============================================================================

const smooth = (k: number) => k * k * (3 - 2 * k);

// Zemine oturan sprite-sheet efekti: y = ALT kenar (baseline), x = merkez.
export type PlacedSpec = SheetSpec & {
  id: string;
  x: number; y: number; scale?: number; animFps?: number; loop?: boolean; flip?: boolean;
  at?: number;                                    // saniye — belirme
  start?: SheetSpec & { animFps?: number };       // önce oynayan kurulma sheet'i (bir kez), sonra ana sheet loop
  startDur?: number;                              // kurulma süresi sn (default 0.6)
  endAt?: number;                                // saniye — küçülüp kaybolma
  glow?: string;                                 // drop-shadow rengi
  pushTo?: { x: number; at: number; dur: number }; // Kick: ileri kayma
};

// Focus — ayak altı sabitleyici halka + büyüyen nişan alanı + şarj.
export type FocusSpec = { x: number; y: number; at: number; dur: number; color?: string; reticleR?: number };

// Meteor tarzı düşüş: kaya yukarıdan groundY'ye iner → yer çarpması sheet'i (bir kez).
export type DropSpec = {
  x: number; groundY: number; at: number; fallDur?: number; scale?: number;
  rock: SheetSpec; impact: SheetSpec; color?: string;
};

// Taş Duvar: yükselen kolonlar (spawn sheet bir kez → statik kolon).
export type WallSpec = {
  x: number; y: number; cols?: number; gap?: number; at: number; scale?: number;
  spawn: SheetSpec & { animFps?: number }; staticSheet: string;
  pushTo?: { x: number; at: number; dur: number };
};

// Basit düşman/müttefik sprite (hareket + vuruş + blink).
export type ActorSpec2 = SheetSpec & {
  id: string; x: number; y: number; scale?: number; flip?: boolean; animFps?: number; at?: number;
  moveTo?: { x: number; y: number; at: number; dur: number };
  switchTo?: SheetSpec & { at: number; animFps?: number };
  blinkTo?: { x: number; y: number; at: number };  // izsiz ışınlanma
  ring?: { color?: string; rx?: number; at?: number; activeFrom?: number; activeTo?: number; flashAt?: number };
};

export type ZoneSpec = { x: number; y: number; rx: number; ry: number; at: number; color: string; ring?: boolean };

export type RingSpec = { x: number; y: number; rx?: number; color?: string; at: number; activeFrom?: number; activeTo?: number; flashAt?: number };

export type StrikeSpec = SheetSpec & { x: number; y: number; at: number; scale?: number; animFps?: number; every?: number; count?: number; glow?: string };

// ── Skill-slot HUD (12 yuva, 3 dörderli grup) ──────────────────────────────
// Kamera shake/zoom DIŞINDA sabit çizilir (HUD ekrana yapışık). İkonlar
// element glyph (asset yok → SVG). Metin YOK. Durum = ikon parlaklığı +
// cooldown dikey dolum + mana dim + aktif çerçeve flaşı.
export type SlotSpec = {
  kind?: ElementKind;                        // ikon glyph (empty ise yok)
  empty?: boolean;                           // boş/pasif yuva
  revealAt?: number;                         // yuva pop-in sn (yoksa HUD at)
  active?: number[];                         // cast anları — çerçeve flaşı
  cooldown?: { at: number; dur: number }[];  // dikey dolum sweep pencereleri
  dim?: { from: number; to: number }[];      // mana-düşük soluk pencereleri
};
export type SlotsSpec = {
  at?: number;                               // HUD çerçevesi belirme sn
  y?: number;                                // yuva satırı üst kenarı (default 1700)
  slots: SlotSpec[];                         // 12 yuva
  select?: { slot: number; at: number }[];   // aktif-yuva vurgusu (0-11) hangi anda hangi yuvaya atlar
};

const SLOT_S = 70, SLOT_GI = 12, SLOT_GG = 40;
const GROUP_W = 4 * SLOT_S + 3 * SLOT_GI;          // 316
const SLOTS_W = 3 * GROUP_W + 2 * SLOT_GG;         // 1028
const SLOTS_X0 = (1080 - SLOTS_W) / 2;             // 26
const slotCX = (i: number) => SLOTS_X0 + Math.floor(i / 4) * (GROUP_W + SLOT_GG) + (i % 4) * (SLOT_S + SLOT_GI);

const Slot: React.FC<{ s: SlotSpec; i: number; y: number; hudAt: number; frame: number; fps: number }> = ({ s, i, y, hudAt, frame, fps }) => {
  const t = frame / fps;
  const rAt = s.revealAt ?? hudAt;
  if (t < rAt - 0.05) return null;
  const pop = bouncy(frame, fps, rAt);
  const x = slotCX(i);
  const col = s.kind ? ELEMENT_COLORS[s.kind] : { main: "#8b7bc8", glow: "#b8a8e8" };

  const cd = s.cooldown?.find((c) => t >= c.at && t < c.at + c.dur);
  const cdProg = cd ? (t - cd.at) / cd.dur : 0;                         // 0→1 hazıra doğru
  const dim = !!s.dim?.some((d) => t >= d.from && t < d.to);
  const act = s.active?.find((a) => t >= a && t < a + 0.45);
  const actP = act != null ? 1 - (t - act) / 0.45 : 0;
  const ready = !s.empty && !cd && !dim;

  const baseOp = interpolate(pop, [0, 0.3], [0, 1], { extrapolateRight: "clamp" }) * (dim ? 0.4 : 1);
  const bump = 1 + 0.14 * actP;
  const pulse = ready ? 0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 5 + i)) : 0;
  const borderCol = s.empty ? "rgba(120,110,150,0.5)" : ready ? col.main : "rgba(120,110,150,0.55)";

  return (
    <div style={{
      position: "absolute", left: x, top: y, width: SLOT_S, height: SLOT_S,
      transform: `scale(${(0.6 + 0.4 * pop) * bump})`, transformOrigin: "50% 50%", opacity: baseOp,
      borderRadius: 14, overflow: "hidden",
      background: "linear-gradient(180deg, rgba(40,32,66,0.95), rgba(18,14,32,0.98))",
      border: `3px solid ${borderCol}`,
      boxShadow: ready ? `0 0 ${8 + pulse * 12}px ${col.glow}` : "none",
      filter: dim ? "grayscale(0.7) brightness(0.7)" : undefined,
    }}>
      {/* ikon */}
      {!s.empty && s.kind && (
        <div style={{ position: "absolute", left: "50%", top: "50%", transform: "translate(-50%,-50%)" }}>
          <ElementGlyph kind={s.kind} size={19} color={col.main} glow={col.glow} />
        </div>
      )}
      {s.empty && <div style={{ position: "absolute", left: "50%", top: "50%", width: 12, height: 12, borderRadius: "50%", background: "rgba(150,140,180,0.4)", transform: "translate(-50%,-50%)" }} />}
      {/* cooldown dikey dolum — üstten karanlık örtü hazıra doğru geri çekilir */}
      {cd && (
        <>
          <div style={{ position: "absolute", left: 0, top: 0, width: SLOT_S, height: SLOT_S * (1 - cdProg), background: "rgba(6,6,16,0.8)" }} />
          <div style={{ position: "absolute", left: 0, top: SLOT_S * (1 - cdProg) - 2, width: SLOT_S, height: 3, background: col.glow, boxShadow: `0 0 8px ${col.glow}`, opacity: 0.9 }} />
        </>
      )}
      {/* aktif çerçeve flaşı */}
      {actP > 0 && <div style={{ position: "absolute", inset: 0, borderRadius: 12, border: `4px solid #fff`, boxShadow: `0 0 22px ${col.glow}, inset 0 0 16px ${col.glow}`, opacity: actP }} />}
    </div>
  );
};

const SkillSlots: React.FC<{ s: SlotsSpec; frame: number; fps: number }> = ({ s, frame, fps }) => {
  const t = frame / fps;
  const hudAt = s.at ?? 0;
  const y = s.y ?? 1700;
  const ap = snap(frame, fps, hudAt, 26);
  if (ap <= 0.001) return null;
  const panelY = y - 26 + (1 - ap) * 70;                 // yukarı oturma

  let sel = -1, selT = 0;
  if (s.select) for (const sc of s.select) if (t >= sc.at) { sel = sc.slot; selT = t - sc.at; }
  const selPop = sel >= 0 ? Math.min(1, selT / 0.18) : 0;

  return (
    <div style={{ position: "absolute", inset: 0, zIndex: 20 }}>
      {/* UI çerçeve paneli */}
      <div style={{
        position: "absolute", left: SLOTS_X0 - 22, top: panelY, width: SLOTS_W + 44, height: SLOT_S + 52,
        borderRadius: 24, opacity: ap,
        background: "linear-gradient(180deg, rgba(30,24,54,0.92), rgba(14,11,26,0.96))",
        border: "4px solid rgba(150,130,210,0.5)", boxShadow: "0 0 34px rgba(90,70,160,0.45)",
      }} />
      {/* grup ayraçları — 3 dörderli grup arası ince çizgi (sayımı kolaylaştırır) */}
      {[0, 1].map((g) => (
        <div key={g} style={{ position: "absolute", left: SLOTS_X0 + (g + 1) * GROUP_W + g * SLOT_GG + SLOT_GG / 2 - 1, top: panelY + 18, width: 2, height: SLOT_S + 16, background: "rgba(150,130,210,0.35)", opacity: ap }} />
      ))}
      {s.slots.slice(0, 12).map((slot, i) => <Slot key={i} s={slot} i={i} y={y} hudAt={hudAt} frame={frame} fps={fps} />)}
      {/* aktif-yuva vurgusu (dolaşan seçim çerçevesi) */}
      {sel >= 0 && (
        <div style={{
          position: "absolute", left: slotCX(sel) - 7, top: y - 7, width: SLOT_S + 14, height: SLOT_S + 14,
          borderRadius: 18, border: "4px solid #ffd66b", boxShadow: "0 0 20px #ffd66b, inset 0 0 10px rgba(255,214,107,0.5)",
          opacity: ap * selPop, transform: `scale(${0.9 + 0.1 * selPop})`, transformOrigin: "50% 50%",
        }} />
      )}
    </div>
  );
};

export type AbilityParams = {
  hero?: ActorSpec2;
  actors?: ActorSpec2[];
  enemies?: ActorSpec2[];
  placed?: PlacedSpec[];
  walls?: WallSpec[];
  focus?: FocusSpec;
  drop?: DropSpec;
  zones?: ZoneSpec[];
  rings?: RingSpec[];
  strikes?: StrikeSpec[];          // totem periyodik saldırı (bolt/spike)
  cursor?: { x: number; y: number; at: number }[];
  targetLines?: { x1: number; y1: number; x2: number; y2: number; at: number }[];
  shake?: { amp: number; from?: number; until?: number };
  zoomTo?: number;
  flashAt?: number;
  darken?: number;
  slots?: SlotsSpec;               // 12-yuva skill HUD (kamera-sabit)
};

// Sprite-sheet'i baseline'a oturt (y = alt kenar, x = merkez).
const Grounded: React.FC<SheetSpec & {
  x: number; y: number; scale: number; frame: number; fps: number;
  flip?: boolean; animFps?: number; loop?: boolean; opacity?: number; filter?: string; zIndex?: number;
}> = (s) => {
  const fw = s.frameW ?? 96, fh = s.frameH ?? fw;
  const w = fw * s.scale, h = fh * s.scale;
  return <SpriteAnim {...s} x={s.x - w / 2} y={s.y - h} />;
};

const Actor: React.FC<{ a: ActorSpec2; frame: number; fps: number }> = ({ a, frame, fps }) => {
  const t = frame / fps;
  const at = a.at ?? 0;
  if (frame < at * fps - 2) return null;
  const ap = snap(frame, fps, at, 20);
  const scale = a.scale ?? 5;
  const fw = a.frameW ?? 96, fh = a.frameH ?? fw;
  const w = fw * scale, h = fh * scale;
  let x = a.x, y = a.y;
  if (a.moveTo && t > a.moveTo.at) {
    const k = smooth(Math.min(1, (t - a.moveTo.at) / a.moveTo.dur));
    x = a.x + (a.moveTo.x - a.x) * k; y = a.y + (a.moveTo.y - a.y) * k;
  }
  let blinkOp = 1;
  if (a.blinkTo && t > a.blinkTo.at - 0.18) {
    const bt = t - a.blinkTo.at;
    if (bt < 0) blinkOp = Math.max(0, 1 + bt / 0.18);          // kaybol
    else { x = a.blinkTo.x; y = a.blinkTo.y; blinkOp = Math.min(1, bt / 0.18); } // ışınlan
  }
  const useSwitch = a.switchTo && t >= a.switchTo.at;
  const sh = useSwitch ? a.switchTo! : a;
  const r = a.ring;
  const ringAppear = r ? snap(frame, fps, r.at ?? at, 18) : 0;
  const ringActive = r?.activeFrom != null && t >= r.activeFrom && t <= (r.activeTo ?? 9999);
  const ringFlash = r?.flashAt != null && t >= r.flashAt ? Math.max(0, 1 - (t - r.flashAt) / 0.6) : 0;
  return (
    <div style={{ opacity: blinkOp * interpolate(ap, [0, 0.3], [0, 1], { extrapolateRight: "clamp" }) }}>
      {r && <SelectionRing frame={frame} fps={fps} cx={x + w / 2} cy={y + h * 0.9} rx={r.rx ?? w * 0.32} color={r.color} appear={ringAppear} active={!!ringActive} flashT={ringFlash} />}
      <SpriteAnim sheet={sh.sheet} frames={sh.frames} frameW={sh.frameW ?? fw} frameH={sh.frameH ?? fh}
        frame={useSwitch ? frame - a.switchTo!.at * fps : frame} fps={fps} animFps={(useSwitch ? a.switchTo!.animFps : a.animFps) ?? 10}
        x={x} y={y} scale={scale} flip={a.flip} />
    </div>
  );
};

const Placed: React.FC<{ p: PlacedSpec; frame: number; fps: number }> = ({ p, frame, fps }) => {
  const t = frame / fps;
  const at = p.at ?? 0;
  if (frame < at * fps - 2) return null;
  const scale = p.scale ?? 5;
  const pop = bouncy(frame, fps, at);
  const exit = p.endAt != null ? snap(frame, fps, p.endAt, 18) : 0;
  const startDur = p.startDur ?? 0.6;
  const inStart = p.start && t < at + startDur;
  const sheet = inStart ? p.start! : p;
  let x = p.x;
  if (p.pushTo && t > p.pushTo.at) x = p.x + (p.pushTo.x - p.x) * smooth(Math.min(1, (t - p.pushTo.at) / p.pushTo.dur));
  const fw = sheet.frameW ?? 96, fh = sheet.frameH ?? fw;
  const h = fh * scale;
  const op = interpolate(pop, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }) * (1 - exit);
  return (
    <div style={{ transform: `scale(${(0.7 + 0.3 * pop) * (1 - 0.4 * exit)})`, transformOrigin: `${x}px ${p.y}px`, opacity: op }}>
      <Grounded sheet={sheet.sheet} frames={sheet.frames} frameW={fw} frameH={fh}
        frame={inStart ? frame - at * fps : frame} fps={fps} animFps={sheet.animFps ?? p.animFps ?? 10}
        loop={inStart ? false : (p.loop ?? true)} x={x} y={p.y} scale={scale} flip={p.flip}
        filter={p.glow ? `drop-shadow(0 0 20px ${p.glow})` : undefined} zIndex={3} />
    </div>
  );
};

const Wall: React.FC<{ w: WallSpec; frame: number; fps: number }> = ({ w, frame, fps }) => {
  const t = frame / fps;
  if (frame < w.at * fps - 2) return null;
  const scale = w.scale ?? 5;
  const cols = w.cols ?? 3;
  const gap = w.gap ?? (w.spawn.frameW ?? 32) * scale;
  let push = 0;
  if (w.pushTo && t > w.pushTo.at) push = (w.pushTo.x - w.x) * smooth(Math.min(1, (t - w.pushTo.at) / w.pushTo.dur));
  const startX = w.x - ((cols - 1) * gap) / 2;
  const spawnDur = 0.45;
  return (
    <>
      {Array.from({ length: cols }).map((_, i) => {
        const cAt = w.at + i * 0.12;
        if (t < cAt) return null;
        const rising = t < cAt + spawnDur;
        const cx = startX + i * gap + push;
        const fw = w.spawn.frameW ?? 32, fh = w.spawn.frameH ?? fw;
        const rise = rising ? interpolate(t - cAt, [0, spawnDur], [40, 0], { extrapolateRight: "clamp" }) : 0;
        return rising ? (
          <Grounded key={i} sheet={w.spawn.sheet} frames={w.spawn.frames} frameW={fw} frameH={fh}
            frame={frame - cAt * fps} fps={fps} animFps={w.spawn.animFps ?? 12} loop={false}
            x={cx} y={w.y + rise} scale={scale} zIndex={3} />
        ) : (
          <SpriteAnim key={i} sheet={w.staticSheet} frames={1} frameW={fw} frameH={fh}
            frame={0} fps={fps} loop={false} x={cx - (fw * scale) / 2} y={w.y - fh * scale} scale={scale} zIndex={3} />
        );
      })}
    </>
  );
};

const Focus: React.FC<{ f: FocusSpec; frame: number; fps: number }> = ({ f, frame, fps }) => {
  const t = frame / fps - f.at;
  if (t < 0) return null;
  const col = f.color ?? "#ffb64a";
  const prog = Math.min(1, t / f.dur);
  const done = t >= f.dur;
  const burst = done ? Math.min(1, (t - f.dur) / 0.4) : 0;
  const R = f.reticleR ?? 150;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 4 }}>
      {/* ayak altı sabitleyici halka */}
      <ellipse cx={f.x} cy={f.y} rx={R * 1.1} ry={R * 0.42} fill="none" stroke={col} strokeWidth={7} opacity={0.9} style={{ filter: `drop-shadow(0 0 12px ${col})` }} />
      {/* katman katman büyüyen enerji halkaları */}
      {[0, 1, 2].map((k) => {
        const rp = ((prog * 1.6 + k * 0.33) % 1);
        return <circle key={k} cx={f.x} cy={f.y - R * 0.9} r={30 + rp * R} fill="none" stroke={col} strokeWidth={5} opacity={(1 - rp) * 0.8} />;
      })}
      {/* hedef nişan alanı (büyüyen) */}
      <circle cx={f.x} cy={f.y - R * 0.9} r={R * (0.4 + 0.6 * prog)} fill={`${col}22`} stroke={col} strokeWidth={4} strokeDasharray="18 12" opacity={0.85} />
      <line x1={f.x - R} y1={f.y - R * 0.9} x2={f.x + R} y2={f.y - R * 0.9} stroke={col} strokeWidth={3} opacity={0.6} />
      <line x1={f.x} y1={f.y - R * 1.9} x2={f.x} y2={f.y + R * 0.1} stroke={col} strokeWidth={3} opacity={0.6} />
      {burst > 0 && <circle cx={f.x} cy={f.y - R * 0.9} r={R * (0.5 + burst * 2.5)} fill="none" stroke="#fff" strokeWidth={14 * (1 - burst)} opacity={1 - burst} />}
    </svg>
  );
};

const Drop: React.FC<{ d: DropSpec; frame: number; fps: number }> = ({ d, frame, fps }) => {
  const t = frame / fps - d.at;
  if (t < 0) return null;
  const fall = d.fallDur ?? 0.7;
  const scale = d.scale ?? 5;
  const falling = t < fall;
  if (falling) {
    const k = smooth(Math.min(1, t / fall));
    const y = -200 + (d.groundY - (-200)) * k;
    const fw = d.rock.frameW ?? 64, fh = d.rock.frameH ?? fw;
    return (
      <>
        <div style={{ position: "absolute", left: d.x - 6, top: -200, width: 12, height: y + 200, background: `linear-gradient(${d.color ?? "#ff7a3a"}00, ${d.color ?? "#ff7a3a"}cc)`, filter: "blur(2px)", zIndex: 3, opacity: 0.7 }} />
        <SpriteAnim sheet={d.rock.sheet} frames={d.rock.frames} frameW={fw} frameH={fh} frame={frame} fps={fps} animFps={12}
          x={d.x - (fw * scale) / 2} y={y - fh * scale} scale={scale} zIndex={4} filter={`drop-shadow(0 0 20px ${d.color ?? "#ff7a3a"})`} />
      </>
    );
  }
  const fw = d.impact.frameW ?? 128, fh = d.impact.frameH ?? fw;
  return (
    <SpriteAnim sheet={d.impact.sheet} frames={d.impact.frames} frameW={fw} frameH={fh}
      frame={frame - (d.at + fall) * fps} fps={fps} animFps={16} loop={false}
      x={d.x - (fw * scale) / 2} y={d.groundY - fh * scale} scale={scale} zIndex={5}
      filter={`drop-shadow(0 0 26px ${d.color ?? "#ff7a3a"})`} />
  );
};

const Zone: React.FC<{ z: ZoneSpec; frame: number; fps: number }> = ({ z, frame, fps }) => {
  const ap = snap(frame, fps, z.at, 20);
  if (ap <= 0.01) return null;
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 2 }}>
      <ellipse cx={z.x} cy={z.y} rx={z.rx * ap} ry={z.ry * ap} fill={`${z.color}44`} stroke={z.color} strokeWidth={z.ring ? 6 : 0} opacity={0.85} style={{ filter: `drop-shadow(0 0 16px ${z.color})` }} />
    </svg>
  );
};

export const AbilityStage: React.FC<AbilityParams> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const zoom = p.zoomTo ? interpolate(snap(frame, fps, 0.2, 40), [0, 1], [1, p.zoomTo]) : 1;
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
        <AbsoluteFill style={{ background: `rgba(8,6,16,${p.darken ?? 0.35})` }} />
        <div style={{ position: "absolute", left: 0, top: 1560, width: 1080, height: 360, background: "linear-gradient(180deg, rgba(30,24,52,0.9), rgba(12,10,22,0.95))", borderTop: "6px solid rgba(140,120,200,0.35)" }} />

        {p.zones?.map((z, i) => <Zone key={i} z={z} frame={frame} fps={fps} />)}
        {p.walls?.map((w, i) => <Wall key={i} w={w} frame={frame} fps={fps} />)}
        {p.placed?.map((pl) => <Placed key={pl.id} p={pl} frame={frame} fps={fps} />)}

        {p.enemies?.map((a) => <Actor key={a.id} a={a} frame={frame} fps={fps} />)}
        {p.actors?.map((a) => <Actor key={a.id} a={a} frame={frame} fps={fps} />)}
        {p.hero && <Actor a={p.hero} frame={frame} fps={fps} />}

        {p.strikes?.map((s, i) => {
          const every = s.every ?? 0.8; const count = s.count ?? 3; const els = [];
          for (let k = 0; k < count; k++) {
            const at = s.at + k * every;
            if (t < at || t > at + 0.5) continue;
            const fw = s.frameW ?? 64, fh = s.frameH ?? fw;
            els.push(<SpriteAnim key={`${i}-${k}`} sheet={s.sheet} frames={s.frames} frameW={fw} frameH={fh}
              frame={frame - at * fps} fps={fps} animFps={s.animFps ?? 16} loop={false}
              x={s.x - (fw * (s.scale ?? 5)) / 2} y={s.y - fh * (s.scale ?? 5)} scale={s.scale ?? 5} zIndex={4}
              filter={s.glow ? `drop-shadow(0 0 18px ${s.glow})` : undefined} />);
          }
          return <>{els}</>;
        })}

        {p.drop && <Drop d={p.drop} frame={frame} fps={fps} />}
        {p.focus && <Focus f={p.focus} frame={frame} fps={fps} />}

        {p.rings?.map((r, i) => {
          const appear = snap(frame, fps, r.at, 18);
          const active = r.activeFrom != null && t >= r.activeFrom && t <= (r.activeTo ?? 9999);
          const flash = r.flashAt != null && t >= r.flashAt ? Math.max(0, 1 - (t - r.flashAt) / 0.6) : 0;
          return <SelectionRing key={i} frame={frame} fps={fps} cx={r.x} cy={r.y} rx={r.rx ?? 130} color={r.color} appear={appear} active={active} flashT={flash} />;
        })}

        {p.targetLines && (
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 6 }}>
            {p.targetLines.map((l, i) => {
              const g = snap(frame, fps, l.at, 24); if (g <= 0.01) return null;
              return <line key={i} x1={l.x1} y1={l.y1} x2={l.x1 + (l.x2 - l.x1) * g} y2={l.y1 + (l.y2 - l.y1) * g} stroke="#9fd4ff" strokeWidth={8} strokeDasharray="26 18" strokeLinecap="round" style={{ filter: "drop-shadow(0 0 8px #4aa3ff)", opacity: 0.9 }} />;
            })}
          </svg>
        )}
      </div>

      {p.cursor && <Cursor frame={frame} fps={fps} points={p.cursor} />}
      {p.slots && <SkillSlots s={p.slots} frame={frame} fps={fps} />}
      {flashT > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flashT * 0.85, zIndex: 9 }} />}
    </AbsoluteFill>
  );
};
