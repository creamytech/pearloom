/**
 * The scene engine: a small WebGL2 renderer made for one job, a place in soft
 * light that has no frame. The ground runs out into the page itself, through
 * mist, wet paint, hatching or gold dust depending on the style. While it moves
 * it draws a good picture; when it stops it keeps adding light until it looks
 * photographed, then stops drawing, so a phone in someone's hand stays cool.
 */
import type { Scene, Style, Hour } from '../lib/scene';
import type { Ground, Set3 } from './place';
import { orbit, shot, type Shot } from './shots';
import { SLOTS, palette, light, blend, lin, type Light } from './paint';

const BASE = '/kit/';
const STYLE_ID: Record<Style, number> = { natural: 0, porcelain: 1, watercolor: 2, ink: 3, papercut: 4, candlelit: 5, clay: 6, gilded: 7 };
const slot = (s: (typeof SLOTS)[number]) => SLOTS.indexOf(s);

interface PartFile { v: number; lo: number[]; span: number[]; data: ArrayBuffer; at: number; idx: Uint16Array | Uint32Array; glass: [number, number] }
const files = new Map<string, Promise<PartFile>>();

export function loadPart(name: string): Promise<PartFile> {
  let p = files.get(name);
  if (!p) {
    p = (async () => {
      const res = await fetch(`${BASE}${name}.bin`);
      if (!res.ok || !res.body) throw new Error(`No part ${name}`);
      const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
      const len = new DataView(buf).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, len))) as { v: number; i: number; lo: number[]; span: number[]; g: [string, number, number][] };
      const at = 4 + len, nrm = new Int8Array(buf, at + h.v * 8, h.v * 4), ia = at + h.v * 12, idx = h.v < 65536 ? new Uint16Array(buf, ia, h.i) : new Uint32Array(buf.slice(ia), 0, h.i);
      let glass: [number, number] = [0, 0];
      for (const [s, a, n] of h.g) { const id = SLOTS.indexOf(s as 'wall'); for (let i = a; i < a + n; i++) nrm[idx[i] * 4 + 3] = id; if (s === 'glass') glass = [a, n]; }
      return { v: h.v, lo: h.lo, span: h.span, data: buf, at, idx, glass };
    })();
    p.catch(() => files.delete(name));
    files.set(name, p);
  }
  return p;
}

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec4 iAt; layout(location=3) in float iS; layout(location=4) in vec4 aCol;
uniform float uGrow; uniform bool uAll, uLand; uniform vec3 uEye; uniform vec4 uFade, uPool;
uniform mat4 uVP; uniform vec3 uLo, uSpan;
#ifndef DEPTH
out vec3 vP; out vec3 vN; out vec4 vC; flat out int vS; out float vH, vK;
#endif
out float vM;
${NOISE}
float there(vec2 q,float d){ float n=fbm(q*.21+3.)-.47; float r=length(q-uPool.xy)+n*(uPool.w-uPool.z)*1.5; d+=n*(uFade.y-uFade.x)*1.4*step(d,uFade.z);
  return (1.-smoothstep(uPool.z,uPool.w,r))*smoothstep(uFade.x,uFade.y,d)*(1.-smoothstep(uFade.z,uFade.w,d)); }
invariant gl_Position;
void main(){
  // The ground and everything built on it is one piece, so it is asked about corner by corner.
  bool earth=uLand;
  vec3 p=(uLo+aPos.xyz*uSpan)*iS; if(uGrow<1.&&!earth){ float t=clamp(uGrow*2.6-length(iAt.xy)*.075-fract(iAt.w*7.31)*.22,0.,1.)-1.; p*=vec3(vec2(1.+t*t*t),1.+t*t*(2.6*t+1.6)); }
  if(uGrow<1.&&uLand&&aCol.a>.99&&int(aNrm.w*127.+.5)!=${SLOTS.indexOf('ground')}){ float t=clamp(uGrow*2.4-length(p.xy)*.05,0.,1.); p.z-=(1.-t*t*(3.-2.*t))*2.5; }
  // What the camera is about to walk into sinks out of the way instead of turning to glass.
  float sunk=earth||uAll?1.:smoothstep(uFade.x+(uFade.y-uFade.x)*.55,uFade.y*1.06,distance(uEye,iAt.xyz+vec3(0,0,.6))); p*=sunk;
  float c=cos(iAt.w), s=sin(iAt.w);
  p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)+iAt.xyz;
  gl_Position=uVP*vec4(p,1.); vM=1.;
  // A tree goes all at once, by where it stands; the ground goes inch by inch.
  if(!uAll){ vM=there(earth?p.xy:iAt.xy,distance(uEye,earth?p:vec3(iAt.xy,min(p.z,iAt.z+1.)))); if(!earth&&vM<.004) gl_Position=vec4(2.,2.,2.,1.); }
#ifndef DEPTH
  vP=p; vN=vec3(aNrm.x*c-aNrm.y*s,aNrm.x*s+aNrm.y*c,aNrm.z); vC=aCol; vH=aPos.w; vK=earth?smoothstep(uFade.y*.95,uFade.y*1.4,distance(uEye,p)):smoothstep(.72,1.,sunk); vS=int(aNrm.w*127.+.5);
#endif
}`;
const FS_DEPTH = `#version 300 es
precision highp float; in float vM; void main(){ if(vM<.004) discard; }`;


/** How many of the lights are the sun. They get the sharp shadows; the sky's are soft anyway. */
const SUNS = 8;
const FS = (K: number) => `#version 300 es
precision highp float; precision highp sampler2DArrayShadow;
in vec3 vP; in vec3 vN; in vec4 vC; flat in int vS; in float vH; in float vM; in float vK;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oA;
uniform sampler2DArrayShadow uSh, uSk; uniform sampler2D uMap; uniform float uReach; uniform vec2 uBias; uniform mat4 uLM[${K}]; uniform vec3 uLD[${K}]; uniform vec3 uLC[${K}];
uniform vec4 uPal[${SLOTS.length}]; uniform vec3 uEye; uniform vec4 uPt[10]; uniform int uPn; uniform vec3 uPc; uniform float uSnow, uLamps; uniform vec3 uShade; uniform vec4 uJit; uniform int uStyle; uniform vec3 uSky, uBounce, uSunD, uSunC; uniform bool uSoft;
${NOISE}
const int S_PANE=${slot('pane')}, S_METAL=${slot('metal')}, S_GLOW=${slot('glow')}, S_LEAF=${slot('leaf')}, S_LEAF2=${slot('leaf2')}, S_FA=${slot('flowerA')}, S_FC=${slot('flowerC')}, S_GLASS=${slot('glass')}, S_GROUND=${slot('ground')}, S_CLOTH=${slot('cloth')}, S_ROOF=${slot('roof')}, S_WALL=${slot('wall')}, S_WHITE=${slot('white')}, S_CORE=${slot('core')}, S_BLACK=${slot('black')};
float shade(int i, vec3 p, vec3 n){
  if(distance(p.xy,uShade.xy)>uShade.z) return 1.;
  bool sun=i<${SUNS}; vec4 q=uLM[i]*vec4(p+n*(sun?uBias.x:uBias.y),1.);
  // Every pixel starts somewhere of its own and then goes round evenly, so the grain is gone in a few frames rather than a few hundred.
  float a=uSoft?(h1(gl_FragCoord.xy)+float(i)*.7548+uJit.z)*6.2832:0.;
  vec2 o=uSoft?vec2(cos(a),sin(a))*(sun?uJit.x:uJit.y):vec2(0.);
  return sun?texture(uSh,vec4(q.xy+o,float(i),q.z-.0011)):texture(uSk,vec4(q.xy+o,float(i-${SUNS}),q.z-.0016));
}
void main(){
  if(vM<.004) discard;
  int s=vS; vec3 n=normalize(vN), v=normalize(uEye-vP); vec4 pal=uPal[s]; vec3 alb=pal.rgb; float rough=pal.a;
  if(uStyle==4&&(s==S_LEAF||s==S_LEAF2||(s>=S_FA&&s<=S_FC))) n=normalize(floor(n*2.2+.5)+vec3(0.,0.,.01));
  bool leafy=s==S_LEAF||s==S_LEAF2||(s>=S_FA&&s<=S_FC), ground=s==S_GROUND, paved=ground&&uReach>0.; vec3 map=texture(uMap,vP.xy/max(uReach,.1)*.5+.5).rgb; bool water=ground&&(vC.a<.5||paved&&map.g>.5); float road=paved&&!water?map.r:0.;
  if(!leafy&&dot(n,v)<0.) n=-n;
  if(ground){ alb=pow(vC.rgb,vec3(2.2)); if(paved){ alb=water?mix(vec3(.40,.64,.62),vec3(.12,.34,.43),smoothstep(.5,1.,map.g)):mix(alb,vec3(.44,.50,.24),map.b*.6*(1.-uSnow)); alb=mix(alb,uStyle==5?vec3(.62,.53,.42):vec3(.90,.85,.77),road*.92); } } else alb*=pow(vC.rgb,vec3(2.2));
  float px=max(length(dFdx(vP.xy)),length(dFdy(vP.xy)));
  if(uStyle==1&&ground) alb=mix(vec3(.95,.945,.935),alb,.1);
  if(uStyle==7&&ground) alb=mix(uPal[S_WALL].rgb,alb,water?.12:.05);
  // An engraver leaves the ground as paper and spends the ink on the house, the trees and the water.
  if(uStyle==3&&paved) alb=water?vec3(.17):mix(vec3(.80),vec3(1.),road);
  if(road>0.){ if(uStyle==1) alb=mix(alb,uPal[S_ROOF].rgb*.55+.42,road*.8); else if(uStyle==7) alb=mix(alb,uPal[S_METAL].rgb*.55,road); }
  float flatten=uStyle==4?.35:1.; if(!ground) alb*=1.+(vH-.5)*.95*flatten;
  if(ground&&!water&&uStyle!=4){ float g=fbm(vP.xy*9.)-.5; alb*=1.+g*.16*(1.-smoothstep(.02,.09,px))*(1.-road); n=normalize(n+vec3(vn(vP.xy*34.)-.5,vn(vP.xy*34.+9.)-.5,0.)*(uStyle==6?.12:.3)*(1.-smoothstep(.006,.024,px))*(1.-road*.8)); }
  if(s==S_WALL&&uStyle==0) alb*=1.+(fbm(vP.xz*3.+vP.yx*2.)-.5)*.07;
  if(uStyle==6) n=normalize(n+(vec3(fbm(vP.xy*5.+vP.z*4.),fbm(vP.yz*5.+3.),fbm(vP.xz*5.+7.))-.47)*.42);
  if(uStyle==1&&water) alb=mix(vec3(.62,.74,.8),uPal[S_ROOF].rgb*.7+.3,.75);
  if(uSnow>0.&&!water&&s!=S_GLOW&&s!=S_PANE&&s!=S_CLOTH&&uStyle!=3){ float k=smoothstep(.32,.72,n.z+(vn(vP.xy*6.)-.5)*.3)*uSnow; if(ground) k*=.0; if(s==S_CORE)k=0.; alb=mix(alb,vec3(.9,.92,.96),k); }
  if(water){ n=normalize(vec3((vn(vP.xy*vec2(3.,7.))-.5)*.16+(vn(vP.xy*13.)-.5)*.07,(vn(vP.xy*vec2(3.,7.)+31.)-.5)*.2,1.)); rough=.08; }
  float met=s==S_METAL||(uStyle==7&&(rough>.29&&rough<.31))?1.:0.;
  vec3 dif=vec3(0.); float sunv=0.; float wrap=leafy?.38:uStyle==6?.22:0.;
  for(int i=0;i<${K};i++){
    float d=dot(n,uLD[i]); if(leafy&&d<0.) d=-d*.35; d=max(0.,(d+wrap)/(1.+wrap));
    float vis=d>0.?mix(1.,shade(i,vP,leafy?uLD[i]*2.:n),vK):0.; /* its shadow still has its full size, and it would be standing in it */ if(i<${SUNS}) sunv+=vis/${SUNS}.;
    if(uStyle==4) d=i<${SUNS}?step(.1,d)*.78:mix(d,.62,.7);
    dif+=uLC[i]*d*vis;
  }
  dif+=uBounce*(.5-.5*n.z)+uSky*.045;
  vec3 pts=vec3(0.); for(int i=0;i<uPn;i++){ vec3 l=uPt[i].xyz-vP; float d2=dot(l,l), r=uPt[i].w; float w=max(0.,1.-d2/(r*r)); pts+=uPc*w*w*(.25+.75*max(0.,dot(n,l)/sqrt(d2+1e-4)))/(1.+d2*.9); }
  dif+=pts*uLamps;
  vec3 r=reflect(-v,n); float f0=met>.5?1.:rough<.3?.06:.035, fr=f0+(1.-f0)*pow(1.-max(0.,dot(n,v)),5.)*(1.-rough*.85);
  float env=smoothstep(-.35,.9,r.z); vec3 sky=mix(uBounce*1.5,uSky*1.25,env)+uSunC*.10*smoothstep(.55,.95,dot(r,normalize(uSunD+vec3(.5,-.2,.5))));
  vec3 h=normalize(uSunD+v); float g=mix(600.,10.,sqrt(rough)); float sp=pow(max(0.,dot(n,h)),g)*(g+8.)/25.13*sunv;
  vec3 c;
  if(met>.5) c=alb*(sky*1.15+dif*.35)+alb*uSunC*sp*.5; else c=alb*dif*.44+(uStyle==4||uStyle==2||uStyle==3?vec3(0.):sky*fr*(leafy||ground&&!water?.12:rough<.3?1.:.35)+uSunC*sp*f0*(leafy?.25:1.));
  if(water&&uStyle<2) c+=sky*fr*.5;
  if(s==S_GLOW) c=pal.rgb*(2.3+uLamps*1.1);
  if(s==S_PANE) c+=vec3(1.,.62,.26)*uLamps*.42*step(.28,h1(floor(vP.xz*2.1)+floor(vP.y*3.)));
  // At night somebody is home next door.
  if(s==S_WHITE&&uLamps>0.&&uReach>0.&&uStyle!=3&&abs(n.z)<.3){ vec2 w=vec2(dot(vP.xy,vec2(-n.y,n.x)),vP.z), k=floor(w/vec2(.24,.3)), f=fract(w/vec2(.24,.3)); if(h1(floor(k*1.7)+floor(n.xy*9.))>.66) c+=vec3(1.,.6,.25)*uLamps*.5*step(.3,f.x)*step(f.x,.68)*step(.28,f.y)*step(f.y,.78); }
  float a=1.;
  if(s==S_GLASS){ a=.13+fr*.75; c=sky*(.35+fr*1.2)+uSunC*sp*.35+vec3(1.,.7,.35)*uLamps*.16; }
  a*=vM; oC=vec4(c*a,a); if(uStyle==3&&road>.5) n=vec3(1.,0.,0.); /* so its edge gets a line */ if(uStyle==3&&ground&&road<=.5) n=vec3(0.,0.,1.); oA=vec4(n*.5+.5,distance(uEye,vP));
}`;

const QUAD = `#version 300 es
void main(){ vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(p*2.-1.,0.,1.); }`;
const FS_COPY = `#version 300 es
precision highp float; uniform sampler2D uA,uB; uniform float uK; layout(location=0) out vec4 a; layout(location=1) out vec4 b;
void main(){ ivec2 p=ivec2(gl_FragCoord.xy); a=vec4(texelFetch(uA,p,0)); b=texelFetch(uB,p,0); }`;
const FS_BLUR = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uD; uniform bool uCut; out vec4 o;
void main(){ vec2 q=gl_FragCoord.xy*uD.xy; if(uCut){ vec2 t=1./vec2(textureSize(uA,0)); vec3 c=vec3(0.); vec2 u=gl_FragCoord.xy*4.*t; for(int i=0;i<4;i++) for(int j=0;j<4;j++) c+=max(vec3(0.),texture(uA,u+(vec2(i,j)-1.5)*t).rgb-1.9); o=vec4(min(c/16.,vec3(6.)),1.); return; }
 vec2 t=1./vec2(textureSize(uA,0)), u=gl_FragCoord.xy*t; vec3 c=vec3(0.); float w=0.; for(int i=-9;i<=9;i++){ float k=exp(-float(i*i)/28.); c+=texture(uA,u+uD*t*float(i)).rgb*k; w+=k; } o=vec4(c/w,1.); }`;
const FS_POST = `#version 300 es
precision highp float; uniform sampler2D uA,uB,uG; uniform int uStyle; uniform float uExpo,uBloom,uPx; uniform vec3 uInk; uniform vec4 uEdge; /* How high the camera stands. */ uniform float uHigh; out vec4 o;
${NOISE}
vec3 tone(vec3 v){
  v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;
  v=clamp((log2(max(v,1e-6))+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  v=pow(max(v,0.),vec3(1.42)); float l=dot(v,vec3(.2126,.7152,.0722)); v=l+(v-l)*1.2;
  return clamp(mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v,0.,1.);
}
vec2 sz;
/** Slow shapes for torn and wet edges, 0 to 1. */
float drift(vec2 g){ return clamp(.5+(vn(g*.011)-.5)*.95+(vn(g*.031+7.)-.5)*.42+(vn(g*.11+3.)-.5)*.13,0.,1.); }
vec4 at(vec2 p){ return texture(uA,p/sz); }
vec4 ax(vec2 p){ return texture(uB,p/sz); }
vec3 col(vec2 p){ vec4 c=at(p); return c.a>.002?tone(c.rgb/c.a*uExpo):vec3(1.); }
float edge(vec2 p,float w){ vec4 a=ax(p+vec2(-w,-w)),b=ax(p+vec2(w,w)),c=ax(p+vec2(-w,w)),d=ax(p+vec2(w,-w)); float z=max(max(a.w,b.w),max(c.w,d.w)); float dz=(abs(a.w-b.w)+abs(c.w-d.w))/max(z,.1)*46.; float dn=length(a.xyz-b.xyz)+length(c.xyz-d.xyz); return smoothstep(.35,1.1,dz)*.9+smoothstep(.45,1.2,dn)*.75; }
/** Only where one piece stands clear in front of another. */
float cut(vec2 p,float w){ vec4 a=ax(p+vec2(-w,-w)),b=ax(p+vec2(w,w)),c=ax(p+vec2(-w,w)),d=ax(p+vec2(w,-w)); float z=max(min(min(a.w,b.w),min(c.w,d.w)),.1); return smoothstep(1.6,3.4,(abs(a.w-b.w)+abs(c.w-d.w))/z*46.); }
/** How much of the picture is left here: the scene's own melting, times the sides that were asked to go. */
// Where the drawing gives way to the words: a coast, not a ruled line, and gone before it reaches them.
float sides(vec2 p){ vec2 u=p/sz, g=p/uPx; vec4 e=max(uEdge,vec4(1e-5))*(1.+(fbm(g*.0075+11.)-.47)*.62); vec2 q=smoothstep(e.xw*.72,e.xw*1.2,u)*smoothstep(e.zy*.72,e.zy*1.2,1.-u); return q.x*q.y; }
/** The line paper tears along. */
float torn(vec2 p){ float a=at(p).a*sides(p); return a+(drift(p/uPx*.8)-.5)*.42*smoothstep(0.,.25,a)*smoothstep(1.,.75,a); }
void main(){
  sz=vec2(textureSize(uA,0)); vec2 p=gl_FragCoord.xy; vec2 g=p/uPx; float s=sides(p);
  if(uStyle==3){
    vec4 c=at(p); float left=c.a*s; if(left<.003){ o=vec4(0.); return; } float l=dot(tone(c.rgb/max(c.a,.003)*uExpo),vec3(.299,.587,.114));
    // The engraver simply stops: lines thin, then break, then there is only paper.
    float go=smoothstep(.02,.75,left+(fbm(g*.03)-.5)*.5*(1.-left)); l=mix(1.,l,.25+.75*go);
    float e=clamp(edge(p,uPx*.36)-.18,0.,1.)*.8*smoothstep(.1,.6,go); float d=1.-smoothstep(.12,.93,l);
    // Pale ink is for dark paper, so it prints the light and leaves the shade.
    bool pale=dot(uInk,vec3(.33))>.45; if(pale){ float up=ax(p).z*2.-1.; d=smoothstep(.12,.86,l)*mix(.95,.2,smoothstep(.87,.94,up)); }
    vec2 w=g+vec2(vn(g*.05),vn(g*.05+9.))*3.; float a1=abs(fract((w.x*.62+w.y*.78)*.36)-.5)*2., a2=abs(fract((w.x*.78-w.y*.62)*.36)-.5)*2.;
    float k=max(smoothstep(1.-d*1.05,1.-d*1.05+.34,a1)*step(.05,d),smoothstep(1.42-d*1.05,1.42-d*1.05+.34,a2)*step(.42,d));
    float ink=clamp(max(e,k*.92),0.,1.)*(.9+.1*vn(g*.8))*smoothstep(0.,.3,go); o=vec4(uInk*ink,ink); return;
  }
  if(uStyle==2){
    vec2 w=vec2(fbm(g*.035)-.5,fbm(g*.035+40.)-.5)*uPx*7.+vec2(vn(g*.4)-.5,vn(g*.4+5.)-.5)*uPx*1.3; vec2 q=p+w; float left=at(q).a*s; if(left<.003){ o=vec4(0.); return; }
    vec3 c=col(q)*.34; float r=uPx*2.6; vec3 m=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.785; m+=col(q+vec2(cos(a),sin(a))*r); } m/=8.; c+=m*.66;
    float y=dot(c,vec3(.299,.587,.114)); c=y+(c-y)*1.32; c=mix(c,vec3(1.),.13+.26*smoothstep(.55,.95,y)); c=1.-(1.-c)*(.72+.62*fbm(g*.02+3.));
    float dk=clamp((dot(m,vec3(.33))-dot(col(q),vec3(.33)))*1.6,0.,.35); c*=1.-dk*.6; c=mix(c,vec3(.36,.29,.27),clamp(edge(q,uPx*.42),0.,1.)*.42*smoothstep(.25,.8,vn(g*.09))*smoothstep(.3,.8,left)); c+=(vn(g*.9)-.5)*.045+(vn(g*2.1)-.5)*.03;
    // Wet edge: the wash stops where the paper was dry, and pigment gathers there.
    float dry=.14+.62*drift(g)+.025*vn(g*.45), k=smoothstep(dry-.03,dry+.05,left), rim=exp(-pow((left-dry-.03)/.035,2.))*step(left,.985); c=1.-(1.-c)*(mix(.55,1.,smoothstep(dry,dry+.42,left))+rim*.55);
    c=clamp(c,0.,1.); float mn=min(c.r,min(c.g,c.b)); float a=(1.-mn)*k; o=vec4((c-mn)*k,a);
    float drop=smoothstep(.80,.84,vn(g*.075+3.))*smoothstep(.02,.2,left)*(1.-k); o=mix(o,vec4(m*.25,.25),drop*.8); return;
  }
  vec4 c=at(p); vec3 b=texture(uG,p/sz).rgb*uBloom; vec3 lin=c.a>.002?c.rgb/c.a:vec3(0.);
  if(uStyle!=4&&c.a>.9){ vec3 m=vec3(0.); float k=0.; for(int i=0;i<4;i++){ vec4 q=at(p+(i<2?vec2(float(i)*2.-1.,0.):vec2(0.,float(i)*2.-5.))); m+=q.rgb; k+=q.a; } lin=max(vec3(0.),lin+clamp(lin-m/max(k,.01),-lin*.3,lin*.3)*.55); }
  vec3 t=tone((lin+b*step(.002,c.a))*uExpo); float a=c.a*s;
  if(uStyle==4){
    float e=cut(p,uPx*.6); float y=dot(t,vec3(.3,.59,.11)); t=mix(vec3(y),t,.86); t=mix(t,vec3(1.),.10+e*.62); t*=.93+.12*fbm(g*vec2(.9,.28))+.05*(vn(g*1.9)-.5);
    // Torn from a pad: the picture on top, two sheets under it, each showing a finger's width more. The steps are measured across the page, so a slow melt still tears in one clean line.
    if(a<.985){
      float r=uPx*3.; vec2 dn=vec2(torn(p+vec2(r,0.))-torn(p-vec2(r,0.)),torn(p+vec2(0.,r))-torn(p-vec2(0.,r)))/(2.*r); float d=(torn(p)-.5)/max(length(dn),.0012/uPx)/uPx+(vn(g*.22)-.5)*2.2+(vn(g*.7)-.5)*.8;
      float one=smoothstep(-.6,.6,d), two=smoothstep(-.6,.6,d+9.+3.*vn(g*.02)), three=smoothstep(-.6,.6,d+19.+5.*vn(g*.016+5.)); float lift=smoothstep(.27,.285,torn(p));
      vec3 under=mix(vec3(.965,.96,.95),vec3(.99,.987,.98),two); under*=1.-.22*(1.-one)*two*exp(min(0.,d)/2.6)-.20*(1.-two)*three*exp(min(0.,d+9.)/2.6);
      t=mix(under,mix(t,vec3(.99,.987,.98),1.-smoothstep(1.2,3.4,d)),one); float whole=max(one,max(two,three))*lift; o=vec4(t*whole,whole); return;
    }
    o=vec4(t*a,a); return;
  }
  if(uStyle==1||uStyle==6){
    // Both of these are made of something that has an edge: a glazed plate, and a slab of clay. Measured across the page, so the line keeps its width.
    float r=uPx*3.; vec2 dn=vec2(torn(p+vec2(r,0.))-torn(p-vec2(r,0.)),torn(p+vec2(0.,r))-torn(p-vec2(0.,r)))/(2.*r); float d=(torn(p)-.4)/max(length(dn),.0012/uPx)/uPx, one=smoothstep(-.7,.7,d);
    if(uStyle==1){
      // Blue on white: the shade is painted in cobalt, and there is a line round the rim.
      float y=dot(t,vec3(.3,.59,.11)), w=smoothstep(.46,.975,y), e=clamp(edge(p,uPx*.34)-.2,0.,1.)*.62*smoothstep(1.,6.,d); vec3 blue=mix(uInk,vec3(.36,.50,.76),.30), glaze=mix(blue,vec3(.99,.99,.985),w); glaze=mix(glaze,uInk,e); t=mix(glaze,t,.16+.5*clamp((max(t.r,max(t.g,t.b))-min(t.r,min(t.g,t.b)))*2.4-.12,0.,1.));
      float line=a>.99?0.:smoothstep(1.5,.8,abs(d-1.2)); /* Only along the coast: not round a treetop or a hill against the sky, nor far off, where it would wander. */ line*=(1.-smoothstep(2.3,3.1,ax(p).w/uHigh))*(1.-smoothstep(.22,.45,length(dn)*2.*r)); t=mix(t,uInk*1.1,line*step(uPx*5.,min(min(p.x,p.y),min(sz.x-p.x,sz.y-p.y)))*(.7+.3*vn(g*.3))); o=vec4(t*one,one); return;
    }
    vec2 q=p+vec2(0.,uPx*13.); float low=smoothstep(.39,.41,torn(q)), side=low*(1.-one); vec3 clay=vec3(.80,.62,.47)*(.86+.2*fbm(g*vec2(.03,.22))); t=mix(clay,t*(1.-.18*exp(-max(d,0.)/3.)),one); float whole=max(one,side); o=vec4(t*whole,whole); return;
  }
  if(uStyle==7){
    // Leaf breaks into flakes, then dust.
    float f=a+(fbm(g*.05)-.5)*.55*smoothstep(0.,.2,a)*(1.-a)*2., fl=h1(floor(g*.55)), du=h1(floor(g*1.3)+7.); float keep=smoothstep(.42,.6,f), dust=step(1.-a*.62,fl)*.75+step(1.-a*.4,du)*.6; vec3 gold=vec3(.90,.72,.42)*(.7+.6*h1(floor(g*.55)+3.));
    t=mix(gold,t,keep); a=max(keep,min(1.,dust)*smoothstep(0.,.25,a)*(1.-keep)); }
  else a=clamp(a+(fbm(g*.013)-.5)*2.2*a*(1.-a),0.,1.);
  if(a<.98){ vec3 h=(1.-exp(-b*uExpo*.8))*s; float ha=max(h.r,max(h.g,h.b))*(1.-a); o=vec4(t*a+h*(1.-a),min(1.,a+ha)); } else o=vec4(t,1.);
}`;


type Prog = WebGLProgram & { u: (n: string) => WebGLUniformLocation | null };
interface Drawn { vao: WebGLVertexArrayObject; land?: boolean; n: number; near: number; count: number; type: number; lo: number[]; span: number[]; glass: [number, number]; size: number; bufs: WebGLBuffer[] }

const mul = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function lookAt(e: V3, t: V3): Float32Array { const z = norm(sub(e, t)), x = norm(cross(Math.abs(z[2]) > .999 ? [0, 1, 0] : [0, 0, 1], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); }

/** How far someone has turned the scene from where the shot put it. */
export interface View { yaw: number; pitch: number; zoom: number }
export interface Options { quality?: 'high' | 'low'; frames?: number; density?: number }

export class Stage {
  private gl: WebGL2RenderingContext; private K: number; private SM: number; private SK: number;
  private pMain!: Prog; private pDepth!: Prog; private pCopy!: Prog; private pBlur!: Prog; private pPost!: Prog;
  private shTex!: WebGLTexture; private skTex!: WebGLTexture; private map!: WebGLTexture; private reach = 0; private shFb!: WebGLFramebuffer; private drawn: Drawn[] = []; private lm: Float32Array[] = []; private empty: WebGLVertexArrayObject;
  private w = 0; private h = 0; private ms!: WebGLFramebuffer; private one!: WebGLFramebuffer; private acc!: WebGLFramebuffer; private tOne: WebGLTexture[] = []; private tAcc: WebGLTexture[] = []; private bl: { fb: WebGLFramebuffer; t: WebGLTexture }[] = []; private trash: (() => void)[] = [];
  private scene?: Scene; private set?: Set3; private frame = 0; private raf = 0; private frames: number; density: number; private seen = true; private lost = false; private lit!: Light; private sky?: [Hour, Hour, number]; private grow = 1; private born = 0;
  view: View = { yaw: 0, pitch: 0, zoom: 1 }; shot!: Shot; onSettled?: () => void; onFrame?: () => void;

  constructor(public canvas: HTMLCanvasElement, o: Options = {}) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw the model');
    gl.getExtension('OES_texture_half_float_linear'); this.gl = gl; const low = o.quality === 'low';
    this.K = low ? 22 : 30; this.SM = low ? 1280 : 2048; this.SK = low ? 512 : 768; this.frames = o.frames ?? (low ? 20 : 36); this.density = o.density ?? 1;
    this.pMain = this.prog(VS, FS(this.K)); this.pDepth = this.prog(VS.replace('precision highp float;', 'precision highp float;\n#define DEPTH'), FS_DEPTH); this.pCopy = this.prog(QUAD, FS_COPY); this.pBlur = this.prog(QUAD, FS_BLUR); this.pPost = this.prog(QUAD, FS_POST);
    this.empty = gl.createVertexArray()!;
    this.shTex = this.depths(this.SM, SUNS); this.skTex = this.depths(this.SK, this.K - SUNS); this.map = gl.createTexture()!; this.paint();
    this.shFb = gl.createFramebuffer()!;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; cancelAnimationFrame(this.raf); });
  }
  private depths(size: number, n: number) {
    const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, t); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT16, size, size, n);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    return t;
  }
  /** Draws the roads, the water and the lawns of a real place flat, as red, green and blue, for the ground to wear. */
  private paint(real?: Set3['real']) {
    const gl = this.gl; gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.map); this.reach = real?.reach ?? 0;
    if (!real) { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4)); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return; }
    const N = this.SM > 1500 ? 2048 : 1024, c = document.createElement('canvas'), x = c.getContext('2d')!, l = real.lines(), k = N / 2 / real.reach; c.width = c.height = N; x.fillRect(0, 0, N, N); x.lineJoin = x.lineCap = 'round';
    const each = (want: (kind: number) => boolean, color: string) => { x.fillStyle = x.strokeStyle = color; for (let i = 0; i < l.length;) { const kind = l[i], w = l[i + 1], n = l[i + 2]; i += 3; if (want(kind)) { x.beginPath(); for (let j = 0; j < n; j++) x.lineTo((l[i + j * 2] + real.reach) * k, (l[i + j * 2 + 1] + real.reach) * k); if (w) { if (kind < 10) x.closePath(); x.lineWidth = w * k; x.stroke(); } else x.fill(); } i += n * 2; } };
    each((n) => n === 5, '#00f'); each((n) => n === 1, '#f00'); each((n) => n === 3, '#0f0'); each((n) => n >= 10, '#f00');
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    const any = gl.getExtension('EXT_texture_filter_anisotropic'); if (any) gl.texParameterf(gl.TEXTURE_2D, any.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  }
  private prog(vs: string, fs: string): Prog {
    const gl = this.gl, p = gl.createProgram() as Prog;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); if (import.meta.env?.DEV !== false && !gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(sh)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + gl.getProgramInfoLog(p));
    const m = new Map<string, WebGLUniformLocation | null>(); p.u = (n) => { if (!m.has(n)) m.set(n, gl.getUniformLocation(p, n)); return m.get(n)!; }; return p;
  }

  /** Swap in a scene. Resolves once its parts are in and the first frame is drawn. */
  async show(set: Set3, scene: Scene, look: Shot = shot(set, set.small ? 'close' : 'arrive', scene.seed)): Promise<void> {
    const names = [...new Set(set.items.map((i) => i.part))], parts = await Promise.all(names.map(loadPart));
    if (this.lost) return;
    const gl = this.gl;
    for (const d of this.drawn) { gl.deleteVertexArray(d.vao); d.bufs.forEach((b) => gl.deleteBuffer(b)); }
    const sr = set.shade, off = (p: { x: number; y: number }) => Math.hypot(p.x, p.y);
    this.drawn = names.map((n, i) => { const at = set.items.filter((p) => p.part === n).sort((a, b) => off(a) - off(b)); return this.upload(parts[i], at.flatMap((p) => [p.x, p.y, p.z, p.r, p.s]), at.filter((p) => off(p) < sr + 1).length); });
    this.drawn.push(this.earth(set.ground(slot('ground')))); if (set.real) this.drawn.push(this.earth(set.real.built())); this.paint(set.real);
    this.set = set; this.scene = scene; this.shot = look; this.shadows(); this.touch();
  }
  /** Stand somewhere else. */
  aim(s: Shot) { this.shot = s; this.touch(); }
  /** Move the sun: some of the way from one hour to another. */
  hour(a: Hour, b: Hour, t: number) { const k = Math.round(t * 14) / 14; if (this.sky && this.sky[0] === a && this.sky[1] === b && this.sky[2] === k) return; this.sky = [a, b, k]; if (this.set) { this.shadows(); this.touch(); } }
  /** Let the place rise out of the ground, from the middle outward. */
  rise(ms = 2200) { this.born = performance.now(); this.life = ms; this.grow = 0; this.touch(); }
  private life = 1;
  /** Where something in the scene falls on the canvas, in parts of it. */
  spot(x: number, y: number, z: number): [x: number, y: number] { const { vp: m } = this.camera(), w = m[3] * x + m[7] * y + m[11] * z + m[15]; return [((m[0] * x + m[4] * y + m[8] * z + m[12]) / w) * .5 + .5, .5 - ((m[1] * x + m[5] * y + m[9] * z + m[13]) / w) * .5]; }
  /** Same parts, new paint. */
  repaint(scene: Scene) { if (!this.set) return; this.scene = scene; this.shadows(); this.touch(); }

  private buf(target: number, data: ArrayBufferView | ArrayBuffer, bufs: WebGLBuffer[]) { const gl = this.gl, b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, data as BufferSource, gl.STATIC_DRAW); bufs.push(b); return b; }
  private inst(at: number[], bufs: WebGLBuffer[]) { const gl = this.gl; this.buf(gl.ARRAY_BUFFER, new Float32Array(at), bufs); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(2, 1); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(3, 1); }
  private upload(f: PartFile, at: number[], near: number): Drawn {
    const gl = this.gl, vao = gl.createVertexArray()!, bufs: WebGLBuffer[] = []; gl.bindVertexArray(vao);
    this.buf(gl.ARRAY_BUFFER, new Uint8Array(f.data, f.at, f.v * 12), bufs);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 8, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 4, f.v * 8);
    this.buf(gl.ELEMENT_ARRAY_BUFFER, f.idx, bufs); this.inst(at, bufs); gl.bindVertexArray(null);
    return { vao, n: at.length / 5, near, count: f.idx.length, type: f.idx instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, size: f.idx.BYTES_PER_ELEMENT, lo: f.lo, span: f.span, glass: f.glass, bufs };
  }
  private earth({ pos, nrm, col, idx }: Ground): Drawn {
    const gl = this.gl, vao = gl.createVertexArray()!, bufs: WebGLBuffer[] = []; gl.bindVertexArray(vao);
    this.buf(gl.ARRAY_BUFFER, pos, bufs); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.buf(gl.ARRAY_BUFFER, nrm, bufs); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
    this.buf(gl.ARRAY_BUFFER, col, bufs); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0);
    this.buf(gl.ELEMENT_ARRAY_BUFFER, idx, bufs); this.inst([0, 0, 0, 0, 1], bufs); gl.bindVertexArray(null);
    return { vao, land: true, n: 1, near: 1, count: idx.length, type: gl.UNSIGNED_INT, size: 4, lo: [0, 0, 0], span: [1, 1, 1], glass: [0, 0], bufs };
  }
  private shadows() {
    const gl = this.gl, L = this.lit = this.sky ? blend(light({ ...this.scene!, hour: this.sky[0] }), light({ ...this.scene!, hour: this.sky[1] }), this.sky[2]) : light(this.scene!), R = this.set!.shade * 1.06 + .4, mid: V3 = [0, 0, 1], dirs: V3[] = [], cols: number[] = [], K = this.K, S = SUNS, up = L.dir, x = norm(cross(up, [0, 0, 1])), y = cross(up, x);
    for (let i = 0; i < S; i++) { const a = i * 2.4, r = Math.tan((L.spread * Math.PI) / 180) * Math.sqrt((i + .5) / S); dirs.push(norm([up[0] + (x[0] * Math.cos(a) + y[0] * Math.sin(a)) * r, up[1] + (x[1] * Math.cos(a) + y[1] * Math.sin(a)) * r, up[2] + (x[2] * Math.cos(a) + y[2] * Math.sin(a)) * r])); cols.push(...L.sun.map((c) => (c * L.sunK) / S)); }
    const n = K - S; for (let i = 0; i < n; i++) { const z = 1 - ((i + .5) / n) * .94, a = i * 2.39996 + .6, r = Math.sqrt(1 - z * z); dirs.push([Math.cos(a) * r, Math.sin(a) * r, z]); cols.push(...[0, 1, 2].map((c) => ((L.low[c] * (1 - z) + L.sky[c] * z) * L.skyK * 5.2) / n)); }
    gl.useProgram(this.pDepth); gl.uniform1i(this.pDepth.u('uAll'), 1); gl.uniform1f(this.pDepth.u('uGrow'), this.grow); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.drawBuffers([gl.NONE]);
    this.lm = dirs.map((d, i) => {
      const V = lookAt([mid[0] + d[0] * R * 2, mid[1] + d[1] * R * 2, mid[2] + d[2] * R * 2], mid), n0 = R * .3, f0 = R * 3.7, P = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / (f0 - n0), 0, 0, 0, -(f0 + n0) / (f0 - n0), 1]), M = mul(P, V);
      if (!i || i === S) { const n = i ? this.SK : this.SM; gl.viewport(0, 0, n, n); } gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, i < S ? this.shTex : this.skTex, 0, i < S ? i : i - S); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(this.pDepth.u('uVP'), false, M);
      this.drawn.forEach((o) => this.draw(this.pDepth, o, 'solid', true));
      return mul(new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]), M);
    });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const p = this.pMain, lm = new Float32Array(K * 16); this.lm.forEach((m, i) => lm.set(m, i * 16)); gl.useProgram(p);
    gl.uniformMatrix4fv(p.u('uLM[0]'), false, lm); gl.uniform3fv(p.u('uLD[0]'), dirs.flat()); gl.uniform3fv(p.u('uLC[0]'), cols); gl.uniform4fv(p.u('uPal[0]'), palette(this.scene!));
    gl.uniform3fv(p.u('uSunD'), L.dir); gl.uniform3fv(p.u('uSunC'), L.sun.map((c) => c * L.sunK)); gl.uniform3fv(p.u('uSky'), L.sky.map((c) => c * L.skyK)); gl.uniform3fv(p.u('uBounce'), L.low.map((c) => c * (L.skyK * .55 + L.sunK * .12)));
    gl.uniform1f(p.u('uSnow'), this.scene!.season === 'winter' && this.scene!.setting !== 'room' && this.scene!.setting !== 'beach' ? 1 : 0); gl.uniform1f(p.u('uLamps'), L.lamps); gl.uniform1i(p.u('uStyle'), STYLE_ID[this.scene!.style]); gl.uniform3f(p.u('uShade'), 0, 0, this.set!.shade); gl.uniform2f(p.u('uBias'), (3.2 * R) / this.SM, (3.2 * R) / this.SK); gl.uniform1f(p.u('uReach'), this.reach); gl.uniform1i(p.u('uMap'), 5); gl.uniform1i(p.u('uSk'), 4);
    const pts: number[] = [];
    if (this.set!.real) { // Lights on all round the house.
      const l = this.set!.real.lines(), at: [number, number][] = []; for (let i = 0; i < l.length; i += 3 + l[i + 2] * 2) if (l[i] === 1) for (let j = 0; j < l[i + 2]; j++) at.push([l[i + 3 + j * 2], l[i + 4 + j * 2]]);
      for (let k = 0, n = Math.min(10, at.length); k < n; k++) { const [x, y] = at[Math.floor((k * at.length) / n)], d = Math.hypot(x, y) || 1; pts.push(x + (x / d) * .2, y + (y / d) * .2, .28, 2.6); }
    }
    for (const i of this.set!.items) { const c = Math.cos(i.r), s = Math.sin(i.r), add = (dx: number, dy: number, dz: number, r: number) => { if (pts.length < 40) pts.push(i.x + (dx * c - dy * s) * i.s, i.y + (dx * s + dy * c) * i.s, i.z + dz * i.s, r); }; if (i.part === 'lights') { add(-1.2, 0, 1.35, 4.6); add(1.2, 0, 1.35, 4.6); } else if (i.part === 'campfire') add(0, 0, .5, 3.4); else if (['lamp', 'cafe', 'kitchen', 'books'].includes(i.part)) add(0, -.4, 1.5, 3); else if (['villa', 'manor', 'barn', 'palace', 'cottage', 'lodge', 'tent', 'glasshouse'].includes(i.part)) add(0, i.part === 'tent' || i.part === 'glasshouse' ? 0 : -2, .9, 4.2); else if (i.part === 'ring' || i.part === 'canopy' || i.part === 'mandap') add(0, -.6, 1, 2.6); }
    if (pts.length) gl.uniform4fv(p.u('uPt[0]'), pts); gl.uniform1i(p.u('uPn'), pts.length / 4); gl.uniform3fv(p.u('uPc'), lin('#ffbe7a'));
  }
  private draw(p: Prog, o: Drawn, what: 'solid' | 'glass', near = false) {
    const gl = this.gl, [ga, gn] = o.glass, k = near ? o.near : o.n; if (!k || (what === 'glass' && !gn)) return; gl.bindVertexArray(o.vao); gl.uniform3fv(p.u('uLo'), o.lo); gl.uniform3fv(p.u('uSpan'), o.span); gl.uniform1i(p.u('uLand'), o.land ? 1 : 0); gl.vertexAttrib4f(4, 1, 1, 1, 1);
    const run = (a: number, n: number) => n && gl.drawElementsInstanced(gl.TRIANGLES, n, o.type, a * o.size, k);
    if (what === 'glass') run(ga, gn); else if (gn) { run(0, ga); run(ga + gn, o.count - ga - gn); } else run(0, o.count);
  }

  private tex(w: number, h: number, linear = true) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); const f = linear ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.trash.push(() => gl.deleteTexture(t)); return t; }
  private fbo(ts: WebGLTexture[]) { const gl = this.gl, f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); this.trash.push(() => gl.deleteFramebuffer(f)); return f; }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h || !w || !h) return; const gl = this.gl; this.trash.forEach((f) => f()); this.trash = []; this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    this.tOne = [this.tex(w, h), this.tex(w, h)]; this.tAcc = [this.tex(w, h), this.tex(w, h)]; this.one = this.fbo(this.tOne); this.acc = this.fbo(this.tAcc);
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2); this.bl = [0, 1].map(() => { const t = this.tex(bw, bh); return { t, fb: this.fbo([t]) }; });
    const samples = Math.min(w * h > 3.4e6 ? 2 : 4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array ?? [0])));
    this.ms = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); const rbs = [gl.RGBA16F, gl.RGBA16F, gl.DEPTH_COMPONENT24].map((f, i) => { const r = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i === 2 ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, r); return r; });
    this.trash.push(() => { gl.deleteFramebuffer(this.ms); rbs.forEach((r) => gl.deleteRenderbuffer(r)); }); this.touch();
  }
  fit() { const d = Math.min(2, window.devicePixelRatio || 1) * this.density, r = this.canvas.getBoundingClientRect(), k = Math.min(1, Math.sqrt(6e6 / Math.max(1, r.width * r.height * d * d))); this.resize(Math.round(r.width * d * k), Math.round(r.height * d * k)); }

  camera(): { vp: Float32Array; eye: V3 } {
    const S = this.shot, a = this.w / this.h, { yaw, pitch, zoom } = this.view, d = sub(S.eye, S.at), D = Math.hypot(...d), RAD = Math.PI / 180, az = Math.atan2(d[0], -d[1]) / RAD, el = Math.asin(d[2] / D) / RAD, dist = D / zoom;
    // On a tall screen the lens opens a little, so the subject still fits across.
    const g = 1 / (Math.tan((S.fov * RAD) / 2) * (a < 1.3 ? Math.min(1.9, Math.pow(1.3 / a, .72)) : 1)), eye = orbit(S.at, az + yaw, Math.max(1, Math.min(86, el + pitch)), dist); eye[2] = Math.max(eye[2], this.set!.hill(eye[0], eye[1]) + .35);
    const V = lookAt(eye, S.at), t = this.frame, soft = t > 0, jx = soft ? ((t * .754877) % 1) - .5 : 0, jy = soft ? ((t * .56984) % 1) - .5 : 0;
    const n = Math.max(.2, Math.min(dist * .08, S.fade[0] * .4 + .2)), f = dist + 130, P = new Float32Array([g / a, 0, 0, 0, 0, g, 0, 0, (jx * 2) / this.w - S.shift[0], (jy * 2) / this.h - S.shift[1], -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0]);
    return { vp: mul(P, V), eye };
  }
  private render() {
    if (!this.set || !this.w || this.lost) return; const gl = this.gl, { vp, eye } = this.camera(), L = this.lit, soft = this.frame > 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const body = this.drawn, S = this.shot, melt = (p: Prog) => { gl.uniform1i(p.u('uAll'), 0); gl.uniform1f(p.u('uGrow'), this.grow); gl.uniform3fv(p.u('uEye'), eye); gl.uniform4fv(p.u('uFade'), S.fade); gl.uniform4fv(p.u('uPool'), S.pool); };
    gl.useProgram(this.pDepth); melt(this.pDepth); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS); gl.uniformMatrix4fv(this.pDepth.u('uVP'), false, vp); body.forEach((o) => this.draw(this.pDepth, o, 'solid')); gl.colorMask(true, true, true, true);
    const p = this.pMain; gl.useProgram(p); gl.depthFunc(gl.LEQUAL); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.shTex); gl.uniform1i(p.u('uSh'), 0); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.skTex); gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, this.map); gl.uniformMatrix4fv(p.u('uVP'), false, vp); melt(p); gl.uniform1i(p.u('uSoft'), soft ? 1 : 0); { const k = 1.9 * Math.sqrt((this.frame * .7548777) % 1); gl.uniform4f(p.u('uJit'), k / this.SM, k / this.SK, (this.frame * .618034) % 1, 0); }
    body.forEach((o) => this.draw(p, o, 'solid')); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.NONE]); body.forEach((o) => this.draw(p, o, 'glass')); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.one);
    for (const i of [0, 1]) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.drawBuffers(i ? [gl.NONE, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0, gl.NONE]); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.bindVertexArray(this.empty); const src = (u: string, i: number, t: WebGLTexture, q: Prog) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(q.u(u), 1 + i); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc); gl.useProgram(this.pCopy); src('uA', 0, this.tOne[0], this.pCopy); src('uB', 1, this.tOne[1], this.pCopy); gl.enable(gl.BLEND); const k = this.frame < 2 ? 1 : 1 / this.frame; gl.blendColor(0, 0, 0, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    const b = this.pBlur; gl.useProgram(b); gl.viewport(0, 0, Math.max(1, this.w >> 2), Math.max(1, this.h >> 2)); src('uA', 0, this.tAcc[0], b); gl.uniform1i(b.u('uCut'), 1); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bl[0].fb); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.uniform1i(b.u('uCut'), 0);
    for (const [dx, dy, a, c] of [[1, 0, 0, 1], [0, 1, 1, 0]] as const) { src('uA', 0, this.bl[a].t, b); gl.uniform2f(b.u('uD'), dx, dy); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bl[c].fb); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const q = this.pPost; gl.useProgram(q); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); src('uA', 0, this.tAcc[0], q); src('uB', 1, this.tAcc[1], q); src('uG', 2, this.bl[0].t, q); gl.uniform1i(q.u('uStyle'), STYLE_ID[this.scene!.style]); gl.uniform1f(q.u('uExpo'), L.expo); gl.uniform1f(q.u('uBloom'), L.bloom);
    gl.uniform4fv(q.u('uEdge'), S.edge); gl.uniform1f(q.u('uHigh'), Math.max(.5, S.eye[2])); gl.uniform1f(q.u('uPx'), Math.max(.6, this.h / 620)); gl.uniform3fv(q.u('uInk'), [1, 3, 5].map((i) => (parseInt(this.scene!.accent.slice(i, i + 2), 16) / 255) * .72)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }

  /** Something moved: start over, and settle again when it stops. */
  touch() { this.frame = 0; if (!this.raf && this.seen) this.raf = requestAnimationFrame(this.tick); }
  private tick = () => {
    this.raf = 0; if (this.grow < 1) { this.grow = Math.min(1, (performance.now() - this.born) / this.life); this.frame = 0; if (this.beat++ % 3 === 0 || this.grow === 1) this.shadows(); }
    this.onFrame?.(); this.render(); this.frame++; if (this.frame <= this.frames && this.seen && !this.lost) this.raf = requestAnimationFrame(this.tick); else if (this.frame > this.frames) this.onSettled?.();
  };
  private beat = 0;
  pause(p: boolean) { this.seen = !p; if (p) { cancelAnimationFrame(this.raf); this.raf = 0; } else if (this.frame <= this.frames && !this.raf) this.raf = requestAnimationFrame(this.tick); }
  /** Draw until settled, right now, and hand back the picture. */
  async still(w: number, h: number, n = this.frames, type = 'image/webp', q = .86): Promise<Blob> {
    cancelAnimationFrame(this.raf); this.raf = 0; this.resize(w, h); this.frame = 0; cancelAnimationFrame(this.raf); this.raf = 0;
    for (let i = 0; i <= n; i++) { this.render(); this.frame++; if (i % 4 === 3) await new Promise((r) => setTimeout(r)); }
    return new Promise((ok, no) => this.canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), type, q));
  }
  destroy() { cancelAnimationFrame(this.raf); this.lost = true; this.trash.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
