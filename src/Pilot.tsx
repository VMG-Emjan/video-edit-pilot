import {
  AbsoluteFill,
  Img,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/VT323";

const { fontFamily } = loadFont();

const SCRIPT_LINES = [
  "Bu videoda ilk oyunumuz olan",
  "Unshaped'in içeriğini birlikte",
  "inceleyeceğiz.",
];
const CHARS_PER_SECOND = 18;

const Typewriter: React.FC<{ startFrame: number }> = ({ startFrame }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const elapsed = Math.max(0, frame - startFrame);
  const visibleChars = Math.floor((elapsed / fps) * CHARS_PER_SECOND);

  let remaining = visibleChars;
  const lines = SCRIPT_LINES.map((line) => {
    const take = Math.max(0, Math.min(line.length, remaining));
    remaining -= take;
    return line.slice(0, take);
  });

  return (
    <div
      style={{
        fontFamily,
        fontSize: 58,
        lineHeight: "76px",
        color: "#e8e6f0",
        whiteSpace: "pre-wrap",
      }}
    >
      {lines.join("\n")}
    </div>
  );
};

export const Pilot: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  const screenshotIn = spring({ frame, fps, config: { damping: 14, mass: 0.8 } });
  const boxIn = spring({
    frame: frame - Math.floor(0.6 * fps),
    fps,
    config: { damping: 15 },
  });
  const spriteIn = spring({
    frame: frame - Math.floor(1.4 * fps),
    fps,
    config: { damping: 12, mass: 0.9 },
  });

  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      {/* Blurlanmis oyun sahnesi arka plan */}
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

      {/* Ust: cerceveli oyun ekran goruntusu */}
      <div
        style={{
          position: "absolute",
          top: 45,
          left: 35,
          width: 1010,
          transform: `scale(${screenshotIn})`,
          transformOrigin: "50% 0%",
        }}
      >
        <Img
          src={staticFile("screenshot.png")}
          style={{
            width: "100%",
            borderRadius: 18,
            border: "6px solid #f2ede4",
            boxShadow: "0 12px 40px rgba(0,0,0,0.55)",
          }}
        />
      </div>

      {/* Orta: pixel cerceveli diyalog kutusu + typewriter */}
      <div
        style={{
          position: "absolute",
          top: 990,
          left: 8,
          width: 1064,
          height: 420,
          opacity: interpolate(boxIn, [0, 0.4], [0, 1], {
            extrapolateRight: "clamp",
          }),
          transform: `translateY(${(1 - boxIn) * 60}px)`,
          background: "#17102b",
          border: "14px solid #a85a38",
          outline: "5px solid #2a5d4e",
          outlineOffset: "-24px",
          boxShadow: "inset 0 0 0 10px #c4a35a, 0 10px 30px rgba(0,0,0,0.5)",
          imageRendering: "pixelated",
          padding: "70px 55px",
          boxSizing: "border-box",
          zIndex: 2,
        }}
      >
        <Typewriter startFrame={Math.floor(0.9 * fps)} />
      </div>

      {/* Alt: karakter sprite pop-in */}
      <div
        style={{
          position: "absolute",
          bottom: -40,
          left: "50%",
          transform: `translateX(-50%) translateY(${(1 - spriteIn) * 500}px)`,
          width: 470,
          zIndex: 1,
        }}
      >
        <Img
          src={staticFile("sprite.png")}
          style={{
            width: "100%",
            WebkitMaskImage:
              "radial-gradient(90% 95% at 50% 62%, black 48%, transparent 72%)",
            maskImage:
              "radial-gradient(90% 95% at 50% 62%, black 48%, transparent 72%)",
          }}
        />
      </div>
    </AbsoluteFill>
  );
};
