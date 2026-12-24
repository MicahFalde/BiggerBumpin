# Frame times on the laptop's own screen size, 8 cars: PORT=8852 python test/smooth.py
import os,sys,time,subprocess
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8852'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',headless=False,args=['--mute-audio','--start-fullscreen']+(['--force_high_performance_gpu'] if 'fast' in sys.argv else [])); g=b.new_page(no_viewport=True); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(1); print(g.evaluate("[innerWidth,innerHeight,devicePixelRatio,(c=>{const x=TT.game.view.renderer.getContext(),e=x.getExtension('WEBGL_debug_renderer_info');return x.getParameter(e.UNMASKED_RENDERER_WEBGL)})()]"))
    for m,a in (('overboard','pretzel'),('own','cheese'),('scrap','cogs'),('ducks','paperclip'),('hill','shutters')):
      r=g.evaluate("""async([mode,arena])=>{TT.game.start({mode,arena,seed:3,seats:Array.from({length:8},(_,i)=>({name:'B'+i,bot:1,driver:i}))});await new Promise(r=>setTimeout(r,7000));const f=[];let l=performance.now();const e=l+6000;await new Promise(d=>{const k=n=>{f.push(n-l);l=n;n<e?requestAnimationFrame(k):d()};requestAnimationFrame(k)});f.sort((x,y)=>x-y);const q=x=>+f[Math.floor(f.length*x)].toFixed(1);return {fps:Math.round(1000*f.length/f.reduce((x,y)=>x+y)),mid:q(.5),p95:q(.95),p99:q(.99),worst:q(.9999),sharp:TT.game.quality.i,calls:TT.game.view.renderer.info.render.calls}}""",[m,a]); print(m,r,flush=True)
finally: srv.kill()
