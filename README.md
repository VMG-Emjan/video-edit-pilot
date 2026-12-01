# Remotion Video Pilot

A Remotion (React + TypeScript) pilot that renders vertical short-form videos for a 2D pixel-art action game from a JSON scene list, built for automating repetitive "game mechanic explainer" shorts.

<!-- TODO: add demo GIF here -->

## Overview

Each video is described in `src/scenes.json`: a list of scenes, each naming a **layout** and passing it **parameters**. A single Remotion composition (`Main`) reads that file, looks each layout up in a registry and plays the scenes back to back. Changing a video means editing JSON, not React code.

The layouts are animated game scenes (sprite-sheet characters, projectiles, selection rings, stat bars, SVG icons, a presenter bust at the bottom of the frame). The registered layouts render no on-screen text: captions and voice-over are added in post-production.

## Features

- **JSON-driven timeline** - `fps`, resolution and per-scene durations come from `scenes.json`; total composition length is computed from it.
- **Layout registry** - `src/layoutRegistry.ts` maps 12 layout keys (e.g. `dash-scene`, `stance-scene`, `stat-ramp`, `strength-curve`, `video-clip`, `logo-outro`) to React components. Unknown keys render a neutral placeholder frame instead of crashing.
- **Parameterised scenes** - one layout covers several variants through `layoutParams` (for example `dash-scene` has `setup`, `eyeframe`, `longdash` and `blink` modes, plus options for background, stage position, character scale and showcase sprite sheets).
- **Sprite-sheet animation primitives** - `src/layouts/sprites.tsx` plays horizontal sprite strips frame-accurately (`SpriteAnim`) and provides projectile, fireball, selection-ring, cursor and time-bar components with pixelated scaling.
- **Layered rendering** - `Main` accepts a `layer` prop (`all`, `bg`, `content`, `bar`, plus one for the presenter sprite; see `LayerContext.tsx`). Each shared primitive checks which layer it belongs to, so the same composition can be rendered as separate background / content / presenter passes for compositing in After Effects. `all` (default) renders a normal single video.
- **Spring-based motion helpers** - `snap` (high damping, no overshoot) and `bouncy` springs in `layouts/core.tsx` keep timing consistent across layouts.

## How it works

```
src/scenes.json ──► Root.tsx  (registers composition "Main": fps / size / total frames from meta + scenes)
                      │
                      ▼
                   Main.tsx   (<Series>: one <Series.Sequence> per scene, duration = duration_s × fps)
                      │
                      ▼
              layoutRegistry[scene.layout]  ◄── layoutParams spread as props
                      │
                      ▼
              src/layouts/*.tsx  (scene components) + blocks.tsx / sprites.tsx (shared primitives)
                      │
                      ▼
              public/  (sprite sheets, icons, backgrounds via staticFile)
```

A scene entry looks like this (shortened from the current `scenes.json`):

```json
{
  "meta": { "fps": 60, "width": 1080, "height": 1920 },
  "scenes": [
    {
      "id": 2,
      "layout": "dash-scene",
      "duration_s": 5,
      "layoutParams": {
        "mode": "eyeframe",
        "sceneBg": "sand_bg.png",
        "showcaseGif": { "sheet": "warrior_dash_9.png", "frames": 9, "frameW": 240, "frameH": 192, "animFps": 10 },
        "stage": { "top": 185, "h": 640 }
      }
    },
    { "id": 6, "layout": "logo-outro", "duration_s": 3 }
  ]
}
```

The checked-in `scenes.json` describes a 5-scene, 22.5-second, 1080x1920 @ 60 fps video about the game's dash system.

## Tech stack

- Remotion 4.0.242 (`remotion`, `@remotion/cli`, `@remotion/transitions`, `@remotion/shapes`, `@remotion/google-fonts`)
- React 18.3.1, TypeScript 5.6.3 (strict mode)
- Google Fonts via `@remotion/google-fonts` (VT323 pixel font, Montserrat)

## Getting started

Requirements: Node.js and npm.

```bash
npm install

# open Remotion Studio to preview and scrub the composition
npx remotion studio src/index.ts

# render the Main composition to out/main.mp4
npm run render

# type-check the project
npm run typecheck
```

To render a single layer (for example, a transparent content pass for After Effects), pass the `layer` prop through the Remotion CLI:

```bash
npx remotion render src/index.ts Main out/content.mov \
  --props='{"layer":"content"}' \
  --codec=prores --prores-profile=4444 --image-format=png --pixel-format=yuva444p10le
```

### Missing assets

Presenter/mascot sprite images and all `.mp4` clips (e.g. `Outro.mp4`, used by `logo-outro`) are **not** included in the repository. The current `scenes.json` references several of them, so a full render needs either your own files with the same names in `public/`, or a scene list that avoids those layouts/params.

## Project structure

```
src/
  index.ts             registerRoot entry point
  Root.tsx             registers the "Main" composition from scenes.json
  Main.tsx             JSON -> <Series> renderer, layer provider
  layoutRegistry.ts    layout key -> component map
  LayerContext.tsx     layer selection for multi-pass rendering
  layouts/             13 layout modules (dash, stance, stats, weapon, ability, element, battle, trailer, ...)
  blocks.tsx, blocks2.tsx   shared UI primitives (background, dialog/caption boxes, stat bars, logo outro)
  scenes.json          active scene list
  scenes.*.json        earlier / template scene lists
  Pilot.tsx, Compare.tsx, Replica1.tsx, RevScenes.tsx, ScriptV5.tsx, StatV4.tsx, LogoSocial.tsx
                       standalone prototype compositions (not registered in Root.tsx)
public/                sprite sheets, icons, UI frames, logo images, beats.json
```

## Status and limitations

- **Pilot / prototype.** It was used to iterate on a single game's promo shorts; layouts contain hard-coded geometry for a 1080x1920 frame.
- **Only `Main` is registered.** The standalone prototype compositions (`Pilot`, `RevScenes`, `StatV4`, ...) are kept for reference; register them in `Root.tsx` to preview them.
- **Not every layout is in the registry.** Modules such as `ability-stage`, `element-demo`, `weapon-scene`, `battle-stage`, `bar-stack`/`png-frame` and the trailer blocks exist in `src/layouts/` but are not mapped in `layoutRegistry.ts`, so the older `scenes.*.json` files that use them render placeholder frames until those keys are added back.
- **Assets are incomplete** (see above), and code comments are in Turkish.
- No automated tests; `npm run typecheck` is the only check.
