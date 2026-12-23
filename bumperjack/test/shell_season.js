// Season logic in Node: cups resolve to real modes/arenas, points add up, podiums unlock, saves survive a broken store.
const fs = require('fs'), path = require('path'), assert = require('assert'), J = path.join(__dirname, '../public/js');
const mem = {}; globalThis.localStorage = { getItem: k => mem[k] || null, setItem: (k, v) => { mem[k] = v; } };
const load = f => require(path.join(J, f));
load('config.js'); load('catalog.js'); load('sim.js'); load('bots.js'); load('items.js');
for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(path.join(J, d)).sort()) load(d + '/' + f);
load('season.js');
const S = TT.season; S.reset();
assert.deepEqual(S.list('c'), [0, 1, 2, 3, 4]); assert(!S.isOpen(1));
assert.deepEqual(S._places([{ id: 3, value: 5 }, { id: 0, value: 5 }, { id: 1, value: 2 }]), { 3: 0, 0: 0, 1: 2 });
for (let c = 0; c < S.cups.length; c++) {
  assert(S.isOpen(c), 'cup open ' + c);
  S.start(c, { name: 'Me', driver: 2, tub: { a: 0, b: 1, p: 0, f: 0 }, src: 'k1' });
  let out; do {
    const m = S.match(); assert(TT.modes[m.mode] && TT.arenas[m.arena], 'resolves'); assert.equal(m.seats.length, 8);
    const w = TT.createWorld(Object.assign({ seed: 1 }, m)); assert(w);
    out = S.record([0, 1, 2, 3, 4, 5, 6, 7].map(id => ({ id, value: 8 - id })));
  } while (!out.done);
  assert.equal(out.result.place, 0); console.log('cup', c, S.cups[c].name, 'unlocked', JSON.stringify(out.result.unlocked));
}
assert.deepEqual(S.list('c'), [0, 1, 2, 3, 4, 5, 6, 7, 8, 9]); assert.equal(S.list('p').length, 6); assert.equal(S.list('f').length, 6);
globalThis.localStorage.getItem = () => '{broken'; delete require.cache[require.resolve(path.join(J, 'season.js'))]; load('season.js'); assert.deepEqual(TT.season.list('c'), [0, 1, 2, 3, 4]);
globalThis.localStorage = { getItem() { throw new Error('denied'); }, setItem() { throw new Error('denied'); } }; delete require.cache[require.resolve(path.join(J, 'season.js'))]; load('season.js'); TT.season.reset();
console.log('ok   season: 5 cups resolve, points, unlocks, broken storage');
