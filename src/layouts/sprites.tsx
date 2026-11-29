import { Img, staticFile } from "remotion";

// ============================================================================
// sprites.tsx — spritesheet animasyon primitifleri (Senaryo 2 ile kuruldu).
// Tüm bileşenler frame'i PROP olarak alır: freeze/slow-motion için sahne
// bileşeni efektif frame'i hesaplayıp aşağı geçirir.
// Sheet formatı: yatay şerit, kare boyu frameH x frameH varsayılan 96px
// (dummy/iceshot 64, fireball 32x48 → frameW/frameH param).
// ============================================================================

export type SheetSpec = {
  sheet: string;      // public/ dosya adı
  frames: number;     // şeritteki kare sayısı
  frameW?: number;    // kare genişliği px (default 96)
  frameH?: number;    // kare yüksekliği px (default frameW)
};

// Tek spritesheet animasyonu. x,y = SOL-ÜST köşe; scale piksel büyütme.
export const SpriteAnim: React.FC<SheetSpec & {
  frame: number; fps: number;
  x: number; y: number; scale?: number;
  flip?: boolean; animFps?: number; loop?: boolean; rotate?: number;
  opacity?: number; filter?: string; zIndex?: number;
}> = ({ sheet, frames, frameW = 96, frameH, frame, fps, x, y, scale = 5, flip, animFps = 10, loop = true, opacity = 1, filter, zIndex = 2, rotate }) => {
  const fh = frameH ?? frameW;
  const raw = Math.floor((frame / fps) * animFps);
  const idx = loop ? ((raw % frames) + frames) % frames : Math.min(frames - 1, Math.max(0, raw));
  const w = frameW * scale, h = fh * scale;
  const tf = [flip ? "scaleX(-1)" : "", rotate ? `rotate(${rotate}deg)` : ""].filter(Boolean).join(" ") || undefined;
  return (
    <div style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", opacity, zIndex, transform: tf, filter }}>
      <Img
        src={staticFile(sheet)}
        style={{ position: "absolute", left: -idx * w, top: 0, width: frames * w, height: h, imageRendering: "pixelated" }}
      />
    </div>
  );
};

// Karakter altı seçim halkası (elips). active → nabız; flashT 0..1 → parlama.
export const SelectionRing: React.FC<{
  frame: number; fps: number;
  cx: number; cy: number; rx?: number; color?: string;
  appear: number;           // 0..1 giriş progress'i (dışarıda spring ile hesaplanır)
  active?: boolean; flashT?: number;
}> = ({ frame, fps, cx, cy, rx = 150, color = "#4aa3ff", appear, active, flashT = 0 }) => {
  const pulse = active ? 1 + 0.09 * Math.sin((frame / fps) * Math.PI * 4) : 1;
  const glow = 8 + flashT * 26;
  const op = appear * (0.75 + 0.25 * flashT);
  if (appear <= 0.01) return null;
  return (
    <svg width={rx * 2 + 80} height={rx + 60} style={{ position: "absolute", left: cx - rx - 40, top: cy - rx / 2 - 30, zIndex: 1, overflow: "visible" }}>
      <ellipse
        cx={rx + 40} cy={rx / 2 + 30} rx={rx * pulse * appear} ry={(rx / 2.6) * pulse * appear}
        fill="none" stroke={color} strokeWidth={10 + flashT * 8}
        style={{ filter: `drop-shadow(0 0 ${glow}px ${color})`, opacity: op }}
      />
    </svg>
  );
};

// Basit imleç (SVG ok) — noktalar arasında yumuşak hareket + varışta tık halkası.
export const Cursor: React.FC<{
  frame: number; fps: number;
  points: { x: number; y: number; at: number }[]; // at saniye — o anda o noktaya varmış olur
}> = ({ frame, fps, points }) => {
  const t = frame / fps;
  if (!points.length || t < points[0].at - 0.6) return null;
  let x = points[0].x, y = points[0].y, clickT = 0;
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    if (t >= p.at) { x = p.x; y = p.y; clickT = Math.max(clickT, 1 - Math.min(1, (t - p.at) / 0.5)); }
    else { const k = Math.min(1, Math.max(0, (t - prev.at) / Math.max(0.001, p.at - prev.at)));
      const e = k * k * (3 - 2 * k); x = prev.x + (p.x - prev.x) * e; y = prev.y + (p.y - prev.y) * e; break; }
  }
  return (
    <div style={{ position: "absolute", left: x, top: y, zIndex: 8 }}>
      {clickT > 0 && (
        <div style={{ position: "absolute", left: -30 + 15 * (1 - clickT), top: -30 + 15 * (1 - clickT), width: 60 * (2 - clickT) * 0.7, height: 60 * (2 - clickT) * 0.7, borderRadius: "50%", border: "5px solid #ffd66b", opacity: clickT }} />
      )}
      <svg width={54} height={70} style={{ filter: "drop-shadow(0 3px 6px rgba(0,0,0,0.6))" }}>
        <path d="M4 2 L4 52 L18 40 L28 62 L38 57 L28 36 L46 34 Z" fill="#f2ede4" stroke="#17102b" strokeWidth={4} />
      </svg>
    </div>
  );
};

// Projectile alanı — deterministik pseudo-random N mermi ekranı kat eder.
// intensity: 0..1 görünür oranı zamanla artırmak için; timeScale slowmo.
export const ProjectileField: React.FC<SheetSpec & {
  frame: number; fps: number;
  count: number; speed?: number; scale?: number;
  yMin?: number; yMax?: number; startAt?: number; timeScale?: number;
  animFps?: number;
}> = ({ sheet, frames, frameW = 32, frameH, frame, fps, count, speed = 900, scale = 4, yMin = 250, yMax = 1500, startAt = 0, timeScale = 1, animFps = 12 }) => {
  const fh = frameH ?? 48;
  const t = Math.max(0, frame / fps - startAt) * timeScale;
  const els = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 9973 + 131) % 1000;
    const y = yMin + ((seed * 7) % (yMax - yMin));
    const dir = i % 2 === 0 ? 1 : -1;
    const sp = speed * (0.7 + ((seed % 97) / 97) * 0.7);
    const delay = (seed % 50) / 25;
    const tt = t - delay;
    if (tt <= 0) continue;
    const travel = (tt * sp) % (1080 + 500);
    const x = dir === 1 ? -400 + travel : 1080 + 100 - travel;
    els.push(
      <SpriteAnim key={i} sheet={sheet} frames={frames} frameW={frameW} frameH={fh}
        frame={frame} fps={fps} animFps={animFps * timeScale}
        x={x} y={y} scale={scale} flip={dir === -1} zIndex={3}
        filter="drop-shadow(0 0 10px rgba(255,140,40,0.55))" />
    );
  }
  return <>{els}</>;
};

// Alev topu YAĞMURU — mermiler YUKARIDAN düşer, hedef x etrafına yayılır, dibe
// varınca sprite patlama karelerine geçer (frame index düşüş ilerlemesine bağlı,
// zamana DEĞİL → patlama tam çarpma anında). timeScale<1 = ağır çekim.
// Sheet: uçuş kareleri 0..impactFrame-1, patlama impactFrame..frames-1.
export const FireballRain: React.FC<SheetSpec & {
  frame: number; fps: number;
  count: number; cx: number; impactY: number;
  spreadX?: number; topY?: number; scale?: number;
  timeScale?: number; cycle?: number; startAt?: number; impactFrame?: number; flipY?: boolean;
}> = ({ sheet, frames, frameW = 96, frameH, frame, fps, count, cx, impactY, spreadX = 300, topY = -120, scale = 3, timeScale = 0.4, cycle = 2.2, startAt = 0, impactFrame = 9, flipY = true }) => {
  const fh = frameH ?? frameW;
  const w = frameW * scale, h = fh * scale;
  const t = Math.max(0, frame / fps - startAt) * timeScale;
  const fall = impactY - topY;
  const els = [];
  for (let i = 0; i < count; i++) {
    const seed = (i * 9973 + 131) % 1000;
    const delay = (seed % 100) / 100 * cycle;             // fazlar dağınık
    const tx = cx - w / 2 + (((seed * 13) % 200) / 200 - 0.5) * 2 * spreadX; // hedef x
    const drift = (((seed * 7) % 100) / 100 - 0.5) * 60;  // hafif yatay sürüklenme
    const local = t - delay;
    if (local < 0) continue;
    const p = (local % cycle) / cycle;                    // 0..1 düşüş ilerlemesi
    const y = topY + p * fall;
    const x = tx + drift * (1 - p);
    // frame index: p<0.82 uçuş (0..impactFrame-1 loop), sonra patlama tek seferlik
    let idx: number;
    if (p < 0.82) idx = Math.floor((frame / fps) * 14) % impactFrame;
    else idx = Math.min(frames - 1, impactFrame + Math.floor(((p - 0.82) / 0.18) * (frames - impactFrame)));
    const op = p < 0.03 ? p / 0.03 : 1;
    els.push(
      <div key={i} style={{ position: "absolute", left: x, top: y, width: w, height: h, overflow: "hidden", opacity: op, zIndex: 5, transform: flipY ? "scaleY(-1)" : undefined, filter: "drop-shadow(0 0 14px rgba(255,120,30,0.7))" }}>
        <Img src={staticFile(sheet)} style={{ position: "absolute", left: -idx * w, top: 0, width: frames * w, height: h, imageRendering: "pixelated" }} />
      </div>
    );
  }
  return <>{els}</>;
};

// Alev topları 3 ayrı YÖNDEN karaktere yaklaşır, AĞIR ÇEKİM, ve DEĞMEDEN belli
// bir hizada (holdR) durup asılı kalır (tehdit anı). Patlama YOK (değmiyor →
// yalnız uçuş kareleri loop). Sprite hız yönüne döndürülür (kafa hedefe bakar).
// dirs: karakterden DIŞA bakan birim vektörler (topun geldiği yön).
export const FireballConverge: React.FC<SheetSpec & {
  frame: number; fps: number;
  cx: number; cy: number;
  dirs?: { x: number; y: number }[]; startR?: number; holdR?: number;
  approach?: number; timeScale?: number; startAt?: number;
  scale?: number; flightFrames?: number; animFps?: number;
}> = ({ sheet, frames, frameW = 96, frameH, frame, fps, cx, cy,
  dirs = [{ x: -0.75, y: -0.66 }, { x: 0.08, y: -1 }, { x: 0.75, y: -0.66 }],
  startR = 900, holdR = 230, approach = 1.7, timeScale = 0.5, startAt = 0.2,
  scale = 2.4, flightFrames = 9, animFps = 14 }) => {
  const fh = frameH ?? frameW;
  const w = frameW * scale, h = fh * scale;
  const tt = Math.max(0, frame / fps - startAt) * timeScale;
  const idx = Math.floor((frame / fps) * animFps) % flightFrames;   // yalnız uçuş
  const smoothL = (k: number) => k * k * (3 - 2 * k);
  const els = [];
  for (let i = 0; i < dirs.length; i++) {
    const d = dirs[i];
    const len = Math.hypot(d.x, d.y) || 1;
    const ux = d.x / len, uy = d.y / len;               // dışa birim vektör
    const delay = i * 0.12;                              // hafif kademe
    const p = smoothL(Math.max(0, Math.min(1, (tt - delay) / approach)));
    const arrived = tt - delay >= approach;
    const bob = arrived ? Math.sin((frame / fps) * 2.2 + i) * 6 : 0;  // asılı titreşim
    const r = startR + (holdR + bob - startR) * p;
    const px = cx + ux * r, py = cy + uy * r;
    // sprite kafası (yerelde YUKARI, 0,-1) hedefe (=-u) baksın → θ=atan2(vx,-vy)
    const vx = -ux, vy = -uy;
    const rot = Math.atan2(vx, -vy) * 180 / Math.PI;
    const op = p < 0.04 ? p / 0.04 : 1;
    els.push(
      <div key={i} style={{ position: "absolute", left: px - w / 2, top: py - h / 2, width: w, height: h, overflow: "hidden", opacity: op, zIndex: 5, transform: `rotate(${rot}deg)`, filter: "drop-shadow(0 0 16px rgba(255,120,30,0.75))" }}>
        <Img src={staticFile(sheet)} style={{ position: "absolute", left: -idx * w, top: 0, width: frames * w, height: h, imageRendering: "pixelated" }} />
      </div>
    );
  }
  return <>{els}</>;
};

// Slow-motion zaman barı — üstte, dolu başlar yavaşça azalır (kum saati hissi).
export const TimeBar: React.FC<{
  frame: number; fps: number; startAt: number; duration: number;
}> = ({ frame, fps, startAt, duration }) => {
  const t = frame / fps - startAt;
  if (t < 0) return null;
  const p = Math.max(0, 1 - t / duration);
  const inW = 720;
  return (
    <div style={{ position: "absolute", left: (1080 - 800) / 2, top: 90, width: 800, zIndex: 7 }}>
      <div style={{ width: "100%", height: 54, borderRadius: 27, border: "6px solid #f2ede4", background: "rgba(10,14,30,0.72)", boxShadow: "0 0 22px rgba(90,160,255,0.5)" }}>
        <div style={{ margin: 7, width: inW * p, height: 28, borderRadius: 14, background: "linear-gradient(90deg,#4aa3ff,#9fd4ff)", boxShadow: "0 0 14px #4aa3ff" }} />
      </div>
      <svg width={70} height={70} style={{ position: "absolute", left: -84, top: -8 }}>
        <g transform="translate(35,35)">
          <circle r={30} fill="rgba(10,14,30,0.85)" stroke="#f2ede4" strokeWidth={5} />
          <line x1={0} y1={0} x2={0} y2={-19} stroke="#9fd4ff" strokeWidth={5} strokeLinecap="round"
            transform={`rotate(${(t * 40) % 360})`} />
          <line x1={0} y1={0} x2={13} y2={0} stroke="#9fd4ff" strokeWidth={5} strokeLinecap="round"
            transform={`rotate(${(t * 12) % 360})`} />
        </g>
      </svg>
    </div>
  );
};
