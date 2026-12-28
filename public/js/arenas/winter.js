// The ice rinks, for the puck and ball games only. Same plan as simple.js (72 by 39) and the same map(); mouth: half the goal mouth, wider than on the other maps because a rink has nothing else to aim round; paint: which markings views/rinks.js draws.
(function (g) {
  const S = g.TT.shapes, { box, L, W, oval, melt, flip, any, less, rect, disc } = S, map = m => S.map(Object.assign(m, { mat: 'ice', only: ['hockey', 'ball'], mouth: 17 }));
  map({ id: 'centerice', name: 'Center Ice', floor: 0xf4f9fc, wall: 0xf4f6f7, paint: 'pro', shape: box(L, W, 12) });
  map({ id: 'pondhockey', name: 'Pond Hockey', floor: 0xbfe0ea, wall: 0xf1f6f8, paint: 'pond', area: flip(melt(6, oval(-15, 1, 20.8, 17.6), oval(2, 1.9, 19, 17.4), oval(15, -1, 20.8, 17.8)), true) });
  map({ id: 'nightrink', name: 'Night Rink', floor: 0x1d3a6b, wall: 0x27d3f0, paint: 'neon', shape: box(L, W, 9), bumps: [[11, 9.5, 1.5], [-11, 9.5, 1.5], [11, -9.5, 1.5], [-11, -9.5, 1.5]] });
  map({ id: 'roundhouse', name: 'Roundhouse', floor: 0xfaf6ee, wall: 0xf7f3ea, paint: 'pro', inks: [0xd9571c, 0x0f7d78, 0xf6c98a], area: oval(0, 0, 36, 19.5) }); // no corners: a puck sent along the boards comes all the way round
  map({ id: 'blackice', name: 'Black Ice', floor: 0x23262e, wall: 0xf2b632, paint: 'neon', inks: [0xffc233, 0xf4f1e6, 0xffc233], area: melt(6, oval(-17.5, 0, 18.5, 19.4), oval(17.5, 0, 18.5, 19.4), rect(0, 0, 12, 11, 2)) }); // pinched at the red line
  map({ id: 'snowfort', name: 'Snow Fort', floor: 0xcfe6f2, wall: 0xf5f9fb, paint: 'pond', area: less(rect(0, 0, L, W, 7), ...[[13, 9.4], [-13, 9.4], [13, -9.4], [-13, -9.4]].map(q => disc(...q, 2.6))) }); // four snowed-in islands to hide behind
  map({ id: 'crossice', name: 'Crossover', floor: 0xf2f8f4, wall: 0xf4f6f7, paint: 'pro', inks: [0x7a2fb0, 0x1f8a4c, 0xbfe3c4], area: any(rect(0, 0, L, 14.8, 6), rect(0, 0, 13, W, 4)) }); // wide in the middle, narrow at the nets
  map({ id: 'frozenriver', name: 'Frozen River', floor: 0xb4d8e6, wall: 0xf1f6f8, paint: 'pond', goal: [25.5, -5.5], area: melt(8, oval(-19, 5.5, 17, 13.6), oval(0, 0, 17, 12.6), oval(19, -5.5, 17, 13.6)) }); // the nets do not face each other
  map({ id: 'evergreen', name: 'Evergreen', floor: 0xc6e4e4, wall: 0xf5f9fb, paint: 'pond', mid: [0, 11.5], area: less(rect(0, 0, L, W, 14), disc(0, 0, 4.4)) }); // one big snowed-in tree on the center spot
  map({ id: 'starlight', name: 'Starlight', floor: 0x37245f, wall: 0xffd34d, paint: 'neon', inks: [0xffd34d, 0xff7ad9, 0x8f7bff], shape: [[-36, -7], [-25, -19.5], [25, -19.5], [36, -7], [36, 7], [25, 19.5], [-25, 19.5], [-36, 7]], bumps: [[0, 12, 2], [0, -12, 2]] }); // slanted corners bank shots at the net
})(typeof globalThis !== 'undefined' ? globalThis : this);
