// The ice rinks, for the puck and ball games only. Same plan as simple.js (72 by 39) and the same map(); mouth: half the goal mouth, wider than on the other maps because a rink has nothing else to aim round; paint: which markings views/rinks.js draws.
(function (g) {
  const S = g.TT.shapes, { box, L, W, oval, melt, flip } = S, map = m => S.map(Object.assign(m, { mat: 'ice', only: ['hockey', 'ball'], mouth: 12 }));
  map({ id: 'centerice', name: 'Center Ice', floor: 0xf4f9fc, wall: 0xf4f6f7, paint: 'pro', shape: box(L, W, 12) });
  map({ id: 'pondhockey', name: 'Pond Hockey', floor: 0xbfe0ea, wall: 0xf1f6f8, paint: 'pond', area: flip(melt(6, oval(-15, 1, 20.8, 17.6), oval(2, 1.9, 19, 17.4), oval(15, -1, 20.8, 17.8)), true) });
  map({ id: 'nightrink', name: 'Night Rink', floor: 0x1d3a6b, wall: 0x27d3f0, paint: 'neon', shape: box(L, W, 9), bumps: [[11, 9.5, 1.5], [-11, 9.5, 1.5], [11, -9.5, 1.5], [-11, -9.5, 1.5]] });
})(typeof globalThis !== 'undefined' ? globalThis : this);
