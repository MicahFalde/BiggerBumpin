# Does anything pile up from match to match? Loads many maps in one page and reads what the renderer still holds. PORT=8883 python test/leak.py [loads]
import os,sys,time,subprocess
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8883'); N=int((sys.argv[1:] or ['24'])[0]); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); rows=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--js-flags=--expose-gc','--enable-precise-memory-info']); g=b.new_page(viewport={'width':960,'height':540}); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(.5); g.evaluate('TT.game.stop()')
    ids=g.evaluate('Object.keys(TT.arenas)')
    for i in range(N):
      m=g.evaluate("([a,s])=>{const w=TT.createWorld({mode:'hill',arena:a,seed:2,seats:Array.from({length:8},()=>({bot:1}))}),v=TT.game.view;v.load(w);for(let k=0;k<20;k++)v.update(w,1/60);v.render();gc();const r=v.r||v.renderer,q=r.info;return [q.memory.geometries,q.memory.textures,q.programs.length,Math.round(performance.memory.usedJSHeapSize/1e6)]}",[ids[i%len(ids)],i]); rows.append(m)
      if i%6==5: print(i+1,'geometries, textures, programs, MB',m,flush=True)
    a,z=rows[5],rows[-1]; grow=[(z[k]-a[k])/(N-6) for k in range(4)]; bad=grow[0]>3 or grow[1]>.6 or grow[2]>1 or grow[3]>1.5; print('per map',[round(x,2) for x in grow],'LEAKS' if bad else 'steady'); sys.exit(1 if bad else 0)
finally: srv.kill()
