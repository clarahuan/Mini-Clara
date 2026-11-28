const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {runtimeFingerprint}=require('../src/runtime-fingerprint');
test('检测代码或素材更新，普通用户数据变化不触发程序重载',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'clara-runtime-'));
 try{fs.mkdirSync(path.join(root,'src'));fs.mkdirSync(path.join(root,'assets'));fs.writeFileSync(path.join(root,'package.json'),'{}');fs.writeFileSync(path.join(root,'src','pet.js'),'v1');const initial=runtimeFingerprint(root);fs.writeFileSync(path.join(root,'data.json'),'personal');assert.equal(runtimeFingerprint(root),initial);fs.writeFileSync(path.join(root,'src','pet.js'),'v2');assert.notEqual(runtimeFingerprint(root),initial);const updated=runtimeFingerprint(root);fs.writeFileSync(path.join(root,'assets','lying.png'),'new asset');assert.notEqual(runtimeFingerprint(root),updated);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
