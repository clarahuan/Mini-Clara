const {app,BrowserWindow}=require('electron');const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
process.env.CLARA_DATA_DIR=path.join(__dirname,'../test-results/woodfish-'+Date.now());process.env.CLARA_SMOKE='1';require('../src/main');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{try{
 await wait(2200);const pet=BrowserWindow.getAllWindows().find(w=>w.getTitle()==='Mini Clara'),panel=BrowserWindow.getAllWindows().find(w=>w!==pet);panel.hide();
 const run=code=>pet.webContents.executeJavaScript(code),call=(a,p)=>run(`window.clara.call(${JSON.stringify(a)},${JSON.stringify(p)})`),get=()=>call('get');
 const panelCall=(a,p)=>panel.webContents.executeJavaScript(`window.clara.call(${JSON.stringify(a)},${JSON.stringify(p)})`);
 const click=async selector=>{const point=await run(`(()=>{const r=document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();return {x:Math.round(r.x+r.width/2),y:Math.round(r.y+r.height/2)};})()`);for(const type of ['mouseMove','mouseDown','mouseUp'])pet.webContents.sendInputEvent({type,...point,button:'left',clickCount:1});};
 assert.equal((await get()).woodfishAvailable,true);await call('actions-toggle');await wait(100);await click('[data-mode="woodfish"]');await wait(180);
 let s=await get();assert.equal(s.character.pose,'woodfish');assert.equal(s.character.woodfishFrame,'raise');assert.equal(s.active,null);const originalLayout=JSON.stringify(s.petLayout.image),originalBounds=pet.getBounds();
 const before=fs.readFileSync(path.join(process.env.CLARA_DATA_DIR,'data.json'),'utf8');
 await run(`window.woodfishStates=[];window.sources=[];window.clara.on(s=>window.woodfishStates.push({frame:s.character.woodfishFrame,count:s.woodfishCount,image:s.petLayout.image}));new MutationObserver(()=>window.sources.push(document.getElementById('character').getAttribute('src'))).observe(document.getElementById('character'),{attributes:true,attributeFilter:['src']});void 0;`);
 for(let i=1;i<=5;i++){
  await click('#woodfish-strike');await wait(110);s=await get();assert.equal(s.woodfishCount,i);assert.equal(s.character.woodfishFrame,i===5?'closed':'contact');assert.equal(s.woodfishStriking,true);assert.equal(await run(`document.getElementById('woodfish-strike').disabled`),true);
  if(i===1||i===5)fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,i===5?'closed.png':'contact.png'),(await pet.webContents.capturePage()).toPNG());
  await wait(360);assert.equal((await get()).character.woodfishFrame,'raise');assert.equal((await get()).woodfishStriking,false);
 }
 const states=await run('window.woodfishStates'),sources=await run('window.sources');assert.ok(states.some(s=>s.frame==='rebound'));assert.ok(sources.some(s=>s.endsWith('rebound.png')));assert.ok(sources.some(s=>s.endsWith('closed.png')));
 assert.ok(states.every(s=>JSON.stringify(s.image)===originalLayout));assert.deepEqual(pet.getBounds(),originalBounds);assert.equal(fs.readFileSync(path.join(process.env.CLARA_DATA_DIR,'data.json'),'utf8'),before,'敲击帧不应重复写入个人数据');
 await call('woodfish-hit');await call('idle-mode','lying');await wait(450);assert.equal((await get()).woodfishCount,5);assert.equal((await get()).character.pose,'lying');
 await call('idle-mode','woodfish');await call('woodfish-hit');pet.hide();await wait(450);assert.equal((await get()).woodfishCount,5);assert.equal((await get()).woodfishStriking,false);pet.showInactive();
 await panelCall('settings',{animation:false});await call('woodfish-hit');s=await get();assert.equal(s.woodfishCount,6);assert.equal(s.character.woodfishFrame,'raise');assert.equal(s.woodfishStriking,false);
 await panelCall('settings',{animation:true});await call('woodfish-hit');await panelCall('start',{name:'嵌入式验收',category:'嵌入式学习',mode:'stopwatch'});await wait(450);s=await get();assert.equal(s.woodfishCount,6);assert.equal(s.character.pose,'coding');assert.equal(s.active.status,'running');assert.ok((await call('woodfish-hit')).error);assert.equal(s.records.length,0);
 fs.writeFileSync(path.join(process.env.CLARA_DATA_DIR,'report.json'),JSON.stringify({passed:true,frames:states.map(s=>s.frame),sources,checks:['真实鼠标事件选择木鱼及敲击','正常接触和偶尔闭眼','回弹及固定画布落地锚点','每次接触仅计数一次','重复帧无数据写入','切换动作及隐藏取消未接触敲击','关闭动画仍可手动计数','新任务中断且不污染计时记录']},null,2));
 console.log('WOODFISH PASS',process.env.CLARA_DATA_DIR);app.quit();
 }catch(e){console.error(e);app.exit(1);}});
