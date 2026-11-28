// One manual strike at a time. Count at contact, never at a cancelled wind-up.
class WoodfishAction {
 constructor({render,impact,setTimer=(fn,ms)=>setTimeout(fn,ms),clearTimer=id=>clearTimeout(id)}){Object.assign(this,{render,impact,setTimer,clearTimer});this.busy=false;this.timer=null;}
 strike({animate=true,closed=false}={}){
  if(this.busy)return false;
  if(!animate){this.impact();this.render('raise');return true;}
  this.busy=true;this.render('raise');
  this.timer=this.setTimer(()=>{this.timer=null;this.impact();this.render(closed?'closed':'contact');
   this.timer=this.setTimer(()=>{this.timer=null;this.render('rebound');
    this.timer=this.setTimer(()=>{this.timer=null;this.busy=false;this.render('raise');},140);
   },150);
  },70);
  return true;
 }
 cancel(){if(this.timer!==null)this.clearTimer(this.timer);this.timer=null;this.busy=false;}
}
module.exports={WoodfishAction};
