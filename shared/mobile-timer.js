(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ClaraMobileTimer=factory();})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 const INTERVAL=2400000,SNOOZE=300000;
 const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 const recordsEqual=(a,b)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
 class MobileTimer{
  constructor(saved={},now=()=>Date.now(),uuid=()=>crypto.randomUUID()){this.now=now;this.uuid=uuid;this.state={active:null,pending:{},movement:{elapsed:0,next:INTERVAL,pending:false},version:0,...saved};}
  elapsed(){const a=this.state.active;if(!a)return 0;return Math.min(a.targetMs||Infinity,a.elapsedMs+(a.status==='running'?Math.max(0,this.now()-a.anchorAt):0));}
  checkpoint(){const a=this.state.active;if(!a||a.status!=='running')return;const elapsed=this.elapsed(),delta=elapsed-a.elapsedMs;if(delta>0){const end=a.anchorAt+delta,last=a.segments.at(-1);if(last&&last.endedAt===a.anchorAt){last.endedAt=end;last.durationMs+=delta;}else a.segments.push({startedAt:a.anchorAt,endedAt:end,durationMs:delta});a.elapsedMs=elapsed;a.anchorAt=end;this.state.movement.elapsed+=delta;}if(this.state.movement.elapsed>=this.state.movement.next)this.state.movement.pending=true;}
  change(){this.state.version=Math.max(this.now(),this.state.version+1);}
  start({name,category,categoryId,mode='stopwatch',minutes=25}){if(this.state.active)throw Error('请先结束当前任务');if(typeof name!=='string'||!name.trim()||name.length>120)throw Error('请输入 1–120 字任务名称');if(!['stopwatch','countdown'].includes(mode)||mode==='countdown'&&(!Number.isFinite(minutes)||minutes<1||minutes>1440))throw Error('计时设置无效');const now=this.now();this.state.active={id:this.uuid(),name:name.trim(),category:category||'其他',categoryId:categoryId||null,mode,targetMs:mode==='countdown'?minutes*60000:null,startedAt:now,elapsedMs:0,anchorAt:now,status:'running',segments:[]};this.change();}
  pause(){this.checkpoint();if(this.state.active)this.state.active.status='paused';this.change();}
  resume(){if(this.state.active?.status==='paused'){this.state.active.status='running';this.state.active.anchorAt=this.now();this.change();}}
  finish(){this.checkpoint();const a=this.state.active;if(!a)throw Error('当前没有任务');const endedAt=a.targetMs&&a.elapsedMs>=a.targetMs?a.anchorAt:this.now(),record={...a,endedAt,effectiveDurationMs:a.elapsedMs,pausedDurationMs:Math.max(0,endedAt-a.startedAt-a.elapsedMs),source:'mobile',syncStatus:'local',version:1,updatedAt:this.now(),notes:''};delete record.anchorAt;record.status='finished';this.state.pending[record.id]=record;this.state.active=null;this.change();return record;}
  cancel(){this.checkpoint();this.state.active=null;this.change();}
  acknowledge({pause=false,snooze=false}={}){this.checkpoint();if(pause)this.pause();const m=this.state.movement;m.pending=false;if(snooze)m.next=m.elapsed+SNOOZE;else{m.elapsed=0;m.next=INTERVAL;}this.change();}
  schedule(){this.checkpoint();const a=this.state.active,m=this.state.movement,now=this.now();return {version:this.state.version,taskId:a?.id||null,activityAt:a?.status==='running'&&!m.pending?now+Math.max(0,m.next-m.elapsed):null,finishAt:a?.status==='running'&&a.targetMs?now+Math.max(0,a.targetMs-a.elapsedMs):null};}
 }
 return {MobileTimer,INTERVAL,SNOOZE,recordsEqual};
});
