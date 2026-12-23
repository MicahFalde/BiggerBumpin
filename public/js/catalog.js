// Names and choices shared by the laptop, the phones and the tub builder. Indexes are what travels over the wire.
(function (g) {
  const TT = g.TT = g.TT || {};
  TT.DRIVERS = [
    { id: 'pinch', name: 'Pinch', what: 'hermit crab with a teapot for a shell' },
    { id: 'moss', name: 'Old Moss', what: 'sleepy sea turtle in a knitted scarf' },
    { id: 'dottie', name: 'Dottie', what: 'pufferfish who inflates when hit' },
    { id: 'reggie', name: 'Reggie', what: 'pelican with a full beak' },
    { id: 'inka', name: 'Inka', what: 'cuttlefish whose skin pattern changes with speed' },
    { id: 'barnaby', name: 'Barnaby', what: 'walrus with a brass whistle' },
    { id: 'skip', name: 'Skip', what: 'mudskipper in a rain hat' },
    { id: 'marlow', name: 'Marlow', what: 'sea otter juggling a clam' }
  ];
  // paint = {a: base colour, b: trim colour, p: pattern, f: flag}
  TT.COLORS = ['#e4572e', '#2a7de1', '#f2b632', '#2f9e5b', '#e86fa4', '#7b4b2a', '#f4f1e6', '#173a40', '#8fd3e8', '#9b2d3a'];
  TT.PATTERNS = ['Plain', 'Stripes', 'Bands', 'Scallops', 'Checks', 'Spots'];
  TT.FLAGS = ['None', 'Pennant', 'Windsock', 'Fish kite', 'Pinwheel', 'Lantern'];
})(typeof globalThis !== 'undefined' ? globalThis : this);
