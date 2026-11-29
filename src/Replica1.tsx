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

const clamp = {
  extrapolateLeft: "clamp" as const,
  extrapolateRight: "clamp" as const,
};

const appear = (frame: number, fps: number, delaySeconds: number, duration = 14) =>
  spring({
    frame: frame - Math.round(delaySeconds * fps),
    fps,
    durationInFrames: duration,
    config: { damping: 18, stiffness: 150, mass: 0.75 },
  });

const BackgroundVideo: React.FC<{ startFromFrames?: number }> = ({
  startFromFrames = 270,
}) => (
  <AbsoluteFill style={{ overflow: "hidden", backgroundColor: "#1a1a1a" }}>
    <OffthreadVideo
      src={staticFile("replica1_bg.mp4")}
      muted
      startFrom={startFromFrames}
      style={{
        width: "100%",
        height: "100%",
        objectFit: "cover",
        filter: "blur(13px) saturate(1.08) brightness(1.02)",
        transform: "scale(1.08)",
      }}
    />
    <AbsoluteFill style={{ backgroundColor: "rgba(255,244,213,0.06)" }} />
  </AbsoluteFill>
);

const TextBar: React.FC<{ top: number; delay?: number; width?: number }> = ({
  top,
  delay = 0.45,
  width = 1010,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = appear(frame, fps, delay, 18);
  return (
    <div
      style={{
        position: "absolute",
        left: (1080 - width) / 2,
        top,
        width,
        opacity: p,
        transform: `translateY(${(1 - p) * 45}px) scale(${0.96 + p * 0.04})`,
        transformOrigin: "50% 50%",
      }}
    >
      <Img
        src={staticFile("textbar_2.png")}
        style={{ width: "100%", imageRendering: "pixelated" }}
      />
    </div>
  );
};

const Guven: React.FC<{
  src: string;
  width: number;
  left: number;
  top: number;
  delay?: number;
}> = ({ src, width, left, top, delay = 0.5 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = appear(frame, fps, delay, 20);
  return (
    <Img
      src={staticFile(src)}
      style={{
        position: "absolute",
        width,
        left,
        top,
        imageRendering: "pixelated",
        transform: `translateY(${(1 - p) * 150}px) scale(${0.72 + p * 0.28})`,
        transformOrigin: "50% 100%",
        opacity: interpolate(p, [0, 0.18, 1], [0, 1, 1], clamp),
      }}
    />
  );
};

const Intro: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const fade = interpolate(
    frame,
    [durationInFrames - Math.round(0.35 * fps), durationInFrames],
    [1, 0],
    clamp,
  );
  return (
    <AbsoluteFill style={{ backgroundColor: "#000", opacity: fade }}>
      <OffthreadVideo
        src={staticFile("logo_anim.mp4")}
        muted
        playbackRate={1.6}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

const SceneA: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = appear(frame, fps, 0.05, 18);
  return (
    <AbsoluteFill>
      <div
        style={{
          position: "absolute",
          left: 20,
          top: 140,
          width: 1040,
          transform: `scale(${0.76 + p * 0.24})`,
          transformOrigin: "50% 0%",
          opacity: p,
        }}
      >
        <Img
          src={staticFile("ingame1.png")}
          style={{
            width: "100%",
            imageRendering: "pixelated",
            border: "5px solid rgba(242,237,228,0.78)",
            boxSizing: "border-box",
          }}
        />
      </div>
      <TextBar top={970} delay={0.55} width={1010} />
      <Guven
        src="replica1_guven_neutral.png"
        width={510}
        left={285}
        top={1460}
        delay={0.4}
      />
    </AbsoluteFill>
  );
};

const elementIcons = [
  "icon_wind_01_framed_400.png",
  "icon_water_01_framed_400.png",
  "icon_rock_01_framed_400.png",
  "icon_nature_01_framed_400.png",
  "icon_metal_01_framed_400.png",
  "icon_frost_01_framed_400.png",
  "icon_fire_01_framed_400.png",
  "icon_electricty_01_framed_400.png",
];

const SceneC: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cx = 540;
  const cy = 575;
  const radius = 305;
  const iconSize = 142;
  return (
    <AbsoluteFill>
      <BackgroundVideo startFromFrames={54} />
      <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
        {elementIcons.map((_, index) => {
          const angle = (index / elementIcons.length) * Math.PI * 2 - Math.PI / 2;
          const p = appear(frame, fps, 0.08 + index * 0.055, 17);
          return (
            <line
              key={index}
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(angle) * (radius - 45) * p}
              y2={cy + Math.sin(angle) * (radius - 45) * p}
              stroke="#eee6ba"
              strokeWidth={8}
              strokeLinecap="round"
              style={{ filter: "drop-shadow(0 0 5px rgba(255,243,178,0.75))" }}
            />
          );
        })}
        <circle cx={cx} cy={cy} r={18} fill="#ff2a10" />
        <circle cx={cx} cy={cy} r={9} fill="#ff6c16" />
      </svg>
      {elementIcons.map((src, index) => {
        const angle = (index / elementIcons.length) * Math.PI * 2 - Math.PI / 2;
        const p = appear(frame, fps, 0.18 + index * 0.1, 18);
        return (
          <Img
            key={src}
            src={staticFile(src)}
            style={{
              position: "absolute",
              left: cx + Math.cos(angle) * radius - iconSize / 2,
              top: cy + Math.sin(angle) * radius - iconSize / 2,
              width: iconSize,
              height: iconSize,
              imageRendering: "pixelated",
              transform: `scale(${p})`,
              filter: "drop-shadow(0 5px 10px rgba(0,0,0,0.45))",
            }}
          />
        );
      })}
      <TextBar top={1060} delay={1.15} width={1040} />
      <Guven
        src="guven_important.png"
        width={520}
        left={280}
        top={1480}
        delay={1.05}
      />
    </AbsoluteFill>
  );
};

const stats = [
  {
    src: "bar_2_rgba.png",
    fill: 0.97,
    imgW: 1320,
    inner: { left: 357, top: 126, width: 916, height: 151 },
  },
  {
    src: "bar_5_rgba.png",
    fill: 0.31,
    imgW: 1308,
    inner: { left: 347, top: 132, width: 918, height: 155 },
  },
  {
    src: "bar_4_rgba.png",
    fill: 0.7,
    imgW: 1322,
    inner: { left: 358, top: 125, width: 917, height: 150 },
  },
  {
    src: "bar_3_rgba.png",
    fill: 0.23,
    imgW: 1301,
    inner: { left: 359, top: 119, width: 892, height: 146 },
  },
];

const StatBar: React.FC<{
  index: number;
  src: string;
  fill: number;
  imgW: number;
  inner: { left: number; top: number; width: number; height: number };
}> = ({ index, src, fill, imgW, inner }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const enter = appear(frame, fps, 0.12 + index * 0.25, 15);
  const grow = appear(frame, fps, 0.48 + index * 0.25, 22);
  const width = 800;
  const scale = width / imgW;
  const reveal = inner.width * scale * Math.min(1, fill * grow);
  return (
    <div
      style={{
        position: "absolute",
        left: 110,
        top: 20 + index * 340,
        width,
        transform: `translateX(${(1 - enter) * (index % 2 === 0 ? -1080 : 1080)}px)`,
      }}
    >
      <Img src={staticFile(src)} style={{ width: "100%", imageRendering: "pixelated" }} />
      <div
        style={{
          position: "absolute",
          left: inner.left * scale + reveal,
          top: inner.top * scale,
          width: inner.width * scale - reveal,
          height: inner.height * scale,
          backgroundColor: "rgba(5,4,10,0.88)",
        }}
      />
    </div>
  );
};

const SceneD: React.FC = () => (
  <AbsoluteFill>
    <BackgroundVideo startFromFrames={105} />
    {stats.map((stat, index) => (
      <StatBar key={stat.src} index={index} {...stat} />
    ))}
    <TextBar top={1400} delay={1.35} width={1000} />
  </AbsoluteFill>
);

const Sword: React.FC<{ direction: -1 | 1; motion: number }> = ({ direction, motion }) => {
  const rotation = direction * (17 + motion * 27);
  return (
    <g transform={`translate(255 190) rotate(${rotation})`}>
      <path
        d="M -14 -142 L 14 -142 L 20 78 L 0 112 L -20 78 Z"
        fill={direction === -1 ? "#bdd7e6" : "#d6e5ee"}
        stroke="#18202a"
        strokeWidth={6}
      />
      <rect x={-48} y={66} width={96} height={22} rx={4} fill="#c39038" stroke="#1a1821" strokeWidth={6} />
      <rect x={-10} y={84} width={20} height={60} rx={4} fill="#8d5323" stroke="#1a1821" strokeWidth={6} />
      <circle cx={0} cy={150} r={12} fill="#d5a03f" stroke="#1a1821" strokeWidth={5} />
    </g>
  );
};

const ThoughtBubble: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const p = appear(frame, fps, 0.35, 16);
  const motion = (Math.sin((frame / fps) * Math.PI * 2) + 1) / 2;
  return (
    <div
      style={{
        position: "absolute",
        left: 515,
        top: 690,
        width: 535,
        height: 500,
        transform: `scale(${p})`,
        transformOrigin: "0% 100%",
      }}
    >
      <svg width={535} height={500} viewBox="0 0 535 500">
        <path
          d="M79 64 L154 42 L222 51 L275 35 L348 53 L405 48 L461 83 L483 133 L506 188 L492 255 L505 315 L462 359 L408 390 L337 383 L283 410 L214 391 L153 404 L112 364 L55 341 L46 279 L25 224 L48 170 L44 111 Z"
          fill="#fff"
          stroke="#090909"
          strokeWidth={13}
          strokeLinejoin="miter"
        />
        <circle cx={62} cy={424} r={25} fill="#fff" stroke="#090909" strokeWidth={10} />
        <circle cx={17} cy={475} r={13} fill="#fff" stroke="#090909" strokeWidth={8} />
        <Sword direction={-1} motion={motion} />
        <Sword direction={1} motion={motion} />
      </svg>
    </div>
  );
};

const SceneE: React.FC = () => (
  <AbsoluteFill>
    <TextBar top={120} delay={0.1} width={1040} />
    <ThoughtBubble />
    <Guven
      src="replica1_guven_neutral.png"
      width={600}
      left={225}
      top={1440}
      delay={0.2}
    />
  </AbsoluteFill>
);

const LightLeak: React.FC = () => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const opacity = interpolate(
    frame,
    [0, Math.round(durationInFrames * 0.45), durationInFrames],
    [0, 0.92, 0],
    clamp,
  );
  return (
    <AbsoluteFill style={{ opacity, mixBlendMode: "screen" }}>
      <OffthreadVideo
        src={staticFile("lightleak.mp4")}
        muted
        playbackRate={1.25}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
    </AbsoluteFill>
  );
};

export const Replica1: React.FC = () => (
  <AbsoluteFill style={{ backgroundColor: "#000", overflow: "hidden" }}>
    <BackgroundVideo />
    <Sequence from={0} durationInFrames={90} layout="none">
      <Intro />
    </Sequence>
    <Sequence from={90} durationInFrames={129} layout="none">
      <SceneA />
    </Sequence>
    <Sequence from={219} durationInFrames={126} layout="none">
      <SceneC />
    </Sequence>
    <Sequence from={345} durationInFrames={135} layout="none">
      <SceneD />
    </Sequence>
    <Sequence from={480} durationInFrames={120} layout="none">
      <SceneE />
    </Sequence>
    <Sequence from={208} durationInFrames={23} layout="none">
      <LightLeak />
    </Sequence>
    <Sequence from={334} durationInFrames={24} layout="none">
      <LightLeak />
    </Sequence>
    <Sequence from={468} durationInFrames={24} layout="none">
      <LightLeak />
    </Sequence>
  </AbsoluteFill>
);
