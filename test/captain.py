# One captain runs the menus, and voting for another: PORT=8862 python test/captain.py
# Three pretend controllers sit at browser numbers 1, 2 and 5 and are found in the order 2, 5, 1, the way Bluetooth ones turn up: nothing may confuse them.
import os,sys,time,json,subprocess,urllib.request
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8862'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; errs=[]; SH='test/shots/cp_'
def ck(c,m): print('ok  ' if c else 'FAIL',m,flush=True); c or bad.append(m)
A,B,X,Y,MENU,UP,DOWN,LEFT,RIGHT=0,1,2,3,9,12,13,14,15
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='msedge',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio','--force_high_performance_gpu']); g=b.new_page(viewport={'width':1366,'height':768}); g.on('pageerror',lambda e:errs.append(str(e)))
    g.add_init_script("""window.P={};navigator.getGamepads=()=>{const a=[null,null,null,null,null,null];for(const i in P)a[i]=P[i];return a};
      window.mk=i=>{P[i]={index:i,id:'Xbox Wireless Controller (STANDARD GAMEPAD Vendor: 045e Product: 02e0)',mapping:'standard',connected:true,timestamp:0,axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0})),vibrationActuator:{playEffect(){return Promise.resolve()}}};dispatchEvent(new Event('gamepadconnected'))};""")
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(.6); st=lambda:g.evaluate('TT.ui.state()')
    def tap(i,k,n=1):
      for _ in range(n): g.evaluate('([i,k])=>P[i].buttons[k].pressed=true',[i,k]); time.sleep(.05); g.evaluate('([i,k])=>P[i].buttons[k].pressed=false',[i,k]); time.sleep(.05)
    who=lambda:[(s['src'],s['name']) for s in st()['slots'] if s]
    for i in (2,5,1): g.evaluate('i=>mk(i)',i); time.sleep(.1)
    # two phones and two controllers; phones came first
    url='http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room'); ph=[]
    for nm in ('Pia','Quin'):
      c=b.new_context(viewport={'width':390,'height':664},has_touch=True,is_mobile=True); a=c.new_page(); a.on('pageerror',lambda e:errs.append(str(e))); a.goto(url); a.wait_for_selector('#go',state='visible'); a.fill('#name',nm); a.click('#go'); time.sleep(.6); ph.append(a)
    boss=lambda a:a.evaluate("!!document.querySelector('.pgame')"); cap=lambda:g.evaluate("(document.querySelector('#cap .chip span')||{}).textContent")
    ck(cap()=='Pia','phones only: the first phone runs things')
    tap(5,A); time.sleep(.4); n5=dict(who())['g1']; ck(cap()==n5,'a controller joins and becomes captain '+str(cap())); tap(2,A); time.sleep(.3); ck(cap()==n5,'the next controller does not take over')
    ph[0].evaluate("TT.pad&&0"); g.screenshot(path=SH+'cap_join.png'); tap(5,Y); tap(2,Y); [a.click('#mgo') for a in ph]; time.sleep(1); ck(st()['screen']=='join','a controller nobody picked up yet holds it'); g.screenshot(path=SH+'cap_go.png'); tap(5,Y); time.sleep(.4); ck(st()['screen']=='pick' and not boss(ph[0]),'all ready goes on, and the phones do not run it'); g.screenshot(path=SH+'cap_pick.png'); ph[1].screenshot(path=SH+'cap_phone.png')
    # a vote: called by a phone, won by the other controller
    ph[1].click('#mvote'); time.sleep(.4); ck(st()['layer']=='vote','a phone can call a vote'); w=dict(who()); n2=w['g0']
    ph[0].screenshot(path=SH+'vote_phone.png'); ph[0].click(f'#mbody button:has-text("{n2}")'); ph[1].click(f'#mbody button:has-text("{n2}")'); time.sleep(.3); g.screenshot(path=SH+'vote.png')  # the old captain never votes: three of four are enough
    for _ in range(4):
      if g.evaluate("s=>{const c=[...document.querySelectorAll('.cand')].find(c=>c.querySelector('.nm').textContent===s);return !!c&&[...c.querySelectorAll('.votes b')].some(b=>!b.classList.contains('in'))}",n2): break
      tap(2,RIGHT)
    tap(2,A); time.sleep(1.2); g.screenshot(path=SH+'won.png'); time.sleep(1.9); ck(st()['layer'] is None and st()['screen']=='pick' and cap()==n2,'most votes wins, and the menu comes back '+str(cap()))
    f=st()['focus']; tap(5,DOWN); ck(st()['focus']==f,'the old captain lost the menu'); tap(2,DOWN); ck(st()['focus']!=f,'the new one has it')
    # vote from pause, with a tie: nothing changes
    g.evaluate("TT.ui.go('pick')"); [(tap(2,MENU),time.sleep(.3)) for _ in range(3)]; time.sleep(1); print(st()['screen'],st()['stage']); ck(st()['screen']=='play','Menu goes through and starts the game'); g.evaluate('TT.game.w.phaseT=.01'); time.sleep(.3); tap(5,MENU); time.sleep(.2); g.screenshot(path=SH+'cap_pause.png'); f=st()['focus']; tap(5,DOWN,2); ck(st()['layer']=='pause' and st()['focus']==f=='resume','someone else pauses but cannot reach Restart or Quit'); tap(5,8); time.sleep(.2); ck(st()['layer']=='vote','View calls a vote from pause')
    ph[0].click('#mbody button:has-text("Quin")'); ph[1].click('#mbody button:has-text("Pia")'); tap(5,A); tap(2,A); time.sleep(3.4); ck(st()['layer']=='pause' and g.evaluate('TT.game.paused'),'then back to pause'); ck(cap()==n2,'captain keeps it '+str(cap())); rs=lambda k:'Resume' in ph[k].inner_text('#mbody')+ph[k].inner_text('body'); ck(not rs(0) and n2 in ph[0].inner_text('#mbody'),'a phone that may not resume shows who can'); ph[0].screenshot(path=SH+'paused_phone.png'); g.evaluate("TT.ui"); tap(5,A); time.sleep(.2); ck(st()['layer'] is None,'whoever paused may carry on with A')
    # the captain's controller dies: the next controller takes over
    g.evaluate('performance.__n=performance.now;performance.now=()=>performance.__n.call(performance)+30000'); time.sleep(.2); g.evaluate('delete P[2]'); time.sleep(.4); ck(st()['layer']=='unplug','captain unplugged pauses'); tap(5,A); time.sleep(.3); ck(st()['layer'] is None,'anyone can go on without them'); tap(5,MENU); time.sleep(.2); ck(cap()==n5,'the next controller is captain '+str(cap()))
    print('errors',errs); b.close()
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all passed'); sys.exit(bool(bad or errs))
