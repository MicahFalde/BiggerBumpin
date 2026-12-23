# Arena screenshots in real Chrome: PORT=8811 python test/arenas_shots.py [arena ...] -> test/shots/arena_<id>_<n>.png
# For each arena: Overboard (open rim) at the countdown and mid-round, then a closed-rim match. Reports errors and fps.
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
PT = os.environ.get('PORT', '8811'); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S = os.path.join(R, 'test', 'shots'); os.makedirs(S, exist_ok=True)
IDS = sys.argv[1:] or ['carousel', 'market', 'lighthouse', 'boatyard', 'plaza']
srv = subprocess.Popen(['node', 'server.js'], cwd=R, env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL); time.sleep(1); errs = []
START = '''([a, m]) => { if (!TT.modes.shut) TT.mode({ id: 'shut', name: 'shut', teams: false, openEdge: false, init() {}, step() {} });
  TT.game.start({ arena: a, mode: m, seats: Array.from({ length: 8 }, (_, i) => ({ name: 'Bot', bot: i % 3, driver: i, tub: null })) }); }'''
FPS = 'new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})'
try:
  with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
    g = b.new_page(viewport={'width': 1366, 'height': 768}); g.on('console', lambda m: m.type == 'error' and errs.append(m.text)); g.on('pageerror', lambda e: errs.append(str(e)))
    g.goto('http://localhost:' + PT); time.sleep(1.5)
    for a in IDS:
      g.evaluate(START, [a, 'overboard']); time.sleep(1.2); g.screenshot(path=f'{S}/arena_{a}_1.png')
      time.sleep(7); g.screenshot(path=f'{S}/arena_{a}_2.png'); fps = g.evaluate(FPS)
      g.evaluate(START, [a, 'shut']); time.sleep(6); g.screenshot(path=f'{S}/arena_{a}_3.png')
      print(a, 'fps', fps, 'errors', errs[-3:] if errs else 'none', flush=True)
    b.close()
finally:
  srv.kill()
