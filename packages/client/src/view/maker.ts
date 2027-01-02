/** Background thread that draws buildings: see `workshop.ts`, which asks for them. */
import './barepage.ts';
import { make, pave } from './make.ts';
import { pack } from './parcelled.ts';
import { snug } from './snug.ts';

const self = globalThis as unknown as {
  onmessage: (e: { data: string }) => void;
  postMessage: (o: unknown, l: ArrayBufferLike[]) => void;
};
self.onmessage = ({ data: k }) => {
  try {
    const g = make(k);
    pave(g, +k.split(':')[3]);
    const [o, l] = pack(snug(g));
    self.postMessage({ k, o }, l);
  } catch (e) {
    // The picture draws it itself, and shows what went wrong.
    self.postMessage({ k, e: String(e) }, []);
  }
};
