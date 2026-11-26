// Daily launcher: Electron owns its lifetime; closing this console cannot stop it.
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const executable=path.join(root,'node_modules','electron','dist','electron.exe');
if(!fs.existsSync(executable)){
  console.error('Electron runtime is missing. Run npm install in the project folder first.');
  process.exitCode=1;
}else{
  const child=spawn(executable,[root],{cwd:root,detached:true,stdio:'ignore',windowsHide:true});
  child.on('error',error=>{console.error('Mini Clara could not start: '+error.message);process.exitCode=1;});
  child.unref();
}
