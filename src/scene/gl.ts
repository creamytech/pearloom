/**
 * The miniature engine: a small WebGL2 renderer made for one job, a still model
 * in soft light that turns when you turn it. While it moves it draws a good
 * frame; when it stops it keeps adding light until it looks photographed, then
 * stops drawing altogether, so a phone in someone's hand stays cool.
 */
import type { Scene, Style } from '../lib/scene';
import type { Set3 } from './compose';
import { SLOTS, palette, light, lin } from './paint';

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

const VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPos; layout(location=1) in vec4 aNrm; layout(location=2) in vec4 iAt; layout(location=3) in float iS; layout(location=4) in vec4 aCol;
uniform mat4 uVP; uniform vec3 uLo, uSpan;
#ifndef DEPTH
out vec3 vP; out vec3 vN; out vec4 vC; flat out int vS; out float vH;
#endif
invariant gl_Position;
void main(){
  vec3 p=(uLo+aPos.xyz*uSpan)*iS; float c=cos(iAt.w), s=sin(iAt.w);
  p=vec3(p.x*c-p.y*s,p.x*s+p.y*c,p.z)+iAt.xyz;
  gl_Position=uVP*vec4(p,1.);
#ifndef DEPTH
  vP=p; vN=vec3(aNrm.x*c-aNrm.y*s,aNrm.x*s+aNrm.y*c,aNrm.z); vC=aCol; vH=aPos.w; vS=int(aNrm.w*127.+.5);
#endif
}`;
const FS_DEPTH = `#version 300 es
precision mediump float; void main(){}`;

const NOISE = `
float h1(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+17.1;a*=.5;}return s;}`;

const FS = (K: number) => `#version 300 es
precision highp float; precision highp sampler2DArrayShadow;
in vec3 vP; in vec3 vN; in vec4 vC; flat in int vS; in float vH;
layout(location=0) out vec4 oC; layout(location=1) out vec4 oA;
uniform sampler2DArrayShadow uSh; uniform mat4 uLM[${K}]; uniform vec3 uLD[${K}]; uniform vec3 uLC[${K}];
uniform vec4 uPal[${SLOTS.length}]; uniform vec3 uEye; uniform vec4 uPt[10]; uniform int uPn; uniform vec3 uPc; uniform float uSnow, uLamps, uR, uFloor; uniform vec4 uJit; uniform int uStyle; uniform vec3 uSky, uBounce, uSunD, uSunC; uniform bool uSoft;
${NOISE}
const int S_PANE=${slot('pane')}, S_METAL=${slot('metal')}, S_GLOW=${slot('glow')}, S_LEAF=${slot('leaf')}, S_LEAF2=${slot('leaf2')}, S_FA=${slot('flowerA')}, S_FC=${slot('flowerC')}, S_GLASS=${slot('glass')}, S_GROUND=${slot('ground')}, S_BASE=${slot('base')}, S_FLOOR=${slot('floor')}, S_CLOTH=${slot('cloth')}, S_ROOF=${slot('roof')}, S_WALL=${slot('wall')}, S_CORE=${slot('core')}, S_BLACK=${slot('black')};
float shade(int i, vec3 p, vec3 n){
  vec4 q=uLM[i]*vec4(p+n*.035,1.);
  float a=uSoft?h1(gl_FragCoord.xy+float(i)*7.3+uJit.zw*91.)*6.283:0.;
  vec2 o=uSoft?vec2(cos(a),sin(a))*uJit.x:vec2(0.);
  return texture(uSh,vec4(q.xy+o,float(i),q.z-.0016));
}
void main(){
  int s=vS; vec3 n=normalize(vN), v=normalize(uEye-vP); vec4 pal=uPal[s]; vec3 alb=pal.rgb; float rough=pal.a;
  if(uStyle==4&&(s==S_LEAF||s==S_LEAF2||(s>=S_FA&&s<=S_FC))) n=normalize(floor(n*2.2+.5)+vec3(0.,0.,.01));
  bool leafy=s==S_LEAF||s==S_LEAF2||(s>=S_FA&&s<=S_FC), ground=s==S_GROUND, water=ground&&vC.a<.5;
  if(!leafy&&dot(n,v)<0.) n=-n;
  if(s==S_FLOOR){
    float lit=0.,all=0.; for(int i=0;i<${K};i++){ float w=dot(uLC[i],vec3(.33))*max(0.,uLD[i].z); all+=w; lit+=w*shade(i,vP,vec3(0,0,1)); }
    float d=length(vP.xy)/uR, a=(1.-lit/max(all,1e-4))*uFloor*smoothstep(1.62,1.0,d);
    oC=vec4(vec3(.055,.05,.07)*a,a); oA=vec4(0.); return;
  }
  if(ground) alb=pow(vC.rgb,vec3(2.2));
  if(uStyle==1&&ground) alb=mix(vec3(.86,.85,.83),alb,.2);
  if(uStyle==7&&ground) alb=mix(uPal[S_WALL].rgb,alb,water?.12:.05);
  float flatten=uStyle==4?.35:1.; if(!ground) alb*=1.+(vH-.5)*.95*flatten;
  if(ground&&!water&&uStyle!=4){ float g=fbm(vP.xy*9.)-.5; alb*=1.+g*.16; n=normalize(n+vec3(vn(vP.xy*34.)-.5,vn(vP.xy*34.+9.)-.5,0.)*(uStyle==6?.12:.3)); }
  if((s==S_WALL||s==S_BASE)&&uStyle==0) alb*=1.+(fbm(vP.xz*3.+vP.yx*2.)-.5)*.07;
  if(uStyle==6) n=normalize(n+(vec3(fbm(vP.xy*5.+vP.z*4.),fbm(vP.yz*5.+3.),fbm(vP.xz*5.+7.))-.47)*.42);
  if(uStyle==1&&water) alb=mix(alb,vec3(.62,.74,.8),.6);
  if(uSnow>0.&&!water&&s!=S_GLOW&&s!=S_PANE&&s!=S_CLOTH&&uStyle!=3){ float k=smoothstep(.32,.72,n.z+(vn(vP.xy*6.)-.5)*.3)*uSnow; if(ground) k*=.0; if(s==S_CORE)k=0.; alb=mix(alb,vec3(.9,.92,.96),k); }
  if(water){ n=normalize(vec3((vn(vP.xy*vec2(3.,7.))-.5)*.16+(vn(vP.xy*13.)-.5)*.07,(vn(vP.xy*vec2(3.,7.)+31.)-.5)*.2,1.)); rough=.08; }
  float met=s==S_METAL||(uStyle==7&&(rough>.29&&rough<.31))?1.:0.;
  vec3 dif=vec3(0.); float sunv=0.; float wrap=leafy?.38:uStyle==6?.22:0.;
  for(int i=0;i<${K};i++){
    float d=dot(n,uLD[i]); if(leafy&&d<0.) d=-d*.35; d=max(0.,(d+wrap)/(1.+wrap));
    float vis=d>0.?shade(i,vP,leafy?uLD[i]*2.:n):0.; if(i<8) sunv+=vis*.125;
    if(uStyle==4) d=i<8?step(.1,d)*.78:mix(d,.62,.7);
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
  if(s==S_GLOW) c=pal.rgb*(2.3+uLamps*1.6);
  if(s==S_PANE) c+=vec3(1.,.62,.26)*uLamps*.42*step(.28,h1(floor(vP.xz*2.1)+floor(vP.y*3.)));
  float a=1.;
  if(s==S_GLASS){ a=.13+fr*.75; c=sky*(.35+fr*1.2)+uSunC*sp*.35+vec3(1.,.7,.35)*uLamps*.16; }
  oC=vec4(c*a,a); oA=vec4(n*.5+.5,distance(uEye,vP))*vec4(a); if(s!=S_GLASS) oA=vec4(n*.5+.5,distance(uEye,vP));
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
precision highp float; uniform sampler2D uA,uB,uG; uniform int uStyle; uniform float uExpo,uBloom,uPx; uniform vec3 uInk; out vec4 o;
${NOISE}
vec3 tone(vec3 v){
  v=mat3(.842479062253094,.0423282422610123,.0423756549057051,.0784335999999992,.878468636469772,.0784336,.0792237451477643,.0791661274605434,.879142973793104)*v;
  v=clamp((log2(max(v,1e-6))+12.47393)/16.5,0.,1.); vec3 x2=v*v,x4=x2*x2; v=15.5*x4*x2-40.14*x4*v+31.96*x4-6.868*x2*v+.4298*x2+.1191*v-.00232;
  v=pow(max(v,0.),vec3(1.16)); float l=dot(v,vec3(.2126,.7152,.0722)); v=l+(v-l)*1.24;
  return clamp(mat3(1.19687900512017,-.0528968517574562,-.0529716355144438,-.0980208811401368,1.15190312990417,-.0980434501171241,-.0990297440797205,-.0989611768448433,1.15107367264116)*v,0.,1.);
}
vec4 at(vec2 p){ return texture(uA,p/vec2(textureSize(uA,0))); }
vec4 ax(vec2 p){ return texture(uB,p/vec2(textureSize(uB,0))); }
vec3 col(vec2 p){ vec4 c=at(p); return c.a>.002?tone(c.rgb/c.a*uExpo):vec3(1.); }
float edge(vec2 p,float w){ vec4 a=ax(p+vec2(-w,-w)),b=ax(p+vec2(w,w)),c=ax(p+vec2(-w,w)),d=ax(p+vec2(w,-w)); float z=max(max(a.w,b.w),max(c.w,d.w)); float dz=(abs(a.w-b.w)+abs(c.w-d.w))/max(z,.1)*46.; float dn=length(a.xyz-b.xyz)+length(c.xyz-d.xyz); return smoothstep(.35,1.1,dz)*.9+smoothstep(.45,1.2,dn)*.75; }
void main(){
  vec2 p=gl_FragCoord.xy; vec2 g=p/uPx;
  if(uStyle==3){
    vec4 c=at(p); float solid=c.a>.002?min(1.,ax(p).w*10.):0.; float l=c.a>.002?dot(tone(c.rgb/c.a*uExpo),vec3(.299,.587,.114)):1.; if(solid<.5) l=1.-c.a*1.1;
    float e=clamp(edge(p,uPx*.36)-.18,0.,1.)*.8; float d=1.-smoothstep(.12,.93,l);
    vec2 w=g+vec2(vn(g*.05),vn(g*.05+9.))*3.; float a1=abs(fract((w.x*.62+w.y*.78)*.36)-.5)*2., a2=abs(fract((w.x*.78-w.y*.62)*.36)-.5)*2.;
    float k=max(smoothstep(1.-d*1.05,1.-d*1.05+.34,a1)*step(.05,d),smoothstep(1.42-d*1.05,1.42-d*1.05+.34,a2)*step(.42,d));
    float ink=clamp(max(e,k*.92),0.,1.)*(.9+.1*vn(g*.8)); o=vec4(uInk*ink,ink); return;
  }
  if(uStyle==2){
    vec2 w=vec2(fbm(g*.035)-.5,fbm(g*.035+40.)-.5)*uPx*7.+vec2(vn(g*.4)-.5,vn(g*.4+5.)-.5)*uPx*1.3; vec2 q=p+w; vec4 c0=at(q);
    vec3 c=col(q)*.34; float r=uPx*2.6; vec3 m=vec3(0.); for(int i=0;i<8;i++){ float a=float(i)*.785; m+=col(q+vec2(cos(a),sin(a))*r); } m/=8.; c+=m*.66; float dk0=min(1.,ax(q).w*10.);
    float solid=c0.a; float body=min(1.,ax(q).w*10.); if(body<.5){ c=mix(vec3(1.),vec3(.70,.74,.84),c0.a*.8*(.55+.9*fbm(g*.03))); }
    float y=dot(c,vec3(.299,.587,.114)); c=y+(c-y)*1.32; c=mix(c,vec3(1.),.13+.26*smoothstep(.55,.95,y)); c=1.-(1.-c)*(.72+.62*fbm(g*.02+3.));
    float dk=body*clamp((dot(m,vec3(.33))-dot(col(q),vec3(.33)))*1.6,0.,.35); c*=1.-dk*.6; c=mix(c,vec3(.36,.29,.27),clamp(edge(q,uPx*.42),0.,1.)*.42*smoothstep(.25,.8,vn(g*.09))); c+=(vn(g*.9)-.5)*.045+(vn(g*2.1)-.5)*.03;
    c=clamp(c,0.,1.); float mn=min(c.r,min(c.g,c.b)); float a=1.-mn; o=vec4(c-mn,a); return;
  }
  vec4 c=at(p); vec3 b=texture(uG,p/vec2(textureSize(uA,0))).rgb*uBloom; vec3 lin=c.a>.002?c.rgb/c.a:vec3(0.); vec3 t=tone((lin+b*step(.002,c.a))*uExpo); float a=c.a;
  if(uStyle==4){ float e=clamp(edge(p,uPx*.6),0.,1.)*min(1.,ax(p).w*10.); float y=dot(t,vec3(.3,.59,.11)); t=mix(vec3(y),t,.86); t=mix(t,vec3(1.),.10+e*.62); t*=.93+.12*fbm(g*vec2(.9,.28))+.05*(vn(g*1.9)-.5); }
  if(a<.98){ vec3 h=1.-exp(-b*uExpo*.8); float ha=max(h.r,max(h.g,h.b))*(1.-a); o=vec4(t*a+h*(1.-a),min(1.,a+ha)); } else o=vec4(t,1.);
}`;

type Prog = WebGLProgram & { u: (n: string) => WebGLUniformLocation | null };
interface Drawn { vao: WebGLVertexArrayObject; n: number; count: number; type: number; lo: number[]; span: number[]; glass: [number, number]; size: number; bufs: WebGLBuffer[] }

const mul = (a: Float32Array, b: Float32Array) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[r + 4] * b[c * 4 + 1] + a[r + 8] * b[c * 4 + 2] + a[r + 12] * b[c * 4 + 3]; return o; };
type V3 = [number, number, number];
const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
function lookAt(e: V3, t: V3): Float32Array { const z = norm(sub(e, t)), x = norm(cross(Math.abs(z[2]) > .999 ? [0, 1, 0] : [0, 0, 1], z)), y = cross(z, x); return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -dot(x, e), -dot(y, e), -dot(z, e), 1]); }

export interface View { yaw: number; pitch: number; zoom: number }
export const VIEW: View = { yaw: 0, pitch: 26, zoom: 1 };
export interface Options { quality?: 'high' | 'low'; frames?: number; density?: number }

export class Stage {
  private gl: WebGL2RenderingContext; private K: number; private SM: number;
  private pMain!: Prog; private pDepth!: Prog; private pCopy!: Prog; private pBlur!: Prog; private pPost!: Prog;
  private shTex!: WebGLTexture; private shFb!: WebGLFramebuffer; private drawn: Drawn[] = []; private lm: Float32Array[] = []; private empty: WebGLVertexArrayObject;
  private w = 0; private h = 0; private ms!: WebGLFramebuffer; private one!: WebGLFramebuffer; private acc!: WebGLFramebuffer; private tOne: WebGLTexture[] = []; private tAcc: WebGLTexture[] = []; private bl: { fb: WebGLFramebuffer; t: WebGLTexture }[] = []; private trash: (() => void)[] = [];
  private scene?: Scene; private set?: Set3; private frame = 0; private raf = 0; private frames: number; private density: number; private seen = true; private lost = false;
  view: View = { ...VIEW }; onSettled?: () => void; onFrame?: () => void;

  constructor(public canvas: HTMLCanvasElement, o: Options = {}) {
    const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance', preserveDrawingBuffer: true });
    if (!gl || !gl.getExtension('EXT_color_buffer_float') && !gl.getExtension('EXT_color_buffer_half_float')) throw new Error('This browser cannot draw the model');
    gl.getExtension('OES_texture_half_float_linear'); this.gl = gl; const low = o.quality === 'low';
    this.K = low ? 20 : 28; this.SM = low ? 768 : 1024; this.frames = o.frames ?? (low ? 20 : 36); this.density = o.density ?? 1;
    this.pMain = this.prog(VS, FS(this.K)); this.pDepth = this.prog(VS.replace('precision highp float;', 'precision highp float;\n#define DEPTH'), FS_DEPTH); this.pCopy = this.prog(QUAD, FS_COPY); this.pBlur = this.prog(QUAD, FS_BLUR); this.pPost = this.prog(QUAD, FS_POST);
    this.empty = gl.createVertexArray()!;
    this.shTex = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.shTex); gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 1, gl.DEPTH_COMPONENT16, this.SM, this.SM, this.K);
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE], [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL]]) gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
    this.shFb = gl.createFramebuffer()!;
    canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; cancelAnimationFrame(this.raf); });
  }
  private prog(vs: string, fs: string): Prog {
    const gl = this.gl, p = gl.createProgram() as Prog;
    for (const [t, s] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]] as const) { const sh = gl.createShader(t)!; gl.shaderSource(sh, s); gl.compileShader(sh); gl.attachShader(p, sh); if (import.meta.env?.DEV !== false && !gl.getShaderParameter(sh, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(sh)); }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('shader: ' + gl.getProgramInfoLog(p));
    const m = new Map<string, WebGLUniformLocation | null>(); p.u = (n) => { if (!m.has(n)) m.set(n, gl.getUniformLocation(p, n)); return m.get(n)!; }; return p;
  }

  /** Swap in a scene. Resolves once its parts are in and the first frame is drawn. */
  async show(set: Set3, scene: Scene): Promise<void> {
    const names = [...new Set(set.items.map((i) => i.part))], parts = await Promise.all(names.map(loadPart));
    if (this.lost) return;
    const gl = this.gl;
    for (const d of this.drawn) { gl.deleteVertexArray(d.vao); d.bufs.forEach((b) => gl.deleteBuffer(b)); }
    this.drawn = names.map((n, i) => this.upload(parts[i], set.items.filter((p) => p.part === n).flatMap((p) => [p.x, p.y, p.z, p.r, p.s])));
    this.drawn.push(this.earth(set), this.plinth(set.radius), this.floor(set.radius));
    this.set = set; this.scene = scene; this.shadows(); this.touch();
  }
  /** Same parts, new paint. */
  repaint(scene: Scene) { if (!this.set) return; this.scene = scene; this.shadows(); this.touch(); }

  private buf(target: number, data: ArrayBufferView | ArrayBuffer, bufs: WebGLBuffer[]) { const gl = this.gl, b = gl.createBuffer()!; gl.bindBuffer(target, b); gl.bufferData(target, data as BufferSource, gl.STATIC_DRAW); bufs.push(b); return b; }
  private inst(at: number[], bufs: WebGLBuffer[]) { const gl = this.gl; this.buf(gl.ARRAY_BUFFER, new Float32Array(at), bufs); gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 20, 0); gl.vertexAttribDivisor(2, 1); gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, 20, 16); gl.vertexAttribDivisor(3, 1); }
  private upload(f: PartFile, at: number[]): Drawn {
    const gl = this.gl, vao = gl.createVertexArray()!, bufs: WebGLBuffer[] = []; gl.bindVertexArray(vao);
    this.buf(gl.ARRAY_BUFFER, new Uint8Array(f.data, f.at, f.v * 12), bufs);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.UNSIGNED_SHORT, true, 8, 0); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 4, f.v * 8);
    this.buf(gl.ELEMENT_ARRAY_BUFFER, f.idx, bufs); this.inst(at, bufs); gl.bindVertexArray(null);
    return { vao, n: at.length / 5, count: f.idx.length, type: f.idx instanceof Uint16Array ? gl.UNSIGNED_SHORT : gl.UNSIGNED_INT, size: f.idx.BYTES_PER_ELEMENT, lo: f.lo, span: f.span, glass: f.glass, bufs };
  }
  private raw(pos: Float32Array, nrm: Int8Array, idx: Uint32Array, col?: Uint8Array): Drawn {
    const gl = this.gl, vao = gl.createVertexArray()!, bufs: WebGLBuffer[] = []; gl.bindVertexArray(vao);
    const p4 = new Float32Array((pos.length / 3) * 4); for (let i = 0; i < pos.length / 3; i++) p4.set([pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], .5], i * 4);
    this.buf(gl.ARRAY_BUFFER, p4, bufs); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    this.buf(gl.ARRAY_BUFFER, nrm, bufs); gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 4, gl.BYTE, true, 0, 0);
    if (col) { this.buf(gl.ARRAY_BUFFER, col, bufs); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 4, gl.UNSIGNED_BYTE, true, 0, 0); }
    this.buf(gl.ELEMENT_ARRAY_BUFFER, idx, bufs); this.inst([0, 0, 0, 0, 1], bufs); gl.bindVertexArray(null);
    return { vao, n: 1, count: idx.length, type: gl.UNSIGNED_INT, size: 4, lo: [0, 0, 0], span: [1, 1, 1], glass: [0, 0], bufs };
  }
  private earth(s: Set3): Drawn {
    const { pos, idx, col } = s.ground, acc = new Float32Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) { const [a, b, c] = [idx[i] * 3, idx[i + 1] * 3, idx[i + 2] * 3], u: V3 = [pos[b] - pos[a], pos[b + 1] - pos[a + 1], pos[b + 2] - pos[a + 2]], w: V3 = [pos[c] - pos[a], pos[c + 1] - pos[a + 1], pos[c + 2] - pos[a + 2]], n = cross(u, w); for (const k of [a, b, c]) { acc[k] += n[0]; acc[k + 1] += n[1]; acc[k + 2] += n[2]; } }
    const nrm = new Int8Array((pos.length / 3) * 4); for (let i = 0; i < pos.length / 3; i++) { const n = norm([acc[i * 3], acc[i * 3 + 1], acc[i * 3 + 2]]); nrm.set([n[0] * 127, n[1] * 127, n[2] * 127, slot('ground')], i * 4); }
    return this.raw(pos, nrm, idx, col);
  }
  private plinth(R: number): Drawn {
    const k = R / 9 * .7 + .3, H = 1 * k, prof: [number, number, number][] = [[R - .05, -.12, 0], [R - .02, 0, 0], [R + .1 * k, .035 * k, 0], [R + .26 * k, .0, 0], [R + .36 * k, -.12 * k, 0], [R + .38 * k, -.24 * k, 0], [R + .38 * k, -.40 * k, 0], [R + .405 * k, -.41 * k, 1], [R + .405 * k, -.47 * k, 1], [R + .38 * k, -.48 * k, 0], [R + .38 * k, -.78 * k, 0], [R + .34 * k, -.92 * k, 0], [R + .2 * k, -H, 0]];
    const seg = 160, P: number[] = [], N: number[] = [], I: number[] = [];
    for (let j = 0; j < prof.length - 1; j++) {
      const a = prof[j], b = prof[j + 1], s = a[2] && b[2] ? slot('metal') : slot('base'), nr = (q: number) => { const p = prof[Math.max(0, q - 1)], n = prof[Math.min(prof.length - 1, q + 1)]; const l = Math.hypot(n[0] - p[0], n[1] - p[1]) || 1; return [-(n[1] - p[1]) / l, (n[0] - p[0]) / l]; }, na = a[2] ? [1, 0] : nr(j), nb = b[2] ? [1, 0] : nr(j + 1), base = P.length / 3;
      for (let i = 0; i <= seg; i++) { const t = (i / seg) * Math.PI * 2, c = Math.cos(t), z = Math.sin(t); P.push(a[0] * c, a[0] * z, a[1], b[0] * c, b[0] * z, b[1]); N.push(na[0] * c * 126, na[0] * z * 126, na[1] * 126, s, nb[0] * c * 126, nb[0] * z * 126, nb[1] * 126, s); }
      for (let i = 0; i < seg; i++) { const q = base + i * 2; I.push(q, q + 1, q + 3, q, q + 3, q + 2); }
    }
    return this.raw(new Float32Array(P), new Int8Array(N), new Uint32Array(I));
  }
  private floor(R: number): Drawn { const k = R / 9 * .7 + .3, e = R * 3.2, z = -k - .002, s = slot('floor'); return this.raw(new Float32Array([-e, -e, z, e, -e, z, e, e, z, -e, e, z]), new Int8Array([0, 0, 127, s, 0, 0, 127, s, 0, 0, 127, s, 0, 0, 127, s]), new Uint32Array([0, 1, 2, 0, 2, 3])); }

  private shadows() {
    const gl = this.gl, L = light(this.scene!), R = this.set!.radius * 1.12 + .5, mid: V3 = [0, 0, this.set!.top * .22], dirs: V3[] = [], cols: number[] = [], K = this.K, S = 8, up = L.dir, x = norm(cross(up, [0, 0, 1])), y = cross(up, x);
    for (let i = 0; i < S; i++) { const a = i * 2.4, r = Math.tan((L.spread * Math.PI) / 180) * Math.sqrt((i + .5) / S); dirs.push(norm([up[0] + (x[0] * Math.cos(a) + y[0] * Math.sin(a)) * r, up[1] + (x[1] * Math.cos(a) + y[1] * Math.sin(a)) * r, up[2] + (x[2] * Math.cos(a) + y[2] * Math.sin(a)) * r])); cols.push(...L.sun.map((c) => (c * L.sunK) / S)); }
    const n = K - S; for (let i = 0; i < n; i++) { const z = 1 - ((i + .5) / n) * .94, a = i * 2.39996 + .6, r = Math.sqrt(1 - z * z); dirs.push([Math.cos(a) * r, Math.sin(a) * r, z]); cols.push(...[0, 1, 2].map((c) => ((L.low[c] * (1 - z) + L.sky[c] * z) * L.skyK * 5.2) / n)); }
    gl.useProgram(this.pDepth); gl.bindFramebuffer(gl.FRAMEBUFFER, this.shFb); gl.viewport(0, 0, this.SM, this.SM); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.depthMask(true); gl.disable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.polygonOffset(1.5, 3); gl.drawBuffers([gl.NONE]);
    this.lm = dirs.map((d, i) => {
      const V = lookAt([mid[0] + d[0] * R * 2, mid[1] + d[1] * R * 2, mid[2] + d[2] * R * 2], mid), n0 = R * .3, f0 = R * 3.7, P = new Float32Array([1 / R, 0, 0, 0, 0, 1 / R, 0, 0, 0, 0, -2 / (f0 - n0), 0, 0, 0, -(f0 + n0) / (f0 - n0), 1]), M = mul(P, V);
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, this.shTex, 0, i); gl.clear(gl.DEPTH_BUFFER_BIT); gl.uniformMatrix4fv(this.pDepth.u('uVP'), false, M);
      this.drawn.forEach((o, k) => { if (k < this.drawn.length - 1) this.draw(this.pDepth, o, 'solid'); });
      return mul(new Float32Array([.5, 0, 0, 0, 0, .5, 0, 0, 0, 0, .5, 0, .5, .5, .5, 1]), M);
    });
    gl.disable(gl.POLYGON_OFFSET_FILL); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    const p = this.pMain, lm = new Float32Array(K * 16); this.lm.forEach((m, i) => lm.set(m, i * 16)); gl.useProgram(p);
    gl.uniformMatrix4fv(p.u('uLM[0]'), false, lm); gl.uniform3fv(p.u('uLD[0]'), dirs.flat()); gl.uniform3fv(p.u('uLC[0]'), cols); gl.uniform4fv(p.u('uPal[0]'), palette(this.scene!));
    gl.uniform3fv(p.u('uSunD'), L.dir); gl.uniform3fv(p.u('uSunC'), L.sun.map((c) => c * L.sunK)); gl.uniform3fv(p.u('uSky'), L.sky.map((c) => c * L.skyK)); gl.uniform3fv(p.u('uBounce'), L.low.map((c) => c * (L.skyK * .55 + L.sunK * .12)));
    gl.uniform1f(p.u('uSnow'), this.scene!.season === 'winter' && this.scene!.setting !== 'room' && this.scene!.setting !== 'beach' ? 1 : 0); gl.uniform1f(p.u('uLamps'), L.lamps); gl.uniform1i(p.u('uStyle'), STYLE_ID[this.scene!.style]); gl.uniform1f(p.u('uR'), this.set!.radius); gl.uniform1f(p.u('uFloor'), this.scene!.style === 'candlelit' ? .85 : .62);
    const pts: number[] = []; for (const i of this.set!.items) { const c = Math.cos(i.r), s = Math.sin(i.r), add = (dx: number, dy: number, dz: number, r: number) => { if (pts.length < 40) pts.push(i.x + (dx * c - dy * s) * i.s, i.y + (dx * s + dy * c) * i.s, i.z + dz * i.s, r); }; if (i.part === 'lights') { add(-1.2, 0, 1.35, 4.6); add(1.2, 0, 1.35, 4.6); } else if (i.part === 'campfire') add(0, 0, .5, 3.4); else if (['lamp', 'cafe', 'kitchen', 'books'].includes(i.part)) add(0, -.4, 1.5, 3); else if (['villa', 'manor', 'barn', 'palace', 'cottage', 'lodge', 'tent', 'glasshouse'].includes(i.part)) add(0, i.part === 'tent' || i.part === 'glasshouse' ? 0 : -2, .9, 4.2); else if (i.part === 'ring' || i.part === 'canopy' || i.part === 'mandap') add(0, -.6, 1, 2.6); }
    if (pts.length) gl.uniform4fv(p.u('uPt[0]'), pts); gl.uniform1i(p.u('uPn'), pts.length / 4); gl.uniform3fv(p.u('uPc'), lin('#ffbe7a'));
  }
  private draw(p: Prog, o: Drawn, what: 'solid' | 'glass') {
    const gl = this.gl, [ga, gn] = o.glass; if (what === 'glass' && !gn) return; gl.bindVertexArray(o.vao); gl.uniform3fv(p.u('uLo'), o.lo); gl.uniform3fv(p.u('uSpan'), o.span); gl.vertexAttrib4f(4, 1, 1, 1, 1);
    const run = (a: number, n: number) => n && gl.drawElementsInstanced(gl.TRIANGLES, n, o.type, a * o.size, o.n);
    if (what === 'glass') run(ga, gn); else if (gn) { run(0, ga); run(ga + gn, o.count - ga - gn); } else run(0, o.count);
  }

  private tex(w: number, h: number, linear = true) { const gl = this.gl, t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); const f = linear ? gl.LINEAR : gl.NEAREST; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); this.trash.push(() => gl.deleteTexture(t)); return t; }
  private fbo(ts: WebGLTexture[]) { const gl = this.gl, f = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, f); ts.forEach((t, i) => gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, t, 0)); gl.drawBuffers(ts.map((_, i) => gl.COLOR_ATTACHMENT0 + i)); this.trash.push(() => gl.deleteFramebuffer(f)); return f; }
  resize(w: number, h: number) {
    if (w === this.w && h === this.h || !w || !h) return; const gl = this.gl; this.trash.forEach((f) => f()); this.trash = []; this.w = this.canvas.width = w; this.h = this.canvas.height = h;
    this.tOne = [this.tex(w, h), this.tex(w, h)]; this.tAcc = [this.tex(w, h), this.tex(w, h)]; this.one = this.fbo(this.tOne); this.acc = this.fbo(this.tAcc);
    const bw = Math.max(1, w >> 2), bh = Math.max(1, h >> 2); this.bl = [0, 1].map(() => { const t = this.tex(bw, bh); return { t, fb: this.fbo([t]) }; });
    const samples = Math.min(4, Math.max(0, ...(gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES) as Int32Array ?? [0])));
    this.ms = gl.createFramebuffer()!; gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); const rbs = [gl.RGBA16F, gl.RGBA16F, gl.DEPTH_COMPONENT24].map((f, i) => { const r = gl.createRenderbuffer()!; gl.bindRenderbuffer(gl.RENDERBUFFER, r); gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, f, w, h); gl.framebufferRenderbuffer(gl.FRAMEBUFFER, i === 2 ? gl.DEPTH_ATTACHMENT : gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, r); return r; });
    this.trash.push(() => { gl.deleteFramebuffer(this.ms); rbs.forEach((r) => gl.deleteRenderbuffer(r)); }); this.touch();
  }
  fit() { const d = Math.min(2, window.devicePixelRatio || 1) * this.density, r = this.canvas.getBoundingClientRect(), k = Math.min(1, Math.sqrt(3.2e6 / Math.max(1, r.width * r.height * d * d))); this.resize(Math.round(r.width * d * k), Math.round(r.height * d * k)); }

  camera(): { vp: Float32Array; eye: V3 } {
    const R = this.set!.radius * 1.045, a = this.w / this.h, fov = (24 * Math.PI) / 180, { yaw, pitch, zoom } = this.view, p = (pitch * Math.PI) / 180, y = (yaw * Math.PI) / 180, top = this.set!.top;
    // Far enough back for the plinth to fit across and the roof to fit above it.
    const half = fov / 2, need = Math.max(R / (Math.tan(half) * a), (R * Math.sin(p) + top * .62) / Math.tan(half)) + R * .42 * Math.cos(p), D = (need * 1.04) / zoom, t: V3 = [0, 0, top * .24 - .1];
    const eye: V3 = [t[0] + Math.sin(y) * Math.cos(p) * D, t[1] - Math.cos(y) * Math.cos(p) * D, t[2] + Math.sin(p) * D], n = Math.max(.5, D - R * 2.2), f = D + R * 6, g = 1 / Math.tan(half);
    const soft = this.frame > 0, jx = soft ? ((this.frame * .754877) % 1) - .5 : 0, jy = soft ? ((this.frame * .56984) % 1) - .5 : 0;
    const P = new Float32Array([g / a, 0, 0, 0, 0, g, 0, 0, (jx * 2) / this.w, (jy * 2) / this.h, -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0]); return { vp: mul(P, lookAt(eye, t)), eye };
  }
  private render() {
    if (!this.set || !this.w || this.lost) return; const gl = this.gl, { vp, eye } = this.camera(), L = light(this.scene!), soft = this.frame > 0;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.ms); gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]); gl.viewport(0, 0, this.w, this.h); gl.clearColor(0, 0, 0, 0); gl.depthMask(true); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.disable(gl.BLEND);
    const N = this.drawn.length, body = this.drawn.slice(0, N - 1), floor = this.drawn[N - 1];
    gl.useProgram(this.pDepth); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LESS); gl.uniformMatrix4fv(this.pDepth.u('uVP'), false, vp); body.forEach((o) => this.draw(this.pDepth, o, 'solid')); gl.colorMask(true, true, true, true);
    const p = this.pMain; gl.useProgram(p); gl.depthFunc(gl.LEQUAL); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D_ARRAY, this.shTex); gl.uniform1i(p.u('uSh'), 0); gl.uniformMatrix4fv(p.u('uVP'), false, vp); gl.uniform3fv(p.u('uEye'), eye); gl.uniform1i(p.u('uSoft'), soft ? 1 : 0); gl.uniform4f(p.u('uJit'), (2.2 * Math.sqrt((this.frame * .618) % 1)) / this.SM, 0, (this.frame * .37) % 1, (this.frame * .71) % 1);
    body.forEach((o) => this.draw(p, o, 'solid')); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); this.draw(p, floor, 'solid'); body.forEach((o) => this.draw(p, o, 'glass')); gl.depthMask(true); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, this.ms); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, this.one);
    for (const i of [0, 1]) { gl.readBuffer(gl.COLOR_ATTACHMENT0 + i); gl.drawBuffers(i ? [gl.NONE, gl.COLOR_ATTACHMENT1] : [gl.COLOR_ATTACHMENT0, gl.NONE]); gl.blitFramebuffer(0, 0, this.w, this.h, 0, 0, this.w, this.h, gl.COLOR_BUFFER_BIT, gl.NEAREST); }
    gl.bindVertexArray(this.empty); const src = (u: string, i: number, t: WebGLTexture, q: Prog) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, t); gl.uniform1i(q.u(u), 1 + i); };
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.acc); gl.useProgram(this.pCopy); src('uA', 0, this.tOne[0], this.pCopy); src('uB', 1, this.tOne[1], this.pCopy); gl.enable(gl.BLEND); const k = this.frame < 2 ? 1 : 1 / this.frame; gl.blendColor(0, 0, 0, k); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.disable(gl.BLEND);
    const b = this.pBlur; gl.useProgram(b); gl.viewport(0, 0, Math.max(1, this.w >> 2), Math.max(1, this.h >> 2)); src('uA', 0, this.tAcc[0], b); gl.uniform1i(b.u('uCut'), 1); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bl[0].fb); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.uniform1i(b.u('uCut'), 0);
    for (const [dx, dy, a, c] of [[1, 0, 0, 1], [0, 1, 1, 0]] as const) { src('uA', 0, this.bl[a].t, b); gl.uniform2f(b.u('uD'), dx, dy); gl.bindFramebuffer(gl.FRAMEBUFFER, this.bl[c].fb); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const q = this.pPost; gl.useProgram(q); gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.w, this.h); src('uA', 0, this.tAcc[0], q); src('uB', 1, this.tAcc[1], q); src('uG', 2, this.bl[0].t, q); gl.uniform1i(q.u('uStyle'), STYLE_ID[this.scene!.style]); gl.uniform1f(q.u('uExpo'), L.expo); gl.uniform1f(q.u('uBloom'), L.bloom);
    gl.uniform1f(q.u('uPx'), Math.max(.6, this.h / 620)); gl.uniform3fv(q.u('uInk'), [1, 3, 5].map((i) => (parseInt(this.scene!.accent.slice(i, i + 2), 16) / 255) * .72)); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindVertexArray(null);
  }

  /** Something moved: start over, and settle again when it stops. */
  touch() { this.frame = 0; if (!this.raf && this.seen) this.raf = requestAnimationFrame(this.tick); }
  private tick = () => { this.raf = 0; this.onFrame?.(); this.render(); this.frame++; if (this.frame <= this.frames && this.seen && !this.lost) this.raf = requestAnimationFrame(this.tick); else if (this.frame > this.frames) this.onSettled?.(); };
  pause(p: boolean) { this.seen = !p; if (p) { cancelAnimationFrame(this.raf); this.raf = 0; } else if (this.frame <= this.frames && !this.raf) this.raf = requestAnimationFrame(this.tick); }
  /** Draw until settled, right now, and hand back the picture. */
  async still(w: number, h: number, n = this.frames, type = 'image/webp'): Promise<Blob> {
    cancelAnimationFrame(this.raf); this.raf = 0; this.resize(w, h); this.frame = 0; cancelAnimationFrame(this.raf); this.raf = 0;
    for (let i = 0; i <= n; i++) { this.render(); this.frame++; if (i % 4 === 3) await new Promise((r) => setTimeout(r)); }
    return new Promise((ok, no) => this.canvas.toBlob((b) => (b ? ok(b) : no(new Error('No picture'))), type, .92));
  }
  destroy() { cancelAnimationFrame(this.raf); this.lost = true; this.trash.forEach((f) => f()); this.gl.getExtension('WEBGL_lose_context')?.loseContext(); }
}
