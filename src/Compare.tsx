import {
  AbsoluteFill,
  Img,
  OffthreadVideo,
  Sequence,
  interpolate,
  spring,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/VT323";
import { Background } from "./blocks";

const { fontFamily } = loadFont();

// Senaryo 4 — Dash sistemi: 3 dash alt alta belirir
const DASHES = ["EYE FRAME", "LONG DASH", "BLINK"];
const ICONS = [
  "icon_wind_01_framed_400.png",
  "icon_electricty_01_framed_400.png",
  "icon_frost_01_framed_400.png",
];

// ---- ESKI STIL: benim damping-12 zipir yay, hepsi ayni anda pop ----
const OldStyle: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      {DASHES.map((d, i) => {
        const s = spring({
          frame: frame - 20,
          fps,
          config: { damping: 12, mass: 0.9 },
        });
        return (
          <div
            key={d}
            style={{
              position: "absolute",
              top: 380 + i * 300,
              left: 80,
              width: 800,
              height: 220,
              transform: `scale(${s})`,
              display: "flex",
              alignItems: "center",
              gap: 40,
              background: "#17102bcc",
              border: "8px solid #a85a38",
              borderRadius: 12,
              padding: "0 40px",
            }}
          >
            <Img
              src={staticFile(ICONS[i])}
              style={{ width: 150, height: 150, imageRendering: "pixelated" }}
            />
            <span style={{ fontFamily, fontSize: 90, color: "#fff" }}>{d}</span>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// ---- REFERANS STIL: damping-200 sert snap, staggered stack, translateY+opacity ----
const RefStyle: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  return (
    <AbsoluteFill>
      {DASHES.map((d, i) => {
        const appearFrame = 15 + i * 22; // stagger — teker teker
        const progress = spring({
          frame: frame - appearFrame,
          fps,
          config: { damping: 200 },
          durationInFrames: 14,
        });
        const translateY = interpolate(progress, [0, 1], [40, 0]);
        return (
          <div
            key={d}
            style={{
              position: "absolute",
              top: 380 + i * 300,
              left: 80,
              width: 800,
              height: 220,
              opacity: progress,
              transform: `translateY(${translateY}px)`,
              display: "flex",
              alignItems: "center",
              gap: 40,
              background: "#17102bcc",
              border: "8px solid #a85a38",
              borderRadius: 12,
              padding: "0 40px",
            }}
          >
            <div
              style={{
                transform: `scale(${interpolate(progress, [0, 1], [0.4, 1])})`,
              }}
            >
              <Img
                src={staticFile(ICONS[i])}
                style={{ width: 150, height: 150, imageRendering: "pixelated" }}
              />
            </div>
            <span style={{ fontFamily, fontSize: 90, color: "#fff" }}>{d}</span>
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Light leak gecis overlay (gercek footage, screen blend) — referans teknigi
const LightLeakWipe: React.FC<{ at: number }> = ({ at }) => {
  const { fps } = useVideoConfig();
  return (
    <Sequence from={Math.round(at * fps)} durationInFrames={Math.round(0.9 * fps)} layout="none">
      <AbsoluteFill style={{ mixBlendMode: "screen", pointerEvents: "none" }}>
        <OffthreadVideo
          src={staticFile("lightleak.mp4")}
          muted
          style={{ width: "100%", height: "100%", objectFit: "cover" }}
        />
      </AbsoluteFill>
    </Sequence>
  );
};

const Label: React.FC<{ text: string }> = ({ text }) => (
  <div
    style={{
      position: "absolute",
      top: 40,
      left: "50%",
      transform: "translateX(-50%)",
      fontFamily,
      fontSize: 56,
      color: "#ffe08a",
      background: "#000000aa",
      padding: "6px 30px",
      borderRadius: 10,
      zIndex: 20,
    }}
  >
    {text}
  </div>
);

export const Compare: React.FC = () => {
  const { durationInFrames } = useVideoConfig();
  const half = Math.round(durationInFrames / 2);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Sequence durationInFrames={half}>
        <Background />
        <Label text="ESKI STIL" />
        <OldStyle />
      </Sequence>
      <Sequence from={half}>
        <Background />
        <Label text="REFERANS STIL" />
        <RefStyle />
      </Sequence>
      <LightLeakWipe at={half / 60} />
    </AbsoluteFill>
  );
};
