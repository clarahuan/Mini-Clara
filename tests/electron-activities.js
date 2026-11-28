const {app,BrowserWindow,screen}=require('electron');const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.env.CLARA_DATA_DIR=path.join(__dirname,'../test-results/activities-'+Date.now());process.env.CLARA_SMOKE='1';require('../src/main');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{try{
 await wait(2000);const pet=BrowserWindow.getAllWindows().find(w=>w.getTitle()==='Mini Clara'),panel=BrowserWindow.getAllWindows().find(w=>w!==pet);
 const run=c=>pet.webContents.executeJavaScript(c),call=(a,p)=>run(`window.clara.call(${JSON.stringify(a)},${JSON.stringify(p)})`),get=()=>call('get');
 const start=p=>panel.webContents.executeJavaScript(`window.clara.call('start',${JSON.stringify(p)})`);
 let s=await get();console.log('AVAILABLE',s.availablePoses);assert.ok(s.availablePoses.includes('apexClosed'));assert.ok(s.availablePoses.includes('coding'));
 await start({name:'MCU测试',category:'嵌入式学习',mode:'stopwatch'});await wait(250);s=await get();assert.equal(s.character.pose,'coding');assert.equal(s.character.blinkAvailable,false);
 fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,'coding.png'),(await pet.webContents.capturePage()).toPNG());
 await call('pause');assert.equal((await get()).character.pose,'standing');await call('resume');assert.equal((await get()).character.pose,'coding');
 const observed=[];pet.webContents.on('console-message',()=>{});
 await run(`window.seen=[];window.clara.on(s=>window.seen.push({pose:s.character.pose,layout:s.petLayout,celebrating:s.celebrating}));void 0;`);
 await call('finish');await wait(450);fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,'apex.png'),(await pet.webContents.capturePage()).toPNG());await wait(1350);const states=await run('window.seen');for(const [pose]of require('../src/activity').completionSteps)assert.ok(states.some(s=>s.pose===pose),pose);
 const layouts=states.filter(s=>s.celebrating).map(s=>JSON.stringify(s.layout.image));assert.equal(new Set(layouts).size,1);assert.equal((await get()).character.pose,'standing');assert.equal((await get()).records.length,1);
 await call('actions-toggle');await wait(150);assert.equal(await run(`!document.getElementById('activity-picker').hidden`),true);
 fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,'actions.png'),(await pet.webContents.capturePage()).toPNG());
 const area=screen.getPrimaryDisplay().workArea;const {constrainPosition}=require('../src/pet-layout');
 for(const x of [-10000,10000]){const l=(await get()).petLayout;pet.setPosition(...Object.values(constrainPosition({x,y:10000},area,l.character)));await call('actions-toggle');await call('actions-toggle');const q=(await get()).petLayout.bubble,b=pet.getBounds();assert.ok(q.x>=0&&q.x+q.width<=b.width);assert.ok(b.x+q.x>=area.x&&b.x+q.x+q.width<=area.x+area.width);assert.equal(await run(`document.getElementById('bubble').scrollHeight<=document.getElementById('bubble').clientHeight`),true);}
 await call('idle-mode','woodfish');await call('woodfish-hit');await call('woodfish-hit');s=await get();assert.equal(s.woodfishCount,2);assert.equal(s.active,null);assert.equal(s.records.length,1);
 assert.ok((await call('idle-mode','lying')).error);assert.equal((await get()).idleMode,'woodfish');
 await call('idle-mode','reading');assert.equal((await get()).character.pose,'reading');
 await start({name:'备课',category:'家教备课',mode:'stopwatch'});assert.equal((await get()).character.pose,'coding');assert.ok((await call('idle-mode','standing')).error);
 await call('finish');await wait(100);await start({name:'继续阅读',category:'阅读',mode:'stopwatch'});await wait(1800);assert.equal((await get()).character.pose,'reading');
 await call('finish');pet.hide();await wait(100);assert.equal((await get()).celebrating,false);pet.showInactive();
 // Reach the actual automatic countdown-end path without waiting a minute.
 await start({name:'倒计时结束',category:'编程开发',mode:'countdown',minutes:1});
 const {Timer}=require('../src/timer');const elapsed=Timer.prototype.elapsed;Timer.prototype.elapsed=function(){return this.active?.targetMs||elapsed.call(this);};
 await wait(1200);Timer.prototype.elapsed=elapsed;assert.equal((await get()).active,null);assert.equal((await get()).records.length,4);await wait(1800);
 fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,'report.json'),JSON.stringify({passed:true,sequence:states.map(s=>s.pose),checks:['coding routing','pause/resume','manual finish and single record','registered sequence','idle menu','woodfish no records','missing art fallback','new task interrupts','hide cancels','automatic countdown end']},null,2));
 console.log('ACTIVITIES PASS',process.env.CLARA_DATA_DIR);app.quit();
 }catch(e){console.error(e);app.exit(1);}});
