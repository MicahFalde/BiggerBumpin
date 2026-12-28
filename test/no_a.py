# A party with a dead A button: every step must work without it. PORT=8868 python test/no_a.py
import os,sys,time,json,subprocess,urllib.request
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8868'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; errs=[]; SH='test/shots/na_'
def ck(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
B,X,Y,VIEW,MENU,UP,DOWN,LEFT,RIGHT=1,2,3,8,9,12,13,14,15
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--force_high_performance_gpu']); g=b.new_page(viewport={'width':1366,'height':768}); g.on('pageerror',lambda e:errs.append(str(e)))
    g.add_init_script("""window.P={};navigator.getGamepads=()=>{const a=[null,null,null,null,null,null];for(const i in P)a[i]=P[i];return a};
      window.mk=i=>{P[i]={index:i,id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02e0)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect(){return Promise.resolve()}}};dispatchEvent(new Event('gamepadconnected'))};""")
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(.6); st=lambda:g.evaluate('TT.ui.state()')
    def tap(i,k,n=1):
      for _ in range(n): g.evaluate('([i,k])=>P[i].buttons[k].pressed=true',[i,k]); time.sleep(.09); g.evaluate('([i,k])=>P[i].buttons[k].pressed=false',[i,k]); time.sleep(.05)
    who=lambda:[(s['src'],s['name']) for s in st()['slots'] if s]
    rd=lambda:g.evaluate("document.querySelectorAll('.seat .rdy.yes').length"); typing=lambda:g.evaluate("document.querySelectorAll('.seat.typing').length")
    for i in (0,1): g.evaluate('i=>mk(i)',i); time.sleep(.1)
    g.screenshot(path=SH+'home.png'); tap(0,Y); time.sleep(.3); ck(st()['screen']=='join' and len(who())==1,'Y on the home screen opens sign-up with that player in '+str(who()))
    ck(rd()==0,'and does not ready them up'); tap(1,Y); time.sleep(.3); ck(len(who())==2,'Y joins a second controller'); time.sleep(.5); g.screenshot(path=SH+'join.png')
    tap(0,X); time.sleep(.2); ck(typing()==1,'X opens Name'); tap(0,Y); tap(0,RIGHT); tap(0,Y); time.sleep(.1); tap(0,MENU); time.sleep(.2); ck(typing()==0 and rd()==0 and who()[0][1]=='Ab','Y types letters '+str(who()))
    tap(1,X); time.sleep(.2); ck(typing()==1,'X opens the name list'); g.screenshot(path=SH+'names.png'); tap(1,B); [tap(1,B) for _ in range(3) if typing()]; ck(typing()==0 and len(who())==2,'B leaves it')
    tap(0,Y); time.sleep(.7); ck(rd()==1 and st()['screen']=='join','Y readies one, still waiting'); tap(1,Y); time.sleep(.9); ck(st()['screen']=='pick','Y from both goes on')
    m0=st()['pick']; tap(0,DOWN); tap(0,Y); ck(st()['pick']['mode']!=m0['mode'],'Y picks a game'); ck(st()['stage']=='map' and st()['focus'][:2]=='a-','and opens its maps'); m0=st()['pick']; tap(0,DOWN); tap(0,Y); ck(st()['pick'].get('any') or st()['pick']['arena']!=m0['arena'],'Y picks a map'); ck(st()['focus']=='play','and Play is in hand'); tap(0,Y); time.sleep(.6); [(tap(i,Y),time.sleep(.1)) for i in (0,1,0) if st()['screen']=='sides']; time.sleep(1); ck(st()['screen']=='play','Y plays')
    g.evaluate('TT.game.w.phaseT=.01'); time.sleep(.3); bo=lambda k:g.evaluate("k=>{P[0].buttons[k].pressed=true;const v=TT.input.read('g0').boost;P[0].buttons[k].pressed=false;return v}",k); ck(bo(6) and bo(4) and bo(5) and not bo(7) and not bo(Y),'left trigger and both bumpers boost, right trigger and Y do not')
    n0=g.evaluate("TT.game.opts.seats.filter(s=>s.src).length"); g.evaluate('mk(3)'); time.sleep(.2); tap(1,MENU); time.sleep(.2); g.screenshot(path=SH+'pause.png'); ck(st()['layer']=='pause','paused'); tap(3,Y); time.sleep(.4); ck(g.evaluate("TT.game.opts.seats.filter(s=>s.src).length")==n0+1,'Y joins from pause'); tap(1,Y) if st()['layer']=='pause' else None; time.sleep(.2); ck(st()['layer'] is None,'Y resumes')
    tap(0,MENU); time.sleep(.2); tap(0,VIEW); time.sleep(.3); ck(st()['layer']=='vote','vote opens'); tap(0,RIGHT); tap(0,Y); tap(1,RIGHT); tap(1,Y); time.sleep(.9); g.screenshot(path=SH+'vote.png'); ck(g.evaluate("!!document.querySelector('.vote .won')"),'two of three votes with Y settle it'); time.sleep(2.5)
    tap(1,MENU) if st()['layer']!='pause' else None; time.sleep(.3); g.screenshot(path=SH+'after.png')
    print('errors',errs); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all passed'); sys.exit(bool(bad or errs))
