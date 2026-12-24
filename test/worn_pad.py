# A worn-out controller, seen for real: only B, the two triggers and the stick answer. Everything must work with those. PORT=8869 python test/worn_pad.py
import os,sys,time,json,subprocess,urllib.request
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8869'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; errs=[]; SH='test/shots/wp_'
def ck(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
B,LT,RT=1,6,7; UP,DOWN,LEFT,RIGHT=(1,-1),(1,1),(0,-1),(0,1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--force_high_performance_gpu']); g=b.new_page(viewport={'width':1366,'height':768}); g.on('pageerror',lambda e:errs.append(str(e)))
    g.add_init_script("""window.P={};navigator.getGamepads=()=>{const a=[null,null,null,null,null,null];for(const i in P)a[i]=P[i];return a};
      window.mk=i=>{P[i]={index:i,id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02e0)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect(){return Promise.resolve()}}};dispatchEvent(new Event('gamepadconnected'))};""")
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(.6); st=lambda:g.evaluate('TT.ui.state()')
    def tap(i,k,n=1):
      for _ in range(n): g.evaluate('([i,k])=>P[i].buttons[k].pressed=true',[i,k]); time.sleep(.05); g.evaluate('([i,k])=>P[i].buttons[k].pressed=false',[i,k]); time.sleep(.05)
    who=lambda:[(s['src'],s['name']) for s in st()['slots'] if s]
    def push(i,d,n=1):
      for _ in range(n): g.evaluate('([i,a,v])=>P[i].axes[a]=v',[i,*d]); time.sleep(.05); g.evaluate('([i,a])=>P[i].axes[a]=0',[i,d[0]]); time.sleep(.05)
    rd=lambda:g.evaluate("document.querySelectorAll('.seat .rdy.yes').length"); typing=lambda:g.evaluate("document.querySelectorAll('.seat.typing').length"); goto=lambda t:g.evaluate("t=>TT.ui.go(t)",t)
    for i in (0,1): g.evaluate('i=>mk(i)',i); time.sleep(.1)
    for k in range(17):
      if k in (12,13,14,15,16): continue
      g.reload(); g.wait_for_function('window.TT&&TT.ui&&TT.net.up'); time.sleep(.25); g.evaluate('mk(0)'); time.sleep(.1); tap(0,k); time.sleep(.15); s=st(); ck(s['screen']=='join' and len(who())==1 and rd()==0,f'button {k} on the home screen goes to sign-up with a seat')
    g.evaluate('mk(1)'); time.sleep(.1); tap(1,B); time.sleep(.2); ck(len(who())==2,'B joins the second controller'); time.sleep(.3); g.screenshot(path=SH+'join.png')
    tap(0,B); time.sleep(.1); ck(rd()==1 and len(who())==2,'B readies up'); tap(0,B); time.sleep(.1); ck(rd()==0 and len(who())==2,'B takes it back, nobody leaves')
    tap(1,RT); time.sleep(.2); ck(typing()==1,'right trigger opens Name'); tap(1,LT); [tap(1,LT) for _ in range(3) if typing()]; ck(typing()==0 and len(who())==2,'left trigger closes it')
    tap(1,LT); time.sleep(.2); ck(len(who())==1,'left trigger leaves'); tap(1,LT); time.sleep(.2); ck(len(who())==2,'any button comes back')
    g.evaluate('mk(2)'); time.sleep(.1); tap(0,B); tap(1,B); time.sleep(.8); ck(st()['screen']=='join' and rd()==2,'a spare controller holds it'); tap(1,B); time.sleep(.1); tap(1,B); tap(0,B); time.sleep(.9); ck(st()['screen']=='pick','the captain goes on with B')
    m0=st()['pick']; push(0,DOWN,2); push(0,UP); [push(0,DOWN) for _ in range(26) if st()['focus']!='m-hockey']; tap(0,RT); print(m0['mode'],st()['pick']['mode'],st()['focus']); ck(st()['pick']['mode']=='hockey' and st()['focus'][:2]=='a-','right trigger picks a game and opens its maps'); time.sleep(.3); tap(0,RT); time.sleep(.2); print(st()); ck(st()['focus']=='play','again picks the map, with Play in hand'); tap(0,RT); time.sleep(.4); ck(st()['screen']=='sides','which asks for sides'); push(0,LEFT); push(1,RIGHT); tap(0,B); tap(1,B); time.sleep(1); ck(st()['screen']=='play','and plays')
    g.evaluate('TT.game.w.phaseT=.01'); time.sleep(.3); rdr=lambda k,q:g.evaluate("([k,q])=>{P[0].buttons[k].pressed=true;const v=TT.input.read('g0')[q];P[0].buttons[k].pressed=false;return v}",[k,q]); ck(rdr(RT,'drift') and rdr(LT,'boost') and rdr(4,'boost') and rdr(5,'boost') and rdr(B,'boost'),'right trigger drifts, left trigger and both bumpers and B boost'); ck(st()['screen']=='play' and st()['layer'] is None,'and the match goes on')
    print('errors',errs); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all passed'); sys.exit(bool(bad or errs))
