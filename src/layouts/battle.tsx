import { AbsoluteFill, Img, staticFile, useCurrentFrame, useVideoConfig, interpolate } from "remotion";
import { Background } from "../blocks";
import { snap, bouncy, BottomBar, BottomSprite } from "./core";
import { SpriteAnim, SelectionRing, Cursor, ProjectileField, TimeBar, SheetSpec } from "./sprites";

// ============================================================================
// battle.tsx — Layout: battle-stage. Senaryo 2'nin savaş sahnelerinin tamamı
// (reveal / kaos / seçim / formasyon / hızlanma / slowmo / combo / final poz)
// bu TEK layout'un layoutParams kombinasyonlarıyla kurulur.
// ============================================================================

export type ActorSpec = SheetSpec & {
  id: string;
  x: number; y: number; scale?: number; flip?: boolean; animFps?: number;
  enterAt?: number;                      // saniye — sahne içi giriş
  enterFx?: "left" | "right" | "light" | "none";
  moveTo?: { x: number; y: number; at: number; dur: number };
  ring?: { color?: string; at?: number; rx?: number; activeFrom?: number; activeTo?: number; flashAt?: number };
  switchTo?: SheetSpec & { at: number }; // sahne ortasında stance değişimi
};

export type BattleParams = {
  actors?: ActorSpec[];
  projectiles?: SheetSpec & { count: number; speed?: number; scale?: number; startAt?: number; yMin?: number; yMax?: number };
  shake?: { amp: number; from?: number; until?: number };
  zoomTo?: number;                       // sahne boyunca 1 → zoomTo
  freezeAt?: number;                     // saniye — zaman durur + glitch
  slowmo?: { at: number; timeScale?: number; duration?: number; until?: number; bar?: boolean };
  cursor?: { x: number; y: number; at: number }[];
  targetLines?: { x1: number; y1: number; x2: number; y2: number; at: number }[];
  burst?: SheetSpec & { x: number; y: number; at: number; scale?: number };
  flashAt?: number;                      // beyaz vuruş flaşı
  huds?: { x: number; y: number; colors: string[]; icon: string }[];
  darken?: number;                       // 0..1 arkaplan karartma (default 0.35)
  hideGround?: boolean;                  // alt zemin çizgisi bandını gizle (default false — scene1 bg ile eşleşme için)
  clash?: ClashSpec;                     // İMZA mekanik: iki mermi kafa-kafaya, güçlü zayıfı deler (The Clash)
  guven?: { src?: string; at?: number; align?: "center" | "left"; w?: number };  // alta yapışık güven büstü
  bar?: { at?: number; top?: number };   // konuşma barı (boş çerçeve — metin insan ekler)
};

// The Clash — mermilerin gizli ağırlığı var; ekranda SAYI yok, aura nabzıyla ima
// edilir. Eşit güç ikisini de patlatır, güçlü olan içinden geçer. (reference: imza mekanik)
export type ClashSpec = {
  at: number;                            // saniye — çarpışma sekansı başlangıcı
  x?: number; y?: number;                // buluşma noktası (default 540 / 1080)
  meet?: number;                         // yaklaşma süresi sn (default 0.4)
  left?: SheetSpec & { scale?: number; color?: string; rot?: number };
  right?: SheetSpec & { scale?: number; color?: string; rot?: number };
  winner?: "left" | "right" | "none";    // güçlü olan (içinden geçer). default "right"; "none"=eşit, ikisi de yok olur
};

const CLASH_DEFAULT_LEFT = { sheet: "iceshot_5.png", frames: 5, frameW: 64, frameH: 64, scale: 4, color: "#5ad0ff" };
const CLASH_DEFAULT_RIGHT = { sheet: "fireball_4.png", frames: 4, frameW: 32, frameH: 48, scale: 4, color: "#ff7a3a" };

const ClashEffect: React.FC<{ c: ClashSpec; frame: number; fps: number }> = ({ c, frame, fps }) => {
  const t = frame / fps - c.at;
  if (t < 0) return null;
  const cx = c.x ?? 540, cy = c.y ?? 1080;
  const meet = c.meet ?? 0.4;
  const L = { ...CLASH_DEFAULT_LEFT, ...(c.left ?? {}) };
  const R = { ...CLASH_DEFAULT_RIGHT, ...(c.right ?? {}) };
  const winner = c.winner ?? "right";
  const lf = Math.round(t * fps);
  const e = smooth(Math.min(1, t / meet));
  const iceX = cx - 40 + (-140 - (cx - 40)) * (1 - e);   // soldan giriş → cx-40
  const fireX = cx + 40 + (1160 - (cx + 40)) * (1 - e);  // sağdan giriş → cx+40
  const clashing = t >= meet;
  const burst = Math.min(1, Math.max(0, (t - meet) / 0.34));
  const pulse = 1 + 0.15 * Math.sin(frame * 0.9);
  const win = winner === "left" ? L : R;
  const winFrom = winner === "left" ? cx - 40 : cx + 40;
  const winDir = winner === "left" ? -1 : 1;   // deldikten sonra devam yönü
  return (
    <>
      {!clashing && (
        <>
          <div style={{ position: "absolute", left: iceX - 90, top: cy - 90, width: 180, height: 180, borderRadius: "50%", background: `radial-gradient(circle, ${L.color}55, transparent 65%)`, transform: `scale(${pulse})`, zIndex: 3 }} />
          <div style={{ position: "absolute", left: fireX - 100, top: cy - 100, width: 200, height: 200, borderRadius: "50%", background: `radial-gradient(circle, ${R.color}66, transparent 65%)`, transform: `scale(${pulse * 1.1})`, zIndex: 3 }} />
          <SpriteAnim sheet={L.sheet} frames={L.frames} frameW={L.frameW} frameH={L.frameH} frame={lf} fps={fps} animFps={16} x={iceX - (L.frameW * L.scale) / 2} y={cy - (L.frameH * L.scale) / 2} scale={L.scale} rotate={L.rot} zIndex={4} filter={`brightness(1.15) drop-shadow(0 0 18px ${L.color})`} />
          <SpriteAnim sheet={R.sheet} frames={R.frames} frameW={R.frameW} frameH={R.frameH} frame={lf} fps={fps} animFps={16} x={fireX - (R.frameW * R.scale) / 2} y={cy - (R.frameH * R.scale) / 2} scale={R.scale} rotate={R.rot} flip={R.rot == null} zIndex={4} filter={`brightness(1.25) drop-shadow(0 0 18px ${R.color})`} />
        </>
      )}
      {clashing && (
        <>
          <SpriteAnim sheet="fireball_expl_6.png" frames={6} frameW={96} frame={lf - Math.round(meet * fps)} fps={fps} animFps={16} loop={false} x={cx - 96 * 3 / 2} y={cy - 96 * 3 / 2} scale={3} zIndex={6} filter="brightness(1.2) drop-shadow(0 0 34px #ff9a3c)" />
          {burst < 1 && (
            <div style={{ position: "absolute", left: cx - 60, top: cy - 60, width: 120, height: 120, borderRadius: "50%", border: `${14 + (1 - burst) * 12}px solid #ffd0a0`, transform: `scale(${0.4 + burst * 6})`, transformOrigin: "50% 50%", opacity: (1 - burst) * 0.95, zIndex: 5, filter: "drop-shadow(0 0 30px #ff9a3c)" }} />
          )}
          {winner !== "none" && burst > 0.35 && (
            <SpriteAnim sheet={win.sheet} frames={win.frames} frameW={win.frameW} frameH={win.frameH} frame={lf} fps={fps} animFps={16} x={winFrom + winDir * (burst - 0.35) * 620 - (win.frameW * win.scale) / 2} y={cy - (win.frameH * win.scale) / 2} scale={win.scale} flip={winDir === 1} zIndex={5} opacity={1 - burst * 0.5} filter={`brightness(1.3) drop-shadow(0 0 16px ${win.color})`} />
          )}
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 5 }}>
            {Array.from({ length: 10 }).map((_, i) => {
              const a = (i / 10) * Math.PI * 2;
              const r = burst * 260;
              return <rect key={i} x={cx + Math.cos(a) * r - 6} y={cy + Math.sin(a) * r - 6} width={12} height={12} rx={3} fill={i % 2 ? R.color : L.color} opacity={(1 - burst) * 0.9} />;
            })}
          </svg>
        </>
      )}
      {t >= meet && t < meet + 0.12 && <AbsoluteFill style={{ background: "#fff", opacity: (1 - (t - meet) / 0.12) * 0.8, zIndex: 20 }} />}
    </>
  );
};

const smooth = (k: number) => k * k * (3 - 2 * k);

export const BattleStage: React.FC<BattleParams> = (p) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;

  // Efektif zaman: slowmo sonrası yavaş akar, freeze'de durur. Süreklilik korunur.
  let eff = frame;
  if (p.slowmo && t > p.slowmo.at) {
    const ts = p.slowmo.timeScale ?? 0.25;
    const atF = p.slowmo.at * fps;
    const untilF = p.slowmo.until != null ? p.slowmo.until * fps : Infinity;
    // at→until arası yavaş, until sonrası normal hıza döner (combo patlaması)
    eff = frame <= untilF ? atF + (frame - atF) * ts : atF + (untilF - atF) * ts + (frame - untilF);
  }
  if (p.freezeAt != null) eff = Math.min(eff, p.freezeAt * fps);
  const frozen = p.freezeAt != null && frame >= p.freezeAt * fps;
  const slowActive = !!p.slowmo && t > p.slowmo.at && (p.slowmo.until == null || t <= p.slowmo.until);

  // Kamera
  const zoom = p.zoomTo ? interpolate(snap(frame, fps, 0.2, 40), [0, 1], [1, p.zoomTo]) : 1;
  let sx = 0, sy = 0;
  if (p.shake && !frozen) {
    const from = p.shake.from ?? 0, until = p.shake.until ?? 9999;
    if (t >= from && t <= until) {
      sx = Math.sin(frame * 1.7) * p.shake.amp;
      sy = Math.cos(frame * 2.3) * p.shake.amp * 0.7;
    }
  }
  if (frozen) { sx = ((frame % 3) - 1) * 4; sy = 0; } // freeze glitch titremesi

  const flashT = p.flashAt != null && t >= p.flashAt ? Math.max(0, 1 - (t - p.flashAt) / 0.4) : 0;

  return (
    <AbsoluteFill style={{ backgroundColor: "#12101c", overflow: "hidden" }}>
      <div style={{ position: "absolute", inset: 0, transform: `scale(${zoom}) translate(${sx}px, ${sy}px)`, transformOrigin: "50% 55%" }}>
        <Background />
        <AbsoluteFill style={{ background: `rgba(8,6,16,${p.darken ?? 0.35})` }} />
        {/* zemin çizgisi — karakterler bu bantta durur */}
        {!p.hideGround && <div style={{ position: "absolute", left: 0, top: 1560, width: 1080, height: 360, background: "linear-gradient(180deg, rgba(30,24,52,0.9), rgba(12,10,22,0.95))", borderTop: "6px solid rgba(140,120,200,0.35)" }} />}

        {p.projectiles && (
          <ProjectileField {...p.projectiles} frame={eff} fps={fps}
            timeScale={1} startAt={p.projectiles.startAt ?? 0} />
        )}

        {p.actors?.map((a) => {
          const enterAt = a.enterAt ?? 0;
          const ap = snap(frame, fps, enterAt, 20);
          if (frame < enterAt * fps - 2) return null;
          const scale = a.scale ?? 5;
          const w = (a.frameW ?? 96) * scale, h = (a.frameH ?? a.frameW ?? 96) * scale;
          // pozisyon
          let x = a.x, y = a.y;
          if (a.enterFx === "left") x = a.x - (1 - ap) * 900;
          if (a.enterFx === "right") x = a.x + (1 - ap) * 900;
          if (a.moveTo && t > a.moveTo.at) {
            const k = smooth(Math.min(1, (t - a.moveTo.at) / a.moveTo.dur));
            x = x + (a.moveTo.x - a.x) * k;
            y = y + (a.moveTo.y - a.y) * k;
          }
          const lightIn = a.enterFx === "light" ? ap : 1;
          const useSwitch = a.switchTo && t >= a.switchTo.at;
          const sheet = useSwitch ? a.switchTo! : a;
          const ring = a.ring;
          const ringAppear = ring ? snap(frame, fps, ring.at ?? enterAt, 18) : 0;
          const ringActive = ring?.activeFrom != null && t >= ring.activeFrom && t <= (ring.activeTo ?? 9999);
          const ringFlash = ring?.flashAt != null && t >= ring.flashAt ? Math.max(0, 1 - (t - ring.flashAt) / 0.6) : 0;
          return (
            <div key={a.id}>
              {ring && (
                <SelectionRing frame={frame} fps={fps} cx={x + w / 2} cy={y + h * 0.92}
                  rx={ring.rx ?? w * 0.32} color={ring.color} appear={ringAppear}
                  active={!!ringActive} flashT={ringFlash} />
              )}
              {a.enterFx === "light" && ap < 0.98 && (
                <div style={{ position: "absolute", left: x + w / 2 - 130, top: y + h / 2 - 130, width: 260, height: 260, borderRadius: "50%", background: "radial-gradient(circle, rgba(255,244,200,0.95), rgba(255,214,107,0.0) 70%)", opacity: 1 - ap, transform: `scale(${1 + ap * 1.6})`, zIndex: 4 }} />
              )}
              <SpriteAnim sheet={sheet.sheet} frames={sheet.frames} frameW={sheet.frameW ?? a.frameW ?? 96} frameH={sheet.frameH ?? a.frameH}
                frame={useSwitch ? eff - a.switchTo!.at * fps : eff} fps={fps} animFps={a.animFps ?? 10}
                x={x} y={y} scale={scale} flip={a.flip}
                opacity={lightIn}
                filter={a.enterFx === "light" && ap < 0.9 ? `brightness(${1 + (1 - ap) * 3})` : undefined} />
            </div>
          );
        })}

        {p.burst && t >= p.burst.at && (
          <SpriteAnim sheet={p.burst.sheet} frames={p.burst.frames} frameW={p.burst.frameW ?? 96} frameH={p.burst.frameH}
            frame={frame - p.burst.at * fps} fps={fps} animFps={14} loop={false}
            x={p.burst.x} y={p.burst.y} scale={p.burst.scale ?? 6} zIndex={5}
            filter="drop-shadow(0 0 24px rgba(255,170,60,0.8))" />
        )}

        {p.targetLines && (
          <svg width={1080} height={1920} style={{ position: "absolute", inset: 0, zIndex: 6 }}>
            {p.targetLines.map((l, i) => {
              const g = snap(frame, fps, l.at, 24);
              if (g <= 0.01) return null;
              return (
                <line key={i} x1={l.x1} y1={l.y1} x2={l.x1 + (l.x2 - l.x1) * g} y2={l.y1 + (l.y2 - l.y1) * g}
                  stroke="#9fd4ff" strokeWidth={8} strokeDasharray="26 18" strokeLinecap="round"
                  style={{ filter: "drop-shadow(0 0 8px #4aa3ff)", opacity: 0.9 }} />
              );
            })}
          </svg>
        )}

        {p.clash && <ClashEffect c={p.clash} frame={eff} fps={fps} />}
      </div>

      {/* HUD panelleri (kamera dışı — sabit) */}
      {p.huds?.map((hd, i) => {
        const ap = bouncy(frame, fps, 0.8 + i * 0.3);
        return (
          <div key={i} style={{ position: "absolute", left: hd.x, top: hd.y, width: 330, transform: `scale(${ap})`, transformOrigin: "50% 100%", zIndex: 7 }}>
            <div style={{ background: "rgba(14,12,28,0.85)", border: "5px solid #f2ede4", borderRadius: 20, padding: "16px 18px", display: "flex", gap: 14, alignItems: "center" }}>
              <Img src={staticFile(hd.icon)} style={{ width: 74, height: 74, imageRendering: "pixelated" }} />
              <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 10 }}>
                {hd.colors.map((c, j) => (
                  <div key={j} style={{ height: 22, borderRadius: 11, background: "rgba(255,255,255,0.12)" }}>
                    <div style={{ height: "100%", width: `${72 - j * 22}%`, borderRadius: 11, background: c, boxShadow: `0 0 10px ${c}` }} />
                  </div>
                ))}
              </div>
            </div>
          </div>
        );
      })}

      {p.cursor && <Cursor frame={frame} fps={fps} points={p.cursor} />}

      {p.guven && <BottomSprite src={p.guven.src ?? "guven_neutral.png"} at={p.guven.at ?? 0.5} align={p.guven.align ?? "left"} w={p.guven.w ?? 560} />}
      {p.bar && <BottomBar at={p.bar.at ?? 0.4} top={p.bar.top ?? 180} />}

      {/* Slow-motion katmanı: soğuk filtre + zaman barı */}
      {slowActive && (
        <>
          <AbsoluteFill style={{ background: "rgba(70,110,200,0.16)", mixBlendMode: "screen", zIndex: 6 }} />
          <AbsoluteFill style={{ backdropFilter: "saturate(0.75)", zIndex: 6 }} />
          {p.slowmo!.bar !== false && <TimeBar frame={frame} fps={fps} startAt={p.slowmo!.at} duration={p.slowmo!.duration ?? 5} />}
        </>
      )}

      {/* Freeze glitch bantları */}
      {frozen && (
        <>
          <div style={{ position: "absolute", left: -20, top: 620, width: 1120, height: 26, background: "rgba(90,200,255,0.35)", transform: `translateX(${(frame % 4) * 6 - 9}px)`, zIndex: 8 }} />
          <div style={{ position: "absolute", left: -20, top: 1140, width: 1120, height: 18, background: "rgba(255,90,140,0.3)", transform: `translateX(${(frame % 3) * -8 + 8}px)`, zIndex: 8 }} />
        </>
      )}

      {flashT > 0 && <AbsoluteFill style={{ background: "#fff", opacity: flashT * 0.85, zIndex: 9 }} />}
    </AbsoluteFill>
  );
};
