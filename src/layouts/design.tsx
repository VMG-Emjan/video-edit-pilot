import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Background } from "../blocks";
import { snap, bouncy, BottomBar, BottomSprite, ContentGate } from "./core";
import { SpriteAnim, SheetSpec } from "./sprites";
import { ORDER, StatRow, GuvenBar } from "./stats";

// ============================================================================
// design.tsx — Layout: char-design (karakter tasarlama ekranı) ve
// build-showcase (iki build'in vitrin karşılaştırması). Metin YOK — anlam
// ikon + bar + animasyonla kurulur (global kural 3).
// ============================================================================

type SlotSpec = {
  sheet: string; frames: number; frameW?: number;
  accent: string;                 // slot vurgu rengi (tank kırmızı / büyü mavi)
  statFills: number[];            // 3-4 mini bar dolumu 0..1
  skillIcons: string[];           // slota takılan ikonlar
};

export type CharDesignParams = {
  slots: SlotSpec[]; elementIcons?: string[];
  top?: number;                                     // panel üst konumu (default 300)
  scale?: number;                                   // slot grubunu top hizasında ölçekle (köşe logosuna yer aç, 1=değişmez)
  guven?: { src?: string; at?: number; align?: "center" | "left"; w?: number };
  bar?: { at?: number; top?: number };
};

// --- Layout: char-design ---
// İki slot yan yana; stat puanları barlara dağılır, skill ikonları slota uçar,
// element ikonları slot çevresinde kısa süre döner.
export const CharDesign: React.FC<CharDesignParams> = ({ slots, elementIcons, top = 300, scale = 1, guven, bar }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const panelIn = snap(frame, fps, 0.15, 20);
  const SLOT_W = 470, GAP = 60;
  const left0 = (1080 - SLOT_W * 2 - GAP) / 2;
  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <AbsoluteFill style={{ background: "rgba(8,6,16,0.55)" }} />
      {/* kart geçişi hissi: panel aşağıdan kayar */}
      <div style={{ position: "absolute", inset: 0, transform: `translateY(${(1 - panelIn) * 240}px) scale(${scale})`, transformOrigin: `540px ${top}px`, opacity: panelIn }}>
        {slots.map((s, i) => {
          const sx = left0 + i * (SLOT_W + GAP);
          const at = 0.4 + i * 0.35;
          const ap = snap(frame, fps, at, 20);
          return (
            <div key={i} style={{ position: "absolute", left: sx, top, width: SLOT_W, transform: `scale(${0.9 + 0.1 * ap})`, transformOrigin: "50% 0%", opacity: ap }}>
              {/* karakter slotu */}
              <div style={{ height: 560, borderRadius: 26, border: `7px solid ${s.accent}`, background: "rgba(14,12,28,0.88)", boxShadow: `0 0 30px ${s.accent}55`, position: "relative", overflow: "visible" }}>
                <SpriteAnim sheet={s.sheet} frames={s.frames} frameW={s.frameW ?? 96}
                  frame={frame} fps={fps} animFps={8}
                  x={(SLOT_W - 96 * 4.6) / 2} y={80} scale={4.6} zIndex={2} />
                {/* element ikonları slot çevresinde döner (2.2s–5s arası) */}
                {elementIcons?.slice(i * 2, i * 2 + 2).map((ic, j) => {
                  const orbT = t - 2.2;
                  if (orbT < 0) return null;
                  const fade = interpolate(orbT, [0, 0.4, 2.4, 3.0], [0, 1, 1, 0], { extrapolateRight: "clamp" });
                  const a = orbT * 2.2 + j * Math.PI;
                  return (
                    <div key={ic} style={{ position: "absolute", left: SLOT_W / 2 + Math.cos(a) * 250 - 55, top: 280 + Math.sin(a) * 140 - 55, width: 110, height: 110, opacity: fade, zIndex: 3 }}>
                      <Img src={staticFile(ic)} style={{ width: "100%", imageRendering: "pixelated", filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.5))" }} />
                    </div>
                  );
                })}
              </div>
              {/* stat mini barları — ikon + rgba dolum şeridi (Stats_Icons kütüphanesi); satır boyu 4 statta da bar panelin üstünde kalsın diye küçük tutulur */}
              <div style={{ marginTop: 18, position: "relative", height: s.statFills.length * 46 }}>
                {s.statFills.map((f, j) => {
                  const grow = snap(frame, fps, 1.2 + i * 0.35 + j * 0.3, 26);
                  return (
                    <StatRow key={j} stat={ORDER[j % ORDER.length]} x={0} y={j * 46} w={SLOT_W}
                      iconSize={42} fill={f * grow} appear={1} />
                  );
                })}
              </div>
              {/* skill ikonları slota takılır */}
              <div style={{ marginTop: 16, display: "flex", gap: 18, justifyContent: "center" }}>
                {s.skillIcons.map((ic, j) => {
                  const pop = bouncy(frame, fps, 2.6 + i * 0.3 + j * 0.35);
                  return (
                    <div key={ic} style={{ width: 118, height: 118, transform: `scale(${pop})`, borderRadius: 20, border: `5px solid ${s.accent}`, background: "rgba(14,12,28,0.9)", boxShadow: `0 0 16px ${s.accent}66`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                      <Img src={staticFile(ic)} style={{ width: 92, height: 92, imageRendering: "pixelated" }} />
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
      {guven && <BottomSprite src={guven.src ?? "guven_neutral.png"} at={guven.at ?? 0.5} align={guven.align ?? "center"} w={guven.w ?? 620} />}
      {bar && <BottomBar at={bar.at ?? 0.4} top={bar.top ?? 180} />}
    </AbsoluteFill>
  );
};

export type ShowcaseParams = {
  chars: (SheetSpec & { accent: string; aura: "shield" | "magic" })[];
  fadeIcons?: string[];
  guven?: { src?: string; at?: number; align?: "center" | "left"; w?: number; x?: number };
  bar?: { at?: number; top?: number };
};

// --- Layout: build-showcase ---
// İki karakter tam kadraj yan yana; birinde kalkan/fizik aurası, diğerinde
// büyü aurası; arka planda ikonlar parlayıp söner; efektler merkezde birleşir.
export const BuildShowcase: React.FC<ShowcaseParams> = ({ chars, fadeIcons, guven, bar }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const SC = 5;
  const merge = snap(frame, fps, 3.2, 40);
  return (
    <AbsoluteFill>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.5)" }} />
      {/* arka plan ikonları parlar-söner */}
      {fadeIcons?.map((ic, i) => {
        const at = 0.5 + i * 0.35;
        const op = interpolate(t, [at, at + 0.5, at + 1.6, at + 2.2], [0, 0.85, 0.85, 0], { extrapolateRight: "clamp" });
        const xs = [120, 800, 180, 760, 460][i % 5];
        const ys = [240, 360, 220, 340, 160][i % 5];
        return (
          <div key={ic} style={{ position: "absolute", left: xs, top: ys, width: 130, height: 130, opacity: op }}>
            <Img src={staticFile(ic)} style={{ width: "100%", imageRendering: "pixelated" }} />
          </div>
        );
      })}
      {chars.map((c, i) => {
        const x = i === 0 ? 80 : 1080 - 80 - 96 * SC;
        const y = 430;
        const ap = bouncy(frame, fps, 0.3 + i * 0.4);
        const auraR = 260 + 14 * Math.sin(t * Math.PI * 2 + i);
        const cx = x + (96 * SC) / 2, cy = y + 96 * SC * 0.55;
        // birleşme: auralar merkeze süzülür
        const ax = cx + (540 - cx) * merge, ay = cy + (760 - cy) * merge;
        return (
          <div key={i} style={{ opacity: ap }}>
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
              {c.aura === "shield" ? (
                <g style={{ filter: `drop-shadow(0 0 26px ${c.accent})` }} opacity={0.8}>
                  <circle cx={ax} cy={ay} r={auraR * (1 - merge * 0.55)} fill="none" stroke={c.accent} strokeWidth={14} />
                  <circle cx={ax} cy={ay} r={auraR * 0.8 * (1 - merge * 0.55)} fill="none" stroke={c.accent} strokeWidth={6} strokeDasharray="30 22" transform={`rotate(${t * 30} ${ax} ${ay})`} />
                </g>
              ) : (
                <g style={{ filter: `drop-shadow(0 0 26px ${c.accent})` }} opacity={0.8}>
                  {[0, 1, 2].map((k) => {
                    const a = t * 1.8 + (k * Math.PI * 2) / 3;
                    return <circle key={k} cx={ax + Math.cos(a) * auraR * 0.7 * (1 - merge * 0.6)} cy={ay + Math.sin(a) * auraR * 0.4 * (1 - merge * 0.6)} r={26} fill={c.accent} />;
                  })}
                  <ellipse cx={ax} cy={ay} rx={auraR * (1 - merge * 0.55)} ry={auraR * 0.55 * (1 - merge * 0.55)} fill="none" stroke={c.accent} strokeWidth={10} strokeDasharray="14 20" transform={`rotate(${-t * 40} ${ax} ${ay})`} />
                </g>
              )}
            </svg>
            <SpriteAnim sheet={c.sheet} frames={c.frames} frameW={c.frameW ?? 96}
              frame={frame} fps={fps} animFps={8} x={x} y={y} scale={SC} flip={i === 1} zIndex={2} />
          </div>
        );
      })}
      {/* merkez enerji topu — birleşme */}
      {merge > 0.05 && (
        <div style={{ position: "absolute", left: 540 - 90, top: 760 - 90, width: 180, height: 180, borderRadius: "50%", background: "radial-gradient(circle, #fff6d8, #ffd66b 45%, rgba(255,214,107,0) 75%)", transform: `scale(${merge * (1 + 0.12 * Math.sin(t * 12))})`, opacity: merge, zIndex: 3, filter: "drop-shadow(0 0 40px #ffd66b)" }} />
      )}
      </ContentGate>
      {guven && <BottomSprite src={guven.src ?? "guven_neutral.png"} at={guven.at ?? 0.5} align={guven.align ?? "center"} w={guven.w ?? 440} x={guven.x} />}
      {bar && <BottomBar at={bar.at ?? 0.4} top={bar.top ?? 1010} width={980} />}
    </AbsoluteFill>
  );
};

// ============================================================================
// Layout: class-reveal — sınıf tanıtımı. Sol kolonda 2 sınıf ikonu (aktif olan
// parlar), sağda karakter paneli. 1. karakter (warrior) sahnede + ikonu parlar,
// swapAt'te 2. ikonu (mage) parlar → 2. karakter panele girer. Ortada değişken
// statlar (aktif karaktere göre dolum). Metin YOK; güven + boş bar altta.
// Sağ üst kristal (meta.cornerLogo, y<290) içeriğin (y≥300) dışında — çakışmaz.
// ============================================================================
export type ClassRevealParams = {
  chars: { icon: string; sheet: string; frames?: number; frameW?: number; accent: string; fills: number[]; flip?: boolean }[];
  swapAt?: number;                 // faz sınırı (s) — default süre/2
} & GuvenBar;

export const ClassReveal: React.FC<ClassRevealParams> = ({ chars, swapAt, guven, bar }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const swap = swapAt ?? durationInFrames / fps / 2;   // faz sınırı
  const activeIdx = t < swap ? 0 : 1;
  const active = chars[activeIdx];

  // sol sınıf ikon kutuları (parlar → aktif)
  const ICON = 190, ICON_X = 90;
  const iconTops = [310, 540];
  // karakter paneli (sağ)
  const PANEL = { left: 560, top: 300, w: 460, h: 470 };
  const SC = 1.1, FW = active.frameW ?? 384;
  const sprW = FW * SC;

  // aktif karakter giriş progress'i (faz başından)
  const phaseStart = activeIdx === 0 ? 0.2 : swap;
  const enter = bouncy(frame, fps, phaseStart);
  // stat dolum grow (faz başı + gecikme)
  const statGrow = snap(frame, fps, phaseStart + 0.5, 26);

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.55)" }} />

        {/* sol: 2 sınıf ikonu — aktif olan parlar (ikinci ~swap-0.3'te uyanır) */}
        {chars.map((c, i) => {
          const wakeAt = i === 0 ? 0.2 : swap - 0.3;      // mage ikonu char'dan önce parlar
          const on = snap(frame, fps, wakeAt, 20);
          const isActive = i === activeIdx || (i === 1 && t >= swap - 0.3);
          const pulse = isActive ? 0.6 + 0.4 * Math.abs(Math.sin(t * Math.PI * 2.2)) : 0.15;
          return (
            <div key={i} style={{
              position: "absolute", left: ICON_X, top: iconTops[i], width: ICON, height: ICON,
              borderRadius: 24, border: `6px solid ${c.accent}`, background: "rgba(14,12,28,0.9)",
              opacity: 0.35 + 0.65 * on,
              boxShadow: `0 0 ${8 + pulse * 34}px ${c.accent}`, transform: `scale(${0.9 + 0.1 * on})`,
              display: "flex", alignItems: "center", justifyContent: "center", zIndex: 3,
            }}>
              <Img src={staticFile(c.icon)} style={{ width: ICON - 44, height: ICON - 44, imageRendering: "pixelated", filter: `brightness(${0.6 + pulse * 0.6}) drop-shadow(0 0 ${pulse * 12}px ${c.accent})` }} />
            </div>
          );
        })}

        {/* sağ: karakter paneli + sprite (aktif karakter, faz başında girer) */}
        <div style={{
          position: "absolute", left: PANEL.left, top: PANEL.top, width: PANEL.w, height: PANEL.h,
          borderRadius: 28, border: `7px solid ${active.accent}`, background: "rgba(14,12,28,0.85)",
          boxShadow: `0 0 34px ${active.accent}55`, opacity: enter, zIndex: 2, overflow: "hidden",
          transform: `scale(${0.92 + 0.08 * enter}) translateX(${(1 - enter) * 70}px)`, transformOrigin: "50% 50%",
        }}>
          <SpriteAnim sheet={active.sheet} frames={active.frames ?? 6} frameW={FW}
            frame={frame} fps={fps} animFps={8}
            x={(PANEL.w - sprW) / 2} y={(PANEL.h - FW * SC) / 2} scale={SC} flip={active.flip} zIndex={2} />
        </div>

        {/* orta: aktif karakterin değişken statları (faz başında dolar) */}
        <div style={{ position: "absolute", left: 200, top: 800, width: 680, zIndex: 2 }}>
          {ORDER.map((k, j) => (
            <StatRow key={`${activeIdx}-${k}`} stat={k} x={0} y={j * 45} w={680}
              iconSize={40} fill={active.fills[j] * statGrow} appear={snap(frame, fps, phaseStart + 0.3 + j * 0.12, 20)} />
          ))}
        </div>
      </ContentGate>

      {bar && <BottomBar at={bar.at ?? 0.4} top={bar.top ?? 1010} width={980} />}
      <BottomSprite src={guven?.src ?? "guven_neutral.png"} at={guven?.at ?? 0.5}
        align={guven?.align ?? "center"} w={guven?.w ?? 440} x={guven?.x} />
    </AbsoluteFill>
  );
};
