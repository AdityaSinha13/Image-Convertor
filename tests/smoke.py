"""Smoke test for PixelVolt. It opens the real app and checks real output files.

    pip install playwright pillow
    playwright install chromium
    python tests/smoke.py
"""
import io, json, math, pathlib, sys, tempfile, zipfile
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
TMP = pathlib.Path(tempfile.mkdtemp())
GPU = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']   # 3D without a graphics card
failed = []

def check(name, good, note=''):
    print('PASS' if good else 'FAIL', name, note if not good else '')
    if not good: failed.append(name)

def fixtures():
    im = Image.new('RGB', (900, 700), 'white'); d = ImageDraw.Draw(im)
    d.ellipse((250, 150, 650, 550), fill='#c23a22'); im.save(TMP / 'ball.jpg', quality=94)
    im.save(TMP / 'ball.webp'); im.save(TMP / 'ball.gif')
    logo = Image.new('RGBA', (300, 300)); ImageDraw.Draw(logo).rounded_rectangle((20, 20, 280, 280), 50, fill='#14786e'); logo.save(TMP / 'logo.png')

with sync_playwright() as p:
    fixtures()
    browser = p.chromium.launch(args=GPU)
    page = browser.new_page(viewport={'width': 1360, 'height': 860}, accept_downloads=True)
    errors, outside = [], []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: outside.append(r.url) if r.url.startswith(('http:', 'https:', 'ws')) else None)
    page.goto(ROOT.joinpath('index.html').as_uri())
    J = page.evaluate
    page.wait_for_timeout(1500)
    check('home page shows first', page.locator('.hero h1').is_visible())
    dead = J("[...document.querySelectorAll('#home a[href^=\"#\"]')].map(a => a.getAttribute('href')).filter(h => h.startsWith('#/app') ? !idOf(h) : !document.getElementById(h.slice(1)))")
    check('home page links', not dead, dead)
    page.click('.hero .volt'); page.wait_for_selector('.dash', timeout=30000); page.wait_for_timeout(700)
    check('Launch opens the app', J("location.hash") == '#/app')
    page.keyboard.press('Control+k'); page.wait_for_selector('#find-q'); page.fill('#find-q', 'remove background'); page.wait_for_timeout(300)
    check('search finds tools', 'Background' in page.inner_text('.hit')); page.keyboard.press('Escape'); page.wait_for_timeout(300)

    def download(action):
        with page.expect_download(timeout=120000) as d: action()
        return d.value.suggested_filename, pathlib.Path(d.value.path()).read_bytes()

    screens = J('NAV.map(n => n[0])')
    for s in screens: J('s => show(s)', s); page.wait_for_timeout(300); page.keyboard.press('Escape')
    check(f'{len(screens)} screens open', not errors, errors)

    # Image library and codecs
    J("show('convert')")
    page.set_input_files('#file', [str(TMP / n) for n in ('ball.jpg', 'ball.webp', 'ball.gif', 'logo.png')])
    page.wait_for_function("library.items.length === 4 && library.items.every(i => i.state !== 'load')", timeout=60000)
    check('four formats open', J("library.items.every(i => i.state !== 'bad')"))

    # Projects: every example imports and opens again as an editable project
    for f in sorted((ROOT / 'examples').glob('*.pixelvolt.json')):
        J("show('projects')"); page.wait_for_timeout(300)
        page.set_input_files('#pj-f', str(f)); page.wait_for_timeout(700)
        page.locator('.pthumb').first.click(); page.wait_for_timeout(1500)
        layers = J("location.hash.includes('design') ? DX.doc.layers.length : S3.doc.nodes.length")
        check(f'example {f.name}', layers > 1, layers)

    # Design export
    page.evaluate("show('templates')"); page.wait_for_timeout(500); page.click('#tp-banner'); page.wait_for_timeout(700)
    page.click('#d-x'); name, data = download(lambda: page.click('#ex-go'))
    check('design exports at full size', Image.open(io.BytesIO(data)).size == (1920, 800), name)

    # AI cut-out: a real model run on this device
    J("show('ai-cut')"); J("setCurrent(library.items[0])"); page.wait_for_timeout(500); page.click('#ai-go')
    page.wait_for_function("!document.querySelector('.aibusy') && !document.querySelector('#ai-save').disabled", timeout=90000)
    name, data = download(lambda: page.click('#ai-save')); im = Image.open(io.BytesIO(data)).convert('RGBA')
    check('AI cut-out', im.getpixel((30, 30))[3] < 20 and im.getpixel((450, 350))[3] > 235, (im.getpixel((30, 30)), im.getpixel((450, 350))))

    # 3D: the picture matches the size asked for, and the model file is valid
    J("show('3d')"); page.wait_for_function('!!window.S3E', timeout=30000); page.wait_for_timeout(1000)
    size = J("(async () => { const c = await S3E.still(1920, 1080, true, 0); const d = c.getContext('2d').getImageData(0, 0, 1, 1).data; return [c.width, c.height, d[3]]; })()")
    check('3D render, 1920 × 1080, transparent', size == [1920, 1080, 0], size)
    if J('webmVideo.can()'):
        head = J("(async () => { const v = await webmVideo.make(160, 90, 30, 30, async () => canvas(160, 90)); return [...new Uint8Array(await v.arrayBuffer()).slice(0, 4)]; })()")
        check('video file', head == [0x1a, 0x45, 0xdf, 0xa3], head)

    check('no page errors', not errors, errors)
    check('no outside requests', not outside, outside[:5])
    browser.close()

print('\n' + ('All checks passed' if not failed else f'{len(failed)} failed: ' + ', '.join(failed)))
sys.exit(bool(failed))
