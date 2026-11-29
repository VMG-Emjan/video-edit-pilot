import { AbsoluteFill, Img, OffthreadVideo, interpolate, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Star } from "@remotion/shapes";
import { Background, RandomBg } from "../blocks";
import { snap, bouncy, BottomBar, BottomSprite, ContentGate } from "./core";
import { SpriteAnim } from "./sprites";

// ============================================================================
// stats.tsx — Senaryo 3 (stat sistemi) ile eklenen bloklar.
// stat-build-screen : boş build ekranı — karakter ortada, 4 stat satırı pasif
// stat-ramp         : yükselen ivme — puanlar bara akar, dolum ivmelenir
// stat-showcase     : 4 statin ardışık vitrini (ikon + karaktere özel mikro anim)
// stat-final        : ikonlar karakter etrafında döner → merkeze → güç patlaması
// Metin YOK (global kural 3); anlam ikon + bar + animasyonla kurulur.
// ============================================================================

type StatKey = "physics" | "magic" | "endurance" | "dexterity";

export const STAT_DEFS: Record<StatKey, { icon: string; strip: string; accent: string }> = {
  physics: { icon: "stat_icon_physic.png", strip: "stat_bar_physic_rgba.png", accent: "#ff5a5a" },
  magic: { icon: "stat_icon_magic.png", strip: "stat_bar_magic_rgba.png", accent: "#54c8ff" },
  endurance: { icon: "stat_icon_endurance.png", strip: "stat_bar_endurance_rgba.png", accent: "#5a78d8" },
  dexterity: { icon: "stat_icon_dexterity.png", strip: "stat_bar_dexterity_rgba.png", accent: "#4bd66b" },
};

export const ORDER: StatKey[] = ["physics", "magic", "endurance", "dexterity"];

// Her sahnede güven + yazı barı olur (insan revizesi 2026-07-09). İçerik üst
// bölgede (≤980) kalır; bar top=1010 W=980 (h≈403 → alt 1413); güven w=440
// büst kafası ~1540 (bar altında ~127px boşluk) — hiçbir şey iç içe değil.
// CONTENT_MAX = içerik alt sınırı; layout'lar bunu tavan alır.
export const CONTENT_MAX = 980;
export const BAR_TOP_S = 1010;

export type GuvenBar = {
  guven?: { src?: string; at?: number; align?: "center" | "left"; w?: number; x?: number };
  // bar: false => yazı barı çizilmez (insan isteğiyle kaldırıldığı sahneler için)
  bar?: { at?: number; top?: number } | false;
};

const GuvenBarLayer: React.FC<GuvenBar> = ({ guven, bar }) => (
  <>
    {bar === false ? null : (
      <BottomBar at={bar?.at ?? 0.4} top={bar?.top ?? BAR_TOP_S} width={980} />
    )}
    <BottomSprite src={guven?.src ?? "guven_neutral.png"} at={guven?.at ?? 0.5}
      align={guven?.align ?? "center"} w={guven?.w ?? 440} x={guven?.x} />
  </>
);

// Panel-video: kurgu klibi textbar_2 çerçevesinin İÇ boşluğunda oynar (üst/alt
// panel sabit kalır — insan kuralı). 16:9 kaynak panel iç yüksekliğine (348) göre
// ölçeklenir → 619×348, panelde yatay ortalı; yanlarda panelin lacivert içi görünür.
// Ses KORUNUR (insan istedi) → muted YOK. zIndex 6 (bar=5 üstünde, kadraj içinde).
// place "panel" = textbar_2 IC bosluğunda oynar (16:9 yukseklikten). "top" = bar'in
// USTUNDE content zone'da buyuk cerceveli klip (karakter/stat kaldirilinca kullanilir).
export type PanelVideoSpec = { src: string; at?: number; barTop?: number; place?: "panel" | "top" };
const PANEL_LEFT = 50, PANEL_W = 980, INSET = 28;
const PanelVideo: React.FC<PanelVideoSpec> = ({ src, at = 0.5, barTop = BAR_TOP_S, place = "panel" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = snap(frame, fps, at);
  let left: number, top: number, vW: number, vH: number, border: string | undefined, radius: number;
  if (place === "top") {
    vW = 1010; vH = Math.round((vW * 9) / 16); // 1010 x 568 (16:9)
    left = (1080 - vW) / 2; top = 130;         // content zone, bar (1010) ustunde: alt 698 <= 980
    border = "6px solid #f2ede4"; radius = 18;
  } else {
    vH = Math.round(PANEL_W * (448 / 1088)) - 2 * INSET; // 348
    vW = Math.round(vH * (16 / 9)); // 619
    left = PANEL_LEFT + Math.round((PANEL_W - vW) / 2); top = barTop + INSET;
    border = undefined; radius = 6;
  }
  return (
    <div style={{ position: "absolute", left, top, width: vW, height: vH, opacity: p, zIndex: 6, overflow: "hidden", borderRadius: radius, border }}>
      <OffthreadVideo src={staticFile(src)} style={{ width: "100%", height: "100%", objectFit: "fill" }} />
    </div>
  );
};

// Tek stat satırı: ikon + çerçeve + accent renkli pixel dolum şeridi.
export const StatRow: React.FC<{
  stat: StatKey; x: number; y: number; w: number; fill: number;
  dim?: boolean; glow?: number; iconSize?: number; appear?: number;
}> = ({ stat, x, y, w, fill, dim, glow = 0, iconSize = 96, appear = 1 }) => {
  const d = STAT_DEFS[stat];
  const barW = w - iconSize - 16;
  const barH = Math.round(iconSize * 0.5);
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, display: "flex", alignItems: "center", gap: 16, opacity: appear, transform: `translateX(${(1 - appear) * -60}px)`, zIndex: 2 }}>
      <Img src={staticFile(d.icon)} style={{ width: iconSize, height: iconSize, imageRendering: "pixelated", filter: dim ? "brightness(0.45) saturate(0.35)" : `drop-shadow(0 0 ${6 + glow * 10}px ${d.accent})` }} />
      <div style={{ width: barW, height: barH, borderRadius: barH / 2, border: "5px solid #f2ede4", background: "rgba(8,6,16,0.85)", overflow: "hidden", boxShadow: glow > 0 ? `0 0 ${10 + glow * 26}px ${d.accent}` : undefined }}>
        <div style={{ width: `${Math.min(1, fill) * 100}%`, height: "100%", overflow: "hidden", borderRadius: barH / 2 }}>
          <Img src={staticFile(d.strip)} style={{ width: barW - 10, height: barH - 10, margin: 5, imageRendering: "pixelated", objectFit: "fill" }} />
        </div>
      </div>
    </div>
  );
};

// --- Layout: stat-build-screen — karakter ortada, 4 stat satırı pasif/boş ---
export const StatBuildScreen: React.FC<{ sheet?: string; frames?: number; fills?: number[]; panelVideo?: PanelVideoSpec; showChar?: boolean; showStats?: boolean } & GuvenBar> = ({
  sheet = "m_idle_6.png", frames = 6, fills = [0.08, 0.08, 0.08, 0.08], guven, bar, panelVideo, showChar = true, showStats = true,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const SC = 4.4;
  const charX = (1080 - 96 * SC) / 2;
  const charIn = snap(frame, fps, 0.2, 20);
  const rows = [
    { x: 40, y: 470 }, { x: 1080 - 40 - 340, y: 470 },
    { x: 40, y: 760 }, { x: 1080 - 40 - 340, y: 760 },
  ];
  return (
    <AbsoluteFill>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.5)" }} />
        {showChar ? (
          <div style={{ opacity: charIn, transform: `translateY(${(1 - charIn) * 60}px)` }}>
            <SpriteAnim sheet={sheet} frames={frames} frame={frame} fps={fps} animFps={6} x={charX} y={540} scale={SC} zIndex={2} />
          </div>
        ) : null}
        {showStats ? ORDER.map((k, i) => (
          <StatRow key={k} stat={k} x={rows[i].x} y={rows[i].y} w={340} iconSize={84}
            fill={fills[i]} dim appear={snap(frame, fps, 0.6 + i * 0.3, 18)} />
        )) : null}
      </ContentGate>
      <GuvenBarLayer guven={guven} bar={bar} />
      {panelVideo ? <PanelVideo {...panelVideo} barTop={bar?.top ?? BAR_TOP_S} /> : null}
    </AbsoluteFill>
  );
};

// --- Layout: stat-ramp — puanlar bara tek tek akar, dolum ivmelenerek artar ---
export const StatRamp: React.FC<{ stat?: StatKey; sheet?: string; frames?: number } & GuvenBar> = ({
  stat = "physics", sheet = "w_idle_6.png", frames = 6, guven, bar,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const d = STAT_DEFS[stat];
  // ivmelenen dolum: her puanın katkısı bir öncekinden büyük
  const steps = [0.06, 0.14, 0.26, 0.42, 0.64, 0.92];
  const pointAts = steps.map((_, i) => 0.9 + i * 0.75);
  let k = 0;
  for (let i = 0; i < pointAts.length; i++) if (t >= pointAts[i]) k = i + 1;
  const target = k === 0 ? 0 : steps[k - 1];
  const growP = k === 0 ? 0 : snap(frame, fps, pointAts[k - 1], 20);
  const from = k <= 1 ? 0 : steps[k - 2];
  const fill = from + (target - from) * growP;
  const glow = k / steps.length;
  const lastAt = pointAts[pointAts.length - 1];
  const burst = snap(frame, fps, lastAt + 0.15, 24);
  const SC = 4;
  const charX = (1080 - 96 * SC) / 2;
  const charY = 560;
  const barY = 250;
  // yükselen eğri (arka plan): puan sayısı kadar segment çizilir (bar altına inmez)
  const curvePts = steps.map((s, i) => `${160 + i * 130},${940 - s * 440}`).slice(0, Math.max(1, k));
  return (
    <AbsoluteFill>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.5)" }} />
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1, opacity: 0.45 }}>
          {k > 1 && (
            <polyline points={curvePts.join(" ")} fill="none" stroke={d.accent} strokeWidth={10}
              strokeLinecap="round" style={{ filter: `drop-shadow(0 0 10px ${d.accent})` }} />
          )}
        </svg>
        <StatRow stat={stat} x={(1080 - 900) / 2} y={barY} w={900} iconSize={110}
          fill={fill} glow={glow} appear={snap(frame, fps, 0.2, 18)} />
        {/* puan ikonları: yukarıdan bara akar */}
        {pointAts.map((at, i) => {
          const p = snap(frame, fps, at - 0.45, 26);
          if (p <= 0.01 || t > at + 0.25) return null;
          const sx = 180 + (i % 3) * 300, sy = 130;
          const ex = (1080 - 900) / 2 + 60, ey = barY + 55;
          const px = sx + (ex - sx) * p, py = sy + (ey - sy) * p;
          return (
            <div key={i} style={{ position: "absolute", left: px - 26, top: py - 26, zIndex: 3, opacity: interpolate(p, [0, 0.15], [0, 1], { extrapolateRight: "clamp" }) }}>
              <Star points={4} innerRadius={10} outerRadius={26} fill="#ffd66b" style={{ filter: "drop-shadow(0 0 10px #ffd66b)" }} />
            </div>
          );
        })}
        {/* karakter: son yatırımda güçlenme patlaması */}
        <SpriteAnim sheet={sheet} frames={frames} frame={frame} fps={fps} animFps={6}
          x={charX} y={charY} scale={SC} zIndex={2}
          filter={burst > 0.05 ? `drop-shadow(0 0 ${30 * burst}px ${d.accent})` : undefined} />
        {burst > 0.05 && (
          <div style={{ position: "absolute", left: 540 - 200, top: charY + 216 - 200, width: 400, height: 400, borderRadius: "50%", zIndex: 1, background: `radial-gradient(circle, ${d.accent}88, transparent 70%)`, transform: `scale(${0.4 + burst})`, opacity: (1 - burst * 0.6) }} />
        )}
      </ContentGate>
      <GuvenBarLayer guven={guven} bar={bar} />
    </AbsoluteFill>
  );
};

// --- UI yardımcıları: + / - butonu ve fare imleci (SVG, metin RENDER edilmez) ---
const CtrlBtn: React.FC<{ cx: number; cy: number; r: number; kind: "plus" | "minus"; active: boolean; accent?: string; press: number }> = ({
  cx, cy, r, kind, active, accent = "#4bd66b", press,
}) => {
  const sc = 1 - press * 0.14;
  const col = active ? accent : "#7a7482";
  return (
    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 6 }}>
      <g transform={`translate(${cx} ${cy}) scale(${sc})`}>
        <circle r={r} fill={active ? `${accent}26` : "rgba(20,16,28,0.85)"} stroke={col} strokeWidth={5}
          style={active ? { filter: `drop-shadow(0 0 ${8 + press * 18}px ${accent})` } : undefined} />
        <line x1={-r * 0.42} y1={0} x2={r * 0.42} y2={0} stroke={col} strokeWidth={7} strokeLinecap="round" />
        {kind === "plus" && <line x1={0} y1={-r * 0.42} x2={0} y2={r * 0.42} stroke={col} strokeWidth={7} strokeLinecap="round" />}
      </g>
    </svg>
  );
};

const Cursor: React.FC<{ x: number; y: number; press: number; appear: number }> = ({ x, y, press, appear }) => (
  <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 7, opacity: appear }}>
    <g transform={`translate(${x} ${y + press * 12})`}>
      {press > 0.05 && <circle cx={0} cy={0} r={16 + press * 22} fill="none" stroke="#fff" strokeWidth={3} opacity={1 - press} />}
      <path d="M0,0 L0,32 L9,24 L14,36 L19,34 L14,22 L23,22 Z" fill="#fff" stroke="#111" strokeWidth={2} />
    </g>
  </svg>
);

// --- Layout: strength-curve — interaktif güç barı (+/- buton, max 10) + Math.xlsx eğrisi ---
// KARAKTER YOK: ön planda yükselen stat eğrisi. Eğri = Unshaped HP formülü
// (Math.xlsx "Stat system + Damage Flow", E6):
//   HP = Base_HP + (HP_per_Physic/10)*Physic^2 = 1000 + 200*P^2
//   normalize v(P) = (HP-1000)/20000 = (P/10)^2 → kuadratik yükseliş.
// Fare imleci '+' butonuna sırayla 10 kez basar; her basışta bir puan yatırılır,
// bar dolar ve eğrinin UCU bir adım daha açılır (10'da tam görünür). '-' pasif.
export const StrengthCurve: React.FC<
  { stat?: StatKey; clicks?: number; randomBg?: { offset?: number; blur?: number; dim?: number }; scrim?: number } & GuvenBar
> = ({
  stat = "physics", clicks = 10, guven, bar, randomBg, scrim,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const d = STAT_DEFS[stat];
  const MAX = clicks;

  // plot geometrisi
  const PX0 = 120, PW = 840, PY = 800, PH = 620;
  const vx = (p: number) => PX0 + (p / MAX) * PW;
  const vy = (p: number) => PY - Math.pow(p / MAX, 2) * PH;

  // tık zamanlaması: 10 basış
  const clickAts = Array.from({ length: MAX }, (_, i) => 1.2 + i * 0.9);
  let k = 0;
  for (let i = 0; i < MAX; i++) if (t >= clickAts[i]) k = i + 1;
  const growP = k === 0 ? 0 : snap(frame, fps, clickAts[k - 1], 16);
  const kf = k === 0 ? 0 : (k - 1) + growP; // görünen (kesirli) puan

  // imleç basma nabzı
  let press = 0;
  for (const at of clickAts) {
    const dt = t - at;
    if (dt >= -0.08 && dt <= 0.22) press = Math.sin(Math.min(1, Math.max(0, (dt + 0.08) / 0.3)) * Math.PI);
  }

  // panel
  const cy = 900, r = 46;
  const plusCx = 946, minusCx = 838;
  const iconX = 120, barX = 300, barW = 470, barH = 56, barY = cy - barH / 2;
  const pipGap = 8, pipW = (barW - pipGap * (MAX - 1)) / MAX;
  const introO = snap(frame, fps, 0.15, 18);

  // eğri path (P=0..kf)
  const N = Math.max(1, Math.round(kf / 0.2));
  const pts: string[] = [];
  for (let i = 0; i <= N; i++) { const p = (kf * i) / N; pts.push(`${vx(p)},${vy(p)}`); }

  return (
    <AbsoluteFill>
      {randomBg ? <RandomBg {...randomBg} /> : <Background />}
      <ContentGate>
        <AbsoluteFill style={{ background: `rgba(8,6,16,${scrim ?? 0.62})` }} />
        {/* ---- YÜKSELEN STAT EĞRİSİ (ön planda) ---- */}
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 4, opacity: introO }}>
          <line x1={PX0} y1={PY} x2={PX0 + PW} y2={PY} stroke="#f2ede4" strokeWidth={4} opacity={0.5} />
          <line x1={PX0} y1={PY} x2={PX0} y2={PY - PH} stroke="#f2ede4" strokeWidth={4} opacity={0.5} />
          {Array.from({ length: MAX + 1 }, (_, i) => (
            <line key={i} x1={vx(i)} y1={PY} x2={vx(i)} y2={PY + 12} stroke="#f2ede4" strokeWidth={3} opacity={0.4} />
          ))}
          {kf > 0.01 && (
            <>
              <polyline points={`${PX0},${PY} ${pts.join(" ")} ${vx(kf)},${PY}`} fill={`${d.accent}22`} stroke="none" />
              <polyline points={pts.join(" ")} fill="none" stroke={d.accent} strokeWidth={12}
                strokeLinecap="round" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 14px ${d.accent})` }} />
              {Array.from({ length: k }, (_, i) => i + 1).filter((p) => p <= kf + 0.001).map((p) => (
                <circle key={p} cx={vx(p)} cy={vy(p)} r={9} fill="#fff" opacity={0.9} />
              ))}
              <circle cx={vx(kf)} cy={vy(kf)} r={18 + 4 * Math.sin(t * 8)} fill={d.accent}
                style={{ filter: `drop-shadow(0 0 20px ${d.accent})` }} />
              <circle cx={vx(kf)} cy={vy(kf)} r={9} fill="#fff" />
            </>
          )}
        </svg>

        {/* ---- GÜÇ BARI PANELİ ---- */}
        <div style={{ opacity: introO }}>
          <Img src={staticFile(d.icon)} style={{ position: "absolute", left: iconX, top: cy - 60, width: 120, height: 120, imageRendering: "pixelated", filter: `drop-shadow(0 0 14px ${d.accent})`, zIndex: 5 }} />
          <div style={{ position: "absolute", left: barX, top: barY, width: barW, height: barH, display: "flex", gap: pipGap, zIndex: 5 }}>
            {Array.from({ length: MAX }, (_, i) => {
              const full = i < k - 1 ? 1 : i === k - 1 ? growP : 0;
              return (
                <div key={i} style={{ width: pipW, height: barH, borderRadius: 8, border: "3px solid #f2ede4", background: "rgba(8,6,16,0.85)", overflow: "hidden" }}>
                  <div style={{ width: "100%", height: `${full * 100}%`, marginTop: `${(1 - full) * 100}%`, background: d.accent, boxShadow: full > 0 ? `0 0 10px ${d.accent}` : undefined }} />
                </div>
              );
            })}
          </div>
          <CtrlBtn cx={minusCx} cy={cy} r={r} kind="minus" active={false} press={0} />
          <CtrlBtn cx={plusCx} cy={cy} r={r} kind="plus" active accent={d.accent} press={press} />
        </div>

        {/* ---- FARE İMLECİ ('+' basar) ---- */}
        <Cursor x={plusCx} y={cy - 4} press={press} appear={snap(frame, fps, 0.6, 20)} />
      </ContentGate>
      <GuvenBarLayer guven={guven} bar={bar} />
    </AbsoluteFill>
  );
};

// --- Layout: stat-showcase — 4 stat ardışık vitrin, statlara özel mikro anim ---
const SHOWCASE: Record<StatKey, { sheet: string; frames: number }> = {
  physics: { sheet: "w_off_6.png", frames: 6 },
  magic: { sheet: "m_cast_6.png", frames: 6 },
  endurance: { sheet: "w_def_6.png", frames: 6 },
  dexterity: { sheet: "w_dash_4.png", frames: 4 },
};

export const StatShowcase: React.FC<GuvenBar> = ({ guven, bar }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const segF = durationInFrames / 4;
  const seg = Math.min(3, Math.floor(frame / segF));
  const local = frame - seg * segF;
  const stat = ORDER[seg];
  const d = STAT_DEFS[stat];
  const sc = SHOWCASE[stat];
  const iconIn = bouncy(local, fps, 0.1);
  const SC = 4.2;
  const charX = (1080 - 96 * SC) / 2;
  const auraR = 210 + 10 * Math.sin((local / fps) * Math.PI * 3);
  return (
    <AbsoluteFill>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: `radial-gradient(circle at 50% 55%, ${d.accent}22, rgba(8,6,16,0.6) 70%)` }} />
        {/* büyük stat ikonu üstte */}
        <div style={{ position: "absolute", left: 540 - 120, top: 180, width: 240, height: 240, transform: `scale(${iconIn})`, zIndex: 3 }}>
          <Img src={staticFile(d.icon)} style={{ width: "100%", height: "100%", imageRendering: "pixelated", filter: `drop-shadow(0 0 22px ${d.accent})` }} />
        </div>
        {/* aura halkası */}
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
          <ellipse cx={540} cy={890} rx={auraR * iconIn} ry={auraR * 0.4 * iconIn} fill="none"
            stroke={d.accent} strokeWidth={10} strokeDasharray="26 20"
            transform={`rotate(${(local / fps) * 34} 540 890)`}
            style={{ filter: `drop-shadow(0 0 16px ${d.accent})`, opacity: 0.8 }} />
        </svg>
        {/* stata özel mikro animasyon */}
        <SpriteAnim sheet={sc.sheet} frames={sc.frames} frame={local} fps={fps} animFps={8}
          x={charX} y={520} scale={SC} zIndex={2}
          filter={`drop-shadow(0 0 14px ${d.accent}aa)`} />
      </ContentGate>
      <GuvenBarLayer guven={guven} bar={bar} />
    </AbsoluteFill>
  );
};

// --- Layout: stat-final — ikonlar döner → merkeze süzülür → güç patlaması + poz ---
export const StatFinal: React.FC<{ idleSheet?: string; poseSheet?: string; poseFrames?: number } & GuvenBar> = ({
  idleSheet = "m_idle_6.png", poseSheet = "m_cast_6.png", poseFrames = 6, guven, bar,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const burstAt = 3.4;
  const merge = snap(frame, fps, 2.2, 50);
  const burst = snap(frame, fps, burstAt, 26);
  const SC = 4.2;
  const charX = (1080 - 96 * SC) / 2;
  const charY = 520;
  const cy = 720;
  const poseLocal = Math.max(0, frame - Math.round(burstAt * fps));
  return (
    <AbsoluteFill>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.5)" }} />
        {/* 4 stat ikonu yörüngede, merge ile merkeze süzülür */}
        {ORDER.map((k, i) => {
          const d = STAT_DEFS[k];
          const appear = bouncy(frame, fps, 0.2 + i * 0.15);
          const a = t * 1.7 + (i * Math.PI) / 2;
          const R = 360 * (1 - merge * 0.85);
          const x = 540 + Math.cos(a) * R;
          const y = cy - 60 + Math.sin(a) * R * 0.55;
          const sz = 140 * (1 - merge * 0.5);
          return (
            <div key={k} style={{ position: "absolute", left: x - sz / 2, top: y - sz / 2, width: sz, height: sz, transform: `scale(${appear})`, opacity: 1 - burst, zIndex: 3 }}>
              <Img src={staticFile(d.icon)} style={{ width: "100%", height: "100%", imageRendering: "pixelated", filter: `drop-shadow(0 0 14px ${d.accent})` }} />
            </div>
          );
        })}
        {/* güç patlaması */}
        {burst > 0.03 && (
          <>
            <div style={{ position: "absolute", left: 540 - 220, top: cy - 60 - 220, width: 440, height: 440, borderRadius: "50%", zIndex: 1, background: "radial-gradient(circle, #fff6d8, #ffd66b 40%, rgba(255,214,107,0) 72%)", transform: `scale(${burst * 1.35})`, opacity: 1 - burst * 0.55, filter: "drop-shadow(0 0 40px #ffd66b)" }} />
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
              <circle cx={540} cy={cy - 60} r={70 + burst * 300} fill="none" stroke="#ffd66b" strokeWidth={14 * (1 - burst)} opacity={1 - burst} />
            </svg>
          </>
        )}
        {/* karakter: idle → patlamayla savaş pozu */}
        {t < burstAt ? (
          <SpriteAnim sheet={idleSheet} frames={6} frame={frame} fps={fps} animFps={6} x={charX} y={charY} scale={SC} zIndex={2} />
        ) : (
          <SpriteAnim sheet={poseSheet} frames={poseFrames} frame={poseLocal} fps={fps} animFps={10} loop={false}
            x={charX} y={charY} scale={SC} zIndex={2}
            filter={`drop-shadow(0 0 ${24 * burst}px #ffd66b)`} />
        )}
      </ContentGate>
      <GuvenBarLayer guven={guven} bar={bar} />
    </AbsoluteFill>
  );
};
