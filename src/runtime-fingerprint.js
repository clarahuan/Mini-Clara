const fs=require('node:fs');const path=require('node:path');const crypto=require('node:crypto');
function runtimeFingerprint(root){
 const hash=crypto.createHash('sha256');
 function scan(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name))){const p=path.join(dir,e.name);if(e.isDirectory())scan(p);else if(/\.(js|json|css|html|png)$/.test(e.name)){hash.update(path.relative(root,p));if(e.name.endsWith('.png')){const st=fs.statSync(p);hash.update(`${st.size}:${st.mtimeMs}`);}else hash.update(fs.readFileSync(p));}}}
 hash.update(fs.readFileSync(path.join(root,'package.json')));scan(path.join(root,'src'));scan(path.join(root,'assets'));if(fs.existsSync(path.join(root,'shared')))scan(path.join(root,'shared'));
 return hash.digest('hex');
}
module.exports={runtimeFingerprint};
