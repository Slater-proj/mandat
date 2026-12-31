/** A background thread has no page: the few things the game reads from it while loading get an empty answer. */
const g = globalThis as { localStorage?: unknown };
g.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {} };

export {};
