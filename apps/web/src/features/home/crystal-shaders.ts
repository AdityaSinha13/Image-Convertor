/* WebGL shaders for the crystal: its glass, the solid logo inside, the ring, the dust, the sky and the glow. */
const HEAD = 'precision highp float;\n';
const NOISE =
  'float h1(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.;a*=.5;}return s;}\n';
const ENV =
  'uniform vec3 uPtr;const vec3 MAG=vec3(.80,.22,1.),VIO=vec3(.42,.18,1.),CYA=vec3(.22,.68,1.);vec3 env(vec3 d){vec3 c=mix(vec3(.02,.012,.07),vec3(.13,.05,.36),smoothstep(-.7,.9,d.y));c+=CYA*pow(max(dot(d,normalize(vec3(-.75,.45,.5))),0.),14.)*1.7;c+=MAG*pow(max(dot(d,normalize(vec3(.8,-.15,.45))),0.),12.)*1.5;c+=VIO*pow(max(dot(d,normalize(vec3(.1,.95,-.3))),0.),6.)*1.3;c+=vec3(.95,.92,1.)*smoothstep(.07,.0,abs(d.x*.55+d.y-.42))*smoothstep(.0,.5,d.z)*1.1;c+=vec3(1.,.93,1.)*pow(max(dot(d,uPtr),0.),48.)*2.6;return c;}\n';
export const VS =
  HEAD +
  'attribute vec3 p,n;attribute vec4 d;uniform mat4 uP,uM;varying vec3 vW,vN,vO;varying vec4 vD;void main(){vec4 w=uM*vec4(p,1.);vW=w.xyz;vN=mat3(uM)*n;vO=p;vD=d;gl_Position=uP*w;}';
export const GLASS =
  HEAD +
  NOISE +
  ENV +
  `uniform vec3 uEye;uniform float uHue,uLit,uGlow,uA,uT;uniform mat4 uM;varying vec3 vW,vN,vO;varying vec4 vD;
void main(){vec3 V=normalize(vW-uEye),N=normalize(vN);float back=1.;if(dot(N,V)>0.){N=-N;back=.55;}
 float a=vn(vO.xy*4.+uHue*9.)+vn(vO.yz*5.),b=vn(vO.zx*4.5+3.);N=normalize(N+(vec3(a,b,a*b)-vec3(1.,.5,.5))*.16);
 float F=pow(1.-abs(dot(N,V)),2.6);vec3 rl=env(reflect(V,N)),rr=env(refract(V,N,.74));
 float h=clamp(uHue+vO.x*.16+vO.y*.35,0.,1.);vec3 T=h<.5?mix(CYA,VIO,h*2.):mix(VIO,MAG,h*2.-1.);
 float e=min(min(vD.x,vD.y),min(vD.z,vD.w)),px=length(uEye-vW)*.0011;float line=smoothstep(.015+px,px*.3,e),halo=exp(-e*15.);
 float v=pow(1.-abs(vn(vO.xy*3.1+vO.z*2.+uHue*5.)*2.-1.),11.);
 vec3 c=rr*(.9+1.3*T)+rl*(.75+2.*F)+T*(halo*1.05+v*.6+.10)+mix(T,vec3(1.),.68)*line*1.25;
 c*=back*(1.05+uLit*.75);float al=clamp(.34+F*.6+halo*.35+line*.8+v*.25,0.,1.)*uA;
 if(uGlow>.5){float l=max(c.r,max(c.g,c.b));c*=smoothstep(.62,1.35,l);}
 gl_FragColor=vec4(c*al,al);}`;
export const SOLID =
  HEAD +
  ENV +
  `uniform vec3 uEye;uniform float uGlow,uA;varying vec3 vW,vN,vO;varying vec4 vD;
void main(){vec3 V=normalize(vW-uEye),N=normalize(vN);float g=clamp((vO.x+vO.y)*.36+.5,0.,1.);vec3 T=g<.45?mix(vec3(.93,.30,1.),vec3(.58,.20,1.),g/.45):mix(vec3(.58,.20,1.),vec3(.36,.36,1.),(g-.45)/.55);
 float side=1.-smoothstep(.5,.9,abs(normalize(vN).z)),l=.42+.55*max(dot(N,normalize(vec3(-.4,.7,.8))),0.)+.4*max(dot(N,uPtr),0.);float e=min(vD.y,vD.w);
 vec3 c=T*l*.92+env(reflect(V,N))*.22+side*(mix(T,vec3(1.),.5)*.55*exp(-e*16.)-T*.28);if(uGlow>.5)c*=.34;gl_FragColor=vec4(c*uA,uA);}`;
export const RING =
  HEAD +
  `uniform float uT,uA,uGlow;varying vec3 vW,vN,vO;varying vec4 vD;void main(){float a=atan(vO.z,vO.x);float s=pow(.5+.5*sin(a-uT*.7),9.)+.5*pow(.5+.5*sin(a*1.-uT*.35+2.6),14.);vec3 c=mix(vec3(.42,.2,1.),vec3(.86,.6,1.),s)*(.34+1.7*s);gl_FragColor=vec4(c*uA*(uGlow>.5?.9:1.),uA*.4);}`;
export const DOTV =
  HEAD +
  'attribute vec4 p;uniform mat4 uP;uniform float uT,uPx,uY;varying float vA;varying float vH;void main(){vec3 w=p.xyz;w.x+=sin(uT*.11+p.w*40.)*.35;w.y+=mod(uT*(.03+p.w*.05)+p.w*13.,1.)*1.6-.8+uY;vA=.35+.65*pow(.5+.5*sin(uT*(.5+p.w*1.7)+p.w*50.),2.);vH=p.w;gl_Position=uP*vec4(w,1.);gl_PointSize=uPx*(.7+p.w*p.w*2.6)/gl_Position.w*8.;}';
export const DOTF =
  HEAD +
  'varying float vA,vH;void main(){float d=length(gl_PointCoord-.5)*2.;float a=exp(-d*d*5.)*vA;vec3 c=vH>.93?vec3(1.,.72,.4):mix(vec3(.62,.42,1.),vec3(.8,.92,1.),fract(vH*7.));gl_FragColor=vec4(c*a,0.);}';
export const QV = HEAD + 'attribute vec2 p;varying vec2 u;void main(){u=p*.5+.5;gl_Position=vec4(p,0.,1.);}';
export const SKY =
  HEAD +
  NOISE +
  `varying vec2 u;uniform vec2 uR;uniform float uT,uHero;uniform vec3 uPtr;void main(){vec2 q=(u-.5)*vec2(uR.x/uR.y,1.);float t=uT*.02;
 vec2 w=vec2(fb(q*1.6+t),fb(q*1.6-t+9.));float n=fb(q*2.1+w*1.5+vec2(t,-t*.6));float m=smoothstep(.42,.95,n);
 vec3 c=vec3(.026,.022,.058);c+=vec3(.20,.07,.46)*m*.8*(.5+.5*smoothstep(-.4,.7,q.x+q.y*.6));c+=vec3(.03,.13,.33)*smoothstep(.5,.95,fb(q*1.7+w+31.))*.7;
 vec2 o1=vec2(.52+.10*sin(t*5.),.06+.08*cos(t*4.)),o2=vec2(-.62+.07*cos(t*3.6),.34);c+=vec3(.26,.08,.62)*exp(-dot(q-o1,q-o1)*4.6)*.62;c+=vec3(.05,.12,.42)*exp(-dot(q-o2,q-o2)*6.)*.45;c+=vec3(.16,.08,.34)*exp(-dot(q-uPtr.xy*.55,q-uPtr.xy*.55)*9.)*.5;
 vec2 pc=q-vec2(.05,-2.52-.42*(1.-uHero)-.085*smoothstep(1.05,.75,uR.x/uR.y));float r=length(pc)-2.13;float top=exp(-pow(pc.x*1.05,2.));float land=smoothstep(.004,-.02,r);
 c=mix(c,vec3(.018,.012,.045)+vec3(.12,.05,.3)*exp(r*9.)*top*(.6+.6*fb(pc*9.)),land*uHero);c+=(vec3(.46,.24,1.)*exp(-abs(r)*16.)*.75+vec3(.8,.72,1.)*exp(-abs(r)*130.)*.8)*top*uHero;
 c*=1.-.35*dot(q*vec2(.55,1.),q*vec2(.55,1.));gl_FragColor=vec4(c,1.);}`;
export const COPY =
  HEAD +
  NOISE +
  'varying vec2 u;uniform sampler2D uS;uniform float uK,uT;void main(){vec3 c=texture2D(uS,u).rgb*uK;c+=(h1(u*913.+fract(uT))-.5)/210.;gl_FragColor=vec4(c,1.);}';
export const BLUR =
  HEAD +
  'varying vec2 u;uniform sampler2D uS;uniform vec2 uD;void main(){vec3 c=texture2D(uS,u).rgb*.196;c+=(texture2D(uS,u+uD*1.41).rgb+texture2D(uS,u-uD*1.41).rgb)*.297;c+=(texture2D(uS,u+uD*3.29).rgb+texture2D(uS,u-uD*3.29).rgb)*.094;c+=(texture2D(uS,u+uD*5.2).rgb+texture2D(uS,u-uD*5.2).rgb)*.011;gl_FragColor=vec4(c,1.);}';
