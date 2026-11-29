import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Background } from "../blocks";
import { snap, bouncy, ContentGate, BottomBar, BottomSprite } from "./core";
import { SpriteAnim, SelectionRing, ProjectileField } from "./sprites";

// ============================================================================
// weapon.tsx — Senaryo "Silah Sistemi" (metinsiz). Silahlar statları DEĞİL,
// yeteneklerin çıktısını/maliyetini değiştirir. Aynı savaş koşulunda iki silah:
//   magic-staff      : büyü cast (m_cast_6) + enerji birikimi + fireball → patlama,
//                      mana göstergesi azalır, güçlü büyü hasarı
//   sword-shield-def : Defense duruşuna EK avantaj — güçlü kalkan halkası, savrulma azalır
//   sword-shield-atk : kılıç yeteneği — hedef işareti + geniş saldırı yayı + büyük darbe
// Layout'lar: weapon-scene (mode'lu) + weapon-final (iki silah karşılaştırma).
// Sabit stat şeridi HER modda görünür (silah statı değiştirmez vurgusu). Silah
// ikonları asset YOK → SVG glyph (kural 5). Slot sekmesinde boş yuvalar =
// genişleyebilir sistem. Dikey bant: combat çerçevesi | weapon bar top866 | bar1010 | güven1440.
// ============================================================================

const smooth = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

const STAGE = { l: 30, t: 44, w: 1020, h: 812 };
const CX = STAGE.w / 2;
const CHAR_SC = 4.0;
const CW = 96 * CHAR_SC, CH = 96 * CHAR_SC;
const HOME_X = CX - CW / 2, HOME_Y = 384;
const ENEMY_SC = 5, EW = 64 * ENEMY_SC;
const ENEMY_X = CX - EW / 2, ENEMY_Y = 44;

const WEAPON = {
  "magic-staff": { color: "#b06bff", label: "magic staff" },
  "sword-shield": { color: "#ffcf5a", label: "sword & shield" },
} as const;
type WeaponKind = keyof typeof WEAPON;
const ORDER: WeaponKind[] = ["magic-staff", "sword-shield"];
const SHIELD_C = "#54c8ff";

// --- Silah ikon glyph (SVG, 100x100) ---
const WeaponGlyph: React.FC<{ kind: WeaponKind; color: string }> = ({ kind, color }) => (
  <svg viewBox="0 0 100 100" width="100%" height="100%" style={{ filter: `drop-shadow(0 0 6px ${color}aa)` }}>
    {kind === "magic-staff" && (
      // asa: uzun sap + tepe kristal + ışıltı
      <g stroke={color} strokeLinecap="round" fill="none">
        <line x1={34} y1={86} x2={62} y2={28} strokeWidth={8} />
        <path d="M62 28 l0 0" />
        <path d="M62 14 l9 12 l-9 12 l-9 -12 Z" fill={color} stroke={color} strokeWidth={3} strokeLinejoin="round" />
        <g stroke={color} strokeWidth={4} opacity={0.8}>
          <line x1={62} y1={6} x2={62} y2={0} /><line x1={78} y1={12} x2={83} y2={8} /><line x1={46} y1={12} x2={41} y2={8} />
        </g>
      </g>
    )}
    {kind === "sword-shield" && (
      // kalkan + kılıç bindirme
      <g strokeLinejoin="round" strokeLinecap="round">
        <path d="M32 20 L58 28 V50 C58 66 47 74 33 80 C19 74 8 66 8 50 V28 Z" transform="translate(6,2)" fill="none" stroke={color} strokeWidth={6} />
        <g stroke={color} strokeWidth={5} fill="none">
          <line x1={54} y1={82} x2={86} y2={30} strokeWidth={8} />
          <path d="M86 30 l6 -12 l-12 6 Z" fill={color} stroke="none" />
          <line x1={50} y1={70} x2={64} y2={78} />
        </g>
      </g>
    )}
  </svg>
);

// --- Sabit stat şeridi (silah statı değiştirmez): 4 stat ikonu + sabit dolum ---
const STAT_ICONS = [
  { icon: "stat_icon_physic.png", fill: 0.7, c: "#ff5a5a" },
  { icon: "stat_icon_magic.png", fill: 0.6, c: "#54c8ff" },
  { icon: "stat_icon_endurance.png", fill: 0.75, c: "#5a78d8" },
  { icon: "stat_icon_dexterity.png", fill: 0.55, c: "#4bd66b" },
];
const StatStrip: React.FC<{ at?: number }> = ({ at = 0.3 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const ap = snap(frame, fps, at, 18);
  return (
    <div style={{ position: "absolute", left: 16, top: 14, display: "flex", gap: 8, padding: "8px 12px", borderRadius: 16, background: "rgba(10,8,22,0.78)", border: "3px solid rgba(180,160,220,0.4)", transform: `translateY(${(1 - ap) * -30}px)`, opacity: ap, zIndex: 7 }}>
      {STAT_ICONS.map((s) => (
        <div key={s.icon} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, width: 52 }}>
          <Img src={staticFile(s.icon)} style={{ width: 40, height: 40, imageRendering: "pixelated" }} />
          <div style={{ width: 46, height: 8, borderRadius: 4, background: "rgba(255,255,255,0.14)" }}>
            <div style={{ width: `${s.fill * 100}%`, height: "100%", borderRadius: 4, background: s.c, boxShadow: `0 0 6px ${s.c}` }} />
          </div>
        </div>
      ))}
    </div>
  );
};

// --- Mana göstergesi (magic-staff): dolu başlar, cast'te azalır ---
const ManaGauge: React.FC<{ p: number }> = ({ p }) => (
  <div style={{ position: "absolute", right: 18, top: 18, width: 240, zIndex: 7 }}>
    <div style={{ fontSize: 0 }} />
    <div style={{ width: "100%", height: 30, borderRadius: 15, border: "4px solid #6aa0ff", background: "rgba(8,10,26,0.82)", boxShadow: "0 0 16px rgba(90,140,255,0.5)" }}>
      <div style={{ margin: 4, width: `calc(${clamp01(p) * 100}% - 8px)`, height: 18, borderRadius: 9, background: "linear-gradient(90deg,#4a7bff,#9fd0ff)", boxShadow: "0 0 12px #6aa0ff", transition: "none" }} />
    </div>
  </div>
);

// --- Silah slot sekmesi (weapon bar): 2 dolu + 2 boş (genişleyebilir sistem) ---
const WeaponSlots: React.FC<{ active: number | null; at?: number; top?: number; slots?: number }> = ({ active, at = 0.4, top = 866, slots = 4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = 118, gap = 30;
  const total = size * slots + gap * (slots - 1);
  const left0 = (1080 - total) / 2;
  return (
    <div style={{ position: "absolute", left: 0, top, width: 1080, zIndex: 6 }}>
      {Array.from({ length: slots }).map((_, i) => {
        const ap = bouncy(frame, fps, at + i * 0.12);
        const kind = ORDER[i];
        const on = active === i;
        const c = kind ? WEAPON[kind].color : "#8a84a0";
        const pulse = on ? 1.1 + 0.05 * Math.sin((frame / fps) * Math.PI * 3) : 1;
        return (
          <div key={i} style={{ position: "absolute", left: left0 + i * (size + gap), top: 0, width: size, height: size, transform: `scale(${ap * pulse})`, transformOrigin: "50% 50%", opacity: kind ? (on ? 1 : 0.5) : 0.6 }}>
            <div style={{ width: "100%", height: "100%", borderRadius: 22, border: kind ? `6px solid ${on ? c : "#f2ede4"}` : "5px dashed rgba(180,170,210,0.55)", background: on ? "rgba(14,12,28,0.92)" : "rgba(14,12,28,0.7)", boxShadow: on ? `0 0 28px ${c}, inset 0 0 16px ${c}55` : "0 6px 14px rgba(0,0,0,0.5)", padding: 20, filter: on ? undefined : "saturate(0.6)", display: "flex", alignItems: "center", justifyContent: "center" }}>
              {kind ? <WeaponGlyph kind={kind} color={on ? c : "#c9c2b6"} /> : <div style={{ fontSize: 52, color: "rgba(200,190,225,0.5)", fontWeight: 300, lineHeight: 1 }}>+</div>}
            </div>
            {on && <div style={{ position: "absolute", left: "18%", bottom: -14, width: "64%", height: 7, borderRadius: 4, background: c, boxShadow: `0 0 14px ${c}` }} />}
          </div>
        );
      })}
    </div>
  );
};

// --- Silah ikon showcase (tab modu): 4 ikon ÇERÇEVE İÇİNDE ortalanmış ---
// (karakter/dummy/stat YOK — yalnız silah slotları büyük+merkezde)
const WeaponShowcase: React.FC<{ at?: number }> = ({ at = 0.4 }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const size = 200, gap = 48, n = 4;
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", alignItems: "center", justifyContent: "center", gap, zIndex: 6 }}>
      {Array.from({ length: n }).map((_, i) => {
        const ap = bouncy(frame, fps, at + i * 0.14);
        const kind = ORDER[i];
        const c = kind ? WEAPON[kind].color : "#8a84a0";
        const pulse = kind ? 1 + 0.03 * Math.sin((frame / fps) * Math.PI * 2 + i) : 1;
        return (
          <div key={i} style={{ width: size, height: size, transform: `scale(${ap * pulse})`, transformOrigin: "50% 50%", opacity: kind ? 1 : 0.6 }}>
            <div style={{ width: "100%", height: "100%", borderRadius: 32, border: kind ? `7px solid ${c}` : "6px dashed rgba(180,170,210,0.55)", background: "rgba(14,12,28,0.9)", boxShadow: kind ? `0 0 34px ${c}66, inset 0 0 20px ${c}33` : "0 8px 18px rgba(0,0,0,0.5)", padding: kind ? 34 : 18, display: "flex", alignItems: "center", justifyContent: "center" }}>
              {kind ? <WeaponGlyph kind={kind} color={c} /> : (
                <div style={{ textAlign: "center", color: "rgba(205,196,228,0.72)", fontFamily: "system-ui, sans-serif", fontWeight: 700, fontSize: 27, lineHeight: 1.15, letterSpacing: 1, textTransform: "uppercase" }}>
                  COMING<br />SOON
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
};

// ============================================================================
// Layout: weapon-scene
// ============================================================================
type WeaponSceneParams = {
  mode: "tab" | "magic-staff" | "sword-shield-def" | "sword-shield-atk";
  active?: number | null;
  actAt?: number;
  projectile?: { sheet: string; frames: number; frameW?: number; frameH?: number; count?: number; startAt?: number; speed?: number; scale?: number };
  stageBg?: string;                 // çerçeve arka planı (screenshot cover) — set ise gradient/floor yerine bu
  charGif?: { sheet: string; frames: number; frameW?: number; animFps?: number; scale?: number; oneShot?: boolean; startAt?: number }; // ana karakteri gif sheet ile değiştir; oneShot=tek sefer (loop yok)
  hud?: { stats?: boolean; mana?: boolean };  // sol-üst stat şeridi / sağ-üst mana; varsayılan açık
  guven?: { src?: string; at?: number; w?: number };
  bar?: { at?: number };
};

export const WeaponScene: React.FC<WeaponSceneParams> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const mode = p.mode;
  const actAt = p.actAt ?? (mode === "tab" ? 99 : 1.7);
  const isSword = mode === "sword-shield-def" || mode === "sword-shield-atk";
  const active = p.active ?? (mode === "tab" ? null : mode === "magic-staff" ? 0 : 1);
  const accent = mode === "magic-staff" ? WEAPON["magic-staff"].color : isSword ? WEAPON["sword-shield"].color : "#8a84a0";

  const zoom = interpolate(snap(frame, fps, 0.3, 60), [0, 1], [1, 1.05]);
  let sx = 0, sy = 0;
  const shakeWin = mode === "sword-shield-atk" ? [actAt, actAt + 0.35] : mode === "magic-staff" ? [actAt + 0.4, actAt + 0.7] : [99, 99];
  if (t >= shakeWin[0] && t <= shakeWin[1]) { const a = 12; sx = Math.sin(frame * 1.8) * a; sy = Math.cos(frame * 2.4) * a * 0.7; }
  const stageIn = snap(frame, fps, 0.1, 20);

  // Enemy hit + knockback (magic ve sword-atk büyük, def yok).
  const enemyHitAt = mode === "magic-staff" ? actAt + 0.9 : mode === "sword-shield-atk" ? actAt + 0.3 : 99;
  const enemyHit = t >= enemyHitAt && t <= enemyHitAt + 0.7;
  const knockAmt = mode === "magic-staff" ? 150 : mode === "sword-shield-atk" ? 200 : 0;
  const knockK = t >= enemyHitAt ? smooth(clamp01((t - enemyHitAt) / 0.3)) - smooth(clamp01((t - enemyHitAt - 1.0) / 0.6)) : 0;
  const enemyY = ENEMY_Y - knockK * knockAmt;
  const enemySheet = enemyHit ? { s: "dummy_hit_8.png", f: 8 } : { s: "dummy_idle_5.png", f: 5 };

  // ---- magic-staff: cast + fireball + mana ----
  const casting = mode === "magic-staff" && t >= actAt - 0.5 && t <= actAt + 0.35;
  const gathering = mode === "magic-staff" && t >= actAt - 0.6 && t < actAt;
  const manaP = mode === "magic-staff" ? (t < actAt ? 1 : Math.max(0.32, 1 - smooth(clamp01((t - actAt) / 0.5)) * 0.6)) : 1;
  const muzzle = { x: HOME_X + CW * 0.66, y: HOME_Y + CH * 0.32 };
  const enemyC = { x: ENEMY_X + EW / 2, y: enemyY + EW * 0.5 };
  // magic fireball = tek gif sheet (fireball_gif_14): kare 0-8 uçuş, 9-13 patlama
  const gifStart = actAt;
  const gifT = t - gifStart;
  const gifDur = 14 / 10;                 // 1.4s @10fps
  const gifPlaying = mode === "magic-staff" && gifT >= 0 && gifT <= gifDur + 0.05;
  const travelK = clamp01(gifT / 0.85);   // kare ~8'e kadar hedefe var
  const fx = lerp(muzzle.x, enemyC.x, smooth(travelK));
  const fy = lerp(muzzle.y, enemyC.y, smooth(travelK));

  // ---- sword-shield-def: güçlü kalkan + kısa savrulma ----
  const impactK = mode === "sword-shield-def" ? smooth(clamp01((t - actAt) / 0.16)) - smooth(clamp01((t - actAt - 0.4) / 0.5)) : 0;
  const defX = HOME_X + impactK * 40;   // savrulma AZ (silah avantajı)
  const shieldOn = mode === "sword-shield-def" && t >= actAt - 0.35 && t <= actAt + 1.2;
  const shieldFlash = mode === "sword-shield-def" ? Math.max(0, 1 - Math.abs(t - actAt) / 0.4) : 0;

  // ---- sword-shield-atk: hedef işareti + geniş yay + darbe ----
  const marking = mode === "sword-shield-atk" && t >= actAt - 0.7 && t < actAt;
  const swinging = mode === "sword-shield-atk" && t >= actAt && t <= actAt + 0.6;
  const atkLunge = mode === "sword-shield-atk" ? smooth(clamp01((t - actAt) / 0.35)) - smooth(clamp01((t - actAt - 0.8) / 0.5)) : 0;

  // Karakter sheet + konum
  let charSheet = { s: "w_idle_6.png", f: 6 };
  let charX = HOME_X, charY = HOME_Y, charFps = 8;
  if (mode === "tab") { charSheet = { s: "w_idle_6.png", f: 6 }; }
  else if (mode === "magic-staff") { charSheet = casting ? { s: "m_cast_6.png", f: 6 } : { s: "m_idle_6.png", f: 6 }; charFps = casting ? 12 : 7; }
  else if (mode === "sword-shield-def") { charSheet = { s: "w_def_6.png", f: 6 }; charX = defX; }
  else if (mode === "sword-shield-atk") { charSheet = swinging ? { s: "w_off_6.png", f: 6 } : { s: "w_idle_6.png", f: 6 }; charY = HOME_Y - atkLunge * 200; charFps = swinging ? 14 : 8; }

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <ContentGate>
        {/* ---- ÜST COMBAT ÇERÇEVESİ ---- */}
        <div style={{ position: "absolute", left: STAGE.l, top: STAGE.t, width: STAGE.w, height: STAGE.h, borderRadius: 28, border: "6px solid #f2ede4", overflow: "hidden", background: "#0f0d1a", boxShadow: "0 10px 34px rgba(0,0,0,0.5)", transform: `scale(${0.96 + 0.04 * stageIn})`, transformOrigin: "50% 30%", opacity: stageIn }}>
          <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom}) translate(${sx}px,${sy}px)`, transformOrigin: "50% 46%" }}>
            {p.stageBg ? (
              <>
                {/* çerçeve arka planı = screenshot (cover) + legibility için hafif koyultma */}
                <Img src={staticFile(p.stageBg)} style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover", imageRendering: "pixelated" }} />
                <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(10,8,20,0.15), rgba(8,6,16,0.42))" }} />
              </>
            ) : (
              <>
                <AbsoluteFill style={{ background: "linear-gradient(180deg, rgba(20,16,38,0.6), rgba(10,8,22,0.85))" }} />
                <div style={{ position: "absolute", left: 0, top: STAGE.h - 150, width: STAGE.w, height: 150, background: "linear-gradient(180deg, rgba(30,24,52,0.85), rgba(12,10,22,0.95))", borderTop: "5px solid rgba(140,120,200,0.3)" }} />
              </>
            )}

            {/* DÜŞMAN (tab modunda yok) */}
            {mode !== "tab" && (
              <SpriteAnim sheet={enemySheet.s} frames={enemySheet.f} frameW={64}
                frame={enemyHit ? frame - enemyHitAt * fps : frame} fps={fps} animFps={enemyHit ? 14 : 8}
                x={ENEMY_X} y={enemyY} scale={ENEMY_SC} zIndex={2}
                filter={`brightness(${enemyHit ? 1.3 : 0.8}) drop-shadow(0 0 22px rgba(200,60,90,0.5))`} />
            )}

            {/* def modunda gelen düşman saldırısı */}
            {p.projectile && mode === "sword-shield-def" && (
              <ProjectileField sheet={p.projectile.sheet} frames={p.projectile.frames}
                frameW={p.projectile.frameW ?? 32} frameH={p.projectile.frameH ?? 48}
                frame={frame} fps={fps} count={p.projectile.count ?? 6}
                startAt={p.projectile.startAt ?? 0.3} speed={p.projectile.speed ?? 700}
                scale={p.projectile.scale ?? 4} yMin={340} yMax={560} />
            )}

            {/* magic: enerji birikim parçacıkları */}
            {gathering && (
              <svg width={STAGE.w} height={STAGE.h} style={{ position: "absolute", inset: 0, zIndex: 3 }}>
                {Array.from({ length: 12 }).map((_, i) => {
                  const a = (i / 12) * Math.PI * 2;
                  const local = (clamp01((t - (actAt - 0.6)) / 0.6) + (i % 4) / 4) % 1;
                  const r = (1 - local) * 220 + 24;
                  const gx = muzzle.x + Math.cos(a) * r, gy = muzzle.y - CH * 0.05 + Math.sin(a) * r * 0.8;
                  return <rect key={i} x={gx} y={gy} width={13} height={13} rx={3} fill={accent} opacity={0.4 + local * 0.5} style={{ filter: `drop-shadow(0 0 8px ${accent})` }} />;
                })}
              </svg>
            )}
            {mode === "magic-staff" && casting && (
              <div style={{ position: "absolute", left: muzzle.x - 130, top: muzzle.y - CH * 0.05 - 130, width: 260, height: 260, borderRadius: "50%", background: `radial-gradient(circle, ${accent}66, transparent 66%)`, opacity: 0.7, zIndex: 3 }} />
            )}

            {/* magic: gif fireball (uçuş kare0-8 muzzle→hedef, patlama kare9-13 hedefte) */}
            {gifPlaying && (
              <>
                <SpriteAnim sheet="fireball_gif_14.png" frames={14} frameW={384}
                  frame={frame - gifStart * fps} fps={fps} animFps={10} loop={false}
                  x={fx - 384 * 1.35 / 2} y={fy - 384 * 1.35 / 2} scale={1.35} zIndex={5}
                  filter="drop-shadow(0 0 22px #ff8a3a)" />
                {travelK < 1 && (
                  <div style={{ position: "absolute", left: fx - 70, top: fy - 70, width: 140, height: 140, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,150,60,0.5), transparent 65%)", zIndex: 4 }} />
                )}
              </>
            )}

            {/* sword-def: güçlü kalkan yayı (silah avantajı = ekstra parlak + çift halka) */}
            {shieldOn && (
              <svg width={STAGE.w} height={STAGE.h} style={{ position: "absolute", inset: 0, zIndex: 4 }}>
                {(() => {
                  const scx = defX + CW / 2, scy = HOME_Y + CH * 0.42, op = 0.55 + shieldFlash * 0.45;
                  return (
                    <g style={{ filter: `drop-shadow(0 0 ${14 + shieldFlash * 26}px ${SHIELD_C})` }}>
                      <path d={`M${scx - 170} ${scy} A190 190 0 0 1 ${scx + 170} ${scy}`} fill="none" stroke={SHIELD_C} strokeWidth={14 + shieldFlash * 10} opacity={op} strokeLinecap="round" />
                      <path d={`M${scx - 130} ${scy - 34} A150 150 0 0 1 ${scx + 130} ${scy - 34}`} fill="none" stroke="#dff2ff" strokeWidth={6} opacity={op * 0.85} />
                      <path d={`M${scx - 205} ${scy + 20} A225 225 0 0 1 ${scx + 205} ${scy + 20}`} fill="none" stroke={WEAPON["sword-shield"].color} strokeWidth={5} opacity={op * 0.7} strokeDasharray="10 12" />
                      {shieldFlash > 0.3 && Array.from({ length: 7 }).map((_, i) => {
                        const a = -Math.PI * 0.88 + (i / 6) * Math.PI * 0.76;
                        return <circle key={i} cx={scx + Math.cos(a) * 190} cy={scy + Math.sin(a) * 190} r={7 + shieldFlash * 6} fill="#dff2ff" opacity={shieldFlash} />;
                      })}
                    </g>
                  );
                })()}
              </svg>
            )}

            {/* sword-atk: hedef işareti */}
            {marking && (
              <svg width={STAGE.w} height={STAGE.h} style={{ position: "absolute", inset: 0, zIndex: 4 }}>
                {(() => {
                  const mk = clamp01((t - (actAt - 0.7)) / 0.5);
                  const r = lerp(90, 46, mk);
                  return (
                    <g stroke={accent} strokeWidth={5} fill="none" opacity={0.4 + mk * 0.6} style={{ filter: `drop-shadow(0 0 8px ${accent})` }}>
                      <circle cx={enemyC.x} cy={enemyC.y} r={r} strokeDasharray="14 10" transform={`rotate(${t * 120} ${enemyC.x} ${enemyC.y})`} />
                      <line x1={enemyC.x - r - 14} y1={enemyC.y} x2={enemyC.x - r + 8} y2={enemyC.y} />
                      <line x1={enemyC.x + r - 8} y1={enemyC.y} x2={enemyC.x + r + 14} y2={enemyC.y} />
                      <line x1={enemyC.x} y1={enemyC.y - r - 14} x2={enemyC.x} y2={enemyC.y - r + 8} />
                    </g>
                  );
                })()}
              </svg>
            )}
            {/* sword-atk: geniş saldırı yayı (charGif varsa gizle — gif kendi kılıç yayını taşır) */}
            {swinging && !p.charGif && (
              <svg width={STAGE.w} height={STAGE.h} style={{ position: "absolute", inset: 0, zIndex: 4 }}>
                {(() => {
                  const sw = clamp01((t - actAt) / 0.4);
                  const cx0 = charX + CW / 2, cy0 = charY + CH * 0.35;
                  const a0 = lerp(-2.4, -0.3, smooth(sw));
                  return (
                    <g opacity={1 - sw * 0.4}>
                      <path d={`M${cx0 + Math.cos(a0 - 0.5) * 260} ${cy0 + Math.sin(a0 - 0.5) * 260} A260 260 0 0 1 ${cx0 + Math.cos(a0) * 260} ${cy0 + Math.sin(a0) * 260}`} fill="none" stroke={accent} strokeWidth={16} strokeLinecap="round" style={{ filter: `drop-shadow(0 0 14px ${accent})` }} />
                      {Array.from({ length: 5 }).map((_, i) => {
                        const a = a0 - 0.5 + (i / 4) * 0.5;
                        return <circle key={i} cx={cx0 + Math.cos(a) * 260} cy={cy0 + Math.sin(a) * 260} r={8} fill="#fff3c4" opacity={sw} />;
                      })}
                    </g>
                  );
                })()}
              </svg>
            )}

            {/* ANA KARAKTER (tab modunda yok) — charGif set ise gif sheet ile değiştir */}
            {mode !== "tab" && (p.charGif ? (() => {
              const g = p.charGif;
              const gfW = g.frameW ?? 384, gSc = g.scale ?? 1.05, gW = gfW * gSc;
              const gStart = g.startAt ?? actAt;
              const gFrame = g.oneShot ? frame - gStart * fps : frame;   // oneShot: startAt öncesi kare0, sonrası son kare
              return (
                <SpriteAnim sheet={g.sheet} frames={g.frames} frameW={gfW}
                  frame={gFrame} fps={fps} animFps={g.animFps ?? 10} loop={!g.oneShot}
                  x={CX - gW / 2} y={charY + (CH - gW) / 2} scale={gSc} zIndex={5}
                  filter={swinging ? `drop-shadow(0 0 14px ${accent}) brightness(1.08)` : undefined} />
              );
            })() : (
              <SpriteAnim sheet={charSheet.s} frames={charSheet.f} frameW={96}
                frame={frame} fps={fps} animFps={charFps}
                x={charX} y={charY} scale={CHAR_SC} zIndex={5}
                filter={casting ? `drop-shadow(0 0 16px ${accent}) brightness(1.15)` : (swinging ? `drop-shadow(0 0 14px ${accent}) brightness(1.1)` : undefined)} />
            ))}

            {/* büyük darbe patlama halkası (yalnız sword-atk; magic'te gif kendi patlaması) */}
            {enemyHit && knockAmt > 0 && mode !== "magic-staff" && (() => {
              const blast = clamp01((t - enemyHitAt) / 0.5);
              return (
                <>
                  <div style={{ position: "absolute", left: enemyC.x - 40, top: enemyC.y - 40, width: 80, height: 80, borderRadius: "50%", border: `${9 + (1 - blast) * 8}px solid ${accent}`, transform: `scale(${1 + blast * 5})`, transformOrigin: "50% 50%", opacity: (1 - blast) * 0.9, zIndex: 6, filter: `drop-shadow(0 0 26px ${accent})` }} />
                  <div style={{ position: "absolute", left: enemyC.x - 110, top: enemyC.y - 110, width: 220, height: 220, borderRadius: "50%", background: `radial-gradient(circle, ${accent}, transparent 65%)`, opacity: (1 - blast) * 0.7, zIndex: 5 }} />
                </>
              );
            })()}
          </div>

          {/* SABİT STAT ŞERİDİ + MANA (çerçeve içi, kamera dışı = sabit HUD) — tab'da ve hud kapalıysa yok */}
          {mode !== "tab" && (p.hud?.stats ?? true) && <StatStrip at={0.3} />}
          {mode === "magic-staff" && (p.hud?.mana ?? true) && <ManaGauge p={manaP} />}

          {/* tab modu: silah ikonları ÇERÇEVE İÇİNDE ortalanmış */}
          {mode === "tab" && <WeaponShowcase at={0.4} />}
        </div>

        {/* ---- ORTA UI: silah slot sekmesi (tab'da çerçeve içi showcase kullanılır) ---- */}
        {mode !== "tab" && <WeaponSlots active={active} />}
      </ContentGate>

      <BottomBar at={p.bar?.at ?? 0.5} top={1010} width={980} />
      <BottomSprite src={p.guven?.src ?? "guven_neutral.png"} at={p.guven?.at ?? 0.4} w={p.guven?.w ?? 440} />
    </AbsoluteFill>
  );
};

// ============================================================================
// Layout: weapon-final — iki silah karşılaştırma. 2 panel sırayla parlar, her
// panelde silahın yetenek çıktısı; ortada SABİT stat şeridi (değişmez);
// altta boş slotlar (genişleyebilir) + karakter savaş pozu.
// ============================================================================
export const WeaponFinal: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  const PW = 940, PH = 300, PL = 70, PT = 40, GAP = 26;

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c" }}>
      <Background />
      <ContentGate>
        <AbsoluteFill style={{ background: "rgba(8,6,16,0.5)" }} />
        {ORDER.map((kind, i) => {
          const top = PT + i * (PH + GAP);
          const at = 0.4 + i * 0.9;
          const ap = bouncy(frame, fps, at);
          const glow = interpolate(t, [at + 0.3, at + 0.7, at + 1.8, at + 2.4], [0, 1, 1, 0.35], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const c = WEAPON[kind].color;
          const lt = Math.max(0, (t - at - 0.4) % 2.2);
          const dk = smooth(Math.min(1, lt / 0.8));
          return (
            <div key={kind} style={{ position: "absolute", left: PL, top, width: PW, height: PH, transform: `scale(${ap})`, transformOrigin: "50% 50%" }}>
              <div style={{ width: "100%", height: "100%", borderRadius: 28, border: `6px solid ${c}`, background: "rgba(14,12,28,0.9)", boxShadow: `0 0 ${18 + glow * 34}px ${c}${glow > 0.5 ? "" : "55"}`, display: "flex", alignItems: "center", overflow: "hidden" }}>
                <div style={{ width: PH * 0.62, height: PH * 0.62, margin: "0 28px", flexShrink: 0, filter: `brightness(${0.7 + glow * 0.6})` }}>
                  <WeaponGlyph kind={kind} color={c} />
                </div>
                <svg width={PW - PH * 0.62 - 84} height={PH} style={{ overflow: "visible" }}>
                  {kind === "magic-staff" && (() => {
                    // büyü fırlatma + mana azalış demosu
                    const fx = 40 + dk * 400;
                    const mana = 1 - Math.min(1, lt / 1.6) * 0.6;
                    return (<g>
                      <circle cx={fx} cy={PH / 2 - 20} r={22} fill={c} style={{ filter: `drop-shadow(0 0 14px ${c})` }} />
                      {dk > 0.85 && <circle cx={440} cy={PH / 2 - 20} r={20 + (dk - 0.85) / 0.15 * 60} fill="none" stroke={c} strokeWidth={7} opacity={1 - (dk - 0.85) / 0.15} />}
                      {/* mana barı */}
                      <rect x={20} y={PH - 46} width={220} height={20} rx={10} fill="none" stroke="#6aa0ff" strokeWidth={3} />
                      <rect x={24} y={PH - 42} width={212 * mana} height={12} rx={6} fill="#6aa0ff" />
                    </g>);
                  })()}
                  {kind === "sword-shield" && (() => {
                    // kalkan + kılıç yayı demosu
                    const phase = (t - at - 0.4) % 2.2;
                    const shield = phase < 1.1;
                    const swing = phase >= 1.1 ? Math.min(1, (phase - 1.1) / 0.6) : 0;
                    return (<g>
                      <circle cx={150} cy={PH / 2} r={22} fill={c} style={{ filter: `drop-shadow(0 0 12px ${c})` }} />
                      <path d={`M200 ${PH / 2 - 66} A76 76 0 0 1 200 ${PH / 2 + 66}`} fill="none" stroke={SHIELD_C} strokeWidth={10} opacity={shield ? 0.4 + dk * 0.5 : 0.2} style={{ filter: `drop-shadow(0 0 10px ${SHIELD_C})` }} />
                      {swing > 0 && <path d={`M${260} ${PH / 2 - 90} A120 120 0 0 1 ${380} ${PH / 2 + 40}`} fill="none" stroke={c} strokeWidth={12} strokeLinecap="round" opacity={1 - swing * 0.4} style={{ filter: `drop-shadow(0 0 12px ${c})` }} />}
                      <circle cx={430} cy={PH / 2} r={14} fill="#ff7a3a" opacity={0.85} style={{ filter: "drop-shadow(0 0 8px #ff7a3a)" }} />
                    </g>);
                  })()}
                </svg>
              </div>
            </div>
          );
        })}

        {/* ortada sabit stat şeridi (iki tarafta da aynı — değişmez) */}
        <div style={{ position: "absolute", left: 0, top: 700, width: 1080, display: "flex", justifyContent: "center", gap: 20, zIndex: 4 }}>
          {STAT_ICONS.map((s) => (
            <div key={s.icon} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5, width: 84 }}>
              <Img src={staticFile(s.icon)} style={{ width: 56, height: 56, imageRendering: "pixelated" }} />
              <div style={{ width: 72, height: 10, borderRadius: 5, background: "rgba(255,255,255,0.14)" }}>
                <div style={{ width: `${s.fill * 100}%`, height: "100%", borderRadius: 5, background: s.c, boxShadow: `0 0 6px ${s.c}` }} />
              </div>
            </div>
          ))}
        </div>

        {/* alt: boş slotlar (genişleyebilir) + karakter savaş pozu + halka */}
        {(() => {
          const y = 1010;
          const SC = 4.4, w = 96 * SC;
          const pose = bouncy(frame, fps, 2.8);
          const ringFlash = interpolate(t, [3.2, 3.6, 4.4], [0, 1, 0.5], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
          const slotAt = 2.4, size = 96, gap = 26, n = 4;
          const total = size * n + gap * (n - 1), left0 = (1080 - total) / 2;
          return (
            <>
              {/* boş genişleme slotları */}
              <div style={{ position: "absolute", left: 0, top: y - 130, width: 1080, zIndex: 4 }}>
                {Array.from({ length: n }).map((_, i) => {
                  const ap = bouncy(frame, fps, slotAt + i * 0.1);
                  const kind = ORDER[i];
                  const c = kind ? WEAPON[kind].color : "#8a84a0";
                  return (
                    <div key={i} style={{ position: "absolute", left: left0 + i * (size + gap), top: 0, width: size, height: size, transform: `scale(${ap})`, transformOrigin: "50% 50%" }}>
                      <div style={{ width: "100%", height: "100%", borderRadius: 18, border: kind ? `5px solid ${c}` : "5px dashed rgba(180,170,210,0.55)", background: "rgba(14,12,28,0.8)", padding: 16, display: "flex", alignItems: "center", justifyContent: "center", boxShadow: kind ? `0 0 16px ${c}66` : undefined }}>
                        {kind ? <WeaponGlyph kind={kind} color={c} /> : <div style={{ fontSize: 44, color: "rgba(200,190,225,0.5)", fontWeight: 300, lineHeight: 1 }}>+</div>}
                      </div>
                    </div>
                  );
                })}
              </div>
              <SelectionRing frame={frame} fps={fps} cx={540} cy={y + 96 * SC * 0.9} rx={w * 0.34} color="#ffd66b" appear={snap(frame, fps, 2.6, 18)} active flashT={ringFlash} />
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
