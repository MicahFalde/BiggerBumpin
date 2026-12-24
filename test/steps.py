# The three-step menu for tests: pick(page, 'hockey') or pick(page, 'hill', 'snail') ends on the options, with Play in hand.
import time
JS = """([m,a])=>{const q=s=>document.querySelector(s),b=()=>q('[data-f=to-game]');b()&&b().click();if(m&&!q(`[data-f="m-${m}"]`))return 'no game '+m;(m?q(`[data-f="m-${m}"]`):q('.modes .sel')).click();
 if(m==='mix')return '';const e=a?q(`[data-f="a-${a}"]`):q('.arenas .sel')||q('.arenas .thin:nth-child(2)');if(!e)return 'no map '+a;e.click();return TT.ui.state().stage==='opts'?'':'stuck at '+TT.ui.state().stage}"""
def pick(g, mode=None, arena=None):
    r = g.evaluate(JS, [mode, arena]); assert not r, r; time.sleep(.15)
