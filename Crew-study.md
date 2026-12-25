# Could people and AI crew the runabout together?

I asked whether several players, human or AI, could crew the runabout together in the browser explorer, each working controls that sit on the cockpit geometry. The answer is yes. People have built the human half many times, and the code here is closer to it than I expected. I'm not pursuing it for now. This study records what I found on 25 December 2026 so the work can start later without repeating it.

Nothing here was built, run or rendered. The readers worked on my development tree. I then had every cited line rechecked against commit `f7b209e`, which this branch is based on, so line numbers refer to that commit. The links open the current file. If a file has changed since, read the cited lines with `git show f7b209e:<path>`. On-screen sizes are arithmetic from constants in the source. The prior art comes from public pages that I link and summarise in my own words. No outside file is included.

## Summary

- **It has been done for people.** Crewed bridge rooms have run in schools since 1990, networked bridge simulators since 2010 and a VR one since 2017. I found no published case of language-model agents crewing one.
- **The tests already step the flight code without a browser.** They are written to drive it in Node with a fixed timestep and made-up key presses, so one process could own a shared ship.
- **Two things in the code stand in the way.** There is no command layer, since the simulation reads raw key codes. One `phase` variable also holds both the ship and the body of the visitor, the one person using the page, so a second person can't board.
- **Pressing single controls from the pilot seat probably fails.** By arithmetic, a 52 x 36 mm key seen from the pilot's eye is about 25 x 9 px on a 1280 x 800 screen. A face-on panel view is the likely answer.
- **The design I would build** declares each control once, binds it to a rectangle on a named console surface, and lets a person's press and an agent's message produce the same event.
- **The first step changes no source.** A probe on the existing page measures the console from the seat and settles the pressing question before any code is written.

## How I studied it

I had three readers go through the flight, cockpit and page code, and three researchers check prior art on the public web. Two designs were then drafted from opposite angles, and a reviewer tried to break both.

- **Code.** The reviewer re-read the cited lines for each of the 107 statements the designs made about the code. 101 were confirmed, 6 were partly right and none were wrong. The six were incomplete, not false, and the sections below use the corrected versions. The reviewer had no shell, so nothing was executed. The one cited file nobody opened is the Blender master.
- **Prior art.** The reviewer rechecked the eight claims the designs leaned on most. Five held. Two were partly right, because neither X-Plane nor Microsoft Flight Simulator sends every click through a command. One, the absence of language-model bridge crews, can't be verified.
- **This document.** Three more reviewers then checked it. One compared every cited line with the commit. One compared the text with the study results. One loaded 20 of the 29 outside links and checked the figures I quote from them.

## Has this been done before

Yes. The designs fall into three styles: a flat console per seat, controls you walk to inside a ship, and hands on a panel.

| Game or venue | Year | Where the controls are | AI crew or outside control |
| --- | --- | --- | --- |
| [School bridge rooms in Utah](https://en.wikipedia.org/wiki/Christa_McAuliffe_Space_Education_Center) | 1990 on | Built rooms with one computer per station. A staff flight director runs the mission. | The station software is now the open-source Thorium. |
| [Artemis Spaceship Bridge Simulator](https://en.wikipedia.org/wiki/Artemis:_Spaceship_Bridge_Simulator) | 2010 | A flat console per station and a shared main screen. The captain has no console. | Closed source. Players have documented the network protocol. |
| [EmptyEpsilon](https://github.com/daid/EmptyEpsilon) | Mid-2010s | Flat consoles. One machine hosts and each station is a client. | Open source. An optional web server reads and sets ship values and runs scripts. |
| [Thorium](https://github.com/Thorium-Sim/thorium) | 2017 on | Every station is a browser page served by one host. | Open source. Hardware panels and room lighting use the same interface as the crew screens. |
| [Starship Horizons](https://starshiphorizons.com/pedia/Web_API) | Early access | Browser consoles served by a host application. | A web interface for session state and named commands. |
| [Space Nerds in Space](https://github.com/smcameron/space-nerds-in-space) | Ongoing | Console screens on Linux. | Open source, with mission scripting. |
| [Star Trek: Bridge Crew](https://en.wikipedia.org/wiki/Star_Trek:_Bridge_Crew) | 2017 | VR. Four seats with touch panels pressed by tracked hands. A flat-screen mode came later. | AI crew fill the empty seats. |
| [PULSAR: Lost Colony](https://store.steampowered.com/app/252870/PULSAR_Lost_Colony/) | 2015, 1.0 in 2021 | First person inside the ship. Five roles and an optional VR mode. | AI crew take the unfilled roles. |
| [Void Crew](https://en.wikipedia.org/wiki/Void_Crew) | 2023, 1.0 in 2024 | Avatars move through the ship to the helm, turrets and power cells. | None documented. |
| [Barotrauma](https://en.wikipedia.org/wiki/Barotrauma_(video_game)) | 2019, 1.0 in 2023 | A 2D cutaway. Characters walk to the navigation terminal, reactor and guns. | AI crew take orders. A third-party mod passes typed orders to them through a language model. |
| [Sea of Thieves](https://en.wikipedia.org/wiki/Sea_of_Thieves) | 2018 | Fully in the world: wheel, sails, capstan and cannons are separate objects. | None. |
| [Spaceteam](https://en.wikipedia.org/wiki/Spaceteam) | 2012 | A flat panel on each phone. The instruction for your control appears on someone else's screen. | None. |
| [Objects in Space](https://www.player2.net.au/2019/02/objects-in-space-launches-this-march/) | 2019 | Console screens modelled on submarine stations. | Accepts home-built hardware controllers. |

What I didn't confirm in this table:

- EmptyEpsilon's first-release year and Starship Horizons' release year.
- Whether Bridge Crew is on sale today. That its AI take every seat but the captain's comes from reviews.
- Whether an outside program may send Starship Horizons' commands.
- Space Nerds in Space's typed and spoken commands to the ship's computer. I saw them only in search summaries.
- That Objects in Space is single-player, which is from memory, and its serial protocol for home-built panels, which the linked page doesn't describe.
- The Barotrauma mod. I have no link for it.

Theme-park cockpits and a few other crewed games turned up only in search summaries, so I left them out.

**What the AI crew do in those games.** The publisher of Bridge Crew [describes](https://news.ubisoft.com/en-us/article/4hhQ3BF4aA2ic5PdrnwDPn/how-star-trek-bridge-crew-uses-ai-to-crew-your-ship-on-solo-missions) crew that take orders from a menu, with a voice front end that resolves to the same orders. In every game I found with AI crew, the player directs the AI through a fixed order list. I infer that none of them presses the panel geometry. No source I read says how the crew actuate a station, in Bridge Crew or in the others.

### Clickable cockpits in flight simulators

The flight simulators are the closest match for the mechanism I want. They share one shape, although only DCS sends every click through it. A control is a named part of the cockpit model, and a table binds that name to a typed control and a command or input event.

- **DCS World** keys each clickable to a connector name in the cockpit model, as [one open module's table](https://github.com/heclak/community-a4e-c/blob/master/A-4E-C/Cockpit/Scripts/clickabledata.lua) shows. A click becomes a device, command and value, and the animation follows the resulting state. A [third-party tool's guide](https://opiopan.github.io/fsmapper/guide/dcs) documents an outside script issuing that same triple and reading switch positions back. These are community sources, not the vendor's.
- **Microsoft Flight Simulator** declares an interaction by pointing a template at a node and its animation in the model. The template creates a named input event, per the [SDK page](https://docs.flightsimulator.com/msfs2024/retail/content-configuration/models/modelbehaviors/usingbehaviours/interactions/creating-cockpit-interactions/index.md). The page doesn't say every click goes through one.
- **X-Plane** tags the cockpit mesh with manipulators that say what the part is, such as a knob with detents, and lets the simulator choose the mouse or hand behaviour. Its developers [recommend commands](https://developer.x-plane.com/2018/01/manipulators-and-vr-part-1-from-mouse-to-mechanism/) over writing state directly, but still allow controls that write state.

The lessons that carry over:

- **The control vocabulary is small.** Momentary button, two or three position toggle, rotary selector, continuous knob or axis, lever, and a two-axis stick cover nearly everything.
- **Describe the mechanism, not the gesture.** A control declared as "a selector with three detents" works for a mouse, a finger and a script. One declared as "drag left" works for none of them equally.
- **Bind controls to commands.** Keyboard, panel, hardware and script then pass through one validated path, so interlocks are enforced once.
- **Drive lamps and animation from state.** A switch moved by a crewmate or a script then looks the same to everyone.
- **Hover is free and commit is explicit.** Accidental activation is a repeated complaint in the sources I read, and dangerous controls get a guard.
- **Size by angle.** [Meta's guidance](https://developers.meta.com/horizon/design/hands-ui-best-practices/) gives 22 mm targets with 12 mm gaps for direct touch at 42 to 46 cm, and 2.5 to 3 degrees of visual angle in general. [Microsoft's](https://learn.microsoft.com/windows/mixed-reality/interactable-object) gives 2 degrees for touch and 1 degree for a ray. The hit volume may be larger than the visible part.
- **A browser has two proven routes.** Give each control its own mesh with pointer events, or draw the whole panel to a texture and turn the ray hit into a 2D position, as the three.js [InteractiveGroup](https://threejs.org/docs/pages/InteractiveGroup.html) does. I found no open-source browser cockpit with a full set of working switches.

### AI players

- **Typed commands over structured state work.** [Voyager](https://arxiv.org/abs/2305.16291) writes programs against a bot interface in Minecraft, [TextStarCraft II](https://arxiv.org/abs/2312.11865) picks macro actions from a fixed list while unit control stays scripted, and [language-model pilots in Kerbal Space Program](https://arxiv.org/abs/2404.00413) answered in roughly 0.5 to 1.0 s per call.
- **Pixels in and keys out still fail at real-time play.** In [VideoGameBench](https://arxiv.org/abs/2505.18134) the best model tested in 2025 completed 0.48 percent of the benchmark, and 1.6 percent of its Lite setting, where the game pauses to wait for the model. I didn't check results for models current in late 2026.
- **Slow thinking is reconciled in four ways.** Pause the world, batch and queue actions, split a fast scripted layer from a slow reasoning layer as the [hierarchical Overcooked agent](https://arxiv.org/abs/2312.15224) does, or run a fixed-tick simulation that never waits for the model. A bridge shared with people can't pause, so I take the last two as the ones that apply here. That is my inference.
- **Coordination by chat is a measured weak point.** In [MineCollab](https://arxiv.org/abs/2504.17950) success fell from about 90 percent to under 30 percent going from two to five agents, and by up to 15 percent when agents had to communicate detailed plans. The first figure comes from tasks with contention for shared resources, so it is evidence about crew size as well as chat.
- **Partners matter.** Agents trained only with copies of themselves did well together and badly with human-like partners in [Overcooked-AI](https://arxiv.org/abs/1910.05789).

**The gap.** I found no published case of language-model agents sitting at the stations of a bridge simulator. The nearest work is the Kerbal pilots, the Barotrauma mod in the table, and a [hobby submarine bridge simulator](https://github.com/Polymythic/LLMsubmarineBridgeSimulator) in which, by its own description, models command the opposing fleet through structured intents while people crew the stations. I didn't run it. This is absence of evidence from a handful of searches. Forums and private projects weren't searchable.

## What the code has today

### Flight

- **State is private to one function.** Position, velocity, attitude, phase and the recorded trail live inside `flight()` ([flight.js:67-76](explorer/src/flight.js#L67-L76)). The outside sees read-only getters and no setter, snapshot or restore ([flight.js:272-295](explorer/src/flight.js#L272-L295)).
- **There is no throttle.** Thrust is a target speed of 52 m/s, or 185 m/s with Shift held ([flight.js:165](explorer/src/flight.js#L165)).
- **Input is raw key codes.** A shared set of key codes ([main.js:38](explorer/src/main.js#L38)) goes straight into the flight update, which looks the codes up by name ([flight.js:162-177](explorer/src/flight.js#L162-L177), [flight.js:202-206](explorer/src/flight.js#L202-L206)). The mouse changes heading, pitch and bank directly ([flight.js:151-161](explorer/src/flight.js#L151-L161)).
- **Actions are numbered slots.** Slot 0 launches in one phase, docks in another and takes control in a third ([flight.js:127-142](explorer/src/flight.js#L127-L142)). Slot 0 is what I call the primary action below.
- **One phase holds two things.** The phases run foot, sit, ready, depart, then either fly, return, dock or circuit, dock, then ready, stand, foot. The circuit is an automatic 35 s lap of the station, and taking control during it switches to fly. The visitor's body and the ship's activity share that one variable ([flight.js:72](explorer/src/flight.js#L72)).
- **One controller serves three ships.** The walker, the first-person walking controller in `walk.js`, makes one flight controller and points it at whichever ship is boarded ([walk.js:165-170](explorer/src/walk.js#L165-L170), [flight.js:94-107](explorer/src/flight.js#L94-L107)).
- **The timestep is variable.** It comes from the browser frame and is clamped to 75 ms ([main.js:674](explorer/src/main.js#L674)).
- **The simulation only steps when something moves.** The frame loop updates only while keys are held or the ship is under way, so nothing advances in the ready phase or on foot ([main.js:693](explorer/src/main.js#L693), [walk.js:462](explorer/src/walk.js#L462)). It also skips while the tab is hidden ([main.js:685](explorer/src/main.js#L685) for the guided tour, [main.js:695](explorer/src/main.js#L695) for keyboard flight). There is no tick counter.
- **The tests step it headless.** They build the station and walker in Node ([flight.test.js:14-29](explorer/tests/flight.test.js#L14-L29)) and fly with a fixed step and made-up key sets ([flight.test.js:135-154](explorer/tests/flight.test.js#L135-L154)). A search of the flight code found no clock or random source.
- **Collision knows only the station.** A 14.6 m sphere is swept against the station's static triangles inside a 5200 m bound ([flight-space.js:55-67](explorer/src/flight-space.js#L55-L67)). There are no moving bodies.
- **A scripted pilot already exists.** The guided tour flies the ship through the same calls the keyboard reaches ([tour.js:371-382](explorer/src/tour.js#L371-L382)), and the frame loop hands the frame to it in place of the keyboard ([main.js:684-692](explorer/src/main.js#L684-L692)).

### Cockpit

The cabin is generated by [helm.js](explorer/src/helm.js). Its comment says the four-seat layout and the pedestal follow the cutaways, and that screen content, controls and seat dimensions are reconstructions ([helm.js:216-217](explorer/src/helm.js#L216-L217)).

| Part | Name in the generator | Position in ship metres | Wired today |
| --- | --- | --- | --- |
| Forward consoles | `Port flight console`, `Starboard flight console` | x ±0.815, z -9.850 | Port only, as one press region |
| Side stations | `Port side station`, `Starboard side station` | x ±2.17, z -7.743, depth scaled by 0.62 | No |
| Forward chairs | `Main flight chair` | x ±0.870, z -8.497 | Port only |
| Side chairs | `Side flight chair` | x ±1.555, z -7.681 | No |
| Pedestal | `Flight pedestal` | Centreline, z -8.95 | No |
| Pilot eye | Constant in [runabout.js:12](explorer/src/runabout.js#L12) | -0.87, 1.24, -8.52 | Yes |

- **Every switch is its own box when generated.** A forward console deck has two rows of 13 keys, each about 52 x 36 mm, and one pad ([helm.js:91-97](explorer/src/helm.js#L91-L97), [helm.js:152-157](explorer/src/helm.js#L152-L157)). Only the port deck and its pad carry their own names, `Pilot flight controls` and `Pilot controls activation pad`. The other three decks share the name `Flight console displays`, and no key has a name. By my count there are about 180 key-like boxes in the cabin.
- **They are merged before display.** The cabin is batched per material ([runabout.js:223](explorer/src/runabout.js#L223)), so no key, chair or console can be identified from a ray hit by name.
- **The one press is a box test.** `hit()` turns the hit point into ship coordinates and tests two fixed boxes, the port chair and the port console, and returns true or false ([flight.js:266-271](explorer/src/flight.js#L266-L271)). A click anywhere on the port console means the primary action ([main.js:484](explorer/src/main.js#L484)).
- **The turbolift panels already do more.** They return a different slot for each button row from the hit height ([express.js:266-285](explorer/src/express.js#L266-L285)). That is the pattern to copy.
- **The pilot's keys are hidden.** A live 1184 x 576 px canvas sits on a 1.188 x 0.578 m plane named `Flight instruments` over the port console ([instruments.js:7-18](explorer/src/instruments.js#L7-L18)). It draws a phase word, a plan map, three readouts and a 14-cell progress bar along its lower edge. By arithmetic it covers both key rows and the pad. The plane is not created in Node.
- **Only the port forward seat can be used.** There is one eye point, a sit zone that stops short of the starboard chair ([hangar-layout.js:37-40](explorer/src/hangar-layout.js#L37-L40)), and a walking barrier between the front seats.
- **There are no ship systems.** A search found no weapons, shields, sensors, power or damage state. The other displays are static decoration.

### Page and build

- **One offline file.** The builder bundles each page into a single HTML file ([build.mjs:41-55](explorer/build.mjs#L41-L55)). A search of the page source found no network or storage call.
- **The checks enforce that.** The browser checks load the page with the network off and fail on any request ([offline.mjs:13-17](explorer/qa/offline.mjs#L13-L17), [flight.mjs:12-16](explorer/qa/flight.mjs#L12-L16)). They launch whatever Chrome is installed. Only the automation package is pinned.
- **Both root pages are pinned by hash.** Any change to shared source changes the bytes of the distributed `Explore.html`. A change to the cabin modules, such as `helm.js` or `runabout.js`, also changes `Runabout.html` ([SHA256SUMS](SHA256SUMS)).
- **An outside driver already exists.** The flight check is written to pilot a full launch and return through page buttons and keys, and to read the on-screen labels back ([flight.mjs](explorer/qa/flight.mjs)). I didn't run it.
- **There is a house style for opt-in hooks.** The exterior calls a global callback only if a test defined it before load ([runabout-exterior.js:141-147](explorer/src/runabout-exterior.js#L141-L147)). A crew hook could follow the same rule and stay inert otherwise.
- **A page opened from disk can't host a session.** A page can't listen for connections, and I'd treat tab-to-tab messaging from a file origin as unreliable until tested. This is inference.

## The number that decides the panel

The near half of the port console, from its near edge to the centre of the instrument plane, is 1.07 to 1.32 m from the pilot's eye and seen at 25 to 30 degrees to its surface. The key rows sit at about 1.15 m and about 30 degrees, and both rows of this table are worked there. The walk camera has a 71 degree vertical field of view, or 82 degrees when the window is narrower than 0.8 wide to high ([walk.js:171](explorer/src/walk.js#L171), [walk.js:454](explorer/src/walk.js#L454)).

| Control | Angle | Size at 1280 x 800 |
| --- | --- | --- |
| Existing key, 52 x 36 mm | About 2.5 x 0.9 degrees | About 25 x 9 px |
| Larger cell, 60 x 40 mm | About 3.0 x 1.0 degrees | About 29 x 10 px |

On a 390 x 844 phone the wider field of view makes the existing key about 22 x 8 px.

The 22 mm and 12 mm figures in the guidance are for touch at arm's length. Past 0.8 m the same guidance asks for 2.5 to 3 degrees, which at this distance and tilt means a control about 120 mm deep. Enlarged hit volumes would make a 9 px label hittable but not readable, so people would fall back to the page buttons and the panel would become decoration.

On the panel's own canvas the picture is different. One pixel is about one millimetre, so a 60 x 40 mm cell is 60 x 40 px. That is why I'd make a face-on panel view the place where people press, and keep the seat view for looking outside.

## Two designs I compared

**One control bus.** Every control is a typed record bound to a key the generator already makes. The ship core accepts only events of the form seat, control, value. A person makes the event by pressing the key, and an agent makes the same event by naming the control. One process owns the ship.

**Strict embodiment.** An AI crew member gets only what a person gets: a rendered view from its seat and a pointer to press with. It has no control names and no state beyond what the instruments show.

| | One control bus | Strict embodiment |
| --- | --- | --- |
| What a control is | A named key in the generator, with a padded hit volume | A rectangle on a named console surface, painted with a label and state |
| What an agent sees | The control list and structured state for its station | Frames from its seat and of its panel |
| How an agent acts | Names a control and a value | Points and presses at pixel coordinates |
| Who owns the ship | A Node process, with browsers and agents as clients | The browser page that holds the graphics context |
| Strongest part | One validated input path with typed rejections | The painted panel and the rule that the autopilot lives on it |
| Weakest part | Agents never touch the geometry, so the binding constrains people only | A render, an encode and a vision call for every agent decision |

What the reviewer found:

- **Both designs assumed seat-view pressing works.** The arithmetic above says it probably doesn't, and step 0 measures it. The second design had quietly conceded this by pressing in a panel frame.
- **Both left the ship welded to the page's one visitor.** While the ship is engaged, the walker hands it the camera, turning, actions and updates. A second occupant can't enter, and an agent-flown ship would take over the host's camera wherever they stand.
- **The bus design's snapshot was too thin.** It left out velocity, the recorded trail and the flag that decides whether departure ends in the circuit, so restoring and stepping couldn't equal stepping without a break.
- **The bus design's single event was not the whole input.** The tour calls the slot numbers directly, Escape docks, and mouse steering is a relative movement that none of its control kinds represented.
- **The bus design gave agents a shortcut.** An agent could set half a turn of heading in one event where a person needed 36 presses at 5 degrees a press. Its state record also listed pitch and bank, which the panel doesn't show.
- **The embodied design's fallback was dangerous.** It kept the rule that a click anywhere on the console means the primary action. In flight that action is dock, so a press that missed a control by a few pixels would end the sortie.
- **The embodied design didn't fit a model's pace.** Each press needed two vision calls. By the reviewer's estimate, setting a heading by tapping the moving map would land 15 to 20 degrees off after a 3 s delay at cruise speed.
- **Hosted play would dull manual flight.** By the reviewer's estimate, a mouse movement in the bus design would take roughly 130 to 230 ms to show, where today it is immediate.
- **Crew rules were missing in both.** Neither said which ship is crewed, what happens to someone standing in the cabin at launch, or how the conn changes hands. By the conn I mean control of the ship's flight path.

## The design I would build

The bus design's spine, with the embodied design's panel and its split of occupant from ship.

1. **One manifest and one dispatch.** Each control is declared once as plain data. People, keys, page buttons, the tour and agents all produce the same seat-scoped event, and the ship core accepts nothing else. Rejections carry a reason: no seat, not the owner, disabled, out of range, cooling down or stale. The dispatch keeps its own step counter and a small always-on tick in crew mode, so timeouts and the stale check advance while the ship sits ready.
2. **Controls are rectangles on named console surfaces.** Where the generator has keys, the rectangles are generated from the key positions, so each control traces to a named deck plus a row and index. On the port console the live canvas is the surface, so labels and hit regions come from one table.
3. **A face-on panel view is where people press.** The seat view stays for looking outside.
4. **Occupant and ship are split before any second seat or host.** Each occupant gets its own record for eye point, head look and view. The ship keeps one phase and gains a way to step without a visitor.
5. **Slow players fly by setpoints.** Heading, speed and hold are latched controls on the panel. People get an absolute entry too, such as a compass ring, so an agent has no one-step shortcut.
6. **Agents get the same information as people.** The manifest is their list of actions, and they see exactly the labels and lit states the panel paints. A pixel-and-pointer agent is kept only as a test of whether the panel is legible.
7. **Transport comes in stages.** In-process first, then an opt-in hook reached by the browser automation the checks already use, then a local helper process with a separate crew page. `Explore.html` stays a file you double-click.
8. **The console fallback goes in flight.** A press that misses every control does nothing while flying, and dock needs an arm and a commit.

### A control declaration

This is a sketch of the data, not working code, and the coordinates are illustrative. The part names exist in the generator today.

```js
{
  id: 'helm.thrust',
  station: 'helm',
  kind: 'selector',
  label: 'THRUST',
  part: ['Danube runabout cockpit furnishings', 'Port flight console', 'Pilot flight controls'],
  surface: 'Flight instruments',
  rect: [690, 486, 444, 64],            // canvas px, about 1 px per mm; overlaps today's progress bar
  values: [{ label: 'STOP', value: 0 }, { label: 'CRUISE', value: 52 }, { label: 'BOOST', value: 185 }],
  command: 'setThrust',
  when: { phase: ['fly'] },
  reads: 'setpoint.thrust',
  guard: false
}
```

An event is `{ seat, control, value, issuer, basis }`, where `basis` is the tick the player decided on. The answer is `{ ok: true, tick }` or `{ ok: false, reason }`. A press based on a tick whose state has since changed is refused as stale.

Rules a test should enforce on the table: every control has a painted label and a painted state, no control overlaps a display region, sizes meet the angle rule in the view where they are pressed, and anything that can't be undone has a guard.

### How a slow player flies

- **Scripted phases are single presses.** Launch, circuit, return and dock already run without input, so a whole sortie is a few presses with long automatic stretches between them.
- **Free flight uses latched setpoints.** The player sets heading and thrust and switches to hold. A small executor inside the ship core turns the setpoints into the same intent the keys produce, on every tick.
- **Doing nothing is safe.** With no input the ship eases to a stop, and the collision sweep already halts it at the clearance limit and raises the blocked flag ([flight.js:173-174](explorer/src/flight.js#L173-L174)).
- **Open space forgives delay.** At cruise the ship covers 52 m in each second of thinking, against a 5200 m bound. Close work near the hull would want a slower setting.

### Crew rules to write into the manifest

- One crewable ship in a session.
- Launch waits while anyone aboard is unseated.
- Seats lock outside the ready phase, as standing already does.
- One occupant per seat, and each control has one owning station.
- Only the seat holding the conn has a live stick. The conn moves by release or by timeout, never by grabbing.
- A seat's keyboard counts only for that seat, so one person's stray key can't cancel another's autopilot.
- A stalled player's seat is freed by a timeout owned by the runner that connects a model to a seat, not by the model.
- Every accepted and refused event is logged with its tick and issuer, and crew status is drawn from that state.

### Who owns the ship

One process owns ship state and is the only code that changes it. In solo play that is the page, and the dispatch is a function call. In crewed play a local helper imports the same modules the tests use, steps at a fixed rate and serves snapshots. Browsers and agents are clients. Because only the host simulates, differences in arithmetic between machines stop mattering.

The host needs two records. One is the full state for restore and replay, including velocity and the recorded trail. The other is a lighter picture for drawing, which adds the bay letter, progress and status label that the getters return today. The seat holding the conn predicts its own motion locally so manual flight still feels immediate.

The helper binds to the local machine only. Claiming a seat needs a per-session key, every write needs that seat's token, and the helper checks the request's host name so another site can't read it. It has no endpoint that runs scripts.

The fixed rate is open. One design proposed 30 steps a second and the other 60. I haven't timed building the station and stepping it in Node outside the test suite.

### Stations

Nothing in this project says which console holds which role, so this mapping is conjecture until I decide it.

| Station | Seat and surface | First controls |
| --- | --- | --- |
| Helm | Port forward seat and console | Launch, circuit, take control, dock, stand, thrust, heading, hold, all stop |
| Pedestal | Shared by the two forward seats | Which seat has the conn, autopilot disengage |
| Operations | Starboard forward seat and console | Navigation target, forward range readout, orders board |
| Engineering | One side station | A power split that caps the helm's speed |
| Tactical | The other side station | Nothing until targets exist |

The forward range readout has to sweep the ship's 14.6 m sphere. The existing centre ray can show clear air where the ship would be blocked.

## Order of work

Each step is small enough to show working alone. Steps 0 to 10 use scripted players only.

| Step | What it does | What it proves | Touches |
| --- | --- | --- | --- |
| 0 | Seat press probe on the existing page, as specified in [Picking this up](#picking-this-up). Also time building the station and 1,000 flight steps at 1/30 s in Node. | Whether single controls can be pressed from the seat at all, and whether a Node host is practical. | Nothing. Outputs go under `.scratch/`. |
| 1 | Named commands and an intent object under today's inputs. | Input separates from simulation with no change in behaviour. Every existing flight test passes untouched. | `flight.js`, tests |
| 2 | Control table and geometry trace, as data and a Node test. | Controls bind to named console surfaces and survive batching, and one test ties the instrument plane, the deck and the key positions together. | `helm.js`, `instruments.js` to export the plane's size and placement as data, a new table, tests |
| 3 | Split occupant from ship. Keep a compatible `phase` getter, because `tests/fleet.test.js` pins `sit` and `stand` as its values. | One ship can be viewed from two seats and stepped without a visitor. | `flight.js`, `walk.js`, tests |
| 4 | Face-on panel view with labelled controls for the solo visitor. Drop the console fallback in flight and guard dock. | A person can sit, launch, fly the circuit and dock by pressing labelled controls. | `flight.js`, `instruments.js`, `walk.js`, `main.js` |
| 5 | Seats, observation and the opt-in hook. A scripted player at one action per second flies a sortie by control id. | An agent path gives the same state changes as the human path, with typed refusals. | A new crew module, one guarded hook, a new check |
| 6 | Setpoints, hold and an absolute heading entry. | A one-action-per-second player flies a chosen leg and docks. With a 3 s stall on every call the ship ends stopped and clear. | `flight.js`, the table, `instruments.js` |
| 7 | Second station, the conn and the crew rules. | A mixed crew in one process, with refusals for the wrong seat. | The table, crew module, `hangar-layout.js`, `runabout.js` |
| 8 | Host state, drawing snapshot, fixed step and a local helper. | Two clients share one ship with no browser hosting it, and a client without the session key is refused. | `flight.js`, a new host script |
| 9 | A separate crew page as a third build output. | Two browser tabs and one scripted client operate one ship, while `Explore.html` opened from disk still makes no request. | `build.mjs`, a new client module, a new browser check |
| 10 | First system that makes stations need each other: power caps speed. | A second seat has a job the pilot can't do alone. | New systems state |
| 11 | Attach a language model to a seat. | Whether real model delay is survivable, and where chatter hurts. | A runner outside the page |
| 12 | Optional. Named anchors in a scratch copy of the Blender master. | A control can be found by name in the model. | `studio/`, a new accepted baseline |

What depends on what:

- Step 4 needs step 2's table. Steps 5 and 7 need step 3.
- Step 8 needs the Node timing from step 0. If Node is too slow, the host becomes a headless browser page and the hidden-tab skip has to go.
- Step 9 needs its own browser check, because the offline check covers only the two existing pages and a crew page can't pass it.
- Step 12 needs a listing of the Blender master's cockpit objects.
- Steps 2 and 7 touch the cabin modules, so they change the bytes of both pinned root pages.

Step 4 changes the pilot's console visibly, and its lower edge needs rearranging. By arithmetic the second key row and the pad fall on the progress bar, and the first row clips the map.

Weapons are a separate project. They need targets, and collision only knows the static station.

## Decisions that are mine

- **What counts as physical.** Pressing from the seat, or a face-on view that still maps to the console geometry.
- **Rearranging the pilot's instrument.** Either the live canvas carries labelled controls, or it shrinks to expose the physical keys. Both change a shipped asset.
- **Which console is which role**, and the control layout. Any mapping is a reconstruction and should be labelled so in public material.
- **The standard for AI crew.** The same information as a person, or the same eyes and pointer. And whether agents may send a setpoint a person can't enter in one action.
- **A local helper process and a second page.** The project's promise is unzip and double-click.
- **Whether the opt-in hook may live inside `Explore.html`.**
- **Publication.** Any change to shared source alters the hash-pinned root pages. Regenerating root files and checksums stays with me.
- **Whether and when to attach a language model.** It sends project state or rendered frames to an outside service and costs money.
- **Whether a seated click that misses every control stops meaning the primary action.**
- **Named anchors in the Blender master.** The verifier rejects any object added under the ship hierarchy ([verify.py:108-112](studio/danube/verify.py#L108-L112), [verify.py:132-133](studio/danube/verify.py#L132-L133)), and `Danube.blend` is hash-pinned. This needs a new accepted baseline, with the Blender and browser changes made together.
- **One shared ship or several.** Several means one flight controller for each ship before anything else.
- **Crew rules that are taste.** Who may take the conn, whether launch waits for everyone, how long before a seat is freed, and whether crew may change stations in flight.
- **Whether weapons belong to this effort.**

## What I haven't verified

- No test, build or browser check was run for this study.
- Every on-screen size is arithmetic from source constants. Step 0 replaces it with a measurement.
- The reviewer's delay and error estimates are not rechecked.
- I didn't open the Blender master. Whether it holds a named object for each console is unknown.
- I haven't timed the station build or the flight step in Node at an interactive rate.
- Whether a page opened from disk can reach a local socket, or message another tab, in the installed Chrome that the checks launch. The checks don't pin a browser version, so record the version with the result.
- The cost of drawing a second seat's view, and of more live console canvases across three ships.
- Whether any current model can read the panel and press it from pixels.
- The readers opened about 20 of the 440 source modules. "No network call", "no clock" and "no ship systems" rest on searches, not on reading every module.
- Most outside pages were read through a summarising fetch, not word for word.
- The prior art has the gaps I listed under the table, and the search for AI-crewed bridges was shallow.

## Picking this up

Start with step 0. It needs no source change and settles the question that shapes everything after it. A fresh checkout has no installed packages and no built page, so install and build first.

```sh
cd explorer
npm ci --ignore-scripts --no-audit --no-fund
npm run build
npm test
node qa/offline.mjs
node qa/flight.mjs
node qa/flight.mjs --touch
```

These check the local build in `explorer/output/`. To probe the distributed root page instead, run `SHIP_HTML=../Explore.html node qa/flight.mjs`. The new probe script should take the page path the same way and write under `.scratch/`.

Then write one new script that does this:

1. Open the page offline at 1280 x 800 and at 390 x 844.
2. Reach the seat through the `Runabout 09` button (`#board`) and then `Helm A` (`[data-stop="22"]`), and sit by a click on the chair.
3. Capture the seat view in the ready and fly phases, with the page controls shown and hidden (the C key).
4. Measure the instrument plane on screen. Confirm the outline with a few clicks just inside and just outside it, and report where the page controls cover the panel.
5. Report the size of a 52 x 36 mm and a 60 x 40 mm cell scaled from that outline.
6. Launch and dock by clicks on the canvas, at no more than one click a second, and compare the label changes with the page-button route in `qa/flight.mjs`.

Each click inside the console in the ready phase launches, and a launch and return takes about a minute.

The cells pass if the short side is about 20 px or more and the page controls don't cover the panel on the phone. If they pass, begin at step 1. If they fail, do step 2's table and step 4's face-on view first, then steps 1 and 3.
