import test from 'node:test';
import assert from 'node:assert/strict';
import { readdir } from 'node:fs/promises';

// Some game modules select a problem or language from browser globals at import time.
globalThis.location = new URL('http://localhost/play.html');
globalThis.localStorage = { getItem: () => null, setItem: () => {}, removeItem: () => {} };
const { gameLoaders } = await import('../game-loaders.js');
const { problemCatalog } = await import('../catalog.js');

test('every registered game imports and has a ready catalog entry', async () => {
  for (const [number, load] of gameLoaders) {
    const game = await load();
    assert.equal(typeof game.mount, 'function', 'missing mount for #' + number);
    assert.ok(problemCatalog.some(p => p.number === number && p.status === 'ready'),
      'missing ready catalog entry for #' + number);
  }
});

test('all standalone core modules import', async () => {
  const files = (await readdir(new URL('../games/', import.meta.url))).filter(f => f.endsWith('-core.js'));
  for (const file of files) {
    const core = await import('../games/' + file);
    assert.ok(Object.keys(core).length > 0, 'empty module ' + file);
  }
});
