'use strict';
/* Colour adjustments on the graphics card, through WebGPU. This text runs inside each image worker.
   It is used only after a quick test on this device shows that it beats the processor, copying included.
   No WebGPU, a lost device, too little memory or any error means the processor does the same work instead. */

const GPU_ADJUST = `
const GPU_CODE=\`
struct P{w:u32,h:u32,y0:u32,n:u32,vig:f32,mixed:u32,full:u32,pad:u32,m0:vec4f,m1:vec4f,m2:vec4f};
@group(0) @binding(0) var<storage,read> src:array<u32>;
@group(0) @binding(1) var<storage,read_write> dst:array<u32>;
@group(0) @binding(2) var<storage,read> lut:array<u32,256>;
@group(0) @binding(3) var<uniform> p:P;
@compute @workgroup_size(128) fn main(@builtin(global_invocation_id) id:vec3u){
  let i=id.x+id.y*8388480u;if(i>=p.n){return;}
  let v=src[i];let t=vec3u(lut[v&255u]&255u,(lut[(v>>8u)&255u]>>8u)&255u,(lut[(v>>16u)&255u]>>16u)&255u);var c=vec3f(t);
  if(p.mixed==1u){c=round(clamp(vec3f(dot(p.m0.xyz,c),dot(p.m1.xyz,c),dot(p.m2.xyz,c)),vec3f(0.),vec3f(255.)));}
  if(p.vig!=0.){let x=f32(i%p.w)/f32(p.w)-.5;let y=f32(i/p.w+p.y0)/f32(p.h)-.5;let r=clamp((sqrt(x*x+y*y)*1.414-.35)/.65,0.,1.);c=round(clamp(c*(1.-p.vig*r*r*(3.-2.*r)*.9),vec3f(0.),vec3f(255.)));}
  let o=vec3u(c);dst[i]=o.x|(o.y<<8u)|(o.z<<16u)|(v&0xff000000u);
}\`;
const GpuAdjust={
  dev:null,off:false,mode:'auto',choice:null,ready:null,
  async open(){
    if(this.off||!navigator.gpu)return null;
    return this.ready??=(async()=>{try{
      const ad=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});if(!ad)return null;const big=Math.min(ad.limits.maxStorageBufferBindingSize,ad.limits.maxBufferSize,536870912);
      const d=await ad.requestDevice({requiredLimits:{maxStorageBufferBindingSize:big,maxBufferSize:big}});d.lost.then(()=>{this.dev=null;this.ready=null;this.off=true});
      this.info=ad.info||{};this.soft=!!(ad.isFallbackAdapter||this.info.isFallbackAdapter||/swiftshader|llvmpipe|software/i.test((this.info.description||'')+(this.info.architecture||'')+(this.info.device||'')));this.max=big;this.pipe=d.createComputePipeline({layout:'auto',compute:{module:d.createShaderModule({code:GPU_CODE}),entryPoint:'main'}});return this.dev=d}catch(e){return null}})();
  },
  can(a){return !(a.sharpen>0||a.blur>0)&&!!(a.exposure||a.brightness||a.contrast||a.warmth||a.tint||a.saturation||a.gray||a.sepia||a.vignette)},
  async wanted(a,px){
    if(this.mode==='off'||!this.can(a)||px<2e6||!await this.open())return false;if(this.mode==='on')return true;
    if(this.choice==null)await this.measure();return this.choice==='gpu';
  },
  async run(c,a){
    const d=await this.open();if(!d)throw new Error('nogpu');const {width:w,height:h}=c,im=c.x.getImageData(0,0,w,h),px=new Uint32Array(im.data.buffer),{R,G,B,m}=toneTables(a),lut=new Uint32Array(256);for(let i=0;i<256;i++)lut[i]=R[i]|G[i]<<8|B[i]<<16;
    const rows=Math.max(1,Math.min(h,Math.floor(Math.min(this.max,268435456)/4/w))),U=GPUBufferUsage,mk=(size,usage)=>d.createBuffer({size,usage});d.pushErrorScope('out-of-memory');d.pushErrorScope('validation');
    const N=w*rows*4,src=mk(N,U.STORAGE|U.COPY_DST),dst=mk(N,U.STORAGE|U.COPY_SRC),out=mk(N,U.MAP_READ|U.COPY_DST),lb=mk(1024,U.STORAGE|U.COPY_DST),ub=mk(80,U.UNIFORM|U.COPY_DST);d.queue.writeBuffer(lb,0,lut);
    const bind=d.createBindGroup({layout:this.pipe.getBindGroupLayout(0),entries:[src,dst,lb,ub].map((buffer,binding)=>({binding,resource:{buffer}}))}),mixed=a.saturation||a.gray||a.sepia?1:0;
    try{
      for(let y=0;y<h;y+=rows){
        const n=Math.min(rows,h-y)*w,ab=new ArrayBuffer(80),iu=new Uint32Array(ab),f=new Float32Array(ab);iu.set([w,h,y,n]);f[4]=(a.vignette||0)/100;iu[5]=mixed;f.set([m[0],m[1],m[2]],8);f.set([m[3],m[4],m[5]],12);f.set([m[6],m[7],m[8]],16);
        d.queue.writeBuffer(ub,0,ab);d.queue.writeBuffer(src,0,px,y*w,n);const e=d.createCommandEncoder(),s=e.beginComputePass();s.setPipeline(this.pipe);s.setBindGroup(0,bind);const g=Math.ceil(n/128);s.dispatchWorkgroups(Math.min(g,65535),Math.ceil(g/65535));s.end();e.copyBufferToBuffer(dst,0,out,0,n*4);d.queue.submit([e.finish()]);
        await out.mapAsync(GPUMapMode.READ,0,n*4);px.set(new Uint32Array(out.getMappedRange(0,n*4)),y*w);out.unmap();
      }
      const bad=(await d.popErrorScope())||(await d.popErrorScope());if(bad){this.off=true;throw new Error('gpu '+bad.message)}
    }finally{for(const b of [src,dst,out,lb,ub])b.destroy()}
    c.x.putImageData(im,0,0);
  },
  // Same picture, both ways. The first run on the card includes start-up, so the second one counts.
  async measure(){
    const a={...NO_ADJUST,exposure:10,contrast:10,saturation:12,vignette:10},c=canvas(1600,1250,true);c.x.fillStyle='#6a5';c.x.fillRect(0,0,1600,1250);const time=async f=>{let b=1e9;for(let i=0;i<2;i++){const t=performance.now();await f();b=Math.min(b,performance.now()-t)}return b/2};
    const cpu=await time(async()=>adjustPixels(c,a));let gpu=null;if(await this.open())try{gpu=await time(()=>this.run(c,a))}catch(e){gpu=null}free(c);this.choice=gpu!=null&&gpu<cpu*.8?'gpu':'cpu';return{cpu,gpu,choice:this.choice,name:[this.info?.vendor,this.info?.architecture,this.info?.description].filter(Boolean).join(' '),soft:!!this.soft,available:!!navigator.gpu};
  },
};`;
