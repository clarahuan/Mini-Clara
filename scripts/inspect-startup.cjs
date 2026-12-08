// Read-only: run with Electron to inspect this project's registered startup item.
const {app}=require('electron');const path=require('node:path');const {StartupManager}=require('../src/startup');
app.whenReady().then(()=>{const startup=new StartupManager({app,root:path.join(__dirname,'..'),executable:process.execPath});console.log(JSON.stringify(startup.read()));app.quit();});
