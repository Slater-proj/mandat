/** Node has no storage for a page: an empty one, so that any file of the client can be loaded by a test. */
if (typeof (globalThis as { localStorage?: unknown }).localStorage === 'undefined')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    writable: true,
    value: { getItem: () => null, setItem: () => {}, removeItem: () => {} },
  });
