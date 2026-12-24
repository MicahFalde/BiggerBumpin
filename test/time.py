# How long a timed game lasts: set with a controller, the mouse or the captain's phone, and kept for each game. PORT=8871 python test/time.py
import os,sys,time,json,subprocess,urllib.request
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8871'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; errs=[]; SH='test/shots/tm_'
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
    T=lambda:g.evaluate("document.querySelector('[data-f=time] .val')?.textContent||''"); pk=lambda m:(g.evaluate("m=>document.querySelector('[data-f=m-'+m+']').click()",m),time.sleep(.1))
    ready=lambda:[(g.evaluate("document.querySelector('.slider .rdy:not(.yes)')?.click()"),time.sleep(.1)) for _ in range(8)]
    g.evaluate('mk(0)'); time.sleep(.1); tap(0,B); [tap(0,LT) for _ in range(2) if typing()]; tap(0,B); time.sleep(.9); ck(st()['screen']=='pick','picking a game')
    pk('hockey'); ck(T()=='2:00','hockey starts at two minutes '+T())
    for _ in range(12):
      if st()['focus'][:2]=='a-' or st()['focus'][:2]=='m-': push(0,RIGHT)
      else: break
    for _ in range(8):
      if st()['focus']=='time': break
      push(0,UP)
    for _ in range(8):
      if st()['focus']=='time': break
      push(0,DOWN)
    ck(st()['focus']=='time','the stick reaches Time '+st()['focus']); push(0,RIGHT,2); ck(T()=='3:00','and adds half a minute a push '+T()); g.screenshot(path=SH+'pick.png')
    pk('overboard'); ck(T()=='','no Time in a game without a clock'); pk('rust'); ck(T()=='0:30','Rust is half a minute a round'); g.click('[data-f=time] [data-dir="-1"]'); ck(T()=='0:30','never below that'); pk('own'); [g.click('[data-f=time] [data-dir="1"]') for _ in range(12)]; ck(T()=='10:00','ten minutes at most '+T()); pk('hockey'); ck(T()=='3:00','each game keeps its own')
    g.click('[data-f=play]'); time.sleep(.4); ready(); g.wait_for_function("TT.ui.state().screen==='play'"); time.sleep(.3); ck(g.evaluate('TT.game.w.m.left')==180,'the match is three minutes'); g.evaluate("TT.game.w.phaseT=.01"); time.sleep(.5); g.evaluate("TT.game.w.m.goals[0]=7"); time.sleep(.8); ck(g.evaluate("TT.game.w.phase")=='play','goals do not end it early'); g.screenshot(path=SH+'play.png')
    g.evaluate("TT.ui.go('pick')"); time.sleep(.2); [g.click('[data-f=time] [data-dir="-1"]') for _ in range(2)]; ck(T()=='2:00','back to its own time'); g.reload(); g.wait_for_function('window.TT&&TT.ui&&TT.net.up'); time.sleep(.5); ck(st()['pick'].get('times')=={'own':600},'remembered after a refresh '+str(st()['pick']))
    # a phone as captain
    c=b.new_context(viewport={'width':390,'height':664},has_touch=True,is_mobile=True); ph=c.new_page(); ph.on('pageerror',lambda e:errs.append('phone '+str(e))); g.evaluate("sessionStorage.clear()"); g.evaluate("TT.ui.go('title')"); ph.goto('http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room')); ph.wait_for_selector('#go',state='visible'); ph.fill('#name','Pia'); ph.click('#go'); time.sleep(.8); ph.click('#mgo'); time.sleep(1); print(st()['screen'],who()); pk('hockey'); time.sleep(.3)
    ph.click('[aria-label="more Time"]'); time.sleep(.3); ck(T()=='2:30' and '2:30' in ph.inner_text('#mbody'),'the phone changes it too '+T()); ph.screenshot(path=SH+'phone.png')
    print('errors',errs); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all passed'); sys.exit(bool(bad or errs))
