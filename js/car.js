// The cars: sculpted bodies, wheels, glass, lights and cabin. Forward is +z, driver sits on the right (-x).
import * as THREE from 'three';
import {uRef,uRefK} from './reflect.js';
import {U,patch} from './shaders.js';
import {iso,box,ell,cap,smin,smax,tube,merge} from './geo.js';
import {curve,canvas,clamp,lerp,smooth} from './util.js';

const C=curve;
export const CARS={
 solstice:{name:'Solstice GT',tag:'The fast one: V8, rear-wheel drive',R:.342,tw:.25,wx:.79,zf:1.36,zr:-1.30,
  T:C([[-2.3,.93],[-2.18,.945],[-2.02,.905],[-1.8,.895],[-1.4,.905],[-1,.90],[.6,.90],[.85,.895],[1.25,.845],[1.7,.755],[2.02,.655],[2.22,.55],[2.34,.45]]),
  F:C([[-2.3,.915],[-2.16,.93],[-1.95,.925],[-1.7,.955],[-1.35,.985],[-.9,.945],[-.4,.895],[.3,.885],[.8,.905],[1.2,.925],[1.5,.895],[1.85,.785],[2.1,.65],[2.34,.46]]),
  W:C([[-2.32,.74],[-2.1,.86],[-1.7,.935],[-1.3,.962],[-.8,.915],[-.2,.885],[.4,.89],[.9,.925],[1.36,.950],[1.7,.92],[2,.84],[2.2,.72],[2.34,.52]]),
  B:C([[-2.3,.36],[-2,.25],[-1.6,.19],[1.6,.17],[2,.18],[2.32,.24]]),
  kt:.20,kb:.12,tum:.13,tuck:.10,nose:[2.32,.17,.85],tail:[2.27,.09,.42],tt:.22,arch:.400,flare:.022,scallop:.020,
  pit:{z:-.32,l:.96,w:.665,r:.22,floor:.26},screen:{z0:.76,y0:.875,z1:.20,y1:1.285,w0:.715,w1:.575,bow:.17},
  lamps:{f:[.665,.665,1.99,.125,.092,.17],r:'twin',ry:.70,rz:-2.235},grille:[.46,.40,.062],seat:{fy:.30,fz:-.15,ry:.34,rz:-.95,x:.345,rx:.31},wheel:{y:.80,z:.25,x:-.345},
  wheelStyle:'spoke',mass:1420,power:640,top:390,sea:158,grip:1.32,trav:.10,ride:.0,steer:.60,snd:{cyl:8,pitch:1},color:'#b3121d',trim:'#8a4b28'},
 pippin:{name:'Pippin',tag:'Little cabrio, big smile',R:.300,tw:.185,wx:.665,zf:1.08,zr:-1.02,
  T:C([[-1.75,.55],[-1.62,.80],[-1.35,.91],[-1.0,.95],[.55,.95],[.72,.94],[1.1,.87],[1.4,.76],[1.6,.62],[1.74,.46]]),
  F:C([[-1.75,.52],[-1.6,.74],[-1.3,.88],[-1.0,.93],[-.6,.94],[.3,.94],[.75,.93],[1.08,.90],[1.35,.80],[1.58,.64],[1.74,.44]]),
  W:C([[-1.76,.52],[-1.6,.69],[-1.3,.785],[-1.02,.815],[-.6,.80],[.4,.80],[.8,.81],[1.08,.815],[1.35,.765],[1.58,.65],[1.74,.44]]),
  B:C([[-1.75,.36],[-1.5,.24],[-1.2,.19],[1.2,.19],[1.5,.23],[1.74,.32]]),
  kt:.34,kb:.16,tum:.17,tuck:.12,nose:[1.74,.24,.9],tail:[1.74,.20,.8],arch:.345,flare:.045,scallop:.0,
  pit:{z:-.24,l:.84,w:.56,r:.20,floor:.28},screen:{z0:.68,y0:.93,z1:.36,y1:1.38,w0:.60,w1:.52,bow:.13},
  lamps:{f:[.555,.70,1.44,.115,.115,.12],r:'single',ry:.62,rz:-1.62},grille:[.24,.42,.028],seat:{fy:.37,fz:-.07,ry:.42,rz:-.76,x:.285,rx:.25},wheel:{y:.86,z:.30,x:-.285},
  wheelStyle:'dish',mass:890,power:215,top:262,sea:112,grip:1.18,trav:.13,ride:.02,steer:.66,snd:{cyl:4,pitch:1.25},color:'#8fc3c4',trim:'#8c2f22'},
 fell:{name:'Fellrunner 4x4',tag:'Goes where the road stops',R:.405,tw:.26,wx:.76,zf:1.24,zr:-1.24,
  T:C([[-1.95,.95],[-1.9,1.08],[-1.6,1.10],[.7,1.10],[.86,1.12],[1.5,1.115],[1.82,1.10],[1.93,1.02],[1.97,.9]]),
  F:C([[-1.95,.95],[-1.9,1.08],[-1.6,1.10],[.5,1.10],[.86,1.06],[1.0,.99],[1.75,.985],[1.88,.95],[1.97,.80]]),
  W:C([[-1.97,.80],[-1.9,.86],[-1.6,.875],[1.6,.875],[1.85,.865],[1.95,.80]]),
  B:C([[-1.95,.52],[-1.8,.44],[-1.4,.40],[1.4,.40],[1.8,.44],[1.95,.52]]),
  kt:.07,kb:.07,tum:.03,tuck:.03,nose:[1.93,.03,.05],tail:[1.93,.02,.04],arch:.500,flare:.05,scallop:0,step:.60,
  pit:{z:-.46,l:1.18,w:.72,r:.12,floor:.52},screen:{z0:.80,y0:1.10,z1:.70,y1:1.64,w0:.72,w1:.69,bow:.02},
  lamps:{f:[.62,.86,1.93,.105,.105,.06],r:'small',ry:.86,rz:-1.945},grille:[.40,.84,.12],seat:{fy:.60,fz:-.08,ry:.66,rz:-1.05,x:.36,rx:.36},wheel:{y:1.10,z:.30,x:-.36},
  wheelStyle:'steel',mass:1780,power:430,top:252,sea:124,grip:1.14,trav:.22,ride:.06,steer:.62,snd:{cyl:6,pitch:.82},color:'#5d6b45',trim:'#4a3b2c'}
};

function bodyFn(s){
  const p=s.pit,sq=x=>x*x;
  const g=(x,y,z)=>{
    const ax=Math.abs(x),W=s.W(z),u=ax/W;
    const df=Math.hypot(z-s.zf,y-s.R)-s.arch,dr=Math.hypot(z-s.zr,y-s.R)-s.arch,d=Math.min(df,dr);
    let top=s.step?lerp(s.T(z),s.F(z),smooth(s.step-.03,s.step+.03,ax)):lerp(s.T(z),s.F(z),smooth(.30,.80,u))-.035*sq(Math.min(u,.5)*2)*(z>.6||z<-1.2?.5:0);
    let w=W*(1-s.tum*sq(Math.max(0,(y-.52)/.42))-s.tuck*sq(Math.max(0,(.50-y)/.34)));
    if(d>-.02)w+=s.flare*Math.exp(-sq(Math.max(d,0)/.085));
    if(s.scallop)w-=s.scallop*Math.exp(-sq((y-.50-.05*z)/.085))*smooth(-.95,-.6,z)*smooth(1,.6,z);
    let f=smax(smax(y-top,ax-w,s.kt),s.B(z)-y,s.kb);
    f=smax(f,z-(s.nose[0]-s.nose[1]*sq(ax/.72)-s.nose[2]*sq(Math.max(0,y-.46))),.13);
    f=smax(f,-z-(s.tail[0]-s.tail[1]*sq(ax/.8)-s.tail[2]*sq(Math.max(0,.62-y))-(s.tt?.55*sq(Math.max(0,.80-y))*(y>.55?1:0)*0:0)),s.step?.05:.075);
    f=smax(f,-Math.max(d,(s.wx-s.tw*.5-.10)-ax),.022);
    const gz=s.nose[0]-.04;if(z>gz-.35)f=smax(f,-Math.max(box(ax,y-s.grille[1],z-gz,s.grille[0],s.grille[2],.13,s.grille[2]*.9)),.02);
    if(!s.step&&z>gz-.35)f=smax(f,-box(ax,y-s.grille[1]+(s.kt>.3?.13:.155),z-gz+.03,s.grille[0]*1.22,.038,.13,.035),.02);
    const l=s.lamps.f;if(s.lamps.r!=='twin'&&z>l[2]-.3)f=smax(f,-ell(ax-l[0],y-l[1],z-l[2],l[3]+.008,l[4]+.008,l[5]+.05),.022);
    if(z<-1.2){f=smax(f,-box(x,y-.505,z+s.tail[0]-.0,.27,.075,.045,.02),.015);if(!s.step)f=smax(f,-box(x,y-.27,z+s.tail[0]-.03,.50,.055,.10,.03),.03)}
    return f};
  const pit=(x,y,z)=>{const X=Math.max(Math.abs(x)-p.w+p.r,0),Z=Math.max(Math.abs(z-p.z)-p.l+p.r,0);return Math.max(Math.hypot(X,Z)-p.r+Math.min(Math.max(Math.abs(x)-p.w+p.r,Math.abs(z-p.z)-p.l+p.r),0),p.floor-y)};
  const f=(x,y,z)=>{const a=g(x,y,z);return smax(a,-pit(x,y,z),.035)};f.pit=pit;return f;
}

const PAINT_FP=/*glsl*/`varying vec3 vOP,vON;uniform vec4 uAr;uniform vec4 uPit;uniform vec4 uPit2;uniform vec3 uTrim;uniform vec4 uLn;uniform float uStripe;uniform vec4 uGr,uLp;uniform vec3 uLr;uniform vec3 uStripeC;uniform float uHead;float gTr=0.,gLn=0.,gLamp=0.;
float ln(float d){float w=fwidth(d)*.7;return smoothstep(.0032+w,.0016,abs(d))*(1.-smoothstep(.004,.02,w));}
float refTrees(vec3 R,vec3 p){float a=atan(R.x,R.z);vec2 q=vec2(a*.20+dot(p.xz,vec2(R.z,-R.x))*.006,.31);float h=.02+.20*pow(texture(uNoise,q).r,1.4)+.02*texture(uNoise,q*5.).g;return smoothstep(h-.06,h+.09,R.y);}`;
const PAINT_FC=/*glsl*/`{vec3 p=vOP;float ax=abs(p.x);float X=max(ax-uPit.z+uPit.w,0.),Z=max(abs(p.z-uPit.x)-uPit.y+uPit.w,0.);float pd=length(vec2(X,Z))-uPit.w+min(max(ax-uPit.z+uPit.w,abs(p.z-uPit.x)-uPit.y+uPit.w),0.);
 float inn=step(pd,.013)*step(p.y,uPit2.y+.004)*step(uPit2.x-.05,p.y);
 float arch=min(length(vec2(p.z-uAr.x,p.y-uAr.z)),length(vec2(p.z-uAr.y,p.y-uAr.z)));float ar=step(arch,uAr.w+.012)*step(uPit2.z,ax);
 float low=max(step(p.y,uPit2.w+.012*sin(p.z*2.)),step(p.z,uAr.y-uAr.w-.04)*step(p.y,uPit2.w+.085));
 float gr=step(p.z,uGr.w-.035)*step(uGr.w-.30,p.z)*max(step(abs(p.y-uGr.y),uGr.z*1.05)*step(ax,uGr.x*1.02),step(abs(p.y-uGr.y+.15),.05)*step(ax,uGr.x*1.24)*step(uGr.z,.1));
 vec3 lq=(vec3(ax,p.yz)-uLp.xyz)/uLr;float ld=length(lq.xy)+step(p.z,uLp.z-.22)*9.;float lp=uLp.w>.5?smoothstep(1.,.985,ld):step(length(lq/vec3(1.03,1.03,1.4)),1.);
 if(uLp.w>.5){vec2 q=vec2(ax,p.y)-uLp.xy;float r1=length(q-vec2(-.052,-.012)),r2=length(q-vec2(.050,.006));float rg=smoothstep(.006,.0,abs(r1-.040))+smoothstep(.006,.0,abs(r2-.034));float co=smoothstep(.030,.0,r1)+smoothstep(.025,.0,r2)*.8;gLamp=lp*(rg*.9+co*1.6);gLn=0.;}
 gTr=max(max(ar,max(low,inn)),max(gr,lp));
 float door=max(ln(p.z-uLn.x+.05*(p.y-.5)),ln(p.z-uLn.y-.10*(p.y-.5)))*step(uPit2.w+.06,p.y)*step(uPit.z*.98,ax)+ln(p.y-uPit2.w-.06)*step(uLn.y,p.z)*step(p.z,uLn.x)*step(uPit.z,ax);
 float hood=ln(ax-uLn.z+.10*max(0.,p.z-1.2))*step(uLn.x+.12,p.z)*step(p.z,uLn.w)*step(.5,vON.y)+ln(p.z-uLn.x-.12)*step(ax,uLn.z)*step(.5,vON.y);
 float boot=ln(ax-uLn.z*1.02)*step(p.z,uPit.x-uPit.y-.14)*step(.4,vON.y)+ln(p.z-(uPit.x-uPit.y-.14))*step(ax,uLn.z*1.02)*step(.4,vON.y);
 gLn=sat(door+hood+boot+(uLp.w>.5?smoothstep(.022,.008,abs(ld-1.015)):0.))*(1.-gTr);
 if(uStripe>.5&&gTr<.5&&vON.y>.0){float st=smoothstep(.006,.0,abs(ax-.17)-.085);diffuseColor.rgb=mix(diffuseColor.rgb,uStripeC,st);}
 vec3 tc=inn>.5?uTrim*(.55+.45*smoothstep(uPit2.x,uPit2.y,p.y)):vec3(.012);if(low>.5||ar>.5||gr>.5||lp>.5)tc=vec3(.010);
 diffuseColor.rgb=mix(diffuseColor.rgb,tc,gTr);diffuseColor.rgb*=1.-gLn*.93;
 float dirt=smoothstep(.55,.2,p.y)*.25*smoothstep(.35,.7,texture(uNoise,p.zy*1.7).r);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.12,.09,.06),vec3(.7),uSnow),dirt*uDirt);
 gAO=mix(1.,.45,inn)*mix(1.,.25,ar)*mix(.55,1.,smoothstep(.12,.55,p.y));}`;
function paintMat(s,opt){
  const m=new THREE.MeshPhysicalMaterial({color:opt.color,metalness:.62,roughness:.36,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:.92});
  const p=s.pit,uni={uAr:{value:new THREE.Vector4(s.zf,s.zr,s.R,s.arch)},uPit:{value:new THREE.Vector4(p.z,p.l,p.w,p.r)},uPit2:{value:new THREE.Vector4(p.floor,(s.step?1.095:.9)-.012,s.wx-s.tw*.5-.13,s.B(0)+(s.step?.05:.085))},uTrim:{value:new THREE.Color(opt.trim)},uLn:{value:new THREE.Vector4(p.z+p.l-.10,p.z-.14*(s.step?1:1),s.step?.60:.50,s.nose[0]-.42)},uGr:{value:new THREE.Vector4(s.grille[0],s.grille[1],s.grille[2],s.nose[0])},uHead:{value:.5},uLp:{value:new THREE.Vector4(...s.lamps.f.slice(0,3),s.lamps.r==='twin'?1:0)},uLr:{value:new THREE.Vector3(...s.lamps.f.slice(3))},uStripe:{value:0},uStripeC:{value:new THREE.Color('#f3efe4')},uDirt:{value:.6},uRef,uRefK};
  m.userData.uni=uni;
  return patch(m,{key:'paint',mask:'0.',sb:'.10',sl:'1.15',soft:true,uniforms:uni,vp:'varying vec3 vOP,vON;',vb:'vOP=position;vON=normal;',fp:PAINT_FP+'uniform float uDirt,uRefK;uniform samplerCube uRef;',fc:PAINT_FC,
    fe:'totalEmissiveRadiance+=vec3(1.,.93,.80)*gLamp*uHead;',fr:'roughnessFactor=mix(roughnessFactor,gLamp>0.||(uLp.w>.5&&gTr>.5&&length((vec2(abs(vOP.x),vOP.y)-uLp.xy)/uLr.xy)<1.&&vOP.z>uLp.z-.22)?.08:.72,gTr);',fm:'metalnessFactor*=1.-gTr;',
    fl:`{vec3 Rv=reflect(-geometryViewDir,normal),Rw=normalize((vec4(Rv,0.)*viewMatrix).xyz);float tr=mix(.16,1.,refTrees(Rw,vWPos));if(uRefK>.5){vec3 q=Rw;q.y=q.y<0.?q.y*.8:q.y;clearcoatRadiance=min(textureLod(uRef,q,.6).rgb,vec3(24.))*1.25;radiance=mix(radiance*mix(1.,tr,.6),min(textureLod(uRef,q,3.6).rgb,vec3(9.))*1.35,.8);material.clearcoatF0=vec3(.085);tr=1.;}else radiance*=mix(1.,tr,.6);clearcoatRadiance*=tr*max(1.-gTr,step(.5,uLp.w)*step(length((vec2(abs(vOP.x),vOP.y)-uLp.xy)/uLr.xy),1.)*step(uLp.z-.22,vOP.z))*(1.-gLn)*mix(1.,.35,smoothstep(.5,.2,vOP.y));}`});
}
export const std=(o,mask='0.')=>patch(new THREE.MeshStandardMaterial(o),{key:'cs',mask,sb:'.10',fc:'gAO=.85;',uniforms:{uRef,uRefK},fp:'uniform float uRefK;uniform samplerCube uRef;',fl:'if(uRefK>.5&&roughnessFactor<.42){vec3 q=normalize((vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz);radiance=min(textureLod(uRef,q,roughnessFactor*9.).rgb,vec3(20.))*1.2;}'});

function wheelGeo(s){
  const R=s.R,rr=R*(s.wheelStyle==='spoke'?.775:s.wheelStyle==='dish'?.68:.62),w=s.tw,L=(a,seg=56)=>{const g=new THREE.LatheGeometry(a.map(p=>new THREE.Vector2(p[0],p[1])),seg);g.rotateZ(-Math.PI/2);return g};
  const h=w/2,tyre=L([[rr*.97,-h*.78],[rr*1.06,-h*.95],[R*.93,-h],[R*.985,-h*.86],[R,-h*.6],[R,-h*.27],[R*.982,-h*.25],[R*.982,-h*.21],[R,-h*.19],[R,h*.19],[R*.982,h*.21],[R*.982,h*.25],[R,h*.27],[R,h*.6],[R*.985,h*.86],[R*.93,h],[rr*1.06,h*.95],[rr*.97,h*.78]]);
  const barrel=L([[rr*.97,h*.8],[rr*1.005,h*.86],[rr*.985,h*.80],[rr*.93,h*.62],[rr*.90,-h*.7],[rr*.97,-h*.8]]);
  let f;const n=s.wheelStyle==='spoke'?5:0,xs=r=>h*(.30+.42*(r/rr)**2);
  if(n)f=(x,y,z)=>{const r=Math.hypot(y,z);let a=Math.atan2(z,y),k=6.2832/n;a=((a%k)+k*1.5)%k-k/2;const t=r*Math.sin(Math.abs(a)-.17-.05*r/rr),sp=Math.max(smax(Math.abs(t)-(.017+.012*(1-r/rr)),Math.abs(x-xs(r))-.015,.012),r-rr*.97);
      const ring=smax(Math.abs(r-rr*.965)-.011,Math.abs(x-h*.74)-.016,.008),hub=smax(r-.052,Math.abs(x-xs(0))-.026,.02),nuts=smax(Math.hypot(((Math.atan2(z,y)%k)+k*1.5)%k*.036-k*.018,r-.036)-.006,Math.abs(x-xs(0)-.024)-.006,.003);return Math.min(smin(smin(sp,hub,.035),ring,.02),nuts)};
  else if(s.wheelStyle==='dish')f=(x,y,z)=>{const r=Math.hypot(y,z);const face=h*(.55+.22*Math.cos(Math.min(r/rr*4.6,3.14)));let d=smax(Math.abs(x-face)-.010,r-rr*.98,.01);d=smin(d,smax(r-.055,Math.abs(x-h*.80)-.02,.03),.03);const k=6.2832/12;let a=((Math.atan2(z,y)%k)+k*1.5)%k-k/2;return smax(d,-(Math.hypot(a*rr*.74,r-rr*.74)-.013),.008)};
  else f=(x,y,z)=>{const r=Math.hypot(y,z),face=h*(.18+.55*smooth(.45,.85,r/rr));let d=smax(Math.abs(x-face)-.011,r-rr*.98,.01);d=smin(d,smax(r-.075,Math.abs(x-h*.30)-.03,.02),.03);const k=6.2832/8;let a=((Math.atan2(z,y)%k)+k*1.5)%k-k/2;d=smax(d,-(ell(0,a*rr*.72,r-rr*.72,1,.042,.030)),.012);const k2=6.2832/5;let b=((Math.atan2(z,y)%k2)+k2*1.5)%k2-k2/2;return Math.min(d,Math.max(Math.hypot(b*.05,r-.05)-.009,Math.abs(x-h*.52)-.01))};
  const face=iso(f,[-.02,-rr-.02,-rr-.02],[h+.02,rr+.02,rr+.02],n?.0085:.0095);
  const disc=new THREE.CylinderGeometry(rr*.70,rr*.70,.022,40).rotateZ(Math.PI/2).translate(-.01,0,0);
  return{tyre,barrel,face,disc,cal:iso((x,y,z)=>{const r=Math.hypot(y,z);return smax(smax(Math.abs(r-rr*.60)-rr*.15,Math.abs(Math.atan2(y,z))-.52,.02)*.9,Math.abs(x+.01)-.042,.02)},[-.08,-rr,-rr],[.06,rr,rr],.013)};
}
function seatGeo(){const f=(x,y,z)=>{const c=Math.cos(.24),s=Math.sin(.24),Y=y*c+(z+.17)*-s,Z=y*s+(z+.17)*c,ax=Math.abs(x);
    let d=box(x,y-.05,z-.05,.245,.075,.26,.06);d=smin(d,box(ax-.215,y-.10,z-.04,.045,.055,.23,.04),.05);
    let b=box(x,Y-.36,Z,.225-.04*smooth(.3,.62,Y),.31,.055,.05);b=smin(b,box(ax-.205+.05*smooth(.3,.62,Y),Y-.32,Z-.045,.040,.22,.045,.035),.05);d=smin(d,b,.05);
    d=smin(d,box(x,Y-.755,Z-.005,.125,.075,.045,.04),.02);d=Math.min(d,cap(ax,Y,Z,.05,.6,0,.05,.74,0,.009));
    // stitched channels
    d+=.0035*smooth(.17,.14,ax)*Math.max(0,1-Math.abs(((Y*14)%1+1)%1-.5)*9)*(Y>.12&&Y<.6?1:0)+.0035*smooth(.17,.14,ax)*Math.max(0,1-Math.abs(((z*14)%1+1)%1-.5)*9)*(y<.16?1:0);return d};
  return iso(f,[-.30,-.06,-.52],[.30,.90,.34],.0165)}

export function lampTex(kind){const c=canvas(256),g=c.getContext('2d');g.fillStyle='#000';g.fillRect(0,0,256,256);g.translate(128,128);
  if(kind==='rear'){const r=(a,b,col)=>{g.beginPath();g.arc(0,0,a,0,7);g.arc(0,0,b,0,7,true);g.fillStyle=col;g.fill()};r(122,0,'#2a0202');r(116,92,'#ff2a18');g.fillStyle='#8a0c06';for(let k=0;k<3;k++)for(let i=0;i<8+k*7;i++){const a=i/(8+k*7)*6.283,q=20+k*24;g.beginPath();g.arc(Math.cos(a)*q,Math.sin(a)*q,8,0,7);g.fill()}}
  else{const q=g.createRadialGradient(0,0,4,0,0,126);q.addColorStop(0,'#fff');q.addColorStop(.35,'#fff6e2');q.addColorStop(.6,'#8d8468');q.addColorStop(1,'#1c1a16');g.fillStyle=q;g.fillRect(-128,-128,256,256);g.strokeStyle='#fff';g.lineWidth=10;g.beginPath();g.arc(0,0,108,0,7);g.stroke()}
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
export function plateTex(text){const c=canvas(512,112),g=c.getContext('2d');g.fillStyle='#f2c718';g.fillRect(0,0,512,112);g.strokeStyle='#1b1b1b';g.lineWidth=5;g.strokeRect(6,6,500,100);g.fillStyle='#121212';g.font='800 86px Overpass, Arial, sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText(text.toUpperCase().slice(0,9),256,63,470);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t}

const cache={};
export class Car{
  constructor(id,opt={}){
    const s=this.spec=CARS[id];this.id=id;this.g=new THREE.Group();this.body=new THREE.Group();this.g.add(this.body);
    const o=this.opt={color:opt.color||s.color,trim:opt.trim||s.trim,plate:opt.plate||'GOLDEN 1'};
    const K=cache[id]||(cache[id]=(()=>{const f=bodyFn(s),z0=-s.tail[0]-.14,z1=s.nose[0]+.08,top=Math.max(s.T(0),s.F(-1.3))+.06;
      const g=iso(f,[-1.06,.10,z0],[1.06,top,z1],.0165,.005);const lo=iso(f,[-1.06,.10,z0],[1.06,top,z1],.045,.012);{const p=lo.attributes.position,n=lo.attributes.normal;for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)-n.getX(i)*.08,p.getY(i)-n.getY(i)*.08,p.getZ(i)-n.getZ(i)*.08)}return{body:g,lo,wheel:wheelGeo(s),seat:cache.seat||(cache.seat=seatGeo())}})());
    const add=(g,m,p=this.body,sh=true)=>{const q=new THREE.Mesh(g,m);q.castShadow=sh;q.receiveShadow=true;p.add(q);return q};
    this.paint=paintMat(s,o);add(K.body,this.paint,this.body,false);add(K.lo,new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}),this.body,true).receiveShadow=false; // a light stand-in casts the shadow
    const M=this.mat={trim:std({color:o.trim,roughness:.62}),dark:std({color:'#0d0d0e',roughness:.6}),soft:std({color:'#17171a',roughness:.85}),chrome:std({color:'#d9dbe0',roughness:.13,metalness:1}),
      rim:std(s.wheelStyle==='spoke'?{color:'#a9adb4',roughness:.24,metalness:1}:s.wheelStyle==='dish'?{color:'#ece6d8',roughness:.35,metalness:.1}:{color:'#d8d3c2',roughness:.45,metalness:.05}),tyre:std({color:'#0e0e0f',roughness:.93}),disc:std({color:'#7a7a7c',roughness:.35,metalness:.9}),cal:std({color:s.step?'#333':'#c9a227',roughness:.4}),
      glass:patch(new THREE.MeshPhysicalMaterial({color:'#0f1a18',roughness:.02,metalness:0,transparent:true,opacity:.17,side:THREE.DoubleSide,depthWrite:false,specularIntensity:1,envMapIntensity:1.4,blending:THREE.CustomBlending,blendSrc:THREE.SrcAlphaFactor,blendDst:THREE.OneMinusSrcAlphaFactor,blendSrcAlpha:THREE.ZeroFactor,blendDstAlpha:THREE.OneFactor}),{key:'glass',uniforms:{uRef,uRefK},fp:'uniform float uRefK;uniform samplerCube uRef;',fl:'if(uRefK>.5){vec3 q=normalize((vec4(reflect(-geometryViewDir,normal),0.)*viewMatrix).xyz);radiance=min(textureLod(uRef,q,0.).rgb,vec3(24.))*1.5;}'}),
      tail:std({color:'#b5140c',roughness:.34,emissive:'#ff2410',emissiveMap:lampTex('rear'),emissiveIntensity:1}),head:std({color:'#a8a8a8',roughness:.15,metalness:.4,emissive:'#fff1d6',emissiveMap:lampTex('front'),emissiveIntensity:1}),rev:std({color:'#999',emissive:'#ffffff',emissiveIntensity:0})};
    this.glass=M.glass;
    // windscreen
    const w=s.screen,sp=(u,v)=>[u*lerp(w.w0,w.w1,v),lerp(w.y0,w.y1,v)-.02*u*u*v,lerp(w.z0,w.z1,v)-w.bow*Math.pow(Math.abs(u),2.2)];
    {const nu=18,nv=8,P=[],I=[];for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(...sp(i/nu*2-1,j/nv));for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const a=j*(nu+1)+i;I.push(a,a+1,a+nu+1,a+1,a+nu+2,a+nu+1)}
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(P,3));g.setIndex(I);g.computeVertexNormals();const q=add(g,M.glass,this.body,false);q.renderOrder=8;
      const rim=[];for(let i=0;i<=8;i++)rim.push(sp(-1,i/8));for(let i=1;i<=16;i++)rim.push(sp(-1+i/8,1));for(let i=1;i<=8;i++)rim.push(sp(1,1-i/8));add(tube(rim,s.step?.022:.0165,8,false,90),s.step?this.paint.clone&&M.dark:M.chrome);
      add(tube(Array.from({length:9},(_,i)=>{const q=sp(-1+i/4,.01);return[q[0],q[1]+.008,q[2]]}),.013,8,false,40),M.dark);
      add(new THREE.CapsuleGeometry(.028,.17,4,10).rotateZ(Math.PI/2).translate(0,w.y1-.075,w.z1-.03),M.dark);
      const mr=add(new THREE.CapsuleGeometry(.021,.155,4,10).rotateZ(Math.PI/2).scale(1,1,.35).translate(0,w.y1-.075,w.z1-.055),M.chrome)}
    // seats, dash, wheel
    const st=s.seat;this.seats=[];for(const[x,y,z,k]of[[-st.x,st.fy,st.fz,1],[st.x,st.fy,st.fz,1],[st.rx,st.ry,st.rz,.90],[-st.rx,st.ry,st.rz,.90]]){const q=add(K.seat,M.trim);q.position.set(x,y,z);q.scale.setScalar(s.id==='pippin'?.9*k:k*(s===CARS.pippin?.90:1));this.seats.push({x,y,z,k:s===CARS.pippin?.92:1})}
    const dz=w.z0-.21,dy=w.y0-.085;add(iso((x,y,z)=>{let d=box(x,y-dy,z-dz,s.pit.w-.015,.085,.15,.06);d=smin(d,box(x-st.x*-1,y-dy-.075,z-dz+.05,.175,.045,.10,.045),.05);d=smax(d,-(box(x+st.x,y-dy-.065,z-dz+.17,.145,.040,.075,.03)),.012);return smin(d,box(x,y-dy+.16,z-dz+.03,.115,.15,.10,.04),.04)},[-s.pit.w,dy-.34,dz-.32],[s.pit.w,dy+.15,dz+.2],.02),M.soft);
    add(iso((x,y,z)=>box(x,y-s.pit.floor-.13,z+.12,.10,.13,.46,.04),[-.13,s.pit.floor-.04,-.62],[.13,s.pit.floor+.29,.38],.02),M.trim);
    add(tube([[0,s.pit.floor+.26,.06],[0,s.pit.floor+.36,.075]],.009,6,false,4),M.chrome);add(new THREE.SphereGeometry(.024,16,12).translate(0,s.pit.floor+.375,.08),M.dark);
    this.gauge=canvas(512,160);this.gtex=new THREE.CanvasTexture(this.gauge);this.gtex.colorSpace=THREE.SRGBColorSpace;
    const gm=std({color:'#000',emissive:'#fff',emissiveMap:this.gtex,emissiveIntensity:1.1,roughness:.4});const gq=add(new THREE.PlaneGeometry(.26,.08),gm);gq.position.set(-st.x,dy+.150,dz-.070);gq.rotation.set(.12,Math.PI,0,'YXZ');add(new THREE.BoxGeometry(.285,.105,.018),M.dark).position.set(-st.x,dy+.148,dz-.058);
    for(const x of[-.0,.18,.36]){const v=add(new THREE.CylinderGeometry(.034,.034,.02,20).rotateX(Math.PI/2),M.chrome);v.position.set(x+.06,dy+.02,dz-.150);const v2=add(new THREE.CylinderGeometry(.027,.027,.024,20).rotateX(Math.PI/2),M.dark);v2.position.copy(v.position).add(new THREE.Vector3(0,0,-.002))}
    this.wheelG=new THREE.Group();this.wheelG.position.set(s.wheel.x,s.wheel.y,s.wheel.z);this.wheelG.rotation.x=-.42;this.body.add(this.wheelG);this.rimG=new THREE.Group();this.wheelG.add(this.rimG);
    add(new THREE.TorusGeometry(.172,.0155,12,48),M.soft,this.rimG);for(const a of[0,Math.PI,-Math.PI/2]){const q=add(new THREE.BoxGeometry(.15,.028,.012),M.chrome,this.rimG);q.position.set(Math.cos(a)*.09,Math.sin(a)*.09,.012);q.rotation.z=a}add(new THREE.CylinderGeometry(.045,.05,.03,24).rotateX(Math.PI/2),M.soft,this.rimG).position.z=.012;add(tube([[0,0,.02],[0,-.02,.30]],.022,8,false,3),M.dark,this.wheelG);
    // door mirrors
    for(const sd of[-1,1]){const mx=s.pit.w+(s.step?.24:.265),my=w.y0+(s.step?.22:.115),mz=w.z0-.26;add(iso((x,y,z)=>smax(ell(x-sd*mx,y-my,z-mz,.105,.062,.075),-(z-mz+.028),.012),[Math.min(sd*mx-.12,sd*mx+.12),my-.08,mz-.09],[sd*mx+.12,my+.08,mz+.09],.012),this.paint2=this.paint2||patch(new THREE.MeshPhysicalMaterial({color:o.color,metalness:.62,roughness:.36,clearcoat:1,clearcoatRoughness:.03,envMapIntensity:.92}),{key:'p2',mask:'0.'}));
      add(tube([[sd*(mx-.05),my-.03,mz],[sd*(s.pit.w+.10),w.y0-.02,mz+.03]],.013,6,false,4),M.dark);add(new THREE.CircleGeometry(1,24).scale(.088,.05,1).rotateY(Math.PI),M.chrome).position.set(sd*mx,my,mz-.030)}
    // lights
    const l=s.lamps.f;this.lampPos=[];for(const sd of[-1,1]){this.lampPos.push(new THREE.Vector3(sd*l[0],l[1],l[2]+.12));if(s===CARS.solstice)continue;const lens=add(new THREE.SphereGeometry(1,28,18).scale(l[3],l[4],l[5]),M.glass,this.body,false);lens.position.set(sd*l[0],l[1],l[2]);lens.renderOrder=7;
      const n=s===CARS.solstice?2:1;for(let i=0;i<n;i++){const r=n===2?l[4]*.62:l[3]*.86,b=add(new THREE.CircleGeometry(r,28),M.head);b.position.set(sd*(l[0]+(n===2?(i?.052:-.045):0)),l[1]-(n===2?.012:0),l[2]+(s.step?.03:.035)-(n===2&&i?.045:0));b.rotation.y=sd*.12}
      if(s!==CARS.solstice)add(new THREE.TorusGeometry(l[3]*1.02,.011,10,40),M.chrome).position.set(sd*l[0],l[1],l[2]+(s.step?.028:.03));
      }
    const lz=s.lamps.rz,ly=s.lamps.ry,R1=s.lamps.r==='twin'?[[.655,.070],[.475,.062]]:s.lamps.r==='single'?[[.56,.066]]:[[.70,.045],[.70,-1]];this.tailPos=[];
    for(const sd of[-1,1])for(const[x,r]of R1){if(r<0){const b=add(new THREE.CircleGeometry(.04,24).rotateY(Math.PI),M.tail);b.position.set(sd*x,ly-.13,lz-.012);continue}
      let z=lz;const f=bodyFn(s);for(let q=-s.tail[0]-.12;q<-s.tail[0]+.6;q+=.004)if(f(sd*x,ly,q)<0){z=q;break}
      const h=add(new THREE.CylinderGeometry(r*1.13,r*1.18,.05,32).rotateX(Math.PI/2),M.dark);h.position.set(sd*x,ly,z+.008);add(new THREE.TorusGeometry(r*1.10,.006,8,40),M.chrome).position.set(sd*x,ly,z-.018);
      const b=add(new THREE.CircleGeometry(r,32).rotateY(Math.PI),M.tail);b.position.set(sd*x,ly,z-.0195);this.tailPos.push(new THREE.Vector3(sd*x,ly,z-.05))}
    for(const sd of[-1,1]){const q=s.pit.z-s.pit.l*.42,hx=s.W(q)*(s.step?1:.985);add(new THREE.CapsuleGeometry(.0105,.12,4,10).rotateX(Math.PI/2),s.step?M.dark:M.chrome).position.set(sd*hx,s.step?.92:s===CARS.pippin?.80:.765,q+.30)}
    if(s===CARS.solstice)for(const sd of[-1,1])for(let i=0;i<3;i++)add(new THREE.CapsuleGeometry(.007,.085,3,8).rotateX(.35),M.chrome).position.set(sd*(s.W(.86)*.992),.655-.0*i,.90-i*.045);
    // plates, exhausts, grille
    this.plate=std({map:plateTex(o.plate),roughness:.4});const pr=add(new THREE.PlaneGeometry(.46,.10).rotateY(Math.PI),this.plate);pr.position.set(0,.505,-s.tail[0]+.032);if(s.step){pr.position.set(-.45,.62,-s.tail[0]-.012)}
    const grz=s.nose[0]-.13;for(let i=0;i<(s.step?9:5);i++){if(s.step){const b=add(new THREE.BoxGeometry(.022,s.grille[2]*1.9,.02),M.dark);b.position.set((i-4)*.085,s.grille[1],grz)}else add(tube([[-s.grille[0]*.95,0,-.03],[0,0,.02],[s.grille[0]*.95,0,-.03]].map(p=>[p[0],s.grille[1]+(i-2)*s.grille[2]*.36,grz+p[2]]),.0045,6,false,20),M.chrome)}
    this.exPos=(s.step?[-.52,.52]:s===CARS.solstice?[-.40,-.29,.29,.40]:[-.38,.38]).map(x=>new THREE.Vector3(x,s.step?.455:.262,-s.tail[0]+(s.step?-.10:.04)));
    if(s.step)for(const x of[-.52,.52])add(new THREE.CylinderGeometry(.046,.042,.34,20,1,false).rotateX(Math.PI/2),M.chrome).position.set(x,.455,-s.tail[0]+.08);
    if(!s.step)for(const x of s===CARS.solstice?[-.40,-.29,.29,.40]:[-.38,.38]){add(new THREE.CylinderGeometry(.040,.037,.16,24,1,true).rotateX(Math.PI/2),M.chrome).position.set(x,.262,-s.tail[0]+.13);add(new THREE.CylinderGeometry(.034,.034,.12,20).rotateX(Math.PI/2),M.dark).position.set(x,.262,-s.tail[0]+.14)}
    if(s===CARS.solstice)for(let i=-2;i<=2;i++)add(new THREE.BoxGeometry(.010,.085,.20),M.dark).position.set(i*.085,.235,-s.tail[0]+.17);
    if(s===CARS.pippin)for(const e of[1,-1])add(tube([[-.62,0,-.17],[-.42,0,-.03],[0,0,.03],[.42,0,-.03],[.62,0,-.17]].map(p=>[p[0],.40,e>0?s.nose[0]-.00+p[2]:-s.tail[0]-p[2]]),.022,10,false,40),M.chrome);
    if(s.step){ // roll bar, bumpers, spare wheel, winch
      add(tube([[-.70,1.05,-.42],[-.70,1.56,-.44],[-.60,1.66,-.44],[.60,1.66,-.44],[.70,1.56,-.44],[.70,1.05,-.42]],.030,10,false,80),M.dark);for(const x of[-.62,.62])add(tube([[x,1.63,-.44],[x*1.05,1.08,-1.45]],.024,8,false,10),M.dark);
      for(const[z,w2]of[[s.nose[0]+.075,.84],[-s.tail[0]-.05,.80]])add(iso((x,y,q)=>box(x,y-.585,q-z,w2,.075,.055,.02),[-w2-.03,.48,z-.09],[w2+.03,.69,z+.09],.022),M.dark);
      for(let i=0;i<4;i++){const b=add(new THREE.CylinderGeometry(.085,.075,.07,24).rotateX(Math.PI/2),M.dark);b.position.set(-.42+i*.28,1.70,.70);const c=add(new THREE.CircleGeometry(.072,24),M.head);c.position.set(-.42+i*.28,1.70,.738)}
      const sw=new THREE.Group();sw.position.set(.18,.98,-s.tail[0]-.16);sw.rotation.y=Math.PI/2;sw.scale.setScalar(.95);add(K.wheel.tyre,M.tyre,sw);add(K.wheel.barrel,M.rim,sw);add(K.wheel.face,M.rim,sw);this.body.add(sw)}
    // wheels: 0 front-left(+x), 1 front-right, 2 rear-left, 3 rear-right
    this.wheels=[];for(let i=0;i<4;i++){const sd=i%2?-1:1,h=new THREE.Group(),sp2=new THREE.Group();h.position.set(sd*s.wx,s.R,i<2?s.zf:s.zr);const f=new THREE.Group();f.rotation.y=sd<0?Math.PI:0;h.add(f);f.add(sp2);add(K.wheel.tyre,M.tyre,sp2);add(K.wheel.barrel,M.disc,sp2);add(K.wheel.face,M.rim,sp2);add(K.wheel.disc,M.disc,sp2);if(!s.step)add(K.wheel.cal,M.cal,f).rotation.x=i<2?0:Math.PI*0;this.g.add(h);this.wheels.push({h,spin:sp2,sd})}
    // soft contact shadow under the body
    const bw=s.wx*2+1.15,z1=s.nose[0]+.42,z0=-s.tail[0]-.42,bl=z1-z0,sc=canvas(128),sg=sc.getContext('2d'),im=sg.createImageData(128,128),ss=(a,b,x)=>{x=Math.min(1,Math.max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
    for(let j=0;j<128;j++)for(let i=0;i<128;i++){const x=((i+.5)/128-.5)*bw,z=z0+(j+.5)/128*bl,qx=Math.abs(x)-s.wx+.22,qz=Math.abs(z-(z0+z1)/2)-bl/2+.86,sd=Math.hypot(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-.42;let k=.86*ss(.36,-.34,sd);
      for(const wz of[s.zf,s.zr]){const d=Math.hypot(Math.max(Math.abs(Math.abs(x)-s.wx)-.07,0)/.17,Math.max(Math.abs(z-wz)-.06,0)/.24);k=1-(1-k)*(1-.93*ss(1,.12,d))}im.data[(j*128+i)*4+3]=k*255}
    sg.putImageData(im,0,0);const bt=new THREE.CanvasTexture(sc);bt.flipY=false;
    this.blob=new THREE.Mesh(new THREE.PlaneGeometry(bw,bl).rotateX(-Math.PI/2).translate(0,0,(z0+z1)/2),new THREE.MeshBasicMaterial({map:bt,color:0,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-12}));this.blob.renderOrder=5;this.blob.position.y=.03;this.g.add(this.blob);
    this.setTrim(o.trim);
  }
  setColor(c){this.opt.color=c;this.paint.color.set(c);this.paint2.color.set(c)}
  setTrim(c){this.opt.trim=c;this.mat.trim.color.set(c);this.paint.userData.uni.uTrim.value.set(c)}
  setStripe(on,c){this.paint.userData.uni.uStripe.value=on?1:0;if(c)this.paint.userData.uni.uStripeC.value.set(c)}
  setPlate(t){this.opt.plate=t;this.plate.map.dispose();this.plate.map=plateTex(t)}
  drawGauge(kmh,gear,rpm,time){const g=this.gauge.getContext('2d');g.fillStyle='#04070a';g.fillRect(0,0,512,160);g.fillStyle='#f4efe3';g.font='800 84px Overpass,Arial';g.textAlign='center';g.fillText(Math.round(kmh),256,96);g.font='600 24px Overpass,Arial';g.fillStyle='#b9b3a4';g.fillText('km/h',256,132);g.font='800 60px Overpass,Arial';g.fillStyle='#ffd200';g.fillText(gear,440,92);g.font='600 28px Overpass,Arial';g.fillStyle='#b9b3a4';g.fillText(time,72,86);
    g.fillStyle='#20303a';g.fillRect(24,146,464,8);g.fillStyle=rpm>.88?'#ff4a2c':'#f4efe3';g.fillRect(24,146,464*rpm,8);this.gtex.needsUpdate=true}
}
