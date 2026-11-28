const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, powerMonitor, dialog, Notification } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { Store } = require('./store');
const { Timer } = require('./timer');
const { characterState } = require('./character-state');
const { buildShape } = require('./window-shape');
const {createPetLayout,constrainPosition,positionBubble}=require('./pet-layout');
const {loadCharacterAssets}=require('./character-assets');
const {selectPose,groundAnchor,placeAtAnchor}=require('./pose-state');
const productivity=require('./productivity');
app.setName('Mini Clara');
if (process.env.CLARA_DATA_DIR) app.setPath('userData', process.env.CLARA_DATA_DIR);
let pet, panel, quick, tray, store, timer, hitTimer, drag = null, geometry, quitting = false;
let shapeAlpha, shapeKey = '', speechExpiry, petLayout, applyingLayout=false, resizeRepair, character;
let poses, currentPose='standing';
let undoDelete=null,undoExpiry;
const root = path.join(__dirname, '..');
const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
function protect(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); w.webContents.on('render-process-gone', (_, d) => fs.appendFileSync(path.join(store.dir, 'errors.log'), JSON.stringify(d) + '\n')); }
function persist() { if(timer.active&&!timer.active.categoryId)timer.active.categoryId=store.data.categoryDetails?.find(c=>c.name===timer.active.category)?.id;timer.checkpoint(); store.data.active = timer.active; store.save(); }
function state() { return { settings: store.data.settings, categories: store.data.categories, categoryDetails:store.data.categoryDetails,lastTasks:store.data.lastTasks,completedTask:store.data.completedTask,canUndoDelete:!!undoDelete, active: timer.snapshot(), characterState: characterState(timer.active, drag ? 'dragged' : null), character, records: store.data.records, dataDir: store.dir, warning: store.warning, geometry, petLayout, visible: pet.isVisible() }; }
function updateBubblePosition(){if(!petLayout||!pet)return;const b=pet.getBounds(),c=petLayout.character;const area=screen.getDisplayNearestPoint({x:Math.round(b.x+c.x+c.width/2),y:Math.round(b.y+c.y+c.height/2)}).workArea;petLayout.bubble=positionBubble(petLayout,b,area,timer.active&&store.data.settings.bubble?112:52);}
function refreshShape() {
  if(!pet || pet.isDestroyed() || !shapeAlpha)return;
  const b=pet.getBounds(),bubble=!!(timer.active&&store.data.settings.bubble)||Date.now()<speechUntil;
  updateBubblePosition();const key=[b.width,b.height,store.data.settings.height,bubble,petLayout.bubble.x,petLayout.bubble.y,petLayout.bubble.height].join(':');if(key===shapeKey)return;
  pet.setShape(buildShape(shapeAlpha,b,store.data.settings.height,bubble,petLayout));shapeKey=key;
}
function setSpeechDuration(ms) { speechUntil=Date.now()+ms;clearTimeout(speechExpiry);speechExpiry=setTimeout(refreshShape,ms+20);refreshShape(); }
function syncPose(){
 if(!poses||!petLayout||!pet)return false;
 const desired=selectPose(timer.active,!!poses.reading,drag,store.data.readingCategoryIds);if(desired===currentPose)return false;
 const anchor=groundAnchor(pet.getBounds(),petLayout),pose=poses[desired];currentPose=desired;shapeAlpha=pose.alpha;geometry=pose.geometry;character=pose.character;
 petLayout=createPetLayout(geometry,store.data.settings.height);const proposed=placeAtAnchor(anchor,petLayout),pos=clamp(proposed.x,proposed.y);
 applyingLayout=true;try{pet.setBounds({...pos,width:petLayout.width,height:petLayout.height});}finally{applyingLayout=false;}
 Object.assign(store.data.settings,pos);shapeKey='';return true;
}
function broadcast() { if(syncPose())persist();refreshShape();for (const w of [pet, panel,quick]) if (w && !w.isDestroyed()) w.webContents.send('state', state()); }
function openQuick(){if(quick&&!quick.isDestroyed()){quick.show();quick.focus();return;}quick=new BrowserWindow({width:450,height:650,minWidth:400,minHeight:500,title:'Mini Clara · 快捷计时',backgroundColor:'#f6f3ec',autoHideMenuBar:true,webPreferences});protect(quick);quick.loadFile(path.join(__dirname,'ui/panel.html'),{query:{quick:'1'}});quick.on('closed',()=>quick=null);}
function clamp(x,y){const c=petLayout.character;const a=screen.getDisplayNearestPoint({x:Math.round(x+c.x+c.width/2),y:Math.round(y+c.y+c.height/2)}).workArea;return constrainPosition({x,y},a,c);}
function layout(reset = false) {
  const s = store.data.settings; s.height = Math.max(100, Math.min(400, Number(s.height) || 200));
  if(applyingLayout)return;applyingLayout=true;
  petLayout=createPetLayout(geometry,s.height);const {width,height}=petLayout;
  const a = screen.getPrimaryDisplay().workArea;
  const c=petLayout.character;const defaultX=a.x+a.width-c.x-c.width-16,defaultY=a.y+a.height-c.y-c.height-12;
  const pos = clamp(reset?defaultX:Number.isFinite(s.x)?s.x:defaultX,reset?defaultY:Number.isFinite(s.y)?s.y:defaultY);
  try{pet.setBounds({ ...pos, width, height });s.x=pos.x;s.y=pos.y;}finally{applyingLayout=false;}
  pet.setAlwaysOnTop(!!s.top, s.top ? 'screen-saver' : 'normal'); broadcast();
}
function openPanel() {
  if (panel && !panel.isDestroyed()) { panel.show(); panel.focus(); return; }
  panel = new BrowserWindow({ width: 900, height: 740, minWidth: 650, minHeight: 560, title: 'Mini Clara · 时间手账', backgroundColor: '#f6f3ec', autoHideMenuBar: true, webPreferences });
  protect(panel); panel.loadFile(path.join(__dirname, 'ui/panel.html')); panel.on('closed', () => { panel = null; });
}
function toggle() { if (pet.isVisible()) pet.hide(); else pet.showInactive(); broadcast(); }
function moveDrag() { if(!drag)return;const p=screen.getCursorScreenPoint();const pos=clamp(drag.bounds.x+p.x-drag.point.x,drag.bounds.y+p.y-drag.point.y);pet.setPosition(pos.x,pos.y);const old=JSON.stringify(petLayout.bubble);refreshShape();if(old!==JSON.stringify(petLayout.bubble))broadcast(); }
function finish() { if (!timer.active) return; const r = timer.finish(); r.deviceId = store.data.deviceId;r.categoryId=store.data.categoryDetails.find(c=>c.name===r.category)?.id;const task={name:r.name,category:r.category,mode:r.mode,minutes:r.targetMs?r.targetMs/60000:25};if(r.categoryId!==store.data.restCategoryId)store.data.focusTask=task;store.data.completedTask=r.categoryId===store.data.restCategoryId?(store.data.focusTask||task):task;store.data.records.unshift(r); persist(); broadcast();if(!process.env.CLARA_SMOKE)openQuick(); }
function menu() { return Menu.buildFromTemplate([
  { label: '打开时间手账 / 设置', click: openPanel },
  { label:'快速开始计时',enabled:!timer.active,click:openQuick },
  { label:'再次开始上次任务',enabled:!timer.active&&!!store.data.lastTasks?.length,click:()=>{const p=store.data.lastTasks[0];timer.start(p);productivity.rememberTask(store.data,p);persist();broadcast();} },
  { label: timer.active?.status === 'running' ? '暂停计时' : '继续计时', enabled: !!timer.active, click: () => { timer.active.status === 'running' ? timer.pause() : timer.resume(); persist(); broadcast(); } },
  { label: '结束并保存任务', enabled: !!timer.active, click: finish },
  { type: 'separator' },
  { label: '始终置顶', type: 'checkbox', checked: !!store.data.settings.top, click: item => { store.data.settings.top = item.checked; layout(); persist(); } },
  { label: '锁定位置', type: 'checkbox', checked: !!store.data.settings.locked, click: item => { store.data.settings.locked = item.checked; persist(); broadcast(); } },
  { label: '人物大小', submenu: [120,200,280].map(h => ({ label: `${h} 像素`, click: () => { store.data.settings.height = h; layout(); persist(); } })) },
  { label: '重置位置', click: () => { layout(true); pet.showInactive(); persist(); } },
  { label: pet.isVisible() ? '隐藏桌宠' : '显示桌宠', click: toggle },
  { label: '退出 Mini Clara', click: () => app.quit() }
]); }
function alphaGeometry(image) {
  const size = image.getSize(); const bitmap = image.toBitmap(); let left=size.width, top=size.height, right=0, bottom=0;
  for(let y=0;y<size.height;y++) for(let x=0;x<size.width;x++) if(bitmap[(y*size.width+x)*4+3]>20){left=Math.min(left,x);top=Math.min(top,y);right=Math.max(right,x);bottom=Math.max(bottom,y);}
  if(left>right) throw Error('人物图片没有可见像素');
  return { width:size.width,height:size.height,left,top,right,bottom,visibleHeight:bottom-top+1, bitmap };
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
 app.on('second-instance', () => { pet?.showInactive(); openPanel(); });
 app.whenReady().then(() => {
  store = new Store(process.env.CLARA_DATA_DIR || app.getPath('userData'));
  productivity.migrate(store.data);
  timer = new Timer(store.data.active);
  const loaded=loadCharacterAssets(root,nativeImage);const image=loaded.image;character=loaded.character;
  const alpha = alphaGeometry(image); shapeAlpha=alpha;geometry = { ...alpha }; delete geometry.bitmap;
  poses={standing:{alpha,geometry,character}};
  if(loaded.readingImage){const readAlpha=alphaGeometry(loaded.readingImage),readGeometry={...readAlpha,referenceVisibleHeight:geometry.visibleHeight,scaleAdjustment:1.2};delete readGeometry.bitmap;poses.reading={alpha:readAlpha,geometry:readGeometry,character:loaded.readingCharacter};}
  pet = new BrowserWindow({ width:300,height:472,transparent:true,frame:false,resizable:false,maximizable:false,fullscreenable:false,skipTaskbar:true,alwaysOnTop:true,show:false,hasShadow:false,webPreferences });
  protect(pet); pet.setMenu(null); layout(); pet.loadFile(path.join(__dirname,'ui/pet.html'));
  pet.once('ready-to-show', () => { pet.showInactive(); pet.setAlwaysOnTop(!!store.data.settings.top, store.data.settings.top ? 'screen-saver' : 'normal'); broadcast(); });
  pet.on('show', () => {pet.setAlwaysOnTop(!!store.data.settings.top, store.data.settings.top ? 'screen-saver' : 'normal');broadcast();});
  pet.on('hide',broadcast);
  pet.on('maximize',()=>{pet.unmaximize();layout();});
  pet.on('resize',()=>{if(applyingLayout)return;clearTimeout(resizeRepair);resizeRepair=setTimeout(()=>{if(!pet.isDestroyed())layout();},40);});
  pet.on('close', e => { if (!quitting) { e.preventDefault(); pet.hide(); } });
  const icon = nativeImage.createFromDataURL('data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVQIHWP4z8DwHwAFgAI/ScLbtAAAAABJRU5ErkJggg==');
  const trayImage = image.crop({x:300,y:150,width:400,height:400}).resize({width:32,height:32});
  tray = new Tray(trayImage.isEmpty()?icon:trayImage); tray.setToolTip('Mini Clara · 另一个你已上线'); tray.on('click', toggle); tray.on('right-click', () => tray.popUpContextMenu(menu()));
  // Native shape lets Windows route transparent-region clicks immediately.
  // No idle cursor polling; cursor tracking runs only during an active drag.
  setSpeechDuration(5000);
  for(const event of ['suspend','lock-screen']) powerMonitor.on(event, () => { timer.pause(event); persist(); broadcast(); });
  screen.on('display-metrics-changed', () => { layout(); persist(); });
  screen.on('display-removed', () => { layout(true); persist(); });
  setInterval(() => { if(timer.active?.status==='running'){persist();broadcast();} },1000*15);
  setInterval(() => { if(timer.active?.targetMs&&timer.active.status==='running'&&timer.elapsed()>=timer.active.targetMs){finish();setSpeechDuration(6000);pet.webContents.send('state',{...state(),speech:'任务完成！要不要休息一下？'});if(Notification.isSupported())new Notification({title:'Mini Clara',body:'专注计时已完成'}).show();}},1000);
  if(process.env.CLARA_SMOKE) openPanel();
 }).catch(error => { dialog.showErrorBox('Mini Clara 启动失败',error.stack); app.quit(); });
}
let speechUntil=Date.now()+6000;
ipcMain.handle('clara', async (event, action, p) => {
 if (![pet?.webContents,panel?.webContents,quick?.webContents].includes(event.sender)) throw Error('未授权窗口');
 const panelOnly=['settings','delete','record-undo','export','manual','record-edit','category-save','category-move']; if(panelOnly.includes(action)&&event.sender!==panel?.webContents) throw Error('请从管理窗口操作');
 if(['start','break-start','repeat','completion-dismiss'].includes(action)&&![panel?.webContents,quick?.webContents].includes(event.sender))throw Error('请从计时面板操作');
 try {
  switch(action){
   case 'get': return state();
   case 'panel': openPanel(); break;
   case 'quick': openQuick();break;
   case 'completion-dismiss': store.data.completedTask=null;persist();break;
   case 'menu': menu().popup({window:pet}); break;
   case 'speak': setSpeechDuration(5000); break;
   case 'drag-start': if(!store.data.settings.locked){const point=p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:screen.getCursorScreenPoint();drag={point,bounds:pet.getBounds(),pose:currentPose};clearInterval(hitTimer);hitTimer=setInterval(moveDrag,16);moveDrag();} break;
   case 'drag-end': if(drag){moveDrag();drag=null;clearInterval(hitTimer);const {x,y}=pet.getBounds();Object.assign(store.data.settings,{x,y});persist();}break;
   case 'start': if(!p||!store.data.categories.includes(p.category))throw Error('分类无效');timer.start(p);store.data.completedTask=null;productivity.rememberTask(store.data,p);persist();break;
   case 'record-edit': productivity.updateRecord(store.data,p);persist();break;
   case 'category-save': productivity.saveCategory(store.data,p);persist();break;
   case 'category-move': productivity.moveCategory(store.data,p);persist();break;
   case 'repeat': {const task=store.data.completedTask||store.data.lastTasks[0];if(!task)throw Error('没有可继续的任务');timer.start(task);store.data.completedTask=null;productivity.rememberTask(store.data,task);persist();break;}
   case 'break-start': {if(!Number.isFinite(p)||p<1||p>120)throw Error('休息时长应为1–120分钟');const category=store.data.categoryDetails.find(c=>c.id===store.data.restCategoryId);if(!category)throw Error('请先创建休息分类');timer.start({name:'休息一下',category:category.name,mode:'countdown',minutes:p});persist();break;}
   case 'pause': timer.pause();persist();break;
   case 'resume': timer.resume();persist();break;
   case 'finish': finish();break;
   case 'cancel': if((await dialog.showMessageBox({type:'question',buttons:['保留','放弃'],defaultId:0,cancelId:0,message:'放弃当前任务？不会保存本次记录。'})).response===1){timer.active=null;persist();}break;
   case 'settings': {
    if(!p||typeof p!=='object')throw Error('设置无效');
    for(const key of ['top','locked','animation','bubble']) if(typeof p[key]==='boolean')store.data.settings[key]=p[key];
    if(Number.isFinite(p.height))store.data.settings.height=Math.round(Math.max(100,Math.min(400,p.height)));
    layout();persist();break;
   }
   case 'delete': if(typeof p!=='string')throw Error('记录ID无效');if((await dialog.showMessageBox({buttons:['取消','删除'],defaultId:0,cancelId:0,message:'删除这条时间记录？删除后30秒内可以撤销。'})).response===1){const index=store.data.records.findIndex(r=>r.id===p);if(index>=0){undoDelete={record:store.data.records[index],index};store.data.records.splice(index,1);clearTimeout(undoExpiry);undoExpiry=setTimeout(()=>{undoDelete=null;broadcast();},30000);persist();}}break;
   case 'record-undo': if(!undoDelete)throw Error('没有可撤销的删除');if(!store.data.records.some(r=>r.id===undoDelete.record.id))store.data.records.splice(undoDelete.index,0,undoDelete.record);undoDelete=null;clearTimeout(undoExpiry);persist();break;
   case 'manual': {
    if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>120||!store.data.categories.includes(p.category)||!Number.isFinite(p.startedAt)||!Number.isFinite(p.endedAt)||p.endedAt<=p.startedAt||p.endedAt>Date.now())throw Error('请检查名称、分类和起止时间');
    const now=Date.now();store.data.records.unshift({id:require('node:crypto').randomUUID(),name:p.name.trim(),category:p.category,startedAt:p.startedAt,endedAt:p.endedAt,effectiveDurationMs:p.endedAt-p.startedAt,segments:[{startedAt:p.startedAt,endedAt:p.endedAt,durationMs:p.endedAt-p.startedAt}],mode:'manual',source:'manual',deviceId:store.data.deviceId,version:1,syncStatus:'local',createdAt:now,updatedAt:now,notes:''});persist();break;
   }
   case 'export': {
    if(!['json','csv'].includes(p))throw Error('格式无效');
    const result=await dialog.showSaveDialog(panel,{defaultPath:`mini-clara-${new Date().toISOString().slice(0,10)}.${p}`,filters:[{name:p.toUpperCase(),extensions:[p]}]});
    if(!result.canceled){persist(); const cell=v=>'"'+String(v??'').replace(/^[=+@-]/,"'$&").replaceAll('"','""')+'"';const content=p==='json'?JSON.stringify(store.data,null,2):'\uFEFF任务,分类,开始时间,结束时间,有效秒数\r\n'+store.data.records.map(r=>[r.name,r.category,new Date(r.startedAt).toISOString(),new Date(r.endedAt).toISOString(),Math.round(r.effectiveDurationMs/1000)].map(cell).join(',')).join('\r\n');fs.writeFileSync(result.filePath,content); }break;
   }
   default: throw Error('未知操作');
  }
  broadcast();return {ok:true};
 }catch(error){return {error:error.message};}
});
app.on('before-quit', () => { quitting=true;clearInterval(hitTimer);if(timer&&store){timer.pause('exit');if(pet&&!pet.isDestroyed())syncPose();persist();} });
app.on('window-all-closed', () => {});
