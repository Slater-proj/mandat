# WIP agent `nature` (delete this file before the final report)

State: reading done, NO game code written yet. Nothing broken: the branch compiles exactly like cae003d (build run once, OK).
Order asked: 1 people of living things, 2 legends, 3 review of nature; commit after each part; report as in the kit's BRIEF.md.

## What exists (read)
- Sawmill `lumber` (works.ts productionDaily): cuts random grown trees in radius 9, 22 wood each; mode 1 = clear cut (tree 0), others leave tree 1. governor.tuneBuildings picks the mode (eco > 45: 2).
- flora.ts growth/seeds/ash; habitat.ts blocks of 4x4 (food, tree, human...); fauna.ts herds, genes (shy, wary), `shoot()`, `tell()`, `eco.rare` protects rare species; journeys.ts migrations and salmon; beasts.ts census and causes of death.
- Hunting: policy `hunting`, act `hunt` (mind.ts outdoors + hobby 'chasse'), dossier `hunt` (files.ts), client view/chase.ts (hunter, rifle, dog, muzzle), menagerie.ts (animals one by one, flight distance PACES[k][2], pets, farm cattle).
- Missing: seasons/quotas/permits, wardens, poachers, accidents, crop damage, fishing, observers, attacks on cattle and compensation, rescue, learned fear, gardeners, forest choices per area, erosion, illegal logging, legends.
- Roadworks (roadworks.ts, `c.roadworks`, `c.mended`, fx 'mend', view.paving/gangs) is the model for the gardeners. Budget lines are in city.ts budget(). Options in shared/wild.ts OPTIONS (group Nature). God: god.ts miracle + POWERS in shared/society.ts. UI: ui/life.tsx Nature (tabs), ui/sky.tsx Environment.
- Trees: view.ts sow/plant/stems/trunk by sector, WOODS species, leaf material; streams.ts ribbon; flora.ts (client) HERBS.

## Decisions
- New shared file `nature.ts`: forest plans, park upkeep levels, hunting rules, legends (all texts). New server files: `forestry.ts`, `gardens.ts`, `hunting.ts` (seasons, quota, wardens, poachers, accidents, crops, cattle, rescue, fear), `legends.ts`. New client files: `view/loggers.ts`, `view/gardeners.ts`, `view/wilds.ts` (fishers, observers, shepherds, hides), `view/legends.ts`, `ui/nature.tsx` (tab beside 'Vie sauvage').
- Saved data in upgrade21.ts, Nature section only: per town forest plan, green level, hunt rules/quota/taken, tallies; world fields (fear per species or block, legends: last one, next day, traces) in FIELDS; layers in LAYERS: `wood` (forest plan per cell, stumps/replanted) and `lawn` (grass height). Never change `v`.
- Commands: one `wild` command (forest plan of an area or town, upkeep level, hunting rules), used through apply() by governor (own small function, persona eco/tradition/honest) and deputies.
- Daily functions go in REGION job 2 (after floraDaily/faunaDaily) and TOWN job 2; no scan of residents or cells per tick; only w.rng. Legends draw nothing from the rng on days without them if possible.
- Legends: option `legends` (group Nature, 0 = off), mean about one per 3-4 in-game years for the region, never the same twice in a row, place found by real conditions (snow and height, forest density, lake size, night, fog). God power to provoke one. No effect on winning.
- Balance to keep honest: thinning < clear cut in immediate wood, clear cut costs slides/floods/habitat/opinion; hunting ban raises boar, crop damage, collisions; neglected lawns save money, gain biodiversity, cost some opinion.

## Remaining: everything
1. Part 1 server + tests, governor, dto, UI, then 3D and pictures; sim --years 2 on seeds 7, 42, 3; tick cost (kit/tick.sh).
2. Part 2 legends + tests + pictures.
3. Part 3: pictures by season/zoom/quality (first script: scratchpad/nature/a.mjs on world ville5, only lists herds, places and towns), list of defects, fixes, triangle budgets.
4. Biome, typecheck, own tests, re-read the diff, final report through SubagentHandback.
