'use strict';
/* Image workers. Each one opens a file, applies the edits, resizes and saves, all away from the page.
   They run the same drawing code as the rest of the app, copied from the functions below, so results match. */

const IMAGE_WORKER = () => `'use strict';
const Known=class extends Error{},TOO_BIG=${JSON.stringify(TOO_BIG)},LIMITS=${JSON.stringify({ side: LIMITS.side, pixels: LIMITS.pixels })};
const clamp=${clamp};const settings={svgSide:2000};const logos=new Map();
${guard}
function canvas(w,h,read){w=Math.max(1,Math.round(w));h=Math.max(1,Math.round(h));guard(w,h);const c=new OffscreenCanvas(w,h);c.x=c.getContext('2d',read?{willReadFrequently:true}:undefined);if(!c.x)throw new Error('out of memory');c.x.imageSmoothingQuality='high';return c}
const free=c=>{if(c){if(c.close)c.close();else c.width=c.height=0}};
const NO_ADJUST=${JSON.stringify(NO_ADJUST)},NO_EDITS=${JSON.stringify(NO_EDITS)},FILTERS=${JSON.stringify(FILTERS)};
let overlay=null;const drawText=()=>{},drawMark=x=>{if(overlay){x.drawImage(overlay,0,0);overlay.close();overlay=null}};   // text and logos arrive ready-drawn, because workers have no page fonts
const orientedSize=${orientedSize};
${[adjustments, pictureSize, frameOf, finalSize, renderEdits, roundRect, frame, keystone, adjustPixels, toneTables, blurPixels, scaleTo, plan, resized, bmp, plainCut, trimBox, runStep, refineMask].join('\n')}
const hasAlpha=${hasAlpha},onGrey=${onGrey},copyCanvas=${copyCanvas},freshEdits=${freshEdits};
${GPU_ADJUST}
const MIME=${JSON.stringify(Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f.mime])))},ALPHA=${JSON.stringify(Object.fromEntries(Object.entries(FORMATS).map(([k, f]) => [k, f.alpha])))};
const ALPHA_KINDS=new Set(${JSON.stringify([...ALPHA_KINDS])});
let held=null,timer;
const drop=()=>{if(held){held.bmp.close();held=null}};
async function open(key,blob){
  if(held&&key&&held.key===key)return held.bmp;drop();
  const bmp=await createImageBitmap(blob);if(bmp.width>LIMITS.side||bmp.height>LIMITS.side||bmp.width*bmp.height>LIMITS.pixels){bmp.close();throw new Error('TOOBIG')}
  held={key,bmp};return bmp;
}
const rest=()=>{clearTimeout(timer);timer=setTimeout(drop,held&&held.bmp.width*held.bmp.height>2e7?4000:15000)};
${lookAt}
${gifFrames}
${webpFrames}
${frameCount}
// Fills see-through areas in place, so a large picture is not copied once more
function flatten(c,format,bg){if(ALPHA[format]&&!bg)return;c.x.globalCompositeOperation='destination-over';c.x.fillStyle=bg||'#ffffff';c.x.fillRect(0,0,c.width,c.height);c.x.globalCompositeOperation='source-over'}
async function render(b,e){
  const a=adjustments(e),px=b.width*b.height;if(!await GpuAdjust.wanted(a,px))return renderEdits(b,e);
  const c=renderEdits(b,{...e,adj:NO_ADJUST,filter:'none',texts:[],mark:{type:'none'},radius:0,border:0,shadow:0,bg:''});if(overlay){const o=overlay;overlay=null;try{await GpuAdjust.run(c,a)}catch(x){adjustPixels(c,a)}overlay=o}else try{await GpuAdjust.run(c,a)}catch(x){adjustPixels(c,a)}
  drawMark(c.x);return frame(c,e);
}
async function save(c,format,q){
  const b=await c.convertToBlob({type:MIME[format],quality:format==='png'?undefined:format==='webp'?Math.min(.99,q/100):q/100});
  if(b.type!==MIME[format])throw new Error('NOENCODER');return b;
}
async function finish(c,o,report,pixels){
    let q=o.quality,note='';
    if(!c.x){const n=canvas(c.width,c.height,pixels);n.x.drawImage(c,0,0);if(!held||held.bmp!==c)c.close();c=n}flatten(c,o.format,o.bg);
    if(pixels){const d=c.x.getImageData(0,0,c.width,c.height).data.buffer,r={w:c.width,h:c.height,q};free(c);if(o.format==='bmp'){r.blob=new Blob([bmp(d,r.w,r.h)],{type:MIME.bmp});return{r}}if(o.format==='tiff'||o.format==='gif')r.alpha=hasAlpha(d);r.buf=d;return{r,move:[d]}}
    let out=await save(c,o.format,q);report(.8);
    const max=o.maxKB*1024||Infinity,tunable=o.format!=='png';
    for(let round=0;out.size>max&&round<6;round++){
      if(tunable){
        // Finds the highest quality that fits. Sizes grow smoothly with quality, so each try aims between the nearest known points
        // instead of the middle; a try that gains little is followed by a plain halving, so it never needs more than a few extra.
        let lo=10,hi=q-1,best=null,A=null,B=[q,Math.log(out.size)],T=Math.log(max),halve=false;
        for(let i=0;i<9&&lo<=hi;i++){
          const span=hi-lo;let m=halve?lo+hi>>1:A?Math.floor(A[0]+(T-A[1])*(B[0]-A[0])/(B[1]-A[1])):Math.round(B[0]*Math.exp((T-B[1])*.75));
          m=clamp(m,lo,hi);const n=await save(c,o.format,m);report(.8+.02*i);
          if(n.size<=max){best={b:n,m};A=[m,Math.log(n.size)];lo=m+1;if(n.size>max*.985)break}else{B=[m,Math.log(n.size)];hi=m-1;if(n.size<out.size)out=n}
          halve=hi-lo>span/2;
        }
        if(best){out=best.b;q=best.m;note='QUALITY';break}
      }
      if(!o.shrink||Math.max(c.width,c.height)<64)break;
      const k=clamp(Math.sqrt(max/out.size)*.97,.3,.9),n=scaleTo(c,c.width*k,c.height*k);free(c);c=n;out=await save(c,o.format,q);note='SMALLER';
    }
    const r={blob:out,w:c.width,h:c.height,q,note};free(c);return{r};
}
const JOBS={
  async look({key,blob,kind}){const n=await frameCount(blob,kind),b=await open(key,blob),c=lookAt(b,kind,false),t=await c.t.convertToBlob({type:c.r.alpha?'image/png':'image/jpeg',quality:.82});free(c.t);return{r:{...c.r,w:b.width,h:b.height,frames:n,thumb:t}}},
  async make({key,blob,edits,o,overlay:ov,pixels},report){
    const b=await open(key,blob);let src=b;
    if(edits){overlay=ov||null;src=await render(b,edits)}
    report(.35);const c=resized(src,o);if(src!==b&&c!==src)free(src);return finish(c,o,report,pixels);
  },
  // A run of workflow steps. Without 'out' the picture itself comes back, for a step that has to happen elsewhere.
  async flow({key,blob,bmp,edits,overlay:ov,steps,out,pixels},report,ask){
    let c=bmp||await open(key,blob);const first=c;if(edits){overlay=ov||null;c=await render(c,edits)}
    for(let i=0;i<steps.length;i++){const s=steps[i];if(s.t==='mark')overlay=await ask({w:c.width,h:c.height,mark:s});const n=await runStep(c,s,{});if(n!==c&&c!==first)free(c);c=n;report((i+1)/(steps.length+1))}
    if(bmp&&c!==bmp)bmp.close();
    if(!out){const r=c.transferToImageBitmap?c.transferToImageBitmap():bmp===c?c:await createImageBitmap(c);return{r:{bmp:r,w:r.width,h:r.height},move:[r]}}
    return finish(c,out,report,pixels);
  },
  async refine({mask,mw,mh,bmp,fine}){const o=refineMask(mask,mw,mh,bmp,fine);bmp.close();const r=o.transferToImageBitmap();return{r:{bmp:r},move:[r]}},
  async save({bmp,o,pixels},report){return finish(bmp,o,report,pixels)},
  async mode({gpu}){GpuAdjust.mode=gpu;return{r:1}},
  async speed(){return{r:await GpuAdjust.measure()}},
  async drop(){drop();return{r:1}},
};
let chain=Promise.resolve();const asked=new Map();
onmessage=({data})=>{if('reply' in data){asked.get(data.id)?.(data.reply);asked.delete(data.id);return}chain=chain.then(async()=>{const {id,job,args}=data;clearTimeout(timer);try{const {r,move}=await JOBS[job](args,p=>postMessage({id,p}),q=>new Promise(ok=>{asked.set(id,ok);postMessage({id,ask:q})}));postMessage({id,r},move||[])}catch(e){drop();postMessage({id,error:String(e&&e.message||e),known:e instanceof Known})}rest()})};
`;

const ImagePool = {
  list: [], url: '', broken: false,
  get can() { return !this.broken && typeof OffscreenCanvas !== 'undefined' && !!OffscreenCanvas.prototype.convertToBlob && typeof createImageBitmap === 'function' && settings.performance?.workers !== false; },
  spawn() {
    this.url ||= URL.createObjectURL(new Blob([IMAGE_WORKER()], { type: 'text/javascript' })); const w = { w: new Worker(this.url), calls: new Map(), n: 0, key: '', jobs: 0 };
    w.w.onmessage = ({ data }) => { const c = w.calls.get(data.id); if (!c) return; if (data.p != null) return c.tick?.(data.p); if (data.ask) return void sheetFor(data.ask).then(b => w.w.postMessage({ id: data.id, reply: b }, b ? [b] : []), () => w.w.postMessage({ id: data.id, reply: null })); w.calls.delete(data.id); w.jobs++; w.at = Date.now(); if (data.error) c.no(data.known ? new Known(data.error) : new Error(data.error)); else c.ok(data.r); };
    w.w.onerror = e => { e.preventDefault?.(); if (!w.jobs) this.broken = true; this.kill(w, new Error('worker stopped')); }; w.w.onmessageerror = () => this.kill(w, new Error('worker stopped')); this.list.push(w); const id = ++w.n; w.calls.set(id, { ok() {}, no() {} }); w.w.postMessage({ id, job: 'mode', args: { gpu: settings.performance?.gpu || 'auto' } }); w.calls.delete(id); return w;
  },
  kill(w, err = new Stopped()) { w.w.terminate(); this.list = this.list.filter(x => x !== w); w.calls.forEach(c => c.no(err)); w.calls.clear(); },
  // Prefers the worker that still has this picture open, then an idle one
  async run(job, args, { move, tick, task } = {}) {
    const w = this.list.find(x => args.key && x.key === args.key && !x.calls.size) || this.list.find(x => !x.calls.size) || (this.list.length < Machine.lanes() ? this.spawn() : this.list.reduce((a, b) => b.calls.size < a.calls.size ? b : a)); if (args.key) w.key = args.key; if (task) task.stop = () => this.kill(w);
    clearTimeout(this.idle); const p = new Promise((ok, no) => { const id = ++w.n; w.calls.set(id, { ok, no, tick }); w.w.postMessage({ id, job, args }, move || []); }); const rest = () => { clearTimeout(this.idle); this.idle = setTimeout(() => this.trim(), 45000); }; p.then(rest, rest); return p;
  },
  trim() { for (const w of [...this.list]) if (!w.calls.size) this.kill(w); },
};

// A clear sheet with the watermark on it, drawn here because workers have no page fonts
async function sheetFor({ w, h: h2, mark }) { const c = canvas(w, h2); drawMark(c.x, mark, w, h2); const b = await createImageBitmap(c); free(c); return b; }
