# Does the game page grow or fall over across many matches? Starts and ends matches in one page and watches memory.
import os, subprocess, time
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8816'); srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1366,'height':768})
    g.on('pageerror',lambda e:errs.append(str(e))); g.on('crash',lambda *_:errs.append('PAGE CRASHED')); g.on('console',lambda m:('context' in m.text.lower() or m.type=='error') and errs.append(m.text))
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); c=g.context.new_cdp_session(g)
    combos=g.evaluate("Object.values(TT.modes).flatMap(m=>Object.values(TT.arenas).filter(a=>TT.fits(m,a)).map(a=>[m.id,a.id]))")
    for n in range(48):
      m,a=combos[(n+int(os.environ.get("FROM","0")))%len(combos)]; g.evaluate("([m,a])=>TT.game.start({arena:a,mode:m,seats:Array.from({length:8},(_,i)=>({name:'Bot',bot:1,driver:i,tub:null}))})",[m,a]); time.sleep(.9)
      if n%8==7:
        c.send('HeapProfiler.collectGarbage'); i=g.evaluate("(()=>{const r=TT.game.view.renderer.info;return [Math.round(performance.memory.usedJSHeapSize/1e6),r.memory.geometries,r.memory.textures,r.programs.length]})()"); print(n+1,'matches: heap MB, geometries, textures, programs',i,flush=True)
    b.close()
finally: srv.kill()
print('errors',errs)
