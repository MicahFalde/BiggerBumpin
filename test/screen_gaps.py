# How long the game freezes when the screen changes, when button presses would be missed. PORT=8872 python test/screen_gaps.py [cpu slowdown]
import os,sys,time,subprocess
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8872'); SLOW=float(sys.argv[1]) if len(sys.argv)>1 else 1; srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); bad=0
PROF="""()=>{window.G0=[];let l=performance.now();(function f(){const n=performance.now();G0.push([n,n-l]);l=n;requestAnimationFrame(f)})();
 const wrap=(o,k,n)=>{const f=o[k];o[k]=function(){const a=performance.now(),r=f.apply(this,arguments);(window.T0=window.T0||[]).push([n,Math.round(performance.now()-a)]);return r}};wrap(TT.game.view,'load','view.load');wrap(TT.game.view,'render','render');wrap(TT.game,'start','start')}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1366,'height':768}); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.game.view'); time.sleep(2); g.evaluate(PROF)
    if SLOW>1: b.contexts[0].new_cdp_session(g).send('Emulation.setCPUThrottlingRate',{'rate':SLOW})
    def ch(name,js,wait=2.2):
      global bad
      g.evaluate('()=>{T0=[];G0.length=0}'); t=g.evaluate('performance.now()'); g.evaluate(js); time.sleep(wait); q=g.evaluate("()=>[G0.filter(x=>x[1]>60).map(x=>Math.round(x[1])),T0.filter(x=>x[1]>30)]"); w=max(q[0] or [0]); bad+=w>400; print(('ok  ' if w<=400 else 'SLOW'),name.ljust(22),'worst freeze',w,'ms',q[0][:8],q[1][:8])
    ch('home to cards',"TT.ui.go('join')"); g.keyboard.press('KeyE'); time.sleep(.3); ch('cards to pick',"TT.ui.go('pick')")
    for m in ('hockey','paint','pearls','hill'): ch('pick '+m,f"(()=>{{const b=document.querySelector('[data-f=to-game]');b&&b.click();document.querySelector('[data-f=m-{m}]').click()}})()"); ch('map for '+m,"(document.querySelector('.arenas .sel')||document.querySelector('.arenas .thin:nth-child(2)')).click()")
    for m in ('eye','pits','pinball'): ch('map '+m,f"(()=>{{const b=document.querySelector('[data-f=to-map]');b&&b.click();document.querySelector('[data-f=a-{m}]').click()}})()")
    ch('back to cards',"TT.ui.go('join')"); ch('cards to pick again',"TT.ui.go('pick')"); ch('start a match',"TT.game.start({arena:'slab',mode:'own',seats:Array.from({length:8},()=>({bot:1}))})"); ch('home again',"TT.ui.go('title')"); b.close()
finally: srv.kill()
sys.exit(1 if bad else 0)
