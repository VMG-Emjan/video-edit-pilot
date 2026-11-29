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
import { TransitionSeries } from "@remotion/transitions";
import { Star } from "@remotion/shapes";
import { Background } from "./blocks";

// ============================================================================
// ScriptV5 rev4 — insan revizesi (2026-07-09).
// Sıra: [L vmg logo] [A intro] [G geçiş] [C element-çubuk] [G geçiş] [D 4-stat] [E kılıç]
// DEĞİŞİKLİK (rev3→rev4):
//  1. Başa VMG logo videosu (logo_anim.mp4) eklendi.
//  2. Eski SceneB (stat+güven) SİLİNDİ — SceneD zaten statları gösteriyor.
//  3. SceneC: yıldız KALKTI → merkezden ışınsal ÇUBUKLAR, her ucunda 1 element.
//  4. Sağ üst turuncu amblem (CornerEmblem) TÜM sahnelerden kaldırıldı.
// GLOBAL KURALLAR:
//  - Güven yazı barının ALTINDA, üst üste binmez; altı ekran zeminine yapışık (crop).
//  - Alt yazı barı hiçbir şeyin üstüne/altına binmez; binecekse smooth kayar (BottomBar top param).
//  - Kötü görünse de placeholder png konur (son hali değil).
//  - Geçiş = gerçek video (gecis.mp4), wipe değil.
// ============================================================================

const BAR_W = 1010;
const BAR_LEFT = (1080 - BAR_W) / 2;
const BAR_TOP = 1010; // alt yazı barı varsayılan konum

const snap = (frame: number, fps: number, delaySec: number, dur = 16) =>
  spring({ frame: frame - Math.round(delaySec * fps), fps, config: { damping: 200 }, durationInFrames: dur });
const bouncy = (frame: number, fps: number, delaySec: number) =>
  spring({ frame: frame - Math.round(delaySec * fps), fps, config: { damping: 11, mass: 0.8 } });

// Sabit alt yazı barı — smooth giriş (yukarı kayar), top param ile çakışmadan yerleşir.
const BottomBar: React.FC<{ at?: number; top?: number }> = ({ at = 0.4, top = BAR_TOP }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = snap(frame, fps, at);
  return (
    <div style={{ position: "absolute", left: BAR_LEFT, top, width: BAR_W, opacity: p, transform: `translateY(${(1 - p) * 40}px)`, zIndex: 5 }}>
      <Img src={staticFile("textbar_2.png")} style={{ width: "100%", imageRendering: "pixelated" }} />
    </div>
  );
};

// Zemine yapışık güven — büst tamamı görünür, alt ekran zeminine yapışık (bar'ın ALTINDA).
const BottomSprite: React.FC<{
  src: string; at: number; align?: "center" | "left"; w?: number; exitAt?: number; imgTop?: number;
}> = ({ src, at, align = "center", w = 620, exitAt, imgTop = -30 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = bouncy(frame, fps, at);
  const ex = exitAt != null ? snap(frame, fps, exitAt, 18) : 0;
  const top = 1440, visH = 480;
  const left = align === "center" ? (1080 - w) / 2 : 50;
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
      <Img src={staticFile(src)} style={{ position: "absolute", top: imgTop, left: 0, width: w, imageRendering: "pixelated" }} />
    </div>
  );
};

// Stat bar çerçevesi + gerçek-art dolum (RGBA), yandan giriş
const SideStatBar: React.FC<{
  src: string; top: number; at: number; fromRight: boolean; fill: number;
  imgW: number; imgH: number; inner: { l: number; t: number; w: number; h: number };
}> = ({ src, top, at, fromRight, fill, imgW, imgH, inner }) => {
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

// 4 ana stat (screenshot: güç/kırmızı, büyü/mavi, hız/yeşil, dayanıklılık/sarı)
const STATS = [
  { src: "bar_4_rgba.png", fill: 0.85, imgW: 1322, imgH: 372, inner: { l: 358, t: 125, w: 917, h: 150 } },
  { src: "bar_5_rgba.png", fill: 0.65, imgW: 1308, imgH: 378, inner: { l: 347, t: 132, w: 918, h: 155 } },
  { src: "bar_3_rgba.png", fill: 0.75, imgW: 1301, imgH: 369, inner: { l: 359, t: 119, w: 892, h: 146 } },
  { src: "bar_2_rgba.png", fill: 0.55, imgW: 1320, imgH: 376, inner: { l: 357, t: 126, w: 916, h: 151 } },
];

// --- L: VMG logo videosu (intro) ---
const IntroLogo: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fadeOut = interpolate(frame, [durationInFrames - Math.round(0.4 * fps), durationInFrames], [1, 0], { extrapolateLeft: "clamp" });
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", opacity: fadeOut }}>
      <OffthreadVideo src={staticFile("logo_anim.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
    </AbsoluteFill>
  );
};

// --- G: geçiş efekti videosu (kendi sahnesi) ---
const Gecis: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#000" }}>
    <OffthreadVideo src={staticFile("gecis.mp4")} muted style={{ width: "100%", height: "100%", objectFit: "cover" }} />
  </AbsoluteFill>
);

// --- A: intro — üstte oyun resmi + alt bar + zemine yapışık huray2 ---
const SceneA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shot = snap(frame, fps, 0.1, 18);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      {/* üstte oyun resmi — yazı barı bunun genişliğinde */}
      <div style={{ position: "absolute", top: 70, left: BAR_LEFT, width: BAR_W, transform: `scale(${shot})`, transformOrigin: "50% 0%", zIndex: 1 }}>
        <Img src={staticFile("screenshot.png")} style={{ width: "100%", borderRadius: 18, border: "6px solid #f2ede4" }} />
      </div>
      <BottomBar at={0.7} />
      <BottomSprite src="guven_huray2.png" at={0.5} />
    </AbsoluteFill>
  );
};

// --- C: 8 element, merkezden ışınsal ÇUBUKLARLA bağlı (yıldız YOK) — her çubuk ucunda 1 element ---
const SceneC: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const icons = [
    "icon_fire_01_framed_400.png", "icon_water_01_framed_400.png", "icon_electricty_01_framed_400.png", "icon_rock_01_framed_400.png",
    "icon_frost_01_framed_400.png", "icon_metal_01_framed_400.png", "icon_nature_01_framed_400.png", "icon_wind_01_framed_400.png",
  ];
  // merkez yukarı çekildi → en alttaki element alt bar'a (1010) binmiyor
  const cx = 540, cy = 540, R = 340, iconSize = 155;
  const rodEnd = R - iconSize / 2; // çubuk element merkezine kadar
  const hub = snap(frame, fps, 0.15, 18);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      {/* ışınsal çubuklar + merkez göbek (yıldız yerine) */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
        {icons.map((_, i) => {
          const a = (i / icons.length) * Math.PI * 2 - Math.PI / 2;
          const grow = snap(frame, fps, 0.2 + i * 0.05, 20);
          const x2 = cx + Math.cos(a) * rodEnd * grow;
          const y2 = cy + Math.sin(a) * rodEnd * grow;
          return (
            <line
              key={i} x1={cx} y1={cy} x2={x2} y2={y2}
              stroke="#4aa3ff" strokeWidth={12} strokeLinecap="round"
              style={{ filter: "drop-shadow(0 0 9px #4aa3ffcc)" }}
            />
          );
        })}
        <circle cx={cx} cy={cy} r={24 * hub} fill="#ffd66b" style={{ filter: "drop-shadow(0 0 16px #ffd66b)" }} />
      </svg>
      {/* her çubuğun ucunda 1 element */}
      {icons.map((ic, i) => {
        const a = (i / icons.length) * Math.PI * 2 - Math.PI / 2;
        const s = bouncy(frame, fps, 0.6 + i * 0.12);
        return (
          <div key={ic} style={{ position: "absolute", left: cx + Math.cos(a) * R - iconSize / 2, top: cy + Math.sin(a) * R - iconSize / 2, width: iconSize, height: iconSize, transform: `scale(${s})`, zIndex: 2 }}>
            <Img src={staticFile(ic)} style={{ width: "100%", height: "100%", imageRendering: "pixelated", filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.5))" }} />
          </div>
        );
      })}
      <BottomBar at={2.2} />
    </AbsoluteFill>
  );
};

// --- D: 4 stat sağdan/soldan + alt bar ---
// stat bar görünen yükseklik ~265px; spacing 285 → ~20px boşluk (bitişik değil).
// 4. stat bottom ~1190; bar onun ALTINDA (top=1210), çakışma yok.
const SceneD: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
    <Background />
    {STATS.map((b, i) => (
      <SideStatBar key={b.src} src={b.src} top={70 + i * 285} at={0.3 + i * 0.35} fromRight={i % 2 === 1} fill={b.fill} imgW={b.imgW} imgH={b.imgH} inner={b.inner} />
    ))}
    <BottomBar at={2.2} top={1210} />
  </AbsoluteFill>
);

// --- E: üstte bar + thuglife sol-alt (zemine yapışık) + düşünce balonu + çarpışan kılıç ---
const SceneE: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bubble = snap(frame, fps, 1.0, 18);
  const clash = snap(frame, fps, 1.6, 12);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      <BottomBar at={0.3} top={180} />
      <BottomSprite src="guven_thuglife.png" w={700} at={0.5} align="left" />
      {/* düşünce balonu + çarpışan kılıç (SVG; RGB sword.png şeffaf değil, kural gereği kullanılmadı) */}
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

export const ScriptV5: React.FC = () => {
  const { fps } = useVideoConfig();
  const F = (s: number) => Math.round(s * fps);
  const GECIS = F(1.13);
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={F(2.5)}><IntroLogo /></TransitionSeries.Sequence>
      <TransitionSeries.Sequence durationInFrames={F(4)}><SceneA /></TransitionSeries.Sequence>
      <TransitionSeries.Sequence durationInFrames={GECIS}><Gecis /></TransitionSeries.Sequence>
      <TransitionSeries.Sequence durationInFrames={F(5)}><SceneC /></TransitionSeries.Sequence>
      <TransitionSeries.Sequence durationInFrames={GECIS}><Gecis /></TransitionSeries.Sequence>
      <TransitionSeries.Sequence durationInFrames={F(4)}><SceneD /></TransitionSeries.Sequence>
      <TransitionSeries.Sequence durationInFrames={F(4.5)}><SceneE /></TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
