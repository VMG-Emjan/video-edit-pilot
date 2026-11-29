import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { Star } from "@remotion/shapes";
import { Background } from "../blocks";
import { useLayer, showsIn } from "../LayerContext";

// Layout görsel içeriğini (sprite/ikon/aura/svg) "content" katmanına bağlar.
// bg/bar/guven katman render'larında gizli → AE'de içerik ayrı footage.
// Bar/güven primitifleri bunun DIŞINDA çağrılır (kendi katman guard'ları var).
export const ContentGate: React.FC<{ children: React.ReactNode }> = ({ children }) =>
  showsIn(useLayer(), "content") ? <>{children}</> : null;

// ============================================================================
// core.tsx — ScriptV5 rev5'ten sökülen KANITLI bloklar (kalibre parametreler).
// Bu dosyadaki değerler insan onaylı rev5'ten gelir; değiştirme, scenes.json
// layoutParams ile override et.
// ============================================================================

export const BAR_W = 1010;
export const BAR_LEFT = (1080 - BAR_W) / 2;
export const BAR_TOP = 1010;

export const snap = (frame: number, fps: number, delaySec: number, dur = 16) =>
  spring({ frame: frame - Math.round(delaySec * fps), fps, config: { damping: 200 }, durationInFrames: dur });
export const bouncy = (frame: number, fps: number, delaySec: number) =>
  spring({ frame: frame - Math.round(delaySec * fps), fps, config: { damping: 11, mass: 0.8 } });

// ============================================================================
// KURAL (insan, 2026-08-01): GÜVENİN ÜSTÜNE ARTIK YAZI BARI KOYULMAZ.
// Bar tüm layout'larda kapalı. Kaynakta kesiliyor ki tek tek çağrı yerlerini
// (dash/stance/weapon/stats/frame/design/battle) dolaşmaya gerek kalmasın ve
// yeni bir layout yanlışlıkla geri getiremesin.
// `bar` paramı imzada KALIR (eski scenes.json'lar kırılmasın) ama etkisi yoktur.
// Geri açılacaksa: bu kuralı insan açıkça iptal etmeli.
// (`ScriptV5.tsx` kendi lokal BottomBar'ını taşır — onaylı final, dokunulmadı.)
// ============================================================================
export const BottomBar: React.FC<{ at?: number; top?: number; width?: number }> = () => null;

// Zemine yapışık sprite (güven büstü) — bar'ın ALTINDA, alt kenar ekran zeminine yapışık.
export const BottomSprite: React.FC<{
  src: string; at: number; align?: "center" | "left"; w?: number; exitAt?: number; x?: number; flip?: boolean;
}> = ({ src, at, align = "center", w = 620, exitAt, x, flip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const layer = useLayer();
  const s = bouncy(frame, fps, at);
  if (!showsIn(layer, "guven")) return null;
  const ex = exitAt != null ? snap(frame, fps, exitAt, 18) : 0;
  const top = 1440, visH = 480;
  const left = x != null ? x : align === "center" ? (1080 - w) / 2 : 50;
  return (
    <div
      style={{
        position: "absolute", left, top, width: w, height: visH, overflow: "hidden",
        transform: `translateY(${(1 - s) * 90 + ex * 120}px) scale(${1 - 0.5 * ex})`,
        transformOrigin: "50% 100%",
        opacity: interpolate(s, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }) * (1 - ex),
        zIndex: 3,
      }}
    >
      {/* Alt kenardan sabit: konuşmacı karakterlerin belden aşağısı yok, alt 60px ekran dışına taşarak kesik gizlenir (mutlak kural). */}
      <Img src={staticFile(src)} style={{ position: "absolute", bottom: -60, left: 0, width: w, imageRendering: "pixelated", transform: flip ? "scaleX(-1)" : undefined }} />
    </div>
  );
};

// Stat bar çerçevesi + RGBA dolum, yandan giriş. spacing 285 kuralı çağıran tarafta.
export const SideStatBar: React.FC<{
  src: string; top: number; at: number; fromRight: boolean; fill: number;
  imgW: number; imgH: number; inner: { l: number; t: number; w: number; h: number };
}> = ({ src, top, at, fromRight, fill, imgW, inner }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slide = snap(frame, fps, at, 16);
  const grow = snap(frame, fps, at + 0.4, 22);
  const W = 940;
  const k = W / imgW;
  const revealed = inner.w * k * Math.min(1, fill * grow);
  const offX = (1 - slide) * (fromRight ? 1200 : -1200);
  return (
    <div style={{ position: "absolute", top, left: (1080 - W) / 2, width: W, transform: `translateX(${offX}px)`, zIndex: 2 }}>
      <Img src={staticFile(src)} style={{ width: "100%", imageRendering: "pixelated" }} />
      <div style={{ position: "absolute", left: inner.l * k + revealed, top: inner.t * k, width: inner.w * k - revealed, height: inner.h * k, background: "rgba(5,4,10,0.82)" }} />
    </div>
  );
};

export const STATS = [
  { src: "bar_4_rgba.png", fill: 0.85, imgW: 1322, imgH: 372, inner: { l: 358, t: 125, w: 917, h: 150 } },
  { src: "bar_5_rgba.png", fill: 0.65, imgW: 1308, imgH: 378, inner: { l: 347, t: 132, w: 918, h: 155 } },
  { src: "bar_3_rgba.png", fill: 0.75, imgW: 1301, imgH: 369, inner: { l: 359, t: 119, w: 892, h: 146 } },
  { src: "bar_2_rgba.png", fill: 0.55, imgW: 1320, imgH: 376, inner: { l: 357, t: 126, w: 916, h: 151 } },
];

// --- Layout: gecis-video — gerçek geçiş videosu, kendi sahnesi ---
export const Gecis: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <OffthreadVideo src={staticFile("gecis.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  </AbsoluteFill>
);

// --- Layout: video-clip — tam ekran mp4 (karakter/stat yerine ham klip) ---
// fit "cover" = kadrajı doldur, kenar kırp (landscape kaynak portrede yandan kırpılır);
// "contain" = tümü görünür, üst/alt siyah bant. startFrom: klibin baştan kaç sn'sinden.
export const VideoClip: React.FC<{ src: string; fit?: "cover" | "contain"; startFrom?: number; muted?: boolean }> = ({
  src, fit = "cover", startFrom = 0, muted = false,
}) => {
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo src={staticFile(src)} muted={muted} startFrom={Math.round(startFrom * fps)}
        style={{ width: "100%", height: "100%", objectFit: fit }} />
    </AbsoluteFill>
  );
};

// --- Layout: blank-frame — ilk kompozisyonda eksik final asset için nötr alan ---
export const BlankFrame: React.FC<{ color?: string }> = ({ color = "#151515" }) => (
  <AbsoluteFill style={{ backgroundColor: color }} />
);

// --- Layout: screenshot-top — üstte çerçeveli oyun görüntüsü + bar + opsiyonel sprite ---
type SpriteSpec = { src: string; at?: number; x?: number; w?: number; flip?: boolean };
export const ScreenshotTop: React.FC<{ src?: string; sprite?: string; barAt?: number; spriteX?: number; spriteW?: number; sprite2?: SpriteSpec; top?: number; width?: number }> = ({
  src = "screenshot.png", sprite = "guven_huray2.png", barAt = 0.7, spriteX, spriteW, sprite2, top = 70, width = BAR_W,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shot = snap(frame, fps, 0.1, 18);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      <div style={{ position: "absolute", top, left: (1080 - width) / 2, width, transform: `scale(${shot})`, transformOrigin: "50% 0%", zIndex: 1 }}>
        <Img src={staticFile(src)} style={{ width: "100%", borderRadius: 18, border: "6px solid #f2ede4" }} />
      </div>
      <BottomBar at={barAt} />
      {sprite ? <BottomSprite src={sprite} at={0.5} x={spriteX} w={spriteW} /> : null}
      {sprite2 ? <BottomSprite src={sprite2.src} at={sprite2.at ?? 0.7} x={sprite2.x} w={sprite2.w ?? 620} flip={sprite2.flip} /> : null}
    </AbsoluteFill>
  );
};

// --- Layout: element-rods — merkezden ışınsal çubuklar, uçlarında elementler ---
// highlight: bir ikon `at` sn sonra parlar (element örneklenirken vurgu). güven/bar
// opsiyonel (verilirse stat-sahne düzeni: güven altta zemine yapışık, üstünde bar,
// üstünde element halkası). rayColor "gold" = altın ışın (referans t=8), "blue" mavi.
export const ElementRods: React.FC<{
  icons?: string[];
  cx?: number; cy?: number; R?: number; iconSize?: number;
  rayColor?: "blue" | "gold";
  highlight?: { index: number; at: number; color?: string };
  guven?: { src?: string; at?: number; w?: number; align?: "center" | "left"; x?: number };
  bar?: { at?: number; top?: number };
}> = ({ icons: iconsIn, cx = 540, cy = 540, R = 340, iconSize = 155, rayColor = "blue", highlight, guven, bar }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const icons = iconsIn ?? [
    "icon_fire_01_framed_400.png", "icon_water_01_framed_400.png", "icon_electricty_01_framed_400.png", "icon_rock_01_framed_400.png",
    "icon_frost_01_framed_400.png", "icon_metal_01_framed_400.png", "icon_nature_01_framed_400.png", "icon_wind_01_framed_400.png",
  ];
  const rodEnd = R - iconSize / 2;
  const hub = snap(frame, fps, 0.15, 18);
  const ray = rayColor === "gold"
    ? { line: "#ffe27a", glow: "#ffd66bcc", hub: "#ffd66b" }
    : { line: "#4aa3ff", glow: "#4aa3ffcc", hub: "#ffd66b" };
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
        {icons.map((_, i) => {
          const a = (i / icons.length) * Math.PI * 2 - Math.PI / 2;
          const grow = snap(frame, fps, 0.2 + i * 0.05, 20);
          const x2 = cx + Math.cos(a) * rodEnd * grow;
          const y2 = cy + Math.sin(a) * rodEnd * grow;
          return (
            <line key={i} x1={cx} y1={cy} x2={x2} y2={y2} stroke={ray.line} strokeWidth={12} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 9px ${ray.glow})` }} />
          );
        })}
        <circle cx={cx} cy={cy} r={24 * hub} fill={ray.hub} style={{ filter: `drop-shadow(0 0 16px ${ray.hub})` }} />
      </svg>
      {icons.map((ic, i) => {
        const a = (i / icons.length) * Math.PI * 2 - Math.PI / 2;
        const s = bouncy(frame, fps, 0.6 + i * 0.12);
        // vurgu: bu ikon `at` sn sonra parlar (nabız + hafif büyüme)
        let hlGlow = 0, hlScale = 1;
        if (highlight && i === highlight.index) {
          const hp = snap(frame, fps, highlight.at, 14);            // devreye giriş
          const pulse = 0.5 + 0.5 * Math.sin((t - highlight.at) * 6); // nabız
          hlGlow = hp * (0.55 + 0.45 * pulse);
          hlScale = 1 + hp * 0.16 * (0.6 + 0.4 * pulse);
        }
        const hlColor = highlight?.color ?? "#ffb04a";
        const filt = hlGlow > 0.01
          ? `drop-shadow(0 6px 14px rgba(0,0,0,0.5)) drop-shadow(0 0 ${18 + hlGlow * 34}px ${hlColor}) brightness(${1 + hlGlow * 0.35})`
          : "drop-shadow(0 6px 14px rgba(0,0,0,0.5))";
        return (
          <div key={ic} style={{ position: "absolute", left: cx + Math.cos(a) * R - iconSize / 2, top: cy + Math.sin(a) * R - iconSize / 2, width: iconSize, height: iconSize, transform: `scale(${s * hlScale})`, zIndex: hlGlow > 0.01 ? 4 : 2 }}>
            <Img src={staticFile(ic)} style={{ width: "100%", height: "100%", imageRendering: "pixelated", filter: filt }} />
          </div>
        );
      })}
      <BottomBar at={bar?.at ?? 2.2} top={bar?.top ?? BAR_TOP} width={guven ? 980 : BAR_W} />
      {guven ? <BottomSprite src={guven.src ?? "guven_neutral.png"} at={guven.at ?? 0.5} align={guven.align ?? "center"} w={guven.w ?? 440} x={guven.x} /> : null}
    </AbsoluteFill>
  );
};

// --- Layout: stat-bars-sides — 4 stat, sağ/sol giriş, spacing 285, bar top 1210 ---
export const StatBarsSides: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
    <Background />
    {STATS.map((b, i) => (
      <SideStatBar key={b.src} src={b.src} top={70 + i * 285} at={0.3 + i * 0.35} fromRight={i % 2 === 1} fill={b.fill} imgW={b.imgW} imgH={b.imgH} inner={b.inner} />
    ))}
    <BottomBar at={2.2} top={1210} />
  </AbsoluteFill>
);

// --- Layout: thought-bubble — bar üstte + sprite sol-alt + balon içinde çarpışan kılıç ---
export const ThoughtBubble: React.FC<{ sprite?: string }> = ({ sprite = "guven_thuglife.png" }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bubble = snap(frame, fps, 1.0, 18);
  const clash = snap(frame, fps, 1.6, 12);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      <BottomBar at={0.3} top={180} />
      <BottomSprite src={sprite} w={700} at={0.5} align="left" />
      <div style={{ position: "absolute", left: 560, top: 760, width: 460, height: 380, transform: `scale(${bubble})`, transformOrigin: "0% 100%", zIndex: 4 }}>
        <div style={{ position: "absolute", inset: 0, background: "#f4f1ea", borderRadius: 200, border: "10px solid #17102b" }} />
        <div style={{ position: "absolute", left: -30, bottom: -50, width: 70, height: 70, background: "#f4f1ea", border: "10px solid #17102b", borderRadius: "50%" }} />
        <div style={{ position: "absolute", left: -80, bottom: -110, width: 40, height: 40, background: "#f4f1ea", border: "10px solid #17102b", borderRadius: "50%" }} />
        <svg width={460} height={380} style={{ position: "absolute", inset: 0 }}>
          {[[-1, "#b9c0c8"], [1, "#d7a94a"]].map(([dir, col], i) => (
            <g key={i} transform={`translate(230,190) rotate(${(dir as number) * 32}) scale(${0.9 + 0.1 * clash})`}>
              <rect x={-14} y={-150} width={28} height={230} rx={8} fill={col as string} stroke="#17102b" strokeWidth={5} />
              <rect x={-45} y={70} width={90} height={22} rx={6} fill="#8a6a3a" stroke="#17102b" strokeWidth={5} />
              <rect x={-9} y={92} width={18} height={45} rx={5} fill="#8a6a3a" stroke="#17102b" strokeWidth={5} />
            </g>
          ))}
          {clash > 0.3 && (
            <g transform="translate(230,120)" opacity={interpolate(clash, [0.3, 0.7, 1], [0, 1, 0.6])}>
              <Star points={8} innerRadius={10} outerRadius={38 * clash} fill="#fff3c4" />
            </g>
          )}
        </svg>
      </div>
    </AbsoluteFill>
  );
};

// --- Layout: logo-outro — sabit kullanıcı outro videosu, yalnız bir kez ---
export const LogoOutro: React.FC<{ src?: string }> = ({ src = "Outro.mp4" }) => {
  // logo = içerik; yalnız "content" katmanında (bg/bar/guven render'larında boş).
  if (!showsIn(useLayer(), "content")) return null;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo src={staticFile(src)} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
  );
};
