// The ice rinks, for the puck and ball games only. Same plan as simple.js (72 by 39) and the same map(); mouth: half the goal mouth, wider than on the other maps because a rink has nothing else to aim round; paint: which markings views/rinks.js draws.
(function (g) {
  const S = g.TT.shapes, { box, L, W, oval, melt, flip, any, less, rect, disc } = S, map = m => S.map(Object.assign(m, { mat: 'ice', only: ['hockey', 'ball'], mouth: 12 }));
  map({ id: 'centerice', name: 'Center Ice', floor: 0xf4f9fc, wall: 0xf4f6f7, paint: 'pro', shape: box(L, W, 12) });
  map({ id: 'pondhockey', name: 'Pond Hockey', floor: 0xbfe0ea, wall: 0xf1f6f8, paint: 'pond', area: flip(melt(6, oval(-15, 1, 20.8, 17.6), oval(2, 1.9, 19, 17.4), oval(15, -1, 20.8, 17.8)), true) });
  map({ id: 'nightrink', name: 'Night Rink', floor: 0x1d3a6b, wall: 0x27d3f0, paint: 'neon', shape: box(L, W, 9), bumps: [[11, 9.5, 1.5], [-11, 9.5, 1.5], [11, -9.5, 1.5], [-11, -9.5, 1.5]] });
  map({ id: 'roundhouse', name: 'Roundhouse', floor: 0xfaf6ee, wall: 0xf7f3ea, paint: 'pro', inks: [0xd9571c, 0x0f7d78, 0xf6c98a], area: oval(0, 0, 36, 19.5) }); // no corners: a puck sent along the boards comes all the way round
  map({ id: 'blackice', name: 'Black Ice', floor: 0x23262e, wall: 0xf2b632, paint: 'neon', inks: [0xffc233, 0xf4f1e6, 0xffc233], area: melt(6, oval(-17.5, 0, 18.5, 19.4), oval(17.5, 0, 18.5, 19.4), rect(0, 0, 12, 11, 2)) }); // pinched at the red line
  map({ id: 'snowfort', name: 'Snow Fort', floor: 0xcfe6f2, wall: 0xf5f9fb, paint: 'pond', area: less(rect(0, 0, L, W, 7), ...[[13, 9.4], [-13, 9.4], [13, -9.4], [-13, -9.4]].map(q => disc(...q, 2.6))) }); // four snowed-in islands to hide behind
})(typeof globalThis !== 'undefined' ? globalThis : this);
