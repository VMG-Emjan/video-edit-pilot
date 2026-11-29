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

// Bos diyalog cercevesi — metni insan manuel ekler
export const DialogFrame: React.FC<{
  top: number;
  height: number;
  appearAt?: number;
}> = ({ top, height, appearAt = 0.5 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({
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
        opacity: interpolate(s, [0, 0.4], [0, 1], { extrapolateRight: "clamp" }),
        transform: `translateY(${(1 - s) * 60}px)`,
        background: "#17102bee",
        border: "14px solid #a85a38",
        outline: "5px solid #2a5d4e",
        outlineOffset: "-24px",
        boxShadow: "inset 0 0 0 10px #c4a35a, 0 10px 30px rgba(0,0,0,0.5)",
        boxSizing: "border-box",
        zIndex: 3,
      }}
    />
  );
};

export const PixelSprite: React.FC<{
  src: string;
  x: number;
  y: number;
  scale: number;
  appearAt: number;
  flip?: boolean;
}> = ({ src, x, y, scale, appearAt, flip }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({
    frame: frame - Math.floor(appearAt * fps),
    fps,
    config: { damping: 11, mass: 0.8 },
  });
  const size = 320 * scale;
  return (
    <div
      style={{
        position: "absolute",
        left: x - size / 2,
        top: y - size / 2 + (1 - s) * 300,
        width: size,
        height: size,
        opacity: interpolate(s, [0, 0.25], [0, 1], { extrapolateRight: "clamp" }),
        transform: `scale(${0.6 + 0.4 * s}) ${flip ? "scaleX(-1)" : ""}`,
        zIndex: 2,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
      />
    </div>
  );
};

export const IconCircle: React.FC<{ icons: string[] }> = ({ icons }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const cx = 540;
  const cy = 720;
  const R = 400;
  const iconSize = 170;
  return (
    <>
      <svg
        width={1080}
        height={1920}
        style={{ position: "absolute", inset: 0, zIndex: 1 }}
      >
        {icons.map((_, i) => {
          const a = (i / icons.length) * Math.PI * 2 - Math.PI / 2;
          const lineIn = spring({
            frame: frame - Math.floor((0.5 + i * 0.35) * fps) - 12,
            fps,
            config: { damping: 20 },
          });
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={cx + Math.cos(a) * R * lineIn}
              y2={cy + Math.sin(a) * R * lineIn}
              stroke="rgba(240,240,255,0.55)"
              strokeWidth={4}
            />
          );
        })}
      </svg>
      {icons.map((icon, i) => {
        const a = (i / icons.length) * Math.PI * 2 - Math.PI / 2;
        const s = spring({
          frame: frame - Math.floor((0.5 + i * 0.35) * fps),
          fps,
          config: { damping: 12, mass: 0.7 },
        });
        return (
          <div
            key={icon}
            style={{
              position: "absolute",
              left: cx + Math.cos(a) * R - iconSize / 2,
              top: cy + Math.sin(a) * R - iconSize / 2,
              width: iconSize,
              height: iconSize,
              transform: `scale(${s})`,
              zIndex: 2,
            }}
          >
            <Img
              src={staticFile(icon)}
              style={{
                width: "100%",
                height: "100%",
                imageRendering: "pixelated",
                filter: "drop-shadow(0 6px 14px rgba(0,0,0,0.5))",
              }}
            />
          </div>
        );
      })}
    </>
  );
};

export const ImageStatBar: React.FC<{
  src: string;
  fill: number;
  top: number;
  appearAt: number;
  imgW: number;
  imgH: number;
  inner: { l: number; t: number; w: number; h: number };
}> = ({ src, fill, top, appearAt, imgW, imgH, inner }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const slideIn = spring({
    frame: frame - Math.floor(appearAt * fps),
    fps,
    config: { damping: 15, mass: 0.8 },
  });
  const fillGrow = spring({
    frame: frame - Math.floor((appearAt + 0.5) * fps),
    fps,
    config: { damping: 18 },
  });
  // Bar art icindeki dolum bolgesi bars_meta.json'dan (inner, kaynak px);
  // dolum: sanatin kendisi gorunur, dolmamis kisim karanlik ortuyle kapali.
  const W = 980;
  const k = W / imgW;
  const revealed = inner.w * k * Math.min(1, fill * fillGrow);
  return (
    <div
      style={{
        position: "absolute",
        top,
        left: 50,
        width: W,
        height: imgH * k,
        transform: `translateX(${(1 - slideIn) * -1100}px)`,
        zIndex: 2,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{ width: "100%", imageRendering: "pixelated" }}
      />
      <div
        style={{
          position: "absolute",
          left: inner.l * k + revealed,
          top: inner.t * k,
          width: inner.w * k - revealed,
          height: inner.h * k,
          background: "rgba(5, 4, 10, 0.82)",
        }}
      />
    </div>
  );
};

// Sabit kose oyun amblemi — logo-outro DISINDAKI her sahnede (senaryo kurali)
export const CornerEmblem: React.FC<{ src: string; size?: number }> = ({
  src,
  size = 150,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({
    frame: frame - Math.floor(0.2 * fps),
    fps,
    config: { damping: 14, mass: 0.7 },
  });
  return (
    <div
      style={{
        position: "absolute",
        top: 40,
        right: 40,
        width: size,
        height: size,
        transform: `scale(${s})`,
        zIndex: 4,
      }}
    >
      <Img
        src={staticFile(src)}
        style={{
          width: "100%",
          height: "100%",
          imageRendering: "pixelated",
          filter: "drop-shadow(0 4px 10px rgba(0,0,0,0.6))",
        }}
      />
    </div>
  );
};

export const LogoOutro: React.FC<{
  video: string;
  popupSprite?: { src: string; appearAt: number };
}> = ({ video, popupSprite }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const pop = popupSprite
    ? spring({
        frame: frame - Math.floor(popupSprite.appearAt * fps),
        fps,
        config: { damping: 10, mass: 0.7 },
      })
    : 0;
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo
        src={staticFile(video)}
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
        muted
      />
      {popupSprite ? (
        <div
          style={{
            position: "absolute",
            bottom: 60,
            right: -80 + pop * 200,
            width: 420,
            height: 420,
            transform: `rotate(${-8 + pop * 8}deg)`,
          }}
        >
          <Img
            src={staticFile(popupSprite.src)}
            style={{ width: "100%", height: "100%", imageRendering: "pixelated" }}
          />
        </div>
      ) : null}
    </AbsoluteFill>
  );
};
