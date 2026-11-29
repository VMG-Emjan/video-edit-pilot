import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Img, staticFile } from "remotion";
import { Background } from "../blocks";
import { snap, bouncy, ContentGate, BottomBar, BottomSprite } from "./core";
import { SpriteAnim, SelectionRing, ProjectileField, FireballRain, FireballConverge } from "./sprites";

// ============================================================================
// dash.tsx — Senaryo 4 "Dash Sistemi" (metinsiz). Aynı tehlike üç dash ile
// çözülür: Eye Frame (souls roll / iframe), Long Fast Dash (mesafe), Blink
// (teleport). Layout'lar: dash-scene (çok-modlu tek sahne) + dash-final
// (üçlü karşılaştırma paneli). Dash ikonları asset YOK → SVG glyph (kural 5).
// Karakter sheet: w_dash_4 (4x96), w_idle_6 / w_def_6 / w_off_6 (6x96).
// ============================================================================

const smooth = (k: number) => k * k * (3 - 2 * k);
// Dikey bant bütçesi (senaryo3 kalıbı): üst combat çerçevesi | dash bar | yazı barı(1010) | güven(1440+).
const STAGE = { l: 30, t: 44, w: 1020, h: 812 };   // combat çerçevesi (clip), içerik BURADA sıkışır
const CX = STAGE.w / 2;                             // çerçeve-yerel merkez x = 510
const CHAR_SC = 4.0;                               // 96 -> 384

// Dash türü renkleri (accent) — hem glyph hem trail.
const DASH = {
  eyeframe: { color: "#4aa3ff", label: "eye-frame" },
  longdash: { color: "#4bd66b", label: "long-dash" },
  blink: { color: "#c86bff", label: "blink" },
} as const;
type DashKind = keyof typeof DASH;
const ORDER: DashKind[] = ["eyeframe", "longdash", "blink"];

// --- Dash ikon glyph (SVG, 100x100 viewBox) — üç türe özel piktogram ---
const DashGlyph: React.FC<{ kind: DashKind; color: string }> = ({ kind, color }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ filter: `drop-shadow(0 0 6px ${color}aa)` }}>
    {kind === "eyeframe" && (
      <g stroke={color} strokeWidth={5} fill="none" strokeLinecap="round">
        <ellipse cx={50} cy={52} rx={30} ry={19} />
        <circle cx={50} cy={52} r={9} fill={color} stroke="none" />
        {/* iframe kaçış yayı */}
        <path d="M20 34 A38 38 0 0 1 80 34" strokeDasharray="7 9" />
        <path d="M78 30 L82 36 L74 37 Z" fill={color} stroke="none" />
      </g>
    )}
    {kind === "longdash" && (
      <g stroke={color} strokeWidth={6} strokeLinecap="round">
        <line x1={26} y1={50} x2={76} y2={50} />
        <path d="M70 40 L84 50 L70 60 Z" fill={color} stroke="none" />
        {/* hız izleri */}
        <line x1={6} y1={50} x2={16} y2={50} opacity={0.5} />
        <line x1={10} y1={36} x2={22} y2={36} opacity={0.35} />
        <line x1={10} y1={64} x2={22} y2={64} opacity={0.35} />
      </g>
    )}
    {kind === "blink" && (
      <g fill={color} stroke={color} strokeWidth={4} strokeLinejoin="round">
        <path d="M30 62 l12 -14 l-12 -14 l-12 14 Z" opacity={0.35} fill="none" />
        <path d="M66 52 l13 -15 l-13 -15 l-13 15 Z" />
        {/* teleport kıvılcımı */}
        <path d="M50 50 l4 -12 l4 12 l12 4 l-12 4 l-4 12 l-4 -12 l-12 -4 Z" opacity={0.9} stroke="none" />
      </g>
    )}
  </svg>
);

// --- Alt UI: 3 dash ikonu satırı. active=null → hepsi pasif; sayı → o parlar.
// top=886: combat çerçevesi (≤856) ile yazı barı (1010) arasındaki UI bandı ---
const DashBar: React.FC<{ active: number | null; at?: number; top?: number }> = ({ active, at = 0.3, top = 866 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = 128, gap = 40;
  const total = size * 3 + gap * 2;
  const left0 = (1080 - total) / 2;
  return (
    <div style={{ position: "absolute", left: 0, top, width: 1080, zIndex: 6 }}>
      {ORDER.map((kind, i) => {
        const ap = bouncy(frame, fps, at + i * 0.1);
        const on = active === i;
        const pulse = on ? 1.12 + 0.05 * Math.sin((frame / fps) * Math.PI * 3) : 1;
        const c = DASH[kind].color;
        return (
          <div key={kind} style={{ position: "absolute", left: left0 + i * (size + gap), top: 0, width: size, height: size, transform: `scale(${ap * pulse})`, transformOrigin: "50% 50%", opacity: on ? 1 : 0.42 }}>
            <div style={{ width: "100%", height: "100%", borderRadius: 24, border: `6px solid ${on ? c : "#f2ede4"}`, background: on ? `rgba(14,12,28,0.92)` : "rgba(14,12,28,0.75)", boxShadow: on ? `0 0 30px ${c}, inset 0 0 18px ${c}55` : "0 6px 14px rgba(0,0,0,0.5)", padding: 22, filter: on ? undefined : "saturate(0.55)" }}>
              <DashGlyph kind={kind} color={on ? c : "#c9c2b6"} />
            </div>
            {on && <div style={{ position: "absolute", left: "18%", bottom: -16, width: "64%", height: 8, borderRadius: 4, background: c, boxShadow: `0 0 16px ${c}` }} />}
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// Layout: dash-scene — mode ile çok amaçlı savaş sahnesi.
//   setup    : tehlike kurulumu (idle + seçim halkası + gelen saldırı + gerilim)
//   eyeframe : saldırının içinden roll (iframe parıltısı, hasarsız geçiş)
//   longdash : uzun hızlı dash (uzun iz + hız çizgileri + mesafe)
//   blink    : anlık teleport (piksel dağılma → kaybol → yeni konumda beliriş, İZ YOK)
// ============================================================================
type DashSceneParams = {
  mode: "setup" | DashKind;
  active?: number | null;               // alt bar aktif ikon (setup=null)
  projectile?: { sheet: string; frames: number; frameW?: number; frameH?: number; count?: number; startAt?: number; speed?: number; scale?: number };
  boss?: { sheet: string; frames: number; frameW?: number; frameH?: number; x?: number; y?: number; scale?: number };
  rewind?: boolean;                     // sahne başında rewind flaş (aynı ana dönüş)
  dashAt?: number;                      // dash tetik anı (sn)
  guven?: { src?: string; at?: number; w?: number };  // en altta konuşmacı büstü (senaryo3 kalıbı)
  bar?: { at?: number };                // güven üstünde boş yazı barı (top=1010 sabit)
  fireballRain?: { sheet?: string; frames?: number; count?: number; scale?: number; timeScale?: number; cycle?: number; startAt?: number; spreadX?: number; impactY?: number; impactFrame?: number }; // yukarıdan düşen alev topları (ağır çekim)
  fireballConverge?: { sheet?: string; frames?: number; scale?: number; timeScale?: number; startAt?: number; holdR?: number; startR?: number; approach?: number; dirs?: { x: number; y: number }[] }; // 3 yönden gelip değmeden asılı kalan alev topları
  sceneBg?: string;                     // combat çerçevesi arkaplanı (kum vb. görsel; verilince gradient+zemin bandı kalkar)
  hideRing?: boolean;                   // karakter altı mavi seçim halkasını gizle
  stage?: { top?: number; h?: number }; // çerçeve dikey konumu (sağ üst kristale boşluk için aşağı kaydırma)
  hideDashBar?: boolean;                // 3'lü dash ikon satırını gizle
  charScale?: number;                   // combat karakter ölçeği (küçük stage'e sığdırma)
  showcaseGif?: { sheet: string; frames: number; frameW: number; frameH: number; scale?: number; animFps?: number;
    motion?: "none" | "roll" | "blink"; cycleGap?: number; travel?: number; vanishMid?: number }; // combat YOK: kum zeminde animasyon tanıtımı. motion: roll=soldan sağa, blink=sağa/sola ışınlan. cycleGap=oynatmalar arası bekleme (sıklık düşür)
};

export const DashScene: React.FC<DashSceneParams> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const mode = p.mode;
  const dashAt = p.dashAt ?? (mode === "setup" ? 99 : 1.4);
  const active = p.active ?? (mode === "setup" ? null : ORDER.indexOf(mode as DashKind));

  // Stage geometrisi paramla oynar (varsayılan = eski sabitler); içerik konumları h'ten türer.
  const stageT = p.stage?.top ?? STAGE.t;
  const stageH = p.stage?.h ?? STAGE.h;
  const charSc = p.charScale ?? CHAR_SC;
  const CW = 96 * charSc, CH = 96 * charSc;
  const HOME_X = CX - CW / 2, HOME_Y = Math.round(stageH * 356 / 812); // sabit başlangıç (üç dash aynı yerden; 812→356 birebir eski değer)

  // Kamera: setup'ta gerilim zoom + hafif shake.
  const zoom = mode === "setup" ? interpolate(snap(frame, fps, 0.3, 50), [0, 1], [1, 1.07]) : 1;
  let sx = 0, sy = 0;
  if (mode === "setup" && t > 1.2) { sx = Math.sin(frame * 1.6) * 5; sy = Math.cos(frame * 2.2) * 3.5; }

  // Karakter trajesi: verilen efektif zamanda {x,y,rolling} döner.
  const traj = (te: number) => {
    const k = smooth(Math.max(0, Math.min(1, (te - dashAt) / 0.6)));
    if (mode === "eyeframe") return { x: HOME_X + k * 300, y: HOME_Y, rolling: k > 0 && k < 1 }; // saldırının içinden sağa
    if (mode === "longdash") return { x: HOME_X - k * 288, y: HOME_Y, rolling: k > 0 && k < 1 }; // uzun sola
    return { x: HOME_X, y: HOME_Y, rolling: false }; // setup / blink (blink ışınlanır, trajesiz)
  };

  // Blink: iki ayrı konum, aradaki hareket YOK.
  const blinkGone = mode === "blink" && t >= dashAt && t < dashAt + 0.18;   // dağılma anı, karakter yok
  const blinkTarget = { x: HOME_X + 300, y: HOME_Y - 150 };
  const blinkTp = mode === "blink" ? snap(frame, fps, dashAt + 0.18, 14) : 0;
  const shatter = mode === "blink" ? interpolate(t, [dashAt, dashAt + 0.35], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" }) : 0;

  const cur = traj(frame);
  const dashing = mode !== "setup" && mode !== "blink" && t >= dashAt && t <= dashAt + 0.75;
  const accent = mode !== "setup" ? DASH[mode as DashKind].color : "#4aa3ff";

  // Karakter sheet: dash anında w_dash, öncesi/sonrası idle/def.
  const sheet = dashing ? { s: "w_dash_4.png", f: 4 } : (t > dashAt + 0.6 && mode !== "setup" ? { s: "w_def_6.png", f: 6 } : { s: "w_idle_6.png", f: 6 });

  // İz (afterimage) sayısı: longdash uzun, eyeframe kısa, blink YOK.
  const ghosts = mode === "longdash" ? 6 : mode === "eyeframe" ? 3 : 0;

  const rewindFlash = p.rewind ? interpolate(t, [0, 0.28, 0.5], [0.9, 0.5, 0], { extrapolateRight: "clamp" }) : 0;

  const stageIn = snap(frame, fps, 0.1, 20);
  const bossX = p.boss ? (p.boss.x ?? (CX - (p.boss.frameW ?? 64) * (p.boss.scale ?? 6) / 2)) : 0;

  // ---- SHOWCASE modu: combat YOK, kum zemin + animasyon tanıtımı (konum hareketli) ----
  if (p.showcaseGif) {
    const g = p.showcaseGif;
    const gsc = g.scale ?? (460 / g.frameH);
    const gw = g.frameW * gsc, gh = g.frameH * gsc;
    const gy = stageH * 0.55 - gh / 2;
    const afps = g.animFps ?? 10;
    const motion = g.motion ?? "none";
    const sw = g.frameW * gsc;

    // döngü: animasyon (animDur) + bekleme (cycleGap) → sıklık düşürme + tek-atış oynatma
    const animDur = g.frames / afps;
    const gap = g.cycleGap ?? 0;
    const cycleDur = animDur + gap;
    const cyc = Math.floor(t / cycleDur);
    const localT = t - cyc * cycleDur;
    const playing = localT < animDur;
    const prog = Math.min(1, localT / animDur);          // 0..1 animasyon ilerlemesi

    // sol/sağ çapa konumları (sprite sol-üst), sahne-yerel
    const leftX = 70, rightX = STAGE.w - gw - 70;

    let idx: number, gx: number, op = 1;
    if (motion === "none") {
      idx = Math.floor(t * afps) % g.frames;             // sürekli loop, ortada
      gx = STAGE.w / 2 - gw / 2;
    } else if (motion === "roll") {
      // en soldan başlayıp travel oranı kadar sağa yuvarlanır (EKRAN İÇİNDE kalır); bekleme anında baştaki pozda idle
      const rEnd = leftX + (g.travel ?? 1) * (rightX - leftX);
      idx = playing ? Math.min(g.frames - 1, Math.floor(localT * afps)) : (g.frames - 1); // gap: ayağa kalkmış son kare
      gx = playing ? leftX + smooth(prog) * (rEnd - leftX) : rEnd;                        // gap: indiği yerde durur
      op = 1;
    } else {
      // blink: kaybolma ortasında sol↔sağ ışınlan; döngü başına taraf değişir
      const vmid = g.vanishMid ?? Math.round(g.frames * 0.55);
      idx = playing ? Math.min(g.frames - 1, Math.floor(localT * afps)) : (g.frames - 1);
      const startLeft = cyc % 2 === 0;                    // bu döngü nereden başlar
      const beforeX = startLeft ? leftX : rightX;
      const afterX = startLeft ? rightX : leftX;
      gx = (playing ? idx : g.frames - 1) < vmid ? beforeX : afterX;
    }

    return (
      <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
        <Background />
        <ContentGate>
          <div style={{ position: "absolute", left: STAGE.l, top: stageT, width: STAGE.w, height: stageH, borderRadius: 28, border: "6px solid #f2ede4", overflow: "hidden", background: "#0f0d1a", boxShadow: "0 10px 34px rgba(0,0,0,0.5)", transform: `scale(${0.96 + 0.04 * stageIn})`, transformOrigin: "50% 30%", opacity: stageIn }}>
            {p.sceneBg && <Img src={staticFile(p.sceneBg)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} />}
            <div style={{ position: "absolute", left: gx, top: gy, width: gw, height: gh, overflow: "hidden", opacity: op, zIndex: 3 }}>
              <Img src={staticFile(g.sheet)} style={{ position: "absolute", left: -idx * sw, top: 0, width: g.frames * sw, height: gh, imageRendering: "pixelated" }} />
            </div>
          </div>
          {!p.hideDashBar && <DashBar active={active} />}
        </ContentGate>
        <BottomBar at={p.bar?.at ?? 0.5} top={1010} width={980} />
        <BottomSprite src={p.guven?.src ?? "guven_neutral.png"} at={p.guven?.at ?? 0.4} w={p.guven?.w ?? 440} />
      </AbsoluteFill>
    );
  }

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <ContentGate>
        {/* ---- ÜST COMBAT ÇERÇEVESİ (içerik burada sıkışır, clip'lenir) ---- */}
        <div style={{ position: "absolute", left: STAGE.l, top: stageT, width: STAGE.w, height: stageH, borderRadius: 28, border: "6px solid #f2ede4", overflow: "hidden", background: "#0f0d1a", boxShadow: "0 10px 34px rgba(0,0,0,0.5)", transform: `scale(${0.96 + 0.04 * stageIn})`, transformOrigin: "50% 30%", opacity: stageIn }}>
          <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom}) translate(${sx}px,${sy}px)`, transformOrigin: "50% 46%" }}>
            {p.sceneBg ? (
              <Img src={staticFile(p.sceneBg)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} />
            ) : (
              <>
                <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,16,38,0.6), rgba(10,8,22,0.85))" }} />
                {/* zemin bandı (çerçeve içi) */}
                <div style={{ position: "absolute", left: 0, top: stageH - 150, width: STAGE.w, height: 150, background: "linear-gradient(180deg, rgba(30,24,52,0.85), rgba(12,10,22,0.95))", borderTop: "5px solid rgba(140,120,200,0.3)" }} />
              </>
            )}

            {/* boss / tehdit — üst */}
            {p.boss && (
              <SpriteAnim sheet={p.boss.sheet} frames={p.boss.frames} frameW={p.boss.frameW ?? 64} frameH={p.boss.frameH}
                frame={frame} fps={fps} animFps={8}
                x={bossX} y={p.boss.y ?? 40}
                scale={p.boss.scale ?? 6} zIndex={1} filter="brightness(0.78) drop-shadow(0 0 22px rgba(200,60,90,0.5))" />
            )}

            {/* gelen saldırı dalgası */}
            {p.projectile && (
              <ProjectileField sheet={p.projectile.sheet} frames={p.projectile.frames}
                frameW={p.projectile.frameW ?? 64} frameH={p.projectile.frameH ?? 64}
                frame={frame} fps={fps} count={p.projectile.count ?? 7}
                startAt={p.projectile.startAt ?? 0.3} speed={p.projectile.speed ?? 780}
                scale={p.projectile.scale ?? 4} yMin={380} yMax={700} />
            )}

            {/* alev topu yağmuru — yukarıdan karaktere düşer (ağır çekim) */}
            {p.fireballRain && (
              <FireballRain
                sheet={p.fireballRain.sheet ?? "fireball_rain_14.png"} frames={p.fireballRain.frames ?? 14}
                frameW={96} frameH={96} frame={frame} fps={fps}
                count={p.fireballRain.count ?? 6}
                cx={CX} impactY={p.fireballRain.impactY ?? (HOME_Y + CH * 0.86)}
                spreadX={p.fireballRain.spreadX ?? 300} topY={-140}
                scale={p.fireballRain.scale ?? 2.6} timeScale={p.fireballRain.timeScale ?? 0.4}
                cycle={p.fireballRain.cycle ?? 2.2} startAt={p.fireballRain.startAt ?? 0.3}
                impactFrame={p.fireballRain.impactFrame ?? 9} />
            )}

            {/* 3 yönden gelip karaktere DEĞMEDEN asılı kalan alev topları */}
            {p.fireballConverge && (
              <FireballConverge
                sheet={p.fireballConverge.sheet ?? "fireball_rain_14.png"} frames={p.fireballConverge.frames ?? 14}
                frameW={96} frameH={96} frame={frame} fps={fps}
                cx={CX} cy={HOME_Y + CH / 2}
                dirs={p.fireballConverge.dirs}
                startR={p.fireballConverge.startR ?? 900} holdR={p.fireballConverge.holdR ?? 230}
                approach={p.fireballConverge.approach ?? 1.7} timeScale={p.fireballConverge.timeScale ?? 0.5}
                startAt={p.fireballConverge.startAt ?? 0.2} scale={p.fireballConverge.scale ?? 2.4} />
            )}

            {/* seçim halkası */}
            {!blinkGone && !p.hideRing && (
              <SelectionRing frame={frame} fps={fps}
                cx={(blinkTp > 0.3 ? blinkTarget.x : cur.x) + CW / 2}
                cy={(blinkTp > 0.3 ? blinkTarget.y : cur.y) + CH * 0.88}
                rx={CW * 0.3} color={accent} appear={snap(frame, fps, 0.4, 18)}
                active={mode === "setup"} flashT={mode === "blink" ? blinkTp : 0} />
            )}

            {/* iz / afterimage (blink hariç) */}
            {ghosts > 0 && dashing && Array.from({ length: ghosts }).map((_, i) => {
              const lag = (i + 1) * 2.4;
              const g = traj(frame - lag);
              const op = (1 - (i + 1) / (ghosts + 1)) * 0.5;
              return (
                <SpriteAnim key={i} sheet="w_dash_4.png" frames={4} frameW={96}
                  frame={frame - lag} fps={fps} animFps={16}
                  x={g.x} y={g.y} scale={charSc} flip={mode === "longdash"}
                  opacity={op} zIndex={2}
                  filter={`drop-shadow(0 0 10px ${accent}) brightness(1.4) saturate(1.6)`} />
              );
            })}

            {/* longdash hız çizgileri */}
            {mode === "longdash" && dashing && (
              <svg width={STAGE.w} height={stageH} style={{ position: "absolute", inset: 0, zIndex: 2 }}>
                {[0, 1, 2, 3].map((i) => (
                  <line key={i} x1={cur.x + CW + 30 + i * 50} y1={HOME_Y + 80 + i * 70} x2={cur.x + CW + 210 + i * 50} y2={HOME_Y + 80 + i * 70}
                    stroke={accent} strokeWidth={9 - i} strokeLinecap="round" opacity={0.5} style={{ filter: `drop-shadow(0 0 6px ${accent})` }} />
                ))}
              </svg>
            )}

            {/* blink dağılma parçacıkları (kalkış) */}
            {mode === "blink" && shatter > 0 && shatter < 1 && (
              <svg width={STAGE.w} height={stageH} style={{ position: "absolute", inset: 0, zIndex: 3 }}>
                {Array.from({ length: 14 }).map((_, i) => {
                  const a = (i / 14) * Math.PI * 2;
                  const r = shatter * 170;
                  const cx = HOME_X + CW / 2 + Math.cos(a) * r;
                  const cy = HOME_Y + CH * 0.5 + Math.sin(a) * r;
                  return <rect key={i} x={cx} y={cy} width={15} height={15} fill={accent} opacity={(1 - shatter) * 0.9} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />;
                })}
              </svg>
            )}

            {/* blink beliriş flaşı (hedef) */}
            {mode === "blink" && blinkTp > 0.02 && (
              <div style={{ position: "absolute", left: blinkTarget.x + CW / 2 - 140, top: blinkTarget.y + CH * 0.5 - 140, width: 280, height: 280, borderRadius: "50%", border: `8px solid ${accent}`, opacity: (1 - blinkTp) * 0.9, transform: `scale(${0.3 + blinkTp * 1.2})`, zIndex: 3, filter: `drop-shadow(0 0 24px ${accent})` }} />
            )}

            {/* ANA KARAKTER */}
            {!blinkGone && (() => {
              const pos = mode === "blink" && blinkTp > 0.5 ? blinkTarget : (mode === "blink" ? { x: HOME_X, y: HOME_Y } : cur);
              const invuln = mode === "eyeframe" && dashing;
              const spawn = mode === "blink" ? blinkTp : 1;
              return (
                <>
                  {invuln && (
                    <div style={{ position: "absolute", left: pos.x, top: pos.y, width: CW, height: CH, borderRadius: 40, background: `radial-gradient(circle, ${accent}44, transparent 65%)`, zIndex: 2, opacity: 0.6 + 0.4 * Math.sin(frame * 0.9) }} />
                  )}
                  <SpriteAnim sheet={sheet.s} frames={sheet.f} frameW={96}
                    frame={frame} fps={fps} animFps={dashing ? 16 : 8}
                    x={pos.x} y={pos.y} scale={charSc} flip={mode === "longdash" && dashing}
                    opacity={mode === "blink" ? (blinkTp > 0.5 ? spawn : (t < dashAt ? 1 : 0)) : (invuln ? 0.55 + 0.35 * Math.sin(frame * 1.1) : 1)}
                    zIndex={4}
                    filter={invuln ? `drop-shadow(0 0 22px ${accent}) brightness(1.5) saturate(1.4)` : undefined} />
                </>
              );
            })()}

            {/* rewind flaş — çerçeve içi */}
            {rewindFlash > 0 && <AbsoluteFill style={{ background: "linear-gradient(90deg, rgba(120,170,255,0.4), rgba(200,120,255,0.4))", opacity: rewindFlash, mixBlendMode: "screen", zIndex: 8 }} />}
          </div>
        </div>

        {/* ---- ORTA UI: dash bar (yukarı taşındı) ---- */}
        {!p.hideDashBar && <DashBar active={active} />}
      </ContentGate>

      {/* ---- ALT: boş yazı barı (1010) + en altta güven büstü ---- */}
      <BottomBar at={p.bar?.at ?? 0.5} top={1010} width={980} />
      <BottomSprite src={p.guven?.src ?? "guven_neutral.png"} at={p.guven?.at ?? 0.4} w={p.guven?.w ?? 440} />
    </AbsoluteFill>
  );
};

// ============================================================================
// Layout: dash-final — üçlü karşılaştırma. 3 dikey panel sırayla parlar, her
// panelde türün mini hareket demosu; altta karakter savaş pozunda + halka flaşı.
// ============================================================================
export const DashFinal: React.FC<{ panelTop?: number; panelH?: number }> = ({ panelTop, panelH }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const PW = 940, PH = panelH ?? 356, PL = 70, PT = panelTop ?? 48, GAP = 22;

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.5)" }} />
        {ORDER.map((kind, i) => {
          const top = PT + i * (PH + GAP);
          const at = 0.4 + i * 0.7;
          const ap = bouncy(frame, fps, at);
          const glow = interpolate(t, [at + 0.3, at + 0.7, at + 1.6, at + 2.2], [0, 1, 1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const c = DASH[kind].color;
          const lt = Math.max(0, (t - at - 0.4) % 2.0);        // panel-yerel demo zamanı (loop)
          const dk = smooth(Math.min(1, lt / 0.7));
          return (
            <div key={kind} style={{ position: "absolute", left: PL, top, width: PW, height: PH, transform: `scale(${ap})`, transformOrigin: "50% 50%" }}>
              <div style={{ width: "100%", height: "100%", borderRadius: 28, border: `6px solid ${c}`, background: "rgba(14,12,28,0.9)", boxShadow: `0 0 ${18 + glow * 34}px ${c}${glow > 0.5 ? "" : "55"}`, display: "flex", alignItems: "center", overflow: "hidden" }}>
                {/* sol: ikon */}
                <div style={{ width: PH * 0.7, height: PH * 0.7, margin: "0 30px", flexShrink: 0, filter: `brightness(${0.7 + glow * 0.6})` }}>
                  <DashGlyph kind={kind} color={c} />
                </div>
                {/* sağ: mini hareket demosu */}
                <svg width={PW - PH * 0.7 - 90} height={PH} style={{ overflow: "visible" }}>
                  {kind === "eyeframe" && (() => {
                    const px = interpolate((t) % 2, [0, 2], [0, 560]); // geçen mermi
                    const ax = 40 + dk * 360, ay = PH / 2 - Math.sin(dk * Math.PI) * 70; // yay ile geçen karakter
                    return (<g>
                      <circle cx={px} cy={PH / 2} r={16} fill="#ff7a3a" opacity={0.85} style={{ filter: "drop-shadow(0 0 8px #ff7a3a)" }} />
                      <path d={`M40 ${PH / 2} Q${40 + 180} ${PH / 2 - 130} ${400} ${PH / 2}`} stroke={c} strokeWidth={4} strokeDasharray="8 10" fill="none" opacity={0.5} />
                      <circle cx={ax} cy={ay} r={26} fill={c} opacity={0.9} style={{ filter: `drop-shadow(0 0 12px ${c})` }} />
                    </g>);
                  })()}
                  {kind === "longdash" && (() => {
                    const hx = 30 + dk * 470;
                    return (<g>
                      {[0, 1, 2, 3, 4].map((k) => <line key={k} x1={Math.max(30, hx - 90 - k * 40)} y1={PH / 2} x2={Math.max(30, hx - 40 - k * 40)} y2={PH / 2} stroke={c} strokeWidth={10 - k} strokeLinecap="round" opacity={0.6 - k * 0.1} />)}
                      <circle cx={hx} cy={PH / 2} r={24} fill={c} style={{ filter: `drop-shadow(0 0 14px ${c})` }} />
                    </g>);
                  })()}
                  {kind === "blink" && (() => {
                    const phase = (t - at - 0.4) % 2.0;
                    const atA = phase < 0.9, ring = phase >= 0.9 ? Math.min(1, (phase - 0.9) / 0.5) : 0;
                    return (<g>
                      {atA && <path d="M60 -0 l0 0" />}
                      <path d={`M60 ${PH / 2} l20 -26 l-20 -26 l-20 26 Z`} fill={c} opacity={atA ? 0.9 : 0.15} transform={`translate(0,26)`} style={{ filter: `drop-shadow(0 0 10px ${c})` }} />
                      <path d={`M440 ${PH / 2} l20 -26 l-20 -26 l-20 26 Z`} fill={c} opacity={ring > 0 ? 0.95 : 0.12} transform={`translate(0,26)`} style={{ filter: `drop-shadow(0 0 10px ${c})` }} />
                      {ring > 0 && <circle cx={440} cy={PH / 2} r={20 + ring * 60} fill="none" stroke={c} strokeWidth={6} opacity={1 - ring} />}
                    </g>);
                  })()}
                </svg>
              </div>
            </div>
          );
        })}
        {/* alt: karakter savaş pozu + halka flaşı */}
        {(() => {
          const y = PT + 3 * (PH + GAP) + 10;
          const SC = 4.6, w = 96 * SC;
          const pose = bouncy(frame, fps, 2.6);
          const ringFlash = interpolate(t, [3.0, 3.4, 4.2], [0, 1, 0.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <>
              <SelectionRing frame={frame} fps={fps} cx={540} cy={y + 96 * SC * 0.9} rx={w * 0.34} color="#ffd66b" appear={snap(frame, fps, 2.4, 18)} active flashT={ringFlash} />
              <div style={{ opacity: pose > 0 ? 1 : 0 }}>
                <SpriteAnim sheet="w_off_6.png" frames={6} frameW={96} frame={frame} fps={fps} animFps={9} x={540 - w / 2} y={y} scale={SC} zIndex={3} />
              </div>
            </>
          );
        })()}
      </ContentGate>
    </AbsoluteFill>
  );
};
