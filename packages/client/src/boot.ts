/**
 * First lines to run. The side of the map decides the size of hundreds of tables, so it is asked before anything else is
 * loaded; when the server opens a game of another size, the page simply starts again.
 */
import { resize } from '@mandat/shared';

const card = await fetch('/carte', { cache: 'no-store' })
  .then((r) => (r.ok ? r.json() : null))
  .catch(() => null);
if (card?.side) resize(card.side);
// Shown on the front page, before anybody signs in.
Object.assign(window, { carte: card });
await import('./main.tsx');
