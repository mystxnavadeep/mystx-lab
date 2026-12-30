# MystX Lab · Phase 2.5

MystX Lab is a browser-based virtual science lab for first- and second-year Intermediate students in Andhra Pradesh and Telangana. The interface is in English. This release refines the visuals and motion of the guided KMnO₄ versus oxalic acid practical in the walkable lab.

[Open MystX Lab on Cloudflare](https://mystx-lab-phase1.peedavan630.workers.dev/)

[Open the ChatGPT Sites mirror](https://mystx-lab.mystx-5309.chatgpt.site/)

## Phase 2.5 practical

- Choose Chemistry → Open Door → Learn. The practical runs on the first left work island. Drag or use the joystick to move your viewpoint. The crosshair button recenters it.
- Tap the teacher action or glowing item and let each transfer finish. The progress fill tracks the movement. Watch the rinses, the funnel, the level in the burette, the 20 mL pipette and its rubber filler, the dilute acid transfer, and the hot plate. Always use a pipette filler. Never pipette by mouth.
- The circular reticle follows the upper meniscus. Read the number in mL, including both decimal places. It reports the current burette reading. For instance, a start of 0.40 mL and 10.00 mL delivered gives 10.40 mL. The displayed value changes with each trial and dose.
- In steps 10–12 use the slider for 0–30 drops per second, or use the stopcock buttons for presets. Changing a nonzero slider speed preserves a partial drop. Set it to zero or press **Close** to stop. **Drop** adds one drop and leaves the tap closed. **Swirl** keeps the sample moving.
- **Why?** explains the current step between actions. The doubts menu and observations remain available during preparation. Opening them pauses the simulation.

## Run locally

Use Node.js 22.12 or later, npm and a browser with WebGL 2 enabled. Start in the directory containing `package.json`.

```sh
npm ci
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173/`. For a phone on the same private Wi-Fi network, use `npm run dev -- --host 0.0.0.0` and open the printed network URL. The app needs no backend, account, API key, or external model download.

To check the production bundle locally, run these commands and open the preview URL.

```sh
npm run build
npm run preview
```

## Walkthrough

1. Select **Enter Chemistry Lab**. Move toward the doors until the prompt appears. Select **Open Door** or press **E**. The door and entry animation takes about 4.6 seconds.
2. Choose **Learn** to start KMnO₄ vs oxalic acid. **Make** displays a Phase 3 notice. **Explore Lab** lets you walk around, including back through the open doors. Reopen the hub with **Modes**.
3. Follow the 13 teacher steps. Tap a glowing apparatus or the teacher's action button. Rinse the burette with KMnO₄, condition the pipette with oxalic acid, and rinse the flask with distilled water only. Fill the burette and its tip. Remove the funnel.
4. At eye level, enter the upper meniscus reading in mL. The scale increases downwards. The dashed line guides the eye. Each small division is 0.10 mL. Estimate to 0.05 mL. The app accepts readings within half a division of the simulated level.
5. Transfer 20.00 mL of 0.0500 M oxalic acid, add 10 mL of dilute sulfuric acid and warm to 65 °C. This simulation compresses the heating time and holds the temperature there.
6. Turn **Swirl** on. Start with **Open**, switch to **Slow** when prompted, then use **Drop** near the endpoint. A purple streak can take a moment to disappear. Let it mix before repeating. Watch for even pale pink. Leave the tap closed and keep swirling for 30 seconds after mixing. A dark pink overshoot requires a fresh sample. **Redo trial** keeps the same unknown and discards the overshot attempt.
7. Record the final reading and inspect the table. Repeat with a fresh sample until two titres agree within 0.10 mL, with a limit of four recorded trials. Use their mean to calculate the unknown molarity. Enter at least four decimal places. After submission the app shows the working, actual concentration, accuracy and lessons from mistakes. **New unknown** starts a new run. **Return to hub** exits the practical.

## Controls

| Action | Computer | Phone or tablet |
| --- | --- | --- |
| Walk in the lab or corridor | W A S D | Left joystick |
| Look around while walking | Drag the scene or click to capture the mouse. Esc releases it | Drag on the right side |
| Open doors | E or click Open Door | Tap Open Door |
| Show or dismiss the hub | M toggles it and Esc dismisses it | Modes, then Explore Lab or close |
| Inspect the bench | Drag or use the joystick to rotate the view | Drag or use joystick |
| Center or read the burette | Crosshair resets the view. Zoom and Bench switch views | Same icons at the right edge |
| Prepare solutions | Click the highlighted item or teacher action | Tap the item or action |
| Stopcock | Open delivers 1.50 mL/s, Slow delivers 0.20 mL/s, Drop adds one 0.05 mL drop and closes, Close stops flow | Same buttons along the bottom |
| Mix | Swirl toggles continuous mixing | Tap Swirl |
| Review or ask for help | Observations, Why? or Ask a doubt | Observations, Why? or the speech bubble |
| Leave the practical | Hub returns to mode selection. Reset restarts in the corridor. The logo returns home | Same buttons |

The gamepad opens help. The speaker controls the synthesized door sound. Fullscreen is available in supported browsers. Teacher dialogs, the observation table, help and hiding the tab pause the active simulation.

## Chemistry and scoring

The balanced reaction in sulfuric acid is

```text
2 KMnO₄ + 5 H₂C₂O₄ + 3 H₂SO₄ → K₂SO₄ + 2 MnSO₄ + 10 CO₂ + 8 H₂O
```

The sample contains 0.0500 mol/L × 0.02000 L = 0.001000 mol oxalic acid. The 2∶5 mole ratio requires 0.0004000 mol KMnO₄. For each run the app draws a hidden concentration between 0.018 and 0.022 M and keeps it for all trials. Equivalence volume in mL equals 0.4000 divided by that concentration. A 0.0200 M solution therefore needs 20.00 mL. For the reverse calculation, divide 0.0004000 mol by the mean titre in litres.

- Each titre equals final minus initial burette reading. The table uses the closest concordant pair. If four readings ever yield no qualifying pair, the closest pair is shown for practice with a provisional warning.
- An answer must be within 0.00005 M of the mean-titre result and within 1% of the true concentration. Accuracy is 100 × (1 − absolute relative error against the unknown), floored at zero.
- The model counts delivered drops over elapsed time. The visual endpoint band begins at equivalence and extends to just below 0.10 mL excess. Excess at or above 0.10 mL registers as overshoot. Purple fades slowly at first, speeds up as Mn²⁺ forms and slows near the endpoint. This timing, colour band, glassware operations and heating are teaching approximations. The simulation does not model full reaction kinetics, fluid dynamics or arbitrary mixtures.
- The teacher catches skipped rinses, a funnel left in place, incorrect readings, a cold sample and overshoot. The four preset doubts and step explanations use the asynchronous teacher interface in `src/learn/teacher.js`. The answers are scripted and run locally.
- **Download action log** in Observations or on the results screen saves JSON. The run records sequence numbers, timestamps, trial and attempt numbers, steps, readings, actions, deliveries and mistakes. The latest log is cached in session storage under `mystx.learn.latest` when available. Download it before leaving or repeating to keep a copy. Logs do not restore a run or send data to a server.

## Rendering and scope

React, Vite and Tailwind CSS handle the interface. Three.js builds the corridor, doors, lab furniture and interactive bench from geometry. Collision boundaries share furniture dimensions in `src/lab/layout.js`. The walking camera has a 68° vertical field of view. Walking uses the original animated hand overlay. LEARN uses separate 3D hands with procedural finger, palm, thumb, cuff and sleeve geometry. At the practical station a 54° view smoothly narrows to 38° for readings. The room and bench share one camera pose with a unit conversion. Moving the eye reprojects the classroom, while a stationary camera reuses the room rendering for fluid animation. This keeps the apparatus fixed relative to the worktop.

The procedural wood, paint, tile, window lighting and contact shadows use canvas textures and simple shaders. The glass and steel use approximated highlights. The circular instrument readout draws a calibrated scale from the same reading as the 3D liquid column. It is a vector aid, separate from the 38° camera zoom.

The hand grips and transfers use timed motion paths. They do not support arbitrary grabbing or full-body collision solving. A drop follows a gravity curve in bench units. The flask mesh changes height with volume and uses a rotating surface wave, ripples, small splash droplets and a spreading colour field. Faster rates form a continuous jet. The stoichiometric model counts drops at release, while the short flight and impact are visual. There is no full fluid solver, ray-traced refraction, or motion capture. Small intersections around fingers, sleeves or liquid edges can be visible from some angles.

Both scenes load on demand, reuse geometry and materials, cap rendered pixels, adapt resolution under load and skip idle WebGL draws. The walking view caps pixel ratio at 1.2 on coarse pointers and 1.5 on desktop. The bench caps it at 1.35 and 1.5 respectively. Fonts and artwork are local. Third-party notices are in `public/licenses.txt`.

| Phase | Status | Scope |
| --- | --- | --- |
| 1 | Included | Landing, corridor, slow door entry, mode hub, walkable chemistry lab |
| 2 | Included | Guided KMnO₄ titration, practice trials, observations, calculation, feedback, scripted teacher |
| 2.5 | Included | World-locked lab, animated transfers and grips, live lens, liquid effects and variable flow |
| 3 | Planned | MAKE exam setup, three supply walls, collection, tray and independent bench work |
| 4 | Planned | Aim-to-Result record, comparison with performed actions, mistake audit and score |
| 5 | Planned | Salt analysis, Physics, more experiments, live AI teacher API and polish |

Physics is disabled. The chemical shelves in the walkable room are scenery. This release has no inventory, free mixing, written practical record, audit engine, user accounts or external AI integration.

## Verification

```sh
npm test
npx playwright install chromium
npm run test:browser
```

The first command runs the Node tests for entry, collision, chemistry, flow, mistakes, teacher, trials, grading, pipette travel, gravity and slider delivery. If Chromium is already installed, set `CHROMIUM_PATH` to its executable and skip the install command. The browser script builds the production bundle and starts a temporary preview on port 4173. It checks desktop and emulated touch flows, including 390 × 844 portrait and 844 × 390 landscape. The LEARN browser tests fix the unknown and advance the simulation clock for repeatable dosing and hold checks. Performance on physical low-end Android and college PCs still needs device testing.
