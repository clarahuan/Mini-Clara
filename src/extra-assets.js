const path=require('node:path');
const fs=require('node:fs');
function loadExtraAssets(root,nativeImage){
 const load=file=>{if(!fs.existsSync(path.join(root,file)))return null;const image=nativeImage.createFromPath(path.join(root,file));return image.isEmpty()?null:{image,file};};
 const result={};
 const coding=load('assets/character/coding/clara_coding_open_v1.png');
 const lying=load('assets/character/lying/clara_lying_open_v1.png');
 for(const [name,base] of Object.entries({coding,lying})){
  if(!base)continue;const frames={open:'../../'+base.file};let valid=true;
  for(const key of ['half','closed']){const f=load(base.file.replace('open',key));if(!f||JSON.stringify(f.image.getSize())!==JSON.stringify(base.image.getSize())){valid=false;break;}const a=base.image.toBitmap(),b=f.image.toBitmap();for(let i=3;i<a.length;i+=4)if(a[i]!==b[i]){valid=false;break;}frames[key]='../../'+f.file;}
  result[name]={image:base.image,character:{pose:name,...frames,blinkAvailable:valid,preload:valid?Object.values(frames):[frames.open]}};
 }
 const names=['prepare','takeoff','apex','apexHalf','apexClosed','descend','land','settle','celebrate'];
 const files=['01_prepare','02_takeoff','apex_open','apex_half','apex_closed','04_descend','05_land','06_settle','celebrate'];
 const sequence=names.map((name,i)=>({name,...load('assets/character/completion/'+files[i]+'.png')}));
 if(sequence.every(s=>s.image)&&sequence.every(s=>JSON.stringify(s.image.getSize())===JSON.stringify(sequence[0].image.getSize())))result.completion=sequence;
 const woodfish=['raise','contact','rebound','closed'].map(name=>({name,...load('assets/character/woodfish/'+name+'.png')}));
 if(woodfish.every(f=>f.image)&&woodfish.every(f=>JSON.stringify(f.image.getSize())===JSON.stringify(woodfish[0].image.getSize())))result.woodfish=woodfish;
 return result;
}
module.exports={loadExtraAssets};
