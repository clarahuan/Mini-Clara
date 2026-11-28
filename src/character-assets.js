const path=require('node:path');
const fs=require('node:fs');
// Only local, developer-controlled paths are exposed to the renderer.
function loadCharacterAssets(root,nativeImage){
 const files={open:'assets/character/idle/clara_idle_stand_v2.png',half:'assets/character/idle/clara_idle_blink_half_v1.png',closed:'assets/character/idle/clara_idle_blink_closed_v1.png'};
 const legacy='assets/character/master/mini-clara-master.png';
 let open=fs.existsSync(path.join(root,files.open))?files.open:legacy;
 let image=nativeImage.createFromPath(path.join(root,open));
 if(image.isEmpty()&&open!==legacy){open=legacy;image=nativeImage.createFromPath(path.join(root,open));}
 if(image.isEmpty())throw Error('缺少人物素材，请参照 assets/character/master/README.md 放入 PNG。');
 let available=open===files.open;
 const base=image.toBitmap(),size=image.getSize();
 for(const key of ['half','closed']){
  const frame=nativeImage.createFromPath(path.join(root,files[key]));
  if(frame.isEmpty()||frame.getSize().width!==size.width||frame.getSize().height!==size.height){available=false;break;}
  const pixels=frame.toBitmap();
  for(let i=3;i<base.length;i+=4)if(base[i]!==pixels[i]){available=false;break;}
 }
 const readingPath='assets/character/studying/clara_study_read_v2.png';
 const readingImage=nativeImage.createFromPath(path.join(root,readingPath));
 const readingAvailable=!readingImage.isEmpty()&&readingImage.getSize().width===1024&&readingImage.getSize().height===1536&&readingImage.toBitmap().some((value,index)=>index%4===3&&value>20);
 const preload=['../../'+open,...(available?['../../'+files.half,'../../'+files.closed]:[]),...(readingAvailable?['../../'+readingPath]:[])];
 return {image,character:{pose:'standing',open:'../../'+open,half:available?'../../'+files.half:null,closed:available?'../../'+files.closed:null,blinkAvailable:available,preload},readingImage:readingAvailable?readingImage:null,readingCharacter:readingAvailable?{pose:'reading',open:'../../'+readingPath,half:null,closed:null,blinkAvailable:false,preload}:null};
}
module.exports={loadCharacterAssets};
