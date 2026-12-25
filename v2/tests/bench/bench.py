"""Same tests on any PixelVolt build:  python bench.py <folder> <out.json> [test ...]"""
import sys,json,time,os,threading,statistics as st,psutil,glob
from playwright.sync_api import sync_playwright
ROOT,OUT,ONLY=sys.argv[1],sys.argv[2],sys.argv[3:]
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'f/')
URL=os.environ.get('URL') or 'file://'+os.path.abspath(ROOT)+'/index.html#/app'
GPU=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist']
PROBE="""()=>{window.__gap={max:0,block:0,n:0};let t=performance.now();const c=new MessageChannel();c.port1.onmessage=()=>{const n=performance.now(),d=n-t;t=n;if(d>50){__gap.block+=d-50;__gap.n++}if(d>__gap.max)__gap.max=d;setTimeout(()=>c.port2.postMessage(0),4)};c.port2.postMessage(0);}"""
RES=json.load(open(OUT)) if os.path.exists(OUT) else {}
class Peak:
    def __enter__(s):
        s.on=True;s.v=0;s.t=threading.Thread(target=s.go);s.t.start();return s
    def go(s):
        me=psutil.Process()
        while s.on:
            try:
                m=0
                for c in me.children(recursive=True):
                    try:
                        if 'renderer' in ' '.join(c.cmdline()):m+=c.memory_info().rss
                    except Exception:pass
                s.v=max(s.v,m)
            except Exception:pass
            time.sleep(.1)
    def __exit__(s,*a):s.on=False;s.t.join()
def add(items):return "l=>0"
CONVERT="""async([key,opts])=>{const q=queues[key];Object.assign(q.opts,opts);const t=performance.now();q.add(library.items);q.start();
  while(q.state!=='idle'||q.jobs.some(j=>['idle','wait','work'].includes(j.state)))await new Promise(r=>setTimeout(r,10));
  return {ms:performance.now()-t,out:q.jobs.reduce((s,j)=>s+(j.out?.blob?.size||0),0),bad:q.jobs.filter(j=>j.state==='bad').length,n:q.jobs.length,dims:q.jobs[0].out&&[q.jobs[0].out.w,q.jobs[0].out.h]}}"""
def run():
    with sync_playwright() as p:
        def page():
            b=p.chromium.launch(args=GPU);g=b.new_page(viewport={'width':1360,'height':860});g.on('pageerror',lambda e:print('ERR',str(e)[:200]));g.goto(URL);g.wait_for_selector('.view',timeout=30000);g.evaluate("setting('auto',false)");g.wait_for_timeout(700);g.evaluate("show('convert')");g.wait_for_timeout(300);return b,g
        def rec(name,fn,reps=3):
            if ONLY and not any(name.startswith(o) for o in ONLY):return
            L=[]
            for i in range(reps):
                b,g=page()
                with Peak() as k:
                    try:r=fn(g)
                    except Exception as e:r={'ms':None,'error':str(e)[:200]}
                r['peakMB']=round(k.v/1e6);b.close();L.append(r)
            good=[r for r in L if r.get('ms')]
            m=sorted(good,key=lambda r:r['ms'])[len(good)//2] if good else L[0]
            m['runs']=[round(r['ms']) if r.get('ms') else None for r in L];RES[name]=m;json.dump(RES,open(OUT,'w'),indent=1);print(name,json.dumps(m)[:330],flush=True)
        def flow(files,key,opts,timeout=900000):
            def f(g):
                g.set_default_timeout(timeout);g.evaluate(PROBE);t=time.time()
                g.set_input_files('#file',files)
                g.wait_for_function("n=>library.items.length>=n&&library.items.every(i=>i.state!=='load')",arg=len(files));imp=(time.time()-t)*1000
                gi=g.evaluate("({...__gap})");r=g.evaluate(CONVERT,[key,opts]);r['importMs']=round(imp);r['convertMs']=round(r['ms']);r['ms']=imp+r['ms'];gg=g.evaluate("__gap");r['longestFreeze']=round(gg['max']);r['blocked']=round(gg['block']);r['in']=sum(os.path.getsize(x) for x in files);return r
            return f
        for n in ('01mb.jpg','10mb.jpg','25mb.png','50mb.png'):rec('convert '+n+' to webp',flow([F+n],'convert',{'format':'webp','quality':82}))
        rec('convert 10mb.jpg to png',flow([F+'10mb.jpg'],'convert',{'format':'png'}))
        batch=[F+f'b{i:03d}.jpg' for i in range(100)]
        rec('batch 100 to webp',flow(batch,'convert',{'format':'webp','quality':82}),2)
        rec('batch 100 resize 800 jpg',flow(batch,'resize',{'mode':'max','w':800,'format':'jpg','quality':85}),2)
        rec('batch 20 to avif',flow(batch[:20],'convert',{'format':'avif','quality':60}),1)
        def b500(g):
            fs=[]
            for k in range(5):
                for x in batch:
                    q=F+'x/'+f'{k}'+os.path.basename(x)
                    if not os.path.exists(q):os.makedirs(F+'x',exist_ok=True);os.link(x,q)
                    fs.append(q)
            return flow(fs,'convert',{'format':'webp','quality':82})(g)
        rec('batch 500 to webp',b500,1)
        rec('resize 96MP to 2000px',flow([F+'large.jpg'],'resize',{'mode':'max','w':2000,'format':'jpg','quality':90}))
        rec('compress 10mb under 1000KB',flow([F+'10mb.jpg'],'compress',{'format':'jpg','quality':85,'maxKB':1000}))
        def thumbs(g):
            g.evaluate(PROBE);t=time.time();g.set_input_files('#file',batch);g.wait_for_function("library.items.length>=100&&library.items.every(i=>i.state!=='load')",timeout=600000);ms=(time.time()-t)*1000;x=g.evaluate("__gap");return {'ms':ms,'n':100,'longestFreeze':round(x['max']),'blocked':round(x['block'])}
        rec('thumbnails for 100',thumbs)
        PIC="const pic=async()=>{await library.items[0].ready;return loadSource(library.items[0])};"
        def ai(js,file,reps=1):
            def f(g):
                g.set_input_files('#file',[file]);g.wait_for_function("library.items[0]?.state==='ready'",timeout=60000);g.evaluate(PROBE);r=g.evaluate("async()=>{"+PIC+"const s=await pic();const t=performance.now();"+js+"}");x=g.evaluate("__gap");r['longestFreeze']=round(x['max']);r['blocked']=round(x['block']);return r
            return f
        T2="const a=performance.now()-t;const u=performance.now();"
        rec('ai cut-out fast',ai("await aiCut(s,{model:'cut-small'});"+T2+"await aiCut(s,{model:'cut-small'});return{ms:a,warm:Math.round(performance.now()-u)}",F+'subject.webp'))
        rec('ai cut-out better',ai("await aiCut(s,{model:'cut-large'});"+T2+"await aiCut(s,{model:'cut-large'});return{ms:a,warm:Math.round(performance.now()-u)}",F+'subject.webp'),2)
        def edited(g):
            g.evaluate(PROBE);g.set_input_files('#file',[F+'10mb.jpg']);g.wait_for_function("library.items[0]?.state==='ready'",timeout=60000)
            g.evaluate("()=>{const it=library.items[0],e=freshEdits();e.adj={...e.adj,exposure:12,contrast:14,saturation:10,warmth:8,sharpen:30,vignette:20};it.edits=e;it.rev=1}")
            g.evaluate("()=>{__gap.max=0;__gap.block=0}");r=g.evaluate(CONVERT,['convert',{'format':'jpg','quality':88}]);x=g.evaluate("__gap");r['longestFreeze']=round(x['max']);r['blocked']=round(x['block']);return r
        rec('edited 24MP photo to jpg',edited)
        rec('ai upscale 600x400 x2',ai("const c=scaleTo(s,600,400,true);const t1=performance.now();await aiRestore(c,2,.5,()=>{});const a=performance.now()-t1,u=performance.now();await aiRestore(c,2,.5,()=>{});return{ms:a,warm:Math.round(performance.now()-u)}",F+'subject.webp'),2)
        def scene(g):
            g.evaluate("show('3d')");g.wait_for_function('!!window.S3E',timeout=60000);g.wait_for_timeout(1200)
            return g.evaluate("""async()=>{const d=applyRig(blankScene(),'product');for(let i=0;i<60;i++)d.nodes.push(meshNode(['box','sphere','torus','cylinder'][i%4],{pos:[(i%10-4.5)*1.3,.7,(Math.floor(i/10)-3)*1.4],geo:{}},{...MATS[['plastic','chrome','gold','wood'][i%4]][1]}));d.nodes.push(partNode('snow'));const S=window.S3E;const t0=performance.now();S.load(d,new Map());S.render();const load=performance.now()-t0;const g=S.r.getContext(),px=new Uint8Array(4);const t=performance.now();for(let i=0;i<10;i++){S.clock+=.03;S.render();g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,px)}const frame=(performance.now()-t)/10;const u=performance.now();const c=await S.still(1920,1080,false,0);const still=performance.now()-u;const i=S.r.info;return{ms:frame,loadMs:Math.round(load),still1080:Math.round(still),geometries:i.memory.geometries,textures:i.memory.textures}}""")
        rec('3d scene frame, 60 objects',scene)
        def save(g):
            g.set_input_files('#file',[F+'01mb.jpg',F+'b000.jpg',F+'b001.jpg']);g.wait_for_function("library.items.length===3&&library.items.every(i=>i.state!=='load')",timeout=60000)
            g.evaluate("openDesignWith(library.items)");g.wait_for_timeout(2500);g.evaluate(PROBE)
            r=g.evaluate("""async()=>{const t=performance.now();await Projects.save('design',{name:'Bench',snapshot:true,quiet:true});const first=performance.now()-t;const L=[];for(let i=0;i<5;i++){DX.doc.layers[0].x+=3;const u=performance.now();await Projects.save('design',{snapshot:true,quiet:true});L.push(performance.now()-u)}const id=openProject.design.id;const v=performance.now();await Projects.open(id);await new Promise(r=>setTimeout(r,0));while(!DX.doc||DX.doc.layers.length<3)await new Promise(r=>setTimeout(r,5));const e=navigator.storage?.estimate?await navigator.storage.estimate():{};return{ms:first,again:Math.round(L.sort((a,b)=>a-b)[2]),open:Math.round(performance.now()-v),storedMB:Math.round((e.usage||0)/1e5)/10}}""");return r
        rec('project save',save)
run()
