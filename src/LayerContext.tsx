import React, { createContext, useContext } from "react";

// ============================================================================
// LayerContext — After Effects katmanlı export için. Main tek kompozisyon ama
// 4 ayrı katman render'ı yapar (bg / content / bar / guven). Ortak primitifler
// (Background, BottomBar, BottomSprite) hangi katmanda olduklarını buradan okur
// ve kendi katmanı değilse null döner → her katman ProRes 4444 alpha ile ayrı
// render edilir, .jsx script AE'de comp'a dizer.
// "all" = normal tek-katman render (mp4 üretimi) — default, hiçbir şey değişmez.
// ============================================================================

export type Layer = "all" | "bg" | "content" | "bar" | "guven";

const LayerCtx = createContext<Layer>("all");
export const useLayer = () => useContext(LayerCtx);
export const LayerProvider = LayerCtx.Provider;

// primitif bu katmanda görünür mü?
export const showsIn = (layer: Layer, own: Exclude<Layer, "all">) =>
  layer === "all" || layer === own;
