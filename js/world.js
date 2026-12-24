// The map: heights, roads, farmland and where everything stands. Pure data, no rendering.
import {clamp,lerp,smooth,rng,hash2,noise,fbm,ridged} from './util.js';

export const SIZE=4096,HALF=2048,N=1024,CELL=4;
export const LAKE={x:250,z:-170,rx:350,rz:215};
export const PLACES={
  festival:{x:-985,z:560,name:'Festival Green'},village:{x:-560,z:-150,name:'Amberley Ford'},
  castle:{x:-430,z:-745,name:'Castle Ruin'},lighthouse:{x:-1335,z:-640,name:'West Light'},
  windmill:{x:400,z:590,name:'Hollow Mill'},lake:{x:-40,z:70,name:'Mirror Lake'},
  pass:{x:850,z:-900,name:'Kestrel Pass'},bay:{x:-1100,z:60,name:'Long Bay'},isle:{x:-1790,z:-170,name:'Gull Island'}};
export const coastBase=z=>-1310+noise(z*.0021,3.7)*330;
export const coastX=z=>coastBase(z)+noise(z*.007,8.1)*60;
/** How far out from the valley centre a point is, ignoring the open sea side. */
export const edgeOf=(x,z)=>Math.pow(Math.pow(Math.abs(z),4)+Math.pow(Math.max(x,0),4),.25)+noise(x*.0031+4,z*.0031)*230;
PLACES.lighthouse.x=coastX(-640)-4;
/** Alpine rim: high and jagged to the north and east, gentler downs to the south. */
export function peaks(x,z,e){
  const w=noise(x*.0011+9,z*.0011)*160,n=smooth(900,-500,z),s=smooth(1150,1980,e),far=smooth(1900,4300,e)*(1-smooth(6500,9500,e)*.6);
  const a=ridged((x+w)/1150+2.3,(z-w)/1150+7.1,6),b=ridged((x-w)/3300+11,(z+w)/3300+4,5);
  return Math.pow(s,1.25)*(50+Math.pow(a,1.7)*lerp(210,620,n))+far*Math.pow(b,1.5)*lerp(420,1250,n);
}

/** Land before any road is cut into it. */
export function natural(x,z){
  const d=x-coastX(z);
  const cliff=smooth(-.05,.35,noise(z*.0032,21.3));
  let h=lerp(-34,3.5,smooth(-260,20,d));
  h+=cliff*15*smooth(-6,38,d);
  const inland=smooth(0,520,d);
  const f=fbm(x/640+3,z/640+11,4)*.5+.5;
  h+=Math.pow(clamp(f),1.35)*52*inland;
  h+=fbm(x/170,z/170,3)*5.5*smooth(20,260,d);
  const edge=edgeOf(x,z);
  if(edge>1140&&d>-100)h+=peaks(x,z,edge)*smooth(-100,900,d);
  const cx=x+430,cz=z+745;h+=58*Math.exp(-(cx*cx+cz*cz)/(2*135*135));
  const wx=x-400,wz=z-590;h+=26*Math.exp(-(wx*wx+wz*wz)/(2*120*120));
  const e=Math.hypot((x-LAKE.x)/LAKE.rx,(z-LAKE.z)/LAKE.rz)+noise(x*.006,z*.006)*.22;
  h=lerp(3.2+Math.max(0,e-1)*14,h,smooth(1,2.1,e));
  h=lerp(-10,h,smooth(.55,1.02,e));
  const lx=x-PLACES.lighthouse.x,lz=z+640,lr=Math.hypot(lx,lz);h=lerp(Math.max(h,14),h,smooth(28,95,lr));
  // Gull Island
  const ir=Math.hypot(x-PLACES.isle.x,(z-PLACES.isle.z)*.86);if(ir<330){const q=ir+noise(x*.017+3,z*.017)*26;h=Math.max(h,lerp(-34,1.5,smooth(250,92,q))+10*smooth(88,18,q)+fbm(x/40,z/40,2)*1.6*smooth(90,50,q))}
  return h;
}

export const H=new Float32Array(N*N),RD=new Float32Array(N*N).fill(60);
export const mask=new Uint8Array(N*N*4),field=new Uint8Array(N*N*4);
export const roads=[];
export const lakeAt=(x,z)=>Math.hypot((x-LAKE.x)/LAKE.rx,(z-LAKE.z)/LAKE.rz)<1.35;

export function heightAt(x,z){
  const fx=clamp((x+HALF)/CELL,0,N-1.001),fz=clamp((z+HALF)/CELL,0,N-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*N+i;
  return (H[k]*(1-u)+H[k+1]*u)*(1-v)+(H[k+N]*(1-u)+H[k+N+1]*u)*v;
}
export function maskAt(x,z,c){const i=clamp(Math.round((x+HALF)/CELL),0,N-1),j=clamp(Math.round((z+HALF)/CELL),0,N-1);return mask[(j*N+i)*4+c]/255}
export function fieldAt(x,z,c){const i=clamp(Math.round((x+HALF)/CELL),0,N-1),j=clamp(Math.round((z+HALF)/CELL),0,N-1);return field[(j*N+i)*4+c]/255}
export function roadDist(x,z){const fx=clamp((x+HALF)/CELL,0,N-1.001),fz=clamp((z+HALF)/CELL,0,N-1.001),i=fx|0,j=fz|0,u=fx-i,v=fz-j,k=j*N+i;
  return (RD[k]*(1-u)+RD[k+1]*u)*(1-v)+(RD[k+N]*(1-u)+RD[k+N+1]*u)*v}

/* ---------- roads ---------- */
const STEP=3;
function spline(ctrl,closed){
  const n=ctrl.length,out=[],cr=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
  const g=i=>closed?ctrl[(i+n)%n]:ctrl[clamp(i,0,n-1)],raw=[];
  for(let i=0;i<(closed?n:n-1);i++)for(let k=0;k<60;k++){const t=k/60,a=g(i-1),b=g(i),c=g(i+1),d=g(i+2);raw.push([cr(a[0],b[0],c[0],d[0],t),cr(a[1],b[1],c[1],d[1],t)])}
  raw.push(closed?raw[0].slice():ctrl[n-1].slice());
  let L=0;for(let i=1;i<raw.length;i++)L+=Math.hypot(raw[i][0]-raw[i-1][0],raw[i][1]-raw[i-1][1]);
  const m=Math.round(L/STEP),ds=L/m;let acc=0,want=0;
  for(let i=1;i<raw.length&&out.length<m;i++){const a=raw[i-1],b=raw[i],s=Math.hypot(b[0]-a[0],b[1]-a[1]);
    while(acc+s>=want-1e-6&&out.length<m){const t=s?(want-acc)/s:0;out.push([lerp(a[0],b[0],t),lerp(a[1],b[1],t)]);want+=ds}acc+=s}
  if(!closed)out.push(ctrl[n-1].slice());
  return{p:out,ds,L};
}
function makeRoad(ctrl,closed,half,name,pins=[],profile=null){
  const {p,ds,L}=spline(ctrl,closed),n=p.length;
  const r={name,closed,half,n,ds,L,x:new Float32Array(n),z:new Float32Array(n),h:new Float32Array(n),tx:new Float32Array(n),tz:new Float32Array(n),k:new Float32Array(n)};
  const id=i=>closed?(i+n)%n:clamp(i,0,n-1);
  for(let i=0;i<n;i++){r.x[i]=p[i][0];r.z[i]=p[i][1];r.h[i]=Math.max(natural(p[i][0],p[i][1]),3.4)}
  for(let pass=0;pass<3;pass++){const s=r.h.slice(),w=13;for(let i=0;i<n;i++){let a=0,b=0;for(let k=-w;k<=w;k++){const q=1-Math.abs(k)/(w+1);a+=s[id(i+k)]*q;b+=q}r.h[i]=a/b}}
  // keep every climb drivable
  const g=.095*ds,up=r.h.slice(),dn=r.h.slice();for(let q=0;q<2;q++){for(let i=0;i<n;i++){const j=id(i-1);if(closed||i){up[i]=Math.max(up[i],up[j]-g);dn[i]=Math.min(dn[i],dn[j]+g)}}for(let i=n-1;i>=0;i--){const j=id(i+1);if(closed||i<n-1){up[i]=Math.max(up[i],up[j]-g);dn[i]=Math.min(dn[i],dn[j]+g)}}}
  for(let i=0;i<n;i++)r.h[i]=Math.max((up[i]+dn[i])/2,3.4);
  for(let q=0;q<2;q++){const s=r.h.slice();for(let i=0;i<n;i++){let a=0;for(let k=-5;k<=5;k++)a+=s[id(i+k)];r.h[i]=a/11}}
  if(profile){const S0=pins[0].h,S1=pins[1].h,g=.108*ds;for(let i=0;i<n;i++)r.h[i]=Math.min(S0+i*g,S1+(n-1-i)*g,profile);
    for(let q=0;q<4;q++){const s=r.h.slice();for(let i=1;i<n-1;i++){let a=0,b=0;for(let k=-14;k<=14;k++){if(i+k<0||i+k>=n)continue;a+=s[i+k];b++}r.h[i]=a/b}}r.h[0]=S0;r.h[n-1]=S1;pins=[]}
  for(const pin of pins){let bi=0,bd=1e9;for(let i=0;i<n;i++){const d=Math.hypot(r.x[i]-pin.x,r.z[i]-pin.z);if(d<bd){bd=d;bi=i}}
    const dh=pin.h-r.h[bi];for(let k=-60;k<=60;k++){const i=bi+k;if(!closed&&(i<0||i>=n))continue;r.h[id(i)]+=dh*smooth(60,2,Math.abs(k))}}
  // meet the older roads flush at every junction
  r.junc=new Uint8Array(n);const hold=new Uint8Array(n);for(const o of roads)for(let i=0;i<n;i++){let bd=1e9,bi=0;for(let k=0;k<o.n;k++){const d=(o.x[k]-r.x[i])**2+(o.z[k]-r.z[i])**2;if(d<bd){bd=d;bi=k}}bd=Math.sqrt(bd);if(bd<40){r.h[i]=lerp(r.h[i],o.h[bi],smooth(38,8,bd));if(bd<o.half+7)r.junc[i]=1;if(bd<9)hold[i]=1}}
  if(roads.length)for(let q=0;q<60;q++){const s=r.h.slice();for(let i=1;i<n-1;i++)if(!hold[i])r.h[i]=s[i]+clamp((s[i-1]+s[i+1])/2-s[i],-.5,.5)*(Math.abs(s[i+1]-s[i-1])/(2*ds)>.085||q<8?1:.2)}
  for(let i=0;i<n;i++){const a=id(i-1),b=id(i+1),dx=r.x[b]-r.x[a],dz=r.z[b]-r.z[a],l=Math.hypot(dx,dz)||1;r.tx[i]=dx/l;r.tz[i]=dz/l}
  for(let i=0;i<n;i++){const a=id(i-2),b=id(i+2);r.k[i]=(r.tx[a]*r.tz[b]-r.tz[a]*r.tx[b])/(4*ds)}
  r.idx=roads.length;roads.push(r);return r;
}
const GC=32,GN=SIZE/GC,grid=new Map();
const roadDistTo=(r,x,z)=>{let b=1e9;for(let i=0;i<r.n;i+=8){const d=(r.x[i]-x)**2+(r.z[i]-z)**2;if(d<b)b=d}return Math.sqrt(b)};
function indexRoads(){for(const r of roads)for(let i=0;i<(r.closed?r.n:r.n-1);i++){
  const a=clamp((r.x[i]-20+HALF)/GC|0,0,GN-1),b=clamp((r.x[i]+20+HALF)/GC|0,0,GN-1),c=clamp((r.z[i]-20+HALF)/GC|0,0,GN-1),d=clamp((r.z[i]+20+HALF)/GC|0,0,GN-1);
  for(let u=a;u<=b;u++)for(let v=c;v<=d;v++){const k=v*GN+u;let g=grid.get(k);if(!g)grid.set(k,g=[]);g.push(r.idx,i)}}}
/** Nearest road within ~16 m of a point. Lateral distance is positive to the left of travel. */
const Q={road:null,i:0,t:0,lat:0,dist:1e9,h:0,s:0,tx:0,tz:1};
export function roadQuery(x,z,out=Q){
  out.road=null;out.dist=1e9;if(x<-HALF||x>=HALF||z<-HALF||z>=HALF)return out;
  const g=grid.get(((z+HALF)/GC|0)*GN+((x+HALF)/GC|0));if(!g)return out;
  for(let q=0;q<g.length;q+=2){const r=roads[g[q]],i=g[q+1],j=(i+1)%r.n,ax=r.x[i],az=r.z[i],dx=r.x[j]-ax,dz=r.z[j]-az,l2=dx*dx+dz*dz;
    const t=clamp(((x-ax)*dx+(z-az)*dz)/l2),px=x-ax-dx*t,pz=z-az-dz*t,d=Math.hypot(px,pz)-(r.idx?0:.6);
    if(d<out.dist){const l=Math.sqrt(l2);out.dist=d;out.road=r;out.i=i;out.t=t;out.tx=dx/l;out.tz=dz/l;out.lat=(px*dz-pz*dx)/l;out.h=r.h[i]+(r.h[j]-r.h[i])*t;out.s=(i+t)*r.ds}}
  return out;
}
export function nearestRoad(x,z,only=null){let b={d:1e9,road:null,i:0};for(const r of only?[only]:roads)for(let i=0;i<r.n;i+=2){const d=Math.hypot(r.x[i]-x,r.z[i]-z);if(d<b.d)b={d,road:r,i}}return b}

/* ---------- the sea ---------- */
/** Swell: [length m, height m, heading, phase]. The shader in water.js draws exactly these, so the car floats on what you see. */
export const SWELL=[[61,.27,.16,0],[38,.155,-.46,1.7],[23.5,.085,.74,4.1],[14.2,.052,-.98,2.6],[8.6,.034,1.42,.9],[5.3,.021,-1.75,5.2]].map(([l,a,d,p])=>{const k=6.28318/l;return{l,a,x:Math.cos(d)*k,z:Math.sin(d)*k,w:Math.sqrt(9.81*k),p}});
export const swellScale=wind=>.50+wind*.75;
const WV={h:0,x:0,z:0,t:0,d:0};
/** Height, slope and rise of the water at a point. Waves flatten in the shallows and stay small on the lake. d is the depth. */
export function wave(x,z,t,wind=.5,out=WV){
  const bed=heightAt(x,z),lk=lakeAt(x,z),A=smooth(.25,7,-bed)*swellScale(wind)*(lk?.17:1);let h=0,sx=0,sz=0,st=0;
  if(A>0)for(const s of SWELL){const q=s.x*x+s.z*z-s.w*t+s.p,e=Math.exp(Math.sin(q)-1),g=2*s.a*e*Math.cos(q);h+=2*s.a*(e-.4658);sx+=g*s.x;sz+=g*s.z;st-=g*s.w}
  out.h=h*A;out.x=sx*A;out.z=sz*A;out.t=st*A;out.d=out.h-bed;return out;
}
/** Open water at this spot: 'sea', 'lake' or ''. A frozen lake is not water. */
export const waterAt=(x,z,ice,min=.0)=>heightAt(x,z)>-min?'':lakeAt(x,z)?(ice?'':'lake'):'sea';

/* ---------- ramps you can jump off ---------- */
export const ramps=[];
/** Height of the drivable surface and what it is made of. */
export const G={h:0,surf:'grass',road:null,lat:0,ramp:false};
const RQ={road:null,i:0,t:0,lat:0,dist:1e9,h:0,s:0,tx:0,tz:1};
/** y: how high the thing asking is. Ramps far above it are walls, not floor. */
export function ground(x,z,ice,y=1e9){
  let h=heightAt(x,z);const q=roadQuery(x,z,RQ);G.road=null;G.surf='grass';G.ramp=false;
  if(q.road){const w=q.road.half,a=Math.abs(q.lat);if(q.dist<w+3){const e=smooth(w+.7,w+3,a);h=lerp(q.h+.03,h,e);if(a<w+.5){G.surf='road';G.road=q.road;G.lat=q.lat}else G.surf='verge'}}
  if(h<.9&&G.surf==='grass')G.surf='sand';
  if(h<0&&ice&&lakeAt(x,z)){h=0;G.surf='ice'}
  for(const r of ramps){const dx=x-r.x,dz=z-r.z,f=dx*r.fx+dz*r.fz,s=dx*r.fz-dz*r.fx;if(Math.abs(s)<r.w/2&&f>0&&f<r.len){const q=r.y+r.hgt*Math.pow(f/r.len,1.35);if(q>h&&q<y+.45){h=q;G.surf='road';G.ramp=r;G.rs=r.hgt*1.35/r.len*Math.pow(f/r.len,.35)}}}
  G.h=h;return G;
}

/* ---------- build ---------- */
export const trees=[],walls=[],lamps=[],houses=[],posts=[],fences=[],boards=[],traps=[],vistas=[],colliders=[],gates=[];
// species: 0 oak, 1 birch, 2 maple, 3 cherry, 4 pine, 5 bush
export const SPECIES=['oak','birch','maple','cherry','pine','bush'];

export async function build(progress){
  await progress('Raising the hills',.04);
  for(let j=0;j<N;j++){const z=j*CELL-HALF;for(let i=0;i<N;i++)H[j*N+i]=natural(i*CELL-HALF,z)}
  await progress('Laying the roads',.1);
  const west=[];for(let z=760;z>-1000;z-=190)west.push([coastBase(z)+(z<-500&&z>-800?150:98),z]);
  const main=makeRoad([...west,[-930,-1130],[-660,-1040],[-420,-1000],[-200,-1140],[60,-1170],[330,-1290],[620,-1230],[860,-1370],[1130,-1320],[1240,-1090],[1070,-850],[1270,-590],[1330,-220],[1160,60],[1240,360],[1090,640],[1130,930],[850,1110],[560,980],[300,830],[-60,900],[-300,1110],[-620,1040],[-880,1130],[-1100,990]],true,4.7,'Coast Road');
  const pin=(x,z,r=main)=>{const q=nearestRoad(x,z,r);return{x:r.x[q.i],z:r.z[q.i],h:r.h[q.i]}};
  const a0=pin(-1200,-250),a1=pin(1160,60);
  const A=makeRoad([[a0.x,a0.z],[-1000,-245],[-850,-180],[-700,-130],[-560,-150],[-400,-110],[-230,20],[-40,110],[230,150],[480,95],[700,60],[930,95],[a1.x,a1.z]],false,3.9,'Lake Road',[a0,a1]);
  const b0=pin(60,-1170),b1=pin(-60,900),bx=pin(-190,45,A);
  makeRoad([[b0.x,b0.z],[90,-960],[-30,-760],[-60,-560],[-230,-390],[-270,-170],[bx.x,bx.z],[-120,270],[40,440],[60,640],[b1.x,b1.z]],false,3.9,'Mill Lane',[b0,b1,bx]);
  const c0=pin(740,-1290),c1=pin(1310,-330);
  const P=makeRoad([[c0.x,c0.z],[770,-1450],[900,-1555],[1110,-1520],[1310,-1470],[1425,-1530],[1400,-1650],[1200,-1690],[1010,-1735],[985,-1850],[1130,-1905],[1370,-1860],[1590,-1790],[1730,-1660],[1700,-1500],[1560,-1420],[1500,-1290],[1580,-1170],[1740,-1090],[1800,-960],[1700,-860],[1510,-900],[1400,-860],[1420,-745],[1580,-715],[1760,-690],[1810,-560],[1690,-470],[1530,-520],[1420,-430],[c1.x,c1.z]],false,4.3,'Eagle Pass',[c0,c1],352);
  indexRoads();
  // shape the mountainside around the pass road, blending between its zigzags
  {const D=new Float32Array(N*N).fill(1e9),W=new Float32Array(N*N),Y=new Float32Array(N*N),R=34;for(let i=0;i<P.n;i+=2){const ci=Math.round((P.x[i]+HALF)/CELL),cj=Math.round((P.z[i]+HALF)/CELL);
    for(let v=Math.max(0,cj-R);v<=Math.min(N-1,cj+R);v++)for(let u=Math.max(0,ci-R);u<=Math.min(N-1,ci+R);u++){const x=u*CELL-HALF-P.x[i],z=v*CELL-HALF-P.z[i],q=x*x+z*z;if(q>18000)continue;const k=v*N+u,w=1/(q*q+4000);W[k]+=w;Y[k]+=P.h[i]*w;if(q<D[k])D[k]=q}}
   for(let k=0;k<N*N;k++)if(W[k]>0){const d=Math.sqrt(D[k]),x=(k%N)*CELL-HALF,z=(k/N|0)*CELL-HALF,rough=fbm(x/60,z/60,3)*9*smooth(16,55,d);H[k]=lerp(Y[k]/W[k]+rough,H[k],Math.max(smooth(18,130,d),smooth(95,30,roadDistTo(main,x,z))))}}
  const RH=new Float32Array(N*N),RM=new Float32Array(N*N).fill(1e9);
  for(const r of roads)for(let i=0;i<(r.closed?r.n:r.n-1);i++){
    const j=(i+1)%r.n,ax=r.x[i],az=r.z[i],dx=r.x[j]-ax,dz=r.z[j]-az,l2=dx*dx+dz*dz,R=12,ci=Math.round((ax+HALF)/CELL),cj=Math.round((az+HALF)/CELL);
    for(let v=Math.max(0,cj-R);v<=Math.min(N-1,cj+R);v++)for(let u=Math.max(0,ci-R);u<=Math.min(N-1,ci+R);u++){
      const x=u*CELL-HALF,z=v*CELL-HALF,t=clamp(((x-ax)*dx+(z-az)*dz)/l2),d=Math.hypot(x-ax-dx*t,z-az-dz*t)+(4.7-r.half),k=v*N+u;if(d<10)RM[k]=Math.min(RM[k],r.h[i]+(r.h[j]-r.h[i])*t);
      if(d<RD[k]){RD[k]=d;RH[k]=r.h[i]+(r.h[j]-r.h[i])*t}}}
  for(let k=0;k<N*N;k++){const d=RD[k];if(d<47){const w=smooth(9,46,d);H[k]=lerp(RH[k]-.32*smooth(11,6,d),H[k],w);if(RM[k]<1e8)H[k]=Math.min(H[k],RM[k]-.3*smooth(11,6,d))}}
  // level ground for places that need it
  const flat=(x,z,r,y)=>{for(let v=0;v<N;v++)for(let u=Math.max(0,((x-r*1.8+HALF)/CELL)|0);u<Math.min(N,(x+r*1.8+HALF)/CELL);u++){const X=u*CELL-HALF,Z=v*CELL-HALF,d=Math.hypot(X-x,Z-z),k=v*N+u;if(d<r*1.8&&RD[k]>9)H[k]=lerp(y,H[k],Math.max(smooth(r,r*1.8,d),1-smooth(9,24,RD[k])))}};
  flat(PLACES.castle.x,PLACES.castle.z,34,heightAt(PLACES.castle.x,PLACES.castle.z)-2);
  const fq=nearestRoad(-1100,520,main);PLACES.festival.sx=main.x[fq.i]-main.tz[fq.i]*72;PLACES.festival.sz=main.z[fq.i]+main.tx[fq.i]*72;flat(PLACES.festival.sx,PLACES.festival.sz,46,main.h[fq.i]);
  PLACES.festival.x=main.x[fq.i];PLACES.festival.z=main.z[fq.i];PLACES.festival.i=fq.i;
  // pull-over viewpoints: a level pad beside the road, looking out to the west
  const spot=(name,rd,i,sd,off,r,look)=>{const x=rd.x[i]+rd.tz[i]*sd*off,z=rd.z[i]-rd.tx[i]*sd*off;if(r)flat(x,z,r,rd.h[i]);vistas.push({id:vistas.length,name,x,z,rd,i,sd,r:r||9,look,high:rd===P,found:false})};
  const near=(x,z,rd)=>nearestRoad(x,z,rd).i;
  spot('Long Bay',main,Math.round(.055*main.n),-1,14,10,[-1700,400]);spot('West Light',main,Math.round(.13*main.n),-1,14,10,[-1700,-700]);
  spot('Mirror Lake',roads[1],near(230,150,roads[1]),1,15,11,[250,-170]);spot('Hollow Mill',roads[2],near(60,640,roads[2]),1,15,10,[400,590]);
  spot('Ravens Ledge',P,near(985,-1850,P)-24,1,21,14,[-1500,-1500]);spot('Eagle Summit',P,near(1700,-1500,P)-14,-1,28,22,[-900,-300]);
  spot('Valley View',P,near(1500,-1290,P),-1,22,15,[-1000,-100]);spot('Falcon Ledge',P,near(1400,-860,P),-1,21,14,[-1300,0]);
  {const p=PLACES.isle,y=heightAt(p.x,p.z);flat(p.x,p.z,15,y);vistas.push({id:vistas.length,name:p.name,x:p.x,z:p.z,y,rd:null,i:0,sd:1,r:12,look:[p.x-500,p.z+60],high:false,isle:true,found:false})}
  PLACES.summit={x:vistas[5].x,z:vistas[5].z,name:'Eagle Summit'};PLACES.pass.x=P.x[840];PLACES.pass.z=P.z[840];PLACES.pass.name='Eagle Pass';
  await progress('Planting fields and forests',.16);
  // fields: jittered voronoi parcels
  const F=172,cellPt=(i,j)=>[(i+.5+(hash2(i,j)-.5)*.72)*F,(j+.5+(hash2(j+91,i-37)-.5)*.72)*F];
  const forest=(x,z)=>{const d=x-coastX(z);let f=smooth(.02,.34,fbm(x/430+40,z/430-12,3));const e=edgeOf(x,z);f=Math.max(f,smooth(1180,1480,e)*.85);
    f*=smooth(60,240,d);f*=smooth(70,150,Math.hypot(x+560,z+150));f*=smooth(40,90,Math.hypot(x+430,z+745));f*=smooth(60,130,Math.hypot(x-400,z-590));f*=smooth(110,210,Math.hypot(x-PLACES.festival.x,z-PLACES.festival.z));return f};
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){
    const x=i*CELL-HALF,z=j*CELL-HALF,k=j*N+i,h=H[k],hx=H[k+(i<N-1?1:0)]-h,hz=H[k+(j<N-1?N:0)]-h,sl=Math.hypot(hx,hz)/CELL;
    const gi=Math.floor(x/F),gj=Math.floor(z/F);let d1=1e9,d2=1e9,bi=0,bj=0;
    for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){const p=cellPt(gi+a,gj+b),d=Math.hypot(p[0]-x,p[1]-z);if(d<d1){d2=d1;d1=d;bi=gi+a;bj=gj+b}else if(d<d2)d2=d}
    const id=hash2(bi*7+3,bj*13+5),fo=forest(x,z)*smooth(.62,.38,sl)*smooth(1.2,3,h)*smooth(285,190,h+noise(x*.012,z*.012)*60);
    const farm=smooth(.3,.16,sl)*smooth(.35,.1,fo)*smooth(4,7,h)*smooth(1400,1220,edgeOf(x,z))*smooth(130,240,x-coastX(z));
    const e=(d2-d1)*.5,inside=smooth(3.5,7,e)*farm*smooth(10,14,RD[k]);
    field[k*4]=id<.24?255*inside:0;field[k*4+1]=id>.24&&id<.38?255*inside:0;field[k*4+2]=id>.38&&id<.52?255*inside:0;field[k*4+3]=255*smooth(3.4,1.4,e)*farm;
    mask[k*4]=clamp(RD[k]/60)*255;mask[k*4+1]=fo*255;mask[k*4+2]=0;mask[k*4+3]=clamp(sl)*255;
  }
  place();
  // soft tree shade baked into the ground
  for(const t of trees){if(t.sp===5)continue;const R=Math.ceil(t.s*4.6/CELL),ci=(t.x+HALF)/CELL,cj=(t.z+HALF)/CELL;
    for(let v=Math.floor(cj-R);v<=cj+R;v++)for(let u=Math.floor(ci-R);u<=ci+R;u++){if(u<0||v<0||u>=N||v>=N)continue;const d=Math.hypot(u-ci,v-cj)/R,k=(v*N+u)*4+2;mask[k]=Math.min(255,mask[k]+150*Math.max(0,1-d)*.8)}}
}

const TC=64,TN=SIZE/TC;export const treeGrid=new Map();
export const cellKey=(x,z)=>((z+HALF)/TC|0)*TN+((x+HALF)/TC|0);
function place(){
  const r=rng(77);
  const add=(x,z,sp,s,solid=true)=>{const y=heightAt(x,z);if(y<1.4)return;const t={x,y:y-.12,z,sp,v:r()<.5?0:1,s,rot:r()*6.283,r:r(),solid:solid&&sp!==5};trees.push(t)};
  const V=PLACES.village;
  // roadside: walls, avenues, lamps
  for(const rd of roads){let run=0,side=1,kind=0;
    for(let i=0;i<rd.n;i++){
      const zone=noise(i*.011+rd.idx*40,5.5),x=rd.x[i],z=rd.z[i],nx=rd.tz[i],nz=-rd.tx[i],vd=Math.hypot(x-V.x,z-V.z),fe=Math.hypot(x-PLACES.festival.x,z-PLACES.festival.z);
      const nearX=roads.some(o=>o!==rd&&(Math.hypot(x-o.x[0],z-o.z[0])<34||Math.hypot(x-o.x[o.n-1],z-o.z[o.n-1])<34))||(rd.idx&&(i<12||i>rd.n-12))||(rd.idx&&Math.hypot(x+190,z-45)<34);
      const mk=(sd,off)=>({x:x+nx*sd*off,z:z+nz*sd*off});
      if(!nearX&&fe>90){
        for(const sd of[-1,1]){if(vistas.some(v=>v.rd===rd&&Math.abs(v.i-i)*rd.ds<v.r+9&&v.sd===sd))continue;
          let wz=noise(i*.017+sd*9+rd.idx*17,sd*3.1);if(rd.idx===3){const q=mk(sd,26);wz=heightAt(q.x,q.z)<rd.h[i]-4.5?.5:0}
          const o=mk(sd,rd.half+2.6),y=heightAt(o.x,o.z);
          if(y>1.5&&wz>.12&&vd>60)walls.push({x:o.x,y,z:o.z,a:Math.atan2(rd.tx[i],rd.tz[i]),i,sd});
          else if(y>1.5&&wz<-.2&&vd>60)fences.push({x:o.x,y,z:o.z,a:Math.atan2(rd.tx[i],rd.tz[i])});
          // avenues of trees
          if(i%4===(sd>0?0:2)&&zone>.03&&vd>90&&fe>130&&(rd.idx!==3||rd.h[i]<230)){const q=mk(sd,rd.half+5.2+r()*2.4);
            const w=x-coastX(z);const sp=rd.idx===3?4:Math.hypot(x-LAKE.x,z-LAKE.z)<560?3:w<330?1:edgeOf(x,z)>1090&&r()<.5?4:zone>.24?2:r()<.5?0:2;
            if(roadDist(q.x,q.z)>rd.half+3)add(q.x,q.z,sp,.85+r()*.5)}
          if(i%9===4&&zone<-.08&&vd>70){const q=mk(sd,rd.half+4+r()*3);if(roadDist(q.x,q.z)>7)add(q.x,q.z,5,.7+r()*.8)}
        }
      }
      if(vd<150&&i%9===0&&rd.idx===1){const sd=i%18?1:-1,o=mk(sd,rd.half+1.3);lamps.push({x:o.x,y:heightAt(o.x,o.z),z:o.z,a:Math.atan2(-nx*sd,-nz*sd)})}
      if(i%14===0&&vd>150&&!nearX){for(const sd of[-1,1]){const o=mk(sd,rd.half+1.1);posts.push({x:o.x,y:heightAt(o.x,o.z),z:o.z,a:Math.atan2(rd.tx[i],rd.tz[i]),sd})}}
    }}
  // village houses along the lake road
  const A=roads[1],vi=nearestRoad(V.x,V.z,A).i;
  for(let k=-7;k<=7;k++)for(const sd of[-1,1]){const i=vi+k*6+(sd>0?2:0);if(i<0||i>=A.n)continue;if(k===0&&sd===1)continue;
    const off=A.half+8.2+r()*3,x=A.x[i]+A.tz[i]*sd*off,z=A.z[i]-A.tx[i]*sd*off,w=7+r()*4,d=6+r()*1.6,h=3.6+(r()<.55?2.6:0);
    houses.push({x,z,y:Math.min(heightAt(x-3,z-3),heightAt(x+3,z+3),heightAt(x+3,z-3),heightAt(x-3,z+3))-.3,a:Math.atan2(-A.tz[i]*sd,A.tx[i]*sd)+(r()-.5)*.08,w,d,h,roof:2.4+r()*1.2,tone:r(),kind:'house'})}
  {const i=vi,off=A.half+17,x=A.x[i]+A.tz[i]*off,z=A.z[i]-A.tx[i]*off;houses.push({x,z,y:heightAt(x,z)-.4,a:Math.atan2(-A.tz[i],A.tx[i]),w:9,d:17,h:6.5,roof:4.6,tone:.3,kind:'church'})}
  for(let q=0;q<9;q++){const a=r()*6.28,m=nearestRoad(Math.cos(a)*(500+r()*600),Math.sin(a)*(500+r()*500));const rd=m.road,i=m.i,sd=r()<.5?1:-1,off=rd.half+22+r()*14,x=rd.x[i]+rd.tz[i]*sd*off,z=rd.z[i]-rd.tx[i]*sd*off;
    if(heightAt(x,z)<4||roadDist(x,z)<16||maskAt(x,z,3)>.22||Math.hypot(x-V.x,z-V.z)<200)continue;houses.push({x,z,y:heightAt(x,z)-.7,a:Math.atan2(-rd.tz[i]*sd,rd.tx[i]*sd),w:11,d:7,h:4,roof:3.2,tone:r(),kind:'house'})}
  const clearOfHouses=(x,z)=>Math.hypot(x-PLACES.festival.sx,z-PLACES.festival.sz)>66&&!houses.some(h=>Math.hypot(h.x-x,h.z-z)<13)&&!vistas.some(v=>Math.hypot(v.x-x,v.z-z)<v.r+4||(Math.hypot(v.look[0]-x,v.look[1]-z)<Math.hypot(v.look[0]-v.x,v.look[1]-v.z)&&Math.hypot(v.x-x,v.z-z)<(v.high?70:42)));
  {const v=vistas[5],a=Math.atan2(v.look[0]-v.x,v.look[1]-v.z),x=v.x+Math.cos(a)*17,z=v.z-Math.sin(a)*17;houses.push({x,z,y:v.rd.h[v.i]-.4,a,w:13,d:8,h:3.4,roof:3.6,tone:.9,kind:'chalet'})}
  const e0=(x,z)=>x>560&&z<-280&&edgeOf(x,z)>1230;
  // forests
  for(let j=0;j<370;j++)for(let i=0;i<370;i++){
    const x=(i+r())*11-HALF+10,z=(j+r())*11-HALF+10;if(x>HALF-60||z>HALF-60)continue;
    const f=maskAt(x,z,1),rd=roadDist(x,z);if(rd<9.5)continue;
    if(r()<f*.62&&clearOfHouses(x,z)){const h=heightAt(x,z),e=edgeOf(x,z),zn=noise(x*.004+9,z*.004);
      const pine=smooth(70,150,h)+smooth(1150,1450,e)*.7+(zn>.2?.6:0);
      add(x,z,r()<pine?4:zn<-.2?1:r()<.62?0:2,.8+r()*.65);
      if(r()<.35)add(x+r()*5-2.5,z+r()*5-2.5,5,.6+r()*.9)}
    else if(e0(x,z)&&r()<.17&&maskAt(x,z,3)<.72&&heightAt(x,z)<270+r()*50&&clearOfHouses(x,z)){add(x,z,4,.55+r()*.75);if(r()<.3)add(x+r()*6-3,z+r()*6-3,5,.5+r()*.6)}
    else if(r()<.012&&clearOfHouses(x,z)&&rd>14&&maskAt(x,z,3)<.3)add(x,z,r()<.7?0:1,.9+r()*.6);
  }
  // Gull Island: a loose grove that leaves the middle and the western view open
  for(let q=0;q<420;q++){const a=r()*6.283,d=20+Math.sqrt(r())*62,p=PLACES.isle,x=p.x+Math.cos(a)*d,z=p.z+Math.sin(a)*d;if(heightAt(x,z)<2.2||(Math.cos(a)<-.55&&Math.abs(z-p.z-7)<26)||(Math.cos(a)>.75&&Math.abs(z-p.z)<9)||r()<.68)continue;const s=r();add(x,z,s<.45?4:s<.65?3:s<.8?1:5,.62+r()*.55)}
  // hedgerows on the parcel edges
  for(let k=0;k<N*N;k++)if(field[k*4+3]>150&&r()<.34){const x=(k%N)*CELL-HALF+r()*3-1.5,z=(k/N|0)*CELL-HALF+r()*3-1.5;if(roadDist(x,z)>10&&clearOfHouses(x,z)){add(x,z,5,.75+r()*.55);if(r()<.05)add(x,z,0,.7+r()*.4)}}
  // jump ramps: two hidden in the fields, the rest beside roads with a clear run in and a soft landing
  const ramp=(x,z,a,l,hg)=>ramps.push({x,z,y:heightAt(x,z)-.25,fx:Math.sin(a),fz:Math.cos(a),a,len:l,w:6,hgt:hg});
  ramp(640,-420,-.7,12,3);ramp(-740,420,1.9,12,2.8);
  {const bars=[...walls,...fences],c=[];for(const rd of roads.slice(0,3))for(let i=30;i<rd.n-34;i+=5)for(const sd of[-1,1]){
     const fx=rd.tx[i]*sd,fz=rd.tz[i]*sd,x=rd.x[i]+rd.tz[i]*sd*(rd.half+10),z=rd.z[i]-rd.tx[i]*sd*(rd.half+10),h0=heightAt(x,z);if(h0<3||Math.hypot(x-PLACES.festival.x,z-PLACES.festival.z)<150||Math.hypot(x-V.x,z-V.z)<190||vistas.some(v=>Math.hypot(v.x-x,v.z-z)<75))continue;
     let ok=true,cost=0,last=null;for(let d=-40;d<=75&&ok;d+=5){const px=x+fx*d,pz=z+fz*d,h=heightAt(px,pz);if(h<2||(d>=0&&roadDist(px,pz)<8.5)||(last!==null&&Math.abs(h-last)>.75)||(d>12&&h>h0+1.2)||houses.some(o=>Math.hypot(o.x-px,o.z-pz)<17))ok=false;cost+=Math.abs(h-h0)*.1;last=h}
     if(ok)for(const w of bars){const dx=w.x-x,dz=w.z-z,f=dx*fx+dz*fz;if(f>-42&&f<75&&Math.abs(dx*fz-dz*fx)<5.5){ok=false;break}}
     if(ok)c.push({x,z,a:Math.atan2(fx,fz),cost})}
   c.sort((a,b)=>a.cost-b.cost);for(const o of c){if(ramps.length>=8)break;if(ramps.every(q=>Math.hypot(q.x-o.x,q.z-o.z)>420))ramp(o.x,o.z,o.a,11,2.3)}}
  {const keep=trees.filter(t=>!ramps.some(q=>{const dx=t.x-q.x,dz=t.z-q.z,f=dx*q.fx+dz*q.fz;return f>-55&&f<q.len+75&&Math.abs(dx*q.fz-dz*q.fx)<6}));trees.length=0;for(const t of keep)trees.push(t)}
  // floating ramps, and the buoy slalom along Long Bay
  for(const[x,z,a]of[[coastX(330)-330,330,-1.9],[coastX(-60)-300,-60,-1.75],[coastX(-900)-300,-900,.25],[coastX(980)-280,980,3.0],[LAKE.x-105,LAKE.z+28,1.45]])ramps.push({x,z,y:-.42,fx:Math.sin(a),fz:Math.cos(a),a,len:15,w:8,hgt:3.1,sea:true});
  for(let i=0;i<10;i++){const z=700-i*62,x=coastX(500)-215+Math.sin(i*1.25)*30;gates.push({x,z,w:7.5})}gates.forEach((g,i)=>{const a=gates[Math.max(0,i-1)],b=gates[Math.min(gates.length-1,i+1)],l=Math.hypot(b.x-a.x,b.z-a.z);g.fx=(b.x-a.x)/l;g.fz=(b.z-a.z)/l});
  // a few things standing at the lakeside
  trees.forEach((t,i)=>{const k=cellKey(t.x,t.z);let g=treeGrid.get(k);if(!g)treeGrid.set(k,g=[]);g.push(i)});
  // game objects
  const main=roads[0];
  const at=(rd,f)=>clamp(Math.round(f*rd.n),0,rd.n-1);
  [[0,.035],[0,.2],[0,.43],[0,.7],[1,.72],[2,.24],[3,.60]].forEach(([q,f],id)=>{const rd=roads[q],i=at(rd,f);traps.push({id,rd,i,x:rd.x[i],z:rd.z[i],h:rd.h[i],best:0,name:['Long Bay straight','Lighthouse run','North road','South downs','Lakeside mile','Castle descent','Eagle descent'][id],stars:id>3?[130,170,220]:[160,220,290]})});
  for(let q=0;q<25;q++){const rd=roads[q%5===3?1:q%5===4?2:q%5===2?3:0],i=at(rd,((q*.6180339)%1)*.94+.03),sd=q%2?1:-1,off=rd.half+2.2+(q%3)*3.5,x=rd.x[i]+rd.tz[i]*sd*off,z=rd.z[i]-rd.tx[i]*sd*off;if(heightAt(x,z)<1.5)continue;boards.push({id:q,x,y:heightAt(x,z),z,a:Math.atan2(rd.tx[i],rd.tz[i]),hit:false})}
  // solid things
  for(const h of houses){const c=Math.cos(h.a),s=Math.sin(h.a),n=h.kind==='church'?3:2;for(let u=0;u<n;u++)for(let v=0;v<n;v++){const lx=((u+.5)/n-.5)*h.w,lz=((v+.5)/n-.5)*h.d;colliders.push({x:h.x+lx*c+lz*s,z:h.z-lx*s+lz*c,r:Math.max(h.w,h.d)/n*.56})}}
  colliders.push({x:PLACES.lighthouse.x,z:PLACES.lighthouse.z,r:5.5},{x:PLACES.windmill.x,z:PLACES.windmill.z,r:5});
}
