const INTERVAL=40*60000,SNOOZE=5*60000;
class MovementClock{
 constructor(saved={}){this.state=saved.schemaVersion===2?{...saved}:{schemaVersion:2,elapsedMs:0,nextAtMs:INTERVAL,lastTaskId:null,lastTaskElapsed:0,pending:false};}
 observe(active,enabled=true){const s=this.state,n=Number.isFinite(active?.elapsedMs)?Math.max(0,active.elapsedMs):0;if(!active){this.reset(null);return;}if(!enabled){this.reset(active);return;}if(s.lastTaskId!==active.id){Object.assign(s,{elapsedMs:n,nextAtMs:INTERVAL,lastTaskId:active.id,lastTaskElapsed:n,pending:n>=INTERVAL});return;}s.elapsedMs+=Math.max(0,n-s.lastTaskElapsed);s.lastTaskElapsed=n;if(s.elapsedMs>=s.nextAtMs)s.pending=true;}
 reset(active){Object.assign(this.state,{schemaVersion:2,elapsedMs:0,nextAtMs:INTERVAL,pending:false,lastTaskId:active?.id||null,lastTaskElapsed:Math.max(0,active?.elapsedMs||0)});}
 snooze(active){this.observe(active);this.state.pending=false;this.state.nextAtMs=this.state.elapsedMs+SNOOZE;}
 status(){return {elapsedMs:this.state.elapsedMs,nextInMs:Math.max(0,this.state.nextAtMs-this.state.elapsedMs),pending:this.state.pending,intervalMinutes:40};}
}
module.exports={MovementClock,INTERVAL,SNOOZE};
