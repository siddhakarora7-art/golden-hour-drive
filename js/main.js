// Starts the game and connects the keyboard, mouse and Claude's page features to it.
import {Game,SEASONS} from './game.js';
import {UI} from './ui.js';
import {clamp} from './util.js';
const $=id=>document.getElementById(id),bar=$('bar').firstElementChild,msg=$('loadmsg');
const progress=(t,p)=>{msg.textContent=t;bar.style.width=p*100+'%';return new Promise(r=>setTimeout(r,24))};
const use=async n=>{try{return window.claude?.use?await window.claude.use(n):null}catch{return null}};
async function start(){
  await progress('Finding the map',.01);
  await Promise.race([Promise.all(['600','700','800','900'].map(w=>document.fonts.load(`${w} 40px Overpass`))),new Promise(r=>setTimeout(r,3500))]).catch(()=>{});
  const g=new Game($('view')),claude={};if(matchMedia('(prefers-reduced-motion:reduce)').matches&&!g.save.seen)g.save.shake=0;g.save.seen=true;
  await g.boot(progress);const ui=new UI(g,claude);window.__game=g;window.__ui=ui;
  for(const n of['sample','tts','dictation','downloads'])use(n).then(c=>{claude[n]=c});
  use('desktop').then(async d=>{try{if(d&&await d.install.state()==='available')claude.desktop=d}catch{}});
  keys(g,ui);pointer(g,ui);addEventListener('resize',()=>{g.pw=0});
  let last=performance.now(),dead=0;const loop=now=>{requestAnimationFrame(loop);const dt=clamp((now-last)/1000,.001,.05);last=now;if(document.hidden||window.__hold)return;try{g.frame(dt);dead=0}catch(e){if(dead++<3)console.error(e.stack||e)}};requestAnimationFrame(loop);
  document.addEventListener('visibilitychange',()=>{const c=g.audio.c;if(c)document.hidden?c.suspend():c.resume();if(document.hidden){g.keys={};g.audio.horn(false)}});
  // Phones can leave sound paused after a call or a trip to another app; the next touch brings it back.
  for(const q of['pointerup','touchend'])addEventListener(q,()=>{const c=g.audio.c;if(c&&c.state!=='running'&&c.state!=='closed')c.resume().catch(()=>{})},{passive:true});
  $('load').classList.add('gone');setTimeout(()=>$('load').remove(),1300);
}
function keys(g,ui){
  const typing=e=>/^(INPUT|TEXTAREA)$/.test(e.target.tagName)&&e.target.type!=='range'&&e.target.type!=='color';
  addEventListener('keydown',e=>{
    if(typing(e)){if(e.code==='Escape'){e.target.blur();e.preventDefault()}return}if(e.metaKey||e.ctrlKey||e.altKey)return;const m=g.mode,c=e.code;
    if(!$('shot').hidden){if(c==='Escape'){$('shot').hidden=true;e.preventDefault()}return}
    if(m==='title'){if(c==='Enter'&&e.target.tagName!=='BUTTON'){g.audio.start();g.audio.engine(g.save.car);ui.go()}return}
    if(m==='menu'){if(c==='Escape'||c==='KeyM'&&ui.tab==='map'){ui.menu(false);e.preventDefault()}return}
    if(e.target.tagName==='BUTTON'&&(c==='Enter'||c==='Space')&&m!=='drive')return;
    if(g.fin){if(c==='Escape')g.leaveChase();else if((c==='Space'||c==='Enter')&&e.repeat)e.preventDefault();return}
    if(['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Tab','Backspace','Slash'].includes(c))e.preventDefault();
    g.keys[c]=true;if(e.repeat)return;
    if(m==='photo'){if(c==='Escape'||c==='KeyP')ui.photo(false);else if(c==='Enter'||c==='Space')ui.shoot();return}
    if(!$('views').hidden&&c==='Escape'){ui.views(false);return}
    if(g.vista&&c==='Escape'){g.endVista();return}
    const A={KeyC:'cam',KeyV:'views',KeyX:'auto',KeyP:'photo',KeyM:'map',KeyL:'lights',KeyE:'next',KeyQ:'prev',Backspace:'reset'}[c];if(A)return ui.act(A);
    if(c==='Escape'||c==='Tab')ui.menu(true);else if(c==='KeyT'||c==='Enter'){e.preventDefault();ui.chat(true)}else if(c==='KeyG'&&ui.cl.dictation){ui.chat(true);ui.dictate()}else if(c==='KeyH')g.audio.horn(true);
    else if(/^Digit[1-4]$/.test(c)){const s=SEASONS[+c[5]-1];g.setSeason(s);ui.toast(s[0].toUpperCase()+s.slice(1))}else if(c==='BracketLeft'||c==='BracketRight'){g.scrub=c==='BracketLeft'?-1:1;if(g.save.timeMode==='sunset')g.setTimeMode('freeze')}
  });
  addEventListener('keyup',e=>{g.keys[e.code]=false;if(e.code==='KeyH')g.audio.horn(false);if(e.code.startsWith('Bracket'))g.scrub=0});
  addEventListener('blur',()=>{g.keys={};g.scrub=0;g.audio.horn(false)});
}
function pointer(g,ui){
  const v=$('view');let d=null;v.addEventListener('pointerdown',e=>{d=[e.clientX,e.clientY];v.setPointerCapture(e.pointerId);v.focus();if(!$('talkbar').hidden)ui.chat(false);if(!$('views').hidden)ui.views(false)});
  v.addEventListener('pointermove',e=>{if(!d)return;const x=e.clientX-d[0],y=e.clientY-d[1];d=[e.clientX,e.clientY];if(g.mode==='photo'){const k=.0022*g.pf.fov/50;g.pf.y+=x*k;g.pf.x=clamp(g.pf.x+y*k,-1.5,1.5)}else if(g.mode==='drive'){g.look.x+=x*.0052;g.look.y=clamp(g.look.y+y*.0035,-.5,1.1);g.look.t=0}else{g.spinX=(g.spinX||0)+x*.006}});
  for(const q of['pointerup','pointercancel'])v.addEventListener(q,()=>d=null);v.addEventListener('contextmenu',e=>e.preventDefault());
  v.addEventListener('wheel',e=>{if(g.mode==='photo'){g.pf.fov=clamp(g.pf.fov+e.deltaY*.03,12,95)}},{passive:true});
}
start().catch(e=>{console.error(e);msg.textContent=/WebGL/i.test(e?.message||'')?window.__native?'3D graphics couldn’t start. Close the app and open it again.':'This browser couldn’t start 3D graphics. Try Chrome, Edge or Safari with hardware acceleration on.':'Something went wrong while loading. '+(window.__native?'Close the app and open it again.':'Reload the page to try again.')});
