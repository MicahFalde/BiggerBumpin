# What the browser really sees of the controllers plugged in or paired, for 20 s: python test/pads_real.py   (a small window; press buttons on each)
import time
from playwright.sync_api import sync_playwright
with sync_playwright() as p:
  b=p.chromium.launch(channel='msedge',headless=False,args=['--window-size=420,260','--window-position=20,20']); g=b.new_page(no_viewport=True); g.set_content('<title>Controller check</title><body style="font:20px sans-serif">Press a button on every controller<pre id=o></pre>')
  g.evaluate("""()=>{window.seen={};(function f(){requestAnimationFrame(f);for(const p of navigator.getGamepads())if(p){const s=seen[p.index]||(seen[p.index]={id:p.id,mapping:p.mapping,n:p.buttons.length,ax:p.axes.length,pressed:{},t:0,moves:0});if(p.timestamp!==s.t){s.t=p.timestamp;s.moves++}p.buttons.forEach((x,i)=>{if(x.pressed)s.pressed[i]=1})}o.textContent=Object.keys(seen).length+' seen'})()}""")
  time.sleep(20); [print(k,v) for k,v in g.evaluate('seen').items()]; b.close()
