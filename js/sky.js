// Time of day, weather, volumetric clouds, the sky dome and everything the light depends on.
import * as THREE from 'three';
import {U,COMMON} from './shaders.js';
import {clamp,lerp,smooth,rng} from './util.js';

/* colours by sun height in degrees (linear light) */
const K=[
 // elev  zenith             horizon            glow              belt              light               fog  exposure
 [-20,[.0035,.0065,.017],[.009,.014,.028],[0,0,0],       [0,0,0],         [.16,.22,.36], 1,  2.9],
 [-9, [.010,.018,.050],[.035,.038,.065],[.10,.035,.02],[.008,.005,.012],[.12,.16,.27], 1,  2.2],
 [-5, [.026,.045,.125],[.13,.095,.115],[.52,.16,.06],[.035,.02,.04],[.02,.02,.03], 1.1,1.45],
 [-1.5,[.070,.115,.27],[.34,.22,.22],[1.5,.46,.13],[.12,.06,.10],[.9,.25,.06], 1.2,.88],
 [2,  [.095,.165,.40],[.60,.33,.25],[2.6,.78,.15],[.20,.08,.12],[7.0,2.05,.40],1.25,.68],
 [7,  [.105,.21,.51],[.70,.48,.34],[2.1,.86,.25],[.12,.06,.08],[8.8,3.7,1.15],1.15,.60],
 [16, [.105,.25,.62],[.68,.62,.55],[1.15,.70,.34],[.02,.015,.02],[9.2,6.4,3.9],1,.50],
 [30, [.10,.25,.64],[.60,.70,.80],[.45,.42,.34],[0,0,0],[9.4,7.8,5.9],.9,.45],
 [60, [.085,.22,.60],[.55,.70,.86],[.25,.27,.26],[0,0,0],[9.6,8.5,7.0],.85,.42]];
const mixA=(a,b,t)=>a.map((x,i)=>lerp(x,b[i],t));
export function keyAt(e){let i=0;while(i<K.length-2&&e>K[i+1][0])i++;const a=K[i],b=K[i+1],t=clamp((e-a[0])/(b[0]-a[0]));
  return{zenith:mixA(a[1],b[1],t),horizon:mixA(a[2],b[2],t),glow:mixA(a[3],b[3],t),belt:mixA(a[4],b[4],t),light:mixA(a[5],b[5],t),fog:lerp(a[6],b[6],t),exp:lerp(a[7],b[7],t)}}

export const WEATHER={
  clear:{label:'Clear',cover:.23,fog:.55,rain:0,dim:1,wind:.5},
  golden:{label:'Golden clouds',cover:.37,fog:.9,rain:0,dim:1,wind:.6},
  cloudy:{label:'Overcast',cover:.74,fog:1.3,rain:0,dim:.42,wind:.9},
  rain:{label:'Rain',cover:.84,fog:2.2,rain:1,dim:.25,wind:1.3},
  mist:{label:'Morning mist',cover:.34,fog:6.5,rain:0,dim:.8,wind:.25}};
export const SEASONS=['spring','summer','autumn','winter'];
const S={ // grassA, grassB, crop, plough, bloom
  spring:[[.085,.21,.028],[.17,.27,.04],[.16,.27,.05],[.15,.095,.06],[.72,.60,.04]],
  summer:[[.13,.20,.035],[.29,.27,.075],[.60,.41,.11],[.24,.17,.09],[.34,.24,.46]],
  autumn:[[.17,.165,.035],[.30,.225,.055],[.42,.29,.10],[.125,.08,.05],[.24,.20,.06]],
  winter:[[.14,.15,.07],[.21,.19,.10],[.26,.22,.13],[.12,.09,.065],[.18,.17,.09]]};

export class Sky{
  constructor(renderer,scene){
    this.r=renderer;this.scene=scene;this.time=19.1;this.season=[0,0,1,0];this.target='autumn';this.weather='golden';
    this.w={...WEATHER.golden};this.exposure=.8;this.elev=8;this.snowFall=0;this.dirty=true;
    this.light=new THREE.DirectionalLight(0xffffff,1);this.light.castShadow=true;this.light.layers.enable(1);
    const sh=this.light.shadow;sh.mapSize.set(4096,4096);sh.bias=-.0004;sh.normalBias=.05;sh.radius=1.6;
    const c=sh.camera;c.near=1;c.far=900;scene.add(this.light,this.light.target);this.setShadowSpan(95);
    this.clouds();this.dome();this.terrainShadow();
    this.pm=new THREE.PMREMGenerator(renderer);this.envT=0;
  }
  setShadowSpan(s){this.span=s;const c=this.light.shadow.camera;c.left=c.bottom=-s;c.right=c.top=s;c.updateProjectionMatrix()}
  clouds(){
    // tileable Perlin-Worley volume
    const n=64,d=new Uint8Array(n*n*n*2),r=rng(9);
    const W=q=>{const p=new Float32Array(q*q*q*3).map(()=>r());return(x,y,z)=>{x*=q;y*=q;z*=q;const i=x|0,j=y|0,k=z|0;let m=9;for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let c=-1;c<=1;c++){const o=((((k+c+q)%q)*q+(j+b+q)%q)*q+(i+a+q)%q)*3,X=i+a+p[o]-x,Y=j+b+p[o+1]-y,Z=k+c+p[o+2]-z,e=X*X+Y*Y+Z*Z;if(e<m)m=e}return 1-Math.sqrt(m)}};
    const V=q=>{const p=new Float32Array(q*q*q).map(()=>r()),g=(i,j,k)=>p[(((k%q)*q)+j%q)*q+i%q];return(x,y,z)=>{x*=q;y*=q;z*=q;const i=x|0,j=y|0,k=z|0;let u=x-i,v=y-j,w=z-k;u=u*u*(3-2*u);v=v*v*(3-2*v);w=w*w*(3-2*w);const L=lerp;return L(L(L(g(i,j,k),g(i+1,j,k),u),L(g(i,j+1,k),g(i+1,j+1,k),u),v),L(L(g(i,j,k+1),g(i+1,j,k+1),u),L(g(i,j+1,k+1),g(i+1,j+1,k+1),u),v),w)}};
    const w1=W(4),w2=W(8),w3=W(16),v1=V(4),v2=V(8),v3=V(16);
    for(let z=0,o=0;z<n;z++)for(let y=0;y<n;y++)for(let x=0;x<n;x++,o+=2){const X=x/n,Y=y/n,Z=z/n,b=w2(X,Y,Z),c=w3(X,Y,Z);d[o]=clamp((v1(X,Y,Z)*.5+v2(X,Y,Z)*.28+v3(X,Y,Z)*.12)*.62+w1(X,Y,Z)*.34+b*.16)*255;d[o+1]=clamp(b*.55+c*.45)*255}
    const t=new THREE.Data3DTexture(d,n,n,n);t.format=THREE.RGFormat;t.minFilter=t.magFilter=THREE.LinearFilter;t.wrapS=t.wrapT=t.wrapR=THREE.RepeatWrapping;t.unpackAlignment=1;t.needsUpdate=true;
    const mk=()=>new THREE.WebGLRenderTarget(this.cs,this.cs,{type:THREE.HalfFloatType,depthBuffer:false,generateMipmaps:false});
    this.cs=1536;this.tiles=8;this.rt=[mk(),mk(),mk()];this.tile=0;this.fade=1;
    this.cam=new THREE.OrthographicCamera(-1,1,1,-1,0,1);this.quad=new THREE.Mesh(new THREE.PlaneGeometry(2,2));this.qs=new THREE.Scene();this.qs.add(this.quad);this.quad.frustumCulled=false;
    this.cm=new THREE.ShaderMaterial({uniforms:{...U,uN3:{value:t},uCov:{value:.4},uOff:{value:0},uDim:{value:1}},depthTest:false,depthWrite:false,blending:THREE.NoBlending,
      vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:COMMON+/*glsl*/`
      varying vec2 vUv;uniform highp sampler3D uN3;uniform float uCov,uOff,uDim;const float R=420000.;
      float at(float dy,float a){return R*(-dy+sqrt(dy*dy+2.*a/R));}
      float dens(vec3 p,float a){float ds=exp(-dot(p.xz,p.xz)/(1.1e8));float y=(a-950.)/1500.;if(y<0.||y>1.)return 0.;vec3 q=vec3(p.x+uOff,a*1.5,p.z+uOff*.4);
        float big=texture(uNoise,q.xz*.0000165+.37).r;float cov=sat(uCov+(big-.5)*.75);
        float s=texture(uN3,q/5600.).r;float shape=smoothstep(0.,.12,y)*smoothstep(1.,.25,y);
        float d=sat((s*mix(.75,1.15,shape)*shape-(1.-cov)*.80)*5.);if(d<=0.)return 0.;
        float e=texture(uN3,q/1450.).g;float e2=mix(.5,texture(uN3,q/420.).g,ds);return sat((d-(e*.70+e2*.30)*(1.-d*.62)*.72)*1.9);}
      float hg(float m,float g){return (1.-g*g)/(12.566*pow(1.+g*g-2.*g*m,1.5));}
      void main(){vec2 u=vUv*2.-1.;float r2=dot(u,u);vec3 d=vec3(2.*u.x,1.-r2,2.*u.y)/(1.+r2);if(d.y<-.02){gl_FragColor=vec4(0.);return;}d.y=max(d.y,.002);d=normalize(d);
        float t0=at(d.y,950.),t1=at(d.y,2450.);t1=min(t1,t0+14000.);const int N=46;float dt=(t1-t0)/float(N);float t=t0+dt*hash12(gl_FragCoord.xy);
        float mu=dot(d,uLightDir);float ph=mix(hg(mu,.62),hg(mu,-.18),.42)+hg(mu,.93)*.045+.045;vec3 L=uSunCol*uDim;
        vec3 C=vec3(0.);float T=1.;vec3 ambT=uZenith*1.5+uHorizon*.35,ambB=uHorizon*.55+uGlow*.10;
        float sy=max(uLightDir.y,-.02);
        for(int i=0;i<N;i++){vec3 p=d*t;float a=t*d.y+t*t/(2.*R);float D=dens(p,a);
          if(D>.002){float od=0.,s=70.;vec3 lp=p;float la=a;for(int j=0;j<5;j++){lp+=uLightDir*s;la+=sy*s;od+=dens(lp,la)*s;s*=1.75;}
            float y=sat((a-950.)/1500.);float sh=exp(-od*.0062)*.85+exp(-od*.0013)*.22;float powd=1.-exp(-D*5.);
            vec3 E=L*min(ph,.34)*sh*mix(.55,1.,powd)*4.4+mix(ambB,ambT,y)*.95;
            float x=D*dt*.0052;float a1=1.-exp(-x);vec3 fogc=skyBase(vec3(d.x,max(d.y,.03),d.z));E=mix(fogc,E,exp(-t/30000.));C+=T*a1*E;T*=1.-a1;if(T<.02)break;}
          t+=dt;}
        // high cirrus streaks
        float tc=at(d.y,7600.);vec2 q=(d*tc).xz+uOff*2.;vec2 w=q*.000013;w+=(texture(uNoise,w*.45).rg-.5)*.035;
        float ci=texture(uNoise,w*vec2(.7,2.1)).r*.55+texture(uNoise,w*vec2(2.1,9.)+.3).r*.28+texture(uNoise,w*vec2(7.,31.)).r*.17;ci=smoothstep(.45,.85,ci)*.60*smoothstep(.0,.10,d.y)*(1.-uCov*.4);
        vec3 cc=L*(min(hg(mu,.55),.3)*2.6+.05)+uHorizon*.5+uGlow*.10;cc=mix(skyBase(d),cc,exp(-tc/70000.));C+=T*ci*cc;T*=1.-ci;
        gl_FragColor=vec4(C,1.-T);}`});
  }
  dome(){
    this.dm=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{...U,uA:{value:this.rt[0].texture},uB:{value:this.rt[1].texture},uMix:{value:1},uEnv:{value:0},uMoon:{value:new THREE.Vector3(.4,.5,.3)},uAur:{value:0},uDim:{value:1},uGroundC:{value:new THREE.Vector3(.1,.12,.05)}},
      vertexShader:'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',
      fragmentShader:COMMON+/*glsl*/`
      varying vec3 vD;uniform sampler2D uA,uB;uniform float uMix,uEnv,uAur,uDim;uniform vec3 uMoon,uGroundC;
      void main(){vec3 d=normalize(vD);vec3 c=skyBase(d);float mu=dot(d,uSunDir);
        if(d.y>-.02){
          if(uEnv<.5){ // stars and moon
            if(uNight>.02){vec3 q=d*220.;vec3 id=floor(q);float h=hash12(id.xy+id.z*17.3);vec3 o=fract(q)-.5;float s=smoothstep(.22,.0,length(o))*step(.987,h);c+=vec3(.8,.9,1.2)*s*uNight*1.3*(.6+.4*sin(uTime*3.+h*900.))*smoothstep(0.,.25,d.y);
              float band=exp(-pow(dot(d,normalize(vec3(.5,.35,-.8))),2.)*14.);c+=vec3(.03,.035,.055)*band*uNight*texture(uNoise,d.xz*.9).r;}
            float m=dot(d,uMoon);c+=vec3(1.7,1.75,1.9)*smoothstep(.99985,.99990,m)*(.75+.35*texture(uNoise,d.xy*14.).r)*uNight+vec3(.10,.13,.2)*pow(max(m,0.),260.)*uNight;
            if(uAur>.01){float a=0.;for(int i=0;i<5;i++){float hh=.16+float(i)*.07;vec2 p=d.xz/(d.y+.12)*(1.+hh);float n=texture(uNoise,p*.055+vec2(uTime*.0016,0.)).r;a+=pow(1.-abs(n-.5)*2.,14.)*exp(-float(i)*.35);}
              c+=mix(vec3(.05,.9,.45),vec3(.35,.15,.8),sat(d.y*1.4))*a*.34*uAur*smoothstep(.04,.2,d.y)*smoothstep(.95,.4,d.y);}
          }
          vec3 sun=uSunCol*uDim*smoothstep(-.09,-.01,uSunDir.y);
          float disc=smoothstep(.99965,.99978,mu);c+=sun*disc*(uEnv>.5?3.:9.)*smoothstep(-.012,.004,d.y);
          vec2 uv=d.xz/(1.+max(d.y,0.))*.5+.5;vec4 k=vec4(0.);for(int i=0;i<5;i++){vec2 o=i==0?vec2(0.):vec2(i==1?1.:i==2?-1.:0.,i==3?1.:i==4?-1.:0.)*(1.4/1536.);k+=mix(texture(uA,uv+o),texture(uB,uv+o),uMix)*(i==0?.36:.16);}k*=smoothstep(-.012,.012,d.y);
          c=c*(1.-k.a)+k.rgb;
        }
        if(uEnv>.5){float g=smoothstep(.02,-.06,d.y);c=mix(c,uGroundC,g);c=min(c,vec3(30.));}
        gl_FragColor=vec4(c,1.);}`});
    this.mesh=new THREE.Mesh(new THREE.SphereGeometry(10,48,24),this.dm);this.mesh.frustumCulled=false;this.mesh.renderOrder=40;this.mesh.layers.enable(1);this.scene.add(this.mesh);
    this.envScene=new THREE.Scene();this.envMesh=new THREE.Mesh(new THREE.SphereGeometry(10,48,24),this.dm.clone());this.envScene.add(this.envMesh);
    const eu=this.envMesh.material.uniforms;for(const k in this.dm.uniforms)if(k!=='uEnv')eu[k]=this.dm.uniforms[k];eu.uEnv={value:1};
  }
  terrainShadow(){
    this.ts=new THREE.WebGLRenderTarget(512,512,{depthBuffer:false,format:THREE.RedFormat,type:THREE.UnsignedByteType});U.uTShadow.value=this.ts.texture;
    const {uTShadow,...rest}=U;
    this.tm=new THREE.ShaderMaterial({uniforms:{...rest,uTShadow:{value:null}},depthTest:false,depthWrite:false,vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:COMMON+/*glsl*/`varying vec2 vUv;void main(){vec2 p=vUv*4096.-2050.;float h0=terrainH(p)+1.2;float s=1.,t=10.,st=14.;vec3 L=normalize(vec3(uLightDir.x,max(uLightDir.y,.012),uLightDir.z));
        for(int i=0;i<44;i++){vec3 q=vec3(p.x,h0,p.y)+L*t;if(abs(q.x)>2040.||abs(q.z)>2040.||q.y>420.)break;float d=q.y-terrainH(q.xz);s=min(s,.5+d/(t*.045+1.5));if(s<=0.)break;t+=st;st*=1.045;}gl_FragColor=vec4(vec3(smoothstep(0.,1.,s)),1.);}`});
  }
  pass(mat,rt,vp){const r=this.r,o=r.getRenderTarget(),sh=r.shadowMap.enabled;this.quad.material=mat;r.shadowMap.enabled=false;const ac=r.autoClear;r.autoClear=false;
    if(vp){rt.scissorTest=true;rt.scissor.set(...vp);}else rt.scissorTest=false;r.setRenderTarget(rt);r.render(this.qs,this.cam);r.setRenderTarget(o);r.autoClear=ac;r.shadowMap.enabled=sh}
  renderTiles(n){const T=this.tiles,s=this.cs/T;for(let i=0;i<n;i++){const x=this.tile%T,y=this.tile/T|0;this.pass(this.cm,this.rt[2],[x*s,y*s,s,s]);if(++this.tile>=T*T){this.tile=0;this.rt=[this.rt[1],this.rt[2],this.rt[0]];this.fade=0;this.dm.uniforms.uA.value=this.rt[0].texture;this.dm.uniforms.uB.value=this.rt[1].texture;return true}}return false}
  /** Redraw everything at once after a jump in time, season or weather. */
  flush(){this.apply();this.tile=0;this.renderTiles(this.tiles**2);this.renderTiles(this.tiles**2);this.fade=1;this.dm.uniforms.uMix.value=1;this.pass(this.tm,this.ts);this.bakeEnv()}
  bakeEnv(){const old=this.envRT;this.envRT=this.pm.fromScene(this.envScene,0,.1,100,{size:128});this.scene.environment=this.envRT.texture;this.scene.environmentIntensity=1.55;if(old)old.dispose()}
  /** The evening hour at which the sun stands this many degrees up. */
  timeAt(e){const[sp,su,au,wi]=this.season,peak=46*sp+58*su+38*au+24*wi;return e>=0?6+14.2*(1-Math.asin(clamp(e/peak))/Math.PI):20.2+9.8*Math.asin(clamp(-e/34))/Math.PI}
  /** Sun position and every colour for the current time, season and weather. */
  apply(){
    const t=this.time,[sp,su,au,wi]=this.season,peak=46*sp+58*su+38*au+24*wi;
    const day=(t-6)/14.2;let e;if(day>=0&&day<=1)e=Math.sin(day*Math.PI)*peak;else{const q=t<6?t+24:t,m=(q-20.2)/9.8;e=-Math.sin(m*Math.PI)*34}
    // sinks gently through the golden hour
    this.elev=e;const er=e*Math.PI/180,az=lerp(.35,-Math.PI-.10,clamp((t-6)/14.2,-.2,1.2));
    U.uSunDir.value.set(Math.cos(az)*Math.cos(er),Math.sin(er),-Math.sin(az)*Math.cos(er)*.75).normalize();
    const k=keyAt(e),w=this.w,moon=this.dm.uniforms.uMoon.value;moon.set(.55,.42,.5).normalize();
    const useMoon=e<-4.5,L=U.uLightDir.value;if(useMoon)L.copy(moon);else{L.copy(U.uSunDir.value);if(L.y<.018){L.y=.018;L.normalize()}}
    const grey=clamp((w.cover-.55)*2.6),lum=c=>c[0]*.25+c[1]*.6+c[2]*.15,g=(c,m,b=1)=>{const l=lum(c);return c.map(x=>lerp(x,l,m)*b)};
    U.uZenith.value.set(...g(k.zenith,grey*.8,1-grey*.15));U.uHorizon.value.set(...g(k.horizon,grey*.75,1-grey*.2));U.uGlow.value.set(...g(k.glow,grey*.6,1-grey*.78));U.uBelt.value.set(...k.belt);
    U.uSunCol.value.set(...k.light.map(x=>x*lerp(1,w.dim,.75)));
    this.light.color.setRGB(...k.light);this.light.intensity=w.dim;this.dm.uniforms.uDim.value=smooth(.85,.3,w.cover)*.9+.1;this.cm.uniforms.uDim.value=1;
    this.cm.uniforms.uCov.value=w.cover;U.uCover.value=clamp((w.cover-.25)*1.5);U.uLowSun.value=smooth(16,4,e);
    U.uFogDen.value=.00030*w.fog*k.fog*(1+au*.25+wi*.35);U.uHaze.value=.000055*k.fog*(1+w.fog*.35);U.uNight.value=smooth(-3,-11,e)*(1-grey*.8);U.uWind.value=w.wind;
    this.dm.uniforms.uAur.value=wi*smooth(-9,-15,e)*(1-grey);this.exposure=k.exp*lerp(1,1.30,grey)*lerp(1,.70,wi*smooth(0,12,e));this.night=smooth(3,-4,e);
    const m=i=>[0,1,2].map(c=>S.spring[i][c]*sp+S.summer[i][c]*su+S.autumn[i][c]*au+S.winter[i][c]*wi);
    U.uGrassA.value.set(...m(0));U.uGrassB.value.set(...m(1));U.uCrop.value.set(...m(2));U.uPlough.value.set(...m(3));U.uBloom.value.set(...m(4));
    U.uAutumn.value=au;U.uSpring.value=sp;U.uSnow.value=smooth(.25,.95,wi);U.uIce.value=smooth(.5,.9,wi);U.uSnowLine.value=sp*250+this.season[1]*345+au*285+wi*40;
    const sd=Math.max(L.y,0)*w.dim,gc=m(0),sn=U.uSnow.value;this.dm.uniforms.uGroundC.value.set(...[0,1,2].map(c=>lerp(gc[c],.75,sn)*(k.light[c]*sd*.3+k.horizon[c]*.55)));
  }
  update(dt,cam,focus,flow){
    this.time=(this.time+dt*flow+24)%24;
    const T=SEASONS.indexOf(this.target);let ch=false;for(let i=0;i<4;i++){const g=i===T?1:0,d=g-this.season[i];if(Math.abs(d)>1e-3){this.season[i]+=clamp(d,-dt*.55,dt*.55);ch=true}else this.season[i]=g}
    const s=this.season.reduce((a,b)=>a+b,0);this.season=this.season.map(x=>x/s);
    const W=WEATHER[this.weather];for(const k of['cover','fog','rain','dim','wind'])this.w[k]=lerp(this.w[k],W[k],1-Math.exp(-dt*.7));
    const snow=this.season[3];this.snowFall=this.w.rain*smooth(.4,.7,snow);this.rainFall=this.w.rain*(1-smooth(.3,.6,snow));
    U.uWet.value=lerp(U.uWet.value,this.rainFall>.3?1:this.season[0]*.14,1-Math.exp(-dt*(this.rainFall>.3?.25:.05)));
    this.apply();U.uTime.value+=dt;this.cm.uniforms.uOff.value+=dt*16*(.5+this.w.wind);
    // the sun has jumped (clock slider, day and night keys): drop the half-painted clouds and repaint quickly under the new light
    if(this.tile===0&&!this.hurry||this.te===undefined)this.te=this.elev;const off=Math.abs(this.elev-this.te)>1.2;if(off&&!this.hurry){this.hurry=true;this.tile=0;this.te=this.elev}
    if(this.renderTiles(this.hurry?16:this.busy||ch?6:1)&&this.hurry){if(!off)this.hurry=false;this.te=this.elev}
    this.fade=Math.min(1,this.fade+dt*(this.busy||this.hurry?6:1.5));this.dm.uniforms.uMix.value=this.fade;
    this.tsT=(this.tsT||0)+1;if(this.tsT%10===0||this.busy||this.hurry)this.pass(this.tm,this.ts);
    this.envT+=dt;if(this.envT>(this.busy||this.hurry||ch?.12:2.2)){this.envT=0;this.bakeEnv()}
    // keep the shadow frustum glued to texels so shadows never shimmer
    const l=this.light,D=U.uLightDir.value,tx=2*this.span/l.shadow.mapSize.x,f=focus;
    const up=new THREE.Vector3(0,1,0),rx=new THREE.Vector3().crossVectors(up,D).normalize(),uy=new THREE.Vector3().crossVectors(D,rx);
    const a=Math.round(f.dot(rx)/tx)*tx,b=Math.round(f.dot(uy)/tx)*tx,c=f.dot(D);l.target.position.copy(rx).multiplyScalar(a).addScaledVector(uy,b).addScaledVector(D,c);
    l.position.copy(l.target.position).addScaledVector(D,420);l.target.updateMatrixWorld();l.updateMatrixWorld();
    this.mesh.position.copy(cam.position);
  }
}
