# Headless check of public/js/audio.js: no page errors, voice cap holds, output peak stays under 1.
# Run: python test/shell_audio.py   (needs playwright + Chrome; no server, no ports)
import os, pathlib, tempfile, sys
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
AUDIO = (ROOT / 'public' / 'js' / 'audio.js').as_uri()
scratch = pathlib.Path(os.environ.get('TT_SCRATCH') or tempfile.gettempdir())
page_file = scratch / 'tt_audio_test.html'
page_file.write_text(f'<!DOCTYPE html><meta charset="utf-8"><script>window.TT={{}}</script><script src="{AUDIO}"></script>', encoding='utf-8')

JS = r'''async () => {
  const A = TT.audio, sleep = ms => new Promise(r => setTimeout(r, ms));
  let maxV = 0, maxPeak = 0; const watch = setInterval(() => { maxV = Math.max(maxV, A._voices()); maxPeak = Math.max(maxPeak, A._peak()); }, 5);
  const out = { before: (A.sfx('hit', {power: 1}), A._voices()) };
  A.music('menu'); A.start(); A.start(); await sleep(400);
  out.state0 = A._state();
  for (const m of ['match1', 'match2', 'match3', 'results', null]) { A.music(m); A.music(m); for (let u = 0; u <= 1; u += .25) { A.urgency(u); await sleep(150); } }
  A.music('match2'); A.urgency(1); await sleep(300);
  for (const n of A._names) { A.sfx(n, {power: .8, pan: -.5, item: 'x', n: 3}); await sleep(20); }
  for (let i = 0; i < 30; i++) { A.sfx('hit', {power: Math.random(), pan: Math.random() * 2 - 1}); await sleep(3); }
  for (const id of ['anchor', 'foghorn', 'kelp', 'bubble', 'soap', 'spring', 'zz9', 'mystery-box']) { A.sfx('item', {item: id}); await sleep(45); }
  const evs = ['hit','wall','fall','splash','land','drop','shake','go','roundEnd','over','ko','use','pick','pickup','got','get','goal','score','arena','pearl','spill','paint','swoop','mark','ballOut','boing','horn','launch','tangle','settle','sink','tear','spawn','puck','faceoff','sudden','nonsense'];
  for (const t of evs) A.event({t, power: 18, x: 10, item: 'kelp', what: 'reverse', n: 2, big: true, splat: true, id: -1, kind: 'pickup'});
  for (let i = 0; i < 40; i++) A.event({t: 'drop', x: i - 20});
  A.event({t: 'goal', own: true, x: -5});
  for (let i = 0; i < 40; i++) { A.event({t: 'puck', x: i - 20, power: i, by: i % 2 ? -1 : 2}); await sleep(2); }
  // Storm: 8 cars smashing everything at once for a second
  for (let k = 0; k < 50; k++) { for (const n of A._names) A.sfx(n, {power: 1, pan: 0, item: 'i' + k, n: k}); await sleep(20); }
  out.vol = (A.vol(.5), A.getVol()); out.muted = (A.mute(true), A.muted()); A.mute(false); A.vol(.8);
  await sleep(1500);
  clearInterval(watch);
  A.music(null); await sleep(800);
  Object.assign(out, { maxV, cap: A._cap, maxPeak, after: A._voices(), state: A._state(), tracks: A._tracks(), names: A._names });
  return out;
}'''

with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--autoplay-policy=no-user-gesture-required'])
    try:
        pg = b.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type in ('error', 'warning') and errs.append(m.type + ': ' + m.text))
        pg.goto(page_file.as_uri())
        r = pg.evaluate(JS)
    finally:
        b.close()
for k, v in r.items(): print(k, '=', v)
print('errors =', errs)
ok = not errs and r['maxV'] <= r['cap'] and r['before'] == 0 and r['maxPeak'] < 1 and not r['tracks']['bad'] and r['state0']['playing'] == ['menu']
need = {'puck', 'faceoff', 'sudden'}
ok = ok and need <= set(r['names'])
print('PASS' if ok else 'FAIL'); sys.exit(0 if ok else 1)
