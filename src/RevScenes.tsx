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
import { TransitionSeries, linearTiming } from "@remotion/transitions";
import { wipe } from "@remotion/transitions/wipe";
import { Star } from "@remotion/shapes";
import { loadFont } from "@remotion/google-fonts/VT323";
import { Background } from "./blocks";
import beats from "./beats.json";

const { fontFamily } = loadFont();

// --- whisper beat yardimcisi: kelimeyi bul, ms don ---
const wordMs = (needle: string): number => {
  const c = beats.captions.find((x) =>
    x.text.trim().toLowerCase().replace(/[.,]/g, "").startsWith(needle)
  );
  return c ? c.startMs : 0;
};
// Intro ankor: "2d" ilk icerik kelimesi — beat'ler buna gore kaydirilir (goreli ritim GERCEK)
const ANCHOR = wordMs("2d");
const beatSec = (needle: string) => Math.max(0, (wordMs(needle) - ANCHOR) / 1000);

// damping-200 sert snap (referans teknigi)
const snap = (frame: number, fps: number, delaySec: number, dur = 14) =>
  spring({ frame: frame - Math.round(delaySec * fps), fps, config: { damping: 200 }, durationInFrames: dur });

const CaptionBox: React.FC<{
  text: string;
  top: number;
  align: "left" | "right";
  beatSec: number;
}> = ({ text, top, align, beatSec: b }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = snap(frame, fps, b);
  const off = (1 - p) * 320 * (align === "left" ? -1 : 1);
  return (
    <div
      style={{
        position: "absolute",
        top,
        [align]: 45,
        transform: `translateX(${off}px)`,
        opacity: p,
        background: "#241019ee",
        border: "6px solid #cfd2d6",
        outline: "4px solid #101014",
        padding: "30px 42px",
        fontFamily,
        fontSize: 54,
        lineHeight: 1.25,
        color: "#f0eef4",
        whiteSpace: "pre-wrap",
        maxWidth: 860,
        boxShadow: "0 8px 24px rgba(0,0,0,0.5)",
      }}
    >
      {text}
    </div>
  );
};

// SAHNE 1: Intro — gercek whisper beat cadence
const IntroScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const shot = snap(frame, fps, 0, 18);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      <div
        style={{
          position: "absolute",
          top: 60,
          left: 35,
          width: 1010,
          transform: `scale(${shot})`,
          transformOrigin: "50% 0%",
        }}
      >
        <Img
          src={staticFile("screenshot.png")}
          style={{ width: "100%", borderRadius: 18, border: "6px solid #f2ede4" }}
        />
      </div>
      <CaptionBox text={"2D, top-down\nakıcı oynanış"} top={880} align="left" beatSec={beatSec("2d")} />
      <CaptionBox text={"aksiyon tabanlı\nRPG yapısı"} top={1180} align="right" beatSec={beatSec("roleplay")} />
      <CaptionBox text={"gerçek hayattan\nsavaş mekanikleri"} top={1480} align="left" beatSec={beatSec("fight")} />
    </AbsoluteFill>
  );
};

// SAHNE 2: Stat — image bar (damping-200) + y=x^2 egri (shapes/SVG) + konfeti
const StatScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const bars = [
    { src: "bar_4.png", color: "#c22a1e" },
    { src: "bar_5.png", color: "#1e7ac2" },
    { src: "bar_3.png", color: "#2aa32a" },
    { src: "bar_2.png", color: "#d9a516" },
  ];
  // y=x^2 egrisi: progressive stroke
  const curveP = interpolate(snap(frame, fps, 1.2, 40), [0, 1], [0, 1]);
  const pts: string[] = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const x = 120 + t * 840;
    const y = 1780 - t * t * 560;
    pts.push(`${x},${y}`);
  }
  const shown = Math.max(2, Math.floor(pts.length * curveP));
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      {bars.map((b, i) => {
        const p = snap(frame, fps, 0.2 + i * 0.35, 16);
        return (
          <div
            key={b.src}
            style={{
              position: "absolute",
              top: 120 + i * 300,
              left: 50,
              width: 980,
              transform: `translateX(${(1 - p) * -1100}px)`,
            }}
          >
            <Img src={staticFile(b.src)} style={{ width: "100%" }} />
          </div>
        );
      })}
      {/* y=x^2 yukselen egri (senaryo: "ne kadar yatirim o kadar donus") */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        <polyline
          points={pts.slice(0, shown).join(" ")}
          fill="none"
          stroke="#ffd66b"
          strokeWidth={10}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: "drop-shadow(0 0 12px #ffd66b88)" }}
        />
        {curveP > 0.98 && (
          <circle cx={pts[pts.length - 1].split(",")[0]} cy={pts[pts.length - 1].split(",")[1]} r={16} fill="#fff3c4" />
        )}
      </svg>
    </AbsoluteFill>
  );
};

// SAHNE 3: Dash listesi (stagger) + konfeti (shapes Star)
const DashScene: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const dashes = [
    { label: "EYE FRAME", icon: "icon_wind_01_framed_400.png" },
    { label: "LONG DASH", icon: "icon_electricty_01_framed_400.png" },
    { label: "BLINK", icon: "icon_frost_01_framed_400.png" },
  ];
  const confettiSeeds = Array.from({ length: 16 }, (_, i) => i);
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      {dashes.map((d, i) => {
        const p = snap(frame, fps, 0.4 + i * 0.4, 14);
        return (
          <div
            key={d.label}
            style={{
              position: "absolute",
              top: 420 + i * 300,
              left: 90,
              width: 800,
              height: 210,
              opacity: p,
              transform: `translateY(${interpolate(p, [0, 1], [45, 0])}px)`,
              display: "flex",
              alignItems: "center",
              gap: 40,
              background: "#17102bdd",
              border: "8px solid #a85a38",
              borderRadius: 12,
              padding: "0 40px",
            }}
          >
            <Img src={staticFile(d.icon)} style={{ width: 150, height: 150, imageRendering: "pixelated" }} />
            <span style={{ fontFamily, fontSize: 88, color: "#fff" }}>{d.label}</span>
          </div>
        );
      })}
      {confettiSeeds.map((s) => {
        const p = snap(frame, fps, 1.6, 30);
        const x = (s * 137) % 1000 + 40;
        const fall = interpolate(p, [0, 1], [-100, 1400 + (s % 5) * 90]);
        const rot = p * 360 * ((s % 2) ? 1 : -1);
        const colors = ["#c22a1e", "#1e7ac2", "#2aa32a", "#d9a516", "#a85a38"];
        return (
          <div
            key={s}
            style={{
              position: "absolute",
              left: x,
              top: fall,
              opacity: interpolate(p, [0, 0.1, 0.9, 1], [0, 1, 1, 0]),
              transform: `rotate(${rot}deg)`,
            }}
          >
            <Star points={5} innerRadius={8} outerRadius={20} fill={colors[s % colors.length]} />
          </div>
        );
      })}
    </AbsoluteFill>
  );
};

// Light-leak wipe icin gercek footage — transition icinde overlay
const LeakBg: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "black" }}>
    <OffthreadVideo
      src={staticFile("lightleak.mp4")}
      muted
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  </AbsoluteFill>
);

export const RevScenes: React.FC = () => {
  const { fps } = useVideoConfig();
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={Math.round(7 * fps)}>
        <IntroScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={wipe({ direction: "from-left" })}
        timing={linearTiming({ durationInFrames: Math.round(0.5 * fps) })}
      />
      <TransitionSeries.Sequence durationInFrames={Math.round(7 * fps)}>
        <StatScene />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition
        presentation={wipe({ direction: "from-bottom" })}
        timing={linearTiming({ durationInFrames: Math.round(0.5 * fps) })}
      />
      <TransitionSeries.Sequence durationInFrames={Math.round(6 * fps)}>
        <DashScene />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
