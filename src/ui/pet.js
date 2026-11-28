const $=id=>document.getElementById(id);let state, received=0, speechEnd=Date.now()+5000, speech='另一个你已经上线。', down=null, dragging=false;
let packKey='',frames={},framesReady=false,blinkReady=false;
const imageCache=new Map();
function preloadImage(source){if(!imageCache.has(source)){const image=new Image();image.src=source;imageCache.set(source,image.decode().then(()=>source));}return imageCache.get(source);}
function applyLayout(l){if(!l)return;Object.assign($('character').style,{left:l.image.x+'px',top:l.image.y+'px',width:l.image.width+'px',height:l.image.height+'px',bottom:'auto',transform:'none'});Object.assign($('bubble').style,{left:l.bubble.x+'px',top:l.bubble.y+'px',width:l.bubble.width+'px',height:l.bubble.height+'px'});}
const motionPreference=matchMedia('(prefers-reduced-motion: reduce)');
const blink=new BlinkController({render:frame=>{if(frames[frame])$('character').src=frames[frame];}});
function refreshAnimation(){const enabled=!!(state?.settings.animation&&state.visible&&!document.hidden&&!motionPreference.matches);document.body.classList.toggle('animate',enabled&&!down&&!state?.celebrating&&!state?.woodfishStriking);document.body.classList.toggle('still',!enabled);blink.setEnabled(enabled&&framesReady&&blinkReady&&!down&&!state?.celebrating&&state.characterState!=='dragged');}
async function loadFrames(pack){
 const key=JSON.stringify(pack);if(!pack)return;if(key===packKey){if(framesReady)applyLayout(state.petLayout);return;}packKey=key;framesReady=false;blinkReady=false;blink.setEnabled(false);
 for(const url of pack.preload??[])preloadImage(url).catch(()=>{});
 try{
  const open=await preloadImage(pack.open);if(key!==packKey)return;frames={open};applyLayout(state.petLayout);$('character').src=open;$('character').classList.add('ready');framesReady=true;
  if(pack.blinkAvailable){try{const [half,closed]=await Promise.all([preloadImage(pack.half),preloadImage(pack.closed)]);if(key!==packKey)return;Object.assign(frames,{half,closed});blinkReady=true;}catch{console.warn('眨眼素材加载失败，保留静态站立。');}}
  refreshAnimation();
 }catch{console.error('人物图片无法加载：'+pack.open);}
}
function update(s){state=s;received=performance.now();if(s.speech){speech=s.speech;speechEnd=Date.now()+6000;}loadFrames(s.character);refreshAnimation();render();}
function render(){if(!state)return;const a=state.active;const picking=state.actionMenu,wood=state.idleMode==='woodfish'&&!a&&!picking;document.body.classList.toggle('celebrating',!!state.celebrating);document.body.classList.toggle('lying',state.character?.pose==='lying');$('activity-picker').hidden=!picking;$('woodfish').hidden=!wood;for(const id of ['speech','task','time'])$(id).hidden=picking||wood;$('activity-note').textContent=a?'计时中暂不切换待机动作':'仅切换待机动作，不开启计时';for(const b of document.querySelectorAll('[data-mode]')){b.disabled=!!a||(b.dataset.mode!=='woodfish'&&!state.availablePoses.includes(b.dataset.mode));if(b.dataset.mode==='lying')b.textContent=state.availablePoses.includes('lying')?'躺平':'躺平 · 待素材';}$('merit').textContent='功德 +'+state.woodfishCount;$('woodfish-strike').disabled=!!state.woodfishStriking;$('woodfish-strike').textContent=state.woodfishStriking?'叩…':'敲一下';$('woodfish-note').textContent=state.woodfishAvailable?'轻敲一下，放空一会儿':'';const showTimer=a&&state.settings.bubble;$('bubble').classList.toggle('hidden',!picking&&!wood&&!showTimer&&Date.now()>speechEnd);$('speech').textContent=showTimer?(a.recovered?'上次任务已恢复为暂停，中断时间未计入。':a.status==='paused'?'先歇一会儿，我在这里。':'我陪你一起完成。'):speech;$('task').textContent=showTimer?a.name:'';$('time').textContent=showTimer?format(a.mode==='countdown'?Math.max(0,a.targetMs-elapsed(a)):elapsed(a)):'';$('controls').hidden=!showTimer||picking||wood;$('pause').textContent=a?.status==='running'?'暂停':'继续';}
function elapsed(a){return a.elapsedMs+(a.status==='running'?performance.now()-received:0);}function format(ms){const s=Math.floor(ms/1000);return [Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(n=>String(n).padStart(2,'0')).join(':');}
window.clara.on(update);window.clara.call('get').then(update);setInterval(render,500);
$('character').addEventListener('pointerdown',e=>{if(e.button!==0)return;down={x:e.screenX,y:e.screenY};refreshAnimation();e.target.setPointerCapture(e.pointerId);});
$('character').addEventListener('pointermove',e=>{if(down&&!dragging&&Math.hypot(e.screenX-down.x,e.screenY-down.y)>4){dragging=true;document.body.classList.add('dragged');window.clara.call('drag-start',down);}});
function release(){if(!down)return;if(dragging){window.clara.call('drag-end');document.body.classList.remove('dragged');}else{window.clara.call('actions-toggle');render();}down=null;dragging=false;refreshAnimation();}
$('character').addEventListener('pointerup',release);$('character').addEventListener('pointercancel',release);window.addEventListener('blur',()=>{if(dragging)release();});
document.addEventListener('contextmenu',e=>{e.preventDefault();window.clara.call('menu');});$('panel').onclick=()=>window.clara.call('panel');$('pause').onclick=()=>window.clara.call(state.active.status==='running'?'pause':'resume');$('finish').onclick=()=>window.clara.call('finish');document.addEventListener('visibilitychange',refreshAnimation);motionPreference.addEventListener('change',refreshAnimation);window.addEventListener('pagehide',()=>blink.destroy());

$('actions-close').onclick=()=>window.clara.call('actions-toggle');$('woodfish-menu').onclick=()=>window.clara.call('actions-toggle');
for(const b of document.querySelectorAll('[data-mode]'))b.onclick=async()=>{const r=await window.clara.call('idle-mode',b.dataset.mode);if(r?.error)$('activity-note').textContent=r.error;};
$('woodfish-strike').onclick=async()=>{const r=await window.clara.call('woodfish-hit',{animate:!motionPreference.matches&&!document.hidden});if(r?.error)$('woodfish-note').textContent=r.error;};
