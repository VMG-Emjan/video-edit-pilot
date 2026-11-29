import { AbsoluteFill, useCurrentFrame, useVideoConfig, interpolate, Img, staticFile } from "remotion";
import { Background } from "../blocks";
import { snap, bouncy, ContentGate, BottomBar, BottomSprite } from "./core";
import { SpriteAnim, SelectionRing, ProjectileField } from "./sprites";

// ============================================================================
// stance.tsx — Senaryo "Offense / Defense / Focus duruşları" (metinsiz). Aynı
// savaş koşulu (üstte düşman + gelen saldırı) üç duruşla çözülür:
//   offense : dengeli temel — düşmana yürü, orta saldırı kombosu, dengeli knockback
//   defense : güvenli ama yavaş — saldırıya mavi kalkan, hasar azalır, kısa geri savrulma
//   focus   : hareket kilidi — ayak altında sabitleyici halka + enerji birikimi +
//             şarj sonrası çok güçlü darbe (patlama halkası, düşman büyük savrulur)
// Layout'lar: stance-scene (çok-modlu tek sahne) + stance-final (üçlü karşılaştırma).
// Duruş ikonları asset YOK → SVG glyph (kural 5). Karakter sheet: w_idle_6 /
// w_off_6 / w_def_6 (6x96). Düşman: dummy_idle_5 / dummy_hit_8 (64px). Mermi: iceshot_5.
// Dikey bant bütçesi (dash.tsx kalıbı): üst combat çerçevesi | stance bar | yazı barı(1010) | güven(1440+).
// ============================================================================

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));

const STAGE = { l: 30, t: 44, w: 1020, h: 812 };   // combat çerçevesi (clip)
const CX = STAGE.w / 2;                             // çerçeve-yerel merkez x = 510
const CHAR_SC = 4.0;                                // 96 -> 384
const CW = 96 * CHAR_SC, CH = 96 * CHAR_SC;
const HOME_X = CX - CW / 2, HOME_Y = 384;           // karakter sabit başlangıcı (alt)
const ENEMY_SC = 5, EW = 64 * ENEMY_SC;             // düşman 320
const ENEMY_X = CX - EW / 2, ENEMY_Y = 40;          // düşman üstte

// Duruş renkleri (accent) — glyph + aura + efekt.
const STANCE = {
  offense: { color: "#ff5a5a", label: "offense" },
  defense: { color: "#54c8ff", label: "defense" },
  focus: { color: "#ffb64a", label: "focus" },
} as const;
type StanceKind = keyof typeof STANCE;
const ORDER: StanceKind[] = ["offense", "defense", "focus"];

// --- Duruş ikon glyph (SVG, 100x100 viewBox) — üç duruşa özel piktogram ---
const StanceGlyph: React.FC<{ kind: StanceKind; color: string }> = ({ kind, color }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ filter: `drop-shadow(0 0 6px ${color}aa)` }}>
    {kind === "offense" && (
      // kılıç + hareket izi (saldırı)
      <g stroke={color} strokeWidth={5} strokeLinecap="round" strokeLinejoin="round">
        <line x1={30} y1={72} x2={74} y2={28} stroke={color} strokeWidth={9} />
        <path d="M74 28 l6 -12 l-12 6 Z" fill={color} stroke="none" />
        <line x1={26} y1={62} x2={38} y2={62} strokeWidth={5} fill="none" />
        <rect x={24} y={70} width={20} height={7} rx={3} fill={color} stroke="none" transform="rotate(-45 34 73)" />
        <path d="M18 40 A34 34 0 0 1 40 20" strokeDasharray="6 8" fill="none" opacity={0.7} />
      </g>
    )}
    {kind === "defense" && (
      // kalkan (heater) + iç çizgi
      <g stroke={color} strokeWidth={6} strokeLinejoin="round" fill="none">
        <path d="M50 16 L80 26 V52 C80 72 66 82 50 88 C34 82 20 72 20 52 V26 Z" />
        <path d="M50 30 V74" strokeWidth={4} opacity={0.7} />
        <path d="M32 40 H68" strokeWidth={4} opacity={0.5} />
      </g>
    )}
    {kind === "focus" && (
      // hedef/odak — eşmerkez halkalar + artı nişan
      <g stroke={color} strokeWidth={5} fill="none" strokeLinecap="round">
        <circle cx={50} cy={50} r={26} />
        <circle cx={50} cy={50} r={11} fill={color} stroke="none" opacity={0.9} />
        <line x1={50} y1={10} x2={50} y2={26} />
        <line x1={50} y1={74} x2={50} y2={90} />
        <line x1={10} y1={50} x2={26} y2={50} />
        <line x1={74} y1={50} x2={90} y2={50} />
      </g>
    )}
  </svg>
);

// --- Alt UI: 3 duruş ikonu satırı (dash bar kalıbı). active=null → hepsi pasif ---
const StanceBar: React.FC<{ active: number | null; at?: number; top?: number }> = ({ active, at = 0.3, top = 866 }) => {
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
        const c = STANCE[kind].color;
        return (
          <div key={kind} style={{ position: "absolute", left: left0 + i * (size + gap), top: 0, width: size, height: size, transform: `scale(${ap * pulse})`, transformOrigin: "50% 50%", opacity: on ? 1 : 0.42 }}>
            <div style={{ width: "100%", height: "100%", borderRadius: 24, border: `6px solid ${on ? c : "#f2ede4"}`, background: on ? `rgba(14,12,28,0.92)` : "rgba(14,12,28,0.75)", boxShadow: on ? `0 0 30px ${c}, inset 0 0 18px ${c}55` : "0 6px 14px rgba(0,0,0,0.5)", padding: 22, filter: on ? undefined : "saturate(0.55)" }}>
              <StanceGlyph kind={kind} color={on ? c : "#c9c2b6"} />
            </div>
            {on && <div style={{ position: "absolute", left: "18%", bottom: -16, width: "64%", height: 8, borderRadius: 4, background: c, boxShadow: `0 0 16px ${c}` }} />}
          </div>
        );
      })}
    </div>
  );
};

// Küçük şarj barı (focus) — combat çerçevesi içinde, karakter üstünde.
const ChargeBar: React.FC<{ p: number; x: number; y: number; color: string }> = ({ p, x, y, color }) => (
  <div style={{ position: "absolute", left: x - 130, top: y, width: 260, height: 26, borderRadius: 13, border: `4px solid ${color}`, background: "rgba(10,8,22,0.8)", zIndex: 6, boxShadow: `0 0 14px ${color}88` }}>
    <div style={{ margin: 4, width: `calc(${clamp01(p) * 100}% - 8px)`, height: 14, borderRadius: 7, background: color, boxShadow: `0 0 12px ${color}` }} />
  </div>
);

// ============================================================================
// Layout: stance-scene — mode ile çok amaçlı savaş sahnesi.
//   setup   : duruş tanıtımı (karakter idle→off→def döngüsü, 3 ikon sırayla belirir)
//   offense : düşmana yürü + orta saldırı kombosu (dengeli)
//   defense : gelen saldırıya mavi kalkan, hasar azalır, kısa geri savrulma
//   focus   : ayak halkası + enerji birikimi + şarj → çok güçlü darbe + patlama
// ============================================================================
type StanceSceneParams = {
  mode: "setup" | StanceKind;
  active?: number | null;
  actAt?: number;                        // duruşa özel aksiyon anı (sn): saldırı/kalkan/darbe
  projectile?: { sheet: string; frames: number; frameW?: number; frameH?: number; count?: number; startAt?: number; speed?: number; scale?: number };
  guven?: { src?: string; at?: number; w?: number };
  bar?: { at?: number } | false;         // false → boş yazı barı hiç çizilmez
  // ---- showcase modu (dash showcaseGif kalıbı): combat mekaniği YOK, hazır mage
  //      stance gif'i sabit gösterilir. setup'ta boss+projectile tehdidi eklenir. ----
  sceneBg?: string;                      // combat çerçevesi arkaplanı (verilince gradient+zemin kalkar)
  hideRing?: boolean;                    // stance ayak halkasını gizle
  boss?: { sheet: string; frames: number; frameW?: number; frameH?: number; y?: number; scale?: number };  // üstte tehdit (setup)
  showcaseGif?: { sheet: string; frames: number; frameW: number; frameH: number; scale?: number; animFps?: number };  // gösterilecek stance gif'i (yatay spritesheet)
  hideChar?: boolean;                    // karakteri çizme (sahne1 şablon: sadece stance ikonları)
  stage?: { top?: number; h?: number };  // çerçeve dikey konumu (sağ üst kristale boşluk için aşağı kaydırma)
  hideStanceBar?: boolean;               // 3'lü stance ikon satırını gizle
  rowGifs?: { sheet: string; frames: number; frameW: number; frameH: number; animFps?: number }[];  // hideChar şablonunda ikon YERİNE yan yana animasyonlu gif satırı
};

export const StanceScene: React.FC<StanceSceneParams> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const mode = p.mode;
  const actAt = p.actAt ?? (mode === "setup" ? 99 : 1.6);
  const active = p.active ?? (mode === "setup" ? null : ORDER.indexOf(mode as StanceKind));
  const accent = mode !== "setup" ? STANCE[mode as StanceKind].color : "#4aa3ff";

  // Stage geometrisi paramla oynar (varsayılan = eski sabitler). NOT: combat branch'in
  // HOME_Y/ENEMY_Y sabitleri 812'lik stage'e göre — küçük stage yalnız showcase için.
  const stageT = p.stage?.top ?? STAGE.t;
  const stageH = p.stage?.h ?? STAGE.h;

  // Kamera: hafif yaklaşma + aksiyon anında darbe shake.
  const zoom = interpolate(snap(frame, fps, 0.3, 60), [0, 1], [1, 1.05]);
  let sx = 0, sy = 0;
  const hitWin = mode === "offense" ? [actAt, actAt + 0.3] : mode === "defense" ? [actAt, actAt + 0.3] : mode === "focus" ? [actAt + 1.4, actAt + 1.8] : [99, 99];
  if (t >= hitWin[0] && t <= hitWin[1]) { const a = 12; sx = Math.sin(frame * 1.8) * a; sy = Math.cos(frame * 2.4) * a * 0.7; }

  const stageIn = snap(frame, fps, 0.1, 20);

  // ---- SHOWCASE modu: combat mekaniği YOK, hazır mage stance gif'i gösterilir ----
  //   setup    : mage idle gif + üstte boss + gelen saldırı + endişe (bar dim)
  //   stance   : mage stance gif ortada + accent aura + ayak halkası + o stance ikonu parlar
  if (p.showcaseGif) {
    const g = p.showcaseGif;
    const gsc = g.scale ?? (640 / g.frameH);
    const gw = g.frameW * gsc, gh = g.frameH * gsc;
    const gx = STAGE.w / 2 - gw / 2;
    const gy = (stageH - gh) / 2 - 30;            // arka plana göre dikey ortala (biraz üste)
    const afps = g.animFps ?? 8;
    const idx = Math.floor(t * afps) % g.frames;
    const sw = gw;
    const isStance = mode !== "setup";
    const c = isStance ? STANCE[mode as StanceKind].color : "#4aa3ff";
    const ringAppear = snap(frame, fps, 0.4, 18);
    return (
      <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
        <Background />
        <ContentGate>
          <div style={{ position: "absolute", left: STAGE.l, top: stageT, width: STAGE.w, height: stageH, borderRadius: 28, border: "6px solid #f2ede4", overflow: "hidden", background: "#0f0d1a", boxShadow: "0 10px 34px rgba(0,0,0,0.5)", transform: `scale(${0.96 + 0.04 * stageIn})`, transformOrigin: "50% 30%", opacity: stageIn }}>
            {!p.hideChar && (p.sceneBg ? (
              <Img src={staticFile(p.sceneBg)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} />
            ) : (
              <>
                <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,16,38,0.6), rgba(10,8,22,0.85))" }} />
                <div style={{ position: "absolute", left: 0, top: stageH - 150, width: STAGE.w, height: 150, background: "linear-gradient(180deg, rgba(30,24,52,0.85), rgba(12,10,22,0.95))", borderTop: "5px solid rgba(140,120,200,0.3)" }} />
              </>
            ))}

            {/* ŞABLON (hideChar): 3 stance gif'i yan yana (rowGifs) — verilmezse eski 3 ikon */}
            {p.hideChar && p.rowGifs && (() => {
              const n = p.rowGifs.length;
              const isz = 290, gap = 50;
              const total = isz * n + gap * (n - 1);
              const l0 = (STAGE.w - total) / 2;
              const top = (stageH - isz) / 2;
              return p.rowGifs.map((g, i) => {
                const c = STANCE[ORDER[i % 3]].color;
                const ap = bouncy(frame, fps, 0.3 + i * 0.15);
                const gsc = isz / g.frameH;
                const gw = g.frameW * gsc;
                const idx = Math.floor(t * (g.animFps ?? 8)) % g.frames;
                return (
                  <div key={i} style={{ position: "absolute", left: l0 + i * (isz + gap), top, width: isz, height: isz, transform: `scale(${ap})`, transformOrigin: "50% 50%" }}>
                    <div style={{ position: "absolute", left: isz / 2 - gw / 2, top: 0, width: gw, height: isz, overflow: "hidden" }}>
                      <Img src={staticFile(g.sheet)} style={{ position: "absolute", left: -idx * gw, top: 0, width: g.frames * gw, height: isz, imageRendering: "pixelated", filter: `drop-shadow(0 0 14px ${c}aa)` }} />
                    </div>
                  </div>
                );
              });
            })()}
            {p.hideChar && !p.rowGifs && (() => {
              const isz = 240, gap = 60;
              const total = isz * 3 + gap * 2;
              const l0 = (STAGE.w - total) / 2;
              const top = (stageH - isz) / 2;
              return ORDER.map((kind, i) => {
                const c = STANCE[kind].color;
                const ap = bouncy(frame, fps, 0.3 + i * 0.15);
                const pulse = 1 + 0.03 * Math.sin((frame / fps) * Math.PI * 2 + i);
                return (
                  <div key={kind} style={{ position: "absolute", left: l0 + i * (isz + gap), top, width: isz, height: isz, transform: `scale(${ap * pulse})`, transformOrigin: "50% 50%" }}>
                    <div style={{ width: "100%", height: "100%", borderRadius: 32, border: `7px solid ${c}`, background: "rgba(14,12,28,0.9)", boxShadow: `0 0 34px ${c}, inset 0 0 22px ${c}55`, padding: 42 }}>
                      <StanceGlyph kind={kind} color={c} />
                    </div>
                  </div>
                );
              });
            })()}

            {/* boss / tehdit — üst (setup) */}
            {p.boss && (
              <SpriteAnim sheet={p.boss.sheet} frames={p.boss.frames} frameW={p.boss.frameW ?? 64} frameH={p.boss.frameH}
                frame={frame} fps={fps} animFps={8}
                x={(STAGE.w - (p.boss.frameW ?? 64) * (p.boss.scale ?? 5)) / 2} y={p.boss.y ?? 30}
                scale={p.boss.scale ?? 5} zIndex={2} filter="brightness(0.82) drop-shadow(0 0 22px rgba(200,60,90,0.5))" />
            )}

            {/* gelen saldırı dalgası (setup tehdidi) */}
            {p.projectile && (
              <ProjectileField sheet={p.projectile.sheet} frames={p.projectile.frames}
                frameW={p.projectile.frameW ?? 64} frameH={p.projectile.frameH ?? 64}
                frame={frame} fps={fps} count={p.projectile.count ?? 6}
                startAt={p.projectile.startAt ?? 0.3} speed={p.projectile.speed ?? 620}
                scale={p.projectile.scale ?? 4} yMin={340} yMax={560} />
            )}

            {/* stance accent aura + ayak halkası (stance sahneleri) */}
            {isStance && (
              <>
                <div style={{ position: "absolute", left: gx + gw / 2 - 190, top: gy + gh * 0.30, width: 380, height: 380, borderRadius: "50%", background: `radial-gradient(circle, ${c}44, transparent 66%)`, zIndex: 2, opacity: 0.5 + 0.15 * Math.sin(frame * 0.12) }} />
                {!p.hideRing && (
                  <SelectionRing frame={frame} fps={fps} cx={gx + gw / 2} cy={gy + gh * 0.82} rx={gw * 0.20} color={c} appear={ringAppear} active flashT={0} />
                )}
              </>
            )}

            {/* mage stance gif — spritesheet frame penceresi (hideChar: sadece şablon) */}
            {!p.hideChar && (
              <div style={{ position: "absolute", left: gx, top: gy, width: gw, height: gh, overflow: "hidden", zIndex: 4 }}>
                <Img src={staticFile(g.sheet)} style={{ position: "absolute", left: -idx * sw, top: 0, width: g.frames * sw, height: gh, imageRendering: "pixelated", filter: isStance ? `drop-shadow(0 0 16px ${c}aa)` : undefined }} />
              </div>
            )}
          </div>

          {/* ---- ORTA UI: stance bar (şablonda gizli — ikonlar sahnede) ---- */}
          {!p.hideChar && !p.hideStanceBar && <StanceBar active={active} />}
        </ContentGate>

        {/* ---- ALT: boş yazı barı + güven büstü ---- */}
        {p.bar !== false && <BottomBar at={p.bar?.at ?? 0.5} top={1010} width={980} />}
        <BottomSprite src={p.guven?.src ?? "guven_neutral.png"} at={p.guven?.at ?? 0.4} w={p.guven?.w ?? 440} />
      </AbsoluteFill>
    );
  }

  // ---- setup: karakter duruş döngüsü (idle → off → def → idle) ----
  const setupSheet = () => {
    if (t < 1.1) return { s: "w_idle_6.png", f: 6 };
    if (t < 2.1) return { s: "w_off_6.png", f: 6 };
    if (t < 3.1) return { s: "w_def_6.png", f: 6 };
    return { s: "w_idle_6.png", f: 6 };
  };
  const setupActive = mode === "setup" ? (t < 1.1 ? null : t < 2.1 ? 0 : t < 3.1 ? 1 : t < 3.9 ? 2 : null) : active;

  // ---- offense: karakter yukarı hamle → saldırı → geri ----
  const lunge = mode === "offense" ? smooth(clamp01((t - actAt) / 0.45)) - smooth(clamp01((t - actAt - 0.9) / 0.5)) : 0;
  const offX = HOME_X;
  const offY = HOME_Y - lunge * 230;   // düşmana doğru yukarı
  const offAttacking = mode === "offense" && t >= actAt && t <= actAt + 0.9;

  // ---- defense: kalkan + kısa geri savrulma ----
  const impactK = mode === "defense" ? smooth(clamp01((t - actAt) / 0.16)) - smooth(clamp01((t - actAt - 0.4) / 0.5)) : 0;
  const defX = HOME_X + impactK * 60;  // sınırlı geri savrulma
  const shieldOn = mode === "defense" && t >= actAt - 0.35 && t <= actAt + 1.1;
  const shieldFlash = mode === "defense" ? Math.max(0, 1 - Math.abs(t - actAt) / 0.35) : 0;

  // ---- focus: kilit + şarj + darbe ----
  const chargeDur = 1.4;
  const chargeP = mode === "focus" ? clamp01((t - actAt) / chargeDur) : 0;
  const strikeAt = actAt + chargeDur;
  const focusLunge = mode === "focus" ? smooth(clamp01((t - strikeAt) / 0.3)) - smooth(clamp01((t - strikeAt - 0.7) / 0.5)) : 0;
  const focusY = HOME_Y - focusLunge * 250;
  const blast = mode === "focus" ? clamp01((t - strikeAt) / 0.5) : 0;
  const focusStriking = mode === "focus" && t >= strikeAt && t <= strikeAt + 0.7;

  // Karakter sheet + konum (mode'a göre)
  let charSheet = { s: "w_idle_6.png", f: 6 };
  let charX = HOME_X, charY = HOME_Y;
  let charFps = 8;
  if (mode === "setup") { charSheet = setupSheet(); }
  else if (mode === "offense") { charSheet = offAttacking ? { s: "w_off_6.png", f: 6 } : { s: "w_idle_6.png", f: 6 }; charX = offX; charY = offY; charFps = offAttacking ? 13 : 8; }
  else if (mode === "defense") { charSheet = { s: "w_def_6.png", f: 6 }; charX = defX; charY = HOME_Y; }
  else if (mode === "focus") { charSheet = focusStriking ? { s: "w_off_6.png", f: 6 } : (t >= actAt ? { s: "w_def_6.png", f: 6 } : { s: "w_idle_6.png", f: 6 }); charY = focusY; charFps = focusStriking ? 14 : 7; }

  // Düşman: darbe anında hit sheet + geri savrulma (offense orta, focus büyük).
  const enemyHitAt = mode === "offense" ? actAt + 0.35 : mode === "focus" ? strikeAt + 0.2 : 99;
  const enemyHit = t >= enemyHitAt && t <= enemyHitAt + 0.7;
  const knockAmt = mode === "offense" ? 70 : mode === "focus" ? 240 : 0;
  const knockK = t >= enemyHitAt ? smooth(clamp01((t - enemyHitAt) / 0.3)) - smooth(clamp01((t - enemyHitAt - 1.0) / 0.6)) : 0;
  const enemyY = ENEMY_Y - knockK * knockAmt;
  const enemySheet = enemyHit ? { s: "dummy_hit_8.png", f: 8 } : { s: "dummy_idle_5.png", f: 5 };

  // Focus enerji parçacıkları: dışarıdan karaktere içeri süzülür (birikim).
  const gathering = mode === "focus" && t >= actAt && t < strikeAt;

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <ContentGate>
        {/* ---- ÜST COMBAT ÇERÇEVESİ (içerik burada sıkışır, clip) ---- */}
        <div style={{ position: "absolute", left: STAGE.l, top: stageT, width: STAGE.w, height: stageH, borderRadius: 28, border: "6px solid #f2ede4", overflow: "hidden", background: "#0f0d1a", boxShadow: "0 10px 34px rgba(0,0,0,0.5)", transform: `scale(${0.96 + 0.04 * stageIn})`, transformOrigin: "50% 30%", opacity: stageIn }}>
          <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom}) translate(${sx}px,${sy}px)`, transformOrigin: "50% 46%" }}>
            <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,16,38,0.6), rgba(10,8,22,0.85))" }} />
            {/* zemin bandı */}
            <div style={{ position: "absolute", left: 0, top: stageH - 150, width: STAGE.w, height: 150, background: "linear-gradient(180deg, rgba(30,24,52,0.85), rgba(12,10,22,0.95))", borderTop: "5px solid rgba(140,120,200,0.3)" }} />

            {/* DÜŞMAN — üst */}
            <SpriteAnim sheet={enemySheet.s} frames={enemySheet.f} frameW={64}
              frame={enemyHit ? frame - enemyHitAt * fps : frame} fps={fps} animFps={enemyHit ? 14 : 8}
              x={ENEMY_X} y={enemyY} scale={ENEMY_SC} zIndex={2}
              filter={`brightness(${enemyHit ? 1.3 : 0.8}) drop-shadow(0 0 22px rgba(200,60,90,0.5))`} />

            {/* GELEN SALDIRI — setup + defense'te düşman mermi dalgası */}
            {p.projectile && (mode === "setup" || mode === "defense" || mode === "focus") && (
              <ProjectileField sheet={p.projectile.sheet} frames={p.projectile.frames}
                frameW={p.projectile.frameW ?? 64} frameH={p.projectile.frameH ?? 64}
                frame={frame} fps={fps} count={p.projectile.count ?? 6}
                startAt={p.projectile.startAt ?? 0.3} speed={p.projectile.speed ?? 640}
                scale={p.projectile.scale ?? 4} yMin={340} yMax={560} />
            )}

            {/* FOCUS: ayak altı sabitleyici halka (kilit) */}
            {mode === "focus" && t >= actAt - 0.1 && (
              <SelectionRing frame={frame} fps={fps}
                cx={HOME_X + CW / 2} cy={HOME_Y + CH * 0.9} rx={CW * 0.34}
                color={accent} appear={snap(frame, fps, actAt, 16)} active
                flashT={blast > 0 ? Math.max(0, 1 - blast) : 0} />
            )}

            {/* FOCUS: enerji birikim parçacıkları (dışarıdan içeri) */}
            {gathering && (
              <svg width={STAGE.w} height={stageH} style={{ position: "absolute", inset: 0, zIndex: 3 }}>
                {Array.from({ length: 12 }).map((_, i) => {
                  const a = (i / 12) * Math.PI * 2;
                  const local = (chargeP + (i % 4) / 4) % 1;          // sürekli akış
                  const r = (1 - local) * 260 + 30;
                  const cx = HOME_X + CW / 2 + Math.cos(a) * r;
                  const cy = HOME_Y + CH * 0.45 + Math.sin(a) * r * 0.8;
                  return <rect key={i} x={cx} y={cy} width={13} height={13} rx={3} fill={accent} opacity={0.4 + local * 0.5} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />;
                })}
              </svg>
            )}
            {/* FOCUS: birikim auarası karakter çevresinde (şarj yoğunluğu) */}
            {mode === "focus" && chargeP > 0 && chargeP < 1 && (
              <div style={{ position: "absolute", left: HOME_X + CW / 2 - 150, top: HOME_Y + CH * 0.45 - 150, width: 300, height: 300, borderRadius: "50%", background: `radial-gradient(circle, ${accent}55, transparent 68%)`, opacity: 0.4 + chargeP * 0.5, zIndex: 3 }} />
            )}

            {/* OFFENSE: saldırı vuruş çizgileri */}
            {mode === "offense" && offAttacking && (
              <svg width={STAGE.w} height={stageH} style={{ position: "absolute", inset: 0, zIndex: 4 }}>
                {[0, 1, 2].map((i) => (
                  <line key={i} x1={CX - 40 + i * 30} y1={offY + 40 + i * 50} x2={CX + 120 + i * 30} y2={offY + 10 + i * 50}
                    stroke={accent} strokeWidth={7 - i} strokeLinecap="round" opacity={0.6} style={{ filter: `drop-shadow(0 0 6px ${accent})` }} />
                ))}
              </svg>
            )}

            {/* DEFENSE: mavi kalkan yayı (karakter önünde/üstünde) */}
            {shieldOn && (
              <svg width={STAGE.w} height={stageH} style={{ position: "absolute", inset: 0, zIndex: 4 }}>
                {(() => {
                  const scx = defX + CW / 2, scy = HOME_Y + CH * 0.42;
                  const op = 0.5 + shieldFlash * 0.5;
                  return (
                    <g style={{ filter: `drop-shadow(0 0 ${10 + shieldFlash * 22}px ${accent})` }}>
                      <path d={`M${scx - 150} ${scy} A170 170 0 0 1 ${scx + 150} ${scy}`} fill="none" stroke={accent} strokeWidth={12 + shieldFlash * 8} opacity={op} strokeLinecap="round" />
                      <path d={`M${scx - 110} ${scy - 30} A130 130 0 0 1 ${scx + 110} ${scy - 30}`} fill="none" stroke="#cdeeff" strokeWidth={5} opacity={op * 0.8} />
                      {shieldFlash > 0.3 && Array.from({ length: 6 }).map((_, i) => {
                        const a = -Math.PI * 0.85 + (i / 5) * Math.PI * 0.7;
                        return <circle key={i} cx={scx + Math.cos(a) * 170} cy={scy + Math.sin(a) * 170} r={6 + shieldFlash * 6} fill="#cdeeff" opacity={shieldFlash} />;
                      })}
                    </g>
                  );
                })()}
              </svg>
            )}

            {/* ANA KARAKTER */}
            {(() => {
              const curActive = mode === "setup" ? setupActive : active;
              const aura = mode === "offense" && offAttacking;
              return (
                <>
                  {(mode === "setup" && curActive != null) && (
                    <div style={{ position: "absolute", left: charX, top: charY, width: CW, height: CH, borderRadius: 40, background: `radial-gradient(circle, ${STANCE[ORDER[curActive]].color}44, transparent 66%)`, zIndex: 2, opacity: 0.55 }} />
                  )}
                  <SpriteAnim sheet={charSheet.s} frames={charSheet.f} frameW={96}
                    frame={frame} fps={fps} animFps={charFps}
                    x={charX} y={charY} scale={CHAR_SC} zIndex={5}
                    filter={aura ? `drop-shadow(0 0 14px ${accent}) brightness(1.15)` : (mode === "focus" && focusStriking ? `drop-shadow(0 0 26px ${accent}) brightness(1.4) saturate(1.3)` : undefined)} />
                </>
              );
            })()}

            {/* FOCUS: darbe patlaması (halka + parlama) */}
            {mode === "focus" && blast > 0 && (
              <>
                <div style={{ position: "absolute", left: ENEMY_X + EW / 2 - 40, top: enemyY + EW * 0.5 - 40, width: 80, height: 80, borderRadius: "50%", border: `${10 + (1 - blast) * 8}px solid ${accent}`, transform: `scale(${1 + blast * 6})`, transformOrigin: "50% 50%", opacity: (1 - blast) * 0.95, zIndex: 6, filter: `drop-shadow(0 0 30px ${accent})` }} />
                <div style={{ position: "absolute", left: ENEMY_X + EW / 2 - 130, top: enemyY + EW * 0.5 - 130, width: 260, height: 260, borderRadius: "50%", background: `radial-gradient(circle, ${accent}, transparent 65%)`, opacity: (1 - blast) * 0.8, zIndex: 5 }} />
                <svg width={STAGE.w} height={stageH} style={{ position: "absolute", inset: 0, zIndex: 6 }}>
                  {Array.from({ length: 14 }).map((_, i) => {
                    const a = (i / 14) * Math.PI * 2;
                    const r = blast * 220;
                    return <rect key={i} x={ENEMY_X + EW / 2 + Math.cos(a) * r} y={enemyY + EW * 0.5 + Math.sin(a) * r} width={16} height={16} fill={accent} opacity={(1 - blast) * 0.9} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />;
                  })}
                </svg>
              </>
            )}

            {/* OFFENSE: orta darbe flaşı */}
            {mode === "offense" && enemyHit && (
              <div style={{ position: "absolute", left: ENEMY_X + EW / 2 - 90, top: enemyY + EW * 0.5 - 90, width: 180, height: 180, borderRadius: "50%", background: `radial-gradient(circle, ${accent}cc, transparent 65%)`, opacity: Math.max(0, 1 - (t - enemyHitAt) / 0.4), zIndex: 5 }} />
            )}
          </div>
        </div>

        {/* FOCUS şarj barı — combat çerçevesi üstünde (kilit geri bildirimi) */}
        {mode === "focus" && chargeP > 0 && chargeP < 1 && (
          <ChargeBar p={chargeP} x={540} y={stageT + HOME_Y - 40} color={accent} />
        )}

        {/* ---- ORTA UI: stance bar ---- */}
        {!p.hideStanceBar && <StanceBar active={mode === "setup" ? setupActive : active} />}
      </ContentGate>

      {/* ---- ALT: boş yazı barı + güven büstü ---- */}
      {p.bar !== false && <BottomBar at={p.bar?.at ?? 0.5} top={1010} width={980} />}
      <BottomSprite src={p.guven?.src ?? "guven_neutral.png"} at={p.guven?.at ?? 0.4} w={p.guven?.w ?? 440} />
    </AbsoluteFill>
  );
};

// ============================================================================
// Layout: stance-final — üçlü karşılaştırma. 3 dikey panel sırayla parlar, her
// panelde duruşun mini hareket dili; altta karakter savaş pozunda + halka flaşı.
// ============================================================================
export const StanceFinal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const PW = 940, PH = 356, PL = 70, PT = 48, GAP = 22;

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
          const c = STANCE[kind].color;
          const lt = Math.max(0, (t - at - 0.4) % 2.0);          // panel-yerel demo loop
          const dk = smooth(Math.min(1, lt / 0.7));
          return (
            <div key={kind} style={{ position: "absolute", left: PL, top, width: PW, height: PH, transform: `scale(${ap})`, transformOrigin: "50% 50%" }}>
              <div style={{ width: "100%", height: "100%", borderRadius: 28, border: `6px solid ${c}`, background: "rgba(14,12,28,0.9)", boxShadow: `0 0 ${18 + glow * 34}px ${c}${glow > 0.5 ? "" : "55"}`, display: "flex", alignItems: "center", overflow: "hidden" }}>
                {/* sol: ikon */}
                <div style={{ width: PH * 0.7, height: PH * 0.7, margin: "0 30px", flexShrink: 0, filter: `brightness(${0.7 + glow * 0.6})` }}>
                  <StanceGlyph kind={kind} color={c} />
                </div>
                {/* sağ: mini hareket demosu */}
                <svg width={PW - PH * 0.7 - 90} height={PH} style={{ overflow: "visible" }}>
                  {kind === "offense" && (() => {
                    const hx = 40 + dk * 380;   // akıcı ileri hamle
                    return (<g>
                      <circle cx={hx} cy={PH / 2} r={24} fill={c} style={{ filter: `drop-shadow(0 0 12px ${c})` }} />
                      {dk > 0.6 && <g stroke={c} strokeWidth={6} strokeLinecap="round" opacity={interpolate(dk, [0.6, 1], [0, 0.8])}>
                        <line x1={hx + 30} y1={PH / 2 - 30} x2={hx + 90} y2={PH / 2 - 60} />
                        <line x1={hx + 30} y1={PH / 2 + 30} x2={hx + 90} y2={PH / 2 + 60} />
                      </g>}
                    </g>);
                  })()}
                  {kind === "defense" && (() => {
                    const push = Math.sin(dk * Math.PI) * 40;   // kısa geri savrulma
                    return (<g>
                      <circle cx={160 + push} cy={PH / 2} r={24} fill={c} style={{ filter: `drop-shadow(0 0 12px ${c})` }} />
                      <path d={`M${210 + push} ${PH / 2 - 70} A80 80 0 0 1 ${210 + push} ${PH / 2 + 70}`} fill="none" stroke={c} strokeWidth={10} opacity={0.4 + dk * 0.5} style={{ filter: `drop-shadow(0 0 10px ${c})` }} />
                      <circle cx={420} cy={PH / 2} r={14} fill="#ff7a3a" opacity={0.85} style={{ filter: "drop-shadow(0 0 8px #ff7a3a)" }} />
                    </g>);
                  })()}
                  {kind === "focus" && (() => {
                    const phase = (t - at - 0.4) % 2.4;
                    const charge = Math.min(1, phase / 1.4);
                    const burst = phase >= 1.4 ? Math.min(1, (phase - 1.4) / 0.6) : 0;
                    return (<g>
                      <circle cx={120} cy={PH / 2} r={30} fill="none" stroke={c} strokeWidth={4} opacity={0.4} />
                      <circle cx={120} cy={PH / 2} r={30 * (1 - charge) + 6} fill={c} opacity={0.6 + charge * 0.4} style={{ filter: `drop-shadow(0 0 ${6 + charge * 14}px ${c})` }} />
                      {burst > 0 && <>
                        <circle cx={430} cy={PH / 2} r={20 + burst * 90} fill="none" stroke={c} strokeWidth={8} opacity={1 - burst} />
                        <circle cx={430} cy={PH / 2} r={30} fill={c} opacity={(1 - burst) * 0.9} style={{ filter: `drop-shadow(0 0 18px ${c})` }} />
                      </>}
                    </g>);
                  })()}
                </svg>
              </div>
            </div>
          );
        })}
        {/* alt: mage duruş pozu + halka flaşı (video mage → warrior DEĞİL) */}
        {(() => {
          const SC = 1.5, fW = 384, w = fW * SC;         // mage frame 384px
          const y = PT + 3 * (PH + GAP) + 10;
          const feetY = y + fW * SC * 0.86;              // mage içeriği frame alt-ortasında
          const pose = bouncy(frame, fps, 2.6);
          const ringFlash = interpolate(t, [3.0, 3.4, 4.2], [0, 1, 0.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          return (
            <>
              <SelectionRing frame={frame} fps={fps} cx={540} cy={feetY} rx={w * 0.20} color="#ffd66b" appear={snap(frame, fps, 2.4, 18)} active flashT={ringFlash} />
              <div style={{ opacity: pose > 0 ? 1 : 0 }}>
                <SpriteAnim sheet="mage_stance_offense_6.png" frames={6} frameW={fW} frame={frame} fps={fps} animFps={9} x={540 - w / 2} y={y} scale={SC} zIndex={3} />
              </div>
            </>
          );
        })()}
      </ContentGate>
    </AbsoluteFill>
  );
};
