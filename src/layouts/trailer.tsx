import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig } from "remotion";
import { SpriteAnim } from "./sprites";
import { ContentGate } from "./core";

// ============================================================================
// trailer.tsx — Senaryo "Short Tanıtım Videosu" (sinematik, sessiz, metinsiz).
// Devlog stat-anlatım formatı DEĞİL → güven büstü + yazı barı YOK (bu videoda
// anlatıcı UI yok, ses voice-over olarak insan tarafından eklenir). Logo bu
// videoda MERKEZ konsept: gökten düşer (rule-7 "logo yalnız outro" senaryo
// gereği bilinçli aşıldı). Metin RENDER edilmez kuralı korunur.
//
// 3 blok:
//   trailer-intro  : oyun dünyası glimpse + kamera push-in + merkez ışık toplanır
//   logo-drop      : logo gökten düşer → çarpma (shake+flash+halka+çatlak) → ilahi ışık
//   trailer-montage: hızlı gameplay kesitleri (saldırı/büyü/dash/final) impact-cut'la
// ============================================================================

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const GOLD = "#ffd66b";
const MAGIC = "#b06bff";
const CYAN = "#5ad0ff";
const RED = "#ff5a5a";

// Sahne başı beyaz "impact-cut" parlaması — Series hard-cut'ını satar.
const CutFlash: React.FC<{ localFrame: number; fps: number; dur?: number; color?: string }> = ({ localFrame, fps, dur = 0.14, color = "#ffffff" }) => {
  const o = interpolate(localFrame, [0, dur * fps], [1, 0], { extrapolateRight: "clamp", extrapolateLeft: "clamp" });
  if (o <= 0.001) return null;
  return <AbsoluteFill style={{ background: color, opacity: o, zIndex: 40, pointerEvents: "none" }} />;
};

// Karakter altı zemin gölgesi (montaj sprite'ları uçmasın).
const GroundShadow: React.FC<{ cx: number; cy: number; rx?: number; op?: number }> = ({ cx, cy, rx = 200, op = 0.45 }) => (
  <div style={{ position: "absolute", left: cx - rx, top: cy - rx * 0.16, width: rx * 2, height: rx * 0.32, borderRadius: "50%", background: `radial-gradient(closest-side, rgba(0,0,0,${op}), transparent)`, zIndex: 1 }} />
);

// ============================================================================
// Layout: trailer-intro — "Selam beyler, biz bir oyun yaptık." (voice cue)
// Oyun dünyasından glimpse, yavaş kamera push-in, başta kısa sarsıntı, sonda
// merkezde toplanan ışık (logo düşüşüne hazırlık).
// ============================================================================
export const TrailerIntro: React.FC<{ src?: string }> = ({ src = "ingame1.png" }) => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const dur = durationInFrames / fps;

  // yavaş push-in (kamera hafifçe öne yaklaşır)
  const zoom = interpolate(frame, [0, durationInFrames], [1.14, 1.26], { extrapolateRight: "clamp" });
  // başta kısa el-kamera sarsıntısı
  const shk = t < 0.35 ? (0.35 - t) / 0.35 : 0;
  const sx = Math.sin(frame * 1.7) * 26 * shk;
  const sy = Math.cos(frame * 2.3) * 20 * shk;
  // giriş fade-in
  const fadeIn = interpolate(frame, [0, 0.3 * fps], [0, 1], { extrapolateRight: "clamp" });
  // sonda merkez ışık toplanır
  const gather = smooth(clamp01((t - (dur - 1.1)) / 1.0));

  return (
    <AbsoluteFill style={{ backgroundColor: "#0a0a0f" }}>
      <ContentGate>
        <AbsoluteFill style={{ opacity: fadeIn, transform: `scale(${zoom}) translate(${sx}px,${sy}px)`, transformOrigin: "50% 46%" }}>
          <Img src={staticFile(src)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} />
        </AbsoluteFill>
        {/* sinematik vignette + hafif renk */}
        <AbsoluteFill style={{ background: "radial-gradient(75% 60% at 50% 44%, transparent 40%, rgba(4,3,8,0.72) 100%)", zIndex: 2 }} />
        <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(6,4,12,0.35), transparent 30%, transparent 74%, rgba(6,4,12,0.55))", zIndex: 2 }} />
        {/* merkezde toplanan ışık — logo düşüşüne hazırlık */}
        {gather > 0.01 && (
          <>
            <div style={{ position: "absolute", left: 540 - 260, top: 700 - 260, width: 520, height: 520, borderRadius: "50%", background: `radial-gradient(circle, ${GOLD}cc, ${GOLD}22 45%, transparent 68%)`, opacity: gather * 0.9, transform: `scale(${0.4 + gather * 0.9})`, zIndex: 3, filter: "blur(2px)" }} />
            <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 3, opacity: gather }}>
              {Array.from({ length: 10 }).map((_, i) => {
                const a = (i / 10) * Math.PI * 2;
                const local = (t * 0.8 + i / 10) % 1;
                const r = (1 - local) * 300 + 30;
                return <rect key={i} x={540 + Math.cos(a) * r - 6} y={700 + Math.sin(a) * r - 6} width={12} height={12} rx={3} fill={GOLD} opacity={(1 - local) * gather} style={{ filter: `drop-shadow(0 0 8px ${GOLD})` }} />;
              })}
            </svg>
          </>
        )}
      </ContentGate>
    </AbsoluteFill>
  );
};

// ============================================================================
// Layout: logo-drop — Unshaped logosu gökten düşer, merkeze çarpar (kamera
// sarsıntısı + beyaz parlama + genişleyen ışık halkası + çatlayan logo), sonra
// ilahi ışık sütunu yukarıdan süzülüp logoyu aydınlatır. `huray1` çarpmaya senk.
// ============================================================================
type LogoDropParams = { logo?: string; cracked?: string; landAt?: number };
export const LogoDrop: React.FC<LogoDropParams> = ({ logo = "logo_primary.png", cracked = "logo_cracked.png", landAt = 1.2 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  const LOGO_W = 780;
  const LAND_Y = 720; // logo üst kenarı iniş konumu (üst-merkez, safe-zone)
  const START_Y = -560;

  // düşüş: ivmeli (ease-in), landAt'te yere değer
  const fallK = clamp01(t / landAt);
  const easedFall = fallK * fallK; // hızlanarak düşer
  const preY = lerp(START_Y, LAND_Y, easedFall);
  // çarpma sonrası küçük sıçrama (spring settle)
  const settle = spring({ frame: frame - Math.round(landAt * fps), fps, config: { damping: 9, mass: 0.6 }, durationInFrames: 40 });
  const bounce = t >= landAt ? -(1 - settle) * 46 : 0; // yukarı sekip oturur
  const logoY = (t < landAt ? preY : LAND_Y) + bounce;

  const landed = t >= landAt;
  const sinceLand = t - landAt;

  // çarpma kamera sarsıntısı (sönümlenen)
  const shakeAmt = landed ? Math.max(0, 1 - sinceLand / 0.45) : 0;
  const sx = Math.sin(frame * 2.3) * 34 * shakeAmt;
  const sy = Math.cos(frame * 3.1) * 24 * shakeAmt;

  // çarpma beyaz patlaması
  const impactFlash = landed ? Math.max(0, 1 - sinceLand / 0.22) : 0;
  // genişleyen ışık/parça halkası
  const ringK = landed ? clamp01(sinceLand / 0.6) : 0;
  // logo çatlar (çarpmadan sonra kalır — mizahi "Unshaped" vurgusu)
  const showCracked = landed && sinceLand > 0.04;
  // logo düşerken hafif esneme (squash & stretch)
  const stretch = t < landAt ? 1 + easedFall * 0.12 : 1 - impactFlash * 0.14;

  // ilahi ışık sütunu (çarpmadan sonra yukarıdan süzülür)
  const godK = smooth(clamp01((sinceLand - 0.25) / 0.7));
  const logoCx = 540, logoCy = LAND_Y + LOGO_W * 0.5 * 0.5; // yaklaşık logo merkezi

  return (
    <AbsoluteFill style={{ backgroundColor: "#07060e" }}>
      <ContentGate>
        {/* gök: koyu dikey gradyan + hafif üst ışık */}
        <AbsoluteFill style={{ background: "linear-gradient(180deg, #12101f 0%, #0a0912 55%, #060510 100%)" }} />
        <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 900, background: `radial-gradient(60% 100% at 50% 0%, ${GOLD}22, transparent 70%)`, zIndex: 1 }} />

        {/* sarsılan dünya (halka + zemin + logo hepsi birlikte titrer) */}
        <AbsoluteFill style={{ transform: `translate(${sx}px,${sy}px)`, zIndex: 2 }}>
          {/* çarpma zemin çizgisi + toz */}
          {landed && (
            <>
              <div style={{ position: "absolute", left: logoCx - 420, top: LAND_Y + 250, width: 840, height: 8, borderRadius: 4, background: `linear-gradient(90deg, transparent, ${GOLD}, transparent)`, opacity: 1 - ringK * 0.7, filter: `blur(1px) drop-shadow(0 0 16px ${GOLD})`, zIndex: 2 }} />
              {/* toz bulutları */}
              <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1 }}>
                {Array.from({ length: 14 }).map((_, i) => {
                  const dir = i % 2 === 0 ? 1 : -1;
                  const seed = (i * 53) % 100;
                  const p = clamp01(sinceLand / 0.8);
                  const dx = dir * (60 + seed * 5) * smooth(p);
                  const dy = -Math.abs(Math.sin(i)) * 90 * smooth(p);
                  return <circle key={i} cx={logoCx + dx} cy={LAND_Y + 250 + dy} r={(10 + seed * 0.3) * (1 + p)} fill="#2a2438" opacity={(1 - p) * 0.5} />;
                })}
              </svg>
            </>
          )}

          {/* genişleyen ışık halkası */}
          {landed && ringK < 1 && (
            <>
              <div style={{ position: "absolute", left: logoCx - 60, top: LAND_Y + 210, width: 120, height: 120, borderRadius: "50%", border: `${10 + (1 - ringK) * 12}px solid ${GOLD}`, transform: `translate(-0px,0) scale(${0.3 + ringK * 7})`, transformOrigin: "50% 50%", opacity: (1 - ringK) * 0.95, zIndex: 3, filter: `drop-shadow(0 0 30px ${GOLD})` }} />
              <div style={{ position: "absolute", left: logoCx - 160, top: LAND_Y + 110, width: 320, height: 320, borderRadius: "50%", background: `radial-gradient(circle, ${GOLD}88, transparent 62%)`, transform: `scale(${0.4 + ringK * 3})`, opacity: (1 - ringK) * 0.8, zIndex: 2 }} />
            </>
          )}

          {/* ilahi ışık sütunu — yukarıdan aşağı süzülür, logoyu aydınlatır */}
          {godK > 0.01 && (
            <div style={{ position: "absolute", left: 0, top: 0, width: 1080, height: 1920, zIndex: 3, opacity: godK, mixBlendMode: "screen" }}>
              {/* trapez ışık huzmesi */}
              <div style={{ position: "absolute", left: logoCx - 150, top: -20, width: 300, height: LAND_Y + 300, background: `linear-gradient(180deg, ${GOLD}dd, ${GOLD}44 60%, transparent)`, clipPath: "polygon(28% 0, 72% 0, 100% 100%, 0% 100%)", filter: "blur(6px)" }} />
              <div style={{ position: "absolute", left: logoCx - 70, top: -20, width: 140, height: LAND_Y + 260, background: `linear-gradient(180deg, #fff8e0, ${GOLD}66 55%, transparent)`, clipPath: "polygon(30% 0, 70% 0, 92% 100%, 8% 100%)", filter: "blur(3px)" }} />
              {/* tanrı ışını ince çizgiler */}
              <svg width={1080} height={1920} style={{ position: "absolute", inset: 0 }}>
                {Array.from({ length: 7 }).map((_, i) => {
                  const off = (i - 3) * 34;
                  return <line key={i} x1={logoCx + off * 0.3} y1={0} x2={logoCx + off} y2={LAND_Y + 240} stroke={GOLD} strokeWidth={3} opacity={0.35} style={{ filter: `drop-shadow(0 0 6px ${GOLD})` }} />;
                })}
              </svg>
            </div>
          )}

          {/* LOGO */}
          <div style={{ position: "absolute", left: 540 - LOGO_W / 2, top: logoY, width: LOGO_W, transform: `scaleY(${stretch}) scaleX(${2 - stretch})`, transformOrigin: "50% 100%", zIndex: 4, filter: `drop-shadow(0 12px 30px rgba(0,0,0,0.6)) drop-shadow(0 0 ${landed ? 20 + godK * 40 : 0}px ${GOLD})` }}>
            <Img src={staticFile(showCracked ? cracked : logo)} style={{ width: "100%", imageRendering: "pixelated", filter: `brightness(${1 + impactFlash * 0.5 + godK * 0.35})` }} />
          </div>
        </AbsoluteFill>

        {/* tam-ekran çarpma parlaması (sarsıntının dışında) */}
        {impactFlash > 0.01 && <AbsoluteFill style={{ background: "#fff", opacity: impactFlash * 0.85, zIndex: 30, pointerEvents: "none" }} />}
        {/* giriş impact-cut (introdan sert kesme) */}
        <CutFlash localFrame={frame} fps={fps} />
      </ContentGate>
    </AbsoluteFill>
  );
};

// ============================================================================
// Layout: trailer-montage — "Sonra da güzel olan her şeyi koyduk." (voice cue)
// Hızlı gameplay kesitleri, her biri impact-cut (beyaz flaş) ile değişir; son
// karede en güçlü vuruş + kapanış parlaması + wordmark damgası.
// ============================================================================
export const TrailerMontage: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, durationInFrames } = useVideoConfig();
  const t = frame / fps;
  const dur = durationInFrames / fps;

  // 5 beat: [saldırı, büyü, THE CLASH, dash, final]. Final biraz daha uzun.
  const beats = [0.68, 0.68, 0.68, 0.68, dur - 4 * 0.68];
  const starts: number[] = [];
  beats.reduce((acc, b) => { starts.push(acc); return acc + b; }, 0);
  let beat = 0;
  for (let i = 0; i < beats.length; i++) if (t >= starts[i]) beat = i;
  const lt = t - starts[beat];               // beat-yerel saniye
  const lf = frame - Math.round(starts[beat] * fps); // beat-yerel frame

  const CX = 540, GY = 1180; // zemin y
  const SC = 7, CW = 96 * SC;

  // her beat hafif kamera sarsıntısı (girişte güçlü)
  const shk = Math.max(0, 1 - lt / 0.3);
  const sx = Math.sin(frame * 2.1) * 22 * shk;
  const sy = Math.cos(frame * 2.7) * 16 * shk;

  const accent = [GOLD, MAGIC, "#ff8a4c", CYAN, RED][beat];

  return (
    <AbsoluteFill style={{ backgroundColor: "#0b0913" }}>
      <ContentGate>
        {/* dövüş zemini + accent renk yıkaması */}
        <AbsoluteFill style={{ background: "linear-gradient(180deg, #14111f, #0a0812)" }} />
        <AbsoluteFill style={{ background: `radial-gradient(70% 55% at 50% 46%, ${accent}22, transparent 70%)` }} />
        {/* hız çizgileri (her beat girişinde) */}
        <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 1, opacity: shk * 0.7 }}>
          {Array.from({ length: 12 }).map((_, i) => {
            const y = (i * 167) % 1920;
            return <line key={i} x1={-200 + (lt * 3000) % 1600} y1={y} x2={100 + (lt * 3000) % 1600} y2={y} stroke={accent} strokeWidth={4} opacity={0.5} />;
          })}
        </svg>

        <AbsoluteFill style={{ transform: `translate(${sx}px,${sy}px)`, zIndex: 2 }}>
          <GroundShadow cx={CX} cy={GY} rx={230} />

          {/* BEAT 0 — SALDIRI: w_off + geniş kılıç yayı */}
          {beat === 0 && (() => {
            const sw = clamp01(lt / 0.4);
            const cx0 = CX, cy0 = GY - CW * 0.55;
            const a0 = lerp(-2.5, -0.2, smooth(sw));
            return (
              <>
                <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 3 }}>
                  <g opacity={1 - sw * 0.5}>
                    <path d={`M${cx0 + Math.cos(a0 - 0.6) * 340} ${cy0 + Math.sin(a0 - 0.6) * 340} A340 340 0 0 1 ${cx0 + Math.cos(a0) * 340} ${cy0 + Math.sin(a0) * 340}`} fill="none" stroke={GOLD} strokeWidth={22} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 18px ${GOLD})` }} />
                    {Array.from({ length: 6 }).map((_, i) => {
                      const a = a0 - 0.6 + (i / 5) * 0.6;
                      return <circle key={i} cx={cx0 + Math.cos(a) * 340} cy={cy0 + Math.sin(a) * 340} r={10} fill="#fff3c4" opacity={sw} />;
                    })}
                  </g>
                </svg>
                <SpriteAnim sheet="w_off_6.png" frames={6} frameW={96} frame={lf} fps={fps} animFps={16} loop={false} x={CX - CW / 2} y={GY - CW} scale={SC} zIndex={4} filter={`drop-shadow(0 0 14px ${GOLD})`} />
              </>
            );
          })()}

          {/* BEAT 1 — BÜYÜ: m_cast + uçan fireball + patlama */}
          {beat === 1 && (() => {
            const fireK = clamp01((lt - 0.15) / 0.4);
            const fx = lerp(CX + 40, CX + 430, smooth(fireK));
            const fy = GY - CW * 0.5;
            const exploding = lt >= 0.55;
            return (
              <>
                <SpriteAnim sheet="m_cast_6.png" frames={6} frameW={96} frame={lf} fps={fps} animFps={14} x={CX - CW / 2 - 120} y={GY - CW} scale={SC} zIndex={4} filter={`drop-shadow(0 0 18px ${MAGIC}) brightness(1.15)`} />
                {fireK < 1 && lt > 0.15 && (
                  <>
                    <SpriteAnim sheet="fireball_4.png" frames={4} frameW={32} frameH={48} frame={lf} fps={fps} animFps={16} x={fx - 64} y={fy - 96} scale={4} zIndex={5} filter={`hue-rotate(250deg) brightness(1.2) drop-shadow(0 0 18px ${MAGIC})`} />
                    <div style={{ position: "absolute", left: fx - 90, top: fy - 90, width: 180, height: 180, borderRadius: "50%", background: `radial-gradient(circle, ${MAGIC}66, transparent 65%)`, zIndex: 4 }} />
                  </>
                )}
                {exploding && (
                  <SpriteAnim sheet="fireball_expl_6.png" frames={6} frameW={96} frame={lf - Math.round(0.55 * fps)} fps={fps} animFps={14} loop={false} x={CX + 430 - 96 * 3 / 2} y={fy - 96 * 3 / 2} scale={3} zIndex={6} filter={`hue-rotate(250deg) brightness(1.15) drop-shadow(0 0 28px ${MAGIC})`} />
                )}
              </>
            );
          })()}

          {/* BEAT 2 — THE CLASH: iki mermi karşı yönden çarpışır (imza mekanik).
              Ekranda SAYI YOK; ağırlık nabız aurasıyla ima edilir → eşit güç ikisini
              de patlatır, güçlü olan içinden geçer (ateş buzu deler). */}
          {beat === 2 && (() => {
            const meet = 0.34;
            const e = smooth(clamp01(lt / meet));
            const cy = GY - CW * 0.5;
            const iceX = lerp(-140, CX - 40, e);        // soldan buz
            const fireX = lerp(1080 + 80, CX + 40, e);  // sağdan ateş
            const clashing = lt >= meet;
            const burst = clamp01((lt - meet) / 0.34);
            const pulse = 1 + 0.15 * Math.sin(frame * 0.9);
            return (
              <>
                {!clashing && (
                  <>
                    {/* ağırlık auraları — güç ima eder, sayı yok */}
                    <div style={{ position: "absolute", left: iceX - 90, top: cy - 90, width: 180, height: 180, borderRadius: "50%", background: "radial-gradient(circle, #5ad0ff55, transparent 65%)", transform: `scale(${pulse})`, zIndex: 3 }} />
                    <div style={{ position: "absolute", left: fireX - 100, top: cy - 100, width: 200, height: 200, borderRadius: "50%", background: "radial-gradient(circle, #ff7a3a66, transparent 65%)", transform: `scale(${pulse * 1.1})`, zIndex: 3 }} />
                    <SpriteAnim sheet="iceshot_5.png" frames={5} frameW={64} frameH={64} frame={lf} fps={fps} animFps={16} x={iceX - 128} y={cy - 128} scale={4} zIndex={4} filter="brightness(1.15) drop-shadow(0 0 18px #5ad0ff)" />
                    <SpriteAnim sheet="fireball_4.png" frames={4} frameW={32} frameH={48} frame={lf} fps={fps} animFps={16} x={fireX} y={cy - 96} scale={4} flip zIndex={4} filter="brightness(1.25) drop-shadow(0 0 18px #ff7a3a)" />
                  </>
                )}
                {clashing && (
                  <>
                    {/* çarpışma patlaması */}
                    <SpriteAnim sheet="fireball_expl_6.png" frames={6} frameW={96} frame={lf - Math.round(meet * fps)} fps={fps} animFps={16} loop={false} x={CX - 96 * 3 / 2} y={cy - 96 * 3 / 2} scale={3} zIndex={6} filter="brightness(1.2) drop-shadow(0 0 34px #ff9a3c)" />
                    {/* güç şok halkası */}
                    {burst < 1 && (
                      <div style={{ position: "absolute", left: CX - 60, top: cy - 60, width: 120, height: 120, borderRadius: "50%", border: `${14 + (1 - burst) * 12}px solid #ffd0a0`, transform: `scale(${0.4 + burst * 6})`, transformOrigin: "50% 50%", opacity: (1 - burst) * 0.95, zIndex: 5, filter: "drop-shadow(0 0 30px #ff9a3c)" }} />
                    )}
                    {/* güçlü olan (ateş) BUZU DELER — küçük ateş sola devam eder */}
                    {burst > 0.35 && (
                      <SpriteAnim sheet="fireball_4.png" frames={4} frameW={32} frameH={48} frame={lf} fps={fps} animFps={16} x={CX + 40 - (burst - 0.35) * 620} y={cy - 96} scale={4} flip zIndex={5} opacity={1 - burst * 0.5} filter="brightness(1.3) drop-shadow(0 0 16px #ff7a3a)" />
                    )}
                    {/* kıvılcım shard'ları */}
                    <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 5 }}>
                      {Array.from({ length: 10 }).map((_, i) => {
                        const a = (i / 10) * Math.PI * 2;
                        const r = burst * 260;
                        return <rect key={i} x={CX + Math.cos(a) * r - 6} y={cy + Math.sin(a) * r - 6} width={12} height={12} rx={3} fill={i % 2 ? "#ff9a3c" : "#9fe4ff"} opacity={(1 - burst) * 0.9} />;
                      })}
                    </svg>
                  </>
                )}
                {/* çarpışma anı beyaz flaş */}
                {lt >= meet && lt < meet + 0.12 && <AbsoluteFill style={{ background: "#fff", opacity: (1 - (lt - meet) / 0.12) * 0.8, zIndex: 20 }} />}
              </>
            );
          })()}

          {/* BEAT 3 — DASH: w_dash + hız izleri */}
          {beat === 3 && (() => {
            const dashK = smooth(clamp01(lt / 0.5));
            const x = lerp(CX - 380, CX + 60, dashK) - CW / 2;
            return (
              <>
                {/* motion-blur hayaletler */}
                {[0.16, 0.1, 0.05].map((op, i) => (
                  <SpriteAnim key={i} sheet="w_dash_4.png" frames={4} frameW={96} frame={lf} fps={fps} animFps={16} x={x - (i + 1) * 90} y={GY - CW} scale={SC} zIndex={3} opacity={op} filter={`drop-shadow(0 0 8px ${CYAN})`} />
                ))}
                <SpriteAnim sheet="w_dash_4.png" frames={4} frameW={96} frame={lf} fps={fps} animFps={16} x={x} y={GY - CW} scale={SC} zIndex={4} filter={`drop-shadow(0 0 16px ${CYAN}) brightness(1.1)`} />
                <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 2 }}>
                  {Array.from({ length: 8 }).map((_, i) => {
                    const yy = GY - CW * 0.9 + i * 70;
                    return <line key={i} x1={x - 260} y1={yy} x2={x + 40} y2={yy} stroke={CYAN} strokeWidth={6} opacity={0.5 * (1 - dashK * 0.5)} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 8px ${CYAN})` }} />;
                  })}
                </svg>
              </>
            );
          })()}

          {/* BEAT 4 — FINAL VURUŞ: w_off büyük lunge + düşman hit + patlama halkası + kapanış */}
          {beat === 4 && (() => {
            const hitAt = 0.42;
            const lunge = smooth(clamp01(lt / 0.3)) - smooth(clamp01((lt - 0.9) / 0.5));
            const hit = lt >= hitAt;
            const blast = clamp01((lt - hitAt) / 0.5);
            const enemyC = { x: CX + 250, y: GY - 64 * 5 };
            const closeFlash = clamp01((lt - (beats[4] - 0.5)) / 0.3);
            const stampK = spring({ frame: lf - Math.round((beats[4] - 0.45) * fps), fps, config: { damping: 11, mass: 0.7 } });
            return (
              <>
                {/* düşman */}
                <SpriteAnim sheet={hit ? "dummy_hit_8.png" : "dummy_idle_5.png"} frames={hit ? 8 : 5} frameW={64} frame={hit ? lf - Math.round(hitAt * fps) : lf} fps={fps} animFps={hit ? 16 : 8} x={enemyC.x - 64 * 5 / 2} y={enemyC.y - 64 * 5 / 2 + 64 * 5 / 2} scale={5} zIndex={3} filter={`brightness(${hit ? 1.4 : 0.85}) drop-shadow(0 0 22px ${RED}88)`} />
                {/* karakter büyük lunge */}
                <SpriteAnim sheet="w_off_6.png" frames={6} frameW={96} frame={lf} fps={fps} animFps={14} loop={false} x={CX - CW / 2 - 120 + lunge * 160} y={GY - CW} scale={SC} zIndex={4} filter={`drop-shadow(0 0 16px ${GOLD}) brightness(1.1)`} />
                {/* büyük patlama halkası */}
                {hit && blast < 1 && (
                  <>
                    <div style={{ position: "absolute", left: enemyC.x - 50, top: enemyC.y - 50, width: 100, height: 100, borderRadius: "50%", border: `${12 + (1 - blast) * 12}px solid ${GOLD}`, transform: `scale(${1 + blast * 6})`, transformOrigin: "50% 50%", opacity: (1 - blast) * 0.95, zIndex: 6, filter: `drop-shadow(0 0 30px ${GOLD})` }} />
                    <div style={{ position: "absolute", left: enemyC.x - 130, top: enemyC.y - 130, width: 260, height: 260, borderRadius: "50%", background: `radial-gradient(circle, #fff3c4, ${RED}66, transparent 66%)`, transform: `scale(${1 + blast * 3})`, opacity: (1 - blast) * 0.85, zIndex: 5 }} />
                  </>
                )}
                {/* kapanış beyaz parlaması */}
                {closeFlash > 0.01 && <AbsoluteFill style={{ background: "#fff", opacity: closeFlash * 0.9, zIndex: 20 }} />}
                {/* wordmark damgası (kapanış markası) */}
                {stampK > 0.01 && (
                  <div style={{ position: "absolute", left: 540 - 420, top: 820, width: 840, transform: `scale(${stampK})`, transformOrigin: "50% 50%", zIndex: 25, filter: `drop-shadow(0 0 30px ${GOLD})` }}>
                    <Img src={staticFile("logo_wordmark.png")} style={{ width: "100%", imageRendering: "pixelated" }} />
                  </div>
                )}
              </>
            );
          })()}
        </AbsoluteFill>

        {/* her beat başında impact-cut flaşı */}
        <CutFlash localFrame={lf} fps={fps} dur={0.12} />
      </ContentGate>
    </AbsoluteFill>
  );
};
