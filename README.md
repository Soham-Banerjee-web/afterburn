# Afterburn

[Play Afterburn](https://soham-banerjee-web.github.io/afterburn/)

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

## What to try

- Hold Fire or Space in combat. Shots alternate between the two wing-mounted cannons, inherit the aircraft velocity, and then slow and fall under gravity. Aim ahead of a crossing fighter. The tracers follow the rounds.
- Enter a steep bank at cruising speed to form counter-rotating wingtip trails. Roll back to level flight and watch the wake disperse.
- Follow the channel in Free Flight for reflections, whitecaps and wooded shores. Climb above 2,020 metres to enter the moving cloud layer. Low sunlight filters through cloud breaks and mountain passes.

## Browser requirements

Use a current browser. WebGL 2 with hardware acceleration gives the best results. Mobile devices use fewer cloud samples and trees. When WebGL is unavailable, a software renderer keeps flight and combat playable with simplified lighting and weather and no trees. Landscape orientation gives a wider field of view on a phone. Audio starts after launch. Fullscreen is available on supported browsers.

## Run from source

Run `python -m http.server 8000` from this folder. Open <http://localhost:8000/>. No build or package installation is required. The source uses JavaScript modules, so serve this directory over HTTP.

## Publish on GitHub Pages

The live site publishes from the root of the `gh-pages` branch. The development branch is `main`. Keep both branches in sync for releases.

## Code and assets

- `flight.js` handles flight dynamics, AI, damage, weapon guidance and the camera.
- `world.js` generates ridged fractal islands, terrain collision heights, instanced forests and the ocean and sky shaders.
- `atmosphere.js` renders volumetric clouds and light shafts using cloud density and terrain occlusion.
- `software.js` renders the same 3D scene using Canvas 2D when WebGL is unavailable.
- `jet.js` builds the aircraft geometry, PBR finishes, cannon mounts and engine plumes.
- `effects.js` simulates smoke, fire, debris, wingtip vortices and tracers and manages Web Audio.
- `hud.js` draws flight instruments and enemy indicators.
- `game.js` handles the interface, input and simulation loop.
- `three.lib.js` is a bundled subset of Three.js r180.
- `assets/` contains the original menu artwork and locally bundled fonts.

See NOTICES.txt for the third-party licenses.
