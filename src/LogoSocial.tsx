import React from "react";
import {
  AbsoluteFill,
  OffthreadVideo,
  staticFile,
  useCurrentFrame,
  useVideoConfig,
  spring,
  interpolate,
} from "remotion";
import { loadFont } from "@remotion/google-fonts/Montserrat";

const { fontFamily } = loadFont("normal", {
  weights: ["600"],
  subsets: ["latin"],
});

const ICON = 72;
const ROW_GAP = 24;
const MARGIN_RIGHT = 40;
const MARGIN_BOTTOM = 40;

const InstagramIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none">
    <rect
      x="2.2"
      y="2.2"
      width="19.6"
      height="19.6"
      rx="5.4"
      stroke="#ffffff"
      strokeWidth="2"
    />
    <circle cx="12" cy="12" r="4.6" stroke="#ffffff" strokeWidth="2" />
    <circle cx="17.6" cy="6.4" r="1.5" fill="#ffffff" />
  </svg>
);

const TikTokIcon: React.FC<{ size: number }> = ({ size }) => (
  <svg width={size} height={size} viewBox="0 0 24 24">
    <path
      fill="#ffffff"
      d="M12.53.02C13.84 0 15.14.01 16.44 0c.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"
    />
  </svg>
);

const SocialRow: React.FC<{
  icon: React.ReactNode;
  iconAtS: number;
  textAtS: number;
}> = ({ icon, iconAtS, textAtS }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();

  // Ikon: yumusak fade + hafif scale (once ikon gelir)
  const iconS = spring({
    frame: frame - Math.round(iconAtS * fps),
    fps,
    config: { damping: 200 },
    durationInFrames: Math.round(0.8 * fps),
  });
  const iconScale = interpolate(iconS, [0, 1], [0.55, 1]);

  // Text: ikonun arkasindan sola dogru suzulur
  const textS = spring({
    frame: frame - Math.round(textAtS * fps),
    fps,
    config: { damping: 200 },
    durationInFrames: Math.round(1.0 * fps),
  });
  const textX = interpolate(textS, [0, 1], [90, 0]);

  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "flex-end",
        gap: 22,
      }}
    >
      <span
        style={{
          fontFamily,
          fontWeight: 600,
          fontSize: 34,
          letterSpacing: "0.04em",
          color: "#ffffff",
          textShadow: "0 2px 8px rgba(0,0,0,0.7)",
          lineHeight: 1,
          transform: `translateX(${textX}px)`,
          opacity: textS,
        }}
      >
        yourstudio
      </span>
      <div
        style={{
          width: ICON,
          height: ICON,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          filter: "drop-shadow(0 2px 8px rgba(0,0,0,0.7))",
          transform: `scale(${iconScale})`,
          opacity: iconS,
        }}
      >
        {icon}
      </div>
    </div>
  );
};

export const LogoSocial: React.FC = () => {
  return (
    <AbsoluteFill style={{ backgroundColor: "#000" }}>
      <OffthreadVideo
        src={staticFile("logo_anim_1.mp4")}
        muted
        style={{ width: "100%", height: "100%", objectFit: "cover" }}
      />
      <div
        style={{
          position: "absolute",
          right: MARGIN_RIGHT,
          bottom: MARGIN_BOTTOM,
          display: "flex",
          flexDirection: "column",
          gap: ROW_GAP,
        }}
      >
        <SocialRow
          icon={<InstagramIcon size={ICON} />}
          iconAtS={1.0}
          textAtS={1.45}
        />
        <SocialRow
          icon={<TikTokIcon size={64} />}
          iconAtS={1.25}
          textAtS={1.7}
        />
      </div>
    </AbsoluteFill>
  );
};
