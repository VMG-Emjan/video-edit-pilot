import { Composition } from "remotion";
import { Main } from "./Main";
import scenes from "./scenes.json";

const totalFrames = scenes.scenes.reduce(
  (sum, s) => sum + Math.round(s.duration_s * scenes.meta.fps),
  0
);

export const Root: React.FC = () => {
  return (
    <Composition
      id="Main"
      component={Main}
      durationInFrames={totalFrames}
      fps={scenes.meta.fps}
      width={scenes.meta.width}
      height={scenes.meta.height}
    />
  );
};
