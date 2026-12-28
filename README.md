# Afterburn

A single-player WebGL 2 fighter game for mobile and desktop browsers. Pilot a twin-engine jet above the Kestrel Islands, take on three waves of fighters or explore in Free Flight. Everything runs in the browser. There are no remote asset requests, server-side components, account requirements or analytics. High scores and the mute preference are stored on the device when storage is available.

## Flying

| Action | Desktop | Touchscreen |
| --- | --- | --- |
| Bank and turn | A / D or Left / Right | Stick left / right |
| Climb and dive | W / S or Up / Down | Stick up / down |
| Accelerate | Hold Shift | Hold Boost |
| Air brake | Hold B | Hold Brake |
| Follow target | Hold E | Tap Track, then move the stick to cancel |
| Fire cannon | Hold Space | Hold Fire |
| Launch missile | Press F with green lock | Tap Missile with green lock |
| Pause | Esc or P | Pause button |

The jet levels out when you release the controls. The assisted flight model is designed for play. Tracking helps line up a shot, but you still need to watch the terrain. Use short bursts to avoid overheating. Missiles take 3.6 seconds to reload. The first two waves restore up to 22 hull points each. Cannon kills earn 650 points and missile kills earn 500. A kill while flying manually earns another 150.

## Browser requirements

Use a current browser. WebGL 2 with hardware acceleration gives the best results. A lower-detail software renderer starts automatically when WebGL is unavailable. Landscape orientation gives a wider field of view on a phone. Audio starts after launch. Fullscreen is available on supported browsers.

## Run from source

Run `python -m http.server 8000` from this folder. Open <http://localhost:8000/>. No build or package installation is required. The source uses JavaScript modules, so serve this directory over HTTP. The standalone HTML edition can also be opened from disk.

## Publish on GitHub Pages

Use a new dedicated public repository. Upload the contents of this folder at its root. In Settings → Pages choose Deploy from a branch and select the default branch and /(root). Leave Custom domain blank. The repository has no links to any other project.

## Code and assets

- `flight.js` handles flight dynamics, AI, damage, weapon guidance and the camera.
- `world.js` generates island meshes, height queries, cloud layers and sea and sky shaders.
- `software.js` renders the same 3D scene using Canvas 2D when WebGL is unavailable.
- `jet.js` builds the aircraft geometry and engine plumes.
- `effects.js` manages particles, tracers and Web Audio.
- `hud.js` draws flight instruments and enemy indicators.
- `game.js` handles the interface, input and simulation loop.
- `three.lib.js` is a bundled subset of Three.js r180.
- `assets/` contains the original menu artwork and locally bundled fonts.

See NOTICES.txt for the third-party licenses.
