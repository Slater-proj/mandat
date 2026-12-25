# WIP econ (delete this file before the final report)

State: reading done, NO game code written yet, tree identical to cae003d (compiles). Brief: scratchpad/kit/BRIEF.md.
Own folder: /tmp/claude-0/s/048598023636/scratchpad/econ. `grow.ts` bundled as `base.mjs` (= cae003d):
`node base.mjs <seed> <years> [save.json]` prints per town pop/money/net/mood/trust/buildings/sites/classes.
The baseline run was STOPPED for the pause: base.log is partial. Rerun it for seeds 42, 7, 3 over 4 years (background).

## Facts found (packages/server/src/sim)
- `addBuilding` sets `b.ready` = tick + `siteTicks(b)`: a site ends by the clock alone. `utilities()` (every 3 h) turns
  'En chantier' into on. Client: `rise.ts` step() reads DTO `till`/`long`; crane in `life.ts` "Building sites",
  builders in `view.ts` (~4154), `scaffold` in build.ts, sites redrawn by `rise()` in view.ts.
- Only public builds use materials: `consume(wood, stone)` in commands.ts 'build', min(160, 10*n*n) each. Growth uses none.
- `upgrade()` (files.ts) raises a level instantly, with no site, despite its comment. `improve()`/`restore()` set `ready`.
- `consume()` imports what is missing at once (SHARE 1.3 for wood/stone). `spot()`, `priceNow`, `cutOff` in economy.ts.
- Lorries: haulers.ts `lorriesHourly` (trip m:5, ids LORRY 2e8, `k` = load); `parcels()` carries shop goods in the abstract.
- Rubble: `clearRubble` in works.ts (90*n*n EUR after a few days), `w.ruins`. Recycler makes goods only.
- Classes: 5 (CLASSES in society.ts), `classOf` from money+wage (estate.ts), `c.classes` counted in `inequality()`.
  Homes `b.q` 0..3 from `gradeFor`; `upgrade` choice in city.ts `growth()`; families arrive in `family()`.
- Goods are only sold by `com` in productionDaily (min(n*1.4, stock.goods)).
- UI: building sheet = `Info` in ui/panels.tsx, `Evolve` in ui/evolve.tsx; map layers = LAYERS (panels.tsx) + `layer()` in dto.ts;
  pages in ui/nav.tsx SECTIONS. New fields go in the Economy section of upgrade21.ts.

## Decisions
1. Sites: new `shared/building.ts` (phases, needs by type/size/level/era) and `sim/sites.ts`. A site holds phase, delivered
   stock, firm and reason for waiting. When blocked, push `ready` back so `step()` freezes and the crane stops. Stock of the town
   first, else a world import that costs more and arrives after a delay: never a deadlock. Blockade: slow local salvage.
   Building firms: `w.builders` (FIELDS), modelled on haulers.ts (found/close/grow/bankrupt), yard = a real building, staff =
   residents, speciality, reputation, order book. Tender by command; NPC mayors through apply(). Own lorry id range,
   trips with `t` = site. Rubble carried away, sorted by the recycler.
2. Needs: new `shared/needs.ts` + `sim/needs.ts`: list per class over existing cover/goods/food/air, ladder gates `family()`,
   `gradeFor`, `upgrade` and departures; goods bought per class. Unlocked one at a time by population. Panel + layer.
3. Listing: `b.listed` flag, command `list`, guard in growth/upgrade/improve/bulldoze, grant, limit by population, plaque.

## Remaining
Everything: tests first, then code, feature by feature (1, 2, 3), one commit each; NPC use; UI and 3D; pictures;
balance against the baseline (within 10-15 % population, seeds 42/7/3); tick cost; final report by SubagentHandback.
