# The three-step menu (game, map, options) with mouse, keyboard and a controller. PORT=8887 python test/menu.py [WxH]
import os,sys,time,subprocess
from playwright.sync_api import sync_playwright
PT=os.environ.get('PORT','8887'); W,H=map(int,(sys.argv[1:] or ['1366x768'])[0].split('x')); SH=f'test/shots/menu_{W}_'; srv=subprocess.Popen(['node','server.js'],env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2); bad=[]
def ck(c,m): print(('ok   ' if c else 'FAIL ')+m,flush=True); c or bad.append(m)
CUT="()=>[...document.querySelectorAll('.pick .sign,.pick .step')].filter(e=>{const l=e.closest('.modes,.arenas');if(l){const a=l.getBoundingClientRect(),b=e.getBoundingClientRect();if(b.bottom>a.bottom+2||b.top<a.top-2)return false}const r=e.getBoundingClientRect();return r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||[e,...e.children].some(q=>q.scrollWidth>q.clientWidth+2&&q.tagName!='svg'&&getComputedStyle(q).display!='inline')}).map(e=>e.textContent)"
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':W,'height':H}); er=[]; g.on('pageerror',lambda e:er.append(str(e))); g.on('response',lambda r:r.status>=400 and er.append(r.url))
    st=lambda:g.evaluate('TT.ui.state()'); K=lambda k,n=1:[(g.keyboard.press(k),time.sleep(.05)) for _ in range(n)]; shot=lambda n:(time.sleep(.6),g.screenshot(path=SH+n+'.png')); cut=lambda n:(lambda c:ck(not c,f'{n}: nothing cut off '+str(c)))(g.evaluate(CUT))
    pic=lambda:g.evaluate("(()=>{const i=[...document.querySelectorAll('#shot img:not(.out)')].pop();return i?i.src.split('/').pop():''})()")
    g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui'); time.sleep(1); shot('title'); g.click('[data-f=party]'); time.sleep(.3); K('Enter'); time.sleep(.3); shot('join'); g.evaluate("TT.ui.go('pick')"); time.sleep(.8)
    ck(st()['stage']=='game','starts at the games'); shot('game'); cut('games'); rows=g.locator('.pick .modes .thin'); ck(rows.count()==17 and g.evaluate("[...document.querySelectorAll('.modes .thin')].every(e=>e.children[1].textContent.length>8)"),'17 rows, each with a description')
    was=st()['pick']; g.locator('.modes .thin:visible').nth(3).hover(); time.sleep(.2); ck(st()['pick']==was and st()['stage']=='game','hovering a game picks nothing')
    g.evaluate("document.querySelector('[data-f=m-hill]').scrollIntoView()"); g.click('[data-f=m-hill]'); time.sleep(.4); ck(st()['stage']=='map' and st()['pick']['mode']=='hill','a click on a game opens its maps'); cut('maps')
    seen=[]
    for a in ('paperclip','duck','skull'):
      g.evaluate("a=>document.querySelector(`[data-f=a-${a}]`).scrollIntoView({block:'center'})",a); g.mouse.move(W-50,50); g.hover(f'[data-f=a-{a}]'); time.sleep(.45); seen.append(pic()); 
    ck(g.evaluate("()=>{const l=document.querySelector('.arenas'),a=l.getBoundingClientRect();return [...l.children].every(e=>{const b=e.getBoundingClientRect();return b.bottom<=a.top+6||b.top>=a.bottom-6||b.top>=a.top-3&&b.bottom<=a.bottom+3})}"),'whole rows only'); ck(seen==['paperclip.webp','duck.webp','skull.webp'],'hovering a map shows it '+str(seen)); ck(st()['pick']['arena']==was['arena'] or st()['stage']=='map','and picks nothing'); shot('map')
    g.click('[data-f=a-skull]'); time.sleep(1.2); s=st(); ck(s['stage']=='opts' and s['pick']['arena']=='skull','a click on a map opens the options'); ck(s['focus']=='play','Play is in hand'); ck(pic()=='' and g.evaluate("TT.game.w.arena.id")=='skull','the real map plays behind them'); cut('options'); shot('opts')
    g.click('[data-f=time] [data-dir="1"]'); ck(g.evaluate("document.querySelector('[data-f=time] .val').textContent")!='','time changes with a click')
    g.evaluate("document.querySelector('[data-f=to-map]').click()"); time.sleep(.3); ck(st()['stage']=='map' and g.evaluate("document.querySelector('.arenas .sel').dataset.f")=='a-skull','the map row goes back to the maps, on the one chosen'); g.click('[data-f=to-game]'); time.sleep(.3); ck(st()['stage']=='game' and st()['focus']=='m-hill','the game row goes back to the games')
    # keys alone
    K('ArrowDown',2); f=st()['focus']; K('Enter'); time.sleep(.3); ck(st()['stage']=='map' and 'm-'+st()['pick']['mode']==f,'keys: Enter opens the maps of '+f); K('ArrowLeft'); time.sleep(.2); ck(st()['stage']=='game','left goes back'); K('ArrowRight'); time.sleep(.2); ck(st()['stage']=='map','right goes on')
    K('ArrowUp',70); ck(st()['focus'] in('to-game','a-any'),'up ends at the top '+str(st()['focus'])); K('ArrowDown',3); a=st()['focus']; time.sleep(.4); ck(pic()==a[2:]+'.webp','the picture follows the keys '+a); K('Enter'); time.sleep(.3); ck(st()['stage']=='opts' and 'a-'+st()['pick']['arena']==a,'Enter takes that map'); K('ArrowUp',9); got=set()
    for _ in range(10): got.add(st()['focus']); K('ArrowDown')
    ck({'games','total','skill','play','to-map'}<=got,'up and down reach every option '+str(sorted(got))); K('Backspace'); time.sleep(.2); ck(st()['stage']=='map','back steps back once'); K('Backspace',2); time.sleep(.3); ck(st()['screen']=='join','and out to the players')
    g.evaluate("TT.ui.go('pick')"); time.sleep(.3); g.click('[data-f=m-mix]') if g.locator('[data-f=m-mix]').is_visible() else None; time.sleep(.3); ck(st()['stage']=='opts' and st()['pick'].get('mix'),'Mix goes straight to the options'); shot('mix'); K('Backspace'); time.sleep(.2); ck(st()['stage']=='game','and back to the games')
    g.evaluate("document.querySelector('[data-f=m-hockey]').click()"); time.sleep(.3); g.evaluate("document.querySelector('[data-f=a-any]').click()"); time.sleep(.5); ck(st()['pick'].get('any') and st()['stage']=='opts','Any map'); K('Space'); time.sleep(.6); ck(st()['screen'] in('sides','play'),'Space plays'); ck(pic()=='' and g.evaluate('TT.game.view.room')==0,'the menu picture and its camera are gone'); ck(not er,'no errors '+str(er[:3]))
finally: srv.kill()
print('FAILED '+'; '.join(bad) if bad else 'all ok'); sys.exit(bool(bad))
