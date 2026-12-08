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

## Build process

I started with one image of a ferry crossing in the dark. I wanted the browser scene to hold onto that composition as the camera moved, so the island, terminal and ferry were staged as 3D geometry around the same view. I used the 20-second crossing to bring the ferry into the light and give the scene a beginning and an end.

The water ties everything together. The hull samples wave height at several points so it pitches and rolls, while a separate reflection pass gives the water shader a view of the dock and its lamps. The wake follows the boat, and fog softens the shoreline.

## What I learned

I learned how much of the look carries over from a still image through lighting, silhouettes and composition. Turning it into a real-time scene also meant checking the shot from other angles. The reflection, wake and motion of the hull all had to feel like they belonged in the same water.

## Gameplay preview

https://github.com/user-attachments/assets/92a01419-2bc8-48d1-8de0-a299a7b4cbe6

[Audio credits](public/audio/CREDITS.md)

