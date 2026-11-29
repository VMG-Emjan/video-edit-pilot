import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";

// ============================================================================
// logointro.tsx — logo-vortex-intro (4 fazlı sinematik logo stinger) +
// CornerLogo (tüm video boyunca sağ üstte yüzen kalıcı crystal).
//
// 4 faz (saniye): P1 Düşüş (gravity accel + motion-blur/rüzgar) → P2 Çarpma
// (ekran sarsıntısı + zemin dalgası) → P3 Vortex yutulma (logo bükülür,
// 0'a küçülür, çarpma noktasındaki girdaba çekilir) → P4 Sağ-üstte 2. vortex
// açılır, crystal dönerek çıkar, büyür, yüzen idle'a oturur.
//
// KALICI KÖŞE = saf Remotion (ffmpeg webm overlay YOK). Intro'nun P4 float
// formülü ile CornerLogo float formülü BİREBİR aynı (ham global frame) →
// scene16→scene12 kesiminde crystal aynı konum/dönüşte = seamless devir.
// Not: scene16 ilk sahne olduğu için scene-local frame == global frame.
// ============================================================================

// --- Yüzen idle: ham frame'e bağlı deterministik (intro + CornerLogo paylaşır) ---
const floatOffset = (frame: number, fps: number) => ({
  y: Math.sin((frame / fps) * Math.PI * 1.0) * 10,       // ±10px, ~0.5Hz yavaş salınım
  rot: Math.sin((frame / fps) * Math.PI * 0.7) * 3,      // ±3° hafif sway
});

// --- Vortex çizimi (perspektifli disk: ry = rx*0.5) — hem yutulma hem çıkış ---
const Vortex: React.FC<{ cx: number; cy: number; open: number; spin: number; scale: number; color?: string }> = ({
  cx, cy, open, spin, scale, color = "#ffae4a",
}) => {
  if (open <= 0.001) return null;
  const R = 200 * scale;
  return (
    <g opacity={open}>
      <circle cx={cx} cy={cy} r={44 * scale} fill={color} opacity={0.45} style={{ filter: "blur(20px)" }} />
      {[0, 1, 2].map((i) => (
        <ellipse
          key={i}
          cx={cx} cy={cy}
          rx={R * (1 - i * 0.24)} ry={R * 0.5 * (1 - i * 0.24)}
          fill="none" stroke={color} strokeWidth={6 - i}
          strokeDasharray={`${26 - i * 5} 16`}
          transform={`rotate(${spin * (i % 2 ? -1 : 1)} ${cx} ${cy})`}
          opacity={0.85 - i * 0.2}
          style={{ filter: `drop-shadow(0 0 10px ${color})` }}
        />
      ))}
      {Array.from({ length: 14 }).map((_, i) => {
        const a = (i / 14) * Math.PI * 2 + (spin * Math.PI) / 90;
        const rr = R * (0.22 + 0.78 * ((i % 7) / 7));
        return <circle key={i} cx={cx + Math.cos(a) * rr} cy={cy + Math.sin(a) * rr * 0.5} r={3 + (i % 3)} fill={color} opacity={0.9} />;
      })}
    </g>
  );
};

export const CornerLogo: React.FC<{ src: string; cx: number; cy: number; w: number; fromFrame?: number; toFrame?: number }> = ({
  src, cx, cy, w, fromFrame = 0, toFrame,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  if (frame < fromFrame) return null;
  if (toFrame != null && frame >= toFrame) return null; // kapanış sahnesinde gizle
  const f = floatOffset(frame, fps);
  const h = w * 0.5;
  return (
    <div style={{ position: "absolute", left: cx - w / 2, top: cy - h / 2 + f.y, width: w, transform: `rotate(${f.rot}deg)`, transformOrigin: "50% 50%", zIndex: 20, filter: "drop-shadow(0 0 16px rgba(255,150,60,0.5))" }}>
      <Img src={staticFile(src)} style={{ width: "100%" }} />
    </div>
  );
};

export const LogoVortexIntro: React.FC<{
  fallSrc?: string; crystalSrc?: string;
  cornerX?: number; cornerY?: number; crystalW?: number; fallW?: number;
}> = ({
  fallSrc = "Unshaped.png", crystalSrc = "unshaped_crystal_icon_02.png",
  cornerX = 953, cornerY = 175, crystalW = 460, fallW = 440,
}) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // ---- faz zamanları (s) ----
  const impactT = 1.2;
  const swStart = 1.6, swEnd = 2.7;
  const reStart = 2.7, reEnd = 4.3;

  // ---- P1 Düşüş: gravity (quadratic accel) ----
  const startY = -260, impactY = 1500;               // logo MERKEZ y'si
  const fallP = interpolate(t, [0, impactT], [0, 1], { extrapolateRight: "clamp" });
  const fallEase = fallP * fallP;                     // ivmeli
  const logoY = startY + (impactY - startY) * fallEase;
  const vel = fallP;                                  // 0..1 hız vekili (blur/streak şiddeti)

  // ---- P2 Çarpma: sarsıntı + zemin dalgası ----
  const sImp = t - impactT;
  const shakeAmp = sImp >= 0 ? interpolate(sImp, [0, 0.45], [18, 0], { extrapolateRight: "clamp" }) : 0;
  const shakeX = shakeAmp * Math.sin(sImp * fps * 0.9);
  const shakeY = shakeAmp * Math.cos(sImp * fps * 1.15) * 0.6;

  // ---- P3 Yutulma: bük + 0'a küçül + vortex ----
  const swP = interpolate(t, [swStart, swEnd], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const logoAlive = t < swEnd;
  const logoScale = t < swStart ? 1 : 1 - swP;
  const logoRot = t < swStart ? 0 : swP * 720;       // 2 tur bük
  // yutma vortexi (çarpma noktasında)
  const swVortexOpen = interpolate(t, [swStart, swStart + 0.25, swEnd + 0.15, swEnd + 0.45], [0, 1, 1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const swSpin = (t - swStart) * 620;

  // ---- P4 Çıkış: sağ-üst vortex + crystal dönerek çıkar → yüzen idle ----
  const reP = interpolate(t, [reStart, reEnd], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const crystalAlive = t >= reStart;
  const settled = reP >= 1;
  const f = floatOffset(frame, fps);
  const reVortexOpen = interpolate(t, [reStart, reStart + 0.2, reEnd - 0.1, reEnd + 0.15], [0, 1, 0.9, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  const reSpin = (t - reStart) * 560;
  const crystalScale = interpolate(reP, [0, 1], [0, 1]);         // 0→orijinal
  const crystalRot = settled ? f.rot : (1 - reP) * 900;         // hızlı→otur
  const crystalYoff = settled ? f.y : 0;
  const crystalH = crystalW * 0.5;

  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 42%, #17131f 0%, #0a0812 72%)" }}>
      {/* ekran sarsıntısı: her şey bu sarılan katmanda kayar */}
      <AbsoluteFill style={{ transform: `translate(${shakeX}px, ${shakeY}px)` }}>
        {/* --- SVG efekt katmanı: rüzgar + dalga + vortexler --- */}
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
          {/* P1 rüzgar/hız çizgileri (düşüşte, logonun üstünde) */}
          {t < impactT && vel > 0.15 && Array.from({ length: 6 }).map((_, i) => {
            const lx = 540 - 150 + i * 60 + (i % 2 ? 12 : -12);
            const len = 70 + vel * 220;
            const yTop = logoY - 120 - (i % 3) * 40;
            return <line key={i} x1={lx} y1={yTop - len} x2={lx} y2={yTop} stroke="#cfe3ff" strokeWidth={3} strokeLinecap="round" opacity={0.12 + vel * 0.28} />;
          })}
          {/* P2 zemin dalgası: genişleyen elips halkalar (çarpma noktası) */}
          {sImp >= 0 && sImp < 0.7 && [0, 1].map((i) => {
            const rp = interpolate(sImp, [i * 0.12, 0.7], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
            const rx = 40 + rp * 420;
            return <ellipse key={i} cx={540} cy={impactY + 60} rx={rx} ry={rx * 0.28} fill="none" stroke="#ffbe6a" strokeWidth={5 - i * 2} opacity={(1 - rp) * 0.7} style={{ filter: "drop-shadow(0 0 8px #ffbe6a)" }} />;
          })}
          {/* P2 toz parçacıkları */}
          {sImp >= 0 && sImp < 0.6 && Array.from({ length: 10 }).map((_, i) => {
            const a = (i / 10) * Math.PI - Math.PI;                 // üst yarım
            const rp = interpolate(sImp, [0, 0.6], [0, 1], { extrapolateRight: "clamp" });
            const dist = rp * (120 + (i % 4) * 40);
            return <circle key={i} cx={540 + Math.cos(a) * dist} cy={impactY + 40 + Math.sin(a) * dist * 0.6} r={4 - (i % 3)} fill="#d9c39a" opacity={(1 - rp) * 0.8} />;
          })}
          {/* P3 yutma vortexi */}
          <Vortex cx={540} cy={impactY + 40} open={swVortexOpen} spin={swSpin} scale={1} />
          {/* P4 çıkış vortexi (sağ üst) */}
          <Vortex cx={cornerX} cy={cornerY} open={reVortexOpen} spin={reSpin} scale={0.62} />
        </svg>

        {/* P1-P3 düşen/yutulan logo (motion-blur hayaletleri + ana) */}
        {logoAlive && (
          <>
            {t < impactT && vel > 0.2 && [3, 2, 1].map((k) => (
              <div key={k} style={{ position: "absolute", left: 540 - fallW / 2, top: (logoY - k * (12 + vel * 46)) - (fallW * 0.5) / 2, width: fallW, opacity: 0.12 * (0.5 + vel), zIndex: 2 }}>
                <Img src={staticFile(fallSrc)} style={{ width: "100%" }} />
              </div>
            ))}
            <div style={{ position: "absolute", left: 540 - fallW / 2, top: logoY - (fallW * 0.5) / 2, width: fallW, transform: `scale(${logoScale}) rotate(${logoRot}deg)`, transformOrigin: "50% 50%", zIndex: 3, filter: "drop-shadow(0 6px 16px rgba(0,0,0,0.5))" }}>
              <Img src={staticFile(fallSrc)} style={{ width: "100%" }} />
            </div>
          </>
        )}

        {/* P4 çıkan crystal (sağ üst) → yüzen idle */}
        {crystalAlive && (
          <div style={{ position: "absolute", left: cornerX - crystalW / 2, top: cornerY - crystalH / 2 + crystalYoff, width: crystalW, transform: `scale(${crystalScale}) rotate(${crystalRot}deg)`, transformOrigin: "50% 50%", zIndex: 4, filter: "drop-shadow(0 0 16px rgba(255,150,60,0.5))" }}>
            <Img src={staticFile(crystalSrc)} style={{ width: "100%" }} />
          </div>
        )}
      </AbsoluteFill>
    </AbsoluteFill>
  );
};
