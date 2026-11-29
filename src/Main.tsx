import { AbsoluteFill, Series } from "remotion";
import scenes from "./scenes.json";
import { layoutRegistry } from "./layoutRegistry";
import { LayerProvider, Layer } from "./LayerContext";

// Main, yalnız isteğe bağlı veri-güdümlü başlangıç kompozisyonudur.
// Benzersiz hedeflerde scenes.json yerine hedefe özel TSX kompozisyonu kurulabilir.
type Scene = { id: number; layout: string; duration_s: number; layoutParams?: Record<string, unknown> };

export const Main: React.FC<{ layer?: Layer }> = ({ layer = "all" }) => {
  return (
    <LayerProvider value={layer}>
      <Series>
        {(scenes.scenes as Scene[]).map((scene) => {
          const Layout = layoutRegistry[scene.layout];
          return (
            <Series.Sequence key={scene.id} durationInFrames={Math.round(scene.duration_s * scenes.meta.fps)}>
              {Layout ? <Layout {...(scene.layoutParams ?? {})} /> : <AbsoluteFill style={{ backgroundColor: "#111" }} />}
            </Series.Sequence>
          );
        })}
      </Series>
    </LayerProvider>
  );
};
