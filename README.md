# Cream Spies · Night Shift

A procedural, desktop 3D stealth game for one to three agents. Take a job as Roxie, Agent Tux or Ginger. Infiltrate a gala from above or intercept an express on the river bridge. Two earlier missions are also available under Mode.

## Play

**No installation:** download [the standalone HTML](dist/Cream%20Spies.html) using GitHub’s **Download raw file** button. Open the saved file in a recent Chrome or Edge with WebGL 2 and hardware acceleration. Solo play works offline. If your viewer blocks audio or mouse capture, open it in a normal desktop browser window.

**Modular source**: run one of these from the project root.

```sh
python -m http.server 8762 --bind 127.0.0.1
# Open http://127.0.0.1:8762
```

```sh
npm ci
npx vite
```

The static server uses the pinned Three.js and PeerJS CDN import map; the npm route uses local dependencies. Node 22+ is recommended. `npm run build` recreates the portable HTML, including dependency license notices. No models, bitmaps, samples, fonts, or level assets need downloading. The [optional PBR hook](assets/pbr/README.md) accepts height and normal maps exported locally. Without them the game uses generated canvas textures; two 404s during a static-server run are harmless.

## Night Shift · default

Choose Play Solo (or have the host share a room code). Press **E** by the van on Lantern Row. The host picks an illustrated case file, everyone readies up, and the host starts the job. Explore the street and visit Vesper before departure if you want training. Core traversal is possible on a fresh save. Use **WASD**, **Space** to leap and **Shift** to creep. Steer with the mouse, arrow keys or right-drag. **Q** shows the route, optional evidence and any postmark already read. **C** calls in a short blackout. Stand still and hold **E** to work a device or pick a pocket. A co-op first switch needs a second spy holding **E** at the blue pad. Each spy has to get to the finish.

* **The Silent Aria** — pull the house dimmer on applause, cross the flying set and take the usher’s pass from behind. Hold **E** on the hanging rope; release it to pause. Cross behind the soloist and mute her mic from the sound booth. Dress in the wardrobe, pick up soup in the kitchen and serve the director in the green room. Duck or jump with the tray and you must refill it. The pastry key opens the way to the wedding cake. Get the whole crew into the laundry trolley. The host steers with **A/D**; anyone can tap **F** or click to drop cream. Let the hounds close in a little before spraying. Four impacts or getting caught ends the run. The chute is the finish.
* **The Last Post** — duck the striped boards, jump to the parallel train and inspect the red seal. Each player goes inside, finds the porter coat and shows a badge by standing still and holding **E** near the patrolling dining inspector. Walk upright; don't draw attention. Creep into compartment B, take the key at the desk and open the mail vault. Return to the roof, cross the wire and enter the postmark with **1–3**. Pick the inspector's pocket and uncouple the engine before the tunnel.

**Shift + Space** coils and launches a longer, flatter pounce in the direction of movement. Start a little back from the ledge. The ordinary jump reaches higher. **Q** also shows real room layouts and patrol positions indoors. Three arrests across the crew end a job. Falling or a low signal sends the affected player back to cover. A wrong stamp clears the entered sequence. All three negatives earn an alternate epilogue and six extra seconds. A clean run with all three wins S. Personal bests are per case and browser. For simultaneous play use the same release; the network version has changed. Night Shift uses the blackout and trained abilities rather than the old gadget rack. Ginger can recover a near miss with **E**, Tux can scout with **R**, and Roxie can double jump after training.

## After Hours · alternate ruleset

**Lantern Row.** Start on the rainy street by the rear doors of the delivery van. Pick up milk and find Vesper, the mint dot west of the truck. Use E near the seller to purchase training. Each bottle credits the whole crew individually; solo milk and purchases persist per agent in this browser when local storage is permitted. Multiplayer progression lasts for the room, including restarts. Cheese is for score. The top-level mode button can instead start the earlier Classic interior game without this chapter, the linked circuits or bosses. The host chooses the ruleset.

| Agent | 3 milk | 5 milk |
| --- | --- | --- |
| Roxie | Afterstep: jump again in midair | Velvet soles: quieter movement |
| Agent Tux | Glasswing: R to pilot a scout for up to 12 seconds, WASD to fly, R to recall. Hide your body first. | Hot splice: halve the hacking time |
| Ginger | Climbing claws: hold E against exterior facades and ledges | Deadbolt: shutters last 24 seconds instead of 12 |

**Approach.** You need no purchases to finish. Plan by the van, launch, then climb the marked ladder with E. Jump from the roof to the awning and then to the exchange. Wait for the searchlight to pass. Align with the brass high wire and jump onto it; balance is automatic. Move along it and jump again before you run off the end. Cross via the vent stack, then press E at the illuminated skylight. Your vote picks the rooftop connection and the interior landing. Q shows a dotted course. Falling costs you the climb. A full searchlight alert sends you back to the first roof and breaks your ghost bonus.

**Inside.** Crouch on all fours in ink-blue pools of shadow. Darkness reduces detection distance but will not save you at point-blank range. Stand still and hold E to splice a terminal; exposure interrupts it and the signal attracts guards. C places a temporary shutter between you and the closest visible patrol (or ahead if there is none). It blocks sight and sends patrols around it. You can slip through. In co-op a *different* cat must simultaneously hold E at the cyan line near the first gate, and again at Security. In solo both requirements disappear, including after a disconnect.

**The vault.** The Listener hears sustained upright footsteps in its brass circle. In the mansion, wait for the Don to look away and hold E while crouched by each ledger. Freeze low when watched. Move next to him and lift his key during his turn. In the mill, jump as a pressure ring purges, then hold E on landing to close the valve. Repeat on the opposite ring. Once the boss is beaten and all spies have entered the building, take the prize and exit west. Cross the original loading doors to return to the street, then gather at the van and press E. Keep the host tab active. Esc offers separate sound and music settings.

## Inside the two contracts

Both locations now span 64 × 76 metres outside the truck. The camera follows the center of the spy’s back and lifts over nearby crates. In ducts it switches to an eye-level view. Look for an outer staircase in each zone: every one leads to a bonus pickup and an overview of the floor. In the mansion vault, jump between suspended galleries. In the factory, follow the upper deck behind the canister to descend near the west exit.

**Co-op:** share this build with everyone. Its room codes use a separate namespace so that players on the previous floor plans cannot join a mismatched map.

## Planning

1. Choose an agent. For co-op the host shares the four-letter code shown in the lobby. Friends open their own copy and join before departure. Use a private channel for the code.
2. Use **Tab** to pick exactly three gadgets. Deselect to free a slot. The default loadout is playable on either mission without a grappling claw.
3. Each player presses **E** near the van (the table in Classic). The host chooses a contract. Vote using the pins or route cards, then **Ready up**. Everyone must be ready. A tie goes to the host’s vote. Changing the contract clears all votes.
4. The host presses **Launch**. Follow the gold bearing and use **Q** to check the live plan. Gold marks active goals, green means an open door, coral a closed one. The local radar turns with your camera, the full plan stays north-up.

| Approach | Gain | Cost |
| --- | --- | --- |
| Bathroom window / sewer · ×1.10 | Enter beyond most of the yard patrol | Double footstep noise and wet tracks for 180 seconds; extra rats |
| Garage / loading dock · ×1.35 | Breach the service passage and use the side security entrance | Double laser and press count; helmets resist frontal distractions |
| Rooftop skylight · ×1.25 | High vantage and an overhead duct | Noisy rusted grates and aerial searchlights |

**Grand Dairy Mansion.** Breach the gallery, fetch the Master Brass Key in the Head Butler’s quarters and unlock Security. Match the four live input symbols to the sockets in the east wing. The completed circuit opens the underground creamery with the Golden Cream Bowl.

**Industrial Mega-Creamery.** Enter the vats floor. Use the east stairs and crawl through the overhead duct to the Generator Room for the High-Voltage Fuse. Insert it, then trip the two relays in opposite wings. These work sequentially in solo or simultaneously with friends. Take the central stairs to the suspended Platinum Cream Canister.

Once the prize is gone, the central gate closes. Follow the west exits, dodge machinery and return to the truck. No one gets left behind. A free agent inside closes the doors with E once everyone is aboard.

## Controls

| Input | Action |
| --- | --- |
| WASD, mouse | Run relative to the camera and look. Click the scene to capture the mouse; arrows or right-drag also work. |
| Shift or Ctrl | Sneak. Hold it to enter a duct and crawl slowly. Look down over a grate. Freeze when a guard looks up. |
| Space | Jump low sweeps and vault crates. Crouch under high sweeps. Wait for warned presses to retract. |
| E / hold E | Interact / pick the front lock of the Pound for two seconds to free a teammate. |
| Q | Show or hide the live floor plan. Play continues. |
| Tab | Gadget rack in the truck. E beside the rack also works. |
| 1–3, then left click or F | Use the selected gadget at the reticle. On the wiring panel use 1–4 or click a socket. |
| M | Toggle your microphone in co-op. Loud speech can attract guards and rats. |
| Esc | Close a panel or open settings. Only solo pauses. |

The eight gadget choices are the sleep dart, box, laser pointer, yarn bomb, cream canister, EMP hairball, squeaky mouse and grappling claw. The sleep effect requires a calm bulldog approached from the rear; a failed attempt triggers pursuit. A moving box gives you away. EMP temporarily cuts nearby electronic hazards, not mechanical presses or locked objective doors. The high decks, their pipes and upper vent entrances are grapple points.

**Capture.** Stop the needle in green with Space. A miss jams your lock, so a friend must rescue you. All players caged together ends a co-op run; a solo player has a 12-second last chance. The host controls restart.

**Score.** Main loot 1,000, each cheese or milk 200, no captures 500, plus ten points per remaining second on the extraction clock. The route multiplier applies to the whole sum. S starts at 2,900, A at 2,200 and B at 1,550.

## Network & privacy

The host owns simulation, AI and outcomes at a fixed 60 Hz. Peers exchange input and snapshots at a target 20 Hz and interpolate remote actors. Keep the host tab active. PeerJS Cloud brokers the initial connection; no custom gameplay server is needed. Internet and compatible WebRTC connectivity are required for co-op. Direct connections may reveal network addresses. Use trusted peers. Restrictive networks may require a relay.

**Dialogue** defaults to Finnish; switch to English or Off in Esc → Dialogue. The interface remains in English. The game embeds 35 lines in each language: [Piper Harri](https://huggingface.co/rhasspy/piper-voices/tree/main/fi/fi_FI/harri/medium) with character-specific pitch shifts for Finnish and [Kokoro](https://huggingface.co/hexgrad/Kokoro-82M) voices for English. The soloist’s wordless aria is synthesized separately with Web Audio. No speech models, background TTS service or microphone are needed to play the lines.

**Player voice chat** is opt-in. The mic stream goes to crew members using WebRTC, and a loudness value goes to gameplay. There is no game-side voice recording. M or leaving the room stops your microphone. Muting effects is separate. Use headphones and a secure context such as localhost or HTTPS for voice.

## Development

`maps.js` defines both sites. `campaign.js` handles voting, gates, hazards, wiring and scoring. `gameLogic.js`, `security.js` and `gadgets.js` advance world state. Scene generation is separate from movement, camera, shaders, voice and Foley. `main.js` connects the game to browser input. See [QA.md](QA.md) for reproduction steps and verification scope.
