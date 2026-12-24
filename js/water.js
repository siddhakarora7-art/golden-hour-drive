// The sea and the lake: rolling swell, and a small live ripple simulation around the car that carries wakes, rings and foam.
import * as THREE from 'three';
import {U,COMMON} from './shaders.js';
import * as W from './world.js';
import {clamp,lerp,smooth} from './util.js';
const n=x=>{const s=x.toFixed(6);return s.includes('.')?s:s+'.'};
/** The same swell as world.js, written out for the graphics card. Returns height and slope. */
const SWELL=/*glsl*/`
vec3 swell(vec2 p,float A,float d,float near,float far){vec3 r=vec3(0.);float q,e,g,k;
${W.SWELL.map(s=>`q=dot(p,vec2(${n(s.x)},${n(s.z)}))-uTime*${n(s.w)}+${n(s.p)};k=smoothstep(${n(s.l)}*far,${n(s.l)}*near,d);e=exp(sin(q)-1.)*${n(s.a*2)}*k;g=e*cos(q);r+=vec3(e-${n(s.a*2*.4658)}*k,g*${n(s.x)},g*${n(s.z)});`).join('\n')}
return r*A;}`;
/** A tile of small waves: many ripples of random length, mostly running with the wind. Red and green hold the slope, blue the height. */
function ripples(n=256){
  const H=new Float32Array(n*n),X=new Float32Array(n*n),Z=new Float32Array(n*n);let s=7;const r=()=>(s=(s*16807)%2147483647)/2147483647,T=6.2831853/n;
  for(let w=0;w<84;w++){const k=2+Math.pow(r(),1.7)*30,a=(r()+r()+r()-1.5)*1.5+.5,i=Math.round(Math.cos(a)*k),j=Math.round(Math.sin(a)*k),l=Math.hypot(i,j);if(l<1.5)continue;const A=Math.pow(l,-1.55),p=r()*6.283,sx=new Float32Array(n),cx=new Float32Array(n);for(let u=0;u<n;u++){sx[u]=Math.sin(u*i*T+p);cx[u]=Math.cos(u*i*T+p)}
    for(let v=0;v<n;v++){const sz=Math.sin(v*j*T),cz=Math.cos(v*j*T);for(let u=0;u<n;u++){const S=sx[u]*cz+cx[u]*sz,C=cx[u]*cz-sx[u]*sz,q=v*n+u,e=Math.exp(S-1)*1.6;H[q]+=A*e;X[q]+=A*e*C*i;Z[q]+=A*e*C*j}}}
  let m=0,mx=0;for(let q=0;q<n*n;q++){m+=H[q];mx=Math.max(mx,Math.abs(X[q]),Math.abs(Z[q]))}m/=n*n;let d=0;for(const h of H)d=Math.max(d,Math.abs(h-m));const D=new Uint8Array(n*n*4);for(let q=0;q<n*n;q++){D[q*4]=127.5+X[q]/mx*127;D[q*4+1]=127.5+Z[q]/mx*127;D[q*4+2]=127.5+(H[q]-m)/d*127;D[q*4+3]=255}
  const t=new THREE.DataTexture(D,n,n,THREE.RGBAFormat);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
const S=128,N=512;
/** Outline of the hull, shared with boat.js: half width at a point along the car. */
export const beam=(z,h)=>z<h.zm?h.B*lerp(.90,1,smooth(h.zs,h.zm,z)):h.B*Math.pow(Math.max(0,1-Math.pow(clamp((z-h.zm)/(h.zb-h.zm)),2.3)),.62);
const BEAM=/*glsl*/`float beam(float z){return z<uHull.y?uHull.w*mix(.90,1.,smoothstep(uHull.x,uHull.y,z)):uHull.w*pow(max(0.,1.-pow(sat((z-uHull.y)/(uHull.z-uHull.y)),2.3)),.62);}`;
export class Water{
  constructor(scene,sky,r){
    this.r=r;const mk=()=>new THREE.WebGLRenderTarget(N,N,{type:THREE.HalfFloatType,depthBuffer:false,wrapS:THREE.RepeatWrapping,wrapT:THREE.RepeatWrapping,minFilter:THREE.LinearFilter,magFilter:THREE.LinearFilter});
    this.a=mk();this.b=mk();this.live=0;this.acc=0;this.c=new THREE.Vector2();this.cp=new THREE.Vector2(1e6,1e6);this.st=Array.from({length:10},()=>new THREE.Vector4(0,0,1,0));this.fo=Array.from({length:10},()=>0);this.queue=[];
    this.sim=new THREE.ShaderMaterial({depthTest:false,depthWrite:false,blending:THREE.NoBlending,uniforms:{t:{value:null},c:{value:this.c},cp:{value:this.cp},st:{value:this.st},fo:{value:this.fo},rain:{value:0},tm:{value:0}},
      vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`varying vec2 v;uniform sampler2D t;uniform vec2 c,cp;uniform vec4 st[10];uniform float fo[10],rain,tm;
      vec2 wp(vec2 u,vec2 o){vec2 q=o/${S}.;return(q+fract(u-q+.5)-.5)*${S}.;}float h1(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
      void main(){vec2 p=wp(v,c),o=wp(v,cp);if(abs(p.x-o.x)>1.||abs(p.y-o.y)>1.){gl_FragColor=vec4(0.);return;}const float e=1./${N}.;vec4 m=texture2D(t,v),a=texture2D(t,v+vec2(e,0.)),b=texture2D(t,v-vec2(e,0.)),d=texture2D(t,v+vec2(0.,e)),f=texture2D(t,v-vec2(0.,e));
        float vel=(m.g+.17*(a.r+b.r+d.r+f.r-4.*m.r))*.986,h=(m.r+vel)*.997,fm=mix(m.b,(a.b+b.b+d.b+f.b)*.25,.10)*.9965-.0006;fm+=smoothstep(.012,.05,abs(vel))*.05;
        for(int i=0;i<10;i++){if(st[i].w==0.&&fo[i]==0.)continue;vec2 q=(p-st[i].xy)/st[i].z;float g=exp(-dot(q,q)*2.2);h+=st[i].w*g;fm+=fo[i]*g;}
        if(rain>.02){vec2 k=floor(p*1.4);float r=h1(k+floor(tm*9.)*7.13);if(r<rain*.05){vec2 q=fract(p*1.4)-.5;h-=.030*exp(-dot(q,q)*30.);}}
        vec2 g=abs(p-c)/${S}.;float w=smoothstep(.5,.43,max(g.x,g.y));gl_FragColor=vec4(clamp(h,-1.2,1.2)*w,clamp(vel,-.5,.5)*w,clamp(fm,0.,1.6)*w,1.);}`});
    this.q=new THREE.Mesh(new THREE.PlaneGeometry(2,2),this.sim);this.q.frustumCulled=false;this.qs=new THREE.Scene();this.qs.add(this.q);this.qc=new THREE.OrthographicCamera(-1,1,1,-1,0,1);
    // rings of ever larger cells around the eye: fine enough up close to roll, coarse at the horizon
    const P=[0,0,0],I=[],sec=168;let rad=.6,rows=0;while(rad<30000){for(let i=0;i<sec;i++){const an=(i+(rows&1)*.5)/sec*6.283185;P.push(Math.sin(an)*rad,0,Math.cos(an)*rad)}rows++;rad*=rad<400?1.040:1.11;if(rows===1)rad=1.1}
    for(let i=0;i<sec;i++)I.push(0,1+i,1+(i+1)%sec);for(let k=0;k<rows-1;k++)for(let i=0;i<sec;i++){const j=(i+1)%sec,a=1+k*sec+i,b=1+k*sec+j,c=a+sec,d=b+sec;if(k&1)I.push(a,c,d,a,d,b);else I.push(a,c,b,b,c,d)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);
    this.u={uRip:{value:ripples()},uEye:{value:new THREE.Vector3()},uSim:{value:this.a.texture},uSc:{value:new THREE.Vector3()},uSea:{value:1},uBM:{value:new THREE.Matrix4()},uBo:{value:0},uHull:{value:new THREE.Vector4(-2.5,.3,3,1.2)}};
    const m=this.m=new THREE.ShaderMaterial({transparent:true,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor,uniforms:{...U,uA:sky.dm.uniforms.uA,uB:sky.dm.uniforms.uB,uMix:sky.dm.uniforms.uMix,uLake:{value:new THREE.Vector4(W.LAKE.x,W.LAKE.z,W.LAKE.rx,W.LAKE.rz)},...this.u},
      vertexShader:COMMON+SWELL+/*glsl*/`varying vec3 vW;varying float vA,vH;uniform vec3 uEye,uSc;uniform vec4 uLake;uniform sampler2D uSim;uniform float uSea;
      void main(){vec2 p=position.xz+uEye.xz;float bed=max(abs(p.x),abs(p.y))<2040.?terrainH(p):-40.;vA=smoothstep(.25,7.,-bed)*uSea*(length((p-uLake.xy)/uLake.zw)<1.35?.17*(1.-uIce):1.);float d=length(position.xz);
        float h=vA>0.?swell(p,vA,d,6.,13.).x:0.;vH=h;if(uSc.z>.5){vec2 q=abs(p-uSc.xy)/${S}.;if(max(q.x,q.y)<.5)h+=clamp(texture(uSim,p/${S}.).r,-.5,.5)*(1.-uIce);}
        vW=vec3(p.x,h,p.y);gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`,
      fragmentShader:COMMON+SWELL+/*glsl*/`varying vec3 vW;varying float vA,vH;uniform sampler2D uA,uB,uSim,uRip;vec2 rp(vec2 p,float s,vec2 v){return texture(uRip,p*s+uTime*v).rg*2.-1.;}uniform float uMix,uBo;uniform vec4 uLake,uHull;uniform vec3 uSc;uniform mat4 uBM;${BEAM}
      void main(){vec2 p=vW.xz;vec2 uv=w2uv(p);bool inw=uv.x>0.&&uv.y>0.&&uv.x<.999&&uv.y<.999;float bed=inw?terrainH(p):-40.;float dep=vW.y-bed;if(dep<-.02)discard;
        float hullF=0.;if(uBo>.01){vec3 b=(uBM*vec4(vW,1.)).xyz;if(b.z>uHull.x-1.5&&b.z<uHull.z+1.5&&abs(b.y)<2.){float w=beam(b.z);if(uBo>.25&&abs(b.x)<w-.03&&b.z>uHull.x+.02&&b.z<uHull.z&&b.y<.75&&b.y>-.9)discard;float o=max(abs(b.x)-w,max(uHull.x-b.z,b.z-uHull.z));hullF=smoothstep(.42,.0,o)*uBo;}}
        vec3 V=cameraPosition-vW;float d=length(V);V/=d;float lk=smoothstep(1.5,1.3,length((p-uLake.xy)/uLake.zw));float ice=lk*uIce;
        float t=uTime;float ws=.50+uWind*.62;const mat2 Q=mat2(.80,.60,-.60,.80);vec2 pq=Q*p;float gust=smoothstep(.25,.80,texture(uNoise,p*.0021+t*vec2(.004,.002)).r);
        vec2 s=(rp(p,1./41.,vec2(-.021,-.010))+rp(pq,1./57.,vec2(.013,-.017))*Q)*.30+(rp(p,1./11.3,vec2(-.055,.018))+rp(pq,1./15.7,vec2(.031,-.044))*Q)*.34*smoothstep(420.,25.,d)+(rp(pq,1./2.9,vec2(-.13,.07))*Q+rp(p,1./4.1,vec2(-.09,-.10)))*.22*smoothstep(60.,6.,d)+(rp(p,1./170.,vec2(-.006,-.004))+rp(pq,1./410.,vec2(.002,-.003))*Q)*.26*smoothstep(80.,500.,d);
        s*=mix(.40,.13,lk)*ws*mix(.70,1.18,gust)*(1.-ice*.94);
        vec3 sw=vA>0.?swell(p,vA,d,14.,60.):vec3(0.);s-=sw.yz*(1.-ice);float wake=0.,rip=0.;
        if(uSc.z>.5&&ice<.5){vec2 q=abs(p-uSc.xy)/${S}.;if(max(q.x,q.y)<.495){vec2 su=p/${S}.;const float e=1./${N}.;vec4 a=texture(uSim,su+vec2(e,0.)),b=texture(uSim,su-vec2(e,0.)),c=texture(uSim,su+vec2(0.,e)),f=texture(uSim,su-vec2(0.,e));vec2 gr=vec2(a.r-b.r,c.r-f.r)*2.;gr/=1.+length(gr)*.9;s-=gr*smoothstep(120.,30.,d);wake=(a.b+b.b+c.b+f.b)*.25;rip=length(gr);}}
        vec3 N=normalize(vec3(s.x,1.,s.y));if(dot(N,V)<.03)N=normalize(N+V*(.05-dot(N,V)));float nv=max(dot(N,V),.02);float F=.02+.98*pow(1.-nv,5.);F=min(F,mix(mix(.86,.92,smoothstep(300.,40.,d)),.55,ice));
        float ro=smoothstep(30.,900.,d);vec3 R=reflect(-V,N);R.y=abs(R.y)+ro*mix(.13,.04,lk)*ws;R=normalize(R);vec3 sky=skyBase(R);vec2 cu=R.xz/(1.+R.y)*.5+.5;vec4 k=mix(texture(uA,cu),texture(uB,cu),uMix);sky=sky*(1.-k.a)+k.rgb;
        // reflect the hills by walking over the height map
        float hit=0.;if(inw){float st=6.;float q=4.;for(int i=0;i<16;i++){vec3 w=vW+R*q;if(abs(w.x)>2040.||abs(w.z)>2040.||w.y>430.)break;float g=terrainH(w.xz)+texture(uMask,w2uv(w.xz)).g*9.;if(g>w.y){hit=smoothstep(0.,3.,g-w.y);break;}q+=st;st*=1.28;}}
        vec3 amb=uHorizon*.8+uZenith*.6;vec3 hill=mix(vec3(.030,.045,.018),vec3(.5,.55,.62),uSnow*.6)*(amb*1.2+uSunCol*.10*uLightDir.y);sky=mix(sky,mix(hill,skyBase(R),.18),hit*.93);
        float sh=inw?texture(uTShadow,uv).r:1.;sh*=cloudShade(p);vec3 Hh=normalize(V+uLightDir);float nh=max(dot(N,Hh),0.);float a2=mix(.0032,.011,smoothstep(30.,900.,d));float D=a2/(3.1416*pow(nh*nh*(a2-1.)+1.,2.));vec3 spec=uSunCol*min(D*.045*F*8.,14.)*sh*(1.-ice*.6);
        vec3 deep=mix(vec3(.004,.040,.056),vec3(.010,.050,.054),lk);vec3 body=mix(deep,vec3(.07,.27,.23),exp(-dep*.36))*(amb*.95+uSunCol*max(uLightDir.y,.03)*.38*sh);
        // low sun glowing through the backs of the waves
        float thr=pow(sat(dot(V.xz,-uLightDir.xz)*.5+.5),3.)*sat(vH*1.5+.22+rip*.9)*(1.-lk*.6);body+=uSunCol*vec3(.012,.085,.070)*thr*.55*sh*(1.-ice);
        // foam: along the shore, on breaking crests, around the hull and in the wake
        vec4 n1=texture(uNoise,p*.075+s*.05+t*vec2(.006,.003)),n2=texture(uNoise,p*.31-t*vec2(.008,.011));vec4 n3=texture(uNoise,p*.9+t*vec2(.02,.013));float lace=sat((n1.g*.34+n2.g*.36+n3.g*.30-.5)*1.7+.5)*.80+sat(1.-n2.b*1.9)*.20;
        float wave=sin(dep*3.2-t*1.1+texture(uNoise,p*.02).r*9.);float shore=smoothstep(.75,.0,dep+(texture(uNoise,p*.18+t*.01).g-.5)*.8)*smoothstep(-.4,.9,wave)*(1.-lk*.75);shore=max(shore,smoothstep(1.,.0,dep)*smoothstep(.62,.95,lace+wave*.2)*(1.-lk));
        float cap=smoothstep(.60,1.05,vH/(vA*.62+.02)+(texture(uNoise,p*.013+t*.004).r-.5)*1.5)*smoothstep(.35,.85,uWind+.12)*(1.-lk)*smoothstep(900.,120.,d);cap*=smoothstep(.50,.72,lace);
        float wk=sat(wake+hullF*.75);wk=smoothstep(.98-wk*1.05,1.45-wk*.95,lace+wk*.22);float fo=sat(max(shore,max(cap*.85,wk))*(1.-ice));
        vec3 froth=(amb*.95+uSunCol*(.10+.55*max(uLightDir.y,.12))*sh)*mix(.72,.92,n2.g);
        vec3 col=mix(body,sky,F)+spec*(1.-fo*.85);col=mix(col,froth,fo*.86);
        float al=max(sat(1.-exp(-dep*1.7)),max(F,fo));al=min(al,smoothstep(-.02,.05,dep));
        if(ice>.01){float cr=smoothstep(.07,.0,texture(uNoise,p*.0042+.1).b)+smoothstep(.05,.0,texture(uNoise,p*.013).b)*.5;float sn=smoothstep(.47,.62,texture(uNoise,p*.011).r);
          vec3 ic=mix(vec3(.16,.27,.33),vec3(.42,.55,.62),texture(uNoise,p*.05).r);ic=mix(ic,vec3(.75,.82,.88),sat(cr)*.6);ic=mix(ic,vec3(.80,.84,.91),sn);vec3 li=amb*.75+uSunCol*max(uLightDir.y,.05)*.32*sh;
          vec3 ig=mix(ic*li,sky,F*(1.-sn*.75))+spec;col=mix(col,ig,ice);al=mix(al,1.,ice);}
        gl_FragColor=vec4(atmos(col,vW),al);}`});
    const o=this.o=new THREE.Mesh(g,m);o.renderOrder=0;o.frustumCulled=false;o.layers.enable(1);scene.add(o);
  }
  /** Push the water at a point: r metres wide, up by h, leaving f of foam. */
  poke(x,z,r,h,f=0){if(this.queue.length<10&&Math.max(Math.abs(x-this.c.x),Math.abs(z-this.c.y))<S*.48)this.queue.push([x,z,r,h,f])}
  /** hull: null, or {m: car matrix, h: hull size, k: how far it has turned into a boat}. */
  update(dt,eye,centre,near,hull){
    const u=this.u;u.uEye.value.copy(eye);u.uSea.value=W.swellScale(U.uWind.value);u.uBo.value=hull?hull.k:0;if(hull){u.uBM.value.copy(hull.m).invert();const h=hull.h;u.uHull.value.set(h.zs,h.zm,h.zb,h.B*(.55+.45*hull.k))}
    this.live=near?1:0;u.uSc.value.z=this.live;if(!near){this.queue.length=0;this.cp.set(1e6,1e6);return}
    this.acc=Math.min(this.acc+dt,.05);const r=this.r,old=r.getRenderTarget(),au=r.shadowMap.autoUpdate;let first=true;if(this.acc<1/60-.001)return;r.shadowMap.autoUpdate=false;
    while(this.acc>=1/60-.001){this.acc-=1/60;const q=this.sim.uniforms;this.c.set(centre.x,centre.z);for(let i=0;i<10;i++){const s=first?this.queue[i]:null;if(s){this.st[i].set(s[0],s[1],s[2],s[3]);this.fo[i]=s[4]}else{this.st[i].w=0;this.fo[i]=0}}first=false;
      q.t.value=this.a.texture;q.rain.value=this.rain||0;q.tm.value=U.uTime.value%100;r.setRenderTarget(this.b);r.render(this.qs,this.qc);[this.a,this.b]=[this.b,this.a];this.cp.copy(this.c)}
    this.queue.length=0;r.setRenderTarget(old);r.shadowMap.autoUpdate=au;u.uSim.value=this.a.texture;u.uSc.value.set(this.c.x,this.c.y,1);
  }
}
