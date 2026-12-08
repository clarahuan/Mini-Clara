const INTERVAL=40*60000,SNOOZE=5*60000;
class MovementClock{
 constructor(saved={}){this.state={elapsedMs:Number.isFinite(saved.elapsedMs)&&saved.elapsedMs>=0?saved.elapsedMs:0,nextAtMs:Number.isFinite(saved.nextAtMs)&&saved.nextAtMs>0?saved.nextAtMs:INTERVAL,lastTaskId:typeof saved.lastTaskId==='string'?saved.lastTaskId:null,lastTaskElapsed:Number.isFinite(saved.lastTaskElapsed)&&saved.lastTaskElapsed>=0?saved.lastTaskElapsed:0,pending:saved.pending===true};}
 observe(active,enabled=true){const s=this.state,n=Number.isFinite(active?.elapsedMs)?Math.max(0,active.elapsedMs):0;if(!enabled){this.reset(active);return;}if(active){s.elapsedMs+=s.lastTaskId===active.id?Math.max(0,n-s.lastTaskElapsed):n;s.lastTaskId=active.id;s.lastTaskElapsed=n;}else{s.lastTaskId=null;s.lastTaskElapsed=0;}if(s.elapsedMs>=s.nextAtMs)s.pending=true;}
 reset(active){Object.assign(this.state,{elapsedMs:0,nextAtMs:INTERVAL,pending:false,lastTaskId:active?.id||null,lastTaskElapsed:Math.max(0,active?.elapsedMs||0)});}
 snooze(active){this.observe(active);this.state.pending=false;this.state.nextAtMs=this.state.elapsedMs+SNOOZE;}
 status(){return {elapsedMs:this.state.elapsedMs,nextInMs:Math.max(0,this.state.nextAtMs-this.state.elapsedMs),pending:this.state.pending,intervalMinutes:40};}
}
module.exports={MovementClock,INTERVAL,SNOOZE};
