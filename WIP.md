# WIP agent `cab` (delete this file before the final report)

State: reading done (all of drive/*, pilot, site, rigs, shop, fighter, squad, field, ui/pilot; partly arms, scenery). NO code changed yet, no picture of the present state taken yet.
Next reads: view.ts (openSite, jolt, dress), scenery.ts from l.420 (grass, `site()`), chase/life/wheel users of `pilot`, css `.pads/.pilot`, server side `lead`/`earth`, shared `LEAD`, `toSteps`.

## What is false or missing today
- Gravity 3.4 cells/s2; at human scale 1 cell = 10 m (eye .172), real value is .98: clods, stones, trees fall 3.5x too fast = toy look.
- Speeds: excavator 18 km/h, dozer 25, roller 27 (real 5.5 / 11 / 12); display multiplies by an arbitrary 0.5.
- Machine = point with a heading: no mass, no traction per track/wheel, no tipping, no engine rpm/gears/fuel/temperature, no counter-rotation, 4 orders only (go, turn, lift, tip). Arm tip is moved directly (reach/drop), bucket not controllable, no breakout force on the machine. `guard` stops the bucket from digging deep.
- Math.random inside digger.ts (not deterministic).
- Soil: no swelling, no compaction state (only `loose`), layers = one depth scalar, same everywhere; no sand/clay/rock mechanics; sinkage does not depend on weight; grass not crushed permanently.
- Plants: any tree falls at any force; no trunk diameter, no bending/breaking, no root plate.
- Soldier: hitscan bullets, no penetration/ricochet, no lean/vault/swim/slide, one weapon, no bandage, smoke, binoculars, melee, orders to the squad; no sound delay.
- No gamepad, no per-machine help, no comfort options; phone = 4 arrows.
- Missing machines: articulated wheel loader, farm tractor + implements, grader, crane, felling head.

## Decisions
- SI units in physics (1 cell = 10 m), g = 9.81. New pure files in drive/: `body.ts` (6-DOF rigid body, contact points, sequential impulses with friction clamp: unconditionally stable, 240 Hz substeps, parked machines sleep), `engine.ts` (diesel torque curve, governor, turbo lag, stall, fuel, coolant), `hydraulics` (pump flow = displacement x rpm, power limit, shared flow, relief pressure; joint rate = Q/V, torque max = p*V; closed form creep when stalled), `machine.ts` (specs + tools), `controls.ts` (pure data: axes per machine -> keys, gamepad, touch, help labels).
- Tool force = specific cutting resistance (loose 10-20 kPa, topsoil 40, sand 30, clay 120, gravel 100, rock 800+: breaker/ripper only) x section, opposite to tooth speed, reaction applied to the body: lifts/drags the machine. Belt/wheel speed is a state with inertia, slip = belt - ground.
- Sinkage by pressure (Bekker) -> ruts, rolling resistance, stuck in mud; multi-pass compaction.
- Soil: add `fluff` (swelling: topsoil 1.2, clay 1.3, sand 1.12, gravel 1.15, rock 1.5); conserve BANK volume; compaction by weight/roller reduces fluff; strata per place from `tone` scalar: 0 topsoil, .4 clay, .65 sand, .85 gravel, 1 rock, repose/cohesion from a table along tone. `rise()` sends settled (bank) volume, so the roller is useful.
- Trampled/cut grass packed in `marks.r` (print + 4 x trample), grass shader reads it.
- Trees: diameter from height, M = 50e6*pi*d^3/32, root plate ~0.6 M less when wet; force from the machine at its contact height; fall = rod pendulum 1.5 g/L sin.
- Controls: ZQSD drive, arrows = main tool, X (or Shift held) switches the excavator left hand to travel; ISO/SAE option; R/F and T/G independent tracks; Space brake, P parking brake, A/E secondary axes. Gamepad: sticks = joysticks, triggers/bumpers = tracks. Phone: two virtual joysticks + row of buttons.
- Attachments: bucket sizes, breaker, grapple, felling head; tractor: plough, harrow, mower, trailer.
- Soldier: server decides hits via `lead`; ballistics, cover, squad orders through existing commands.

## Order
pictures of today -> earth + tests -> machines (body/engine/hydraulics/tests, then rigs) -> plants -> soldier -> interface (help, options, gamepad, touch) -> final report (brief). Commit after each.
