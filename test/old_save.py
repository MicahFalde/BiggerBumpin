# A laptop that still remembers games that have since been removed gets through the menus and into a match. PORT=9780 python test/old_save.py
import os,sys,time,subprocess
from playwright.sync_api import sync_playwright
from steps import pick
PT=os.environ.get('PORT','9780'); srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]; er=[]
def ck(c,m): print(('ok   ' if c else 'FAIL ')+m,flush=True); c or bad.append(m)
OLD="""if(!sessionStorage.seeded){sessionStorage.seeded=1;localStorage.setItem('tt.pick',JSON.stringify({mode:'wire',arena:'market',mine:'gone',teams:true,any:false,mix:%s,times:{wire:90,pins:120,hockey:180}}));
sessionStorage.setItem('tt.party',JSON.stringify({P:%s,slots:[]}))}"""
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--mute-audio'])
    for name,mix,party in (('one game','false','null'),('a mix','true','null'),('a party half played','true','{of:5,i:3,rows:{},mix:true,seen:["wire","pins","buoy"]}')):
      c=b.new_context(viewport={'width':1366,'height':768}); g=c.new_page(); g.add_init_script(OLD%(mix,party)); g.on('pageerror',lambda e:er.append(name+': '+str(e))); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(2)
      st=lambda:g.evaluate('TT.ui.state()'); print('   ',name,'opens on',st()['screen'])
      ck(st()['screen']==('title' if party=='null' else 'pick'),name+': opens where it should')
      for _ in range(12):
        if st()['screen']=='pick': break
        g.keyboard.press('Enter'); time.sleep(.6)
      ck(st()['screen']=='pick',name+': reaches the games'); r=pick(g,None if mix=='true' else 'hockey') if mix=='false' else None
      g.screenshot(path=f"test/shots/old_{name.replace(' ','_')}.png")
      for _ in range(8):
        if g.evaluate("!!(TT.game.w&&TT.game.w.phase!=='over'&&TT.ui.state().screen===null||document.querySelector('.hud,#hud')&&TT.ui.state().screen==='play')"): break
        q=g.query_selector('[data-f="play"],[data-act="play"]'); q.click() if q else g.keyboard.press('Enter'); time.sleep(.8)
      m=g.evaluate('TT.game.w&&TT.game.w.mode.id'); ck(bool(m) and g.evaluate('m=>!!TT.modes[m]',m),f"{name}: a match starts, {m}, screen {st()['screen']}"); c.close()
    ck(not er,'no errors '+str(er[:3]))
finally: srv.kill()
print('all ok' if not bad else f'{len(bad)} failed'); sys.exit(bool(bad))
