# Each mode in real Chrome with 8 bots: screenshots in test/shots/modes_*.png, fps, page errors.  PORT=8812 python test/modes_play.py [mode ...]
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8812'); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=os.path.join(R,'test','shots'); os.makedirs(S,exist_ok=True)
RUNS=[('pearls','carousel'),('ball','carousel'),('ball','barge'),('paint','carousel'),('gull','carousel'),('overboard','carousel')]
want=sys.argv[1:]  # 'ball' or 'ball:market'
if want: RUNS=[tuple(a.split(':')) if ':' in a else r for a in want for r in (RUNS if ':' not in a else [None]) if ':' in a or r[0]==a]
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); errs=[]
FPS='new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<1500?requestAnimationFrame(f):r(n/1.5)})()})'
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1366,'height':768}); g.on('console',lambda m:m.type=='error' and errs.append(m.text)); g.on('pageerror',lambda e:errs.append(str(e)))
    g.goto('http://localhost:'+PT); time.sleep(.8)
    for mode,arena in RUNS:
      g.evaluate(f"TT.game.start({{arena:'{arena}',mode:'{mode}',seats:Array.from({{length:8}},(_,i)=>({{name:'B'+i,bot:i%3}}))}})")
      g.evaluate("document.querySelectorAll('body > *:not(canvas):not(script)').forEach(e=>e.style.visibility='hidden')"); time.sleep(3.4)
      for k,wait in enumerate([4,5] if len(RUNS)<7 else [5]):
        if mode=='gull':  # catch the strike ring
          g.wait_for_function("TT.game.w.m.gull && TT.game.w.m.gull.phase==='mark' && TT.game.w.m.gull.t<0.8",timeout=12000)
        else: time.sleep(wait)
        g.screenshot(path=f'{S}/modes_{mode}_{arena}_{k}.png')
      st=g.evaluate("(()=>{const w=TT.game.w;return {left:Math.round(w.m.left),scores:w.tubs.map(t=>w.mode.hud(w,t)),props:w.props.length}})()")
      print(mode,arena,'fps',round(g.evaluate(FPS)),st)
    print('errors',errs); b.close()
finally: srv.kill()
