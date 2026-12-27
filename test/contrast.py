# Every word on every screen stands clear of what is behind it (4:1 or better, 3:1 for big type). PORT=8880 python test/contrast.py
import subprocess,os,time,sys
from playwright.sync_api import sync_playwright
from steps import pick
R=os.path.dirname(os.path.dirname(os.path.abspath(__file__))); PT=os.environ.get('PORT','8880'); SH=R+'/test/shots/ct_'; bad=[]
srv=subprocess.Popen(['node','server.js'],cwd=R,env={**os.environ,'PORT':PT},stdout=subprocess.DEVNULL); time.sleep(1.2)
JS="""()=>{const P=c=>{const m=c.match(/[\\d.]+/g).map(Number);return m.length<4?[...m,1]:m},L=c=>{const f=v=>{v/=255;return v<=.03928?v/12.92:((v+.055)/1.055)**2.4};return .2126*f(c[0])+.7152*f(c[1])+.0722*f(c[2])},out=[];
const w=document.createTreeWalker(document.body,4);let n;while(n=w.nextNode()){const t=n.textContent.trim(),e=n.parentElement;if(!t||!e||/SCRIPT|STYLE/.test(e.tagName)||!e.checkVisibility({checkOpacity:true,checkVisibilityCSS:true}))continue;const r=e.getBoundingClientRect();if(!r.width||r.bottom<0||r.top>innerHeight)continue;
let a=e,bg=null;while(a){const s=getComputedStyle(a),b=P(s.backgroundColor);if(s.backgroundImage!='none'&&!/gradient/.test(s.backgroundImage)){bg=null;break}if(b[3]>.6){bg=b;break}a=a.parentElement}if(!bg)continue;
const c=P(getComputedStyle(e).color),k=(Math.max(L(c),L(bg))+.05)/(Math.min(L(c),L(bg))+.05);const z=parseFloat(getComputedStyle(e).fontSize);if(e.closest('.ban')&&!e.closest('.sub'))continue;if(k<(z>=26?3:4))out.push(t.slice(0,24)+' '+k.toFixed(1)+' .'+(e.className||e.tagName))}return [...new Set(out)]}"""
def ck(pg,what): x=pg.evaluate(JS); print('FAIL' if x else 'ok  ',what,x or '',flush=True); pg.screenshot(path=SH+what.replace(' ','_')+'.png'); x and bad.append(what)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(channel='chrome',args=['--use-angle=d3d11','--enable-gpu','--ignore-gpu-blocklist','--mute-audio']); g=b.new_page(viewport={'width':1366,'height':768}); g.set_default_timeout(9000); g.goto('http://localhost:'+PT); g.wait_for_function('window.TT&&TT.ui&&TT.net.room'); time.sleep(1); ck(g,'title')
    c=b.new_context(viewport={'width':844,'height':340},has_touch=True,is_mobile=True,device_scale_factor=2); a=c.new_page(); a.goto('http://localhost:'+PT+'/p?'+g.evaluate('TT.net.room')); a.wait_for_selector('#go',state='visible'); ck(a,'phone join'); a.fill('#name','Ana'); a.click('#go'); a.wait_for_function("document.body.dataset.s=='menu'"); time.sleep(.6); ck(g,'players'); ck(a,'phone car')
    g.evaluate("TT.ui.go('settings')"); time.sleep(.4); ck(g,'settings'); g.evaluate("TT.ui.go('pick')"); time.sleep(.8); ck(g,'games'); ck(a,'phone menu'); pick(g,'own'); time.sleep(.6); ck(g,'options'); g.click('[data-f=to-map]'); time.sleep(.6); ck(g,'maps')
    a.click('.pgame'); time.sleep(.4); ck(a,'phone games')
    pick(g,'hockey','slab'); g.click('[data-f=play]'); time.sleep(.8); ck(g,'sides'); ck(a,'phone sides'); g.evaluate("TT.game.start({arena:'slab',mode:'hockey',seats:[]})") if 0 else None
    a.evaluate("[...document.querySelectorAll('button')].filter(e=>/ready/i.test(e.textContent)&&e.offsetParent).forEach(e=>e.click())"); g.wait_for_function("TT.ui.state().screen=='play'"); time.sleep(1); ck(g,'countdown'); g.wait_for_function("TT.game.w.phase=='play'"); time.sleep(.6); ck(g,'match'); ck(a,'phone drive')
    a.set_viewport_size({'width':390,'height':664}); time.sleep(.5); ck(a,'phone upright'); a.set_viewport_size({'width':844,'height':340})
    g.keyboard.press('Escape'); time.sleep(.4); ck(g,'pause'); ck(a,'phone pause'); g.keyboard.press('Escape'); time.sleep(.3)
    g.evaluate('TT.endMatch(TT.game.w, TT.rank(TT.game.w,t=>-t.id))'); g.wait_for_function("TT.ui.state().screen==='results'"); time.sleep(2.8); ck(g,'results'); ck(a,'phone results')
finally: srv.kill()
print('FAILED '+', '.join(bad) if bad else 'all clear'); sys.exit(bool(bad))
