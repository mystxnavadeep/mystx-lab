# MystX Lab · Phase 1

A first-person chemistry lab for first- and second-year Intermediate students in Andhra Pradesh and Telangana. This release covers lab entry and exploration. The interface is in English.

## Run locally

Use Node.js 22.12 or later and npm. Start in the directory containing `package.json`.

```sh
npm ci
npm run dev
```

Open the local URL Vite prints, usually `http://localhost:5173/`. Use a WebGL 2 browser with hardware acceleration for the 3D view. No backend, accounts, API keys or external model downloads are required. For a phone on the same private Wi-Fi network, run `npm run dev -- --host 0.0.0.0` and open the network URL printed by Vite.

To check the production version, run the following commands and open the URL printed by the preview server.

```sh
npm run build
npm run preview
```

## Walkthrough

1. Select **Enter Chemistry Lab**. The Physics card is disabled. On narrow screens Chemistry appears first.
2. You start in the corridor facing the double doors within interaction range. You can walk around first. If the prompt disappears, move back toward the doors and face them.
3. Select **Open Door** or press **E**. The entry takes about 4.6 seconds. The camera approaches the door, the two leaves swing inward, and you move into the lab.
4. Select **Learn** or **Make** to see its scheduled phase. Select **Explore Lab** to walk between the benches, inspect the room and return through the open doors.
5. Use **Modes** to reopen the hub or **Reset** to replay the entrance.

## Controls

| Action | Computer | Phone or tablet |
| --- | --- | --- |
| Move | W A S D | Left joystick |
| Look around | Drag the scene, or click it to capture the mouse. Esc releases it. | Drag on the right side |
| Open the doors | E or click Open Door | Tap Open Door |
| Show or dismiss modes | M toggles the hub. Esc also dismisses it. | Modes, then Explore Lab or the close button |
| Restart in the corridor | Reset | Circular arrow in the header |
| Return home | MystX Lab logo | MystX Lab logo |
| Other controls | Gamepad help, sound and fullscreen when supported | Same header buttons |

If an embedded browser blocks mouse capture, drag to turn. The sound button controls the synthesized latch and hinge effect.

## What's included

- A responsive React and Tailwind CSS landing page and game HUD.
- A Three.js corridor and bright chemistry room built from geometry, with modeled doors, cabinets, windows, sinks, shelves, equipment and four work islands.
- A 68° vertical walking camera, center crosshair and animated first-person hand overlay. The hands use a transparent image with walking and reaching motion. They have no joints or grasping logic.
- Collision against closed and opened doors, walls, plants, counters and benches. Furniture and walking boundaries share dimensions in `src/lab/layout.js`.
- Local WebP artwork, self-hosted fonts and procedurally drawn textures. Third-party notices are in `public/licenses.txt`.

The 3D code loads separately from the landing page. Repeated shapes share instanced geometry and materials. The floor uses prepainted contact shadows. The renderer caps pixel ratio at 1.2 for coarse pointers and 1.5 for desktops, limits total pixels, adapts resolution when frames are slow and skips WebGL draws at rest. Frame rate varies with GPU and browser. The browser tests use Chromium and touch emulation. A physical low-end Android phone and college PC still need a performance check.

## Scope and roadmap

The subject cards describe the planned labs. Only Chemistry entry, mode previews and exploration are available. Bottles, stands, taps and glassware are scenery. There is no chemical simulation, item collection, AI service, student record, score, authentication or deployment in this version.

| Phase | Status | Scope |
| --- | --- | --- |
| 1 | Included | Landing page, corridor, slow door entry, mode hub and walkable chemistry lab |
| 2 | Planned | Guided LEARN titration of KMnO₄ vs oxalic acid, cleaning, stopcock control, endpoint color, three trials and teacher panel |
| 3 | Planned | MAKE exam setup, three walls of supplies, item collection, tray and bench work |
| 4 | Planned | Aim-to-Result practical record, comparison with performed actions, mistake audit and score |
| 5 | Planned | Salt analysis, Physics and more experiments, real AI teacher integration, polish and deployment |

## Verification

`npm test` runs the movement, collision and entry tests with Node's built-in test runner.

For browser checks, install Playwright's Chromium once or set `CHROMIUM_PATH` to an existing Chromium executable. The suite builds the production app and starts a temporary preview on port 4173.

```sh
npx playwright install chromium
npm run test:browser
```

The suite checks desktop entry, mouse drag, walking through open doors in both directions, pending modes and reset. It also checks a 390 × 844 touch viewport, joystick movement, a camera swipe followed by a mode tap, and rotation to 844 × 390.
