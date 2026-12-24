// Ground, far mountains, road surface and water.
import * as THREE from 'three';
import {U,COMMON,patch} from './shaders.js';
import * as W from './world.js';
import {lerp} from './util.js';

const tex=(d,fmt,type,fil=THREE.LinearFilter)=>{const t=new THREE.DataTexture(d,W.N,W.N,fmt,type);t.minFilter=t.magFilter=fil;t.unpackAlignment=1;t.needsUpdate=true;return t};
export function uploadMaps(){
  const N=W.N,n=new Uint16Array(N*N*2),hf=THREE.DataUtils.toHalfFloat;
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const k=j*N+i,a=W.H[k-(i?1:0)],b=W.H[k+(i<N-1?1:0)],c=W.H[k-(j?N:0)],d=W.H[k+(j<N-1?N:0)],x=(a-b)/8,z=(c-d)/8,l=1/Math.sqrt(x*x+z*z+1);n[k*2]=hf(x*l);n[k*2+1]=hf(z*l)}
  U.uHeight.value=tex(W.H,THREE.RedFormat,THREE.FloatType,THREE.NearestFilter);
  U.uNorm.value=tex(n,THREE.RGFormat,THREE.HalfFloatType);
  U.uMask.value=tex(W.mask,THREE.RGBAFormat,THREE.UnsignedByteType);U.uField.value=tex(W.field,THREE.RGBAFormat,THREE.UnsignedByteType);
}
const CH=256,CN=16;
export class Terrain{
  constructor(scene){
    this.lods=[];const segs=[64,32,16,8],carve=[[.0,6],[.55,11],[1.8,19],[5,34]];
    for(let l=0;l<4;l++){
      const n=segs[l],pos=[],idx=[],st=CH/n;
      for(let j=-1;j<=n+1;j++)for(let i=-1;i<=n+1;i++){const sk=i<0||j<0||i>n||j>n;pos.push(Math.min(Math.max(i,0),n)*st,sk?1:0,Math.min(Math.max(j,0),n)*st)}
      const w=n+3;for(let j=0;j<n+2;j++)for(let i=0;i<n+2;i++){const a=j*w+i,b=a+1,c=a+w,d=c+1;if((i+j)&1)idx.push(a,c,b,b,c,d);else idx.push(a,c,d,a,d,b)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(new Float32Array(pos.length).fill(0).map((_,i)=>i%3===1?1:0),3));g.setIndex(idx);
      const m=patch(new THREE.MeshStandardMaterial({roughness:1,metalness:0}),{key:'terrain',uniforms:{uCv:{value:new THREE.Vector2(...carve[l])},uSk:{value:3+l*l*7}},
        vp:'uniform vec2 uCv;uniform float uSk;',
        vb:`vec2 wq=(instanceMatrix*vec4(position.x,0.,position.z,1.)).xz;float hh=texelFetch(uHeight,ivec2(clamp((wq+2048.)/4.+.5,vec2(0.),vec2(1023.))),0).r;
          hh-=uCv.x*smoothstep(uCv.y+9.,uCv.y,texture(uMask,w2uv(wq)).r*60.);transformed=vec3(position.x,hh-position.y*uSk,position.z);`,
        fp:'vec3 gN;',
        fc:`if(vWPos.y<-4.5){gN=vec3(0.,1.,0.);diffuseColor.rgb=vec3(.03,.05,.05);}else{vec2 gu=w2uv(vWPos.xz);vec2 nx=texture(uNorm,gu).rg;gN=vec3(nx.x,sqrt(max(0.,1.-dot(nx,nx))),nx.y);vec4 gm=texture(uMask,gu),gf=texture(uField,gu);
          float gd=length(vWPos-cameraPosition);if(gd<160.){float k=.16*(1.-gd/160.)*(1.-uSnow*.65);vec2 q=vWPos.xz*.23;float a=texture(uNoise,q).g;gN=normalize(gN+vec3(a-texture(uNoise,q+vec2(.006,0.)).g,0.,a-texture(uNoise,q+vec2(0.,.006)).g)*k*6.);}
          float rst=smoothstep(.12,.26,1.-gN.y);vec3 gN0=gN;if(rst>.001)rockD(vWPos,gN,gd);
          diffuseColor.rgb=gm.r*60.<2.4&&gd<900.?vec3(.06):groundCol(vWPos.xz,vWPos.y,gN,gm,gf);gAO=(1.-gm.g*.45)*(1.-gm.b*.5)*mix(1.,.8,smoothstep(0.,.5,1.-gN.y));if(rst>.001){gN=normalize(mix(gN,gRn,gRk*.92));gAO*=mix(1.,.38+.62*smoothstep(.15,.75,gRh.y),gRk);}diffuseColor.rgb*=1.-gm.b*.22;}`,
        fr:'roughnessFactor=gRough;',fn:'normal=normalize((viewMatrix*vec4(gN,0.)).xyz);'});
      const im=new THREE.InstancedMesh(g,m,CN*CN);im.frustumCulled=false;im.receiveShadow=true;im.count=0;im.matrixAutoUpdate=false;im.layers.enable(1);scene.add(im);this.lods.push(im);
    }
    this.ch=[];for(let j=0;j<CN;j++)for(let i=0;i<CN;i++){let a=1e9,b=-1e9;for(let v=0;v<=64;v+=4)for(let u=0;u<=64;u+=4){const h=W.H[Math.min(W.N-1,j*64+v)*W.N+Math.min(W.N-1,i*64+u)];a=Math.min(a,h);b=Math.max(b,h)}
      this.ch.push({x:i*CH-W.HALF,z:j*CH-W.HALF,top:b,s:new THREE.Sphere(new THREE.Vector3(i*CH-W.HALF+128,(a+b)/2,j*CH-W.HALF+128),Math.hypot(181,(b-a)/2+12))})}
    this.m=new THREE.Matrix4();this.outer(scene);
  }
  outer(scene){
    const E=2044,L=[];for(let x=-E;x<=E+1;x+=E/64)L.push(x);for(let s=32,x=E+s;x<10500;s*=1.085,x+=s){L.push(x);L.unshift(-x)}
    const n=L.length-1,pos=[],idx=[];for(let j=0;j<=n;j++)for(let i=0;i<=n;i++)pos.push(L[i],Math.max(Math.abs(L[i]),Math.abs(L[j]))<E-1?0:W.natural(L[i],L[j]),L[j]);
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){if(Math.max(Math.abs(L[i]+L[i+1]),Math.abs(L[j]+L[j+1]))<E*2)continue;const a=j*(n+1)+i;if((i+j)&1)idx.push(a,a+n+1,a+1,a+1,a+n+1,a+n+2);else idx.push(a,a+n+1,a+n+2,a,a+n+2,a+1)}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);{const q=[];for(let k=0;k<pos.length;k+=3){const x=pos[k],z=pos[k+2],e=12,a=W.natural(x-e,z)-W.natural(x+e,z),b=W.natural(x,z-e)-W.natural(x,z+e),l=1/Math.hypot(a,e*2,b);q.push(a*l,e*2*l,b*l)}g.setAttribute('normal',new THREE.Float32BufferAttribute(q,3))}
    const m=patch(new THREE.MeshStandardMaterial({roughness:1}),{key:'outer',vp:'varying vec3 vON;',vn:'vON=normal;',fp:'varying vec3 vON;vec3 oN;',
      fc:`vec3 on=normalize(vON);vec2 q=vWPos.xz;float e=.0035;vec2 g1=vec2(texture(uNoise,q*.0021).r-texture(uNoise,q*.0021+vec2(e,0.)).r,texture(uNoise,q*.0021).r-texture(uNoise,q*.0021+vec2(0.,e)).r),g2=vec2(texture(uNoise,q*.0075).r-texture(uNoise,q*.0075+vec2(e,0.)).r,texture(uNoise,q*.0075).r-texture(uNoise,q*.0075+vec2(0.,e)).r);
        float hi=smoothstep(60.,260.,vWPos.y);oN=normalize(on+vec3(g1.x+g2.x,0.,g1.y+g2.y)*7.*hi);vec4 z4=vec4(0.);vec4 om=vec4(1.,smoothstep(290.,170.,vWPos.y+(texture(uNoise,q*.004).r-.5)*80.)*smoothstep(.45,.2,1.-on.y)*.95,0.,0.);
        if(on.y<.93)rockD(vWPos,on,length(vWPos-cameraPosition));diffuseColor.rgb=groundCol(q,vWPos.y,oN,om,z4);if(gRh.x>=0.)oN=normalize(mix(oN,gRn,gRk*.9));vec3 fo=mix(vec3(.022,.040,.018),vec3(.05,.065,.025),texture(uNoise,q*.02).g);diffuseColor.rgb=mix(diffuseColor.rgb,mix(fo,vec3(.45,.5,.56),uSnow*.55),om.g);`,fr:'roughnessFactor=1.;',fn:'normal=normalize((viewMatrix*vec4(oN,0.)).xyz);'});
    const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.layers.enable(1);scene.add(o);
  }
  update(cam,fr){
    const c=[0,0,0,0];for(const k of this.ch){if(k.top<-6||!fr.intersectsSphere(k.s))continue;const dx=Math.max(Math.abs(cam.x-k.x-128)-128,0),dz=Math.max(Math.abs(cam.z-k.z-128)-128,0),d=Math.hypot(dx,dz),l=d<230?0:d<560?1:d<1250?2:3;this.m.makeTranslation(k.x,0,k.z);this.lods[l].setMatrixAt(c[l]++,this.m)}
    this.lods.forEach((l,i)=>{l.count=c[i];l.visible=c[i]>0;l.instanceMatrix.needsUpdate=true});
  }
}

export function buildRoads(scene){
  const m=patch(new THREE.MeshStandardMaterial({roughness:.9,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.OneFactor,blendDstAlpha:THREE.OneFactor}),{key:'road',
    vp:'attribute vec3 aR;varying vec3 vR;',vb:'vR=aR;',
    fp:`varying vec3 vR;float rPud=0.;`,
    fc:`float u=vR.x,s=vR.y,hw=abs(vR.z),au=abs(u);vec4 a=texture(uNoise,vWPos.xz*.37),b=texture(uNoise,vWPos.xz*.041),c=texture(uNoise,vec2(u*.05,s*.0045)),fi=texture(uNoise,vWPos.xz*1.9);
      float tr=exp(-pow((abs(au-hw*.5)-.80)/.36,2.));float base=.046+.030*a.g+.028*b.r+.016*(fi.a-.5)+.018*(c.r-.5);{float nd=smoothstep(34.,4.,length(vWPos-cameraPosition));if(nd>0.){vec4 g1=texture(uNoise,vWPos.xz*4.7),g2=texture(uNoise,vWPos.zx*9.1);base*=1.+nd*(.75*(g1.a-.5)+.85*smoothstep(.62,.80,g2.g)-.35*smoothstep(.40,.22,g1.g));}}base*=1.-.20*tr;gRough=.80-.13*tr+.12*(a.g-.5);
      vec3 col=vec3(base*1.04,base,base*.97);
      float pt=smoothstep(.60,.61,texture(uNoise,vec2(floor(u*.45+.5)*.13,floor(s*.11)*.17)).r)*step(au,hw-.3);col*=1.-.24*pt;
      float cr=smoothstep(.10,.02,texture(uNoise,vWPos.xz*.052+(b.rg-.5)*.03).b)*smoothstep(.52,.70,b.r);col*=1.-.55*cr;
      float aa=fwidth(u)+.004,L=fract(s/9.);float dash=smoothstep(0.,.01,L)*smoothstep(.45,.44,L);
      float mk=smoothstep(.075+aa,.075-aa*.5,au)*dash+smoothstep(.06+aa,.06-aa*.5,abs(au-(hw-.45)));mk*=.35+.65*smoothstep(.30,.58,a.g*.6+b.g*.4+.05);
      col=mix(col,vec3(.70,.68,.62),sat(mk)*.88*smoothstep(0.,hw,vR.z));
      float eg=smoothstep(hw-.55,hw+.1,au+(b.r-.5)*.9);col=mix(col,vec3(.16,.13,.095)*(.55+.8*a.g),eg*.75);
      vec4 gm=texture(uMask,w2uv(vWPos.xz));
      float lf=smoothstep(.53,.60,texture(uNoise,vWPos.xz*.83).g*.6+a.r*.25+(1.-tr)*.10+smoothstep(hw-2.2,hw,au)*.15)*sat(gm.g+gm.b*2.2+.12);
      col=mix(col,mix(vec3(.50,.17,.025),vec3(.62,.38,.05),fi.g),lf*uAutumn*.85);col=mix(col,vec3(.85,.50,.58),lf*uSpring*.4*sat(gm.b*2.));
      float w=uWet;col*=1.-.42*w;gRough=mix(gRough,.34,w);rPud=w*smoothstep(.50,.60,b.r+.10*tr+(a.r-.5)*.12);gRough=mix(gRough,.035,rPud);col*=1.-.45*rPud;
      float hs=smoothstep(uSnowLine-10.,uSnowLine+90.,vWPos.y);float sn=max(uSnow,hs*.72)*sat(smoothstep(.35,.75,(1.-tr)*.62+b.r*.5+smoothstep(hw-1.6,hw,au)*.6));sn*=.93;col=mix(col,vec3(.74,.78,.86)*(.86+.2*a.g),sn);gRough=mix(gRough,.55,sn);col=mix(col,col*1.25+.02,uSnow*(1.-sn)*.5);
      diffuseColor.rgb=col;gAO=1.-gm.b*.4;diffuseColor.a=1.-smoothstep(hw+.25,hw+1.15,au+(a.g-.5)*.9+(b.r-.5)*.7);`,
    fr:'roughnessFactor=gRough;',
    fn:`{float k=.16*(1.-rPud)*(1.-uSnow*.5)*smoothstep(60.,8.,length(vWPos-cameraPosition));vec2 q=vWPos.xz*3.1;float n0=texture(uNoise,q).g;vec3 w=normalize((vec4(normal,0.)*viewMatrix).xyz+vec3(n0-texture(uNoise,q+vec2(.008,0.)).g,0.,n0-texture(uNoise,q+vec2(0.,.008)).g)*k*5.);normal=normalize((viewMatrix*vec4(w,0.)).xyz);}`});
  const Lp=[-1.35,-.45,0,.45,1.35];
  W.roads.slice().reverse().forEach((r,ri)=>{
    const pos=[],nor=[],ar=[],idx=[],n=r.closed?r.n+1:r.n,cols=[-(r.half+1.3),-(r.half+.2),-r.half*.5,0,r.half*.5,r.half+.2,r.half+1.3];
    for(let i=0;i<n;i++){const k=i%r.n,a=(k-1+r.n)%r.n,b=(k+1)%r.n,sl=(!r.closed&&(k===0||k===r.n-1))?0:(r.h[b]-r.h[a])/(2*r.ds),l=1/Math.hypot(1,sl);
      for(const u of cols){const e=Math.abs(u)>r.half+.5?-.16:0,cr=(1-Math.abs(u)/r.half)*.05;pos.push(r.x[k]+r.tz[k]*u,r.h[k]+.02+cr*(e?0:1)+e-(ri<3?.012*(3-ri):0),r.z[k]-r.tx[k]*u);nor.push(-sl*r.tx[k]*l,l,-sl*r.tz[k]*l);ar.push(u,i*r.ds,r.junc[k]?-r.half:r.half)}}
    const c=cols.length;for(let i=0;i<n-1;i++)for(let j=0;j<c-1;j++){const p=i*c+j;idx.push(p,p+c,p+1,p+1,p+c,p+c+1)}
    // split into strips so off-screen road is skipped
    const seg=80;for(let i0=0;i0<n-1;i0+=seg){const i1=Math.min(n-1,i0+seg),g=new THREE.BufferGeometry(),s=i0*c,e=(i1+1)*c;
      g.setAttribute('position',new THREE.Float32BufferAttribute(pos.slice(s*3,e*3),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(nor.slice(s*3,e*3),3));g.setAttribute('aR',new THREE.Float32BufferAttribute(ar.slice(s*3,e*3),3));
      g.setIndex(idx.slice(i0*(c-1)*6,i1*(c-1)*6).map(v=>v-s));const o=new THREE.Mesh(g,m);o.receiveShadow=true;o.renderOrder=1+ri;o.matrixAutoUpdate=false;o.layers.enable(1);scene.add(o)}
  });
}
