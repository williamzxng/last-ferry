# Last Ferry

[Open the live diorama](https://williamzxng.github.io/last-ferry/) · [Watch the demo clip on X](https://x.com/willz4400/status/2120526495693292025)

Steer a small ferry toward an orange-lit island terminal. The crossing loops every 20 seconds. Move the pointer to look around, scroll to zoom, and press Space to pause.

## How it works

Three.js draws the boat, pier, trees, and lighthouse as 3D geometry. The ferry samples the water beneath its hull to pitch and roll with the waves. A second camera renders the island upside down for the water reflection, which the surface shader breaks into ripples. Explore the water in `src/sea.js` and the crossing in `src/passage.js`.

The GitHub Pages build prefixes asset URLs with the repository path so the scene loads from `/last-ferry/`.

## Run locally

```sh
npm ci
npm run dev
```

The live scene is silent. [Credits for the source audio recordings](public/audio/CREDITS.md).
