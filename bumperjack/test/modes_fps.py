# Frame rate per mode and arena, mode views on and off: PORT=8812 python test/modes_fps.py mode:arena ...
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8812'); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1)
FPS='new Promise(r=>{let n=0,t=performance.now();(function f(){n++;performance.now()-t<2000?requestAnimationFrame(f):r(n/2)})()})'
PROF='''(()=>{const v=TT.game.view,w=TT.game.w;let a=performance.now();for(let i=0;i<20;i++)v.update(w,1/60);const up=(performance.now()-a)/20;a=performance.now();for(let i=0;i<20;i++)v.render();const gl=v.renderer.getContext();gl.finish();return {update:+up.toFixed(2),render:+((performance.now()-a)/20).toFixed(2),calls:v.renderer.info.render.calls,tris:v.renderer.info.render.triangles}})()'''
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist'])
    g=b.new_page(viewport={'width':1366,'height':768}); g.goto('http://localhost:'+PT); time.sleep(.8)
    for a in sys.argv[1:]:
      mode,arena=a.split(':'); g.evaluate(f"TT.game.start({{arena:'{arena}',mode:'{mode}',seats:Array.from({{length:8}},(_,i)=>({{name:'B'+i,bot:i%3}}))}})"); time.sleep(5)
      print(mode,arena,'fps',g.evaluate(FPS),g.evaluate(PROF))
    b.close()
finally: srv.kill()
