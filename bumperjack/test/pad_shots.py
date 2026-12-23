# Phone page screenshots at 390x844, 844x390 and 360x640: make, drive, over, and the note screens.
# PORT=8815 python test/pad_shots.py  -> test/shots/pad_*.png
import subprocess, os, json, urllib.request, time
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8815'); R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); S=os.path.join(R,'test','shots'); os.makedirs(S,exist_ok=True)
U='http://localhost:'+PT
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1); errs=[]
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    room=json.load(urllib.request.urlopen(U+'/room.json'))['room']
    for (w,h) in [(390,844),(844,390),(360,640)]:
      tag=f'{w}x{h}'
      c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=2); pg=c.new_page()
      pg.on('pageerror',lambda e:errs.append(tag+' '+str(e))); pg.on('console',lambda m:m.type=='error' and errs.append(tag+' '+m.text))
      pg.goto(U+'/p?'+room); time.sleep(.7); pg.screenshot(path=f'{S}/pad_make_{tag}.png')
      pg.fill('#name','Josie'); pg.click('#drivers button:nth-child(3)'); pg.click('#paint button:nth-child(2)'); pg.click('#pattern button:nth-child(2)'); pg.click('#flag button:nth-child(2)')
      pg.screenshot(path=f'{S}/pad_make2_{tag}.png')
      pg.click('#go'); time.sleep(.5); pg.screenshot(path=f'{S}/pad_drive_{tag}.png')
      cdp=c.new_cdp_session(pg)
      tp=lambda pts,typ:cdp.send('Input.dispatchTouchEvent',{'type':typ,'touchPoints':[{'x':x,'y':y,'id':i} for i,(x,y) in pts]})
      tp([(1,(w*.2,h*.6))],'touchStart'); tp([(1,(w*.2+40,h*.6-30))],'touchMove'); tp([(1,(w*.2+40,h*.6-30)),(2,(w*.85,h*.8))],'touchStart'); time.sleep(.1)
      print(tag,'held',pg.evaluate('TT.pad.out'))
      pg.screenshot(path=f'{S}/pad_held_{tag}.png'); tp([],'touchEnd'); time.sleep(.05); pg.screenshot(path=f'{S}/pad_drive_{tag}.png'); time.sleep(.05); print(tag,'after',pg.evaluate('TT.pad.out'))
      pg.evaluate("document.body.classList.add('over');document.getElementById('place').textContent='2nd';document.getElementById('score').textContent='14'"); pg.screenshot(path=f'{S}/pad_over_{tag}.png')
      pg.evaluate("document.body.classList.remove('over');document.body.classList.add('cut');document.getElementById('link').textContent='Reconnecting'"); pg.screenshot(path=f'{S}/pad_cut_{tag}.png')
      hit=pg.evaluate('''()=>{const r=id=>document.getElementById(id).getBoundingClientRect(),L=r('link'),o=(a,b)=>a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom;
        const t=r('tag'),tag={left:t.left,right:t.right,top:t.top,bottom:t.bottom+40};document.body.classList.add('over');const res=r('result');document.body.classList.remove('over');
        return ['boost','item','ring'].filter(k=>o(L,r(k))).concat(o(L,tag)?['tag']:[],o(L,res)?['result']:[],L.left<0||L.right>innerWidth?['offscreen']:[])}''')
      print(tag,'banner overlaps',hit or 'nothing'); errs.extend(f'{tag} banner over {h}' for h in hit)
      c.close()
    c=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2); pg=c.new_page()
    pg.goto(U+'/p?ZZZZ'); time.sleep(.8); pg.screenshot(path=f'{S}/pad_room.png'); c.close()
    print('errors',errs); b.close()
finally: srv.kill()
