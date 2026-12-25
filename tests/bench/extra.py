"""More before/after timings, over a local web server:  python extra.py <folder> [<folder> ...]"""
import http.server,sys,threading,os,time,json,statistics as st,functools
from playwright.sync_api import sync_playwright
F=os.path.join(os.path.dirname(os.path.abspath(__file__)),'f/');GPU=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--ignore-gpu-blocklist'];out={}
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s,*a):pass
with sync_playwright() as p:
    for root in sys.argv[1:]:
        srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Q,directory=os.path.abspath(root)));threading.Thread(target=srv.serve_forever,daemon=True).start();U=f'http://localhost:{srv.server_port}/index.html#/app';R=out[os.path.basename(os.path.abspath(root))]={}
        L=[]
        for i in range(5):
            b=p.chromium.launch(args=GPU);g=b.new_page();t=time.time();g.goto(U);g.wait_for_selector('.view');L.append((time.time()-t)*1000);b.close()
        R['open the app, nothing cached']=round(st.median(L))
        b=p.chromium.launch(args=GPU);g=b.new_page(viewport={'width':1360,'height':860});g.goto(U);g.wait_for_selector('.view');g.wait_for_timeout(4000);g.reload();g.wait_for_selector('.view');g.wait_for_timeout(1000);g.evaluate("setting('auto',false)");R['threads for AI']=g.evaluate('globalThis.crossOriginIsolated?Math.min(4,navigator.hardwareConcurrency):1')
        g.set_input_files('#file',[F+'subject.webp']);g.wait_for_function("library.items[0]?.state==='ready'")
        for m in('cut-small','cut-large'):
            R[f'AI cut-out, {m}, model loaded']=g.evaluate("async m=>{const s=await loadSource(library.items[0]);await aiCut(s,{model:m});const L=[];for(let i=0;i<3;i++){const t=performance.now();await aiCut(s,{model:m});L.push(performance.now()-t)}AI.stop(m);return Math.round(L.sort((a,b)=>a-b)[1])}",m)
        import shutil
        for i in range(8):shutil.copy(F+'subject.webp',f'/tmp/s{i}.webp')
        g.set_input_files('#file',[f'/tmp/s{i}.webp' for i in range(8)]);g.wait_for_function("library.items.length===9&&library.items.every(i=>i.state==='ready')")
        g.evaluate("()=>{removeItems([library.items[0]]);flowMem.flow=FLOWS.listing[1]();show('workflows')}");g.wait_for_timeout(5000);R['workflow steps']=g.evaluate("flowMem.flow.steps.filter(s=>s.on).map(s=>s.t).join()");t=time.time();g.click('#fl-go');g.wait_for_selector('#fl-dl',timeout=120000);R['AI product workflow, 8 photos']=round((time.time()-t)*1000)
        # 200 saved projects of 3 MB each worth of shared pictures
        R['list 200 projects']=g.evaluate("""async()=>{const pic=new Blob([new Uint8Array(300000).map((_,i)=>i*7)],{type:'image/png'}),c=canvas(360,270);c.x.fillStyle='#a5f';c.x.fillRect(0,0,360,270);const th=c.toDataURL('image/webp',.8),d={w:800,h:600,bg:{type:'none'},layers:Array.from({length:30},(_,i)=>({id:i,type:'text',text:'x'.repeat(200)}))};
          for(let i=0;i<200;i++){if(typeof ProjectRepo!=='undefined')await ProjectRepo.save({id:'b'+i,name:'P'+i,kind:'design'},{data:d,assets:{a:pic},thumb:th});else await DB.put('projects',{id:'b'+i,kind:'design',name:'P'+i,created:1,updated:i,data:d,assets:{a:pic},thumb:th})}
          const L=[];for(let k=0;k<5;k++){const t=performance.now();const l=typeof ProjectRepo!=='undefined'?await Projects.list():await DB.all('projects');if(l.length<200)throw 0;L.push(performance.now()-t)}return Math.round(L.sort((a,b)=>a-b)[2]*10)/10}""")
        R['stored for those, MB']=g.evaluate("navigator.storage.estimate().then(e=>Math.round(e.usageDetails?.indexedDB/1e5)/10)")
        if g.evaluate("typeof AssetRepo!=='undefined'"):
            R['2,000 assets: first list, search, tag']=g.evaluate("""async()=>{const rows=Array.from({length:2000},(_,i)=>({id:'z'+i,name:'photo '+i+'.jpg',assetType:'image',mimeType:'image/jpeg',size:i,blobId:'x'+i,thumbnailId:'',tags:i%10?[]:['sale'],folderId:'',favourite:0,createdAt:i,updatedAt:i}));await Store.putMany('assets',rows);const T=async f=>{const t=performance.now();await f();return Math.round(performance.now()-t)};return [await T(()=>AssetRepo.list()),await T(()=>AssetRepo.list({text:'photo 19'})),await T(()=>AssetRepo.list({tag:'sale'}))]}""")
        b.close();print(root,json.dumps(R,indent=1),flush=True)
json.dump(out,open('extra.json','w'),indent=1)
