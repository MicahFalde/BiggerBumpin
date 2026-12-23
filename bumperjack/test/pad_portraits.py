# Renders the eight driver portraits for the phone from our own car models (TT.makeTub, driver only), transparent, 192 px.
#   PORT=8815 python test/pad_portraits.py   -> public/pad/drivers/<id>.webp  (re-run when tubs.js changes)
import subprocess, os, time, base64
from playwright.sync_api import sync_playwright
PT = os.environ.get('PORT', '8815'); R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); OUT = os.path.join(R, 'public', 'pad', 'drivers'); os.makedirs(OUT, exist_ok=True)
srv = subprocess.Popen(['node', 'server.js'], cwd=R, env={**os.environ, 'PORT': PT}, stdout=subprocess.DEVNULL); time.sleep(1); errs = []
SHOOT = '''(o) => {
  const T = THREE, c = document.createElement('canvas'); c.width = c.height = 768;
  const r = new T.WebGLRenderer({ canvas: c, antialias: true, alpha: true, preserveDrawingBuffer: true }); r.outputEncoding = T.sRGBEncoding; r.setClearColor(0, 0);
  const s = new T.Scene(), cam = new T.PerspectiveCamera(o.fov, 1, .1, 50);
  s.add(new T.HemisphereLight(0xe8fbff, 0x8a6a4a, .9)); const sun = new T.DirectionalLight(TT.PAL.sun, 1.1); sun.position.set(4, 6, 3); s.add(sun);
  const tub = TT.makeTub({ id: 0, driver: o.d, paint: null }); s.add(tub);
  const fake = { id: 0, x: 0, z: 0, vx: 0, vz: 0, a: 0, state: 'drive', boosting: false, lastHitT: -99, hits: 0, fx: {} };
  for (let k = 0; k < 30; k++) tub.userData.update(fake, null, 1 / 60);
  // the driver only: the phone draws the car itself, in the player's paint
  const keep = new Set(); tub.userData.rig.root.traverse(o => keep.add(o)); tub.traverse(o => { if (o.isMesh && !keep.has(o)) o.visible = false; });
  // frame each driver by its own size: a bust, head and shoulders, nothing sliced at the top
  tub.updateMatrixWorld(true); const box = new T.Box3(); tub.userData.rig.root.traverse(m => { if (m.isMesh) box.expandByObject(m); });
  const size = box.getSize(new T.Vector3()), mid = box.getCenter(new T.Vector3()), half = Math.max(size.y, .7 * Math.max(size.x, size.z)) * o.fit;
  const at = new T.Vector3(mid.x, mid.y + size.y * o.lift, mid.z), dir = new T.Vector3(...o.dir).normalize();
  cam.position.copy(at).addScaledVector(dir, half / Math.tan(o.fov * Math.PI / 360)); cam.lookAt(at); r.render(s, cam);
  // crop to what was drawn, with a margin, so no claw or leg is ever cut
  const k = document.createElement('canvas'); k.width = k.height = 768; const kx = k.getContext('2d'); kx.drawImage(c, 0, 0); const px = kx.getImageData(0, 0, 768, 768).data;
  let x0 = 768, x1 = 0, y0 = 768, y1 = 0; for (let y = 0; y < 768; y++) for (let x = 0; x < 768; x++) if (px[(y * 768 + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!x0 || !y0 || x1 === 767 || y1 === 767) throw new Error('driver ' + o.d + ' does not fit the picture');
  const q = Math.max(x1 - x0, y1 - y0) * 1.08, out = document.createElement('canvas'); out.width = out.height = 192; const ox = out.getContext('2d'); ox.imageSmoothingQuality = 'high';
  ox.drawImage(k, (x0 + x1 - q) / 2, (y0 + y1 - q) / 2, q, q, 0, 0, 192, 192);
  const url = out.toDataURL('image/webp', .86); r.dispose(); return url; }'''
try:
    with sync_playwright() as p:
        b = p.chromium.launch(channel='chrome', args=['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'])
        g = b.new_page(viewport={'width': 800, 'height': 600}); g.on('pageerror', lambda e: errs.append(str(e))); g.goto('http://localhost:' + PT); time.sleep(1)
        ids = g.evaluate('TT.DRIVERS.map(d => d.id)')
        for d, did in enumerate(ids):
            url = g.evaluate(SHOOT, {'d': d, 'fov': 30, 'dir': [2.9, 0.75, 1.0], 'fit': 1, 'lift': 0})
            data = base64.b64decode(url.split(',', 1)[1]); f = os.path.join(OUT, did + '.webp'); open(f, 'wb').write(data)
            print(f'{did:8s} {len(data) / 1024:5.1f} KB', 'OK' if len(data) < 20480 else 'TOO BIG')
        b.close()
finally:
    srv.kill()
print('errors', errs)
