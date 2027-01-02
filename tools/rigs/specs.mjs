/** Writes the figures of the machines for Blender: the models are drawn from the very numbers the physics uses. */
import { writeFileSync } from 'node:fs';
import { CABS, FEET, RAMS, TILT } from '../../packages/client/src/drive/links.ts';
import { GEARS, HITCHES, SPECS } from '../../packages/client/src/drive/specs.ts';

writeFileSync(process.argv[2], JSON.stringify({ SPECS, GEARS, HITCHES, RAMS, TILT, FEET, CABS }));
