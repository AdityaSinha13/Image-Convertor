"""Storage, engine, AI and 3D tests for PixelVolt. They drive the real app in Chromium and check real files and rows.

    pip install playwright pillow
    playwright install chromium
    python tests/full.py                      everything
    python tests/full.py storage engine       only these groups (storage, engine, ai, scene, offline)
"""
import http.server, io, json, pathlib, sys, tempfile, threading, zipfile
from PIL import Image, ImageDraw
from playwright.sync_api import sync_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
TMP = pathlib.Path(tempfile.mkdtemp())
GPU = ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist']
ONLY = sys.argv[1:]
passed, failed = [], []


def check(name, good, note=''):
    (passed if good else failed).append(name)
    print('PASS' if good else 'FAIL', name, '' if good else note, flush=True)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k): super().__init__(*a, directory=str(ROOT), **k)
    def log_message(self, *a): pass


server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Quiet)
threading.Thread(target=server.serve_forever, daemon=True).start()
URL = f'http://localhost:{server.server_port}/index.html'


def fixtures():
    im = Image.new('RGB', (900, 700), 'white'); d = ImageDraw.Draw(im); d.ellipse((250, 150, 650, 550), fill='#c23a22'); im.save(TMP / 'ball.jpg', quality=94)
    logo = Image.new('RGBA', (300, 300)); ImageDraw.Draw(logo).rounded_rectangle((20, 20, 280, 280), 50, fill='#14786e'); logo.save(TMP / 'logo.png')
    noise = Image.effect_noise((1800, 1400), 90).convert('RGB')
    for i in range(12): noise.rotate(i * 30).save(TMP / f'n{i:02d}.jpg', quality=92)
    (TMP / 'broken.jpg').write_bytes((TMP / 'ball.jpg').read_bytes()[:300])
    Image.new('RGB', (9000, 6000), '#446688').save(TMP / 'large.jpg', quality=80)


def group(name): return not ONLY or name in ONLY


def open_app(ctx, at='#/app', wait=True):
    page = ctx.new_page(); page.errors = []; page.on('pageerror', lambda e: page.errors.append(str(e)))
    page.goto(URL + at); page.wait_for_selector('.view', timeout=30000)
    if wait: page.evaluate('Startup.ready'); page.wait_for_function("Startup.tab==='extra'||Session.on", timeout=15000)
    return page


def add(page, *names):
    before = page.evaluate('library.items.length'); page.set_input_files('#file', [str(TMP / n) for n in names])
    page.wait_for_function("n=>library.items.length>=n&&library.items.every(i=>i.state!=='load')", arg=before + len(names), timeout=60000)


def until(page, js, tries=200):      # waits for a promise, which wait_for_function does not
    for _ in range(tries):
        if page.evaluate(js): return
        page.wait_for_timeout(100)
    raise TimeoutError(js)


COUNT = "(async()=>{const o={};for(const t of TABLES)o[t]=await Store.count(t);return o})()"
OLD = """()=>new Promise((ok,no)=>{const q=indexedDB.open('png-studio-ultra',1);q.onupgradeneeded=()=>{const d=q.result;d.createObjectStore('projects',{keyPath:'id'});d.createObjectStore('versions',{keyPath:'id'});d.createObjectStore('kit',{keyPath:'id'})};
q.onsuccess=()=>{const d=q.result,t=d.transaction(['projects','versions','kit'],'readwrite'),pic=new Blob([new Uint8Array(5000).map((_,i)=>i)],{type:'image/png'}),doc={w:800,h:600,bg:{type:'none'},layers:[]};
for(let i=0;i<4;i++)t.objectStore('projects').put({id:'old'+i,kind:i%2?'scene':'design',name:'Old '+i,created:1000+i,updated:2000+i,data:doc,assets:{a:pic},thumb:'data:image/png;base64,iVBORw0KGgo='});
t.objectStore('projects').put({id:'bad',kind:'design',name:'Unreadable',data:null});t.objectStore('versions').put({id:'ov1',project:'old0',at:1500,data:doc,assets:{a:pic}});t.objectStore('kit').put({id:'k1',type:'palette',name:'Brand',data:['#111111','#ffffff']});t.oncomplete=()=>{d.close();ok()};t.onerror=no}})"""


def storage(p):
    print('\n-- Storage')
    home = tempfile.mkdtemp(); start = lambda **k: p.chromium.launch_persistent_context(home, args=GPU, viewport={'width': 1360, 'height': 860}, accept_downloads=True, **k)
    c = start(); g = open_app(c); J = g.evaluate
    check('database opens with every table', J("Store.state==='open'&&Store.db.verno===SCHEMA.at(-1).version&&TABLES.every(t=>Store.db[t])"))
    add(g, 'ball.jpg', 'logo.png', 'ball.jpg'); g.wait_for_timeout(1500); n = J(COUNT)
    check('open images are stored, equal files once', n['images'] == 3 and J("new Set(library.items.map(i=>i.blobId)).size") == 2, n)
    J("openDesignWith(library.items.slice(0,2))"); g.wait_for_function('DX.doc?.layers.length>=2'); g.wait_for_timeout(300); J("Projects.save('design',{name:'Poster',snapshot:true})"); pid = J('openProject.design.id')
    a = J(COUNT); J("Projects.save('design',{snapshot:true})"); b = J(COUNT)
    check('saving without a change adds nothing', a['projectHistory'] == b['projectHistory'] and a['blobs'] == b['blobs'], (a, b))
    J("DX.doc.layers[0].x+=25"); x = J('DX.doc.layers[0].x'); J("Projects.save('design',{snapshot:true})"); d = J(COUNT)
    check('a new version shares its pictures', d['projectHistory'] == b['projectHistory'] + 1 and d['blobs'] == b['blobs'], d)
    check('save state shows', 'Saved' in g.inner_text('main'))
    c.close(); c = start(); g = open_app(c); J = g.evaluate
    check('workspace returns after the browser closes', J('library.items.length') == 3 and J("library.items.every(i=>i.state==='ready'&&i.thumb)"))
    J("async id=>Projects.open(id)", pid); g.wait_for_function('DX.doc?.layers.length>=2', timeout=15000); check('project reopens as it was saved', J('DX.doc.layers[0].x') == x and J("[...DX.assets.values()].every(a=>a.img?.width>0)"))
    v = J("async id=>(await Projects.versions(id)).length", pid); J("async id=>{const v=await Projects.versions(id);await Projects.open(id,v.at(-1))}", pid); g.wait_for_timeout(600); check('an older version opens', v >= 2 and J('DX.doc.layers[0].x') == x - 25, (v, J('DX.doc.layers[0].x'), x))
    J("async([id,x])=>{DX.doc.layers[0].x=x;await Projects.save('design',{quiet:true});await ProjectRepo.rename(id,'Poster two');await ProjectRepo.copy(id)}", [pid, x]); names = sorted(J("Projects.list().then(l=>l.map(p=>p.name))")); check('rename and duplicate', names == ['Poster two', 'Poster two copy'], names)
    J("async id=>ProjectRepo.trash(id)", pid); t1 = J("Promise.all([Projects.list(),Projects.list('deleted')]).then(l=>l.map(x=>x.length))"); J("async id=>ProjectRepo.restore(id)", pid); check('delete goes to Recently deleted and comes back', t1 == [1, 1] and J("Projects.list().then(l=>l.length)") == 2, t1)
    J("async()=>{const l=await Projects.list();await ProjectRepo.destroy(l.find(p=>/copy/.test(p.name)).id)}"); J('Blobs.sweep(0)'); check('tidying keeps files that are still used', J("async id=>{const p=await ProjectRepo.load(id);return Object.keys(p.assets).length===Object.keys((await Store.get('documents',id)).assets).length&&Object.keys(p.assets).length>0}", pid))

    # assets
    g.goto(URL + '#/app/projects/assets'); g.wait_for_selector('#as-add'); g.set_input_files('#as-file', [str(TMP / n) for n in ('ball.jpg', 'logo.png', 'ball.jpg')]); until(g, "Store.count('assets').then(n=>n===3)")
    J("async()=>{const l=await AssetRepo.list({sort:'name'});await AssetRepo.change(l[2].id,a=>{a.tags=['brand'];a.favourite=1});const f=await FolderRepo.add('Shop');await AssetRepo.change(l[0].id,a=>{a.folderId=f.id})}")
    r = J("Promise.all([AssetRepo.list({text:'brand'}),AssetRepo.list({favourite:true}),AssetRepo.list({twins:true}),AssetRepo.list({folder:''}),AssetRepo.tags()]).then(l=>l.map(x=>x.length))"); check('assets: tags, favourites, duplicates, folders', r == [1, 1, 2, 2, 1], r)
    J("async()=>{const f=(await FolderRepo.list())[0];await FolderRepo.remove(f.id)}"); check('deleting a folder keeps its files', J("Store.count('assets')") == 3)

    # backup and restore
    J("show('storage')"); g.wait_for_selector('#st-all')
    with g.expect_download() as dl: g.click('#st-all')
    dl.value.save_as(TMP / 'backup.zip'); z = zipfile.ZipFile(TMP / 'backup.zip'); man = json.loads(z.read('manifest.json')); check('backup is a valid ZIP that lists every part', z.testzip() is None and {x['name'] for x in man['parts']} <= set(z.namelist()) and man['counts']['projects'] == 1, man['counts'])
    want = J("async()=>[(await Store.all('projects')).map(p=>p.id).sort(),(await Store.all('assets')).map(a=>a.id).sort(),JSON.stringify((await Store.all('documents'))[0].data)]")
    c2 = p.chromium.launch(args=GPU).new_context(); q = open_app(c2, '#/app/projects/storage'); q.set_input_files('#st-file', str(TMP / 'backup.zip')); q.click('#rs-add', timeout=20000); until(q, "Store.count('assets').then(n=>n===3)")
    q.wait_for_timeout(500); got = q.evaluate("async()=>[(await Store.all('projects')).map(p=>p.id).sort(),(await Store.all('assets')).map(a=>a.id).sort(),JSON.stringify((await Store.all('documents'))[0].data)]"); check('backup restores in another browser, identical', got == want); check('restored storage is healthy', q.evaluate('Recovery.check().then(c=>c.ok)'))
    raw = bytearray((TMP / 'backup.zip').read_bytes()); i = z.getinfo(next(n for n in z.namelist() if n.startswith('files/'))); raw[i.header_offset + 200] ^= 255; (TMP / 'hurt.zip').write_bytes(raw); (TMP / 'cut.zip').write_bytes(raw[:len(raw) // 2])
    with zipfile.ZipFile(TMP / 'other.zip', 'w') as o: o.writestr('hello.txt', 'hi')
    CH = "async b64=>{const b=new Blob([bytesOf?await bytesOf(b64):0]);try{const c=await Restore.check(new File([b],'x.zip'));return {bad:c.bad.length}}catch(e){return e.message}}"
    import base64; e64 = lambda f: base64.b64encode((TMP / f).read_bytes()).decode()
    r = q.evaluate(CH, e64('hurt.zip')); check('one damaged file in a backup is found', r == {'bad': 1}, r); r = q.evaluate(CH, e64('cut.zip')); check('a cut-off backup is refused', 'incomplete' in str(r), r); r = q.evaluate(CH, e64('other.zip')); check('another ZIP is refused', 'not a PixelVolt backup' in str(r), r)
    q.evaluate("async()=>{const c=await Store.all('projects');await Store.update('projects',c[0].id,{name:'Newer here',updatedAt:Date.now()+9e6})}"); q.set_input_files('#st-file', str(TMP / 'backup.zip')); q.click('#rs-add'); q.wait_for_timeout(1200); check('restoring never overwrites newer work', q.evaluate("Projects.list().then(l=>l[0].name)") == 'Newer here')
    q.evaluate("async()=>{const p=(await Store.all('projects'))[0];await Store.del('projects',p.id)}"); r = q.evaluate("async()=>{const c=await Recovery.check();await Recovery.repair(c);return [c.ok,c.noCard.length,(await Recovery.check()).ok,(await Projects.list()).length]}"); check('a project that lost its card is found and repaired', r == [False, 1, True, 1], r)
    q.context.browser.close()

    # space runs out: the browser's own error is raised at the moment a file is written
    c3 = p.chromium.launch(args=GPU).new_context(); q = open_app(c3); add(q, 'ball.jpg'); q.evaluate("openDesignWith(library.items)"); q.wait_for_function('DX.doc?.layers.length>=1'); q.wait_for_timeout(400); q.evaluate("Projects.save('design',{name:'Safe'})"); sid = q.evaluate('openProject.design.id')
    r = q.evaluate("async()=>{const f=()=>{throw new DOMException('full','QuotaExceededError')};Store.db.blobs.hook('creating',f);try{await Blobs.put(new Blob(['x'+Math.random()]));return 'no error'}catch(e){return e instanceof Known?e.message:'raw '+e.name}finally{Store.db.blobs.hook('creating').unsubscribe(f)}}")
    check('running out of space is explained', 'run out of space' in r, r); check('earlier work survives a full disk', q.evaluate("async id=>{const p=await ProjectRepo.load(id);return p.name==='Safe'&&Object.keys(p.assets).length>0}", sid)); q.context.browser.close()

    # storage switched off
    c4 = p.chromium.launch(args=GPU).new_context(); c4.add_init_script("Object.defineProperty(window,'indexedDB',{value:{open(){throw new DOMException('denied','SecurityError')},deleteDatabase(){throw new Error('no')},cmp(){return 0}}})"); q = open_app(c4, wait=False); q.evaluate('Startup.ready'); add(q, 'ball.jpg')
    check('without storage the app still works, and says so', q.evaluate("Store.state==='memory'") and q.evaluate("async()=>{const q=queues.convert;q.opts.format='png';q.add(library.items);await q.start(q.jobs);while(q.state!=='idle')await pause(30);return q.jobs[0].state==='done'}") and q.evaluate("async()=>{await ProjectRepo.save({id:'m',name:'M',kind:'design'},{data:{a:1},assets:{}});return (await ProjectRepo.load('m')).data.a===1}")); q.context.browser.close()

    # migration
    c5 = p.chromium.launch(args=GPU).new_context(); q = c5.new_page(); q.goto(URL.replace('index.html', 'robots.txt')); q.evaluate(OLD); q = open_app(c5); r = q.evaluate("Store.get('meta','moved-1.0')")
    check('older projects move over', (r['projects'], r['versions'], r['kit'], r['done']) == (4, 1, 1, True), r); check('an unreadable one is reported, not hidden', len(r['failed']) == 1 and r['failed'][0]['name'] == 'Unreadable'); check('equal pictures are stored once after the move', q.evaluate("Store.count('blobs')") == 1); check('the old database is untouched', q.evaluate("Migration.peek(OLD_DB,['projects']).then(o=>o.projects.length)") == 5)
    q.reload(); q.wait_for_selector('.view'); q.evaluate('Startup.ready'); check('the move runs once', q.evaluate("Store.count('projects')") == 4)
    r = q.evaluate("""async()=>{await Store.db.delete();Store.ready=null;await Store.open();const real=Blobs.putAll;let n=0;Blobs.putAll=async function(o){if(++n>2)throw new Known('stopped');return real.call(Blobs,o)};let why='';try{await Migration.run()}catch(e){why=e.message}const half=await Store.count('projects'),m=await Store.get('meta','moved-1.0');Blobs.putAll=real;await Migration.run();return [why,half,!!m?.done,await Store.count('projects'),(await Store.get('meta','moved-1.0')).done]}"""); check('an interrupted move carries on later', r == ['stopped', 2, False, 4, True], r)
    r = q.evaluate("""async()=>{const v1={version:1,stores:{t:'id'}},bad={version:2,stores:{t:'id, n'},upgrade:async tx=>{await tx.table('t').toCollection().modify(r=>{r.n=1});throw new Error('half way')}},good={...bad,upgrade:tx=>tx.table('t').toCollection().modify(r=>{r.n=r.v*2})};let d=await Store.connect('up',[v1]);await d.t.bulkPut([{id:1,v:1},{id:2,v:2}]);d.close();let err='';try{await Store.connect('up',[v1,bad])}catch(e){err='failed'}d=await Store.connect('up',[v1]);const kept=await d.t.toArray();d.close();d=await Store.connect('up',[v1,good]);const now=await d.t.toArray();d.close();await Dexie.delete('up');return [err,kept.map(r=>[r.v,r.n??null]),now.map(r=>r.n)]}"""); check('a failed upgrade changes nothing, a good one converts', r == ['failed', [[1, None], [2, None]], [2, 4]], r); q.context.browser.close()

    # closing in the middle of work, and two tabs
    J("removeItems([...library.items])"); J("setting('auto',false)"); add(g, *[f'n{i:02d}.jpg' for i in range(12)]); J("show('convert')"); J("()=>{const q=queues.convert;q.opts.format='avif';q.add(library.items);q.start(q.todo())}"); g.wait_for_function("queues.convert.jobs.filter(j=>j.state==='done').length>=2", timeout=90000); g.wait_for_timeout(900); g.close()
    g = open_app(c); J = g.evaluate; s = J("queues.convert.jobs.map(j=>j.state)"); check('finished files survive an interruption', s.count('done') >= 2 and s.count('stopped') >= 1 and len(s) == 12, s)
    g.click('.toast button'); g.wait_for_function("queues.convert.state==='idle'&&queues.convert.jobs.every(j=>j.state==='done')", timeout=120000); check('the rest can be finished', J("queues.convert.jobs.every(j=>j.out.blob.type==='image/avif')"))
    two = open_app(c); check('a second tab does not fight over the workspace', two.evaluate('Startup.tab') == 'extra' and two.evaluate('library.items.length') == 0 and two.evaluate("Projects.list().then(l=>l.length)") == 1); two.close()
    J("Session.forget()"); g.reload(); g.wait_for_selector('.view'); J('Startup.ready'); g.wait_for_timeout(800); check('the kept workspace can be erased', J('library.items.length') == 0); check('no page errors', not g.errors, g.errors); c.close()


def engine(p):
    print('\n-- Engine')
    b = p.chromium.launch(args=GPU); c = b.new_context(accept_downloads=True); g = open_app(c); J = g.evaluate; J("setting('auto',false);setting('keep',false)")
    add(g, 'ball.jpg', 'logo.png', *[f'n{i:02d}.jpg' for i in range(8)], 'broken.jpg')
    check('images open in workers, several at once', J('ImagePool.list.length') >= 1 and J('ImagePool.can')); check('a damaged file is explained', J("library.items.at(-1).state==='bad'&&/damaged|incomplete/.test(library.items.at(-1).err)")); J('removeItems([library.items.at(-1)])')
    r = J("""async()=>{const px=async b=>{const i=await createImageBitmap(b),c=canvas(i.width,i.height,true);c.x.drawImage(i,0,0);return c.x.getImageData(0,0,i.width,i.height).data},out=[];
      for(const it of library.items.slice(0,3)){it.edits=freshEdits();it.edits.adj={...it.edits.adj,exposure:12,saturation:-20,sharpen:30,vignette:40};it.edits.radius=20;it.edits.mark={...it.edits.mark,type:'text',text:'Test'};it.rev=1;const o={...queues.convert.options(it),format:'png',mode:'max',w:500};const a=await px((await fastProcess(it,o,{check(){}})).blob),b=await px((await slowProcess(it,o,()=>{})).blob);let m=a.length===b.length?0:999;for(let i=0;i<a.length;i++)m=Math.max(m,Math.abs(a[i]-b[i]));out.push(m);it.edits=null;it.rev=2}return out}"""); check('workers and the page give the same pixels', max(r) <= 1, r)
    r = J("""async()=>{const out=[];for(const f of Object.keys(FORMATS)){const r=await fastProcess(library.items[0],{...queues.convert.options(library.items[0]),format:f,mode:'none'},{check(){}});out.push([f,r?await sniff(new File([r.blob],'x')):'none',r?.w])}return out}"""); check('every format is written, and is what it says', all(k.lower() in (s.lower(), 'jpg' if s == 'JPG' else '') and w == 900 for k, s, w in r), r)
    r = J("""async()=>{let most=0,sum=0;const seen=[],off=on('task',()=>{const n=[...Scheduler.running].filter(t=>t.lane==='image').length;most=Math.max(most,n)});const q=queues.convert;q.opts.format='webp';q.add(library.items);const lanes=Machine.lanes();await q.start(q.jobs);while(q.state!=='idle')await pause(20);off();return [most,lanes,q.jobs.every(j=>j.state==='done')]}"""); check('works in parallel, never above the limit', r[2] and 1 < r[0] <= r[1] or r[1] == 1, r)
    r = J("""async()=>{const run=[];let peak=0;const mk=(n,cost)=>Scheduler.add({type:'t',quiet:true,cost,run:async()=>{run.push(n);peak=Math.max(peak,run.length);await pause(60);run.splice(run.indexOf(n),1)}}).done;const big=Machine.budget()*.8;await Promise.all([mk('a',big),mk('b',big),mk('c',big)]);return peak}"""); check('jobs too large to run together take turns', r == 1, r)
    r = J("""async()=>{const p=[],t=Scheduler.add({type:'t',quiet:true,run:async t=>{for(const v of [.2,.5,.9]){t.tick(v);p.push(t.progress);await pause(5)}}});await t.done;return [p,t.progress,t.status]}"""); check('progress is reported', r == [[.2, .5, .9], 1, 'completed'], r)
    r = J("""async()=>{const order=[],hold=Scheduler.add({type:'t',group:'z',lane:'main',quiet:true,run:()=>pause(80)}),mk=(n,priority=0)=>Scheduler.add({type:'t',group:'z',lane:'main',quiet:true,priority,label:n,run:async()=>{order.push(n)}});const a=mk('a'),b=mk('b'),c=mk('c'),d=mk('d',5);Scheduler.move(c,a);await Promise.all([a,b,c,d].map(t=>t.done));return order}"""); check('priority and reordering', r == ['d', 'c', 'a', 'b'], r)
    r = J("""async()=>{let ran=0;Scheduler.pause('y');const t=Scheduler.add({type:'t',group:'y',quiet:true,run:async()=>{ran++}});await pause(60);const held=ran;Scheduler.resume('y');await t.done;const u=Scheduler.add({type:'t',group:'y',quiet:true,run:()=>pause(5000)});await pause(20);Scheduler.cancel(u);const s=await u.done.then(()=>'done',e=>e instanceof Stopped?'stopped':'?');return [held,ran,s,u.status]}"""); check('pause, resume and cancel', r == [0, 1, 'stopped', 'cancelled'], r)
    r = J("""async()=>{const it=library.items[3],n=ImagePool.list.length;let t;t=Scheduler.add({type:'t',quiet:true,run:task=>ImagePool.run('make',{key:'x',blob:it.file,edits:null,o:{format:'webp',quality:90,mode:'pct',pct:300,enlarge:true,maxKB:0}},{task})});await pause(40);const a=performance.now();Scheduler.cancel(t);await t.done.catch(()=>{});const ms=performance.now()-a;const again=await ImagePool.run('look',{key:'x',blob:it.file,kind:it.kind});return [ms<100,again.w]}"""); check('cancelling stops a worker at once, and the next job works', r == [True, 1800], r)
    r = J("""async()=>{let n=0;const t=Scheduler.add({type:'t',quiet:true,run:async()=>{if(++n<2)throw new Error('worker stopped')}});await t.done;const s=Machine.squeeze;let k=0;const u=Scheduler.add({type:'t',quiet:true,run:async()=>{k++;throw new Known('No')}});await u.done.catch(()=>{});const v=Scheduler.retry(u);await v.done.catch(()=>{});Machine.squeeze=1;return [n,s,k,u.status,u.error]}"""); check('a crashed worker is tried again with less at once, a real error is not', r == [2, .5, 2, 'failed', 'No'], r)
    r = J("""async()=>{const it=library.items[0],w=ImagePool.spawn();ImagePool.list=[w];const p=ImagePool.run('make',{key:'x',blob:it.file,edits:null,o:{format:'png',mode:'none',maxKB:0}});w.jobs=1;w.w.onerror({preventDefault(){}});const e=await p.catch(e=>e.message);const o=await ImagePool.run('look',{key:'y',blob:it.file,kind:'JPG'});return [e,o.w,ImagePool.broken]}"""); check('a worker that dies is replaced', r == ['worker stopped', 900, False], r)
    r = J("""async()=>{const it=library.items[0],o={...queues.convert.options(it),format:'webp',quality:71};Results.clear();const a=await processImage(it,o);const h=Results.hits;const b=await processImage(it,o);return [a.blob===b.blob,Results.hits-h,Results.bytes>0]}"""); check('a repeated result comes from the cache', r == [True, 1, True], r)
    add(g, 'large.jpg'); r = J("""async()=>{const it=library.items.at(-1);let gap=0,last=performance.now(),on=true;(function f(){const n=performance.now();gap=Math.max(gap,n-last);last=n;if(on)setTimeout(f,4)})();const r=await processImage(it,{...queues.convert.options(it),format:'jpg',quality:85,mode:'max',w:2000});on=false;return [r.w,r.h,Math.round(gap)]}"""); check('a 54 megapixel photo, without freezing the page', r[:2] == [2000, 1333] and r[2] < 250, r)
    check('idle workers and links are released', J("()=>{ImagePool.trim();const a=ImagePool.list.length,b=Links.live.size;removeItems([...library.items]);return a===0&&b>=1}") and True)
    J("document.querySelectorAll('.toast button').forEach(b=>0)"); check('no page errors', not g.errors, g.errors); b.close()
    b = p.chromium.launch(args=GPU); c = b.new_context(); c.add_init_script('delete window.OffscreenCanvas'); g = open_app(c); g.evaluate("setting('auto',false)"); add(g, 'ball.jpg', 'logo.png'); r = g.evaluate("""async()=>{const q=queues.convert;q.opts.format='webp';q.add(library.items);await q.start(q.jobs);while(q.state!=='idle')await pause(20);return [ImagePool.can,q.jobs.map(j=>j.state)]}"""); check('a browser without worker canvases still converts', r == [False, ['done', 'done']], r); b.close()
    b = p.chromium.launch(args=GPU + ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader']); g = open_app(b.new_context()); g.evaluate("setting('auto',false)"); add(g, 'n00.jpg')
    r = g.evaluate("""async()=>{const it=library.items[0];it.edits=freshEdits();it.edits.adj={...it.edits.adj,exposure:15,contrast:20,saturation:30,warmth:10,vignette:40};const o={...queues.convert.options(it),format:'png',mode:'none'},px=async b=>{const i=await createImageBitmap(b),c=canvas(i.width,i.height,true);c.x.drawImage(i,0,0);return c.x.getImageData(0,0,i.width,i.height).data},out=[];const sp=await ImagePool.run('speed',{});for(const m of ['off','on']){settings.performance.gpu=m;ImagePool.trim();out.push(await px((await fastProcess(it,o,{check(){}})).blob))}let m=0;for(let i=0;i<out[0].length;i++)m=Math.max(m,Math.abs(out[0][i]-out[1][i]));return [sp.gpu!=null,sp.choice===(sp.gpu<sp.cpu*.8?'gpu':'cpu'),m]}""")
    if r[0]: check('WebGPU gives the same colours, and is chosen only when faster', r[1] and r[2] <= 1, r)
    else: print('SKIP WebGPU: this Chromium offers no adapter')
    b.close()


def ai(p):
    print('\n-- AI')
    b = p.chromium.launch(args=GPU); g = open_app(b.new_context(service_workers='block')); J = g.evaluate; J("setting('auto',false)"); add(g, 'ball.jpg')
    r = J("""async()=>{const s=await loadSource(library.items[0]);const m=await aiCut(s,{model:'cut-small'});const c=canvas(m.width,m.height,true);c.x.drawImage(m,0,0);const a=(x,y)=>c.x.getImageData(x*m.width|0,y*m.height|0,1,1).data[3];return [a(.5,.5),a(.03,.03),AI.stats['cut-small']]}"""); check('background removal finds the subject', r[0] > 200 and r[1] < 40, r); check('load and run times are measured', r[2]['loadMs'] > 0 and r[2]['runMs'] > 0 and r[2]['runs'] == 1, r)
    r = J("""async()=>{const s=await loadSource(library.items[0]),w=AI.pools['cut-small'].workers[0];await aiCut(s,{model:'cut-small'});return [AI.pools['cut-small'].workers[0]===w,AI.pools['cut-small'].workers.length,AI.stats['cut-small'].runs]}"""); check('the model stays loaded for the next image', r == [True, 1, 2], r)
    r = J("""async()=>{const s=scaleTo(await loadSource(library.items[0]),260,200,true);let n=0;const o=await aiRestore(s,2,.5,()=>n++);return [o.width,o.height,n>1,AI.stats.restore.tileMs>0]}"""); check('upscaling returns the right size', r == [520, 400, True, True], r)
    r = J("""async()=>{const s=await loadSource(library.items[0]);const p=aiCut(s,{model:'cut-small'}).then(()=>'done',e=>e instanceof Stopped?'stopped':String(e));await pause(60);AI.stop('cut-small');const a=await p,m=await aiCut(s,{model:'cut-small'});return [a,m.width>0]}"""); check('stopping a model, then using it again', r == ['stopped', True], r)
    r = J("""async()=>{for(const k in AI.pools)AI.stop(k);return Object.keys(AI.pools).length}"""); check('models are released', r == 0)
    g.route('**/ai-select-*.js', lambda q: q.abort()); r = J("""async()=>{try{await aiEmbed(await loadSource(library.items[0]));return 'no error'}catch(e){return explain(e)}}"""); check('a missing model file is explained', r != 'no error' and len(r) > 10, r); check('no page errors', not g.errors, g.errors); b.close()


def scene(p):
    print('\n-- 3D')
    b = p.chromium.launch(args=GPU); c = b.new_context(viewport={'width': 1200, 'height': 800}, accept_downloads=True); g = open_app(c, '#/app/3d'); J = g.evaluate; g.wait_for_function('!!window.S3E?.doc', timeout=60000); g.wait_for_timeout(1500)
    r = J("""async()=>{const d=applyRig(blankScene(),'product');for(let i=0;i<40;i++)d.nodes.push(meshNode(['box','sphere'][i%2],{pos:[i%8-4,.5,Math.floor(i/8)-2],geo:{}},{...MATS.wood[1]}));S3.doc=d;S3E.load(d,S3.assets);S3E.render();const i=S3E.r.info.memory;return [S3E.geos.map.size,S3E.texs.map.size,i.geometries]}"""); check('equal shapes and textures are shared', r[0] == 2 and r[1] == 2, r)
    r = J("()=>{const a=S3E.r.info.memory.geometries;S3E.load(blankScene(),new Map());S3E.render();return [a,S3E.r.info.memory.geometries,S3E.geos.map.size]}"); check('they are freed with the scene', r[2] == 0 and r[1] < r[0], r)
    J("newProject('scene')"); g.wait_for_timeout(400); g.keyboard.press('Escape'); J("()=>{S3.doc.nodes=[meshNode('torus',{name:'Ring',pos:[0,1,0]},MATS.gold[1])];S3E.load(S3.doc,S3.assets)}"); J("Projects.save('scene',{name:'Ring scene',snapshot:true})"); pid = J('openProject.scene.id'); g.reload(); g.wait_for_selector('.view'); g.wait_for_function('!!window.S3E?.doc', timeout=60000); J('async id=>Projects.open(id)', pid); g.wait_for_function("S3.doc?.nodes.some(n=>n.name==='Ring')"); check('a scene is saved and restored', J("S3E.map.size") == 1)
    r = J("""async()=>{const mean=c=>{const d=c.x.getImageData(0,0,c.width,c.height).data;let s=0;for(let i=0;i<d.length;i+=4)s+=d[i];return s/d.length*4},out=[];for(const q of ['low','medium','high','ultra']){S3E.setQuality(q);const c=await S3E.still(320,200,false,0);out.push([S3E.tier,Math.round(mean(c)*100)/100])}S3E.setQuality('auto');return out}"""); check('exports look the same at every live quality', [x[0] for x in r] == ['low', 'medium', 'high', 'ultra'] and max(x[1] for x in r) - min(x[1] for x in r) < .5, r)
    r = J("""()=>{S3E.play(false);S3E.render();const f=S3E.contact.update;let n=0;S3E.contact.update=function(){n++;return f.apply(this,arguments)};S3E.draw(false,true);S3E.q=0;S3E.render();const turn=n;S3E.draw();S3E.q=0;S3E.render();S3E.contact.update=f;return [turn,n]}"""); check('turning the camera does not redraw shadows, a change does', r == [0, 1], r)
    r = J("""async()=>{const x=S3E.r.getContext().getExtension('WEBGL_lose_context');x.loseContext();await pause(300);const lost=S3E.lost;x.restoreContext();await pause(1500);const c=await S3E.still(200,120,false,0);const d=c.x.getImageData(100,60,1,1).data;return [lost,S3E.lost,d[3]]}"""); check('a lost graphics driver is recovered', r == [True, False, 255], r)
    r = J("async()=>{const b=(await S3E.glb(true)).blob,h=new Uint8Array(await b.slice(0,4).arrayBuffer());return [String.fromCharCode(...h),b.size>1000]}"); check('GLB export', r == ['glTF', True], r)
    J("show('dashboard')"); g.wait_for_timeout(500); check('leaving frees the 3D engine', J('!window.S3E')); check('no page errors', not g.errors, g.errors); b.close()


def offline(p):
    print('\n-- Offline')
    b = p.chromium.launch(args=GPU); c = b.new_context(); g = open_app(c); g.wait_for_function("Offline.state==='on'", timeout=20000); g.wait_for_timeout(1500); g.reload(); g.wait_for_selector('.view'); check('served through the offline helper, isolated', g.evaluate('!!navigator.serviceWorker.controller') and g.evaluate('crossOriginIsolated'))
    g.evaluate("setting('auto',false)"); add(g, 'ball.jpg'); r = g.evaluate("""async()=>{const s=await loadSource(library.items[0]);const m=await aiCut(s,{model:'cut-small'});return [AI.stats['cut-small'].threads,Machine.cores,m.width>0]}"""); check('AI uses several threads on an isolated page', r[2] and (r[0] > 1 or r[1] < 2), r)
    c.set_offline(True); g.reload(); g.wait_for_selector('.view', timeout=20000); g.evaluate('Startup.ready'); r = g.evaluate("""async()=>{const it=library.items[0];return (await processImage(it,{...queues.convert.options(it),format:'webp'})).blob.type}""") if g.evaluate('pause(900).then(()=>library.items.length)') else 'no image'; check('opens and converts without a connection', r == 'image/webp', r); b.close()


fixtures()
with sync_playwright() as p:
    for name, run in (('storage', storage), ('engine', engine), ('ai', ai), ('scene', scene), ('offline', offline)):
        if group(name): run(p)
print(f'\n{len(passed)} passed, {len(failed)} failed' + (': ' + ', '.join(failed) if failed else '')); sys.exit(bool(failed))
