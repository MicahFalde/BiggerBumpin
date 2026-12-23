# Renders TT.itemIcon for all six items with no three.js loaded (as on a phone).  python test/tubs_icons.py -> test/shots/tubs_icons.png
import os, pathlib
from playwright.sync_api import sync_playwright
R = pathlib.Path(__file__).resolve().parent.parent; S = R / 'test' / 'shots'; S.mkdir(exist_ok=True)
src = ''.join((R / 'public/js' / f).read_text(encoding='utf8') + '\n' for f in ['config.js', 'catalog.js', 'sim.js', 'items.js', 'views/items.js'])
with sync_playwright() as p:
    b = p.chromium.launch(channel='chrome'); g = b.new_page(viewport={'width': 760, 'height': 300}); errs = []; g.on('pageerror', lambda e: errs.append(str(e)))
    g.set_content('<body style="margin:0;background:#1f8a93;display:flex;gap:24px;padding:24px;flex-wrap:wrap"></body>'); g.add_script_tag(content=src)
    g.evaluate('''()=>{for(const id of Object.keys(TT.items)){const d=document.createElement('div');d.style.cssText='background:#f4f1e6;padding:8px';d.innerHTML=TT.itemIcon(id).replace('width="48" height="48"','width="96" height="96"');document.body.appendChild(d)}
      const s=document.createElement('div');s.style.cssText='display:flex;gap:10px;align-items:center';s.innerHTML=Object.keys(TT.items).map(TT.itemIcon).join('');document.body.appendChild(s)}''')
    g.screenshot(path=str(S / 'tubs_icons.png')); print('icons', g.evaluate('Object.keys(TT.items).map(i=>TT.itemIcon(i).length)'), 'three', g.evaluate('!!window.THREE'), 'errors', errs); b.close()
