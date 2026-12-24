// Everyone in the car. Stylised people (and a dog or a cat) built from smooth shapes, with small living movements.
import * as THREE from 'three';
import {patch} from './shaders.js';
import {iso,ell,cap,box,smin,smax,tube} from './geo.js';
import {clamp,lerp,damp,smooth} from './util.js';
export const SKINS=['#f6d7c3','#eabf9f','#d9a27a','#c08457','#94603c','#6b4128','#472a1b'];
export const HAIRC=['#17120f','#3a2417','#6b4123','#a8672f','#d9ab5a','#efe3c4','#8f8f93','#9c2f1f','#d86a9a','#4a6fb0'];
export const HAIRS=['short','quiff','curls','bob','long','ponytail','bun','buzz','none'];
export const ACCS=['none','sunglasses','glasses','cap','beanie','sun hat','headphones','flower'];
export const TOPS=['#f1ece0','#20242c','#b8332a','#2f5d8a','#d99a2b','#3f6b4a','#8a5a83','#e48a6a'];
export const FURS=['#c98f4e','#e9d9bd','#2b2422','#7a5230','#9a9a9d','#f4f1ea'];
const G={},geo=(k,f)=>G[k]||(G[k]=f());
const M=(o)=>patch(new THREE.MeshStandardMaterial(o),{key:'cs',mask:'0.',fc:'gAO=.85;'});

const headF=(x,y,z)=>{const a=Math.abs(x);let d=smin(ell(x,y-.022,z+.012,.094,.108,.112),ell(x,y+.052,z-.020,.066,.066,.074),.07);
  d=smin(d,ell(a-.042,y+.030,z-.058,.034,.028,.032),.04);d=smax(d,-ell(a-.037,y-.006,z-.112,.026,.019,.022),.03);
  d=smin(d,cap(x,y,z,0,.012,.092,0,-.018,.113,.0095),.022);d=smin(d,ell(x,y+.022,z-.106,.017,.0095,.012),.012);
  d=smin(d,ell(a-.096,y+.006,z+.008,.011,.031,.021),.014);d=smin(d,ell(x,y+.066,z-.080,.026,.010,.012),.02);return smin(d,cap(x,y,z,0,-.08,-.018,0,-.22,-.040,.046),.035)};
const skull=(x,y,z,g)=>ell(x,y-.026,z+.016,.094+g,.108+g,.112+g);
const strands=(x,y,z,k=26,a=.0022)=>Math.sin(Math.atan2(x,z+.02)*k+y*30)*a;
const face=(x,y,z,h=.055)=>smax(-(z-.028-(y>h?(y-h)*.9:0)),y-h-.03*(1-Math.min(1,Math.abs(x)/.08)),.02); // >0 outside the face opening
const HAIR={
  short:(x,y,z)=>smax(smax(skull(x,y,z,.013)+strands(x,y,z),-(y+.045-.10*Math.max(0,z)),.015),-smax(z-.030-Math.abs(x)*.2,.062-y,.02)*-1>0?1:-1,.001),
  buzz:(x,y,z)=>smax(skull(x,y,z,.005),Math.min(1,smax(z*.75-(y-.022),-(y+.05),.02)),.01),
  none:()=>1};
const front=(x,y,z,line,slope=.55)=>z*slope+(line-y); // positive in the face area
HAIR.short=(x,y,z)=>smax(smax(skull(x,y,z,.014)+strands(x,y,z),-(y+.05),.02),front(x,y,z,.030),.018);
HAIR.buzz=(x,y,z)=>smax(smax(skull(x,y,z,.004),-(y+.045),.01),front(x,y,z,.034),.008);
HAIR.quiff=(x,y,z)=>{let d=smax(smax(skull(x,y,z,.010)+strands(x,y,z),-(y+.035),.02),front(x,y,z,.034),.015);return smin(d,ell(x+.01,y-.128,z-.052+.25*x*x,.070,.036,.060)+strands(x,z,y,18,.003),.03)};
HAIR.curls=(x,y,z)=>{const b=(Math.sin(x*95+1)*Math.sin(y*95)*Math.sin(z*95+2))*.008;return smax(smax(skull(x,y,z,.036)+b,-(y+.075),.03),front(x,y,z,.040,.5),.03)};
const cutFace=(d,x,y,z,line,slope,hw)=>smax(d,-Math.max(-front(x,y,z,line,slope),Math.abs(x)-hw,-z-.005),.014);
HAIR.bob=(x,y,z)=>{let d=smax(skull(x,y,z,.018)+strands(x,y,z,34),-(y+.03),.02);d=smin(d,smax(ell(x,y+.045,z+.022,.120,.110,.108)+strands(x,y,z,34),-(y+.125),.02),.03);return cutFace(d,x,y,z,.050,.30,.080+.04*Math.max(0,-y))};
HAIR.long=(x,y,z)=>{let d=smax(skull(x,y,z,.017)+strands(x,y,z,34),-(y+.03),.02);d=smin(d,smax(ell(x,y+.13,z+.062,.118,.22,.066)+strands(x,y,z,30,.003),-(y+.31),.03),.04);d=smin(d,cap(Math.abs(x),y,z,.093,.0,.010,.106,-.235,.045,.024)+strands(x,y,z,30,.002),.025);return cutFace(d,x,y,z,.050,.30,.078+.10*Math.max(0,-y))};
HAIR.ponytail=(x,y,z)=>{let d=smax(smax(skull(x,y,z,.011)+strands(x,y,z,34),-(y+.045),.02),front(x,y,z,.040),.015);d=smin(d,ell(x,y-.055,z+.145,.026,.026,.026),.02);return smin(d,cap(x,y,z,0,.045,-.160,0,-.16,-.185,.026+.012*Math.sin(clamp((-y+.05)/.2)*3.14))+strands(x,y,z,20,.002),.02)};
HAIR.bun=(x,y,z)=>{let d=smax(smax(skull(x,y,z,.011)+strands(x,y,z,34),-(y+.045),.02),front(x,y,z,.040),.015);return smin(d,ell(x,y-.130,z+.070,.046,.040,.046)+Math.sin(Math.atan2(x,z+.07)*3+y*70)*.002,.015)};
const beard=(x,y,z)=>smax(smax(ell(x,y+.055,z-.022,.074,.074,.082)+Math.sin(x*200)*Math.sin(y*180)*.0012,y+.022+.25*Math.max(0,z-.06),.012),-Math.min(ell(x,y+.066,z-.098,.026,.011,.03),1),.006);
const bodyF=(x,y,z)=>{const a=Math.abs(x),ly=y,zc=-.05-.16*clamp((ly-.08)/.5);let d=ell(x,y-.36,z-zc-.012,.165,.235,.108);d=smin(d,ell(x,y-.12,z+.045,.158,.115,.115),.08);d=smin(d,cap(a,y,z,.02,.555,-.165,.158,.512,-.150,.052),.05);return smin(d,cap(x,y,z,0,.55,-.17,0,.62,-.165,.052),.03)};
const legsF=(x,y,z)=>{const a=Math.abs(x);let d=cap(a,y,z,.080,.090,-.01,.115,.165,.40,.074-.012*clamp(z/.4));d=smin(d,ell(x,y-.09,z+.05,.165,.095,.115),.05);d=smin(d,cap(a,y,z,.115,.160,.40,.105,-.12,.56,.050),.03);return d};
const shoeF=(x,y,z)=>{const a=Math.abs(x);return smax(ell(a-.105,y+.155,z-.61,.046,.046,.110),-(y+.185),.015)};
const handF=(x,y,z)=>smin(ell(x,y-.045,z,.036,.052,.022),cap(x,y,z,.025,.03,.008,.040,.065,.020,.011),.012);

// On a bike: knees out, feet back on the pegs, and a helmet
const legsB=(k,a)=>(x,y,z)=>{const q=Math.abs(x);let d=cap(q,y,z,.078,.092,-.02,k[0],k[1],k[2],.076-.014*clamp(z/.3));d=smin(d,ell(x,y-.09,z+.05,.160,.098,.118),.06);return smin(d,cap(q,y,z,k[0],k[1],k[2],a[0],a[1],a[2],.054),.035)};
const shoeB=a=>(x,y,z)=>{const q=Math.abs(x);return smin(smax(ell(q-a[0],y-a[1]+.035,z-a[2]-.055,.046,.050,.120),-(y-a[1]+.075),.015),cap(q,y,z,a[0],a[1],a[2],a[0],a[1]+.13,a[2]+.03,.051),.02)};
const helmF=full=>(x,y,z)=>{let o=ell(x,y-.030,z+.012,.132,.142,.152);if(full)o=smin(o,ell(x,y+.048,z-.045,.092,.070,.118),.05);let d=smax(o,-(o+.030),.004);d=smax(d,-(y+(full?.118:.062)+.10*Math.min(0,z)),.008);
  return smax(d,-(full?box(x,y-.004,z-.13,.100,.046,.115,.030):box(x,y+.045,z-.12,.093,.110,.125,.045)),.010)};
export class Rider{
  constructor(o,role='passenger',ride=null){this.ride=ride;
    this.o={kind:'person',skin:SKINS[2],hair:'short',hairColor:HAIRC[1],top:TOPS[2],acc:'none',beard:false,...o};this.role=role;this.g=new THREE.Group();this.t=Math.random()*50;this.blink=2;this.yaw=0;this.pitch=0;this.roll=0;this.ty=0;this.tp=0;this.look=0;this.talk=0;this.cheer=0;this.joy=.3;this.lean=0;this.nod=0;this.mouth=0;this.spd=0;
    this.o.kind==='person'?this.person():this.pet();this.g.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}});
  }
  mk(g,m,p=this.g){const q=new THREE.Mesh(g,m);p.add(q);return q}
  person(){
    const o=this.o,sk=this.sk=M({color:o.skin,roughness:.55}),top=this.top=M({color:o.top,roughness:.85}),hr=M({color:o.hairColor,roughness:.58}),dark=M({color:'#1c2230',roughness:.9});
    this.up=new THREE.Group();this.g.add(this.up);
    const trunk=this.mk(geo('body',()=>iso(bodyF,[-.24,-.02,-.30],[.24,.64,.14],.0135)),top,this.up);const R=this.ride,rk=R&&R.kind+(R.grip?'f':'b');this.mk(R?geo('legs'+rk,()=>iso(legsB(R.k,R.a),[-.37,R.a[1]-.07,-.20],[.37,.22,.48],.014)):geo('legs',()=>iso(legsF,[-.22,-.20,-.20],[.22,.27,.66],.015)),M({color:R?.kind==='sport'?'#1b1c20':'#2c3646',roughness:R?.kind==='sport'?.6:.9}));this.mk(R?geo('shoe'+rk,()=>iso(shoeB(R.a),[-.32,R.a[1]-.10,R.a[2]-.09],[.32,R.a[1]+.22,R.a[2]+.20],.012)):geo('shoe',()=>iso(shoeF,[-.17,-.21,.48],[.17,-.08,.75],.012)),M({color:R?'#2a2320':'#e9e4d8',roughness:.7}));
    const h=this.head=new THREE.Group();h.position.set(0,.785,-.135);this.up.add(h);this.mk(R?geo('headB',()=>iso((x,y,z)=>smax(headF(x,y,z),-(y+.115),.01),[-.13,-.14,-.16],[.13,.16,.16],.0062)):geo('head',()=>iso(headF,[-.13,-.24,-.16],[.13,.16,.16],.0062)),sk,h);if(R){h.position.set(0,.745,-.105);this.mk(geo('gaiter',()=>new THREE.CapsuleGeometry(.064,.13,8,20).rotateX(.30).translate(0,.625,-.150)),M({color:'#17181b',roughness:.95}),this.up);this.trunk=[trunk,this.up.children[this.up.children.length-1]]}
    if(R)this.helmet(R,h,o);
    if(o.hair!=='none'&&(!R||['bob','long'].includes(o.hair)))this.mk(geo('h_'+o.hair,()=>iso(HAIR[o.hair],[-.17,-.36,-.25],[.17,.20,.17],.0078)),hr,h);
    if(o.beard)this.mk(geo('beard',()=>iso(beard,[-.10,-.16,-.08],[.10,.01,.14],.006)),hr,h);
    // eyes
    this.eyes=[];const wt=M({color:'#f7f5f0',roughness:.18}),ir=M({color:o.eye||'#4a2f1c',roughness:.12}),bk=M({color:'#0b0908',roughness:.08});
    for(const s of[-1,1]){const e=new THREE.Group();e.position.set(s*.0365,.008,.0795);h.add(e);const b=new THREE.Group();e.add(b);this.mk(geo('eb',()=>new THREE.SphereGeometry(.0185,20,16)),wt,b);this.mk(geo('ei',()=>new THREE.SphereGeometry(.0186,20,12,0,6.3,0,.74).rotateX(Math.PI/2)),ir,b);this.mk(geo('ep',()=>new THREE.SphereGeometry(.0188,16,8,0,6.3,0,.38).rotateX(Math.PI/2)),bk,b);
      const lid=this.mk(geo('el',()=>new THREE.SphereGeometry(.0199,20,12,0,6.3,0,1.35)),sk,e);const brow=this.mk(geo('br',()=>tube([[-.020,-.003,-.004],[0,.003,.003],[.020,-.002,-.005]],.0036,6,false,10)),hr,h);brow.position.set(s*.037,.040,.100);brow.rotation.z=-s*.06;this.eyes.push({e,b,lid,brow,s})}
    // mouth
    const lip=M({color:new THREE.Color(o.skin).lerp(new THREE.Color('#a3322e'),.45),roughness:.45});this.smile=this.mk(geo('sm',()=>tube([[-.031,.010,-.013],[-.016,-.003,-.001],[0,-.0070,.002],[.016,-.003,-.001],[.031,.010,-.013]],.0036,8,false,20)),lip,h);this.smile.position.set(0,-.056,.1015);
    this.maw=this.mk(geo('mw',()=>new THREE.SphereGeometry(1,20,12)),M({color:'#3b0d0c',roughness:.6}),h);this.maw.position.set(0,-.062,.0935);this.teeth=this.mk(geo('th',()=>new THREE.CapsuleGeometry(.0032,.022,4,8).rotateZ(Math.PI/2)),wt,h);this.teeth.position.set(0,-.0545,.1005);
    if(!R||['sunglasses','glasses'].includes(o.acc))this.accessory(o.acc,h);
    // arms
    this.arms=[-1,1].map(s=>{const u=this.mk(geo('ua',()=>new THREE.CapsuleGeometry(.043,.24,6,14).translate(0,.13,0)),top,this.up),f=this.mk(geo('fa',()=>new THREE.CapsuleGeometry(.034,.22,6,14).translate(0,.12,0)),sk,this.up),hd=this.mk(geo('hd',()=>iso(handF,[-.06,-.02,-.04],[.06,.11,.045],.0062)),R?M({color:'#26201c',roughness:.75}):sk,this.up);return{s,u,f,hd,p:new THREE.Vector3(s*.11,.27,.20),q:new THREE.Vector3(s*.11,.27,.20)}});
    this.scarf=this.mk(geo('sc',()=>new THREE.TorusGeometry(.066,.030,12,28).rotateX(Math.PI/2+.15)),M({color:o.scarf||'#c23b2c',roughness:.95}),this.up);this.scarf.position.set(0,.605,-.150);this.tailS=this.mk(geo('sct',()=>new THREE.CapsuleGeometry(.024,.26,4,10).scale(1,1,.45).translate(0,-.14,0)),this.scarf.material,this.up);this.tailS.position.set(.045,.60,-.20);this.scarf.visible=this.tailS.visible=false;
  }
  helmet(R,h,o){
    const full=R.kind==='sport',m=this.shell=patch(new THREE.MeshPhysicalMaterial({color:R.color||'#ece6d8',roughness:.22,clearcoat:1,clearcoatRoughness:.05}),{key:'helm',mask:'0.',fc:'gAO=.9;'}),q=this.mk(geo('helm'+full,()=>iso(helmF(full),[-.17,-.15,-.20],[.17,.20,.20],.0088)),m,h);
    if(full&&R.grip)this.visor=this.mk(geo('visor',()=>iso((x,y,z)=>smax(Math.abs(smin(ell(x,y-.030,z+.012,.132,.142,.152),ell(x,y+.048,z-.045,.092,.070,.118),.05)+.010)-.0075,box(x,y-.004,z-.11,.112,.054,.125,.030),.004),[-.15,-.08,-.03],[.15,.08,.19],.0070)),M({color:'#0c0a10',roughness:.05,metalness:.75}),h);
    else if(!full){this.mk(geo('peak',()=>iso((x,y,z)=>smax(smax(Math.abs(y-.085-.12*(z-.13)+1.6*x*x)-.0045,-(z-.10),.004),Math.hypot(x*.95,z-.075)-.118,.006),[-.13,.02,.08],[.13,.13,.21],.0075)),M({color:'#17171a',roughness:.6}),h)}
  }
  accessory(a,h){
    const dk=M({color:'#101114',roughness:.15,metalness:.2}),gold=M({color:'#d2a94c',roughness:.25,metalness:1});
    if(a==='sunglasses'||a==='glasses'){const lens=a==='sunglasses'?M({color:'#0a0a0c',roughness:.05,metalness:.6}):null;for(const s of[-1,1]){const x=s*.0375;if(lens)this.mk(geo('ln',()=>iso((x,y,z)=>smax(box(x,y,0,.027,.021,1,.015),Math.abs(z+x*x*3)-.003,.002),[-.035,-.03,-.015],[.035,.03,.01],.0035)),lens,h).position.set(x,.006,.112);this.mk(geo('lr',()=>new THREE.TorusGeometry(.0255,.0022,8,30).scale(1.06,.86,1)),a==='glasses'?dk:gold,h).position.set(x,.006,.113);
        this.mk(geo('tm'+s,()=>tube([[s*.064,.012,.108],[s*.094,.014,.075],[s*.104,.010,.01],[s*.102,-.004,-.02]],.0024,6,false,16)),a==='glasses'?dk:gold,h)}this.mk(geo('bg',()=>tube([[-.013,.010,.116],[0,.014,.119],[.013,.010,.116]],.0022,6,false,8)),a==='glasses'?dk:gold,h)}
    if(a==='cap'){const m=M({color:'#22324a',roughness:.85});this.mk(geo('cp',()=>iso((x,y,z)=>smin(smax(skull(x,y-.004,z,.021),.050-y-.12*z,.010),smax(ell(x,y-.063-1.6*x*x*-1*0+.9*x*x,z-.135,.082,.007,.085),-(z-.07),.01),.012),[-.14,.02,-.16],[.14,.19,.24],.0075)),m,h)}
    if(a==='beanie'){const m=M({color:'#b8452e',roughness:.98});this.mk(geo('bn',()=>iso((x,y,z)=>{const r=Math.sin(Math.atan2(x,z+.016)*30)*.0014;return smin(smin(smax(skull(x,y-.010,z,.022)+r,.044-y-.15*z*-1,.012),Math.abs(skull(x,y-.006,z,.026))-.006+Math.max(0,Math.abs(y-.062+.10*z*-1)-.022)*2,.012),ell(x,y-.175,z+.020,.028,.028,.028)+Math.sin(x*400)*Math.sin(y*400)*.002,.008)},[-.15,.01,-.18],[.15,.22,.15],.0075)),m,h)}
    if(a==='sun hat'){const m=M({color:'#e6cf9a',roughness:.95});this.mk(geo('sh',()=>iso((x,y,z)=>{const r=Math.hypot(x,z+.016);return smin(smax(skull(x,y-.008,z,.020),.055-y,.010),smax(Math.abs(y-.060+.35*(r-.1)*(r-.1)*3+.012*Math.sin(Math.atan2(x,z)*3))-.005,r-.225,.006),.02)},[-.24,-.02,-.26],[.24,.20,.23],.0095)),m,h);this.mk(geo('sb',()=>new THREE.TorusGeometry(.117,.011,8,40).rotateX(Math.PI/2).scale(1,1.1,1.14)),M({color:'#7a2d2a',roughness:.9}),h).position.set(0,.075,-.016)}
    if(a==='headphones'){const m=M({color:'#efe9dc',roughness:.4});this.mk(geo('hp',()=>new THREE.TorusGeometry(.124,.009,10,40,Math.PI).scale(.94,1.12,1)),m,h).position.set(0,.010,-.012);for(const s of[-1,1])this.mk(geo('hq',()=>new THREE.CapsuleGeometry(.031,.012,6,20).rotateZ(Math.PI/2)),m,h).position.set(s*.115,.004,-.004)}
    if(a==='flower'){const g=new THREE.Group();g.position.set(.088,.075,.030);g.rotation.y=1.0;h.add(g);const p=M({color:'#f3efe6',roughness:.8});for(let i=0;i<7;i++){const q=this.mk(geo('fl',()=>new THREE.SphereGeometry(1,10,8).scale(.0105,.019,.004).translate(0,.020,0)),p,g);q.rotation.z=i*.8976}this.mk(geo('fc',()=>new THREE.SphereGeometry(.010,12,8)),M({color:'#e9a91f',roughness:.8}),g)}
  }
  pet(){
    const o=this.o,cat=o.kind==='cat',fur=this.sk=M({color:o.fur||(cat?FURS[4]:FURS[0]),roughness:.95}),pale=M({color:new THREE.Color(o.fur||(cat?FURS[4]:FURS[0])).lerp(new THREE.Color('#fff4e2'),.6),roughness:.95}),blk=M({color:'#0d0b0b',roughness:.15});this.up=new THREE.Group();this.g.add(this.up);const k=cat?.80:1;this.up.scale.setScalar(k);
    const fz=(x,y,z)=>Math.sin(x*120)*Math.sin(y*110)*Math.sin(z*115)*.0025;
    this.mk(geo('dog',()=>iso((x,y,z)=>{const a=Math.abs(x);let d=ell(x,y-.36,z-.005,.125,.20,.120);d=smin(d,ell(x,y-.17,z+.07,.150,.13,.155),.08);d=smin(d,cap(a,y,z,.070,.33,.07,.072,.07,.13,.036),.03);d=smin(d,ell(a-.072,y-.055,z-.155,.038,.030,.055),.02);d=smin(d,ell(a-.12,y-.09,z-.02,.055,.065,.12),.03);d=smin(d,cap(x,y,z,0,.48,.0,0,.60,.02,.070),.05);return d+fz(x,y,z)},[-.21,0,-.27],[.21,.68,.24],.0135)),fur,this.up);
    this.mk(geo('bib',()=>iso((x,y,z)=>ell(x,y-.40,z-.062,.078,.135,.075)+fz(x,y,z),[-.1,.22,-.05],[.1,.56,.16],.012)),pale,this.up);
    const h=this.head=new THREE.Group();h.position.set(0,.66,.04);this.up.add(h);
    this.mk(geo(cat?'cath':'dogh',()=>iso(cat?(x,y,z)=>{const a=Math.abs(x);let d=ell(x,y,z,.098,.085,.088);d=smin(d,ell(x,y+.030,z-.072,.042,.030,.032),.03);return d+fz(x,y,z)*.5}:(x,y,z)=>{let d=ell(x,y-.01,z,.088,.082,.095);d=smin(d,cap(x,y,z,0,-.022,.06,0,-.030,.150,.040),.05);d=smin(d,ell(x,y+.062,z-.09,.030,.018,.07),.02);return d+fz(x,y,z)*.5},[-.13,-.12,-.12],[.13,.12,.22],.0075)),fur,h);
    this.mk(geo('ns',()=>new THREE.SphereGeometry(1,16,12)),blk,h).position.set(0,cat?-.018:-.012,cat?.104:.190);h.children.at(-1).scale.set(cat?.011:.020,cat?.008:.015,cat?.008:.014);
    this.eyes=[];for(const s of[-1,1]){const e=new THREE.Group();e.position.set(s*(cat?.040:.040),cat?.012:.026,cat?.070:.074);h.add(e);const b=new THREE.Group();e.add(b);if(cat)this.mk(geo('ce',()=>new THREE.SphereGeometry(.0165,16,12)),M({color:'#b7c43a',roughness:.1}),b);this.mk(geo(cat?'cp2':'de',()=>cat?new THREE.SphereGeometry(1,12,10).scale(.0045,.012,.006).translate(0,0,.0125):new THREE.SphereGeometry(.0145,16,12)),blk,b);const lid=this.mk(geo('dl',()=>new THREE.SphereGeometry(.0178,16,10,0,6.3,0,1.35)),fur,e);this.eyes.push({e,b,lid,s})}
    this.ears=[-1,1].map(s=>{const g=new THREE.Group();g.position.set(s*(cat?.055:.075),cat?.062:.052,cat?-.01:-.005);h.add(g);this.mk(geo(cat?'cer':'der',()=>cat?new THREE.ConeGeometry(.034,.075,12).scale(1,1,.45).translate(0,.028,0):new THREE.SphereGeometry(1,16,12).scale(.034,.078,.014).translate(0,-.062,0)),fur,g);g.rotation.z=s*(cat?-.28:.35);return{g,s}});
    if(!cat){this.tongue=this.mk(geo('tg',()=>new THREE.CapsuleGeometry(.017,.05,4,12).scale(1,1,.3).translate(0,-.03,0)),M({color:'#e4727c',roughness:.35}),h);this.tongue.position.set(.012,-.062,.155);this.tongue.rotation.x=-.5}
    this.mk(geo('col',()=>new THREE.TorusGeometry(.078,.010,10,30).rotateX(Math.PI/2-.2)),M({color:'#b8332a',roughness:.6}),this.up).position.set(0,.565,.015);this.mk(geo('tag',()=>new THREE.CylinderGeometry(.015,.015,.004,16).rotateX(Math.PI/2)),M({color:'#e2b84e',metalness:1,roughness:.25}),this.up).position.set(0,.535,.095);
  }
  static E=new THREE.Euler();static Q=new THREE.Quaternion();static A=new THREE.Vector3();static B=new THREE.Vector3();static C=new THREE.Vector3();static UP=new THREE.Vector3(0,1,0);
  limb(m,a,b){m.position.copy(a);m.quaternion.setFromUnitVectors(Rider.UP,Rider.C.subVectors(b,a).normalize())}
  /** c: lateral & forward g, steer angle, speed (m/s), look targets, winter flag */
  update(dt,c){
    this.t+=dt;const t=this.t,o=this.o;this.spd=c.speed;this.lean=damp(this.lean,clamp(c.gx*.13,-.22,.22),5,dt);this.fw=damp(this.fw||0,clamp(c.gz*.07,-.12,.12),5,dt);
    const R=this.ride,sit=R?R.t*(o.kind==='person'?1:.18)*(c.sit??1):0;this.sit=damp(this.sit??sit,sit,4,dt);this.up.rotation.z=R?this.lean*.35:this.lean;this.up.rotation.x=this.sit-this.fw*(R?.6:1)+Math.sin(t*1.7)*.006;const b=Math.sin(t*9)*c.rough*.010;this.up.position.y=b;
    // where to look
    this.look-=dt;if(this.look<0){this.look=1.6+Math.random()*4;const r=Math.random();if(this.role==='driver'){this.ty=r<.75?0:(Math.random()-.5)*.8;this.tp=0}else{this.ty=r<.30?c.toDriver:r<.55?c.toSun:r<.8?(Math.random()-.5)*1.5:0;this.tp=(Math.random()-.4)*.14}}
    if(this.talk>0){this.talk-=dt;if(this.role!=='driver')this.ty=lerp(this.ty,c.toDriver,.05)}
    const steerLook=this.role==='driver'?c.steer*.55:0;this.yaw=damp(this.yaw,clamp(this.ty+steerLook,-1.1,1.1),4.5,dt);this.pitch=damp(this.pitch,this.tp-this.cheer*.12,4,dt);
    this.head.rotation.set(-this.sit*(R?.88:0)-this.pitch+Math.sin(t*6.2)*.03*(this.talk>0?1:0)+c.beat*.05,this.yaw,-this.lean*.75+Math.sin(t*.7)*.02,'YXZ');
    this.blink-=dt;if(this.blink<-.13)this.blink=1.6+Math.random()*3.5;const cl=this.blink<0?1-Math.abs(this.blink+.065)/.065:0,sq=clamp(this.joy*.35+(c.speed>45?.12:0));
    for(const e of this.eyes){e.b.rotation.set(-this.tp*.5,clamp((this.ty-this.yaw)*.6,-.45,.45),0);e.lid.rotation.x=lerp(-.55+sq*.55,.95,cl);if(e.brow){e.brow.position.y=.040+this.cheer*.008+(this.talk>0?Math.sin(t*5)*.0025:0)}}
    if(o.kind==='person'){
      const op=this.talk>0?Math.max(0,Math.sin(t*17)*.5+Math.sin(t*11.3)*.35+.25):0;this.mouth=damp(this.mouth,Math.max(op*.75,this.cheer*.95),22,dt);this.joy=damp(this.joy,c.joy,1,dt);const m=this.mouth;
      this.maw.scale.set(.0205-.003*m,.0015+.0145*m,.010);this.maw.position.y=-.0600-.008*m;this.maw.visible=m>.06;this.teeth.visible=m>.22;this.smile.scale.set(1+.10*this.joy,.55+1.0*this.joy,1);this.smile.position.y=-.057-.016*m;
      this.cheer=Math.max(0,this.cheer-dt*.55);const ch=smooth(0,.35,this.cheer);
      for(const a of this.arms){const s=a.s,sh=Rider.A.set(s*.172,.505,-.150),tg=a.q;
        if(!R&&this.role==='driver'&&c.wheel){const an=clamp(c.steer*1.5,-1.35,1.35),q=(s>0?.42:Math.PI-.42)-an*1;const w=c.wheel;tg.set(w.x+Math.cos(q)*.165,w.y+Math.sin(q)*.165*.91,w.z-Math.sin(q)*.165*-.41-.035)}
        else if(R){const ch2=R.grip?0:ch,w=Rider.C;if(R.grip)w.copy(c.hold[s>0?1:0]);else w.set(s*R.h[0],R.h[1],R.h[2]);w.sub(this.up.position).applyQuaternion(Rider.Q.setFromEuler(this.up.rotation).invert());tg.set(lerp(w.x,s*.30+Math.sin(t*7+s)*.05,ch2),lerp(w.y,1.02,ch2),lerp(w.z,.02,ch2))}
        else{const wave=Math.sin(t*7+s)*.05;tg.set(s*lerp(.115,.30,ch)+wave*ch,lerp(.215+Math.sin(t*1.3+s)*.004,1.02,ch),lerp(.235,.02,ch));if(s===c.door&&ch<.5&&c.elbow)tg.set(s*.30,.50,.10);if(this.talk>0&&s!==c.door)tg.y+=.10+.05*Math.sin(t*4.3),tg.z+=.04}
        a.p.lerp(tg,1-Math.exp(-dt*(R?.grip?60:this.role==='driver'?22:7)));const d=Rider.B.subVectors(a.p,sh),L=Math.min(d.length(),.515),U1=.265,F1=.255;d.normalize();const ca=(U1*U1+L*L-F1*F1)/(2*U1*L),pole=Rider.C.set(s*(R?1.15:.75),-1,R?-.1:-.35).addScaledVector(d,-d.dot(Rider.C)).normalize();
        const el=new THREE.Vector3().copy(sh).addScaledVector(d,U1*ca).addScaledVector(pole,U1*Math.sqrt(Math.max(0,1-ca*ca))),wr=new THREE.Vector3().copy(sh).addScaledVector(d,L);this.limb(a.u,sh,el);this.limb(a.f,el,wr);a.hd.position.copy(wr);a.hd.quaternion.copy(a.f.quaternion);a.hd.scale.x=-s}
      if(c.winter!==this.win){this.win=c.winter;this.scarf.visible=this.tailS.visible=c.winter;for(const a of this.arms)a.f.material=c.winter||R?this.top:this.sk}
      if(c.winter){const w=clamp(c.speed/30);this.tailS.rotation.x=lerp(.1,1.35,w)+Math.sin(t*(5+w*12))*.14*w;this.tailS.rotation.z=Math.sin(t*(4+w*9))*.16*w}
    }else{this.cheer=Math.max(0,this.cheer-dt*.5);const w=clamp(c.speed/28);for(const e of this.ears)if(o.kind==='dog'){e.g.rotation.x=lerp(0,1.15,w)+Math.sin(t*(6+w*15)+e.s)*.16*(.2+w);e.g.rotation.z=e.s*(.35+w*.35)}else{e.g.rotation.x=w*.4;}
      if(this.tongue){this.tongue.scale.y=1+w*.5+Math.sin(t*9)*.08;this.tongue.rotation.x=-.5+w*.9+Math.sin(t*8)*.10}}
  }
}
