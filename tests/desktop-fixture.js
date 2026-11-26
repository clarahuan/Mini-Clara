// Manual fixture: test transparent click-through without touching other applications.
const {app,BrowserWindow}=require('electron');const path=require('node:path');const fs=require('node:fs');
process.env.CLARA_DATA_DIR=path.join(__dirname,'../test-results/native-fixture-data');process.env.CLARA_SMOKE='1';
require('../src/main');
app.whenReady().then(()=>setTimeout(async()=>{
  const pet=BrowserWindow.getAllWindows().find(w=>w.getTitle()==='Mini Clara');
  if(!pet)return;
  const b=pet.getBounds();
  const target=new BrowserWindow({...b,frame:false,resizable:false,title:'Mini Clara · 穿透验收底板',webPreferences:{nodeIntegration:false,contextIsolation:true,sandbox:true}});
  target.setMenu(null);target.webContents.on('console-message',e=>{if(e.message.startsWith('HIT_TARGET_COUNT='))fs.appendFileSync(path.join(process.env.CLARA_DATA_DIR,'click-through.log'),e.message+'\n');});
  await target.loadFile(path.join(__dirname,'hit-target.html'));
  pet.moveTop();pet.setAlwaysOnTop(true,'screen-saver');
},1500));
