// The motorbikes: a classic twin and a superbike. Same controls and interface as the cars, but on two wheels that lean.
import * as THREE from 'three';
import {uRef,uRefK} from './reflect.js';
import {patch} from './shaders.js';
import {iso,box,ell,cap,smin,smax,tube} from './geo.js';
import {CARS,std,plateTex} from './car.js';
import {curve as C,canvas,clamp,lerp,smooth,damp} from './util.js';
const V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),sq=x=>x*x,A=Math.abs;

/* wx is the invisible track the physics balances on; you only ever see one wheel at each end. */
export const BIKES={
 linnet:{bike:'classic',name:'Linnet 650',tag:'Easy-going twin with wire wheels',R:.325,tw:.12,tr:.135,wx:.46,zf:.74,zr:-.70,rake:.46,nose:[1.02],tail:[1.02],ov:.34,hw:.42,hl:.78,cd:.40,ik:[.40,.80,.34],hull:{B:.64,g:.40},
  screen:{y0:1.0,y1:1.24,z0:.30},seat:{x:0,fy:.765,fz:-.22,ry:.79,rz:-.60},wheel:{x:0,y:1,z:.3},pit:{z:0,l:.5},lean:.80,wheelie:.6,
  hold:{t:.45,k:[.22,.06,.36],a:[.20,-.37,.13]},back:{t:.36,k:[.27,.07,.32],a:[.24,-.35,.03],h:[.15,.24,.36]},
  cams:{cockpit:[0,1.46,-.18],passenger:[.30,1.60,-.52],back:[0,1.82,-1.45],faces:[0,1.34,.70],bonnet:[0,1.235,-.10],wheel:[-.62,.46,-.35]},
  mass:285,power:88,top:246,sea:122,grip:1.24,trav:.12,steer:.46,color:'#7a1f24',trim:'#6b3d22'},
 afterglow:{bike:'sport',name:'Afterglow RR',tag:'Superbike: faster than every car',R:.312,tw:.125,tr:.190,wx:.46,zf:.72,zr:-.70,rake:.41,nose:[1.02],tail:[1.00],ov:.34,hw:.42,hl:.78,cd:.215,ik:[.40,.80,.34],hull:{B:.64,g:.40},
  screen:{y0:.95,y1:1.14,z0:.46},seat:{x:0,fy:.795,fz:-.25,ry:.935,rz:-.60},wheel:{x:0,y:.9,z:.4},pit:{z:0,l:.5},lean:.98,wheelie:1,
  hold:{t:.93,k:[.215,.02,.30],a:[.185,-.35,-.03]},back:{t:.62,k:[.27,.03,.30],a:[.23,-.33,-.03],h:[.15,.14,.40]},
  cams:{cockpit:[0,1.40,-.16],passenger:[.30,1.66,-.44],back:[0,1.80,-1.45],faces:[0,1.22,1.02],bonnet:[0,1.135,-.04],wheel:[-.62,.46,-.35]},
  mass:275,power:330,top:452,sea:182,drl:1.6,grip:1.46,trav:.10,steer:.42,color:'#ff4a12',trim:'#17171a'}
};
Object.assign(CARS,BIKES);

function paintMat(color,sport){
  const m=new THREE.MeshPhysicalMaterial({color,metalness:.55,roughness:.34,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:.95,side:THREE.DoubleSide}),uni={uStripe:{value:0},uStripeC:{value:new THREE.Color('#f3efe4')},uFade:{value:sport?1:0},uRef,uRefK};m.userData.uni=uni;
  return patch(m,{key:'bikepaint',mask:'0.',sb:'.10',sl:'1.15',soft:true,uniforms:uni,vp:'varying vec3 vOP;',vb:'vOP=position;',fp:'varying vec3 vOP;uniform float uStripe,uFade,uRefK;uniform vec3 uStripeC;uniform samplerCube uRef;float gCf=0.;',
    fc:`{vec3 p=vOP;float ax=abs(p.x);if(uFade>.5){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.055,.006,.10),smoothstep(.30,-.80,p.z-.35*(p.y-.8))*.94);
      gCf=smoothstep(.003,-.003,p.y-(.50+.30*p.z))*step(-.15,p.z);vec2 hq=vec2(ax-.092,p.y-.852);hq=abs(vec2(hq.x*.90+hq.y*.43,hq.y*.90-hq.x*.43))-vec2(.046,.0005);float hd=length(max(hq,0.))+min(max(hq.x,hq.y),0.)-.012;float hs=smoothstep(.012,.010,hd)*step(.58,p.z);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.012),hs);gCf=max(gCf,hs*.001);float edge=smoothstep(.010,.006,abs(p.y-(.515+.30*p.z)))*step(-.15,p.z);diffuseColor.rgb=mix(diffuseColor.rgb,uStripeC,edge*.9);
      vec2 w=floor(vec2(p.z+p.y,p.z-p.y)*140.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.016+.014*mod(w.x+w.y,2.)),gCf);}
      else{float e=length(vec2(p.y-.862,(p.z-.13)*.42));gCf=0.;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.74,.60),smoothstep(.0035,.0015,abs(e-.068))*step(.055,ax)*step(.70,p.y));}
      if(uStripe>.5)diffuseColor.rgb=mix(diffuseColor.rgb,uStripeC,smoothstep(.004,.0,abs(ax-.036)-.017)*step(.6,p.y));gAO=mix(.55,1.,smoothstep(.15,.6,p.y));if(!gl_FrontFacing)diffuseColor.rgb=vec3(.02);}`,
    fr:'roughnessFactor=mix(roughnessFactor,.30,gCf);',fl:'{vec3 q=normalize((vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz);if(uRefK>.5&&gl_FrontFacing){clearcoatRadiance=min(textureLod(uRef,q,.6).rgb,vec3(24.))*1.2;radiance=mix(radiance,min(textureLod(uRef,q,3.6).rgb,vec3(9.))*1.3,.8);material.clearcoatF0=vec3(.075);}else clearcoatRadiance*=.4;}'});
}
/** One bike wheel, axle along x. */
function wheelParts(R,tw,sport,front){
  const L=(a,seg=64)=>{const g=new THREE.LatheGeometry(a.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateZ(-Math.PI/2);return g},h=tw/2,rr=R*(sport?.715:.765),pr=[];
  for(let i=0;i<=14;i++){const a=(i/14-.5)*2.7;pr.push([rr+(R-rr)*(.30+.70*Math.cos(a*.86)),Math.sin(a*.98)*h*1.02])}pr.unshift([rr*.99,-h*.62]);pr.push([rr*.99,h*.62]);
  const out={tyre:L(pr),rim:L([[rr*.99,-h*.64],[rr*1.035,-h*.70],[rr*1.03,-h*.60],[rr*.95,-h*.40],[rr*.93,0],[rr*.95,h*.40],[rr*1.03,h*.60],[rr*1.035,h*.70],[rr*.99,h*.64]])};
  if(sport){const n=5,k=6.2832/n;out.spokes=iso((x,y,z)=>{const r=Math.hypot(y,z);let a=((Math.atan2(z,y)%k)+k*1.5)%k-k/2;const t=r*Math.sin(A(a)-.20+.10*r/rr);let d=smax(smax(A(t)-.0095,A(x)-.030+.012*r/rr,.008),r-rr*.955,.01);return smin(d,smax(r-.046,A(x)-.052,.012),.03)},[-.07,-rr,-rr],[.07,rr,rr],.0095)}
  else{const b=[];for(let i=0;i<36;i++){const s=i%2?1:-1,a=i/36*6.2832,q=a+(i%4<2?.42:-.42);b.push([V(s*.034,Math.cos(q)*.032,Math.sin(q)*.032),V(s*.006,Math.cos(a)*rr*.955,Math.sin(a)*rr*.955)])}const P=[],N=[],I=[];for(const[p,q]of b){const g=new THREE.CylinderGeometry(.0021,.0021,p.distanceTo(q),5,1,true),m=new THREE.Matrix4().compose(p.clone().lerp(q,.5),new THREE.Quaternion().setFromUnitVectors(V(0,1,0),q.clone().sub(p).normalize()),V(1,1,1));g.applyMatrix4(m);const o=P.length/3;P.push(...g.attributes.position.array);N.push(...g.attributes.normal.array);for(const x of g.index.array)I.push(x+o)}
    const g=out.spokes=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(N,3));g.setIndex(I);out.hub=L([[.001,-.052],[.030,-.052],[.036,-.040],[.022,-.030],[.020,.030],[.036,.040],[.030,.052],[.001,.052]],32)}
  const dr=front?rr*(sport?.72:.66):rr*.50;out.disc=iso((x,y,z)=>{const r=Math.hypot(y,z),a=Math.atan2(z,y),k=6.2832/20,b=((a%k)+k*1.5)%k-k/2,ho=Math.min(Math.hypot(b*r,r-dr*.90),Math.hypot((b>0?b-k/2:b+k/2)*r,r-dr*.78))-.0045;return smax(smax(Math.max(r-dr,dr*.66-r),A(x)-.0045,.002),-ho,.002)},[-.012,-dr-.01,-dr-.01],[.012,dr+.01,dr+.01],.0062);out.dr=dr;out.rr=rr;return out;
}
/** The painted panels, drawn as solid shapes and meshed once. */
function panels(s){
  const out=[];
  if(s.bike==='sport'){
    const T=C([[-.12,.80],[.12,.85],[.28,.950],[.44,1.005],[.58,.990],[.70,.930],[.79,.855],[.850,.775]]),B=C([[-.12,.235],[.08,.205],[.24,.245],[.36,.36],[.46,.53],[.58,.668],[.70,.728],[.850,.765]]),W=C([[-.12,.165],[.08,.205],[.28,.222],[.48,.215],[.62,.190],[.72,.152],[.80,.098],[.862,.010]]);
    const outer=(x,y,z)=>{const a=A(x),w=W(z)*(1-.42*sq(Math.max(0,(y-.76)/.24))-.30*sq(Math.max(0,(.42-y)/.24)))+.010*Math.exp(-sq((y-.70-.12*z)/.035));return smax(smax(y-T(z),a-w,.05),B(z)-y,.035)};
    out.push(iso((x,y,z)=>{const a=A(x),w=W(z)*(1-.42*sq(Math.max(0,(y-.76)/.24))-.30*sq(Math.max(0,(.42-y)/.24)))+.010*Math.exp(-sq((y-.70-.12*z)/.035));let d=smax(smax(y-T(z),a-w,.05),B(z)-y,.035);d=smax(d,-z-.02-.30*(y-.45),.015);
      d=smax(d,-smax(smax(a-w+.020,y-T(z)+.022,.05),z-.70,.03),.008);for(let i=0;i<3;i++)d=smax(d,-box(z-.10-i*.085+(y-.56)*.50,y-.545-i*.012,a-w,.017,.080-.012*i,.06,.013),.008);
      d=smax(d,-box(a,y-.792,z-.83,.034,.022,.14,.014),.008);return d},[-.25,.17,-.16],[.25,1.04,.89],.0105));
    const slit=(x,y)=>{const a=A(x)-.092,b=y-.852,c=.90,s=.43;return box(a*c+b*s,b*c-a*s,0,.058,.0125,1,.012)};
    out.lamp=iso((x,y,z)=>smax(smax(A(outer(x,y,z)-.0005)-.0052,slit(x,y),.003),.60-z,.01),[-.17,.80,.58],[.17,.91,.88],.0052);
    out.push(iso((x,y,z)=>{const a=A(x);let d=ell(x,y-.880,z-.085,.152,.115,.275);d=smin(d,box(x,y-.80,z-.07,.135,.075,.20,.05),.05);d=smax(d,-ell(a-.215,y-.835,z+.115,.088,.15,.19),.035);d=smax(d,-(z+.165+.35*(y-.88)),.03);return smax(d,y-.972+.25*sq(z-.10),.04)},[-.19,.70,-.24],[.19,1.02,.38],.0115));
    const t=C([[-.98,1.005],[-.80,.985],[-.60,.945],[-.42,.90],[-.30,.80]]),b=C([[-.98,.985],[-.70,.885],[-.45,.785],[-.30,.70]]),w=C([[-.99,.020],[-.88,.058],[-.70,.110],[-.50,.142],[-.30,.150]]);
    out.push(iso((x,y,z)=>{const a=A(x);let d=smax(smax(y-t(z),a-w(z)*(1-.35*sq(Math.max(0,(t(z)-y)/.12))),.028),b(z)-y,.020);d=smax(d,z+.30,.02);return smax(d,-box(a,y-.905,z+.93,.030,.014,.14,.01),.008)},[-.18,.66,-1.02],[.18,1.03,-.26],.0105));
    out.fender=iso((x,y,z)=>{const r=Math.hypot(y-s.R,z-s.zf),a=Math.atan2(z-s.zf,y-s.R),e=.072-.030*smooth(.2,1.1,a)-.020*smooth(-.4,-1.0,a);let d=smax(A(r-(s.R+.022)+1.2*sq(x))-.0090,A(x)-e,.008);d=smax(d,Math.max(a-1.05,-1.05-a)*.3,.01);return smin(d,smax(cap(A(x),y,z,.074,s.R+.17,s.zf-.16,.092,s.R+.06,s.zf-.06,.020),r-(s.R+.10),.02)*1,.012)},[-.13,s.R,s.zf-.38],[.13,s.R*2+.08,s.zf+.36],.0085);
  }else{
    out.push(iso((x,y,z)=>{const a=A(x),k=lerp(.70,1,smooth(-.18,.12,z));let d=ell(x/k,y-.868,z-.125,.142,.112,.285);d=smin(d,box(x,y-.82,z-.10,.105*k,.055,.20,.05),.04);d=smax(d,-ell(a-.190,y-.86,z+.055,.075,.13,.16),.03);return smax(d,.775-y,.02)},[-.18,.75,-.22],[.18,1.0,.46],.0115));
    const F=(zc,a0,a1,w)=>(x,y,z)=>{const r=Math.hypot(y-s.R,z-zc),a=Math.atan2(z-zc,y-s.R);return smax(smax(A(r-(s.R+.032)+2.2*sq(x))-.0092,A(x)-w,.010),Math.max(a-a1,a0-a)*.33,.008)};
    out.push(iso(F(s.zr,-1.75,.75,.086),[-.11,.20,s.zr-.40],[.11,.72,s.zr+.33],.0095));out.fender=iso(F(s.zf,-1.35,.62,.070),[-.10,.28,s.zf-.40],[.10,.72,s.zf+.28],.009);
    out.push(iso((x,y,z)=>{const a=A(x);return smax(box(a-.128,y-.625,z+.24,.020,.085,.125,.035),-z-.36+.4*(y-.62),.02)},[-.17,.51,-.40],[.17,.74,-.09],.0105));
  }
  return out;
}
const cache={};
export class Bike{
  constructor(id,opt={}){
    const s=this.spec=BIKES[id],sport=s.bike==='sport';this.id=id;this.bike=true;this.g=new THREE.Group();this.body=new THREE.Group();this.g.add(this.body);const o=this.opt={color:opt.color||s.color,trim:opt.trim||s.trim,plate:opt.plate||'GOLDEN 1'};
    const K=cache[id]||(cache[id]={p:panels(s),f:wheelParts(s.R,s.tw,sport,true),r:wheelParts(s.R,s.tr,sport,false)});
    const add=(g,m,p=this.body)=>{const q=new THREE.Mesh(g,m);q.castShadow=q.receiveShadow=true;p.add(q);return q},cyl=(r0,r1,h,x,y,z,m,ax='x',p=this.body,seg=28)=>{const g=new THREE.CylinderGeometry(r1,r0,h,seg);if(ax==='x')g.rotateZ(Math.PI/2);if(ax==='z')g.rotateX(Math.PI/2);return add(g.translate(x,y,z),m,p)};
    this.paint=this.paint2=paintMat(o.color,sport);
    const M=this.mat={trim:std({color:o.trim,roughness:.62}),dark:std({color:'#0e0e10',roughness:.55}),chrome:std({color:'#dcdee3',roughness:.12,metalness:1}),alu:std({color:'#a9adb4',roughness:.34,metalness:1}),eng:std({color:sport?'#2a2b2f':'#8d9096',roughness:sport?.45:.40,metalness:.85}),gold:std({color:'#c08a2a',roughness:.28,metalness:1}),ti:std({color:'#8f8079',roughness:.26,metalness:1}),rim:std(sport?{color:'#16171a',roughness:.35,metalness:.6}:{color:'#d6d8dd',roughness:.14,metalness:1}),tyre:std({color:'#0e0e0f',roughness:.90}),rub:std({color:'#141416',roughness:.85}),
      glass:patch(new THREE.MeshPhysicalMaterial({color:sport?'#1a1210':'#0f1a18',roughness:.02,metalness:0,transparent:true,opacity:sport?.42:.2,side:THREE.DoubleSide,depthWrite:false,envMapIntensity:1.4,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),{key:'glass',uniforms:{uRef,uRefK},fp:'uniform float uRefK;uniform samplerCube uRef;',fl:'if(uRefK>.5){vec3 q=normalize((vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz);radiance=min(textureLod(uRef,q,0.).rgb,vec3(24.))*1.5;}'}),
      tail:std({color:'#b5140c',roughness:.3,emissive:'#ff2410',emissiveIntensity:1}),head:std({color:'#c8c8c8',roughness:.15,metalness:.3,emissive:'#fff1d6',emissiveIntensity:1}),rev:std({color:'#999'}),amber:std({color:'#d8771c',roughness:.3})};this.glass=M.glass;
    for(const g of K.p)add(g,this.paint);
    // the front end turns about the steering axis; everything on it is drawn in bike coordinates first
    const yA=.90,ax=s.zf-(yA-s.R)*Math.tan(s.rake)*(sport?1:.98)-.03,F=this.fork=new THREE.Group();F.position.set(0,yA,ax);F.rotation.x=-s.rake;this.body.add(F);const turn=this.turn=new THREE.Group();F.add(turn);F.updateMatrix();const inv=F.matrix.clone().invert(),fr=(g,m,p=turn)=>add(g.applyMatrix4(inv),m,p),low=this.low=new THREE.Group();turn.add(low);
    const axle=V(0,s.R,s.zf),dir=V(0,Math.cos(s.rake),-Math.sin(s.rake)),at=(d,x=0)=>{const p=axle.clone().addScaledVector(dir,d);return[x,p.y,p.z]};
    const fx=sport?.108:.098,top=(yA-s.R)/Math.cos(s.rake);
    for(const x of[-fx,fx]){if(sport){fr(tube([at(.25,x),at(top+.06,x)],.0275,14,false,2),M.gold);fr(tube([at(-.01,x),at(.32,x)],.0200,12,false,2),M.chrome,low);fr(iso((a,y,z)=>box(a-x,y-s.R-.02,z-s.zf+.01,.016,.055,.028,.014),[x-.03,s.R-.06,s.zf-.06],[x+.03,s.R+.09,s.zf+.04],.009),M.dark,low)}
      else{fr(tube([at(.24,x),at(top+.07,x)],.0185,12,false,2),M.chrome);fr(tube([at(-.02,x),at(.30,x)],.0265,14,false,2),M.alu,low);fr(tube(Array.from({length:7},(_,i)=>at(.30+i*.022,x)),.0275,14,false,24),M.rub)}}
    for(const d of[top-.12,top+.05])fr(iso((x,y,z)=>{const[,cy,cz]=at(d);return box(x,(y-cy)*Math.cos(s.rake)-(z-cz)*Math.sin(s.rake),(y-cy)*Math.sin(s.rake)+(z-cz)*Math.cos(s.rake),fx+.028,.016,.034,.014)},[-fx-.05,at(d)[1]-.05,at(d)[2]-.07],[fx+.05,at(d)[1]+.05,at(d)[2]+.07],.011),sport?M.dark:M.chrome);
    fr(K.p.fender.clone(),this.paint,low);
    // wheels, discs and calipers
    const wheel=(k,front)=>{const h=new THREE.Group(),sp=new THREE.Group();h.add(sp);add(k.tyre,M.tyre,sp);add(k.rim,M.rim,sp);add(k.spokes,sport?M.rim:M.chrome,sp);if(k.hub)add(k.hub,M.alu,sp);for(const x of front?(sport?[-.068,.068]:[.066]):[-.075])add(k.disc,M.alu,sp).position.x=x;if(!front){const c=cyl(.092,.092,.008,.080,0,0,M.dark,'x',sp,40)}return{h,spin:sp,sd:1,front}};
    const wf=wheel(K.f,true),wr=wheel(K.r,false);wf.h.position.copy(axle).applyMatrix4(inv);wf.y0=wf.h.position.y;low.add(wf.h);wr.h.position.set(0,s.R,s.zr);this.body.add(wr.h);this.wheels=[wf,wr];
    for(const x of sport?[-.068,.068]:[.066])fr(iso((a,y,z)=>{const r=Math.hypot(y-s.R,z-s.zf),t=Math.atan2(y-s.R,z-s.zf);return smax(smax(A(r-K.f.dr*.86)-.030,A(t-2.55)*r-.052,.012),A(a-x)-.030,.012)},[x-.045,s.R-.02,s.zf-.24],[x+.045,s.R+.19,s.zf+.02],.0085),sport?M.gold:M.alu,low);
    // controls
    this.gauge=canvas(512,160);this.gtex=new THREE.CanvasTexture(this.gauge);this.gtex.colorSpace=THREE.SRGBColorSpace;const gm=std({color:'#000',emissive:'#fff',emissiveMap:this.gtex,emissiveIntensity:1.1,roughness:.4});
    const G=sport?V(.315,.875,.385):V(.355,1.045,.215);this.grips=[-1,1].map(q=>V(q*G.x,G.y,G.z).applyMatrix4(inv));
    if(sport){for(const q of[-1,1]){fr(tube([at(top+.015,q*fx),[q*.19,.905,ax-.028],[q*.36,.862,ax-.075]],.0125,10,false,16),M.dark);fr(tube([[q*.245,.890,ax-.046],[q*.375,.857,ax-.079]],.0185,14,false,3),M.rub);fr(tube([[q*.21,.905,ax+.01],[q*.27,.893,ax+.035],[q*.36,.868,ax+.005]],.0065,8,false,12),M.alu)}
      const d=add(new THREE.PlaneGeometry(.165,.056),gm);d.position.set(0,1.022,.415);d.rotation.set(-.62,Math.PI,0,'YXZ');const e=add(new THREE.BoxGeometry(.185,.076,.016),M.dark);e.position.set(0,1.019,.426);e.rotation.set(.62,0,0)}
    else{const bar=q=>[[0,.985,ax+.012],[q*.09,.990,ax+.012],[q*.17,1.055,ax+.030],[q*.30,1.052,ax-.060],[q*.40,1.040,ax-.135]];fr(tube([...bar(-1).slice(1).reverse(),...bar(1)],.0125,12,false,70),M.chrome);for(const q of[-1,1]){fr(tube([[q*.295,1.0525,ax-.057],[q*.405,1.0395,ax-.138]],.0185,14,false,3),M.rub);fr(tube([[q*.25,1.058,ax-.005],[q*.30,1.052,ax+.005],[q*.385,1.040,ax-.075]],.0055,8,false,12),M.chrome);
        fr(tube([[q*.26,1.055,ax-.035],[q*.30,1.13,ax-.045],[q*.335,1.175,ax-.055]],.0055,8,false,12),M.chrome);const c=new THREE.CylinderGeometry(.052,.046,.018,30).rotateX(Math.PI/2).translate(q*.345,1.205,ax-.055);fr(c,M.chrome);fr(new THREE.CircleGeometry(.047,30).rotateY(Math.PI).translate(q*.345,1.205,ax-.0655),M.chrome);
        fr(new THREE.SphereGeometry(.026,18,12).scale(1,1,1.2).translate(q*.155,.88,ax+.105),M.amber)}
      // headlamp, two clocks
      const lz=ax+.170;fr(new THREE.SphereGeometry(.098,32,20,0,6.2832,0,1.72).rotateX(-Math.PI/2).scale(1,1,1.12).translate(0,.895,lz-.015),this.paint);fr(new THREE.TorusGeometry(.097,.0085,12,44).translate(0,.895,lz),M.chrome);fr(new THREE.LatheGeometry([[.001,0],[.030,.006],[.062,.024],[.092,.056]].map(p=>new THREE.Vector2(...p)),40).rotateX(Math.PI/2).translate(0,.895,lz-.054),std({color:'#e6e6e6',roughness:.10,metalness:1,side:THREE.DoubleSide}));fr(new THREE.SphereGeometry(.024,16,12).scale(1,1,1.3).translate(0,.895,lz-.032),M.head);const ln=fr(new THREE.SphereGeometry(.095,30,14,0,6.2832,0,.95).rotateX(Math.PI/2).scale(1,1,.55).translate(0,.895,lz-.026),M.glass);ln.renderOrder=7;ln.castShadow=false;
      for(const x of[-.062,.062]){fr(new THREE.CylinderGeometry(.050,.044,.050,30).rotateX(.55).translate(x,1.040,ax+.075),M.chrome)}fr(new THREE.PlaneGeometry(.205,.064).rotateX(-1.02).rotateY(Math.PI).translate(0,1.079,ax+.058),gm)}
    // windscreen
    if(sport){const P=[],I=[],nu=16,nv=9;for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){const u=i/nu*2-1,v=j/nv;P.push(u*lerp(.150,.105,v),lerp(.945,1.150,v)-.035*u*u*(1-v*.5)+.02*Math.sin(v*3.14),lerp(.690,.395,v)-.12*Math.pow(A(u),2.2))}for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;I.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const q=add(g,M.glass);q.castShadow=false;q.renderOrder=8;
      add(tube(Array.from({length:17},(_,i)=>{const u=i/8-1;return[u*.105,1.150-.0175*u*u,.395-.12*Math.pow(A(u),2.2)]}),.0045,6,false,40),M.dark);
      for(const q of[-1,1]){add(tube([[q*.14,.955,.57],[q*.24,1.045,.52],[q*.30,1.065,.50]],.0085,8,false,12),M.dark);add(iso((x,y,z)=>ell(x-q*.335,y-1.075,z-.495,.062,.030,.034),[q*.335-.075,1.03,.44],[q*.335+.075,1.12,.545],.0095),this.paint);add(new THREE.CircleGeometry(1,24).scale(.052,.024,1).rotateY(Math.PI),M.chrome).position.set(q*.335,1.075,.460)}}
    // lights
    if(sport){add(K.p.lamp,M.head);this.lampPos=[V(.095,.855,.84),V(-.095,.855,.84)];
      add(new THREE.CapsuleGeometry(.0085,.075,4,10).rotateZ(Math.PI/2),M.tail).position.set(0,.992,-.985);for(const q of[-1,1])add(new THREE.CapsuleGeometry(.007,.05,4,8).rotateZ(q*-.5+Math.PI/2),M.tail).position.set(q*.060,.975,-.962);this.tailPos=[V(.07,.985,-1.02),V(-.07,.985,-1.02)]}
    else{this.lampPos=[V(0,.895,ax+.26)];add(iso((x,y,z)=>smax(cap(x,y,z,0,.655,-1.06,0,.655,-1.015,.036),-z-1.085,.006),[-.05,.60,-1.10],[.05,.70,-.97],.009),M.tail);cyl(.041,.041,.016,0,.655,-1.02,M.chrome,'z');this.tailPos=[V(.05,.66,-1.11),V(-.05,.66,-1.11)];for(const q of[-1,1]){add(new THREE.SphereGeometry(.026,18,12).scale(1,1,1.2),M.amber).position.set(q*.135,.665,-.965);cyl(.007,.007,.11,q*.075,.665,-.965,M.chrome)}}
    this.engine(s,sport,add,cyl,M,ax);
    // number plate and a soft contact shadow
    this.plate=std({map:plateTex(o.plate),roughness:.4});const pr=add(new THREE.PlaneGeometry(.235,.052).rotateY(Math.PI),this.plate);if(sport){pr.position.set(0,.735,-1.035);pr.rotation.x=.38;for(const q of[-1,1])add(tube([[q*.045,.950,-.74],[q*.040,.865,-.92],[q*.030,.735,-1.020]],.0105,8,false,14),M.dark);add(new THREE.BoxGeometry(.245,.062,.008).rotateX(.38).translate(0,.735,-1.028),M.dark)}else{pr.position.set(0,.560,-1.092);pr.rotation.x=.16;const b=add(new THREE.BoxGeometry(.245,.062,.006),M.dark);b.position.set(0,.560,-1.086);b.rotation.x=.16}
    const bw=1.1,bl=2.9,sc=canvas(128),sg=sc.getContext('2d'),im=sg.createImageData(128,128);for(let j=0;j<128;j++)for(let i=0;i<128;i++){const x=((i+.5)/128-.5)*bw,z=((j+.5)/128-.5)*bl,d=Math.hypot(Math.max(A(x)-.04,0)/.36,Math.max(A(z)-.55,0)/.75);let k=.70*sq(Math.max(0,1-d));for(const wz of[s.zf,s.zr])k=1-(1-k)*(1-.9*smooth(1,.1,Math.hypot(x/.13,(z-wz)/.24)));im.data[(j*128+i)*4+3]=k*255}sg.putImageData(im,0,0);const bt=new THREE.CanvasTexture(sc);bt.flipY=false;
    this.blob=new THREE.Mesh(new THREE.PlaneGeometry(bw,bl).rotateX(-Math.PI/2),new THREE.MeshBasicMaterial({map:bt,color:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-12}));this.blob.renderOrder=5;this.blob.position.y=.03;this.g.add(this.blob);
    const st=s.seat;this.seats=[{x:0,y:st.fy,z:st.fz,k:1,ride:{...s.hold,kind:s.bike,grip:true}},{x:0,y:st.ry,z:st.rz,k:1,ride:{...s.back,kind:s.bike}}];this.hold=[V(),V()];this.rimG=new THREE.Group();this.lean=0;this.pitch=0;this.wt=0;this.setTrim(o.trim);this.drawGauge(0,'N',.1,'');
  }
  engine(s,sport,add,cyl,M,ax){
    const I=(f,a,b,r,m)=>add(iso(f,a,b,r),m);
    if(sport){
      // twin-spar frame, swingarm, a dense engine behind the fairing, stubby exhaust
      I((x,y,z)=>{const a=A(x);let d=box(a-.150,y-.72+.55*(z-.05)*-1*.55,z-.06,.020,.052,.27,.02);d=smin(d,cap(a,y,z,.148,.62,-.18,.130,.40,-.29,.040),.05);return smin(d,cap(a,y,z,.140,.80,.26,.055,.86,ax,.040),.05)},[-.21,.33,-.36],[.21,.95,.50],.0125,M.alu);
      I((x,y,z)=>{let d=box(x,y-.415,z-.03,.155,.135,.185,.05);d=smin(d,box(x,(y-.60)*.96+(z-.17)*.28,(z-.17)*.96-(y-.60)*.28,.150,.115,.085,.03),.03);d=smin(d,ell(A(x)-.150,y-.385,z+.02,.045,.095,.095),.02);return d+.004*Math.max(0,Math.sin(y*150))*(y>.52?1:0)},[-.22,.24,-.20],[.22,.75,.32],.0135,M.eng);
      for(const q of[-1,1])cyl(.066,.072,.020,q*.192,.385,-.02,M.dark);
      I((x,y,z)=>{const a=A(x),u=clamp((z+.30)/-.40),w=.066-.0*u;let d=box(a-lerp(.095,.128,u),y-lerp(.425,.325,u)-.055*Math.sin(u*3.14),z+.50,.016,.044-.016*u,.215,.016);d=smin(d,cap(a,y,z,.0,.42,-.30,.10,.42,-.30,.045),.04);return smin(d,cap(a,y,z,.128,.315,-.70,.128,.312,-.72,.036),.03)},[-.18,.24,-.80],[.18,.53,-.23],.0125,M.alu);
      add(tube([[-.02,.30,.16],[-.09,.225,.02],[-.13,.25,-.16],[-.165,.34,-.27]],.030,14,false,30),M.ti);add(tube([[-.165,.335,-.262],[-.185,.43,-.42],[-.195,.500,-.60]],.0535,20,false,18),M.ti);add(tube([[-.195,.4995,-.598],[-.1965,.507,-.635]],.050,20,false,2),M.dark);add(tube([[-.194,.496,-.59],[-.195,.5015,-.607]],.0565,20,false,2),M.dark);this.exPos=[V(-.197,.512,-.66),V(-.180,.512,-.66)];
      I((x,y,z)=>box(x,y-.655,z+.46,.075,.16,.10,.05),[-.10,.47,-.58],[.10,.84,-.33],.014,M.dark);
      add(tube(Array.from({length:49},(_,i)=>{const a=i/48*6.2832*6;return[Math.cos(a)*.030,.60+i/48*.0-.05+i/48*.17,-.33+Math.sin(a)*.030-i/48*.03]}),.0055,6,false,220),M.gold);
      I((x,y,z)=>{const a=A(x);let d=box(x,y-.800-.22*sq(z+.24)*4*.4,z+.245,.128-.05*smooth(-.18,-.08,z),.026,.155,.022);return smin(d,box(x,y-.962-.09*(-.60-z),z+.61,.085,.018,.115,.018),.004)},[-.17,.74,-.76],[.17,1.02,-.05],.0105,M.trim);
      for(const q of[-1,1]){add(tube([[q*.14,.47,-.27],[q*.245,.445,-.275]],.0105,8,false,3),M.alu);add(tube([[q*.13,.62,-.52],[q*.235,.605,-.62]],.0095,8,false,3),M.alu);add(tube([[q*.10,.78,-.46],[q*.13,.62,-.53]],.010,8,false,4),M.dark)}
      add(tube([[0,.36,-.98],[0,.44,-.94]],.0,3,false,1),M.dark).visible=false;
      I((x,y,z)=>{const r=Math.hypot(y-s.R,z-s.zr),a=Math.atan2(z-s.zr,y-s.R);return smax(smax(A(r-(s.R+.022)+.8*x*x)-.006,A(x)-.090,.006),Math.max(a-1.0,-.35-a)*.33,.008)},[-.11,.45,-.88],[.11,.70,-.36],.0095,M.dark);
      add(tube([[.105,.385,-.10],[.104,.395,-.30],[.090,.402,-.695],[.090,.33,-.79],[.090,.222,-.71],[.104,.335,-.12],[.105,.385,-.10]],.0060,5,false,60),M.dark);
    }else{
      add(tube([[0,.90,ax],[0,.815,.10],[0,.80,-.20],[0,.745,-.45]],.021,12,false,30),M.dark);
      for(const q of[-1,1]){add(tube([[q*.03,.86,ax+.01],[q*.09,.56,.33],[q*.115,.285,.24],[q*.115,.265,-.12],[q*.115,.42,-.28],[q*.10,.745,-.28]],.0145,10,false,60),M.dark);add(tube([[q*.09,.745,-.10],[q*.112,.745,-.42],[q*.105,.700,-.86]],.0135,10,false,30),M.dark);add(tube([[q*.115,.40,-.27],[q*.118,.330,-.70]],.0195,12,false,4),M.dark);add(tube([[q*.115,.42,-.28],[q*.112,.72,-.50]],.0115,8,false,4),M.dark);
        // shock absorbers with real coils
        add(tube([[q*.142,.715,-.515],[q*.142,.345,-.665]],.0095,10,false,2),M.chrome);add(tube(Array.from({length:97},(_,i)=>{const u=i/96,a=u*6.2832*9;return[q*.142+Math.cos(a)*.026,lerp(.690,.440,u)+Math.sin(a)*.026*.38,lerp(-.525,-.627,u)+Math.sin(a)*.026*.92]}),.0058,6,false,300),M.chrome);
        // exhausts: out of the head, down the front, back along the sides
        add(tube([[q*.075,.600,.215],[q*.100,.585,.300],[q*.125,.460,.345],[q*.140,.330,.285],[q*.150,.262,.130],[q*.158,.262,-.100],[q*.165,.285,-.300]],.0205,16,false,80),M.chrome);add(new THREE.LatheGeometry([[.021,0],[.040,.12],[.043,.20],[.043,.56],[.030,.70],[.024,.72],[.020,.72],[.020,.66]].map(p=>new THREE.Vector2(...p)),26).rotateX(-Math.PI/2-.045),M.chrome).position.set(q*.166,.284,-.290);
        cyl(.058,.052,.016,q*.128,.392,.085,M.chrome);cyl(.075,.080,.020,q*.128,.380,-.085,M.chrome);add(tube([[q*.115,.33,.03],[q*.235,.322,.03]],.0135,10,false,3),M.rub);add(tube([[q*.12,.405,-.42],[q*.225,.392,-.44]],.0125,10,false,3),M.rub);
        cyl(.036,.036,.055,q*.066,.585,-.052,M.alu,'z');cyl(.033,.040,.05,q*.066,.585,-.100,M.dark,'z')}
      this.exPos=[V(.168,.318,-1.01),V(-.168,.318,-1.01)];
      I((x,y,z)=>{let d=box(x,y-.375,z-.0,.112,.080,.195,.055);return smin(d,cap(A(x),y,z,.0,.40,.09,.10,.40,.09,.085),.03)},[-.16,.26,-.23],[.16,.50,.23],.0125,M.eng);
      I((x,y,z)=>{const t=.0,Y=y-.555,f=Math.sin(y*224);let d=box(x,Y,z-.075,.118+(f>0?.018:0),.082,.078+(f>0?.018:0),.012);d=smin(d,box(x,y-.665,z-.075,.118,.036,.085,.022),.01);return d},[-.15,.45,-.04],[.15,.72,.19],.0088,M.eng);
      for(const q of[-1,1])for(const z of[.02,.13])cyl(.017,.017,.024,q*.066,.707,z,M.chrome,'y');
      I((x,y,z)=>{const u=smooth(-.10,-.34,z);let d=box(x,y-.800-.012*u,z+.415,lerp(.098,.122,smooth(0,-.3,z))*(1-.12*smooth(-.7,-.9,z)),.036,.430,.032);return d+.0035*Math.max(0,1-A(((z*17)%1+1)%1-.5)*7)*(y>.80?1:0)},[-.15,.74,-.87],[.15,.86,.04],.0105,M.trim);
      add(tube([[.128,.760,.0],[.126,.765,-.42],[.108,.768,-.80],[0,.770,-.848],[-.108,.768,-.80],[-.126,.765,-.42],[-.128,.760,.0]],.0050,8,false,90),M.chrome);
      add(tube([[.110,.79,-.80],[.118,.86,-.90],[0,.875,-.925],[-.118,.86,-.90],[-.110,.79,-.80]],.0085,8,false,50),M.chrome);
      cyl(.030,.030,.026,0,.985,.17,M.chrome,'y');
    }
  }
  /** Everything that moves: lean, wheelies, forks, wheels, bars. dt may be 0 while paused. */
  ride(ph,dt,inp,vib){
    const s=this.spec,b=ph.boat,v=ph.v.dot(ph.fwd),gr=ph.grounded>1,wet=ph.afloat>.2;
    const want=wet?clamp(Math.atan(v*ph.w.y/9.81)*.30,-.24,.24):gr?clamp(Math.atan(v*ph.w.y/9.81)*1.04,-s.lean,s.lean):this.lean*.5;this.lean=damp(this.lean,want,gr||wet?7.5:2,dt);
    // the front comes up under hard power and the back lifts under hard braking
    const up=gr&&!wet?s.wheelie*clamp((smooth(.62,1.05,ph.gz)*smooth(46,14,v)*.17+ph.nb*smooth(3,9,v)*smooth(88,30,v)*.40)*ph.thr)*(1-Math.min(1,A(this.lean)*1.5)):0,dn=gr&&!wet?smooth(.55,1.1,-ph.gz)*smooth(4,12,v)*.10:0;this.pitch=damp(this.pitch,up>0?up:-dn,up>this.pitch?3.4:4.6,dt);
    const p=this.pitch,B=this.body;B.rotation.set(-p,0,-this.lean+Math.sin(vib)*.0008*(1+inp.throttle));const z=p>0?s.zr:s.zf;B.position.set(0,-z*Math.sin(p),z-z*Math.cos(p));
    const f=smooth(.10,.85,b),[F,R]=this.wheels,cf=clamp((ph.wheels[0].c+ph.wheels[1].c)/2-.105,-.10,.11),cr=clamp((ph.wheels[2].c+ph.wheels[3].c)/2-.105,-.08,.10);
    this.low.position.y=damp(this.low.position.y,cf*(p>.03?.0:1)-Math.max(0,p)*.05,24,dt||.016);R.h.position.y=s.R+cr*.6*(1-f)-f*.06;F.h.position.y=F.y0-f*.06;for(const w of this.wheels)w.h.scale.setScalar(lerp(1,.60,f));F.spin.rotation.x=ph.wheels[0].rot;R.spin.rotation.x=ph.wheels[2].rot;
    this.turn.rotation.y=lerp(clamp(ph.steer*lerp(1.0,.55,smooth(5,25,A(v))),-.55,.55),ph.st*.35,b);this.fork.updateMatrix();this.turn.updateMatrix();for(let i=0;i<2;i++)this.hold[i].copy(this.grips[i]).applyMatrix4(this.turn.matrix).applyMatrix4(this.fork.matrix);
    if(gr&&p>.13&&v>6)this.wt+=dt;else this.wt=Math.max(0,this.wt-dt*4);
  }
  setColor(c){this.opt.color=c;this.paint.color.set(c)}
  setTrim(c){this.opt.trim=c;this.mat.trim.color.set(c)}
  setStripe(on,c){const u=this.paint.userData.uni;u.uStripe.value=on?1:0;if(c)u.uStripeC.value.set(c)}
  setPlate(t){this.opt.plate=t;this.plate.map.dispose();this.plate.map=plateTex(t)}
  drawGauge(kmh,gear,rpm,time){const g=this.gauge.getContext('2d');g.fillStyle='#04070a';g.fillRect(0,0,512,160);g.fillStyle='#f4efe3';g.font='800 100px Overpass,Arial';g.textAlign='center';g.fillText(Math.round(kmh),256,104);g.font='800 74px Overpass,Arial';g.fillStyle='#ffd200';g.fillText(gear,440,100);g.font='600 34px Overpass,Arial';g.fillStyle='#b9b3a4';g.fillText(time,76,92);
    g.fillStyle='#20303a';g.fillRect(24,130,464,16);g.fillStyle=rpm>.88?'#ff4a2c':'#f4efe3';g.fillRect(24,130,464*rpm,16);this.gtex.needsUpdate=true}
}
