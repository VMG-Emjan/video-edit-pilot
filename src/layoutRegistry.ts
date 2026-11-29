import { BlankFrame, LogoOutro, VideoClip } from "./layouts/core";
import { StatBuildScreen, StatRamp, StatShowcase, StatFinal, StrengthCurve } from "./layouts/stats";
import { DashScene, DashFinal } from "./layouts/dash";
import { StanceScene, StanceFinal } from "./layouts/stance";

// Bu registry yalnız isteğe bağlı başlangıç kompozisyonu için nötr bloklar taşır.
// Hedefe özel kurgu gerektiğinde yeni bir TSX kompozisyonu oluştur; eski videolara
// özgü layout'ları genel şablon gibi kaydetme.
export const layoutRegistry: Record<string, React.FC<any>> = {
  "blank-frame": BlankFrame,
  "video-clip": VideoClip,
  "logo-outro": LogoOutro,
  // senaryo 3 (stat sistemi) blokları — 3-stat-sistemi revizyonu için geri kaydedildi
  "stat-build-screen": StatBuildScreen,
  "stat-ramp": StatRamp,
  "stat-showcase": StatShowcase,
  "stat-final": StatFinal,
  "strength-curve": StrengthCurve,
  // senaryo 4 (dash sistemi) blokları — 4-dash-sistemi revizyonu için geri kaydedildi
  "dash-scene": DashScene,
  "dash-final": DashFinal,
  // senaryo 5 (stance sistemi) blokları — 5-stance-sistemi revizyonu için geri kaydedildi
  "stance-scene": StanceScene,
  "stance-final": StanceFinal,
};
