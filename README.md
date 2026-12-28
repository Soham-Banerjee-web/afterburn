# Afterburn

[Play in a desktop or mobile browser](https://soham-banerjee-web.github.io/afterburn/)

Choose a world, aircraft and mode on the launch screen. Select **Launch** to fly solo. Select **Friends** to host or join a room. For a low-level introduction, start Free Flight in Vesper Bay and fly straight through the first neon arch. Use the camera button to inspect your aircraft and the changing exhaust under boost.

![Kestrel flying through Vesper Bay](views/0.jpg)

## Worlds

| World | Flight environment |
| --- | --- |
| Vesper Bay | City channels, light rail, moving ferries, towers and bridges beneath mountain ridges |
| [Lumen Reach](views/lumen.jpg) | Floating islands, waterfalls, pink mist and a blue planet on the horizon |
| [Pelagic Strait](views/pelagic.jpg) | Rocky islets, 34 [offshore wind turbines](views/turbine.jpg) with rotating blades and three angled-deck carriers with parked jets and radar masts |
| [Verdant Rift](views/3.jpg) | Forested river cliffs, spray and falling water |

Kestrel balances speed and handling. Spectre has the highest boost speed. Valkyrie turns most quickly. They share a twin-engine platform with different wing and tail geometry.

## Modes

- **Dogfight** has three waves of fighters in solo play. Online dogfights are last pilot standing.
- **Race** follows nine gates in sequence. A missed gate or impact sends you back to the previous checkpoint and costs two seconds. Online the first pilot to finish wins.
- **Free flight** is unarmed exploration. Use it to fly in formation with friends.

## Flying

**Manual flight holds bank and pitch.** Inputs build up and ease off over a fraction of a second. A banked aircraft keeps turning. Apply the opposite input to level the wings or return the nose to the horizon. The gold attitude cue and the B and P readouts show bank and pitch. At the 5,100 m ceiling, pitch down to descend. Track is an optional steering assist for dogfights.

| Action | Desktop | Touchscreen |
| --- | --- | --- |
| Bank and turn | A / D or Left / Right | Stick left / right |
| Climb and dive | W / S or Up / Down | Stick up / down |
| Barrel roll | R | Roll |
| Vertical loop | L | Loop |
| Release [decoy flares](views/flares.jpg) | X | Flares |
| Accelerate | Hold Shift | Hold Boost |
| Air brake | Hold B | Hold Brake |
| Follow target | Hold E | Tap Track, move the stick to cancel |
| Fire cannon | Hold Space | Hold Fire |
| Launch missile | Press F with green lock | Tap Missile with green lock |
| Cycle chase, rear-quarter, side and wide chase views | C | Camera icon |
| Pause or room menu | Esc or P | Pause button |

Hold a bank or pitch input to rotate continuously. For one full barrel roll or vertical loop, use the dedicated control. Steer left as you start a roll to go left. Both manoeuvres return to the starting attitude. Leave room for the flight path, especially near the sea and turbine blades.

When the red missile warning appears, release flares. Five pairs fire in a fan and draw nearby guided missiles off course. The decoys attract missiles within 1,950 m for 1.32 seconds. The dispenser recharges in 4.5 seconds. Keep manoeuvring to evade cannon fire.

For an aerial view, press **C** or tap the camera button three times from launch. The wide camera pulls back and follows the turn more slowly. Speed and bank affect the field of view.

Use short cannon bursts to avoid overheating. Shots alternate between wing-mounted cannons and inherit the jet's velocity. Gravity and drag change their trajectory. Lead crossing targets. A hard turn creates short-lived counter-rotating wingtip trails. The flight and weapon models are designed for games.

## Friends

1. Choose your aircraft. The host also chooses the world, mode and capacity of 2, 4 or 10 pilots.
2. Open Friends and select Create room. Share the eight-character code privately.
3. Other pilots choose Friends, enter the code and select Join room.
4. Once everyone is listed, the host selects Start flight. All clients load before a three-second countdown.

Keep the host tab open and active until everyone finishes. Closing that tab ends the room. Pausing locally cannot pause the other pilots. An eight-character code grants access to the room. Use it only with trusted friends. The host relays player positions and game events, so a larger room needs a stable host connection. The game trusts clients and is intended for casual play.

Solo play uses local game assets. Multiplayer loads a bundled PeerJS client and contacts the public PeerJS service for signalling. WebRTC may use external ICE services and disclose network addresses to peers. Connectivity depends on the service, firewalls and browser support. There is no dedicated game server or account system. High scores and mute settings are stored locally when available.

## Graphics

The menu uses four original cinematic illustrations. The images under `views/` show the playable 3D scenes with the HUD hidden.

WebGL 2 provides the full rendering path. The aircraft have panel and rivet textures, metallic surfaces, Fresnel highlights, filtered directional shadows and animated exhaust. In WebGL 2 the sky includes drifting 3D cumulus towers. The water surface has travelling swells, transparent-looking shallows and animated waterfall foam. Impacts throw sections of the aircraft downrange with smoke or [water spray](views/splash.jpg). The world includes ray-marched clouds, low-altitude mist, volumetric light shafts, water ripples, planar reflections of the terrain and landmarks, shoreline caustics, terrain occlusion, filtered normal and roughness detail on aircraft, and particle effects. For performance, the game approximates subsurface scattering with light transmission through leaves and uses local ambient occlusion and baked terrain shadows. Phone layouts use smaller rendering budgets. Devices without WebGL 2 use simplified software graphics. Landscape orientation gives a wider view on phones.

## Development

Run `python -m http.server 8000` in the repository root and open <http://localhost:8000/>. No build is needed. The site publishes from the root of the `gh-pages` branch. The development branch is `main`.

The world is generated by `world.js`, `bay.js`, `regions.js`, `fleet.js`, `ecology.js`, `cumulus.js` and `atmosphere.js`. Aircraft and simulation live in `airframe.js`, `jet.js`, `flight.js`, `impact.js`, `effects.js` and `race.js`. The browser UI uses `game.js` and `hud.js`. The room protocol is in `room.js`. The bundled libraries are Three.js r180 and PeerJS 1.5.5. See NOTICES.txt for third-party licences.
