# Nothing on the controller may cover anything else, at real phone sizes with Safari's bars showing. python test/pad_layout.py
import subprocess, os, sys, time
from playwright.sync_api import sync_playwright
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8797'); U='http://localhost:'+PT; bad=[]
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
BOX="""()=>{const o={};for(const s of ['tag','ring','item','drift','boost','link']){const e=document.getElementById(s),r=e.getBoundingClientRect();if(r.width)o[s]=[r.left,r.top,r.right,r.bottom].map(Math.round)}return o}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome')
    q=b.new_page(); room=q.request.get(U+'/room.json').json()['room']; q.close()
    for w,h in [(667,331),(734,343),(844,340),(932,380),(568,270),(390,664),(375,553),(430,740)]:
      c=b.new_context(viewport={'width':w,'height':h},has_touch=True,is_mobile=True,device_scale_factor=2); f=c.new_page(); f.set_default_timeout(5000)
      f.goto(U+'/p?'+room); f.wait_for_selector('#go',state='visible'); f.fill('#name','Bartholomew1'); f.click('#go'); f.wait_for_selector('#drive',state='visible')
      for cls in ('play','lobby'):
        f.evaluate("c=>{document.body.classList.toggle('edit',c==='lobby');document.body.classList.toggle('cut',c==='lobby');document.getElementById('link').textContent=c==='lobby'?'Game screen closed':''}",cls); o=f.evaluate(BOX)
        ks=list(o)
        for i,k in enumerate(ks):
          x=o[k]
          if x[0]<0 or x[1]<0 or x[2]>w or x[3]>h: bad.append(f'{w}x{h} {cls}: {k} off screen {x}')
          for m in ks[i+1:]:
            y=o[m]
            if {k,m}<={'item','boost','drift'} or 'ring' in (k,m):
              cx=lambda r:((r[0]+r[2])/2,(r[1]+r[3])/2); rr=lambda r:(r[2]-r[0])/2
              if 'tag' in (k,m) or 'link' in (k,m):
                r=x if k=='ring' else y; t=y if k=='ring' else x; a,d=cx(r); hit=((max(t[0],min(a,t[2]))-a)**2+(max(t[1],min(d,t[3]))-d)**2)**.5<rr(r)
              else: a,d=cx(x); e,g=cx(y); hit=((a-e)**2+(d-g)**2)**.5<rr(x)+rr(y)-1
            else: hit=x[0]<y[2] and y[0]<x[2] and x[1]<y[3] and y[1]<x[3]
            if hit: bad.append(f'{w}x{h} {cls}: {k} covers {m} {x} {y}')
        if (w,h) in ((844,340),(390,664)): f.screenshot(path=f'{R}/test/shots/layout_{w}_{cls}.png')
      c.close()
    b.close()
finally: srv.kill()
print('bad',bad); sys.exit(1 if bad else 0)
