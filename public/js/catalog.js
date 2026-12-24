// Names and choices shared by the laptop, the phones and the tub builder. Indexes are what travels over the wire.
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
})(typeof globalThis !== 'undefined' ? globalThis : this);
