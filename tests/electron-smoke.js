// Run with Electron, isolated from personal data. Tests only this application's windows.
const {app,BrowserWindow,powerMonitor,dialog,screen}=require('electron');
const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
process.env.CLARA_DATA_DIR=path.join(__dirname,`../test-results/integration-${Date.now()}-${process.pid}`);process.env.CLARA_SMOKE='1';
require('../src/main');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
app.whenReady().then(async()=>{
 try{
  await wait(2200);const windows=BrowserWindow.getAllWindows();const panel=windows.find(w=>w.getTitle().includes('时间手账')),pet=windows.find(w=>w.getTitle()==='Mini Clara');console.log(windows.map(w=>({title:w.getTitle(),top:w.isAlwaysOnTop()})));assert.ok(panel&&pet);
  const errors=[];for(const w of windows)w.webContents.on('console-message',e=>{if(e.level==='error')errors.push(e.message);});
  const js=code=>panel.webContents.executeJavaScript(code);
  const call=(action,p)=>js(`window.clara.call(${JSON.stringify(action)},${JSON.stringify(p)})`);
  const initial=await call('get');assert.equal(initial.settings.height,200);assert.equal(pet.isVisible(),true);assert.equal(pet.isMenuBarVisible(),false);assert.equal(pet.isAlwaysOnTop(),true);
  assert.equal(pet.isMaximizable(),false);assert.equal(pet.isFullScreenable(),false);
  const {createPetLayout,constrainPosition}=require('../src/pet-layout');
  const fixed=createPetLayout(initial.geometry,200),area=screen.getPrimaryDisplay().workArea;
  for(const desired of [{x:area.x-10000,y:area.y-10000},{x:area.x+10000,y:area.y+10000}]){
    const target=constrainPosition(desired,area,fixed.character),b=pet.getBounds(),cursor=screen.getCursorScreenPoint();
    const anchor={x:cursor.x-(target.x-b.x),y:cursor.y-(target.y-b.y)};
    await pet.webContents.executeJavaScript(`window.clara.call('drag-start',${JSON.stringify(anchor)})`);
    await pet.webContents.executeJavaScript(`window.clara.call('drag-end')`);
    const placed=await call('get'),actual=pet.getBounds();assert.ok(Math.abs(actual.x-target.x)<=1,JSON.stringify({actual,target,anchor,cursor,area}));assert.ok(Math.abs(actual.y-target.y)<=1,JSON.stringify({actual,target,anchor,cursor,area}));
    const c=placed.petLayout.character,q=placed.petLayout.bubble;
    assert.ok(q.x>=0&&q.x+q.width<=actual.width,'边缘气泡不能被本地窗口裁切');
    assert.equal(q.placement,desired.y<0?'below':'above');
    assert.equal(q.placement==='above'?c.y-q.y-q.height:q.y-c.y-c.height,8);
  }
  pet.setBounds({...pet.getBounds(),width:1000,height:1000});await wait(200);assert.ok(Math.abs(pet.getBounds().width-fixed.width)<=1);assert.ok(Math.abs(pet.getBounds().height-fixed.height)<=1);
  assert.equal(await js(`document.getElementById('minutes-label').hidden && getComputedStyle(document.getElementById('minutes-label')).display==='none'`),true);
  const image=await pet.webContents.executeJavaScript(`({loaded:document.getElementById('character').naturalWidth,rect:document.getElementById('character').getBoundingClientRect().toJSON(),innerHeight})`);assert.equal(image.loaded,1024);assert.ok(image.rect.bottom<=image.innerHeight);
  fs.mkdirSync(path.join(__dirname,'../test-results'),{recursive:true});fs.writeFileSync(path.join(__dirname,'../test-results/pet.png'),(await pet.webContents.capturePage()).toPNG());
  assert.equal((await call('start',{name:'集成验收',category:'专业课学习',mode:'stopwatch'})).ok,true);await wait(1100);await call('pause');const paused=(await call('get')).active.elapsedMs;await wait(400);assert.equal((await call('get')).active.elapsedMs,paused);await call('resume');await wait(400);
  pet.hide();await wait(300);assert.equal((await call('get')).active.status,'running');pet.showInactive();
  powerMonitor.emit('lock-screen');assert.equal((await call('get')).active.status,'paused');await call('finish');assert.ok((await call('get')).records[0].effectiveDurationMs>=1400);
  await call('settings',{height:280,animation:false});const before=(await call('get')).settings.height;await pet.webContents.executeJavaScript(`window.clara.call('drag-start')`);await pet.webContents.executeJavaScript(`window.clara.call('drag-end')`);assert.equal((await call('get')).settings.height,before);
  await call('settings',{height:200,top:false});assert.equal(pet.isAlwaysOnTop(),false);await call('settings',{top:true});assert.equal(pet.isAlwaysOnTop(),true);
  // Exercise real export serialization and filesystem writes, substituting only the native picker.
  const picker=dialog.showSaveDialog;
  try {
    for(const format of ['json','csv']){
      const destination=path.join(process.env.CLARA_DATA_DIR,`export.${format}`);
      dialog.showSaveDialog=async()=>({canceled:false,filePath:destination});
      assert.equal((await call('export',format)).ok,true);
      const content=fs.readFileSync(destination,'utf8');
      if(format==='json'){const {Store}=require('../src/store');const data=JSON.parse(content);assert.equal(data.schemaVersion,1);assert.ok(data.records.length);const restoreDir=path.join(process.env.CLARA_DATA_DIR,'restore-test');fs.mkdirSync(restoreDir,{recursive:true});fs.writeFileSync(path.join(restoreDir,'data.json'),content);assert.equal(new Store(restoreDir).data.records.length,data.records.length);}
      else {assert.ok(content.startsWith('\uFEFF任务,分类'));assert.ok(content.includes('集成验收'));}
    }
  }finally{dialog.showSaveDialog=picker;}
  if(!process.argv.includes('--quick')){await call('start',{name:'番茄验收',category:'阅读',mode:'countdown',minutes:1});await wait(61000);assert.equal((await call('get')).active,null);assert.ok((await call('get')).records.some(r=>r.name==='番茄验收'&&r.effectiveDurationMs===60000));}
  const quick=process.argv.includes('--quick');
  const checks=['窗口加载','透明人物渲染','人物可到达工作区两对角','气泡上下切换与固定间距','意外窗口尺寸恢复','禁止最大化和全屏','正向计时','暂停恢复','隐藏继续计时','模拟锁屏事件暂停','结束持久化','拖动不改变尺寸','设置修改','置顶开关','CSV/JSON 序列化与文件写入（替换文件选择器）','JSON 备份通过 Store 恢复'];
  if(!quick)checks.push('真实一分钟倒计时完成');
  assert.deepEqual(errors,[]);fs.writeFileSync(path.join(__dirname,`../test-results/integration-${quick?'quick':'full'}-report.json`),JSON.stringify({passed:true,mode:quick?'quick':'full',generatedAt:new Date().toISOString(),image,checks},null,2));console.log('INTEGRATION PASS');app.quit();
 }catch(e){console.error(e);app.exit(1);}
});
