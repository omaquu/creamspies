# Verification · Night Shift

Night Shift is now the default. `node tests/serial.mjs` and `FULL=1 node tests/serial.mjs` use real inputs, fixed-step time and the visible postmark to finish and restart both new jobs. The first run tests the direct route, the second collects every negative without a miss. The flag is for the test runner, not the game. Results: opera 2,470 / 3,070; train 2,350 / 3,300. `STORY=1 node tests/co-op.mjs` checks a staged three-client switch, porter disguise, inspection, key and remote stamp sequence. `STORY=1 CART=1 node tests/co-op.mjs` stages the opera descent, team extraction, guest cream shot, loss and restart. These use a local PeerServer and do not represent a full network playthrough. `node tests/curtain.mjs` compares the two jumps over identical movement windows and checks costume scenes, map and speech settings; its views use staged player positions. `tests/voices.test.js` checks decoded samples and silence after stopping. `tests/prowl.mjs` checks Vesper’s shop and the persistent ability, then switches to After Hours. The TEST commands with NOIR=1 select the earlier mode.

# Verification · After Hours

Tested in desktop Chrome on Windows using Playwright with WebGL 2, Node 24 and Python 3.13. Run commands from the repository root with Chrome installed. The browser scripts request the Chrome channel and Windows D3D11; adapt the launch arguments on other platforms.

## After Hours verification

Default mode: `prowl.mjs` verifies street pickups, a paid skill, reload, a climb and a high-wire approach with real keys. `NOIR=1 node tests/route.mjs` replays each case from a street briefing to the van, including the approach, hacks, bosses and extraction. No training or position edits are required. The fixture uses an accelerated fixed-step clock; these are reachability checks, not a human difficulty rating.

| After Hours | Sewer | Garage | Roof |
| --- | ---: | ---: | ---: |
| Mansion · The Don | A · 2,309 | A · 2,850 | A · 2,433 |
| Creamery · Master Chef | A · 2,740 | S · 3,491 | A · 2,896 |

`NOIR=1 node tests/co-op.mjs` verifies three clients, movement on the street and a blocked single-operator attempt followed by a successful two-person circuit and remote shutter. The two operators are positioned at the terminals by the test. The complete input-only clears are solo. The Classic tests below retain coverage of the original missions, including a separate multi-client staged extraction. `tests/music.test.js` checks real Web Audio samples in Chrome for the score, ambience, individual cues and contact rhythms.

## Local checks

```sh
npm ci
npm run build
npm test
node tests/prowl.mjs
NOIR=1 node tests/route.mjs
NOIR=1 node tests/co-op.mjs
node tests/play.mjs
node tests/route.mjs
node tests/scenarios.mjs
node tests/field.mjs
node tests/gallery.mjs
node tests/panels.mjs
node tests/co-op.mjs
python tests/package_test.py
```

- **178 automated tests passed** with no skips. Exterior regression checks cover falling into a wall margin, roaming before a route change, and switching contracts before launch. Coverage includes character rigs, shadows and shaders in both worlds, planning, motion, doors, hazards, AI, gadgets, voice, replication and scoring.
- `gallery.mjs` measures the horizontal position of the spy at twelve views across both contracts. It tests cutaways for machinery behind the spy and checks shutter travel. For screenshots, set `SHOTS` to an existing directory. The movement suite climbs each outer staircase and checks the five jumps in the mansion and the continuous factory bridge.
- Additional regression checks cover denied guests receiving no world snapshots, microphone controls during overlays, focus loss while leaving either panel, and unrelated local files staying out of the archive.
- `play.mjs` exercised the portable file offline without QA flags. Zero HTTP requests and zero reported browser errors. It also passed against both source servers below.
- In Classic mode `route.mjs` completed every route from the planning table to extraction. It drives browser buttons and keyboard events with a deterministic clock and camera pitch, not teleports. `path.mjs` rehearses waits and inputs against the simulation. The runs used yarn, EMP and cream, with patrols and hazard timing active. This tests reachability and scoring, not typical human play times.

| Contract | Sewer | Garage | Roof |
| --- | ---: | ---: | ---: |
| Grand Dairy Mansion | B · 2,179 | A · 2,631 | A · 2,294 |
| Industrial Mega-Creamery | A · 2,586 | S · 3,251 | A · 2,800 |

- `scenarios.mjs` separately stages objectives and captivity for deterministic coverage of wins, solo lockpick, jam, timeout and restart. `field.mjs` checks all eight gadget activations in controlled scenes.
- `co-op.mjs` uses three isolated local clients and a temporary PeerServer. It checks host-only launch, split voting, movement, loadouts, EMP, rescue, the factory objectives, extraction, restart and disconnect. It stages positions rather than navigating the entire map. The voice tests use a synthetic microphone, WebRTC and received PCM measurements near and far, not live conversations.

## Server and Internet checks

Start the HTTP server and Vite in separate shells. In a third bash shell run the test commands below. Set `URL` to the actual addresses if they differ.

```sh
python -m http.server 8762 --bind 127.0.0.1
# separate terminal
npx vite --host 127.0.0.1 --port 5127
# test terminal
URL=http://127.0.0.1:8762/ node tests/play.mjs
URL=http://127.0.0.1:5127/ node tests/play.mjs
URL=http://127.0.0.1:8762/ node tests/pbr.mjs
URL=http://127.0.0.1:8762/ node tests/fallback.mjs
node tests/cloud.mjs
```

`pbr.mjs` serves test PNGs only at the two optional override paths. The checked map references changed from 11 to 0 and back to 11, and bloom switched on, off and back on. `cloud.mjs` synchronized a heist over public PeerJS signaling using two clients on the same machine. Internet connectivity between different networks, restrictive NATs, real microphones, mobile devices and non-Chromium browsers were not verified.

`python tests/package.py` builds and checks the source archive, including the portable game. No test captures or optional texture overrides are required in the archive.
