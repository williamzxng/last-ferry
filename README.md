# Last Ferry

[**Open the live diorama**](https://williamzxng.github.io/last-ferry/) · [Gameplay preview](#gameplay-preview)

Last Ferry is an interactive 3D night crossing. A small ferry approaches a warm-lit terminal on a rocky island, and you can steer it or reframe the crossing while it plays. The project started with a single concept image. The goal was to turn its contrast between cold water and warm practical lights into a scene that could hold up when the camera moved.

**Stack** · JavaScript, Three.js, GLSL, Vite, GitHub Pages.

## Controls

| Action | Input |
| --- | --- |
| Steer | A/D, left/right arrows, or drag horizontally with a mouse |
| Look around | Move the pointer, or use Q/E to orbit and W/S or up/down arrows to lift the camera |
| Zoom | Scroll or press +/−. Press 0 to reset zoom |
| Pause the crossing | Space |
| Explore on touch | Drag to look around and pinch to zoom |

## How it was built

1. **Stage the composition in 3D.** The early brief centred on a dark sea, an island silhouette, an orange terminal, and a lighthouse. The shipped scene uses model-building modules for the island, dock, ferry, and trees. The staging helpers convert positions on the reference composition into world-space points at specified depths.
2. **Put the boat and water on the same clock.** A 20-second timeline handles the approach, fade, and reset. Steering offsets the route while keeping the crossing short. Water-height samples under the hull drive the boat’s pitch and roll, and the wake follows the boat through the water.
3. **Render reflections and atmosphere.** The water uses a planar reflection render, distorted and tinted by the water shader. The dock lights and mist provide the warm focal point against the dark shoreline. The film pass controls the final scene treatment.
4. **Ship a static browser build.** The Pages workflow builds with the repository URL as Vite’s base and rewrites root-relative audio asset paths for the project site. The published scene plays silently. The source recordings and their attribution are documented in [audio credits](public/audio/CREDITS.md).

## Find your way around the code

| File | Responsibility |
| --- | --- |
| [src/main.js](src/main.js) | Canvas, browser input, pause, resize, and animation clock |
| [src/passage.js](src/passage.js) | Scene setup, route, boat motion, timing, and camera updates |
| [src/staging.js](src/staging.js) | Reference frame and painting-to-world coordinate helpers |
| [src/sea.js](src/sea.js) and [src/wake.js](src/wake.js) | Swell sampling, reflection shader, and wake geometry |
| [src/dock.js](src/dock.js) and [src/film.js](src/film.js) | Terminal geometry and lighting, then final presentation |

## Run and check a change

Use Node.js 22, as in the [Pages workflow](.github/workflows/pages.yml), and a browser with WebGL 2.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. Run `npm test` for the [geometry regression tests](test/geometry.test.js) and `npm run build` for the production build. If you change lighting, camera motion, or the water, also watch a full crossing and its restart, then check that steering, zoom, and pause still respond. Geometry tests cover mesh compaction and large indices. The reflection and loop transition need a visual check.

## Gameplay preview

[![Last Ferry gameplay preview](https://pbs.twimg.com/amplify_video_thumb/2120526155241652224/img/E0NToO8LQIiMjXmM.jpg)](https://x.com/willz4400/status/2120526495693292025)

[Watch the original recording on X](https://x.com/willz4400/status/2120526495693292025).
