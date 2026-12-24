// A worn controller: either bumper alone boosts, in every match. node test/bumpers.test.js
global.window = global; global.addEventListener = () => {}; global.document = { addEventListener() {}, hidden: false }; global.requestAnimationFrame = () => 0; global.setInterval = () => 0;
let g = null; Object.defineProperty(global, 'navigator', { value: { getGamepads: () => [g] }, configurable: true }); global.TT = {};
require('../public/js/input.js'); let bad = 0; const ok = (c, m) => { console.log((c ? 'ok   ' : 'FAIL ') + m); if (!c) bad++; };
const press = i => { g = { index: 0, id: 'pad', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({ length: 17 }, (_, k) => ({ pressed: k === i, value: k === i ? 1 : 0 })) }; const q = TT.input.pads()[0]; return TT.input.read(q ? q.src : 'g0'); };
for (const [i, n] of [[4, 'left bumper'], [5, 'right bumper'], [0, 'A']]) { const r = press(i); ok(r && r.boost && !r.item && !r.drift, n + ' boosts and does nothing else'); }
ok(!press(-1).boost, 'nothing held, no boost'); ok(press(2).item && !press(2).boost, 'X is the item'); process.exit(bad ? 1 : 0);
