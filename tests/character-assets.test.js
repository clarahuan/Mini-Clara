const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {loadCharacterAssets}=require('../src/character-assets');
test('素材缺失回退母版，尺寸或 Alpha 不一致时禁止动画',()=>{const root=fs.mkdtempSync(path.join(os.tmpdir(),'clara-assets-'));try{
 const open='assets/character/idle/clara_idle_stand_v2.png',legacy='assets/character/master/mini-clara-master.png';for(const f of [open,legacy]){fs.mkdirSync(path.dirname(path.join(root,f)),{recursive:true});fs.writeFileSync(path.join(root,f),'test');}
 let alpha=255,width=1;
 const nativeImage={createFromPath:p=>{const variant=p.includes('blink_');return {isEmpty:()=>!variant&&!fs.existsSync(p),getSize:()=>({width:variant?width:1,height:1}),toBitmap:()=>Buffer.from([0,0,0,variant?alpha:255])};}};
 assert.equal(loadCharacterAssets(root,nativeImage).character.blinkAvailable,true);alpha=100;assert.equal(loadCharacterAssets(root,nativeImage).character.blinkAvailable,false);alpha=255;width=2;assert.equal(loadCharacterAssets(root,nativeImage).character.blinkAvailable,false);fs.unlinkSync(path.join(root,open));assert.match(loadCharacterAssets(root,nativeImage).character.open,/master/);fs.unlinkSync(path.join(root,legacy));assert.throws(()=>loadCharacterAssets(root,nativeImage),/缺少人物素材/);
 }finally{fs.rmSync(root,{recursive:true,force:true});}});
