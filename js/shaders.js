// Shared uniforms, the lighting/atmosphere GLSL every material uses, and patch(), which adds it to three.js materials.
import * as THREE from 'three';
import {rng,clamp} from './util.js';

const v3=(r=0,g=0,b=0)=>({value:new THREE.Vector3(r,g,b)}),f=x=>({value:x});
export const U={
  uTime:f(0),uSunDir:v3(-1,.15,0),uSunCol:v3(7,4,2),uLightDir:v3(-1,.15,0),uZenith:v3(.14,.26,.55),uHorizon:v3(.78,.62,.48),uGlow:v3(1.8,1,.45),uBelt:v3(.1,.05,.08),
  uFogDen:f(.0004),uFogK:f(.012),uHaze:f(.00012),uSnow:f(0),uWet:f(0),uIce:f(0),uSnowLine:f(300),uAutumn:f(0),uSpring:f(0),uNight:f(0),uWind:f(.6),uCover:f(.4),uLowSun:f(0),
  uGrassA:v3(.16,.3,.06),uGrassB:v3(.26,.32,.08),uCrop:v3(.6,.42,.12),uPlough:v3(.16,.1,.06),uBloom:v3(.7,.6,.06),
  uHeight:f(null),uNorm:f(null),uMask:f(null),uField:f(null),uTShadow:f(null),uNoise:f(null),uRock:f(null),uCar:v3(0,0,0)
};

/* ---------- generated textures ---------- */
function periodic(seed){const r=rng(seed),p=[...Array(256).keys()];for(let i=255;i>0;i--){const j=r()*(i+1)|0;[p[i],p[j]]=[p[j],p[i]]}
  return(x,y,per)=>{const xi=Math.floor(x),yi=Math.floor(y),a=x-xi,b=y-yi,u=a*a*(3-2*a),v=b*b*(3-2*b),w=(i,j)=>p[(p[((i%per)+per)%per]+((j%per)+per)%per)&255]/255;
    return(w(xi,yi)*(1-u)+w(xi+1,yi)*u)*(1-v)+(w(xi,yi+1)*(1-u)+w(xi+1,yi+1)*u)*v}}
export function makeNoise(){
  const S=512,d=new Uint8Array(S*S*4),n1=periodic(3),n2=periodic(8),r=rng(5);
  const pts=[];for(let i=0;i<32*32;i++)pts.push(r(),r());
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let a=0,b=0,w=1,t=0;for(let o=0,p=4;o<6;o++,p*=2){a+=n1(x/S*p,y/S*p,p)*w;t+=w;w*=.52}a/=t;w=1;t=0;for(let o=0,p=32;o<4;o++,p*=2){b+=n2(x/S*p,y/S*p,p)*w;t+=w;w*=.7}b/=t;
    const cx=x/S*32,cy=y/S*32,ci=cx|0,cj=cy|0;let d1=9,d2=9;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const k=(((cj+j)&31)*32+((ci+i)&31))*2,e=Math.hypot(ci+i+pts[k]-cx,cj+j+pts[k+1]-cy);if(e<d1){d2=d1;d1=e}else if(e<d2)d2=e}
    const k=(y*S+x)*4;d[k]=clamp((a-.5)*1.9+.5)*255;d[k+1]=clamp((b-.5)*1.6+.5)*255;d[k+2]=clamp((d2-d1)*1.3)*255;d[k+3]=r()*255}
  const t=new THREE.DataTexture(d,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t;
}

/** A tile of broken rock: red and green hold the slope, blue the height, alpha how open to the sky each spot is. */
export function makeRock(){
  const S=512,H=new Float32Array(S*S),n1=periodic(21),r=rng(31);
  // chipped stone: each chip is a shallow scoop, so neighbours meet in sharp ridges (dir 1) or tight creases (dir -1)
  const chips=(C,amp,dir,tilt,cup)=>{const P=[];for(let i=0;i<C*C;i++)P.push(r(),r(),(r()-.5)*tilt,(r()-.5)*tilt,(r()-.5)*.8);const E=new Float32Array(S*S);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const cx=x/S*C+(n1(x/S*8,y/S*8,8)-.5)*.3,cy=y/S*C+(n1(x/S*8+3.3,y/S*8+5.1,8)-.5)*.3,ci=Math.floor(cx),cj=Math.floor(cy);let m=99;for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){const k=((((cj+j)%C)+C)%C*C+(((ci+i)%C)+C)%C)*5,dx=cx-(ci+i+P[k]),dy=cy-(cj+j+P[k+1]),h=P[k+4]+dx*P[k+2]+dy*P[k+3]+(dx*dx+dy*dy)*cup;if(h<m)m=h}H[y*S+x]+=m*amp*dir}};
  chips(4,.60,1,1.7,1.15);chips(9,.34,1,1.6,1.1);chips(19,.17,-1,1.5,1.1);chips(43,.075,1,1.4,1.1);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){let a=0,w=1,t=0;for(let o=0,p=6;o<6;o++,p*=2){a+=(1-Math.abs(n1(x/S*p,y/S*p,p)*2-1))*w;t+=w;w*=.56}H[y*S+x]+=a/t*.40}
  const blur=(A,R)=>{for(const ax of[0,1]){const B=new Float32Array(S*S);for(let i=0;i<S;i++){let s=0;const at=k=>ax?((k+S)%S)*S+i:i*S+(k+S)%S;for(let k=-R;k<=R;k++)s+=A[at(k)];for(let k=0;k<S;k++){B[at(k)]=s/(2*R+1);s+=A[at(k+R+1)]-A[at(k-R)]}}A=B}return A},B1=blur(H,5),B2=blur(H,18);
  let lo=9,hi=-9;for(const h of H){lo=Math.min(lo,h);hi=Math.max(hi,h)}const D=new Uint8Array(S*S*4);
  for(let y=0;y<S;y++)for(let x=0;x<S;x++){const k=y*S+x,gx=H[y*S+(x+1)%S]-H[y*S+(x+S-1)%S],gy=H[((y+1)%S)*S+x]-H[((y+S-1)%S)*S+x],q=k*4;D[q]=clamp(.5+gx*5.5)*255;D[q+1]=clamp(.5+gy*5.5)*255;D[q+2]=(H[k]-lo)/(hi-lo)*255;D[q+3]=clamp(.62+(H[k]-B1[k])*3.4+(H[k]-B2[k])*1.9)*255}
  const t=new THREE.DataTexture(D,S,S,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t;
}

export const COMMON=/*glsl*/`
uniform float uTime,uFogDen,uFogK,uHaze,uSnow,uSnowLine,uWet,uIce,uAutumn,uSpring,uNight,uWind,uCover,uLowSun;
uniform vec3 uSunDir,uSunCol,uLightDir,uZenith,uHorizon,uGlow,uBelt,uGrassA,uGrassB,uCrop,uPlough,uBloom,uCar;
uniform highp sampler2D uHeight;uniform sampler2D uNorm,uMask,uField,uTShadow,uNoise,uRock;
float sat(float x){return clamp(x,0.,1.);}
float hash1(float n){return fract(sin(n)*43758.5453);}
float hash12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 hash22(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
vec2 w2uv(vec2 p){return (p+2050.)/4096.;}
float terrainH(vec2 p){vec2 g=clamp((p+2048.)/4.,vec2(0.),vec2(1022.99));ivec2 i=ivec2(g);vec2 f=g-vec2(i);
  float a=texelFetch(uHeight,i,0).r,b=texelFetch(uHeight,i+ivec2(1,0),0).r,c=texelFetch(uHeight,i+ivec2(0,1),0).r,d=texelFetch(uHeight,i+ivec2(1,1),0).r;return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);}
vec3 skyBase(vec3 d){float h=max(d.y,0.),mu=dot(d,uSunDir);float az=dot(normalize(uSunDir.xz+1e-5),normalize(d.xz+1e-5))*.5+.5;
  vec3 c=mix(uHorizon,uZenith,1.-exp(-h*4.4));
  c+=uGlow*exp(-h*(6.5-az*1.5))*pow(az,3.)*.6;
  c+=uGlow*pow(max(mu,0.),6.)*.22+uSunCol*(pow(max(mu,0.),70.)*.035+pow(max(mu,0.),600.)*.10);
  c+=uBelt*smoothstep(0.,.10,h)*smoothstep(.42,.12,h)*(1.-az);return c;}
vec3 atmos(vec3 col,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);vec3 r=v/max(d,1e-3);float k=r.y*uFogK;
  float od=uFogDen*exp(-max(cameraPosition.y,0.)*uFogK)*(abs(k)>1e-5?(1.-exp(-clamp(k*d,-30.,30.)))/k:d)+d*uHaze;
  float f=1.-exp(-max(od,0.));vec3 q=normalize(vec3(r.x,max(r.y,0.)*.6+.025,r.z));return mix(col,skyBase(q),f);}
float cloudShade(vec2 p){float n=texture(uNoise,(p+uTime*vec2(9.,4.))*.00023).r;return 1.-smoothstep(.62-uCover*.45,.95-uCover*.4,n)*.62*sat(uCover*1.6)*(1.-uLowSun*.75);}
float sunAtt(vec3 p){vec2 u=w2uv(p.xz);float t=(u.x<0.||u.y<0.||u.x>1.||u.y>1.)?1.:texture(uTShadow,u).r;return t*cloudShade(p.xz);}
float shFade(vec4 c,float s){vec2 q=abs(c.xy/c.w-.5)*2.;return mix(s,1.,smoothstep(.82,1.,max(q.x,q.y)));}
float gRough=.95,gRk=0.;vec3 gRn=vec3(0.,1.,0.);vec2 gRh=vec2(-1.);
/** Broken rock from three sides at three sizes. Sets gRh (height, openness) and gRn, the normal of the rock surface. */
void rockD(vec3 P,vec3 n,float d){
  vec3 w=abs(n);w=w*w*w*vec3(1.,.7,1.);w/=w.x+w.y+w.z;w=max(w-.07,0.);w/=w.x+w.y+w.z;vec3 g=vec3(0.);vec2 h=vec2(0.);float tw=0.;vec2 wb=(textureLod(uNoise,P.xz*.0011,4.).rg-.5)*16.;P+=vec3(wb.x,wb.y*.6,wb.y);
  #define RK(s,k) {if(w.x>0.){vec4 a=texture(uRock,P.zy*s);a.xy=a.xy*2.-1.;g+=w.x*vec3(0.,a.y,a.x)*(k);h+=w.x*a.zw*(k);}if(w.y>0.){vec4 a=texture(uRock,P.xz*s+.37);a.xy=a.xy*2.-1.;g+=w.y*vec3(a.x,0.,a.y)*(k);h+=w.y*a.zw*(k);}if(w.z>0.){vec4 a=texture(uRock,P.xy*s+.71);a.xy=a.xy*2.-1.;g+=w.z*vec3(a.x,a.y,0.)*(k);h+=w.z*a.zw*(k);}tw+=k;}
  P.y*=.62;RK(.0088,.95) RK(.031,.85)
  if(d<420.){float f=smoothstep(420.,120.,d);RK(.121,.62*f)}
  if(d<70.){float f=smoothstep(70.,14.,d);RK(.47,.42*f)}
  gRh=h/tw;gRn=normalize(n-g*1.15);}
vec3 groundCol(vec2 p,float h,vec3 n,vec4 m,vec4 f){
  vec4 a=texture(uNoise,p*.0019),b=texture(uNoise,p*.021),c=texture(uNoise,p*.17);float slope=1.-n.y;gRough=.95;
  vec3 g=mix(uGrassA,uGrassB,smoothstep(.28,.72,a.r*.55+b.r*.45));g*=.62+.55*c.g+.25*b.g;
  g=mix(g,g*vec3(1.25,1.02,.7),smoothstep(.55,.8,b.r)*.6);
  float ln=p.x*.6+p.y*.8;
  g=mix(g,uCrop*(.62+.6*c.g)*(.88+.12*sin(ln*2.1)),f.r);
  g=mix(g,uPlough*(.6+.5*c.g+.35*sin(p.x*1.9+p.y*.5)),f.g);
  g=mix(g,uBloom*(.55+.65*c.g),f.b);
  float dirt=smoothstep(.128,.088,m.r+(b.g-.5)*.034+(c.g-.5)*.016);float peb=texture(uNoise,p*1.3).g;g=mix(g,vec3(.175,.145,.105)*(.45+.6*c.g+.55*smoothstep(.45,.75,peb)),dirt*.85);
  g=mix(g,vec3(.10,.085,.045)*(.6+.8*c.g),m.g*.55*(1.-uAutumn*.4));
  float lf=smoothstep(.48,.62,c.a*.0+texture(uNoise,p*.61).g*.55+b.r*.45)*sat(m.g*1.1+m.b*1.5+smoothstep(.22,.1,m.r)*.6);
  g=mix(g,mix(vec3(.55,.20,.03),vec3(.62,.36,.05),c.g),lf*uAutumn*.85);
  g=mix(g,vec3(.85,.42,.5),lf*uSpring*.10);
  float alp=smoothstep(150.,270.,h+(a.r-.5)*90.);g=mix(g,mix(vec3(.17,.155,.075),vec3(.23,.21,.17),smoothstep(.45,.7,b.g*.6+c.g*.4))*(.6+.7*c.g),alp*.8);
  float sd=gRh.x<0.?slope:mix(slope,1.-gRn.y,.42);float rk=smoothstep(.19,.31,sd+(b.r-.5)*.10);gRk=rk;vec3 rock=vec3(.20,.18,.16)*(.6+.6*c.g);
  if(gRh.x>=0.&&rk>.001){float bd=h*.085+(a.g-.5)*7.+(b.r-.5)*1.2;vec4 st=texture(uNoise,vec2(bd*.11,.37+a.r*.05));float wv=texture(uNoise,vec2((p.x-p.y)*.017,h*.0021)).g;
    vec3 cold=vec3(.150,.152,.160),warm=vec3(.350,.312,.262);rock=mix(cold,warm,sat(st.r*1.5-.35+(a.r-.5)*.7));rock*=mix(.72,1.22,st.g)*(.52+.72*gRh.x);rock*=mix(.30,1.18,smoothstep(.18,.80,gRh.y));rock*=1.-.40*smoothstep(.56,.74,wv)*smoothstep(.25,.6,slope);
    rock=mix(rock,vec3(.115,.135,.050)*(.6+.8*c.g),smoothstep(.40,.16,1.-gRn.y)*smoothstep(330.,170.,h)*.80);}
  g=mix(g,rock,rk);
  g=mix(vec3(.50,.40,.26)*(.75+.35*c.g),g,smoothstep(.9,2.4,h+(b.r-.5)*1.6));g=mix(g*vec3(.5,.5,.55),g,smoothstep(-.1,.5,h));
  float peak=smoothstep(uSnowLine-45.,uSnowLine+75.,h+(a.r-.5)*110.+(b.r-.5)*50.)*smoothstep(.50,.22,sd+(texture(uNoise,p*.0083).g-.5)*.22-smoothstep(uSnowLine,uSnowLine+320.,h)*.14);
  float s=max(uSnow*smoothstep(-.15,.45,uSnow*1.15-sd*1.35-(b.r-.35)*.5-m.b*.35),peak);
  s*=smoothstep(.2,1.4,h);g=mix(g,vec3(.80,.84,.92)*(.9+.12*c.g),s);gRough=mix(gRough,.62,s);
  float w=uWet*(1.-s);g*=1.-.35*w;gRough=mix(gRough,.55,w*.7);return g;}
`;
const VW=/*glsl*/`
{vec4 gw=vec4(transformed,1.);
#ifdef USE_INSTANCING
gw=instanceMatrix*gw;
#endif
vWPos=(modelMatrix*gw).xyz;}
`;
const FOL=/*glsl*/`
uniform float uTrans;
void RE_Fol(const in IncidentLight L,const in vec3 gp,const in vec3 N,const in vec3 V,const in vec3 cN,const in LambertMaterial m,inout ReflectedLight r){
  float w=sat((dot(N,L.direction)+.38)/1.38);float t=pow(sat(dot(V,-L.direction)*.5+.5),5.)*uTrans;
  r.directDiffuse+=L.color*BRDF_Lambert(m.diffuseColor)*(w+t*vec3(1.35,1.1,.5));}
#undef RE_Direct
#define RE_Direct RE_Fol
`;
// leaves between the camera and the car melt away, so a tree never blocks the view
const SEE=/*glsl*/`{vec3 cs=uCar-cameraPosition,q=vWPos-cameraPosition;float L=length(cs);L=L<30.?L:0.;float k=L>.1?clamp(dot(q,cs)/(L*L),0.,.93):0.,r=length(q-cs*k);float a=smoothstep(mix(1.5,1.1,k),mix(3.4,2.3,k),r);
if(a<fract(52.9829189*fract(dot(gl_FragCoord.xy+5.588238*floor(fract(uTime*7.5)*8.),vec2(.06711056,.00583715))))*.98+.01)discard;}
`;
const swap=(s,a,b)=>{if(!s.includes(a))return s;return s.replace(a,()=>b)};
/**
 * Adds world position, aerial fog, terrain/cloud shadows and optional hooks to a three.js material.
 * o: key, uniforms, vp/vn/vb (vertex: declarations, normal, position), fp/fc/fr/fn/fe/fz (fragment: declarations, colour, roughness, normal, emissive, final), foliage, noFog, mask
 */
export function patch(mat,o={}){
  mat.onBeforeCompile=sh=>{
    Object.assign(sh.uniforms,U,o.uniforms||{});if(o.foliage)sh.uniforms.uTrans=o.trans||(o.trans={value:1});
    let v=sh.vertexShader,g=sh.fragmentShader;
    v=swap(v,'#include <common>','#include <common>\n'+COMMON+'varying vec3 vWPos;\n'+(o.vp||''));
    v=swap(v,'#include <beginnormal_vertex>','#include <beginnormal_vertex>\n'+(o.vn||''));
    v=swap(v,'#include <begin_vertex>','#include <begin_vertex>\n'+(o.vb||''));
    v=swap(v,'#include <project_vertex>','#include <project_vertex>\n'+VW+(o.vz||''));
    if(o.sb)v=swap(v,'#include <shadowmap_vertex>','#include <shadowmap_vertex>\n#if defined(USE_SHADOWMAP)&&NUM_DIR_LIGHT_SHADOWS>0\nvDirectionalShadowCoord[0]=directionalShadowMatrix[0]*(worldPosition+vec4(shadowWorldNormal*'+o.sb+(o.sl?'+uLightDir*'+o.sl:'')+',0.));\n#endif\n');
    let L=THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );','getDirectionalLightInfo( directionalLight, directLight );directLight.color*=sunAtt(vWPos);')
      .replace(/getShadow\( directionalShadowMap\[ i \]([^;]*?)\) : 1\.0;/,'shFade(vDirectionalShadowCoord[ i ],getShadow( directionalShadowMap[ i ]$1)) : 1.0;');
    if(o.soft){L=L.replace(/shFade\(vDirectionalShadowCoord\[ i \],getShadow\(.*?\)\) : 1\.0;/,'shFade(vDirectionalShadowCoord[ i ],shSoft(directionalShadowMap[ i ],directionalLightShadow.shadowBias,vDirectionalShadowCoord[ i ])) : 1.0;');
      g=swap(g,'#include <shadowmap_pars_fragment>',`#include <shadowmap_pars_fragment>
#ifdef USE_SHADOWMAP
float shSoft(sampler2DShadow m,float b,vec4 c){vec3 q=c.xyz/c.w;q.z+=b;if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;float s=0.,ph=interleavedGradientNoise(gl_FragCoord.xy)*6.2832;for(int i=0;i<16;i++)s+=texture(m,vec3(q.xy+vogelDiskSample(i,16,ph)*4.6/4096.,q.z));return s/16.;}
#endif`)}
    g=swap(g,'#include <common>','#include <common>\n'+COMMON+'varying vec3 vWPos;float gAO=1.;\n'+(o.fp||''));
    if(o.foliage)g=swap(g,'#include <lights_lambert_pars_fragment>','#include <lights_lambert_pars_fragment>\n'+FOL);
    g=swap(g,'#include <color_fragment>','#include <color_fragment>\n'+(o.see?SEE:'')+(o.fc||''));
    g=swap(g,'#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+(o.fr||''));
    g=swap(g,'#include <metalnessmap_fragment>','#include <metalnessmap_fragment>\n'+(o.fm||''));
    g=swap(g,'#include <normal_fragment_maps>','#include <normal_fragment_maps>\n'+(o.fn||''));
    g=swap(g,'#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+(o.fe||''));
    g=swap(g,'#include <lights_fragment_begin>',L);
    if(o.fl)g=swap(g,'#include <lights_fragment_maps>','#include <lights_fragment_maps>\n'+o.fl);
    g=swap(g,'#include <lights_fragment_end>','#include <lights_fragment_end>\nreflectedLight.indirectDiffuse*=gAO;reflectedLight.indirectSpecular*=gAO;');
    g=swap(g,'#include <opaque_fragment>','#include <opaque_fragment>\n'+(o.noFog?'':'gl_FragColor.rgb=atmos(gl_FragColor.rgb,vWPos);')+(o.mask?`gl_FragColor.a=${o.mask};`:'')+(o.fz||''));
    sh.vertexShader=v;sh.fragmentShader=g;mat.userData.shader=sh;
  };
  mat.customProgramCacheKey=()=>'gh:'+(o.key||'base')+(o.mask||'')+(o.noFog?'n':'');
  return mat;
}
