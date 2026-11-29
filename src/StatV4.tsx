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
import { fade } from "@remotion/transitions/fade";
import { Background } from "./blocks";
import { CornerEmblem, DialogFrame, ImageStatBar } from "./blocks2";

// ============================================================================
// StatV4 — "beat-driven anlati kurgusu" DENEYI (rev4)
// rev3 kurgu dili: duz Series, sert kesme, 4 statik sahne (condensed).
// rev4 kurgu dili: TransitionSeries wipe/fade, senaryo-3 duygu beat zinciri,
//   y=x^2 kahraman beat'i, cift-build karsilastirma. Metinsiz rejim (text YOK).
// Amac: iki kurgu dilini A/B kiyaslayip hangisinin daha iyi is cikardigini kesfet.
// ============================================================================

const EMBLEM = "amblem_crystal.png";

// damping-200 sert snap (referans teknigi, MEMORY stil parametresi)
const snap = (frame: number, fps: number, delaySec: number, dur = 14) =>
  spring({
    frame: frame - Math.round(delaySec * fps),
    fps,
    config: { damping: 200 },
    durationInFrames: dur,
  });

// Zipir yay (damping 11) — duygusal/eglenceli anlar (sprite firlamasi)
const bouncy = (frame: number, fps: number, delaySec: number) =>
  spring({
    frame: frame - Math.round(delaySec * fps),
    fps,
    config: { damping: 11, mass: 0.8 },
  });

// Ortak sprite: alttan zipir firlar, hafif scale
const Sprite: React.FC<{
  src: string;
  x: number;
  y: number;
  scale: number;
  at: number;
  flip?: boolean;
  z?: number;
}> = ({ src, x, y, scale, at, flip, z = 2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = bouncy(frame, fps, at);
  const size = 320 * scale;
  return (
    <div
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2 + (1 - s) * 260,
        width: size,
        height: size,
        opacity: interpolate(s, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }),
        transform: `scale(${0.7 + 0.3 * s}) ${flip ? "scaleX(-1)" : ""}`,
        zIndex: z,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
      />
    </div>
  );
};

// ---- S1: Tartisma — "I need more points" (chibi angry) <-> "no you don't" (parmak)
const S1Argument: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
    <Background />
    <Sprite src="guven_chibi_angry.png" x={330} y={1120} scale={1.7} at={0.3} />
    <Sprite src="guven_important_alt.png" x={780} y={1120} scale={1.6} at={1.3} flip />
    <DialogFrame top={1470} height={360} appearAt={0.6} />
    <CornerEmblem src={EMBLEM} />
  </AbsoluteFill>
);

// ---- S2: "HUH?" reveal — saskin, sonra kendine gelis
const S2Reveal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = bouncy(frame, fps, 0.2);
  // hafif "shake" saskinlik
  const shake = Math.sin(frame * 0.6) * (1 - snap(frame, fps, 0.9, 30)) * 14;
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      <div
        style={{
          position: "absolute",
          left: 540 - 320 * 1.9 * 0.5 + shake,
          top: 700 - 320 * 1.9 * 0.5 + (1 - pop) * 200,
          width: 320 * 1.9,
          height: 320 * 1.9,
          opacity: interpolate(pop, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }),
          transform: `scale(${0.7 + 0.3 * pop})`,
          zIndex: 2,
        }}
      >
        <Img
          src={staticFile("guven_saskin.png")}
          style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
        />
      </div>
      <DialogFrame top={1470} height={360} appearAt={0.5} />
      <CornerEmblem src={EMBLEM} />
    </AbsoluteFill>
  );
};

// ---- S3: Payoff — amazed + kollar acik + y=x^2 yukselen egri ("more invest more get")
const S3Curve: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  // y=x^2 progressive stroke
  const curveP = interpolate(snap(frame, fps, 0.8, 48), [0, 1], [0, 1]);
  const pts: string[] = [];
  const X0 = 150,
    Y0 = 1180,
    W = 780,
    H = 620;
  for (let i = 0; i <= 48; i++) {
    const t = i / 48;
    pts.push(`${X0 + t * W},${Y0 - t * t * H}`);
  }
  const shown = Math.max(2, Math.floor(pts.length * curveP));
  const [hx, hy] = pts[Math.min(shown, pts.length) - 1].split(",");
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      {/* eksenler */}
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
        <line x1={X0} y1={Y0} x2={X0 + W + 40} y2={Y0} stroke="#4a4560" strokeWidth={5} />
        <line x1={X0} y1={Y0} x2={X0} y2={Y0 - H - 40} stroke="#4a4560" strokeWidth={5} />
        <polyline
          points={pts.slice(0, shown).join(" ")}
          fill="none"
          stroke="#ffd66b"
          strokeWidth={12}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ filter: "drop-shadow(0 0 14px #ffd66baa)" }}
        />
        {curveP > 0.02 && <circle cx={hx} cy={hy} r={18} fill="#fff3c4" />}
      </svg>
      <Sprite src="guven_amazed.png" x={300} y={560} scale={1.3} at={0.2} />
      <Sprite src="guven_kollar_acik.png" x={790} y={560} scale={1.35} at={0.9} flip />
      <CornerEmblem src={EMBLEM} />
    </AbsoluteFill>
  );
};

// ---- S4: 4 ana stat bar — staggered slide (Physics/Magic/Endurance/Dexterity)
// rev3 scenes.json inner-rect degerleri birebir kullaniliyor.
const S4Bars: React.FC = () => {
  const bars = [
    { src: "bar_4_rgba.png", fill: 0.85, imgW: 1322, imgH: 372, inner: { l: 358, t: 125, w: 917, h: 150 } },
    { src: "bar_5_rgba.png", fill: 0.65, imgW: 1308, imgH: 378, inner: { l: 347, t: 132, w: 918, h: 155 } },
    { src: "bar_3_rgba.png", fill: 0.75, imgW: 1301, imgH: 369, inner: { l: 359, t: 119, w: 892, h: 146 } },
    { src: "bar_2_rgba.png", fill: 0.55, imgW: 1320, imgH: 376, inner: { l: 357, t: 126, w: 916, h: 151 } },
  ];
  return (
    <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
      <Background />
      {bars.map((b, i) => (
        <ImageStatBar
          key={b.src}
          src={b.src}
          fill={b.fill}
          top={230 + i * 340}
          appearAt={0.3 + i * 0.5}
          imgW={b.imgW}
          imgH={b.imgH}
          inner={b.inner}
        />
      ))}
      <CornerEmblem src={EMBLEM} />
    </AbsoluteFill>
  );
};

// ---- S5: Cift-build karsilastirma — TANK (Phys+End) | GLASS CANNON (Magic+Dex)
// Metinsiz: renk-kodlu cerceve + ikon kumesi + pointing Guven. Etiketleri insan ekler.
const BuildCard: React.FC<{
  side: "left" | "right";
  color: string;
  icons: [string, string];
  at: number;
}> = ({ side, color, icons, at }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = snap(frame, fps, at, 16);
  const x = side === "left" ? 60 : 570;
  return (
    <div
      style={{
        position: "absolute",
        left: x,
        top: 360,
        width: 450,
        height: 620,
        opacity: p,
        transform: `translateY(${(1 - p) * 60}px)`,
        background: "#17102bee",
        border: `10px solid ${color}`,
        borderRadius: 16,
        boxShadow: `0 0 40px ${color}55`,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: 40,
        zIndex: 2,
      }}
    >
      <div style={{ display: "flex", gap: 30 }}>
        {icons.map((ic) => (
          <Img
            key={ic}
            src={staticFile(ic)}
            style={{ width: 170, height: 170, imageRendering: "pixelated" }}
          />
        ))}
      </div>
      {/* insan etiket alani (bos) */}
      <div
        style={{
          width: 320,
          height: 90,
          border: `4px dashed ${color}88`,
          borderRadius: 10,
        }}
      />
    </div>
  );
};

const S5Builds: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#1a1a1a" }}>
    <Background />
    {/* TANK: Physics(rock) + Endurance(metal) — savunma rengi */}
    <BuildCard side="left" color="#2a9d6f" icons={["icon_rock_01_framed_400.png", "icon_metal_01_framed_400.png"]} at={0.3} />
    {/* GLASS CANNON: Magic(water) + Dexterity(wind) — saldiri rengi */}
    <BuildCard side="right" color="#c22a1e" icons={["icon_water_01_framed_400.png", "icon_wind_01_framed_400.png"]} at={0.8} />
    <Sprite src="guven_pointing.png" x={540} y={1360} scale={1.6} at={1.4} z={3} />
    <CornerEmblem src={EMBLEM} />
  </AbsoluteFill>
);

// ---- S6: Logo outro + popup abone (kural: logo yalniz sonda)
const S6Outro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = bouncy(frame, fps, 1.6);
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo
        src={staticFile("logo_anim.mp4")}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
        muted
      />
      <div
        style={{
          position: "absolute",
          bottom: 60,
          right: -80 + pop * 200,
          width: 440,
          height: 440,
          transform: `rotate(${-8 + pop * 8}deg)`,
        }}
      >
        <Img
          src={staticFile("guven_popup_abone.png")}
          style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
        />
      </div>
    </AbsoluteFill>
  );
};

const W = (d: "from-left" | "from-right" | "from-bottom" | "from-top") =>
  wipe({ direction: d });

export const StatV4: React.FC = () => {
  const { fps } = useVideoConfig();
  const T = (frames: number) => linearTiming({ durationInFrames: frames });
  return (
    <TransitionSeries>
      <TransitionSeries.Sequence durationInFrames={Math.round(5 * fps)}>
        <S1Argument />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={T(Math.round(0.35 * fps))} />
      <TransitionSeries.Sequence durationInFrames={Math.round(3.5 * fps)}>
        <S2Reveal />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={W("from-bottom")} timing={T(Math.round(0.45 * fps))} />
      <TransitionSeries.Sequence durationInFrames={Math.round(6 * fps)}>
        <S3Curve />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={W("from-left")} timing={T(Math.round(0.45 * fps))} />
      <TransitionSeries.Sequence durationInFrames={Math.round(7 * fps)}>
        <S4Bars />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={W("from-right")} timing={T(Math.round(0.45 * fps))} />
      <TransitionSeries.Sequence durationInFrames={Math.round(6 * fps)}>
        <S5Builds />
      </TransitionSeries.Sequence>
      <TransitionSeries.Transition presentation={fade()} timing={T(Math.round(0.4 * fps))} />
      <TransitionSeries.Sequence durationInFrames={Math.round(4.3 * fps)}>
        <S6Outro />
      </TransitionSeries.Sequence>
    </TransitionSeries>
  );
};
