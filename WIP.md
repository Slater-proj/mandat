# WIP agent `civic` (delete this file before the final report)

State: reading done for the war side, NO game code written yet; everything compiles as on cae003d. No process running.
Read: CLAUDE.md, BRIEF, upgrade21, army, battle, war, tactics, wargame, lead, world, engine (half), commands, protocol (half),
command.tsx, troops, field, squad, life.units/badges, view (orders, buildings), drill.ts, helpers, war/wargame tests.
Still to read: catalog.ts, mind.ts decide(), build.ts window attributes (`w`), poses.ts, places where `b.on` is computed (city.ts);
for features 2 and 3: marvels (shared + sim), regime, debate, council, politics, heritage, treaties, crises, ages.fall, civic.tsx.

## 1. Garrison: decisions
- New files: shared/garrison.ts (rooms, height, material per building), sim/garrison.ts, client view/garrison.ts, test garrison.test.ts.
- Unit gets `hold` (building id, 0), `dug` (sandbags 0..1), `cut` (hours cut off). Migration in civicV21: loop on d.units.
- Orders `enter` (target) and `leave`; move/attack/patrol also leave. `UnitOrder.hq` marks orders given by headquarters.
- Who: inf, rocket, eng. Where: solid finished buildings, not burning; own ones, or enemy ones in war, reached on foot. Peace: own public
  buildings only. Capacity about n*(1+0.15*floors), 1 to 6 squads. Enemy inside: entering is an assault (close fight, inf/eng strong).
- Damage taken x0.45 wood, 0.35 brick, 0.25 concrete, sandbags x0.8 after 2 h; fear halved; range + up to 1.2 cells with height; rockets on a
  roof better against air. A direct shot also hurts the building (about half of `batter`). Collapse: heavy losses, survivors outside
  (hook in World.wreck); plain removal: they walk out. Fire forces them out; engineers smoke (fear up); cut off > 30 h: weaker, then surrender.
- Residents: on entry whoever is inside flees (memory, opinion through shift()); decide() in mind.ts takes a bunker/public building instead
  of a held home, no work in a held workplace (war only, direct scan of units, no cache, so that reloads stay exact).
- General: every LOOK in tactics.command, through apply(): defenders near the hall (radius 8, 25 to 70 % of foot depending on enemy
  artillery), attackers within 4.5 cells of the enemy hall during a siege; leave if hp < 30, fire, enemy gone, endWar. Counter: guns and tanks
  batter the held building, infantry assaults at ratio > 1.8. Player's HQ units: public buildings only.
- wargame.ts: Pawn gets cover, still and a shared roof hp; home posture counts nooks near the hall. survey() inputs UNCHANGED.
  Check with `npm run manoeuvres -- --exam` before/after, wargame.test speed limit (< 3 yards).
- lead.ts: a led unit steps out first. UnitDTO: `b` (building) and sandbags level.
- Client: facade slots from the real triangles of the building (chunk K.from ranges or group geometry); soldiers at windows with legs folded
  back inside the wall, on flat roofs behind sandbags, bags at the door, shutters, team flag, muzzle flashes; badge above, building sheet
  says who holds it with a leave button; right-click / tap on a building = enter; key G.
- Later link: constitution article on property makes the requisition of homes cost compensation.
## 2. Speeches and constitution: shared/charter.ts, sim/charter.ts, ui/charter.tsx, view of the square; fields in CivicCity. Not designed in detail.
## 3. Marvel stealing: sim/plunder.ts (site, crates, convoy, rebuild), world-level list so a marvel in transit still counts as existing. Not designed.

## Remaining
Everything: tests first, code, NPC, UI, 3D, pictures, sim on seeds 7/42/3, commit per feature, final report as in BRIEF.
