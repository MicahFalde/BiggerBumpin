// Names and choices shared by the laptop, the phones and the tub builder. Indexes are what travels over the wire.
// Two sets, one per ride (TT.RIDES in sim.js); the phone page loads this file alone, so it must stand on its own.
(function (g) {
  const TT = g.TT = g.TT || {};
  TT.DRIVERS = [ // the cars; none of them is a real one
    { id: 'kitsune', name: 'Kitsune', what: 'wedge with a long sloping back' },
    { id: 'bento', name: 'Bento', what: 'tall little van' },
    { id: 'onigiri', name: 'Onigiri', what: 'round hatchback' },
    { id: 'ronin', name: 'Ronin', what: 'long bonnet with a blower through it' },
    { id: 'tanuki', name: 'Tanuki', what: 'square saloon, low and wide' },
    { id: 'raijin', name: 'Raijin', what: 'engine in the middle, cabin far forward' },
    { id: 'wasabi', name: 'Wasabi', what: 'open two-seater' },
    { id: 'yokai', name: 'Yokai', what: 'estate with a long roof' }
  ];
  // paint = {a: base colour, b: trim colour, p: pattern, f: wing}
  TT.COLORS = ['#e4572e', '#2a7de1', '#f2b632', '#2f9e5b', '#e86fa4', '#7b4b2a', '#f4f1e6', '#173a40', '#8fd3e8', '#9b2d3a'];
  TT.PATTERNS = ['Plain', 'Stripes', 'Two-tone', 'Flames', 'Checks', 'Bolts'];
  TT.FLAGS = ['No wing', 'Lip', 'Low wing', 'Big wing', 'Twin deck', 'Roof lights'];
  const CARS = { drivers: [...TT.DRIVERS], patterns: [...TT.PATTERNS], flags: [...TT.FLAGS] };
  const BUMPER = {
    drivers: [
      { id: 'pinch', name: 'Pinch', what: 'hermit crab with a teapot for a shell' },
      { id: 'moss', name: 'Old Moss', what: 'sleepy sea turtle in a knitted scarf' },
      { id: 'dottie', name: 'Dottie', what: 'pufferfish who inflates when hit' },
      { id: 'reggie', name: 'Reggie', what: 'pelican with a full beak' },
      { id: 'inka', name: 'Inka', what: 'cuttlefish whose skin pattern changes with speed' },
      { id: 'barnaby', name: 'Barnaby', what: 'walrus with a brass whistle' },
      { id: 'skip', name: 'Skip', what: 'mudskipper in a rain hat' },
      { id: 'marlow', name: 'Marlow', what: 'sea otter juggling a clam' }
    ],
    patterns: ['Plain', 'Stripes', 'Bands', 'Scallops', 'Checks', 'Spots'],
    flags: ['None', 'Pennant', 'Windsock', 'Fish kite', 'Pinwheel', 'Lantern']
  };
  // Filled in place: ui.js, pad.js and both model builders took their arrays at load and never re-read them.
  TT.useCatalog = function (id) {
    const s = id === 'bumper' ? BUMPER : CARS;
    TT.DRIVERS.splice(0, TT.DRIVERS.length, ...s.drivers);
    TT.PATTERNS.splice(0, TT.PATTERNS.length, ...s.patterns);
    TT.FLAGS.splice(0, TT.FLAGS.length, ...s.flags);
  };
})(typeof globalThis !== 'undefined' ? globalThis : this);
