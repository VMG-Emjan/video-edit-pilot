import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { Background } from "../blocks";
import { snap, BottomBar, BottomSprite, BAR_W } from "./core";

// ============================================================================
// frame.tsx — Layout: bar-stack. Güven büstü + büyük yazı barı + üstünde N
// (varsayılan 3) küçük yazı barı ALT ALTA. Barlar BOŞ çerçeve (metin insan
// tarafından bara manuel yazılır — render edilmez). Küçük barların genişliği
// büyük bara EŞİT (insan kuralı 2026-07-14). textbar_2 paletine uyumlu CSS
// çerçeve: border #afbbc3, fill #211f30.
// ============================================================================

type SmallBar = { at?: number; h?: number };
export type BarStackParams = {
  darken?: number;
  guven?: { src?: string; at?: number; w?: number };
  bar?: { at?: number; top?: number };     // büyük bar
  small?: { count?: number; h?: number; gap?: number; at?: number; step?: number; bars?: SmallBar[] };
};

export const BarStack: React.FC<BarStackParams> = ({ darken = 0.4, guven, bar, small }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const bigTop = bar?.top ?? 1010;
  const W = BAR_W;                 // 1010 — küçük barlar da bununla EŞİT
  const left = (1080 - W) / 2;
  const count = small?.count ?? 3;
  const h = small?.h ?? 150;
  const gap = small?.gap ?? 26;
  const baseAt = small?.at ?? 0.6;
  const step = small?.step ?? 0.15;

  // Alt alta: en alttaki (i=count-1) büyük barın hemen üstünde, yukarı doğru dizilir.
  const bars = [];
  for (let i = 0; i < count; i++) {
    const fromBottom = count - 1 - i;                 // 0 = büyük bara en yakın
    const top = bigTop - gap - (fromBottom + 1) * h - fromBottom * gap;
    const cfg = small?.bars?.[i] ?? {};
    const at = cfg.at ?? baseAt + i * step;
    const bh = cfg.h ?? h;
    const p = snap(frame, fps, at);
    bars.push(
      <div key={i} style={{
        position: "absolute", left, top, width: W, height: bh,
        opacity: p, transform: `translateY(${(1 - p) * 40}px)`,
        background: "#211f30", border: "3px solid #afbbc3", borderRadius: 14,
        boxShadow: "0 4px 14px rgba(0,0,0,0.45)", zIndex: 5,
      }} />
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c", overflow: "hidden" }}>
      <Background />
      <AbsoluteFill style={{ background: `rgba(8,6,16,${darken})` }} />
      {bars}
      <BottomBar at={bar?.at ?? 0.4} top={bigTop} width={W} />
      <BottomSprite src={guven?.src ?? "guven_neutral.png"} at={guven?.at ?? 0.5} align="center" w={guven?.w ?? 440} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Layout: png-frame. Üstte SABİT boyutlu büyük çerçeve (içine PNG, objectFit
// contain) + altında büyük yazı barı + en altta güven. Şablon: PNG içerik
// dublaja göre sonradan takılır (src override). Çerçeve boyutu PNG oranından
// BAĞIMSIZ — sahneden sahneye tutarlı görünür.
// ---------------------------------------------------------------------------
export type PngFrameParams = {
  darken?: number;
  png?: { src?: string; at?: number; top?: number; h?: number };
  bar?: { at?: number; top?: number };
  guven?: { src?: string; at?: number; w?: number };
};

export const PngFrame: React.FC<PngFrameParams> = ({ darken = 0.4, png, bar, guven }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const W = BAR_W;
  const left = (1080 - W) / 2;
  const top = png?.top ?? 70;
  const h = png?.h ?? 880;
  const at = png?.at ?? 0.1;
  const s = snap(frame, fps, at, 18);

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c", overflow: "hidden" }}>
      <Background />
      <AbsoluteFill style={{ background: `rgba(8,6,16,${darken})` }} />
      <div style={{
        position: "absolute", top, left, width: W, height: h,
        transform: `scale(${s})`, transformOrigin: "50% 0%",
        borderRadius: 18, border: "6px solid #f2ede4", background: "#0e0d18",
        overflow: "hidden", zIndex: 1, boxShadow: "0 8px 28px rgba(0,0,0,0.5)",
      }}>
        {png?.src ? (
          <Img src={staticFile(png.src)} style={{ width: "100%", height: "100%", objectFit: "contain", imageRendering: "pixelated" }} />
        ) : null}
      </div>
      <BottomBar at={bar?.at ?? 0.4} top={bar?.top ?? 1010} width={W} />
      <BottomSprite src={guven?.src ?? "guven_neutral.png"} at={guven?.at ?? 0.5} align="center" w={guven?.w ?? 440} />
    </AbsoluteFill>
  );
};

// ---------------------------------------------------------------------------
// Layout: intro-logo-card. İçerik bandında (≤980) ORTALANMIŞ logo (çerçevesiz,
// bouncy giriş) + altında büyük yazı barı + en altta güven. Intro kartı.
// ---------------------------------------------------------------------------
export type IntroLogoCardParams = {
  darken?: number;
  logo?: { src?: string; at?: number; cy?: number; w?: number };
  bar?: { at?: number; top?: number };
  guven?: { src?: string; at?: number; w?: number };
};

export const IntroLogoCard: React.FC<IntroLogoCardParams> = ({ darken = 0.4, logo, bar, guven }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const W = BAR_W;
  const lw = logo?.w ?? 720;
  const cy = logo?.cy ?? 480;
  const at = logo?.at ?? 0.2;
  const s = snap(frame, fps, at, 12);

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c", overflow: "hidden" }}>
      <Background />
      <AbsoluteFill style={{ background: `rgba(8,6,16,${darken})` }} />
      <div style={{
        position: "absolute", left: (1080 - lw) / 2, top: cy - lw * 0.28,
        width: lw, transform: `scale(${s})`, transformOrigin: "50% 50%",
        opacity: s, zIndex: 2,
      }}>
        <Img src={staticFile(logo?.src ?? "logo_primary.png")} style={{ width: "100%", height: "auto", imageRendering: "pixelated", filter: "drop-shadow(0 6px 30px rgba(255,180,70,0.35))" }} />
      </div>
      <BottomBar at={bar?.at ?? 0.4} top={bar?.top ?? 1010} width={W} />
      <BottomSprite src={guven?.src ?? "guven_neutral.png"} at={guven?.at ?? 0.5} align="center" w={guven?.w ?? 440} />
    </AbsoluteFill>
  );
};
