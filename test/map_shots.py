# Makes the pictures of the maps for the menus, small ones and the ones behind the laptop's list (maps/big): PORT=8881 python test/map_shots.py [from to]   writes public/maps/<id>.webp
import os,sys,time,subprocess,io
from playwright.sync_api import sync_playwright
from PIL import Image
ANY=['paperclip','duck','pretzel','eight']; any_=Image.new('RGB',(400,225),(47,128,137)); n=0 # the picture for Any map: four of them
PT=os.environ.get('PORT','8881'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
os.makedirs('public/maps/big',exist_ok=True)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1600,'height':900}); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(.5)
    ids=g.evaluate('Object.keys(TT.arenas)'); part=[int(x) for x in sys.argv[1:3]] or [0,len(ids)]  # two numbers: only maps from..to
    for a in ids[part[0]:part[1]]:
      g.evaluate("a=>{TT.game.stop();document.querySelectorAll('#ui,#hud,#tags,#layer').forEach(e=>e.style.visibility='hidden');const w=TT.createWorld({mode:'hill',arena:a,seed:2,items:false,seats:[{},{}]});w.tubs.forEach(t=>t.state='out');window.MW=w;const v=TT.game.view;v.leave(.33,.03);v.load(w);v.fx.visible=false;for(let i=0;i<90;i++)v.update(w,1/60);v.render()}",a)
      big=Image.open(io.BytesIO(g.locator('#c').screenshot())).convert('RGB'); big.save(f'public/maps/big/{a}.webp',quality=74); g.evaluate("()=>{const v=TT.game.view;v.leave(0,null);for(let i=0;i<60;i++)v.update(window.MW,1/60);v.render()}")
      im=Image.open(io.BytesIO(g.locator('#c').screenshot())).convert('RGB'); W,H=im.size; im=im.crop((int(W*.07),int(H*.03),int(W*.93),int(H*.03)+int(W*.86*9/16))).resize((400,225),Image.LANCZOS); im.save(f'public/maps/{a}.webp',quality=80); n+=1
    for k,a in enumerate(ANY): any_.paste(Image.open(f'public/maps/{a}.webp').convert('RGB').resize((200,112),Image.LANCZOS),(k%2*200,k//2*113))
    any_.save('public/maps/any.webp',quality=82)
    print(n,'maps')
finally: srv.kill()
