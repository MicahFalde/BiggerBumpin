// Every game on every map, bots only, in slices side by side at low priority: node test/all.js [game,game] [slices at once]. Prints what failed and a total.
const { spawn } = require('child_process'), fs = require('fs'), os = require('os'), J = __dirname + '/../public/js/';
for (const f of ['config', 'catalog', 'sim', 'bots', 'items', 'saws']) require(J + f + '.js'); for (const d of ['arenas', 'modes']) for (const f of fs.readdirSync(J + d)) require(J + d + '/' + f);
const want = process.argv[2] && process.argv[2] !== 'all' ? process.argv[2].split(',') : Object.keys(TT.modes), wide = +(process.argv[3] || 5), q = [];
for (const m of want) { const a = Object.values(TT.arenas).filter(x => TT.fits(TT.modes[m], x)).map(x => x.id); for (let i = 0; i < a.length; i += 8) q.push([m, a.slice(i, i + 8).join(',')]); }
let live = 0, ok = 0; const bad = [], T = Date.now();
(function go() {
  while (live < wide && q.length) {
    const a = q.shift(); let o = ''; live++; const p = spawn('node', [__dirname + '/sim.test.js', ...a], { env: Object.assign({ HZ: '60' }, process.env) }); try { os.setPriority(p.pid, 10); } catch (e) { /* only politeness */ }
    p.stdout.on('data', d => (o += d)); p.stderr.on('data', d => (o += d));
    p.on('close', c => { live--; ok += (o.match(/^ok/gm) || []).length; const f = o.split('\n').filter(l => /^FAIL/.test(l)); bad.push(...f); if (c && !f.length) bad.push(a.join(' ') + ' stopped: ' + o.slice(-200)); if (!live && !q.length) { console.log(`ok ${ok}, bad ${bad.length}, ${Math.round((Date.now() - T) / 1000)}s`); bad.forEach(l => console.log(l)); process.exit(bad.length ? 1 : 0); } go(); });
  }
})();
