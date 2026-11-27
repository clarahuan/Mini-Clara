(function(root){
 class BlinkController{
  constructor({render,setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id),random=Math.random}){this.render=render;this.setTimer=setTimer;this.clearTimer=clearTimer;this.random=random;this.enabled=false;this.timer=null;}
  setEnabled(value){value=!!value;if(value===this.enabled)return;this.enabled=value;this.clear();this.render('open');if(value)this.schedule();}
  clear(){if(this.timer!==null)this.clearTimer(this.timer);this.timer=null;}
  schedule(){this.timer=this.setTimer(()=>this.play(0),3000+Math.floor(this.random()*5000));}
  play(index){if(!this.enabled)return;const frames=[['half',70],['closed',90],['half',60],['open',0]];const [frame,delay]=frames[index];this.render(frame);if(index===3)this.schedule();else this.timer=this.setTimer(()=>this.play(index+1),delay);}
  destroy(){this.setEnabled(false);this.clear();}
 }
 if(typeof module==='object'&&module.exports)module.exports={BlinkController};else root.BlinkController=BlinkController;
})(globalThis);
