// The game itself: loads the world, runs physics, cameras, scoring, passengers' reactions and the clock.
import * as THREE from 'three';
import {U,makeNoise,makeRock} from './shaders.js';
import * as W from './world.js';
import {Sky,SEASONS,WEATHER} from './sky.js';
import {Terrain,uploadMaps,buildRoads} from './terrain.js';
import {Water} from './water.js';
import {Boat} from './boat.js';
import {Sea} from './sea.js';
import {Post} from './post.js';
import {Reflect,uRefK} from './reflect.js';
import {Nature,uFr,uRangeN} from './nature.js';
import {Props} from './props.js';
import {Car,CARS} from './car.js';
import {Bike} from './bike.js';
import {Rider} from './people.js';
import {Physics,Autopilot,TUNES,KITS,topSpeed} from './physics.js';
import {Traffic} from './traffic.js';
import {Effects} from './effects.js';
import {Audio} from './audio.js';
import * as Crew from './crew.js';
import {Chase,buildRoute,hm,GOALS,START,HOME,lasts} from './chase.js';
import {ChaseView} from './chaseview.js';
import {clamp,lerp,smooth,damp,wrapAngle} from './util.js';

const V3=THREE.Vector3,TAU=Math.PI*2,KEY='golden-hour-drive-v1';
/* Every way to watch the drive. `orbit` views swing round the car, `seat` views are bolted to it.
   orbit: [angle from behind, distance, height, aim height, aim ahead]  seat: fixed point, looking forwards or back */
export const VIEWS=[
  {id:'chase',name:'Chase',tag:'Behind the car',orbit:[0,5.7,1.75,.74,1.6],fov:57},
  {id:'close',name:'Close',tag:'Tucked in tight',orbit:[0,4.3,1.35,.67,1.6],fov:57},
  {id:'far',name:'Far',tag:'More of the road',orbit:[0,8.8,2.9,.9,3.5],fov:54},
  {id:'low',name:'Low',tag:'Down by the tarmac',orbit:[0,4.5,.12,.60,2.2],fov:62},
  {id:'bonnet',name:'Bonnet',tag:'Over the nose',seat:1,fov:64},
  {id:'bumper',name:'Bumper',tag:'Inches off the road',seat:1,fov:70},
  {id:'cockpit',name:'Driver',tag:'Hands on the wheel',seat:1,in:1,fov:70},
  {id:'passenger',name:'Passenger',tag:'Ride up front',seat:1,in:1,fov:70},
  {id:'back',name:'Back seat',tag:'Behind everyone',seat:1,in:1,fov:66},
  {id:'faces',name:'Faces',tag:'Everyone in the car',seat:1,in:1,fov:68},
  {id:'wheel',name:'Wheel',tag:'Beside the front wheel',seat:1,fov:64},
  {id:'side',name:'Side',tag:'Driving alongside',orbit:[Math.PI/2,5.4,.55,.42,.2],fov:46},
  {id:'front',name:'Front',tag:'Looking back at you',orbit:[Math.PI,6.0,.75,.55,.6],fov:46},
  {id:'drone',name:'Drone',tag:'High and behind',orbit:[0,17,9.5,-1.2,9],fov:52},
  {id:'top',name:'Overhead',tag:'Straight down',orbit:[0,5,27,0,3.5],fov:50},
  {id:'cine',name:'Cinematic',tag:'Changes by itself'}];
const ONBIKE={chase:['Chase','Behind the bike'],bonnet:['Tucked in','Low behind the screen'],bumper:['Front wheel','Inches off the road'],cockpit:['Rider','Hands on the bars'],passenger:['Passenger','Over your shoulder'],back:['Back seat','Behind you both'],faces:['Faces','Both of you'],wheel:['Low side','Beside the engine']};
/** What a view is called: bikes have bars and a pillion, not a bonnet and a back seat. */
export const viewText=(v,bike)=>bike&&ONBIKE[v.id]||[v.name,v.tag];
const VIEW=Object.fromEntries(VIEWS.map(v=>[v.id,v]));
export const TIMES={sunset:'Hold the sunset',flow:'Let time pass',freeze:'Freeze time'};
const defaults=()=>({car:'solstice',cars:{},crew:Crew.PRESETS.map(p=>({...p})),you:{...Crew.blank('person',3),name:'',hair:'short',top:Crew.TOPS[3],acc:'sunglasses'},season:'autumn',weather:'golden',timeMode:'sunset',time:19.15,seasonCycle:false,units:'kmh',quality:'auto',traffic:9,vol:{master:.9,engine:.7,music:.6,world:.8},station:'sundown',view:'chase',camDist:1,camFov:0,tune:'fast',nos:{kit:'race',color:'#3d7dff',endless:false},assist:1,voice:false,shake:1,xp:0,boards:[],vistas:[],traps:{},album:[],stats:{km:0,drift:0,air:0,top:0,chain:0},chase:{goal:21,best:0,won:0},seen:false});

export class Game{
  constructor(canvas){this.canvas=canvas;this.mode='load';this.h={};this.keys={};this.t=0;this.save=this.load0();this.look={x:0,y:0,t:9};this.touch={steer:0,throttle:0,brake:0,hand:0,boost:0};this.pad={};this.fps=60;this.scale=1;this.scaleT=0;this.auto=false;this.shake=0;this.sayQ=[];this.sayT=4;this.lastSaid={};this.hist=[];this.chain=null;this.buf=[];this.bufT=0;this.vista=null;this.vistaT=0}
  on(e,f){(this.h[e]=this.h[e]||[]).push(f)}
  emit(e,...a){for(const f of this.h[e]||[])f(...a)}
  load0(){const d=defaults();try{const s=JSON.parse(localStorage.getItem(KEY)||'null');if(s){for(const k in d)if(s[k]!==undefined)d[k]=typeof d[k]==='object'&&!Array.isArray(d[k])&&d[k]?{...d[k],...s[k]}:s[k];if(!CARS[d.car])d.car='solstice';if(!s.view&&s.cam)d.view=['chase','close','bonnet','cockpit','cine'][s.cam]||'chase';if(!VIEW[d.view])d.view='chase';if(!TUNES[d.tune])d.tune='fast';if(!KITS[d.nos.kit])d.nos.kit='race'}}catch{}return d}
  store(){clearTimeout(this.st);this.st=setTimeout(()=>{try{localStorage.setItem(KEY,JSON.stringify(this.save))}catch{try{this.save.album=this.save.album.slice(-6);localStorage.setItem(KEY,JSON.stringify(this.save))}catch{}}},400)}

  async boot(progress){
    const r=this.r=new THREE.WebGLRenderer({canvas:this.canvas,antialias:false,powerPreference:'high-performance'});r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFShadowMap;r.autoClear=false;
    this.canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();this.emit('lost')});
    const scene=this.scene=new THREE.Scene(),cam=this.cam=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.25,30000);cam.position.set(0,60,0);
    await W.build(progress);await progress('Painting the ground',.3);U.uNoise.value=makeNoise();U.uRock.value=makeRock();uploadMaps();
    await progress('Rolling in the clouds',.38);const s=this.save,sky=this.sky=new Sky(r,scene);sky.sunDir=U.uSunDir.value;sky.target=s.season;sky.season=SEASONS.map(q=>+(q===s.season));sky.weather=s.weather;sky.time=s.time;for(const k in sky.w)if(typeof WEATHER[s.weather][k]==='number')sky.w[k]=WEATHER[s.weather][k];
    await progress('Laying the tarmac',.46);this.ter=new Terrain(scene);buildRoads(scene);this.water=new Water(scene,sky,r);
    await progress('Growing the trees',.52);const m=this.mobile=matchMedia('(pointer:coarse)').matches;this.nature=new Nature(scene,r,s.quality==='low'||m?.6:s.quality==='medium'?.8:1);
    await progress('Building the village',.64);this.props=new Props(scene);for(const o of this.props.smash)if(o.im){o.m0=new THREE.Matrix4();o.im.getMatrixAt(o.i,o.m0)}for(const o of this.props.smash)if(o.kind==='board'&&s.boards.includes(o.board.id)){o.alive=false;o.g.visible=false}
    for(const t of W.traps)t.best=s.traps[t.id]||0;for(const v of W.vistas)v.found=s.vistas.includes(v.id);
    this.cg=new Map();for(const c of W.colliders){const k=(c.x+2048>>5)*512+(c.z+2048>>5);for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const q=k+i*512+j;let g=this.cg.get(q);if(!g)this.cg.set(q,g=[]);g.push(c)}}
    await progress('Waking the car up',.74);this.fx=new Effects(scene);this.sealife=new Sea(scene,this.props);this.chase=new Chase(buildRoute());this.cv=new ChaseView(scene,this.props,this.chase);this.traffic=new Traffic(this.props,s.traffic);this.ap=new Autopilot();this.audio=new Audio();Object.assign(this.audio.vol,s.vol);this.audio.station=s.station;this.props.onBoom=b=>this.audio.boom(Math.hypot(b.x-cam.position.x,b.y-cam.position.y,b.z-cam.position.z));
    this.carObj={};this.setCar(s.car);await progress('Picking everyone up',.86);this.setCrew();
    this.post=new Post(r);this.ref=new Reflect(r,scene,256);this.fr=new THREE.Frustum();this.PM=new THREE.Matrix4();this.toVista(2);this.setMode('title');
    await progress('Waiting for the light',.94);this.camTitle(0);sky.update(0,cam,cam.position,0);sky.flush();this.resize();this.frame(.016);this.frame(.016);await progress('Ready',1);
  }
  /** One side of the live reflection cube, seen from the car: hills, road, sky and every tree as a card. */
  reflections(){const R=uRangeN.value,a=R.x,b=R.y,k=this.sky.mesh.position,s=k.clone();this.ref.step(this.ph.p,(p,f)=>{this.ter.update(p,f);k.copy(p);this.sky.mesh.updateMatrixWorld()});k.copy(s);this.sky.mesh.updateMatrixWorld();R.set(a,b)}
  resize(){
    const Q=this.save.quality,max={auto:1.4,low:.75,medium:1,high:1.5,ultra:2}[Q],dpr=Math.min(devicePixelRatio||1,max)*(Q==='low'?.85:1)*(Q==='auto'?this.scale:1),w=innerWidth,h=innerHeight;this.post.samples=0;this.post.fx.ao=Q!=='low'&&!(Q==='auto'&&this.scale<.62)?1:0;this.post.fx.ssr=this.post.fx.ao;this.refOn=Q!=='low'&&!(Q==='auto'&&this.scale<.75);
    if(this.pw!==w*dpr||this.ph0!==h){this.pw=w*dpr;this.ph0=h;this.r.setPixelRatio(dpr);this.r.setSize(w,h,false);this.cam.aspect=w/h;this.cam.updateProjectionMatrix()}this.post.resize(w*dpr,h*dpr);
  }
  adapt(dt){ // steer the render size towards a smooth frame rate, and undo a cut that didn't help
    this.fps=lerp(this.fps,1/Math.max(dt,.001),.04);if(this.save.quality!=='auto')return;this.scaleT+=dt;const f=this.fps;
    if(this.trial&&this.scaleT>2){if(f<this.trial.f*1.10){this.scale=this.trial.s;this.hold=this.t+25}this.trial=null;this.scaleT=0;return}
    if(this.scaleT<2.5||this.t<6)return;this.scaleT=0;
    if(f<51&&this.scale>.5&&this.t>(this.hold||0)){this.trial={s:this.scale,f};this.scale=Math.max(.5,this.scale*(f<36?.74:.86));this.top=this.scale;this.topT=this.t}
    else if(f>57.5&&this.scale<1&&(this.t-(this.topT||0)>45||this.scale*1.1<=(this.top||1)))this.scale=Math.min(1,this.scale*1.1);
  }

  /* ---------- car and crew ---------- */
  opts(id=this.save.car){const c=CARS[id];return{color:c.color,trim:c.trim,stripe:0,stripeColor:'#f4f1e8',plate:'G0LDEN',...(this.save.cars[id]||{})}}
  setCar(id){
    if(this.car)this.scene.remove(this.car.g);const o=this.opts(id);let c=this.carObj[id];if(!c){c=this.carObj[id]=CARS[id].bike?new Bike(id,o):new Car(id,o);c.boat=new Boat(c)}this.car=c;this.save.car=id;c.setColor(o.color);c.setTrim(o.trim);c.setStripe(o.stripe,o.stripeColor);if(c.opt.plate!==o.plate)c.setPlate(o.plate);this.scene.add(c.g);
    if(!this.ph)this.ph=new Physics(c.spec);else{const y=this.ph.yaw,x=this.ph.p.x,z=this.ph.p.z;this.ph.setSpec(c.spec);this.ph.place(x,z,y)}this.setTune();this.audio.engine(id);if(this.riders)this.setCrew();this.store();
  }
  setTune(){const n=this.save.nos;this.ph.setTune(TUNES[this.save.tune],KITS[n.kit],n.endless);this.flame=new THREE.Color(n.color).toArray();if(n.endless)this.ph.nitro=1;if(this.chase?.on)this.chase.fit(this.ph.s,this.ph.tune);this.store()}
  top(id=this.save.car,nos){return topSpeed(CARS[id],TUNES[this.save.tune],nos?KITS[this.save.nos.kit]:KITS.off)}
  paint(o){const id=this.save.car;this.save.cars[id]={...this.opts(id),...o};const q=this.opts(id),c=this.car;if(o.color){c.setColor(q.color);if(c.bike)this.riders[0]?.r.shell?.color.set(q.color)}if(o.trim)c.setTrim(q.trim);if('stripe'in o||o.stripeColor)c.setStripe(q.stripe,q.stripeColor);if(o.plate!==undefined)c.setPlate(q.plate||' ');this.store()}
  setCrew(){
    for(const r of this.riders||[]){r.r.g.parent?.remove(r.r.g);r.r.g.traverse(m=>{if(m.isMesh)m.material.dispose?.()})}this.riders=[];const c=this.car,add=(o,i,role)=>{const q=c.seats[i],r=new Rider(o,role,q.ride?{...q.ride,color:i?'#ece6d8':c.opt.color}:null);r.g.position.set(q.x,q.y,q.z);r.g.scale.setScalar(q.k);c.body.add(r.g);this.riders.push({r,q,o,i})};
    add(this.save.you,0,'driver');this.crew.slice(0,3).forEach((o,i)=>add(o,i+1,'passenger'));this.store();
  }
  /** Who is actually aboard: a bike has room for one behind you. */
  get crew(){return this.car?.bike?this.save.crew.slice(0,1):this.save.crew}

  /* ---------- placing the car ---------- */
  reset(msg=true){if(this.chase.on){if(!this.fin)this.chaseReset();return}const n=W.nearestRoad(this.ph.p.x,this.ph.p.z),f=this.ph.fwd,d=f.x*n.road.tx[n.i]+f.z*n.road.tz[n.i]>=0?1:-1;this.ph.onRoad(n.road,n.i,d,1);this.after();if(msg)this.emit('toast','Back on the road')}
  after(){this.buf.length=0;this.fx.last=[null,null,null,null];this.flood=0;this.camYaw=this.ph.yaw;this.cp=null;this.loseChain(true);this.ph.events.length=0}
  toVista(i){this.endChase();let v=W.vistas[i];if(!v.rd)v=W.vistas[i=2];this.ph.place(v.x,v.z,Math.atan2(v.rd.x[v.i]-v.x,v.rd.z[v.i]-v.z)+.55);this.after();this.vistaSkip=v}
  travel(kind,i){this.endChase();this.traffic.clear();if(kind==='beach'){const z=90,x=W.coastX(z)+34;this.ph.place(x,z,-Math.PI/2);this.push=13}else if(kind==='vista'&&!W.vistas[i].rd){const v=W.vistas[i];this.ph.place(v.x+190,v.z,-Math.PI/2);this.push=8}else if(kind==='vista'){const v=W.vistas[i],r=v.rd,k=clamp(v.i-Math.round(95/r.ds)*(v.sd>0?1:-1),4,r.n-5);this.ph.onRoad(r,k,v.sd>0?1:-1,1)}else{const p=W.PLACES[i],n=W.nearestRoad(p.x,p.z);this.ph.onRoad(n.road,n.i,1,1)}this.after();for(const c of this.traffic.c)if(Math.random()<.5)this.traffic.spawn(c,this.ph.p,this.ph.yaw,true);this.jump=true}
  setMode(m){const p=this.mode;this.mode=m;if(m==='drive'&&this.push){this.ph.v.copy(this.ph.fwd).multiplyScalar(this.push)}if(m==='drive'&&p==='title'){if(!this.push)this.ph.v.set(0,0,0);this.camYaw=this.ph.yaw;this.cp=null;this.say(this.pickP(),'start',true);for(const c of this.traffic.c)this.traffic.spawn(c,this.ph.p,this.ph.yaw,true)}if(m==='drive')this.push=0;this.emit('mode',m,p)}

  /* ---------- input ---------- */
  input(dt){
    const k=this.keys,g=[...(navigator.getGamepads?.()||[])].find(q=>q&&q.connected&&q.mapping==='standard'),d=x=>Math.abs(x)<.12?0:(x-Math.sign(x)*.12)/.88,b=i=>g?.buttons[i]?.value||0,T=this.touch;
    let st=(k.KeyA||k.ArrowLeft?1:0)-(k.KeyD||k.ArrowRight?1:0);const sp=this.ph.speed,rate=st?(Math.sign(st)!==Math.sign(this.ks||0)&&this.ks?9:lerp(4.6,2.6,clamp(sp/55))):6;this.ks=(this.ks||0)+clamp(st-(this.ks||0),-rate*dt,rate*dt);
    let steer=this.ks;if(g){const a=-d(g.axes[0]);if(Math.abs(a)>Math.abs(steer))steer=Math.sign(a)*Math.pow(Math.abs(a),1.4);this.look.x+=d(g.axes[2])*dt*2.6;this.look.y+=d(g.axes[3])*dt*1.6;if(Math.hypot(d(g.axes[2]),d(g.axes[3]))>.05)this.look.t=0;const now={A:b(0),B:b(1),X:b(2),Y:b(3),LB:b(4),RB:b(5),back:b(8),start:b(9),up:b(12),down:b(13),left:b(14),right:b(15)};for(const q in now)if(now[q]>.5&&!((this.pad[q]||0)>.5))this.emit('pad',q);this.pad=now}
    if(T.steer)steer=T.steer;const i={throttle:clamp((k.KeyW||k.ArrowUp?1:0)+b(7)+T.throttle),brake:clamp((k.KeyS||k.ArrowDown?1:0)+b(6)+T.brake),steer:clamp(steer,-1,1),hand:k.Space||b(0)>.5||T.hand?1:0,boost:k.ShiftLeft||k.ShiftRight||k.KeyN||b(2)>.5||b(5)>.5||T.boost?1:0,rewind:!!(k.KeyR||b(3)>.5||T.rewind)};return i;
  }

  /* ---------- the loop ---------- */
  frame(dt){
    this.t+=dt;this.dtNow=dt;const m=this.mode,ph=this.ph,sky=this.sky,s=this.save,cam=this.cam;let inp={throttle:0,brake:0,steer:0,hand:0,boost:0};const live=m==='drive';
    const env=this.env={wet:U.uWet.value,snow:U.uSnow.value,night:sky.night,rain:sky.rainFall||0,season:sky.season.indexOf(Math.max(...sky.season))};
    // snow lies on the high pass whatever the season
    const alt=smooth(U.uSnowLine.value+20,U.uSnowLine.value+110,ph.p.y)*.55;ph.snow=Math.max(env.snow,alt);ph.wet=env.wet;ph.ice=U.uIce.value>.5;ph.assist=s.assist;env.snow=ph.snow;
    ph.wt=U.uTime.value;ph.wind=U.uWind.value;
    if(live){
      const raw=this.input(dt);if(raw.rewind&&!this.fin&&this.buf.length>2)this.rewind(dt);else{if(this.rw){this.rw=false;this.fx.last=[null,null,null,null];this.emit('rewind',false)}
        if(this.auto){if(this.t-this.autoAt>.7&&(Math.abs(raw.steer)>.3||raw.brake>.3||raw.hand)){this.setAuto(false)}else{inp=this.chase.on?this.chase.drive(ph,this.chase.pace()*1.22,lerp(5,3,ph.snow)):this.ap.drive(ph,dt,this.vista?0:lerp(23,17,ph.snow));if(raw.throttle>.3)inp.throttle=Math.max(inp.throttle,raw.throttle*.8);if(raw.boost){this.setAuto(false)}}}
        if(!this.auto)inp=raw;if(this.vista&&(raw.throttle>.2||raw.brake>.2||Math.abs(raw.steer)>.4))this.endVista();if(this.vista)inp={throttle:0,brake:0,steer:0,hand:1,boost:0};if(this.fin)inp=this.chase.drive(ph,ph.boat>.5?9:7,3.4);
        ph.step(dt,inp);this.collide(dt);this.score(dt);if(this.chase.on)this.chaseStep(dt,inp);this.bufT+=dt;if(this.bufT>1/30){this.bufT=0;this.buf.push(ph.state());if(this.buf.length>420)this.buf.shift()}}
    }else if(m==='title'||m==='photo'&&false)ph.step(dt,{throttle:0,brake:0,steer:0,hand:1,boost:0});
    this.inp=inp;if(m!=='photo'){this.world(dt,live)}this.pose(m==='photo'?0:dt,inp);
    if(m==='photo')this.camPhoto(dt);else if(m==='title')this.camTitle(dt);else if(m==='menu')this.camMenu(dt);else if(this.vista)this.camVista(dt);else if(this.fin)this.camChase(dt);else this.camDrive(dt);
    // clock
    let flow=0;if(m!=='photo'){if(s.timeMode==='flow')flow=1/60;else if(s.timeMode==='sunset'){const want=19.42+Math.sin(this.t*.012)*.34;let e=wrapAngle((want-sky.time)/24*TAU)/TAU*24;flow=clamp(e*.25,-.9,.9);if(Math.abs(e)<.01)flow=0}if(this.scrub){flow=this.scrub*2.2}if(this.chase.on){flow=0;sky.time=sky.timeAt(this.fin?this.fin.e:this.chase.elev)}}
    if(s.seasonCycle&&live&&!this.chase.on){this.scT=(this.scT||0)+dt;if(this.scT>300){this.scT=0;this.setSeason(SEASONS[(SEASONS.indexOf(sky.target)+1)%4])}}
    const f=new V3(0,0,-1).applyQuaternion(cam.quaternion);f.y=0;f.normalize().multiplyScalar(this.sky.span*.55).add(ph.p.distanceTo(cam.position)<60?ph.p:cam.position);
    cam.updateMatrixWorld();if(this.jump){this.jump=false;sky.update(0,cam,f,0)}const T0=U.uTime.value;sky.update(dt,cam,f,flow);if(m==='photo'||!live&&m!=='title'&&ph.afloat>.05)U.uTime.value=T0;if(flow)s.time=sky.time;
    this.PM.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);this.fr.setFromProjectionMatrix(this.PM);U.uCar.value.copy(m==='photo'?cam.position:ph.p);
    if(this.refOn&&m!=='photo'&&this.t>.5)this.reflections();else if(!this.refOn)uRefK.value=0;uFr.value=1+this.post.fi;this.post.carNow.copy(this.car.g.matrixWorld);this.post.opt.wet=U.uWet.value*(1-Math.min(1,this.env.snow*2));this.post.opt.up=ph.grounded>2?ph.up:null;{const c=cam.position;const L=W.LAKE,near=ph.boat>.02||c.x-W.coastX(clamp(c.z,-2000,2000))<110||Math.hypot((c.x-L.x)/L.rx,(c.z-L.z)/L.rz)<1.35;this.wr=damp(this.wr||0,near?1:0,3,dt);this.post.opt.water=this.wr<.02?0:this.wr}this.post.opt.flare=this.inside?.5:1;
    this.water.rain=this.env.rain;this.water.update(m==='photo'?0:dt,cam.position,ph.p,ph.afloat>.02||W.heightAt(ph.p.x,ph.p.z)<5,ph.boat>.02?{m:this.car.g.matrixWorld,h:this.car.boat.h,k:ph.boat}:null);
    this.ter.update(cam.position,this.fr);this.nature.update(dt,cam,sky,ph.p,ph.v);this.props.update(m==='photo'?0:dt,cam);this.sealife.update(m==='photo'||!live&&m!=='title'?0:dt,ph,this);this.cv.update(live&&!this.rw?dt:0,ph,this);this.fx.update(m==='photo'?0:dt);this.lights();
    const o=this.post.opt;o.rewind=damp(o.rewind,this.rw?1:0,10,dt);if(m!=='photo'){o.dof=damp(o.dof,this.dofW||0,3,dt);o.focus=this.dofF||8;o.aperture=.9;o.blur=1;o.boost=this.vista||this.fin||m!=='drive'?0:ph.nb*Math.min(1,.35+this.save.shake*.65)}
    this.resize();this.post.render(this.scene,cam,sky,dt,this.t);this.sound(dt,inp);this.adapt(dt);this.emit('frame',dt);
  }
  world(dt,live){
    const ph=this.ph;if(live&&!this.rw)this.traffic.update(dt,ph,(k,v,c)=>{if(k==='near'){this.skill('Near miss',150+v*4|0);ph.fill(.18);const s=Math.sign((c.x-ph.p.x)*ph.left.x+(c.z-ph.p.z)*ph.left.z);this.audio.whoosh(-s*.8);this.react('near',.35)}else this.impact(v,.7)});
    if(live){this.fx.wheels(ph,dt,this.env);if(!this.rw)this.car.boat.trail(ph,dt,this.fx,this.water)}this.rfT=(this.rfT||0)+dt;if(this.rfT>3){this.rfT=0;this.props.restoreFar(ph.p.x,ph.p.z)}if(live)this.talk(dt);
  }
  pose(dt,inp){
    const ph=this.ph,c=this.car,s=c.spec,q=ph.q;c.g.position.copy(ph.p).addScaledVector(ph.up,-ph.com);c.g.quaternion.copy(q);this.vib=(this.vib||0)+dt*(20+ph.rpm*60);
    if(c.bike)c.ride(ph,dt,inp,this.vib);else{c.body.rotation.set(-ph.gz*.012,0,ph.gx*.022+Math.sin(this.vib)*.0006*(1+inp.throttle));c.body.position.y=0;
    for(let i=0;i<4;i++){const w=ph.wheels[i],h=c.wheels[i];h.h.position.y=s.R+clamp(w.c-.105,-.11,.13);if(i<2)h.h.rotation.y=ph.steer;h.spin.rotation.x=w.rot*h.sd}}
    c.boat.pose(ph.boat,ph,dt,this.env.night);
    c.rimG.rotation.z=-lerp(ph.steer*4.2,ph.st*1.5,ph.boat);const wantH=this.headOn??(this.env.night>.22||this.env.rain>.5||WEATHER[this.sky.weather].fog>4);this.hl=damp(this.hl||0,wantH?1:0,8,dt||.016);
    c.mat.tail.emissiveIntensity=.04+this.hl*1.1+(inp.brake>.05||inp.hand&&this.mode==='drive'?5.5:0);c.mat.head.emissiveIntensity=(c.spec.drl||.05)+this.hl*7;c.mat.rev.emissiveIntensity=ph.rev?3:0;if(c.paint.userData.uni?.uHead)c.paint.userData.uni.uHead.value=this.hl*7;
    c.blob.visible=ph.grounded>1;if((this.gt=(this.gt||0)+dt)>.1&&this.inside){this.gt=0;c.drawGauge(this.kmh(),this.gearName(),ph.rpm,this.clock())}
    const sun=U.uSunDir.value,rel=wrapAngle(Math.atan2(sun.x,sun.z)-ph.yaw),w=s.wheel,sp=ph.speed,rough=clamp(sp/25)*(ph.wheels[0].surf==='road'?.25:1);
    for(const{r,q:t,i}of this.riders)r.update(dt,{hold:c.bike?c.hold.map(q=>new V3(q.x-t.x,q.y-t.y,q.z-t.z)):null,sit:c.bike?lerp(1,.62,ph.boat):1,gx:ph.gx,gz:ph.gz,steer:ph.steer*1.6,speed:sp,rough,toDriver:i===1?-1:i===2?-.5:.4,toSun:clamp(rel,-1.2,1.2),joy:.45+.4*smooth(12,40,sp)+(this.sky.elev<9&&this.sky.elev>-4?.25:0),beat:this.audio.station!=='off'&&this.audio.ok?Math.max(0,Math.sin(this.t*TAU*(this.audio.song?.bpm||90)/60/2))**2:0,wheel:{x:(w.x-t.x)/t.k,y:(w.y-t.y)/t.k,z:(w.z-t.z)/t.k},winter:this.env.snow>.5&&this.sky.season[3]>.5,door:t.x>0?1:-1,elbow:i===1||i===0&&false});
    const photo=this.mode==='photo';for(const{r,i}of this.riders){const me=!photo&&(i===0&&this.camName==='cockpit'||i===1&&this.camName==='passenger');const tuck=c.bike&&!photo&&i===0&&(this.camName==='cockpit'||this.camName==='bonnet');if(r.o.kind==='person'){r.head.visible=!me&&!tuck;if(r.trunk)for(const m of r.trunk)m.visible=!tuck}else r.g.visible=!me&&!tuck}
  }
  lights(){
    const c=this.car,g=c.g,n=this.hl||0,s=this.fx.spot;g.updateMatrixWorld();const f=new V3(0,-.052,1).applyQuaternion(this.ph.q),p=new V3(0,c.lampPos[0].y+.25,c.lampPos[0].z+.1).applyMatrix4(g.matrixWorld);s.position.copy(p);s.target.position.copy(p).addScaledVector(f,30);s.target.updateMatrixWorld();s.intensity=n*lerp(18,310,this.env.night);
    const F=this.ph.fwd,B=F.clone().negate(),L=[];if(n>.05)for(const q of c.lampPos)L.push([q.clone().applyMatrix4(g.matrixWorld),F,[5,4.4,3.3],n*(.25+this.env.night)]);const br=this.inp?.brake>.05||this.inp?.hand&&this.mode==='drive';if(n>.05||br)for(const q of c.tailPos)L.push([q.clone().applyMatrix4(g.matrixWorld),B,[2.4,.16,.05],(br?.8:.2)*(.3+this.env.night)]);this.fx.flares(L,this.cam);
    const nb=this.ph.nb;if(nb>.02||this.fx.ribbon.visible||this.fx.fire.visible){const w=v=>v.clone().applyMatrix4(g.matrixWorld),T=c.tailPos,ex=c.exPos.map(w);this.fx.burn(ex,T.length?[w(T[0]),w(T[T.length>2?2:1])]:[],B,this.ph.up,nb,this.flame,this.env.night,this.cam,this.mode==='drive'&&!this.rw?this.dtNow:0);const h=ex.reduce((a,p)=>a.add(p),new V3()).multiplyScalar(1/ex.length).addScaledVector(B,.9),d=h.distanceTo(this.cam.position);h.project(this.cam);this.post.opt.haze=h.z<1&&d>1.2?[h.x*.5+.5,h.y*.5+.5,nb,Math.min(.5,1.1/d)]:null}else this.post.opt.haze=null;
  }
  sound(dt,inp){const ph=this.ph,p=ph.p,cx=W.coastX(clamp(p.z,-2000,2000));if(!this.audio.ok){ph.events.length=0;return}let sh=false;for(const e of ph.events){if(e==='shift')sh=true;else if(e==='nitro'){this.audio.nitro(true);this.shake=Math.max(this.shake,.55);this.react('nitro',.55)}else if(e==='nitroEnd')this.audio.nitro(false);else if(e[0]==='thud'){this.audio.thud(e[1]);this.shake=Math.max(this.shake,e[1]*.05)}}ph.events.length=0;
    this.audio.update(dt,{rpm:this.mode==='title'?.14:ph.rpm,throttle:this.mode==='drive'?inp.throttle:0,speed:ph.speed,slip:Math.max(...ph.wheels.map(w=>w.slip)),surf:ph.afloat>.3?'water':ph.wheels[2].surf,air:ph.grounded===0&&ph.afloat<.1,rain:this.env.rain,wet:this.env.wet,snow:this.env.snow>.3,season:this.env.season,night:this.env.night,inside:this.inside,nitro:ph.nb,boat:Math.min(ph.boat,ph.afloat*1.5),shift:sh,sea:smooth(420,40,p.x-cx),paused:this.mode==='menu'||this.mode==='map'||this.mode==='photo',talking:this.speaking})}

  /* ---------- hitting things ---------- */
  collide(dt){
    const ph=this.ph,p=ph.p,f=ph.fwd,l=ph.left,sp=ph.speed,ground=p.y-W.heightAt(p.x,p.z);
    this.props.near(p.x,p.z,o=>{const dx=o.x-p.x,dz=o.z-p.z,a=dx*f.x+dz*f.z,b=dx*l.x+dz*l.z;if(Math.abs(a)>(this.car.bike?1.25:2.05)+o.r*.35||Math.abs(b)>(this.car.bike?.50:.95)+o.r*.55||Math.abs(p.y-.5-o.y)>1.9)return;if(sp<3.2&&o.kind!=='post')return;
      this.props.break(o,ph.v.x,ph.v.z);const drag={wall:.94,fence:.985,post:.998,board:.98,sign:.98}[o.kind];ph.v.x*=drag;ph.v.z*=drag;this.audio.smash(o.kind);this.shake=Math.max(this.shake,o.kind==='wall'?.5:.18);
      if(o.kind==='board'){this.save.boards.push(o.board.id);this.xp(1000);ph.fill(1);this.audio.ui('star');this.emit('board',this.save.boards.length,W.boards.length);this.react('board',.9);this.store()}else{this.skill('Wreckage',o.kind==='wall'?60:35);ph.fill(.05);if(o.kind==='wall')this.react('smash',.12)}});
    if(ground<3.2){const cx=(p.x+2048)/64|0,cz=(p.z+2048)/64|0;let im=0;for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){const g=W.treeGrid.get((cz+j)*64+cx+i);if(!g)continue;for(const k of g){const t=W.trees[k];if(!t.solid)continue;const dx=t.x-p.x,dz=t.z-p.z;if(dx*dx+dz*dz<12){const v=ph.hit(t.x,t.z,.30*t.s,.2);if(v>im)im=v}}}
      const g=this.cg.get((p.x+2048>>5)*512+(p.z+2048>>5));if(g)for(const c of g){const dx=c.x-p.x,dz=c.z-p.z;if(dx*dx+dz*dz<(c.r+3)**2){const v=ph.hit(c.x,c.z,c.r,c.soft?.25:.1);if(v>im)im=v}}if(im>1.5)this.impact(im)}
    // the edge of the map: a soft wall, further out at sea
    {let e=0;for(const a of['x','z']){const s=Math.sign(p[a]),lim=a==='x'&&s<0?(this.chase.on?6e4:3400):this.chase.on&&p.x<-2300?5e3:1900,o=Math.abs(p[a])-lim;if(o>0){e=1;if(ph.v[a]*s>0)ph.v[a]*=Math.exp(-dt*o*.075);ph.v[a]-=s*Math.min(o*.10,5)*dt;if(o>85){p[a]=s*(lim+85);if(ph.v[a]*s>0)ph.v[a]=0}}}if(e&&!this.edgeT)this.emit('toast','That’s the edge of the map');this.edgeT=e?1:0}
    if(ph.flip>1){ph.flip=0;const y=ph.yaw;ph.place(p.x,p.z,y);this.cp=null}
  }
  impact(v){this.audio.thud(v);this.shake=Math.max(this.shake,Math.min(1.2,v*.07));if(v>3){const f=this.ph.fwd,p=this.ph.p;this.fx.sparks(p.x+f.x*1.8,p.y,p.z+f.z*1.8,this.ph.v.x,this.ph.v.z,Math.min(16,v*1.5|0))}if(v>6.5){this.loseChain();this.react('crash',.75);for(const r of this.riders)if(r.i)r.r.cheer=0}}

  /* ---------- skills, levels ---------- */
  skill(n,pts,cont){const c=this.chain||(this.chain={pts:0,mult:1,items:{},t:0,last:''});c.t=0;if(!c.items[n]){c.items[n]=0;if(Object.keys(c.items).length>1)c.mult=Math.min(8,c.mult+1)}else if(!cont)c.mult=Math.min(8,c.mult+.25);c.items[n]+=pts;c.pts+=pts;c.last=n;this.emit('chain',c);if(!cont)this.audio.ui('skill')}
  loseChain(q){if(!this.chain)return;const had=this.chain.pts;this.chain=null;this.emit('chainEnd',0,q||had<200?'':'Chain lost');if(!q&&had>=200)this.audio.ui('lose')}
  bank(){const c=this.chain;if(!c)return;const v=Math.round(c.pts*c.mult);this.chain=null;if(v<120){this.emit('chainEnd',0,'');return}this.save.stats.chain=Math.max(this.save.stats.chain,v);this.emit('chainEnd',v,'Banked');this.audio.ui('bank');this.xp(v)}
  xp(v){const a=this.level();this.save.xp+=Math.round(v);const b=this.level();if(b.n>a.n){this.emit('level',b.n);this.audio.ui('level')}this.emit('xp',b);this.store()}
  level(x=this.save.xp){let n=1,need=3000;while(x>=need){x-=need;n++;need=Math.round(3000*Math.pow(n,1.12))}return{n,have:x,need}}
  score(dt){
    if(this.car.wt>.45&&this.mode==='drive'){this.skill(this.car.wt>2.2?'Long wheelie':'Wheelie',dt*260,true);this.ph.fill(dt*.10);if(this.car.wt>1)this.react('wheelie',.6)}
    const ph=this.ph,sp=ph.speed,S=this.save.stats,b=Math.abs(ph.beta);S.km+=sp*dt/1000;if(sp*3.6>S.top)S.top=sp*3.6;
    const sea=ph.afloat>.4;if(b>(sea?.13:.20)&&sp>8&&(ph.grounded>=3||sea)&&ph.v.dot(ph.fwd)>0){this.dt=(this.dt||0)+dt;if(this.dt>.35){const p=dt*sp*Math.min(b,.9)*16;const n=sea?(this.dt>4?'Great carve':'Carve'):this.dt>5?'Epic drift':this.dt>2.6?'Great drift':'Drift';this.skill(n,p,true);ph.fill(dt*.17);S.drift+=p;if(this.dt>2.2)this.react('drift',.4)}}else if(this.dt>0){this.dt=Math.max(0,this.dt-dt*3)}
    if(sp*3.6>(sea?140:240)){this.ft=(this.ft||0)+dt;if(this.ft>1)this.skill('Speed',dt*70,true);if(this.ft>2.5)this.react('fast',.5)}else this.ft=0;
    for(const e of ph.events)if(e[0]==='boat'||e[0]==='wheels')this.morph(e[0]==='boat');else if(e[0]==='slam'){const q=clamp((e[1]-3.5)/6,.12,1);this.audio.slap(q);this.shake=Math.max(this.shake,q*.35);this.car.boat.splash(ph,this.fx,this.water,q*.8,e[2]*1.5)}else if(e[0]==='land'&&e[2]){const a=e[1];this.audio.splash();this.car.boat.splash(ph,this.fx,this.water,clamp(.4+a*.8,.4,1.3));if(a>.55){this.skill(a>1.3?'Huge leap':'Wave leap',a*460|0);ph.fill(Math.min(.6,a*.3));S.air=Math.max(S.air,a);this.react('air',.7)}}else if(e[0]==='land'){const a=e[1];this.shake=Math.max(this.shake,Math.min(.9,a*.4));this.audio.thud(a*6);if(a>.55){this.skill(a>1.5?'Huge air':'Air',a*420|0);ph.fill(Math.min(.6,a*.3));S.air=Math.max(S.air,a);this.react('air',.9)}for(let i=0;i<10;i++)this.fx.puff(this.env.snow>.3?2:1,ph.p.x,ph.p.y-.4,ph.p.z,(Math.random()-.5)*7,1+Math.random(),(Math.random()-.5)*7,.4,2.4,1.1,.18)}
    if(this.chain){this.chain.t+=dt;if(this.chain.t>2.6)this.bank()}
    // speed traps
    const q=W.roadQuery(ph.p.x,ph.p.z),rd=q.road;if(rd){if(this.lr===rd&&this.li!==q.i)for(const t of W.traps)if(t.rd===rd){const a=this.li-t.i,c=q.i-t.i;if(a*c<=0&&a!==c&&Math.abs(a)<30&&Math.abs(c)<30&&sp>12&&this.t-(t.at||-99)>4){t.at=this.t;const v=sp*3.6,st=t.stars.filter(x=>v>=x).length,best=v>t.best;if(best){t.best=v;this.save.traps[t.id]=v}this.emit('trap',t,v,st,best);this.audio.ui(st?'star':'click');if(best)this.xp(200+st*400);this.react('trap',.7);this.post.opt.flash=.0}}this.lr=rd;this.li=q.i}else this.lr=null;this.road=rd;
    // viewpoints: stop on the pad
    if(!this.chase.on)for(const v of W.vistas){const d=Math.hypot(v.x-ph.p.x,v.z-ph.p.z);if(v===this.vistaSkip){if(d>v.r+14)this.vistaSkip=null;continue}if(d<v.r+1.5&&sp<1.2&&!this.vista){this.vistaT+=dt;if(this.vistaT>.5)this.startVista(v)}}if(sp>1.5)this.vistaT=0;
  }
  gate(n,of){this.skill('Buoy gate',140+this.ph.speed*3|0,true);this.ph.fill(.10);this.audio.ui('msg');if(n>1)this.emit('gate',n,of)}
  slalom(t){const S=this.save,b=!S.slalom||t<S.slalom;if(b)S.slalom=t;this.xp(b?1500:600);this.ph.fill(1);this.audio.ui('star');this.skill('Slalom',1200);this.emit('toast',`Slalom in ${t.toFixed(1)} seconds`,b?'Your best yet':`Your best is ${S.slalom.toFixed(1)}`);this.store()}
  /** Wheels up or wheels down. */
  morph(on){const ph=this.ph,S=this.save;this.audio.morph(on);this.shake=Math.max(this.shake,.25);if(on){this.audio.splash();this.car.boat.splash(ph,this.fx,this.water,clamp(ph.speed/22,.35,1.2),1.2);if(!S.boat){S.boat=true;this.xp(1000);this.audio.ui('star');this.emit('toast','Boat mode. Steer up any beach to get your wheels back.');this.store()}this.react('boat',.95,true)}else{this.loseChainAt=0;this.react('ashore',.5)}if(this.auto)this.ap.attach(ph);this.emit('boat',on)}
  startVista(v){this.vista=v;this.vistaT=0;this.vt=0;this.auto&&this.setAuto(false);const first=!v.found;v.found=true;if(first){this.save.vistas.push(v.id);this.xp(1500);this.audio.ui('star')}this.bank();this.vShot=false;this.emit('vista',v,first);setTimeout(()=>{if(this.vista===v)this.say(this.pickP(),'vista',true)},2600);this.store()}
  endVista(){this.vistaSkip=this.vista;this.vista=null;this.camYaw=this.ph.yaw;this.cp=null;this.emit('vista',null)}
  /** A small picture of the current frame for the album. */
  snap(w=480,h=270,type='image/jpeg',q=.82){this.post.render(this.scene,this.cam,this.sky,1/60,this.t);const c=document.createElement('canvas');c.width=w;c.height=h;const s=this.canvas,a=s.width/s.height,b=w/h,sw=a>b?s.height*b:s.width,sh=a>b?s.height:s.width/b;c.getContext('2d').drawImage(s,(s.width-sw)/2,(s.height-sh)/2,sw,sh,0,0,w,h);return c.toDataURL(type,q)}
  postcard(place,text,who){const e={img:this.snap(),place,season:this.sky.target,time:this.clock(),text:text||'',who:who||'',at:Date.now()};this.save.album.push(e);if(this.save.album.length>24)this.save.album.shift();this.store();this.emit('postcard',e);return e}
  rewind(dt){if(!this.rw){this.rw=true;this.audio.ui('rewind');this.emit('rewind',true);this.loseChain(true);this.react('rewind',.3)}this.rwT=(this.rwT||0)+dt*52;while(this.rwT>1&&this.buf.length>2){this.rwT--;this.last=this.buf.pop()}if(this.last)this.ph.restore(this.last);for(const w of this.ph.wheels){w.rot-=w.spin*dt;w.slip=0}}
  setAuto(v){if(v&&!this.chase.on){const d=this.ap.attach(this.ph);if(d>16){this.emit('toast','Get back to a road first');return}}this.auto=v;this.autoAt=this.t;this.emit('auto',v)}
  setSeason(s){this.sky.target=s;this.save.season=s;this.store();this.emit('season',s);clearTimeout(this.seT);this.seT=setTimeout(()=>this.react(s,1,true),2600)}
  setWeather(w){this.sky.weather=w;this.save.weather=w;this.store();this.emit('weather',w);if(w==='rain')this.react('rain',.8)}
  setTimeMode(m){this.save.timeMode=m;this.store();this.emit('time',m)}
  kmh(){return this.save.units==='mph'?this.ph.speed*2.23694:this.ph.speed*3.6}
  gearName(){const p=this.ph;if(p.boat>.5)return p.rev?'R':'SEA';return p.rev?'R':p.speed<.6&&!(this.inp?.throttle>.05)?'N':String(p.gear)}
  clock(){if(this.chase.on)return hm(this.chase.watch);const t=((this.sky.time%24)+24)%24,h=t|0,m=(t-h)*60|0;return`${h}:${String(m).padStart(2,'0')}`}

  /* ---------- cameras ---------- */
  camGround(p,m=.45){let h=W.ground(p.x,p.z,this.ph.ice).h;if(h<.5)h=Math.max(h,W.waterAt(p.x,p.z,this.ph.ice)?W.wave(p.x,p.z,U.uTime.value,U.uWind.value).h+.15:0);if(p.y<h+m)p.y=h+m}
  setView(id){this.save.view=id;this.cine=false;this.cp=null;this.cy=undefined;this.fov=0;this.cn=null;this.cut=true;this.store()}
  camDrive(dt){
    const ph=this.ph,cam=this.cam,s=this.car.spec,S=this.save,sp=ph.speed,vf=ph.v.dot(ph.fwd),V=VIEW[this.auto&&this.cine?'cine':S.view],id=this.camName=V.id,nb=ph.nb;this.look.t+=dt;this.inside=!!V.in;
    if(id==='cine')return this.camCine(dt);this.dofW=0;
    const back=this.keys.KeyB?Math.PI:0;if(this.look.t>1.6&&sp>4){this.look.x=damp(this.look.x,0,3.2,dt);this.look.y=damp(this.look.y,0,3.2,dt)}this.look.y=clamp(this.look.y,-.5,1.1);
    this.shake=damp(this.shake,0,5,dt);const sh=(this.shake*.16+clamp((sp-35)/60)*.010+nb*.018+(ph.wheels[2].surf!=='road'&&ph.grounded?clamp(sp/30)*.010:0))*S.shake,n=a=>(Math.sin(this.t*41+a*9)+Math.sin(this.t*67+a*17))*.5*sh;let fov=V.fov+S.camFov;const rush=.35+.65*S.shake;
    if(V.seat){
      const c=this.car,st=s.seat,sway=clamp(-ph.gz*.03,-.03,.03),k=c.seats[0].k,rev=id==='faces'?Math.PI:0;let p,pitch0=-.03,y0=0;const bk=s.cams;
      if(bk&&bk[id]){p=new V3(...bk[id]);if(id==='cockpit')p.z+=sway;if(id==='back')p.y+=ph.boat*.1;pitch0={cockpit:-.17,passenger:-.13,back:-.10,faces:-.02,bonnet:-.02,wheel:-.02}[id];if(id==='wheel'){y0=-.12;p.x-=ph.boat*.5;p.y+=ph.boat*.3;p.z-=ph.boat*.8}else y0=id==='passenger'?.05:0}
      else if(id==='cockpit')p=new V3(-st.x,st.fy+.80*k,st.fz-.02+sway),pitch0=-.045;
      else if(id==='passenger')p=new V3(st.x,st.fy+.80*k,st.fz-.02+sway),pitch0=-.05,y0=.10;
      else if(id==='back')p=new V3(0,Math.max(st.ry+1.0,s.screen.y1+.06),st.rz-.16+sway),pitch0=-.10;
      else if(id==='faces')p=new V3(0,s.screen.y1-.20,s.screen.z0-.02),pitch0=.02;
      else if(id==='bumper')p=new V3(0,lerp(s.R+.14,s.R+.92,ph.boat),lerp(s.nose[0]+.16,c.boat.h.zb+.12,ph.boat)),pitch0=.01-.05*ph.boat;
      else if(id==='wheel')p=new V3(-(s.wx+.95+ph.boat*1.1),s.R+.22+ph.boat*.55,-.55-ph.boat*.9),pitch0=-.02,y0=-.20;
      else p=new V3(0,s.T?Math.max(s.T(s.screen.z0+.25),s.screen.y0)+.22:1.1,s.screen.z0+.18);
      c.g.updateMatrixWorld();c.body.localToWorld(p);const j=V.in?.35:.22;p.x+=n(1)*j;p.y+=n(2)*j;if(id==='wheel'||id==='bumper')this.camGround(p,.12);cam.position.copy(p);
      const d=back||rev?-1:1,f=ph.fwd,u=ph.left,y=ph.yaw+Math.PI-this.look.x+back+rev+y0*(back?0:1)+(id==='cockpit'||id==='passenger'?ph.steer*.35:0);
      cam.rotation.set(Math.asin(clamp(f.y,-1,1))*.85*d-this.look.y+pitch0+n(3)*.1,y,(bk?-c.body.rotation.z*.46-Math.asin(clamp(u.y,-1,1)):Math.asin(clamp(u.y,-1,1))*.55)*d,'YXZ');if(bk)cam.rotation.x+=c.pitch*.8*d;fov+=smooth(15,85,sp)*13*rush+nb*11*rush;this.setNear(.06)}
    else{const[off,d0,h0,aim,ahead]=V.orbit,bk=!!s.bike,big=bk?.80:s.step?1.08:s.R<.32?.88:1,mul=S.camDist,chase=id==='chase'||id==='close'||id==='far'||id==='low',top=id==='top',dr=id==='drone'||top;
      const vy=sp>3&&vf>0?Math.atan2(ph.v.x,ph.v.z):ph.yaw,tgt=ph.yaw+wrapAngle(vy-ph.yaw)*.55;this.camYaw=this.camYaw??tgt;this.camYaw+=wrapAngle(tgt-this.camYaw)*(1-Math.exp(-dt*(dr?2.6:ph.grounded?5.4:1.5)));const y=this.camYaw-this.look.x+back+off;
      this.cl=damp(this.cl||0,clamp(ph.gz,-1.2,1.1),2.6,dt);this.cb=damp(this.cb||0,nb,nb>(this.cb||0)?5:2,dt);const d=(d0*big+(this.sea||0)*(chase?.85:.3)+(chase?smooth(10,85,sp)*1.25+this.cl*.62+this.cb*.95*rush:dr&&!top?smooth(10,85,sp)*4:0))*mul,pt=.02+this.look.y;const sea=this.sea=damp(this.sea||0,ph.boat*Math.min(1,ph.afloat*2),2.5,dt);this.cy=this.cy===undefined?ph.p.y:damp(this.cy,lerp(ph.p.y,ph.com+.05,sea*.35),dr?5:lerp(13,3.6,sea),dt);if(Math.abs(this.cy-ph.p.y)>4)this.cy=ph.p.y;const slope=Math.asin(clamp(ph.fwd.y,-1,1));this.cs=damp(this.cs||0,ph.grounded?slope:0,3,dt);
      const h=(h0+(bk&&id!=='top'?.26:0))*(s.step?1.15:1)*(dr||id==='far'?mul:1)+(chase?sea*.30:0)+(top?smooth(10,85,sp)*9:0),cp=Math.cos(pt),p=new V3(ph.p.x-Math.sin(y)*d*cp,this.cy+h+Math.sin(pt)*d-Math.sin(this.cs)*d*.72*Math.cos(off+back),ph.p.z-Math.cos(y)*d*cp);this.camGround(p,id==='low'?.28+sea*.62:.5);{let up=0;for(const k of[.2,.4,.6,.8]){const x=lerp(p.x,ph.p.x,k),z=lerp(p.z,ph.p.z,k),g=Math.max(W.ground(x,z,ph.ice).h,0)+.30-lerp(p.y,ph.p.y+.5,k);if(g>0)up=Math.max(up,g/(1-k))}this.cu=damp(this.cu||0,Math.min(up,9),up>(this.cu||0)?12:3,dt);p.y+=this.cu}p.x+=n(1);p.y+=n(2);p.z+=n(3);cam.position.copy(p);
      const fx=chase||dr?Math.sin(y):ph.fwd.x,fz=chase||dr?Math.cos(y):ph.fwd.z;cam.lookAt(new V3(ph.p.x+fx*ahead,this.cy+aim+(bk&&!dr?.26:0),ph.p.z+fz*ahead));cam.rotateZ(bk&&chase?-this.car.body.rotation.z*.10:clamp(-ph.gx*.012,-.02,.02));fov+=(chase?smooth(12,90,sp)*21+nb*15:smooth(12,90,sp)*7+nb*5)*rush;this.setNear(.25)}
    if(this.cut||!this.fov){this.fov=fov;this.cut=false}this.fov=damp(this.fov,fov,nb>.3?6:4,dt||.016);this.setFov(clamp(this.fov,24,112));
  }
  setNear(n){if(this.cam.near!==n){this.cam.near=n;this.cam.updateProjectionMatrix()}}
  setFov(f){f=innerWidth<innerHeight?Math.min(95,f*1.28):f;if(Math.abs(this.cam.fov-f)>.01){this.cam.fov=f;this.cam.updateProjectionMatrix()}}
  camCine(dt){
    const ph=this.ph,cam=this.cam,p=ph.p,f=ph.fwd,l=ph.left,sun=U.uSunDir.value;let c=this.cn;const kinds=['road','sun','orbit','front','crew','drone','wheel','road','sun'];
    if(!c||(c.t+=dt)>c.len||c.bad){const prev=c?.k;let k;do k=kinds[Math.random()*kinds.length|0];while(k===prev||k==='crew'&&!this.crew.length);c=this.cn={k,t:0,len:6.5+Math.random()*3,r:Math.random(),s:Math.random()<.5?-1:1};if(k==='road'){const n=W.nearestRoad(p.x,p.z),d=f.x*n.road.tx[n.i]+f.z*n.road.tz[n.i]>=0?1:-1,a=Math.round((22+ph.speed*2.6)/n.road.ds)*d;let i=n.i+a;i=n.road.closed?(i+n.road.n)%n.road.n:clamp(i,0,n.road.n-1);const o=(n.road.half+2.6+c.r*3)*c.s;c.p=new V3(n.road.x[i]+n.road.tz[i]*o,0,n.road.z[i]-n.road.tx[i]*o);c.p.y=W.heightAt(c.p.x,c.p.z)+.7+c.r*2.2;c.len=11}}
    const u=c.t/c.len;let P,A,fov=40;this.setNear(c.k==='crew'?.06:.25);
    if(c.k==='road'){P=c.p.clone();A=new V3(p.x,p.y+.2,p.z);const d=P.distanceTo(p);fov=clamp(1500/Math.max(d,8),16,58);if(c.t>2&&d>42&&(P.x-p.x)*f.x+(P.z-p.z)*f.z<0||d>150)c.bad=true;this.dofW=.35;this.dofF=d}
    else if(c.k==='sun'){const y=Math.atan2(sun.x,sun.z)+(c.r-.5)*.35;P=new V3(p.x-Math.sin(y)*8.5,p.y+.35+c.r*.6,p.z-Math.cos(y)*8.5);A=new V3(p.x+Math.sin(y)*6,p.y+1.2,p.z+Math.cos(y)*6);fov=42;this.dofW=0}
    else if(c.k==='orbit'){const y=ph.yaw+c.r*TAU+c.s*c.t*.22;P=new V3(p.x+Math.sin(y)*6.2,p.y+.9+c.r,p.z+Math.cos(y)*6.2);A=new V3(p.x,p.y+.25,p.z);fov=44;this.dofW=.2;this.dofF=6.2}
    else if(c.k==='front'){P=p.clone().addScaledVector(f,5.4-u).addScaledVector(l,c.s*(2.6-u*1.4));P.y=p.y+.35+u*.4;A=new V3(p.x,p.y+.3,p.z);fov=40;this.dofW=.35;this.dofF=5}
    else if(c.k==='crew'){const s=this.car.spec;P=s.cams?new V3(c.s*.42,s.cams.faces[1]+.12,s.cams.faces[2]+.25):new V3(c.s*.10,s.screen.y1-.23,s.screen.z0-.02);A=s.cams?new V3(0,1.32,-.18):new V3(c.s*-.08,s.seat.fy+.70,s.seat.fz-.3);this.car.g.updateMatrixWorld();this.car.body.localToWorld(P);this.car.body.localToWorld(A);fov=66;this.dofW=.25;this.dofF=1}
    else if(c.k==='drone'){P=new V3(p.x-f.x*(26-u*8)+l.x*c.s*9,p.y+11+u*7,p.z-f.z*(26-u*8)+l.z*c.s*9);A=new V3(p.x+f.x*14,p.y,p.z+f.z*14);fov=48;this.dofW=0}
    else{P=p.clone().addScaledVector(l,c.s*1.75).addScaledVector(f,-2.1);P.y=p.y+.05;A=p.clone().addScaledVector(l,c.s*1.2).addScaledVector(f,7);A.y=p.y+.35;fov=62;this.dofW=0}
    if(c.k!=='crew'&&c.k!=='road')this.camGround(P,.4);if(c.t<=dt||!this.cA){this.cA=A.clone();this.cP=P.clone()}const k=c.k==='crew'||c.k==='wheel'?1:1-Math.exp(-dt*9);if(c.k==='road'){this.cP.copy(P);this.cA.lerp(A,1-Math.exp(-dt*14))}else{this.cP.lerp(P,k===1?1:Math.min(1,k+ph.speed*dt*.0));if(k!==1){this.cP.copy(P)}this.cA.copy(A)}cam.position.copy(this.cP);cam.lookAt(this.cA);this.fov=c.t<=dt||!dt?fov:damp(this.fov||fov,fov,3,dt);this.setFov(this.fov);
  }
  camVista(dt){const v=this.vista,cam=this.cam,p=this.ph.p,a=v.a;this.vt+=dt;const u=Math.min(1,this.vt/16),e=1-(1-u)**3,y=a+Math.PI+lerp(.55,-.25,e),d=lerp(7.5,9.5,e),P=new V3(p.x+Math.sin(y)*d,p.y+lerp(1.0,2.3,e),p.z+Math.cos(y)*d);this.camGround(P,.6);if(!this.cp)this.cp=P.clone();this.cp.lerp(P,1-Math.exp(-dt*2.2));cam.position.copy(this.cp);const t=new V3(p.x+Math.sin(a)*22,p.y+1.6,p.z+Math.cos(a)*22);cam.lookAt(t);this.setNear(.25);this.setFov(damp(cam.fov,50,2,dt));this.dofW=0;this.camName='Vista';this.inside=false;
    if(this.vt>4.2&&!this.vShot){this.vShot=true;const w=this.pickP();this.audio.ui('shutter');this.postcard(v.name,w?Crew.line(w,'vista'):'',w?.name);this.emit('shutter')}}
  camTitle(dt){ // the car faces us with the view behind it, clear of the title sign
    const p=this.ph.p,cam=this.cam;this.tt=(this.tt||0)+dt;const a=W.vistas[this.home??2].a??0,wide=innerWidth>820,y=a+Math.PI+.16+Math.sin(this.tt*.07)*.22-(this.spinX||0),d=wide?6.4:8.5,P=new V3(p.x+Math.sin(y)*d,p.y+.62+Math.sin(this.tt*.05)*.2,p.z+Math.cos(y)*d);this.camGround(P,.4);cam.position.copy(P);cam.lookAt(p.x,p.y+.95,p.z);this.setNear(.25);this.setFov(48);
    const hf=Math.atan(Math.tan(cam.fov*Math.PI/360)*cam.aspect);if(wide)cam.rotateY(Math.atan(Math.tan(hf)*Math.min(.36,250/innerWidth*1.7)));else cam.rotateX(-cam.fov*Math.PI/180*.24);this.dofW=0;this.camName='Title';this.inside=false}
  /** While the menu is open the camera frames whatever is being changed, clear of the panel. */
  camMenu(dt){
    const p=this.ph.p,cam=this.cam,k=this.menuView,a=this.ph.yaw,sx=this.spinX||0,wide=innerWidth>820,s=this.car.spec;this.mt=(this.mt||0)+dt;let P,A,f=40;const at=(y,d,ht)=>new V3(p.x+Math.sin(y)*d,p.y+ht,p.z+Math.cos(y)*d);
    if(k==='crew'){const y=a-.30-sx+Math.sin(this.mt*.25)*.10,e=new V3(0,s.seat.fy+.56,s.seat.fz-.25);this.car.g.updateMatrixWorld();this.car.body.localToWorld(e);P=new V3(e.x+Math.sin(y)*3.7,e.y+.95,e.z+Math.cos(y)*3.7);A=e;f=38}
    else if(k==='car'){const y=a+.7-sx+this.mt*.12;P=at(y,8.4,1.0);A=p.clone();f=42}
    else if(k==='sky'||k==='chase'){const S=U.uSunDir.value,y=Math.atan2(S.x,S.z)+Math.PI+.5-sx+Math.sin(this.mt*.08)*.2;P=at(y,8.2,1.4);A=new V3(p.x-Math.sin(y)*6,p.y+2.1,p.z-Math.cos(y)*6);f=56}
    else{const y=a+2.5-sx+this.mt*.03;P=at(y,7.5,1.5);A=p.clone();A.y+=.4;f=48}
    if(k!=='crew')this.camGround(P,.4);this.mP=this.mP||P.clone();this.mA=this.mA||A.clone();const q=dt?1-Math.exp(-dt*(this.mk===k?8:3)):1;if(this.mP.distanceTo(P)>40){this.mP.copy(P);this.mA.copy(A)}this.mP.lerp(P,q);this.mA.lerp(A,q);if(this.mP.distanceTo(P)<.05)this.mk=k;cam.position.copy(this.mP);cam.lookAt(this.mA);this.setNear(.12);this.setFov(damp(cam.fov,f,4,dt||.016));this.camName='Menu';this.inside=false;this.dofW=0;
    const pan=wide?Math.min(560,innerWidth)/innerWidth*.5:0,hf=Math.atan(Math.tan(this.cam.fov*Math.PI/360)*cam.aspect);if(pan&&k!=='map'&&k!=='album')cam.rotateY(-Math.atan(Math.tan(hf)*pan));else if(!wide)cam.rotateX(-this.cam.fov*Math.PI/180*.27);
  }
  startPhoto(){const c=this.cam,D=c.position.distanceTo(this.ph.p),nr=D<2.8;this.pf={p:c.position.clone(),y:0,x:0,fov:c.fov,roll:0,dof:nr?0:.6,focus:nr?25:D,filter:'none',expo:1};const e=new THREE.Euler().setFromQuaternion(c.quaternion,'YXZ');this.pf.y=e.y;this.pf.x=e.x;this.riders.forEach(r=>r.r.head.visible=true);this.setNear(.12);this.setMode('photo')}
  camPhoto(dt){const f=this.pf,k=this.keys,c=this.cam,sp=(k.ShiftLeft?14:4)*dt,T=this.touch;c.rotation.set(f.x,f.y,f.roll,'YXZ');const d=new V3((k.KeyD||k.ArrowRight?1:0)-(k.KeyA||k.ArrowLeft?1:0),(k.KeyE?1:0)-(k.KeyQ?1:0),(k.KeyS||k.ArrowDown?1:0)-(k.KeyW||k.ArrowUp?1:0)).multiplyScalar(sp).applyQuaternion(c.quaternion);f.p.add(d);if(f.p.distanceTo(this.ph.p)>60)f.p.sub(d);this.camGround(f.p,.15);c.position.copy(f.p);if(c.fov!==f.fov){c.fov=f.fov;c.updateProjectionMatrix()}
    const o=this.post.opt;o.dof=f.dof;o.focus=f.focus;o.aperture=1.2;Object.assign(o,{sat:1,warm:0,contrast:1,fade:0,mono:0,expo:f.expo},FILTERS[f.filter]?.o)}
  /* ---------- chasing the sunset ---------- */
  startChase(goal=this.save.chase.goal){
    const c=this.chase,r=c.r,ph=this.ph;this.endChase();if(this.vista)this.endVista();if(this.auto)this.setAuto(false);this.save.chase.goal=goal;if(this.sky.weather!=='clear')this.sky.weather='golden';this.push=0;
    ph.place(r.x[0],r.z[0],Math.atan2(r.tx[0],r.tz[0]));ph.nitro=1;this.after();c.begin(goal,ph.s,ph.tune);c.find(ph.p,true);this.cv.start();
    // everyone else is driving home the other way, so our lane stays clear
    const[M,L,,P]=W.roads;this.traffic.clear();this.traffic.way=(rd,i)=>rd===P?-1:rd===L?1:rd===M?(rd.x[i]>0?-1:1):0;this.jump=true;this.store();this.emit('chase','start');clearTimeout(this.chT);this.chT=setTimeout(()=>c.on&&this.react('chase',1,true),1500)}
  chaseReset(){const c=this.chase,r=c.r,ph=this.ph;if(c.leg==='sea')ph.place(ph.p.x,clamp(ph.p.z,r.zb,r.zb+120),-Math.PI/2);else{c.find(ph.p,true);const i=c.i;ph.place(r.x[i],r.z[i],Math.atan2(r.tx[i],r.tz[i]))}this.after();this.emit('toast','Back on the line')}
  chaseStep(dt,inp){
    const c=this.chase,ph=this.ph;if(this.fin)return;c.step(dt,ph,inp.throttle);
    for(const[k,a]of c.ev){this.emit('chase',k,a);
      if(k==='gate'){this.skill('Sun gate',160+ph.speed*3|0,true);ph.fill(.16);this.audio.ui('msg')}else if(k==='leg'&&a==='sea'){ph.fill(.5);this.react('chase_sea',.9)}else if(k==='home'){this.audio.ui('star');setTimeout(()=>c.on&&!this.fin&&this.react('chase_home',1,true),1800)}else if(k==='low'){this.audio.ui('lose');this.react('chase_low',1,true)}else if(k==='saved')this.react('chase_saved',.8);else if(k==='hour'){this.audio.ui('star');this.xp(400);setTimeout(()=>c.on&&!this.fin&&this.react('chase_late',1,true),1800)}else if(k==='won'||k==='lost')this.chaseEnd(k==='won')}
    c.ev.length=0}
  chaseEnd(won){const c=this.chase,S=this.save.chase;this.fin={t:0,won,e0:c.elev,e:c.elev,best:c.watch>HOME&&c.watch>S.best+1e-4};if(this.fin.best)S.best=c.watch;if(won)S.won++;this.bank();this.lastP=null;this.auto=false;this.cine=false;this.cp=null;this.xp(won?1500+c.extra*12:Math.max(0,c.extra)*12);this.audio.ui(won?'level':'lose');this.emit('chaseEnd',won,this.fin.best);this.store();setTimeout(()=>this.fin&&this.react(won?'chase_win':'chase_lose',1,true),2400)}
  /** Carry on past the time you picked, for as long as the sun lasts. */
  keepChasing(){const c=this.chase;if(!this.fin||!this.fin.won)return;this.fin=null;c.state='run';c.goal=0;c.light=Math.max(c.light,.6);this.camYaw=this.ph.yaw;this.cp=null;this.jump=true;this.emit('chaseEnd',null);this.emit('chase','on')}
  /** Stop chasing and go back to an ordinary drive. Far out at sea that means a lift to the beach. */
  leaveChase(){const far=this.ph.p.x<-3000;this.endChase();if(far){this.travel('beach');this.ph.v.copy(this.ph.fwd).multiplyScalar(13);this.push=0}else this.jump=true;this.camYaw=this.ph.yaw;this.cp=null}
  endChase(){const c=this.chase;if(!c?.on)return;c.on=false;c.state='off';this.cv.stop();this.traffic.way=null;this.sky.weather=this.save.weather;if(this.save.timeMode==='freeze')this.sky.time=this.save.time;const f=this.fin;this.fin=null;this.camYaw=this.ph.yaw;this.cp=null;if(f)this.emit('chaseEnd',null);this.emit('chase','off')}
  /** The last of the light: the sun finally goes down in front of the car. */
  camChase(dt){
    const f=this.fin,p=this.ph.p,cam=this.cam,s=U.uSunDir.value,a=Math.atan2(s.x,s.z);f.t+=dt;const t=f.t;f.e=f.won?t<4?lerp(f.e0,3.1,smooth(0,4,t)):Math.max(-1.5,3.1-(t-4)*.155):Math.max(-2.6,f.e0-t*.16);
    const u=1-Math.pow(1-Math.min(1,t/20),2),y=a+Math.PI+lerp(-.44,-.17,u),d=lerp(6.6,10.5,u),P=new V3(p.x+Math.sin(y)*d,Math.max(p.y,this.ph.boat>.5?this.ph.com:-9)+lerp(.75,2.1,u),p.z+Math.cos(y)*d);this.camGround(P,.6);if(!this.cp)this.cp=P.clone().lerp(cam.position,cam.position.distanceTo(P)<30?.6:0);const k=1-Math.exp(-dt*2.6);this.cp.add(this.lastP?p.clone().sub(this.lastP):new V3()).lerp(P,k);(this.lastP=this.lastP||new V3()).copy(p);
    cam.position.copy(this.cp);cam.lookAt(p.x+Math.sin(a)*26,p.y+2.0,p.z+Math.cos(a)*26);this.setNear(.25);this.setFov(damp(cam.fov,46,2,dt));this.dofW=0;this.camName='Chase end';this.inside=false;
    if(f.won&&t>7&&!f.shot){f.shot=true;const w=this.pickP();this.audio.ui('shutter');this.postcard('Caught the sunset',w?Crew.line(w,'chase_win'):'',w?.name);this.emit('shutter')}
  }
  endPhoto(){Object.assign(this.post.opt,{sat:1,warm:0,contrast:1,fade:0,mono:0,expo:1,dof:0});this.cp=null;this.setMode('drive')}

  /* ---------- passengers talking ---------- */
  pickP(){const c=this.crew;return c.length?c[Math.random()*c.length|0]:null}
  react(ev,prob,force){if(!this.crew.length||this.mode!=='drive')return;const now=this.t;if(!force&&(now-(this.lastSaid[ev]||-99)<16||Math.random()>prob*.5+.02&&prob<.9))return;if(!force&&this.bubble>0&&prob<.7)return;this.lastSaid[ev]=now;if(['drift','air','board','near','trap'].includes(ev))for(const r of this.riders)if(r.i)r.r.cheer=1;this.say(this.pickP(),ev)}
  say(p,ev,force,text){if(!p)return;text=text||Crew.line(p,ev);if(!text)return;this.bubble=1.9+text.length*.062;this.sayT=9+Math.random()*12;const r=this.riders.find(q=>q.o===p);if(r)r.r.talk=Math.min(this.bubble-.5,text.length*.055+.5);this.hist.push({who:p.name||'Passenger',text});if(this.hist.length>30)this.hist.shift();if(p.kind==='dog'&&/w[ou]+f|yip/i.test(text))this.audio.bark();else if(p.kind==='cat'&&/m[er]+/i.test(text))this.audio.meow();else this.audio.ui('msg');this.emit('say',p,text,this.bubble,ev)}
  where(){const p=this.ph.p,P=W.PLACES,d=q=>Math.hypot(p.x-q.x,p.z-q.z);if(d(P.isle)<175)return['isle','Gull Island'];if(p.x<W.coastX(clamp(p.z,-2000,2000))-420)return['sea','Open sea'];if(d(P.festival)<170)return['festival','Festival Green'];if(d(P.village)<170)return['village','Amberley Ford'];if(d(P.castle)<150)return['castle','Castle Ruin'];if(d(P.lighthouse)<240)return['sea','West Light'];if(d(P.windmill)<190)return['cruise','Hollow Mill'];if(p.y>140)return['mountain','Eagle Pass'];if(d(W.LAKE)<430)return['lake','Mirror Lake'];if(p.x-W.coastX(clamp(p.z,-2000,2000))<190)return['sea','Long Bay'];return['cruise',this.road?.name||'Open country']}
  talk(dt){this.bubble=Math.max(0,(this.bubble||0)-dt);const[k,n]=this.where();if(n!==this.area){this.areaT=(this.areaT||0)+dt;if(this.areaT>1.2){this.area=n;this.areaT=0;this.emit('area',n,k);if(k!=='cruise')this.react(k,1)}}else this.areaT=0;
    if(this.bubble>0)return;this.sayT-=dt;if(this.sayT>0||this.vista||this.fin)return;const sp=this.ph.speed,e=this.sky.elev;let ev='chat';const r=Math.random();if(sp<1)ev=r<.6?'parked':'chat';else if(e<11&&e>-3&&r<.42&&this.env.rain<.5)ev='sunset';else if(this.env.night>.6&&r<.35)ev='night';else if(this.env.rain>.5&&r<.4)ev='rain';else if(r<.6&&k!=='cruise')ev=k;else if(r<.7)ev=this.sky.target;else if(r<.82&&sp<26)ev='cruise';this.say(this.pickP(),ev)}
  situation(){const s=this.sky,[,n]=this.where(),e=s.elev,part=s.night>.6?'night, stars out':e<-3?'dusk':e<11?(s.time>12?'golden hour, the sun is setting over the sea':'sunrise'):s.time<12?'morning':'afternoon',sp=Math.round(this.ph.speed*3.6);const sea=this.ph.boat>.5,ch=this.chase.on?` You are all chasing the sunset: as long as the driver goes west fast enough the sun stays up. The watch says ${this.clock()}, the sun set at home at 20:12, and ${this.chase.goal?'the goal is to keep it up until '+hm(this.chase.goal):'the goal is to keep it up as long as possible'}. ${this.chase.light<.3?'The sun is nearly gone!':'The sun is still up.'}`:'',bk=this.car.bike?`You are riding pillion on the back of a motorbike${this.car.spec.bike==='sport'?', a very fast superbike':''}, holding on to the driver${sea?'; it has turned into a little boat':''}. `:'';return bk+`${sp<3?(sea?'Floating':'Parked'):`${sea?'Sailing the car as a boat (its wheels fold up on water)':'Driving'} at ${sp} km/h${sp>130?' (fast)':''}`} ${this.car.bike?`on the ${this.car.spec.name}`:`in a ${CARS[this.save.car].name||'convertible'} with the roof down`} near ${n}, ${s.target}, ${part}, weather: ${WEATHER[s.weather].label.toLowerCase()}. The valley has snowy mountains to the north-east, a lake, a village, a castle ruin and a festival by the coast. Radio: ${this.audio.now?.title||'off'}.${ch}`}
}
export const FILTERS={none:{label:'Natural',o:{}},gold:{label:'Golden',o:{warm:.55,sat:1.08,contrast:1.04}},film:{label:'Film',o:{fade:.5,sat:.88,contrast:.98,warm:.18}},vivid:{label:'Vivid',o:{sat:1.28,contrast:1.1}},cool:{label:'Blue hour',o:{warm:-.5,sat:.95}},mono:{label:'Mono',o:{mono:1,contrast:1.12}}};
export {hm,GOALS,START,HOME,lasts};
export {W,CARS,SEASONS,WEATHER,Crew,U,TUNES,KITS};
