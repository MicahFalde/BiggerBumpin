# Makes the little pictures of the maps for the menus: PORT=8881 python test/map_shots.py   writes public/maps/<id>.webp
import os,sys,time,subprocess,io
from playwright.sync_api import sync_playwright
from PIL import Image
PT=os.environ.get('PORT','8881'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':960,'height':600}); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(.5)
    for a in g.evaluate('Object.values(TT.arenas).filter(a=>!a.old).map(a=>a.id)'):
      g.evaluate("a=>{TT.game.stop();document.querySelectorAll('#ui,#hud,#tags,#layer').forEach(e=>e.style.visibility='hidden');const w=TT.createWorld({mode:'hockey',arena:a,seed:2,items:false,seats:[{},{}]});w.tubs.forEach(t=>t.state='out');const v=TT.game.view;v.load(w);v.fx.visible=false;for(let i=0;i<90;i++)v.update(w,1/60);v.render()}",a)
      im=Image.open(io.BytesIO(g.locator('#c').screenshot())).convert('RGB'); W,H=im.size; im=im.crop((int(W*.07),int(H*.03),int(W*.93),int(H*.03)+int(W*.86*9/16))).resize((400,225),Image.LANCZOS); im.save(f'public/maps/{a}.webp',quality=80); print(a,im.size)
finally: srv.kill()
