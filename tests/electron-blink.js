// Isolated application test. No mouse/keyboard injection or private data changes.
const {app,BrowserWindow}=require('electron');const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
process.env.CLARA_DATA_DIR=path.join(__dirname,`../test-results/blink-${Date.now()}`);process.env.CLARA_SMOKE='1';require('../src/main');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{try{
 await wait(2200);const pet=BrowserWindow.getAllWindows().find(w=>w.getTitle()==='Mini Clara'),panel=BrowserWindow.getAllWindows().find(w=>w.getTitle().includes('时间手账'));
 const run=code=>pet.webContents.executeJavaScript(code),call=(a,p)=>panel.webContents.executeJavaScript(`window.clara.call(${JSON.stringify(a)},${JSON.stringify(p)})`);
 const readingMode=process.argv.includes('--reading');if(readingMode){await call('start',{name:'阅读眨眼验收',category:'阅读',mode:'stopwatch'});await wait(150);}const initial=await call('get');assert.equal(initial.character.blinkAvailable,true);assert.equal(initial.character.pose,readingMode?'reading':'standing');
 await run(`window.blinkFrames=[];window.blinkObserver=new MutationObserver(()=>{const i=document.getElementById('character');window.blinkFrames.push({src:i.getAttribute('src'),box:[i.style.left,i.style.top,i.style.width,i.style.height]});});window.blinkObserver.observe(document.getElementById('character'),{attributes:true,attributeFilter:['src']});`);
 const reduced=await run(`matchMedia('(prefers-reduced-motion: reduce)').matches`);
 const deadline=Date.now()+10000;let captured=false,frames=[];
 while(Date.now()<deadline&&!reduced){frames=await run('window.blinkFrames');if(frames.some(f=>f.src.includes('closed'))&&!captured){const live=await run(`document.getElementById('character').getAttribute('src')`);if(live.includes('closed')){fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,'closed.png'),(await pet.webContents.capturePage()).toPNG());captured=true;}}
 if(frames.length>=4&&frames.at(-1).src===initial.character.open)break;await wait(20);}
 if(!reduced){if(!frames.length)console.log('BLINK DEBUG',await run(`({visible:state?.visible,hidden:document.hidden,framesReady,blinkReady,enabled:blink.enabled,frames})`));assert.deepEqual(frames.slice(0,4).map(f=>f.src===initial.character.open?'open':f.src.includes('half')?'half':'closed'),['half','closed','half','open']);assert.equal(new Set(frames.map(f=>JSON.stringify(f.box))).size,1);}
 await call('settings',{animation:false});await wait(150);assert.equal(await run(`document.getElementById('character').getAttribute('src')`),initial.character.open);const stopped=(await run('window.blinkFrames')).length;await wait(400);assert.equal((await run('window.blinkFrames')).length,stopped);
 await call('settings',{animation:true});pet.hide();await wait(200);assert.equal((await call('get')).visible,false);assert.equal(await run(`document.getElementById('character').getAttribute('src')`),initial.character.open);assert.equal(await run(`document.body.classList.contains('still')`),true);pet.showInactive();await wait(150);
 await run(`window.clara.call('drag-start')`);await wait(100);assert.equal((await call('get')).characterState,'dragged');assert.equal(await run(`document.getElementById('character').getAttribute('src')`),initial.character.open);await run(`window.clara.call('drag-end')`);
 for(const height of [120,200,280]){await call('settings',{height});await wait(80);const s=await call('get');assert.equal(s.settings.height,height);assert.equal(s.character.blinkAvailable,true);}
 const result={passed:true,reducedMotion:reduced,naturalBlinkObserved:!reduced,closedScreenshotCaptured:captured,frames,checks:['三帧预加载','切帧位置与尺寸一致','动画关闭后静止睁眼','隐藏后停止动画','拖动期间睁眼','120/200/280 尺寸设置']};
 fs.writeFileSync(path.join(__dirname,`../test-results/blink-${readingMode?'reading':'standing'}-report.json`),JSON.stringify(result,null,2));console.log('BLINK INTEGRATION PASS',JSON.stringify({naturalBlinkObserved:!reduced,closedScreenshotCaptured:captured,dataDir:process.env.CLARA_DATA_DIR}));app.quit();
 }catch(e){console.error(e);app.exit(1);}});
