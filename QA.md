# Verification · Midnight Contracts

Tested in desktop Chrome on Windows using Playwright with WebGL 2, Node 24 and Python 3.13. Run commands from the repository root with Chrome installed. The browser scripts request the Chrome channel and Windows D3D11; adapt the launch arguments on other platforms.

## Local checks

```sh
npm ci
npm run build
npm test
node tests/play.mjs
node tests/route.mjs
node tests/scenarios.mjs
node tests/field.mjs
node tests/panels.mjs
node tests/co-op.mjs
python tests/package_test.py
```

- **93 automated tests passed** with no skips. Coverage includes character rigs, shadows and shaders in both worlds, planning, motion, doors, hazards, AI, gadgets, voice, replication and scoring.
- Additional regression checks cover denied guests receiving no world snapshots, microphone controls during overlays, focus loss while leaving either panel, and unrelated local files staying out of the archive.
- `play.mjs` exercised the portable file offline without QA flags. Zero HTTP requests and zero reported browser errors. It also passed against both source servers below.
- `route.mjs` completed every route from the planning table to extraction. It drives browser buttons and keyboard events with a deterministic clock and camera pitch, not teleports. `path.mjs` rehearses waits and inputs against the simulation. The runs used yarn, EMP and cream, with patrols and hazard timing active. This tests reachability and scoring, not typical human play times.

| Contract | Sewer | Garage | Roof |
| --- | ---: | ---: | ---: |
| Grand Dairy Mansion | B · 2,176 | A · 2,704 | A · 2,294 |
| Industrial Mega-Creamery | A · 2,575 | S · 3,237 | A · 2,781 |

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
