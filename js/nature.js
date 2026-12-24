// Trees, hedges, grass, and what the season puts in the air.
import * as THREE from 'three';
import {U,patch} from './shaders.js';
import * as W from './world.js';
import {rng,canvas,clamp,lerp,smooth} from './util.js';

/* leaf colours per species: [low, high] in linear light, per season */
const LEAF={
 spring:[[[.07,.19,.02],[.20,.36,.05]],[[.12,.26,.03],[.28,.42,.07]],[[.08,.20,.03],[.22,.36,.06]],[[.78,.36,.46],[.95,.70,.76]],[[.022,.065,.026],[.05,.115,.04]],[[.055,.15,.02],[.15,.28,.045]]],
 summer:[[[.045,.115,.014],[.12,.215,.03]],[[.08,.17,.025],[.18,.28,.05]],[[.05,.125,.018],[.13,.22,.035]],[[.05,.13,.02],[.13,.23,.035]],[[.018,.055,.022],[.042,.098,.034]],[[.045,.11,.016],[.12,.20,.035]]],
 autumn:[[[.36,.115,.012],[.70,.33,.03]],[[.62,.33,.02],[.86,.56,.05]],[[.42,.035,.010],[.80,.17,.018]],[[.46,.10,.02],[.78,.30,.05]],[[.020,.055,.020],[.048,.095,.030]],[[.15,.105,.015],[.42,.20,.025]]],
 winter:[[[.40,.42,.46],[.72,.76,.83]],[[.50,.53,.58],[.80,.84,.90]],[[.38,.40,.44],[.70,.74,.81]],[[.45,.47,.52],[.74,.78,.85]],[[.020,.050,.026],[.045,.085,.040]],[[.30,.32,.32],[.66,.70,.76]]]};
const palette=Array.from({length:12},()=>new THREE.Vector3());
const uPal={value:palette},uBare={value:0},uAtlas={value:null},uLeaf={value:null},uSnowT=U.uSnow,uRange={value:new THREE.Vector2(105,125)},uBake={value:0};

function leafTexture(){ // left: leaves, right: frosted twigs, third: needles, fourth: broad dense
  const S=512,c=canvas(S*4,S),g=c.getContext('2d'),r=rng(4);
  const tile=(x,fn)=>{g.save();g.beginPath();g.rect(x*S,0,S,S);g.clip();g.translate(x*S+S/2,S/2);fn();g.restore()};
  const leaf=(x,y,a,l,w,b)=>{g.save();g.translate(x,y);g.rotate(a);g.fillStyle=`rgb(${b},${b},${b})`;g.beginPath();g.moveTo(0,-l/2);g.bezierCurveTo(w,-l*.2,w*.8,l*.3,0,l/2);g.bezierCurveTo(-w*.8,l*.3,-w,-l*.2,0,-l/2);g.fill();g.strokeStyle=`rgba(0,0,0,.25)`;g.lineWidth=1.2;g.beginPath();g.moveTo(0,-l/2);g.lineTo(0,l/2);g.stroke();g.restore()};
  const twig=(x,y,a,l,w,d,col)=>{const X=x+Math.cos(a)*l,Y=y+Math.sin(a)*l;g.strokeStyle=col(d);g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(x,y);g.quadraticCurveTo(x+Math.cos(a+.2)*l*.5,y+Math.sin(a+.2)*l*.5,X,Y);g.stroke();if(d>0)for(let i=0;i<3;i++)twig(lerp(x,X,.35+i*.3),lerp(y,Y,.35+i*.3),a+(i%2?1:-1)*(.45+r()*.5),l*(.5+r()*.2),w*.62,d-1,col)};
  const blob=(n,R,L,w)=>{for(let i=0;i<n;i++){const a=r()*6.283,q=Math.pow(r(),.6)*R*(.82+.18*Math.sin(a*5+1)),k=i/n;leaf(Math.cos(a)*q,Math.sin(a)*q,r()*6.28,L*(.7+r()*.6),w*(.7+r()*.6),110+k*120+r()*25|0)}};
  tile(0,()=>{for(let i=0;i<7;i++)twig(0,0,i*.9,150,5,1,()=>'rgb(70,70,70)');blob(330,218,46,15)});
  tile(1,()=>{for(let i=0;i<9;i++)twig(0,0,i*.7+r()*.3,170,6,3,d=>{const b=130+d*-14+90;return`rgb(${b},${b},${b})`})});
  tile(2,()=>{const spray=(x,y,a,L,nl,bend,b0)=>{const n=Math.max(6,L/5.2|0);let px=x,py=y,q=a;g.lineCap='round';for(let i=0;i<=n;i++){const t=i/n;q+=bend/n;const nx=px+Math.cos(q)*L/n,ny=py+Math.sin(q)*L/n;g.strokeStyle='rgb(62,62,62)';g.lineWidth=3*(1-t*.7);g.beginPath();g.moveTo(px,py);g.lineTo(nx,ny);g.stroke();for(const s of[-1,1])for(let j=0;j<1;j++){const l=nl*(1-t*.5)*(.7+r()*.7),an=q+s*(.62+r()*.5),b=clamp((b0+t*95+r()*60)/255)*255|0;g.strokeStyle=`rgb(${b},${b},${b})`;g.lineWidth=2.7;g.beginPath();g.moveTo(px,py);g.lineTo(px+Math.cos(an)*l,py+Math.sin(an)*l);g.stroke()}px=nx;py=ny}};
    for(let i=0;i<10;i++){const t=(i+.4)/10,y=236-t*410;for(const s of[-1,1]){const L=(1-Math.pow(t,1.3)*.82)*212*(.35+.65*smooth(0,.16,t))*(.62+r()*.42);spray((r()-.5)*4,y+(r()-.5)*18,-Math.PI/2+s*(1.02-t*.35+(r()-.5)*.22),L,21,-s*.34,60+t*40)}}spray(0,246,-Math.PI/2,470,24,(r()-.5)*.1,80)});
  tile(3,()=>blob(560,236,34,13));
  const t=new THREE.CanvasTexture(c);t.generateMipmaps=true;t.minFilter=THREE.LinearMipmapLinearFilter;t.anisotropy=4;return t;
}
/* builds one tree: position, normal, uv, aT = (is leaf, height fraction, inner shade, sway phase) */
class Geo{constructor(){this.p=[];this.n=[];this.u=[];this.t=[];this.i=[]}
  tube(a,b,r0,r1,seg=6,h=10){const o=this.p.length/3,d=new THREE.Vector3().subVectors(b,a).normalize(),x=new THREE.Vector3(Math.abs(d.y)>.9?1:0,Math.abs(d.y)>.9?0:1,0).cross(d).normalize(),y=new THREE.Vector3().crossVectors(d,x);
    for(let e=0;e<2;e++)for(let s=0;s<=seg;s++){const an=s/seg*6.2832,c=Math.cos(an),q=Math.sin(an),R=e?r1:r0,P=e?b:a,nx=x.x*c+y.x*q,ny=x.y*c+y.y*q,nz=x.z*c+y.z*q;this.p.push(P.x+nx*R,P.y+ny*R,P.z+nz*R);this.n.push(nx,ny,nz);this.u.push(s/seg,P.y*.25);this.t.push(0,P.y/h,1,0)}
    for(let s=0;s<seg;s++){const k=o+s,m=k+seg+1;this.i.push(k,k+1,m,k+1,m+1,m)}}
  card(c,sz,rot,tilt,nrm,ao,h,tile,ph){const o=this.p.length/3,e=new THREE.Euler(tilt,rot,ph*6.28,'YXZ'),x=new THREE.Vector3(sz/2,0,0).applyEuler(e),y=new THREE.Vector3(0,sz/2,0).applyEuler(e);
    for(const[a,b]of[[-1,-1],[1,-1],[1,1],[-1,1]]){this.p.push(c.x+x.x*a+y.x*b,c.y+x.y*a+y.y*b,c.z+x.z*a+y.z*b);const nx=nrm.x+(x.x*a+y.x*b)/sz*.7,ny=nrm.y+(x.y*a+y.y*b)/sz*.7,nz=nrm.z+(x.z*a+y.z*b)/sz*.7,l=1/Math.hypot(nx,ny,nz);this.n.push(nx*l,ny*l,nz*l);this.u.push((tile+(a*.5+.5)*.996+.002)/4,b*.5+.5);this.t.push(1,c.y/h,ao,ph)}
    this.i.push(o,o+1,o+2,o,o+2,o+3)}
  build(){const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));g.setAttribute('aT',new THREE.Float32BufferAttribute(this.t,4));g.setIndex(this.i);return g}}
const V=(x,y,z)=>new THREE.Vector3(x,y,z);
export const TREE=[{h:10.5,r:5.0},{h:12,r:3.2},{h:9.5,r:4.3},{h:6.8,r:4.2},{h:14.5,r:3.3},{h:1.9,r:1.5}];
function growTree(sp,v){
  const r=rng(sp*31+v*7+3),g=new Geo(),D=TREE[sp],h=D.h;
  if(sp===5){for(let i=0;i<26;i++){const a=r()*6.28,y=r(),q=Math.sqrt(r())*(1-y*.45)*1.15,c=V(Math.cos(a)*q,.35+y*1.05,Math.sin(a)*q),n=V(c.x,c.y-.3,c.z).normalize();g.card(c,1.15+r()*.5,r()*6.28,(r()-.5)*1.2,n,.45+.55*clamp(q*.6+y*.5),h,3,r())}return g.build()}
  if(sp===4){g.tube(V(0,0,0),V(0,h*.96,0),.26,.03,6,h);const L=23;for(let l=0;l<L;l++){const t=l/(L-1),y=lerp(1.5,h*.97,Math.pow(t,.92)),R=lerp(D.r*1.02,.30,Math.pow(t,.86))*(.82+r()*.3),n=Math.max(4,Math.round(9-t*4));for(let i=0;i<n;i++){const a=i/n*6.28+l*1.9+r()*.4,q=R*.55,c=V(Math.cos(a)*q,y-R*.16,Math.sin(a)*q);const o=g.p.length/3,sz=R*1.10,dr=.16+.30*(1-t)+r()*.12,wd=sz*(.40+r()*.10);
        // drooping branch card lying outward
        const ca=Math.cos(a),sa=Math.sin(a),roll=(r()-.5)*.7,nn=V(ca*.72,.78,sa*.72).normalize(),ph=r();
        for(let k=0;k<3;k++){const u=k/2,q=.04*R+u*sz,yy=y+.10*sz*Math.sin(u*2.6)-dr*sz*u*u;for(const B of[-1,1]){const by=-.16*wd*(1+u)+roll*B*wd*.5;g.p.push(ca*q-sa*B*wd,yy+by,sa*q+ca*B*wd);const m=V(nn.x-sa*B*.35,nn.y+u*.1,nn.z+ca*B*.35).normalize();g.n.push(m.x,m.y,m.z);g.u.push((2+(B*.5+.5)*.99+.005)/4,u*.985+.008);g.t.push(1,y/h,[.30,.72,1][k],ph)}if(k<2){const b=o+k*2;g.i.push(b,b+2,b+1,b+1,b+2,b+3)}}
        if(i%3===0)g.card(V(c.x*.55,c.y+.1,c.z*.55),sz*.80,-a,.5,nn,.42,h,2,ph)}}return g.build()}
  // broadleaf: trunk, limbs, then leaf cards on an ellipsoid of clumps
  const birch=sp===1,cy=birch?h*.60:sp===3?h*.62:h*.62,cr=D.r,ch=birch?h*.40:sp===3?h*.33:h*.37,th=birch?h*.8:h*.42;
  const lean=V((r()-.5)*.5,th,(r()-.5)*.5);g.tube(V(0,-.3,0),lean.clone().multiplyScalar(.5),birch?.16:.30,birch?.12:.23,7,h);g.tube(lean.clone().multiplyScalar(.5),lean,birch?.12:.23,birch?.05:.15,6,h);
  const cl=[];const nC=birch?20:sp===0?24:20;
  for(let i=0;i<nC;i++){const a=i*2.399+r()*.7,t=(i+.5)/nC,y=1-2*t*.86,q=Math.sqrt(Math.max(0,1-y*y))*(.62+r()*.38);const c=V(Math.cos(a)*q*cr*.78,cy+y*ch*.85+(r()-.5)*.5,Math.sin(a)*q*cr*.78);cl.push(c);
    const s=lean.clone().multiplyScalar(birch?.35+r()*.6:.7+r()*.3),m=s.clone().lerp(c,.5).add(V(0,-.35+r()*.3,0));g.tube(s,m,birch?.045:.10,birch?.03:.055,4,h);g.tube(m,c,birch?.03:.055,.015,3,h)}
  const ctr=V(0,cy-ch*.15,0);for(const c of cl){const n=birch?6:8,R=birch?1.05:sp===3?1.25:1.45;for(let k=0;k<n;k++){const o=V(r()-.5,r()-.5,r()-.5).normalize().multiplyScalar(R*(.45+r()*.55)),p=c.clone().add(o),nr=p.clone().sub(ctr);nr.x/=cr;nr.z/=cr;nr.y/=ch;const dd=nr.length();nr.normalize().multiplyScalar(.8).add(o.clone().normalize().multiplyScalar(.45)).normalize();
      g.card(p,(birch?1.45:sp===3?1.7:2.0)*(.8+r()*.45),r()*6.28,(r()-.5)*1.7,nr,clamp(.28+.72*smooth(.35,1.05,dd))*(o.y>0?1:.82),h,sp===3?3:0,r())}}
  return g.build();
}

const VP=/*glsl*/`attribute vec4 aT;attribute vec2 aI;uniform float uBare;uniform vec2 uRange;varying vec4 vT;varying vec2 vI;varying vec2 vU;varying float vFd;
vec3 sway(vec3 p,vec3 o,float hf,float leaf,float ph){float t=uTime*(.8+uWind*.5);float a=sin(t*.9+o.x*.07+o.z*.05)*.5+sin(t*2.1+o.x*.2)*.2;vec3 w=vec3(.8,0.,.6)*a*hf*hf*.28*uWind;if(leaf>.5)w+=vec3(sin(t*4.1+ph*40.+p.y),cos(t*3.3+ph*61.),sin(t*3.7+ph*23.))*.035*uWind;return w;}`;
const VB=/*glsl*/`{vT=aT;vI=aI;vU=uv;
#ifdef USE_INSTANCING
vec3 io=vec3(instanceMatrix[3]);
#else
vec3 io=vec3(0.);
#endif
vFd=length(io.xz-uView.xz);transformed+=sway(position,io,aT.y,aT.x,aT.w)*(1.-uBake);}`;
const FP=/*glsl*/`uniform sampler2D uLeaf;uniform vec3 uPal[12];uniform float uBare,uBake;uniform vec2 uRange;varying vec4 vT;varying vec2 vI;varying vec2 vU;varying float vFd;
uniform float uFr;float ign(vec2 p){return fract(52.9829189*fract(dot(p+uFr*5.588238,vec2(.06711056,.00583715))));}`;
const DISC=/*glsl*/`if(uBake<.5){float fd=smoothstep(uRange.x,uRange.y,vFd);if(ign(gl_FragCoord.xy)<fd)discard;}
vec4 lt=vec4(1.);int sp=int(vI.y+.5);if(vT.x>.5){vec2 q=vU;if(sp!=4&&uBare>.02&&fract(vT.w*7.31)<uBare){q.x=(fract(vU.x*4.)+1.)*.25;}lt=texture(uLeaf,q);float cut=.42;if(lt.a<cut)discard;}`;
export const uRangeN=uRange;export const uView={value:new THREE.Vector3()},uGF={value:new THREE.Vector4(0,1,-1,0)};
export const uFr={value:0};
const treeUni={uPal,uBare,uLeaf,uRange,uView,uBake,uFr};
const BARK=/*glsl*/`vec3 bk=sp==1?mix(vec3(.55,.53,.48),vec3(.06,.055,.05),smoothstep(.60,.72,texture(uNoise,vec2(vU.x*.6,vU.y*1.7)).r)):mix(vec3(.085,.063,.045),vec3(.20,.155,.115),texture(uNoise,vec2(vU.x*1.4,vU.y*.45)).g);`;
const COL=/*glsl*/DISC+BARK+`
if(vT.x>.5){vec3 A=uPal[sp*2],B=uPal[sp*2+1];float m=sat(lt.r*.9+(vI.x-.5)*.75+(fract(vT.w*3.7)-.5)*.35);vec3 c=mix(A,B,m)*(.55+.75*lt.r);
  if(sp==4||sp==5){float sn=uSnow*.8*smoothstep(.36,.70,lt.r*.55+vT.z*.45+(fract(vT.w*13.)-.5)*.3);c=mix(c,vec3(.80,.84,.92),sn);}
  gAO=.42+.58*vT.z;c*=.58+.42*vT.z;diffuseColor.rgb=c;}
else{diffuseColor.rgb=mix(bk,vec3(.75,.79,.86),uSnow*.45*smoothstep(.4,.7,texture(uNoise,vU*2.).r));gAO=.6;}`;
function treeMat(){
  const m=patch(new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),{key:'tree',foliage:true,see:true,trans:{value:.85},uniforms:treeUni,vp:'uniform vec3 uView;uniform float uBake;'+VP,vb:VB,fp:FP,fc:COL,fn:'normal=normalize(vNormal);',fz:'if(uBake>.5)gl_FragColor=vec4(diffuseColor.rgb,1.);'});
  const d=new THREE.MeshDepthMaterial({side:THREE.DoubleSide});d.onBeforeCompile=s=>{Object.assign(s.uniforms,U,treeUni);s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nuniform float uTime,uWind;uniform vec3 uView;uniform float uBake;'+VP).replace('#include <begin_vertex>','#include <begin_vertex>\n'+VB);
    s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\n'+FP).replace('#include <map_fragment>','#include <map_fragment>\n'+DISC.replace('uBake<.5','false'))};d.customProgramCacheKey=()=>'treeD';
  return{m,d};
}

const NEAR=[260,150,200,70,420,420];
export class Nature{
  constructor(scene,r,q=1){
    this.scene=scene;this.r=r;this.q=q;uLeaf.value=leafTexture();const{m,d}=treeMat();this.mat=m;
    this.near=[];this.geo=[];for(let sp=0;sp<6;sp++)for(let v=0;v<2;v++){const g=growTree(sp,v);this.geo.push(g);const gi=g.clone();gi.setAttribute('aI',new THREE.InstancedBufferAttribute(new Float32Array(NEAR[sp]*2),2));
      const im=new THREE.InstancedMesh(gi,m,NEAR[sp]);im.customDepthMaterial=d;im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.count=0;scene.add(im);this.near.push(im)}
    this.impostors();this.grass();this.air();this.last=new THREE.Vector3(1e9,0,0);this.key='';
  }
  impostors(){
    this.atlas=new THREE.WebGLRenderTarget(3072,1024,{generateMipmaps:true,minFilter:THREE.LinearMipmapLinearFilter,type:THREE.HalfFloatType,anisotropy:4});uAtlas.value=this.atlas.texture;
    const T=W.trees,n=T.length,g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,0,0,1,0,0,1,1,0,-1,1,0],3));g.setAttribute('normal',new THREE.Float32BufferAttribute([0,1,0,0,1,0,0,1,0,0,1,0],3));g.setIndex([0,1,2,0,2,3]);
    const a=new Float32Array(n*4),b=new Float32Array(n*3);T.forEach((t,i)=>{a.set([t.x,t.y,t.z,t.s],i*4);b.set([t.sp,t.v,t.r],i*3)});
    g.setAttribute('aP',new THREE.InstancedBufferAttribute(a,4));g.setAttribute('aS',new THREE.InstancedBufferAttribute(b,3));g.instanceCount=n;
    const dims=TREE.map(t=>new THREE.Vector2(Math.max(t.r*1.32,t.h*.54),t.h*1.08));this.dims=dims;
    const m=patch(new THREE.MeshLambertMaterial({side:THREE.DoubleSide,alphaToCoverage:true}),{key:'imp',foliage:true,see:true,trans:{value:.6},uniforms:{...treeUni,uAtlas,uDim:{value:dims}},
      vp:'attribute vec4 aP;attribute vec3 aS;uniform vec2 uDim[6];uniform vec3 uView;uniform vec2 uRange;varying vec2 vU;varying vec3 vS;varying vec3 vAx;varying float vFd;',
      vb:`int sp=int(aS.x+.5);vec2 dm=uDim[sp]*aP.w;vec3 to=cameraPosition-aP.xyz;vec3 ax=normalize(vec3(to.z,0.,-to.x));vFd=length(aP.xz-uView.xz);vS=aS;vAx=ax;
        float sx=fract(aS.z*17.)>.5?1.:-1.;vU=vec2((float(sp)+(position.x*sx*.5+.5)*.98+.01)/6.,(aS.y+position.y*.98+.01)*.5);
        float sg=sin(uTime*.9+aP.x*.07+aP.z*.05)*.12*uWind*position.y;transformed=aP.xyz+ax*(position.x*dm.x+sg)+vec3(0.,position.y*dm.y,0.);if(vFd<uRange.x-3.)transformed=vec3(0.,-9999.,0.);`,
      fp:'uniform sampler2D uAtlas;uniform vec2 uRange;varying vec2 vU;varying vec3 vS;varying vec3 vAx;varying float vFd;uniform float uFr;float ign(vec2 p){return fract(52.9829189*fract(dot(p+uFr*5.588238,vec2(.06711056,.00583715))));}',
      fc:`float fd=smoothstep(uRange.x,uRange.y,vFd);if(ign(gl_FragCoord.xy)>=fd)discard;vec4 t=texture(uAtlas,vU);float w=clamp((t.a-.36)/max(fwidth(t.a),1e-4)+.5,0.,1.);if(w<.02||uFr>.5&&w<ign(gl_FragCoord.yx+3.))discard;diffuseColor=vec4(t.rgb/max(t.a,.25)*(.80+.4*vS.z),w);
        vec2 q=vec2(fract(vU.x*6.),fract(vU.y*2.));gAO=.50+.5*q.y;`,
      fn:`{vec2 q=vec2(fract(vU.x*6.)*2.-1.,fract(vU.y*2.)*2.-1.05);if(fract(vS.z*17.)<=.5)q.x=-q.x;vec3 f=normalize(cross(vAx,vec3(0.,1.,0.)));vec3 n=normalize(vAx*q.x*1.05+vec3(0.,1.,0.)*(q.y*.8+.35)+f*sqrt(max(.05,1.-dot(q,q)*.7)));normal=normalize((viewMatrix*vec4(n,0.)).xyz);}`});
    const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.layers.enable(1);this.far=o;this.scene.add(o);
  }
  bake(){
    const r=this.r,cam=new THREE.OrthographicCamera(-1,1,1,0,-30,30),sc=new THREE.Scene(),old=r.getRenderTarget(),oc=r.getClearColor(new THREE.Color()),oa=r.getClearAlpha();uBake.value=1;r.setRenderTarget(this.atlas);r.setClearColor(0,0);this.atlas.scissorTest=false;this.atlas.viewport.set(0,0,3072,1024);r.setRenderTarget(this.atlas);r.clear();
    const me=new THREE.Mesh(this.geo[0],this.mat);me.frustumCulled=false;sc.add(me);const sm=r.shadowMap.autoUpdate;r.shadowMap.autoUpdate=false;
    for(let sp=0;sp<6;sp++)for(let v=0;v<2;v++){const g=this.geo[sp*2+v];if(!g.attributes.aI){const n=g.attributes.position.count,a=new Float32Array(n*2);for(let i=0;i<n;i++){a[i*2]=.5;a[i*2+1]=sp}g.setAttribute('aI',new THREE.BufferAttribute(a,2))}
      me.geometry=g;const d=this.dims[sp];cam.left=-d.x;cam.right=d.x;cam.top=d.y;cam.bottom=0;cam.updateProjectionMatrix();this.atlas.viewport.set(sp*512+5,v*512+5,502,502);r.setRenderTarget(this.atlas);r.render(sc,cam)}
    this.atlas.viewport.set(0,0,3072,1024);uBake.value=0;r.setRenderTarget(old);r.setClearColor(oc,oa);r.shadowMap.autoUpdate=sm;
  }
  grass(){
    const mk=(N,cell,blades,wid,hgt,near,far,key,segs)=>{
      const p=[],idx=[],ex=[],R=rng(N);for(let b=0;b<blades;b++){const o=p.length/3,a=R()*6.28,ox=(R()-.5)*cell*1.6,oz=(R()-.5)*cell*1.6,s=.6+R()*.6,w=wid*(.7+R()*.6),ln=(R()-.5)*.9;for(let k=0;k<=segs;k++){const t=k/segs;for(const e of k===segs?[0]:[-1,1]){p.push(Math.cos(a)*e*w*(1-t*t*.8)+ox,t*s,Math.sin(a)*e*w*(1-t*t*.8)+oz);ex.push(t,a,ln,b/blades)}}
        for(let k=0;k<segs;k++){const q=o+k*2;if(k===segs-1)idx.push(q,q+1,q+2);else idx.push(q,q+1,q+2,q+1,q+3,q+2)}}
      const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(p.map((_,i)=>i%3===1?1:0),3));g.setAttribute('aG',new THREE.Float32BufferAttribute(ex,4));g.setIndex(idx);g.instanceCount=N*N;
      const m=patch(new THREE.MeshLambertMaterial({side:THREE.DoubleSide}),{key:'grass'+key,foliage:true,trans:{value:.75},uniforms:{uN:{value:new THREE.Vector4(N,cell,near,far)},uHg:{value:hgt},uView,uGF,uWk:{value:this.wake=this.wake||new THREE.Vector4()}},
        vp:'attribute vec4 aG;uniform vec4 uN;uniform float uHg;uniform vec3 uView;uniform vec4 uWk,uGF;varying vec3 vC;varying float vT2;varying float vSh;',
        vb:`float id=float(gl_InstanceID);vec2 gc=vec2(mod(id,uN.x),floor(id/uN.x))*uN.y;float sz=uN.x*uN.y;vec2 ct=uView.xz;vec2 bp=gc+floor((ct-gc)/sz+.5)*sz;vec2 ci=floor(bp/uN.y+.5);vec2 rn=hash22(ci);vec2 wp=bp+(rn-.5)*uN.y;
          vec2 gd=wp-uView.xz;float dd=length(gd);if((dd>3.&&dot(gd,uGF.xy)<uGF.z*dd)||dd>uN.w||dd<uN.z){transformed=vec3(0.,-9999.,0.);vC=vec3(0.);vT2=0.;vSh=0.;}else{ // skip blades the camera can't see
          float fade=smoothstep(uN.w,uN.w*.72,dd)*smoothstep(uN.z,uN.z*1.35+.01,dd+(uN.z<=0.?1.:0.));
          vec2 u2=w2uv(wp);vec4 mk=texture(uMask,u2),fl=texture(uField,u2);float h=terrainH(wp);vec2 nx=texture(uNorm,u2).rg;vec3 gn=vec3(nx.x,sqrt(max(0.,1.-dot(nx,nx))),nx.y);
          float rd=mk.r*60.;float ps=texture(uNoise,wp*.013).r,hs=hash12(ci+7.);
          float dens=smoothstep(5.0,6.7,rd+(hs-.5)*1.9)*smoothstep(1.6,3.,h)*smoothstep(.42,.24,1.-gn.y)*(1.-fl.g*.96)*(1.-mk.g*.45);
          float tall=mix(.65+ps*1.1,1.9,fl.r)*mix(1.,1.35,fl.b)*mix(1.,.58,smoothstep(10.,5.4,rd))*mix(1.,.55,mk.g);
          float hh=uHg*tall*(.65+.7*hs)*fade*step(hs*.86,dens)*(1.-uSnow*.62)*step(uSnow*.55,hash12(ci+91.))*step(max(smoothstep(230.,420.,h)*.85,uSnow*max(smoothstep(90.,190.,h),uN.z>40.?.85:uN.z>10.?.55:0.)),hash12(ci+37.))*smoothstep(.42,.72,gn.y);
          float a=aG.y+rn.x*6.28;float c=cos(rn.y*6.28),s=sin(rn.y*6.28);vec2 lp=mat2(c,-s,s,c)*position.xz;float t=aG.x;
          float gu=texture(uNoise,wp*.006-uTime*vec2(.035,.022)*uWind).r;vec2 wd=vec2(.8,.6)*((gu-.35)*1.5*uWind+sin(uTime*3.+wp.x*.7+wp.y*.5)*.10*uWind)+vec2(cos(a),sin(a))*aG.z*.55;
          vec2 tc=wp-uWk.xy;float wk=smoothstep(3.2,.6,length(tc))*uWk.z;wd+=normalize(tc+.001)*wk*1.6;
          float y=position.y*hh*(1.-wk*.6);vec2 off=wd*t*t*hh*.75;transformed=vec3(wp.x+lp.x*(hh>.001?1.:0.)+off.x,h+y-dot(off,off)*.5/max(hh,.05)*.4-.02,wp.y+lp.y*(hh>.001?1.:0.)+off.y);if(hh<.012)transformed=vec3(0.,-9999.,0.);
          vec3 gr=groundCol(wp,h,gn,mk,fl);vec3 tip=gr*1.5+vec3(.02,.02,.0);tip=mix(tip,uCrop*1.55,fl.r*.9);
          if(fl.b>.4&&aG.w<.5)tip=mix(tip,uBloom*1.5,smoothstep(.55,.85,t));
          float fw=step(.965,hs)*(1.-fl.r)*(1.-fl.b)*step(.75,t);vec3 fc=hash1(ci.x*3.1+ci.y)<.5?vec3(.85,.80,.70):(hash1(ci.y*1.7)<.5?vec3(.80,.55,.05):vec3(.45,.12,.38));tip=mix(tip,fc,fw*(uSpring*.95+max(0.,1.-uAutumn-uSpring-uSnow)*.75));
          tip=mix(tip,vec3(.62,.60,.52),uSnow*.35);tip=mix(tip,vec3(.76,.81,.90),uSnow*smoothstep(.5,1.,t)*.5);vC=mix(gr*(uN.z>40.?.92:uN.z>10.?.68:.50),tip*(uN.z>40.?.92:1.),t);vT2=t;vSh=mk.b;}`,
        fp:'varying vec3 vC;varying float vT2;varying float vSh;',fc:'diffuseColor.rgb=vC;gAO=(.40+.60*vT2)*(1.-vSh*.4);',fn:'normal=normalize((viewMatrix*vec4(normalize(vec3(0.,1.,0.)+uLightDir*.35),0.)).xyz);'});
      const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.receiveShadow=true;o.renderOrder=0;this.scene.add(o);return o};
    const q=this.q;this.gr=[mk(Math.round(190*q),.235,4,.020,.36,0,21,'a',3),mk(Math.round(250*q),.50,3,.045,.40,17,58,'b',2),mk(Math.round(230*q),1.25,2,.11,.46,48,140,'c',1)];
  }
  air(){
    // leaves, petals, snow, pollen, rain: one wrapping cloud of cards around the camera
    const mk=(n,box,key,vb,fc,opt={})=>{const g=new THREE.InstancedBufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,1,-1,0,1,1,0,-1,1,0],3));g.setIndex([0,1,2,0,2,3]);g.instanceCount=n;
      const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneMinusSrcAlphaFactor,uniforms:{...U,uK:{value:0},uBox:{value:new THREE.Vector3(...box)},uVel:{value:this.vel=this.vel||new THREE.Vector3()}},
        vertexShader:'uniform float uK;uniform vec3 uBox,uVel;varying vec2 vQ;varying float vR,vA;varying vec3 vP;'+COMMON_V+`vec3 h3(float i){return fract(sin(vec3(i*12.9898,i*78.233,i*37.719))*43758.5453);}
          void main(){float i=float(gl_InstanceID);vec3 r=h3(i+1.);vQ=position.xy;vR=r.x;vA=1.;vec3 c;vec3 o;`+vb+`vP=c+o;if(r.y>uK)vP=vec3(0.,-9999.,0.);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
        fragmentShader:'varying vec2 vQ;varying float vR,vA;varying vec3 vP;'+COMMON_V+'void main(){vec4 c=vec4(1.,1.,1.,.95);'+fc+'c.rgb=atmos(c.rgb,vP);gl_FragColor=c;}',...opt});
      const o=new THREE.Mesh(g,m);o.frustumCulled=false;o.renderOrder=6;o.visible=false;this.scene.add(o);return o};
    const wrap='vec3 b=r*uBox;c=b+fall;c=mod(c-cameraPosition+uBox*.5,uBox)-uBox*.5+cameraPosition;',lit='vec3 li=(uHorizon*.7+uZenith*.6)+uSunCol*.22*sunAtt(vP);';
    this.leaves=mk(1500,[60,22,60],'leaf','float t=uTime;vec3 fall=vec3(t*(1.2+r.x)*uWind*1.4+sin(t*1.3+i)*.8,-t*(.7+r.y*.6),t*.7*uWind+cos(t*1.1+i*2.)*.8);'+wrap+'float gy=terrainH(c.xz);c.y=max(c.y,gy+.04);float a=t*(2.+r.z*3.)+i;vec3 x=vec3(cos(a),sin(a*.7)*.6,sin(a)),y=normalize(cross(x,vec3(sin(a*.5),.4,cos(a*.9))));o=(x*position.x*.62+y*position.y)*mix(.055,.035,uSpring)*(.7+r.x*.7);',
      'float d=length(vQ*vec2(1.,.8));if(abs(vQ.x)>(1.-vQ.y*vQ.y)*.92||length(vP-cameraPosition)<1.6)discard;vec3 au=mix(mix(vec3(.62,.16,.015),vec3(.85,.50,.05),fract(vR*7.)),vec3(.55,.05,.01),step(.78,fract(vR*13.)));c.rgb=mix(au,vec3(.95,.62,.70),uSpring);'+lit+'c.rgb*=li;');
    this.snow=mk(9000,[44,22,44],'snow','float t=uTime;vec3 fall=vec3(t*uWind*1.6+sin(t*.8+i)*.5,-t*(1.3+r.x*1.1),t*uWind*.9+cos(t*.7+i)*.5);'+wrap+'vec3 v=normalize(c-cameraPosition),x=normalize(cross(v,vec3(0,1,0))),y=cross(x,v);vec3 sv=(uVel*.016);o=(x*position.x+y*position.y)*(.014+.016*r.x)+sv*position.y*.5;',
      'float d=length(vQ);c.a=smoothstep(1.,.2,d)*.85;'+lit+'c.rgb=vec3(.85,.9,1.)*(li*.8+.03);');
    this.rain=mk(9000,[34,18,34],'rain','float t=uTime;vec3 vv=vec3(uWind*2.,-13.-r.x*4.,uWind);vec3 fall=vv*t;'+wrap+'vec3 rel=vv-uVel;vec3 dir=normalize(rel);vec3 v=normalize(c-cameraPosition);vec3 x=normalize(cross(dir,v));o=x*position.x*.0045+dir*position.y*min(.012*length(rel),.55);',
      'c.a=(1.-abs(vQ.x))*smoothstep(1.,.2,abs(vQ.y))*.30;c.rgb=(uHorizon*.8+uZenith*.7)+.02;');
    this.motes=mk(420,[34,9,34],'mote','float t=uTime;vec3 fall=vec3(sin(t*.23+i)*2.,sin(t*.31+i*1.7)*1.1,cos(t*.27+i*.6)*2.);'+wrap+'float gy=terrainH(c.xz);c.y=max(c.y,gy+.2);vec3 v=normalize(c-cameraPosition),x=normalize(cross(v,vec3(0,1,0))),y=cross(x,v);o=(x*position.x+y*position.y)*mix(.011,.035,uNight);vA=mix(.5,.5+.5*sin(t*2.4+i*3.),uNight);',
      'float d=length(vQ);c.a=smoothstep(1.,.0,d)*vA*.7;'+lit+'c.rgb=mix(vec3(1.,.9,.6)*li*1.2,vec3(.75,1.,.18)*2.6,uNight);',{blending:THREE.AdditiveBlending});
  }
  setSeason(s){ // s: weights spring..winter
    const k=s.map(x=>x.toFixed(2)).join();if(k===this.key)return;this.key=k;const n=['spring','summer','autumn','winter'];
    for(let sp=0;sp<6;sp++)for(let e=0;e<2;e++){const v=palette[sp*2+e].set(0,0,0);n.forEach((q,i)=>{const c=LEAF[q][sp][e];v.x+=c[0]*s[i];v.y+=c[1]*s[i];v.z+=c[2]*s[i]})}
    uBare.value=smooth(.35,.95,s[3])*.97;this.bake();
  }
  gather(p,fwd){
    const R=uRange.value.y,c=new Array(12).fill(0),m=new THREE.Matrix4(),q=new THREE.Quaternion(),up=V(0,1,0),T=W.trees,cx=(p.x+W.HALF)/64|0,cz=(p.z+W.HALF)/64|0,n=Math.ceil(R/64),L=[];
    for(let j=cz-n;j<=cz+n;j++)for(let i=cx-n;i<=cx+n;i++){const g=W.treeGrid.get(j*64+i);if(!g)continue;for(const id of g){const t=T[id],d=(t.x-p.x)**2+(t.z-p.z)**2;if(d<R*R)L.push([d,t])}}
    L.sort((a,b)=>a[0]-b[0]);for(const[,t]of L){const k=t.sp*2+t.v,im=this.near[k];if(c[k]>=NEAR[t.sp])continue;q.setFromAxisAngle(up,t.rot);m.compose(V(t.x,t.y,t.z),q,V(t.s,t.s,t.s));im.setMatrixAt(c[k],m);const a=im.geometry.attributes.aI;a.array[c[k]*2]=t.r;a.array[c[k]*2+1]=t.sp;c[k]++}
    this.near.forEach((im,k)=>{im.count=c[k];im.visible=c[k]>0;im.instanceMatrix.needsUpdate=true;im.geometry.attributes.aI.needsUpdate=true});this.counts=c;
  }
  update(dt,cam,sky,car,vel){
    uView.value.copy(cam.position);{const e=cam.matrixWorld.elements,l=Math.hypot(e[8],e[10])||1,hf=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect);uGF.value.set(-e[8]/l,-e[10]/l,Math.abs(e[9])>.55?-1:Math.cos(Math.min(3.1,hf*1.12+.10+Math.abs(e[9])*.5)),0)}
this.setSeason(sky.season);
    if(this.last.distanceToSquared(cam.position)>36){this.last.copy(cam.position);this.gather(cam.position)}
    {const c=cam.position;if(this.gx===undefined||Math.abs(c.x-this.gx)+Math.abs(c.z-this.gz)>12){this.gx=c.x;this.gz=c.z;let land=false;for(let j=-6;j<=6&&!land;j++)for(let i=-6;i<=6;i++)if(W.heightAt(c.x+i*24,c.z+j*24)>1.2){land=true;break}this.land=land}for(const g of this.gr)g.visible=this.land}
    if(car)this.wake.set(car.x,car.z,1,0);if(vel)this.vel.copy(vel);
    const[sp,su,au,wi]=sky.season,set=(o,k)=>{o.visible=k>.01;o.material.uniforms.uK.value=k};
    set(this.leaves,Math.max(au*.9,sp*.55)*(1-sky.rainFall*.6));set(this.snow,sky.snowFall);set(this.rain,sky.rainFall);set(this.motes,(su*.9+sp*.5+au*.25)*(1-sky.w.rain));
  }
}
import {COMMON as COMMON_V} from './shaders.js';
