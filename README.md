# Afterburn

[Play in a desktop or mobile browser](https://soham-banerjee-web.github.io/afterburn/)

Choose a world, aircraft and mode on the launch screen. Select **Launch** to fly solo. Select **Friends** to host or join a room. For a low-level introduction, start Free Flight in Vesper Bay and fly straight through the first neon arch. Use the camera button to inspect your aircraft and the changing exhaust under boost.

![F/A-18F Super Hornet](views/jet0.webp)

## Worlds

| World | Flight environment |
| --- | --- |
| Vesper Bay | City channels, light rail, moving ferries, [glass towers with furnished rooms](views/interiors.jpg) and bridges beneath mountain ridges |
| [Lumen Reach](views/lumen.jpg) | Floating islands, waterfalls, pink mist and a blue planet on the horizon |
| [Pelagic Strait](views/pelagic.jpg) | Rocky islets, 34 [offshore wind turbines](views/turbine.jpg) on [triangular floating platforms](views/platform.jpg) and three [aircraft carriers](views/carrier.jpg) with parked jets, elevators and radar masts |
| [Verdant Rift](views/3.jpg) | Forested river cliffs, spray and falling water |

## Aircraft

The [aircraft selector](views/hangar.jpg) shows the three original procedural models. Look for the Super Hornet’s tandem cockpit and long wing roots, the Raptor’s angular shoulders and flat nozzles, and the Rafale’s foreplanes, delta wing and single fin. One world unit is one metre. The clean airframe bounding boxes use published overall dimensions, with landing gear omitted. The flight tuning, armament and damage model are for arcade play.

| Aircraft | Length | Wingspan | Height | Handling |
| --- | ---: | ---: | ---: | --- |
| [F/A-18F Super Hornet](views/jet0.webp) | 18.50 m | 13.68 m | 4.87 m | Balanced |
| [F-22 Raptor](views/jet1.webp) | 18.90 m | 13.60 m | 5.10 m | Fastest boost |
| [Rafale M](views/jet2.webp) | 15.30 m | 10.90 m | 5.30 m | Quickest turn |

Dimensions come from the [US Navy](https://www.navy.mil/DesktopModules/ArticleCS/Print.aspx?Article=2383479&ModuleId=724&PortalId=1), [US Air Force](https://www.af.mil/About-Us/Fact-Sheets/Display/Article/104506/f-22-raptor/) and [Dassault Aviation](https://www.dassault-aviation.com/en/defense/rafale/specifications-and-performance-data/).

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

When the red missile warning appears, release flares. Five pairs fire in a fan and draw nearby guided missiles off course. The decoys attract missiles within 1,950 m for 1.32 seconds. You can release another burst immediately. There is no cooldown or flare limit. Keep manoeuvring to evade cannon fire.

**Rearming.** You start a dogfight with six missiles. A green lock is required for launch. The counter shows the remaining load, with a brief cycling delay between launches. Wave changes do not refill the rack. Fly through a cyan ring to top up, even before you run out. When empty, use the direction, range and target altitude on the HUD. The cannon and flares still work. Leave the ring before attempting another pass.

For an aerial view, press **C** or tap the camera button three times from launch. The wide camera pulls back and follows the turn more slowly. Speed and bank affect the field of view.

Use short cannon bursts to avoid overheating. Shots alternate between two model-specific gun ports and inherit the jet's velocity. Gravity and drag change their trajectory. Lead crossing targets. A hard turn creates short-lived counter-rotating wingtip trails. The flight and weapon models are designed for games.

## Friends

1. Choose your aircraft. The host also chooses the world, mode and capacity of 2, 4 or 10 pilots.
2. Open Friends and select Create room. Share the 16-character code privately.
3. Other pilots choose Friends, enter the code and select Join room.
4. Once everyone is listed, the host selects Start flight. All clients load before a three-second countdown.

Keep the host tab open and active until everyone finishes. Closing that tab ends the room. Pausing locally cannot pause the other pilots. A 16-character code grants access to the room. Use it only with trusted friends. The host relays player positions and game events, so a larger room needs a stable host connection. The game trusts clients and is intended for casual play.

Solo play uses local game assets. Multiplayer loads a bundled PeerJS client and contacts the public PeerJS service for signalling. WebRTC may use external ICE services and disclose network addresses to peers. Connectivity depends on the service, firewalls and browser support. There is no dedicated game server or account system. High scores and mute settings are stored locally when available.

## Graphics

The menu uses four original cinematic illustrations. The aircraft selector shows renders of the playable meshes. The scenic screenshots under `views/` include earlier aircraft designs.

Vesper Bay uses seeded wave function collapse to arrange garden roofs, residences, offices, spires and landmarks. All six waterfront districts keep their original flight corridors. Each landmark is surrounded by offices, and lower gardens transition through residences. Every pilot in a room gets the same layout.

WebGL 2 renders [crepuscular rays](views/rays.jpg) by sampling cloud transmission and projected silhouettes towards the sun. Mountains, city towers, bridges, offshore platforms and spinning rotors interrupt the light. The screen-space effect fades as the sun leaves the frame. The mobile pass uses fewer samples.

Fly close to Vesper Bay’s towers to see hotel suites, conference tables, desk screens, shelves and lounge furniture through the glass. A WebGL 2 shader traces the view into each room and blends the interior with the sky reflected on the glass. The rooms have visual depth and the towers remain solid obstacles. At long range the windows switch to simpler lighting.

WebGL 2 provides the full rendering path. The aircraft have panel and rivet textures, metallic surfaces, Fresnel highlights, filtered directional shadows and animated exhaust. In WebGL 2 the sky includes drifting 3D cumulus towers. The water surface has travelling swells, transparent-looking shallows and animated waterfall foam. Impacts throw sections of the aircraft downrange with smoke or [water spray](views/splash.jpg). The world includes ray-marched clouds, low-altitude mist, volumetric light shafts, water ripples, planar reflections of the terrain and landmarks, shoreline caustics, terrain occlusion, filtered normal and roughness detail on aircraft, and particle effects. For performance, the game approximates subsurface scattering with light transmission through leaves and uses local ambient occlusion and baked terrain shadows. Phone layouts use smaller rendering budgets. Devices without WebGL 2 use simplified software graphics. Landscape orientation gives a wider view on phones.

## Flight collisions

The simulator checks the path of the airframe against the visible map meshes. Allow clearance for wings and fins when banking past bridge cables, turbines, cliff edges and race gates. The centre of a gate is open. The cyan rearming marker, mist, spray and decorative leaves are visual effects.

## Development

Run `node tests/district.mjs` to validate the district layouts. Run `node tests/contact.mjs` with Node 24 to test wingtip strikes, clear passages, landmarks and repeated map tiles. The tests use the lower-detail map geometry.

Run `python -m http.server 8000` in the repository root and open <http://localhost:8000/>. No build is needed. The site publishes from the root of the `gh-pages` branch. The development branch is `main`.

The world is generated by `world.js`, `bay.js`, `regions.js`, `fleet.js`, `ecology.js`, `cumulus.js` and `atmosphere.js`. Aircraft and simulation live in `contact.js`, `airframe.js`, `jet.js`, `stores.js`, `flight.js`, `impact.js`, `effects.js` and `race.js`. The browser UI uses `game.js` and `hud.js`. The room protocol is in `room.js`. The bundled libraries are Three.js r180 and PeerJS 1.5.5. See NOTICES.txt for third-party licences.

## Security and publishing

Version 13 rooms require all players to refresh. A room code is a temporary invitation. Never use a password, GitHub token or private information as a code. Share only with people you trust. Leave the room to end your connection. Solo play does not need the signalling service.

The browser checks integrity metadata for the entry script and stylesheet, plus imported modules where supported. The page restricts scripts and network destinations, disables form submission and declines embedded play. These controls cannot protect against an editor who can replace the entire page. Keep production credentials out of this repository and all other sites sharing the Pages origin.

Run `node tests/rooms.mjs` on Node 24 to check room handling offline. After reviewing any asset changes, run `node tests/integrity.mjs --write` and commit the updated index alongside the files. Use `node tests/integrity.mjs` to check without writing.
