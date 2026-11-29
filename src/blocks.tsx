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
import { loadFont } from "@remotion/google-fonts/VT323";
import { useLayer, showsIn } from "./LayerContext";

const { fontFamily } = loadFont();
export const PIXEL_FONT = fontFamily;
const CHARS_PER_SECOND = 18;

export const Typewriter: React.FC<{
  text: string;
  startFrame: number;
  fontSize?: number;
}> = ({ text, startFrame, fontSize = 54 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsed = Math.max(0, frame - startFrame);
  const visible = Math.floor((elapsed / fps) * CHARS_PER_SECOND);
  return (
    <div
      style={{
        fontFamily: PIXEL_FONT,
        fontSize,
        lineHeight: 1.35,
        color: "#e8e6f0",
        whiteSpace: "pre-wrap",
      }}
    >
      {text.slice(0, visible)}
    </div>
  );
};

// Rasgele arka plan — video-kurgu-agent RANDOM_BACKGROUND kuralı.
// Tek havuz: public/Rasgele Arkaplan.mp4 (640×360, 24 fps, 119.5 sn, SESLİ).
// Kesit `offset` saniyesinden başlar (kaynak saati), sesi daima kapalı, dikey
// cover kırpma, bulanıklık ZORUNLU (640×360 → 1080×1920 ≈5× büyütme).
// Kenarda bulanıklık saçağı olmasın diye kadraj %112 taşırılır.
export const RandomBg: React.FC<{ offset?: number; blur?: number; dim?: number }> = ({
  offset = 0, blur = 26, dim = 0.18,
}) => {
  const { fps } = useVideoConfig();
  if (!showsIn(useLayer(), "bg")) return null;
  return (
    <>
      <AbsoluteFill style={{ overflow: "hidden" }}>
        <OffthreadVideo
          src={staticFile("Rasgele Arkaplan.mp4")}
          startFrom={Math.round(offset * fps)}
          muted
          style={{
            position: "absolute",
            width: "112%",
            height: "112%",
            left: "-6%",
            top: "-6%",
            objectFit: "cover",
            filter: `blur(${blur}px)`,
          }}
        />
      </AbsoluteFill>
      <AbsoluteFill style={{ backgroundColor: `rgba(8,6,16,${dim})` }} />
    </>
  );
};

export const Background: React.FC = () => {
  // arka plan yalnız "bg" (ve "all") katmanında; içerik/bar/guven katmanları şeffaf.
  if (!showsIn(useLayer(), "bg")) return null;
  return (
    <>
      <Img
        src={staticFile("screenshot.png")}
        style={{
          position: "absolute",
          width: "290%",
          left: "-95%",
          top: "-10%",
          filter: "blur(38px) saturate(1.25) brightness(1.05)",
        }}
      />
      <AbsoluteFill style={{ backgroundColor: "rgba(20,10,5,0.12)" }} />
    </>
  );
};

export const DialogBox: React.FC<{
  text: string;
  top: number;
  height?: number;
  appearAt?: number;
  typeAt?: number;
}> = ({ text, top, height = 420, appearAt = 0.6, typeAt = 0.9 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const boxIn = spring({
    frame: frame - Math.floor(appearAt * fps),
    fps,
    config: { damping: 15 },
  });
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 8,
        width: 1064,
        height,
        opacity: interpolate(boxIn, [0, 0.4], [0, 1], {
          extrapolateRight: "clamp",
        }),
        transform: `translateY(${(1 - boxIn) * 60}px)`,
        background: "#17102b",
        border: "14px solid #a85a38",
        outline: "5px solid #2a5d4e",
        outlineOffset: "-24px",
        boxShadow: "inset 0 0 0 10px #c4a35a, 0 10px 30px rgba(0,0,0,0.5)",
        padding: "64px 55px",
        boxSizing: "border-box",
        zIndex: 2,
      }}
    >
      <Typewriter text={text} startFrame={Math.floor(typeAt * fps)} />
    </div>
  );
};

export const CaptionBox: React.FC<{
  text: string;
  top: number;
  align: "left" | "right";
  appearAt: number;
}> = ({ text, top, align, appearAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({
    frame: frame - Math.floor(appearAt * fps),
    fps,
    config: { damping: 16, mass: 0.7 },
  });
  const off = (1 - s) * 350 * (align === "left" ? -1 : 1);
  return (
    <div
      style={{
        position: "absolute",
        top,
        [align]: 40,
        transform: `translateX(${off}px)`,
        opacity: interpolate(s, [0, 0.3], [0, 1], { extrapolateRight: "clamp" }),
        background: "#241019",
        border: "6px solid #cfd2d6",
        outline: "4px solid #101014",
        boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
        padding: "34px 44px",
        fontFamily: PIXEL_FONT,
        fontSize: 52,
        lineHeight: 1.3,
        color: "#f0eef4",
        whiteSpace: "pre-wrap",
        maxWidth: 900,
      }}
    >
      {text}
    </div>
  );
};

export const SpriteBottom: React.FC<{ src: string; appearAt?: number }> = ({
  src,
  appearAt = 1.4,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({
    frame: frame - Math.floor(appearAt * fps),
    fps,
    config: { damping: 12, mass: 0.9 },
  });
  return (
    <div
      style={{
        position: "absolute",
        bottom: -40,
        left: "50%",
        transform: `translateX(-50%) translateY(${(1 - s) * 500}px)`,
        width: 470,
        zIndex: 1,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          WebkitMaskImage:
            "radial-gradient(90% 95% at 50% 62%, black 48%, transparent 72%)",
          maskImage:
            "radial-gradient(90% 95% at 50% 62%, black 48%, transparent 72%)",
        }}
      />
    </div>
  );
};

export const ScreenshotPanel: React.FC<{ src: string }> = ({ src }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame, fps, config: { damping: 14, mass: 0.8 } });
  return (
    <div
      style={{
        position: "absolute",
        top: 45,
        left: 35,
        width: 1010,
        transform: `scale(${s})`,
        transformOrigin: "50% 0%",
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          borderRadius: 18,
          border: "6px solid #f2ede4",
          boxShadow: "0 12px 40px rgba(0,0,0,0.55)",
        }}
      />
    </div>
  );
};

export const StatBar: React.FC<{
  label: string;
  color: string;
  top: number;
  appearAt: number;
}> = ({ label, color, top, appearAt }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({
    frame: frame - Math.floor(appearAt * fps),
    fps,
    config: { damping: 15, mass: 0.8 },
  });
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 60,
        width: 960,
        height: 150,
        transform: `translateX(${(1 - s) * -900}px)`,
        display: "flex",
        alignItems: "center",
      }}
    >
      <div
        style={{
          width: 150,
          height: 150,
          borderRadius: "50%",
          background: "#2b2420",
          border: "12px solid #55453a",
          boxShadow: "0 6px 18px rgba(0,0,0,0.6)",
          zIndex: 1,
          flexShrink: 0,
        }}
      />
      <div
        style={{
          marginLeft: -30,
          flexGrow: 1,
          height: 104,
          background: `linear-gradient(180deg, ${color} 0%, ${color}bb 60%, #00000055 100%)`,
          border: "10px solid #4a3b30",
          boxShadow: "inset 0 0 0 4px rgba(255,255,255,0.18), 0 6px 18px rgba(0,0,0,0.5)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          fontFamily: PIXEL_FONT,
          fontSize: 66,
          letterSpacing: 10,
          color: "#ffffff",
          textShadow: "3px 3px 0 rgba(0,0,0,0.65)",
        }}
      >
        {label}
      </div>
    </div>
  );
};
