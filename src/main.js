const { app, BrowserWindow, ipcMain, Menu, Tray, nativeImage, screen, powerMonitor, dialog, Notification } = require('electron');
const path = require('node:path');
const fs = require('node:fs');
const { Store } = require('./store');
const { Timer } = require('./timer');
const { characterState } = require('./character-state');
const { buildShape } = require('./window-shape');
app.setName('Mini Clara');
if (process.env.CLARA_DATA_DIR) app.setPath('userData', process.env.CLARA_DATA_DIR);
let pet, panel, tray, store, timer, hitTimer, drag = null, geometry, quitting = false;
let shapeAlpha, shapeKey = '', speechExpiry;
const root = path.join(__dirname, '..');
const asset = path.join(root, 'assets/character/master/mini-clara-master.png');
const webPreferences = { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true };
function protect(w) { w.webContents.setWindowOpenHandler(() => ({ action: 'deny' })); w.webContents.on('will-navigate', e => e.preventDefault()); w.webContents.on('render-process-gone', (_, d) => fs.appendFileSync(path.join(store.dir, 'errors.log'), JSON.stringify(d) + '\n')); }
function persist() { timer.checkpoint(); store.data.active = timer.active; store.save(); }
function state() { return { settings: store.data.settings, categories: store.data.categories, active: timer.snapshot(), characterState: characterState(timer.active, drag ? 'dragged' : null), records: store.data.records, dataDir: store.dir, warning: store.warning, geometry, visible: pet.isVisible() }; }
function refreshShape() {
  if(!pet || pet.isDestroyed() || !shapeAlpha)return;
  const b=pet.getBounds(),bubble=!!(timer.active&&store.data.settings.bubble)||Date.now()<speechUntil;
  const key=[b.width,b.height,store.data.settings.height,bubble].join(':');if(key===shapeKey)return;
  pet.setShape(buildShape(shapeAlpha,b,store.data.settings.height,bubble));shapeKey=key;
}
function setSpeechDuration(ms) { speechUntil=Date.now()+ms;clearTimeout(speechExpiry);speechExpiry=setTimeout(refreshShape,ms+20);refreshShape(); }
function broadcast() { refreshShape();for (const w of [pet, panel]) if (w && !w.isDestroyed()) w.webContents.send('state', state()); }
function clamp(x, y, width, height) { const a = screen.getDisplayNearestPoint({ x: Math.round(x), y: Math.round(y) }).workArea; return { x: Math.round(Math.max(a.x, Math.min(x, a.x + a.width - width))), y: Math.round(Math.max(a.y, Math.min(y, a.y + a.height - height))) }; }
function layout(reset = false) {
  const s = store.data.settings; s.height = Math.max(100, Math.min(400, Number(s.height) || 200));
  const width = 300, height = s.height + 144;
  const a = screen.getPrimaryDisplay().workArea;
  const pos = clamp(reset ? a.x + a.width - width - 16 : Number.isFinite(s.x) ? s.x : a.x + a.width - width - 16, reset ? a.y + a.height - height - 12 : Number.isFinite(s.y) ? s.y : a.y + a.height - height - 12, width, height);
  pet.setBounds({ ...pos, width, height }); s.x = pos.x; s.y = pos.y;
  pet.setAlwaysOnTop(!!s.top, s.top ? 'screen-saver' : 'normal'); broadcast();
}
function openPanel() {
  if (panel && !panel.isDestroyed()) { panel.show(); panel.focus(); return; }
  panel = new BrowserWindow({ width: 900, height: 740, minWidth: 650, minHeight: 560, title: 'Mini Clara · 时间手账', backgroundColor: '#f6f3ec', autoHideMenuBar: true, webPreferences });
  protect(panel); panel.loadFile(path.join(__dirname, 'ui/panel.html')); panel.on('closed', () => { panel = null; });
}
function toggle() { if (pet.isVisible()) pet.hide(); else pet.showInactive(); broadcast(); }
function moveDrag() { if(!drag)return;const p=screen.getCursorScreenPoint();const b=pet.getBounds();const pos=clamp(drag.bounds.x+p.x-drag.point.x,drag.bounds.y+p.y-drag.point.y,b.width,b.height);pet.setPosition(pos.x,pos.y); }
function finish() { if (!timer.active) return; const r = timer.finish(); r.deviceId = store.data.deviceId; store.data.records.unshift(r); persist(); broadcast(); }
function menu() { return Menu.buildFromTemplate([
  { label: '打开时间手账 / 设置', click: openPanel },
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
  return { width:size.width,height:size.height,left,top,visibleHeight:bottom-top+1, bitmap };
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
 app.on('second-instance', () => { pet?.showInactive(); openPanel(); });
 app.whenReady().then(() => {
  store = new Store(process.env.CLARA_DATA_DIR || app.getPath('userData'));
  timer = new Timer(store.data.active);
  const image = nativeImage.createFromPath(asset); if(image.isEmpty()) throw Error('缺少人物母版：'+asset);
  const alpha = alphaGeometry(image); shapeAlpha=alpha;geometry = { ...alpha }; delete geometry.bitmap;
  pet = new BrowserWindow({ width:300,height:344,transparent:true,frame:false,resizable:false,skipTaskbar:true,alwaysOnTop:true,show:false,hasShadow:false,webPreferences });
  protect(pet); pet.setMenu(null); layout(); pet.loadFile(path.join(__dirname,'ui/pet.html'));
  pet.once('ready-to-show', () => { pet.showInactive(); pet.setAlwaysOnTop(!!store.data.settings.top, store.data.settings.top ? 'screen-saver' : 'normal'); broadcast(); });
  pet.on('show', () => pet.setAlwaysOnTop(!!store.data.settings.top, store.data.settings.top ? 'screen-saver' : 'normal'));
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
 if (![pet?.webContents,panel?.webContents].includes(event.sender)) throw Error('未授权窗口');
 const panelOnly=['start','settings','delete','export','manual']; if(panelOnly.includes(action)&&event.sender!==panel?.webContents) throw Error('请从管理窗口操作');
 try {
  switch(action){
   case 'get': return state();
   case 'panel': openPanel(); break;
   case 'menu': menu().popup({window:pet}); break;
   case 'speak': setSpeechDuration(5000); break;
   case 'drag-start': if(!store.data.settings.locked){const point=p&&Number.isFinite(p.x)&&Number.isFinite(p.y)?{x:p.x,y:p.y}:screen.getCursorScreenPoint();drag={point,bounds:pet.getBounds()};clearInterval(hitTimer);hitTimer=setInterval(moveDrag,16);moveDrag();} break;
   case 'drag-end': if(drag){moveDrag();drag=null;clearInterval(hitTimer);const {x,y}=pet.getBounds();Object.assign(store.data.settings,{x,y});persist();}break;
   case 'start': if(!p||!store.data.categories.includes(p.category))throw Error('分类无效');timer.start(p);persist();break;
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
   case 'delete': if(typeof p!=='string')throw Error('记录ID无效');if((await dialog.showMessageBox({buttons:['取消','删除'],defaultId:0,cancelId:0,message:'删除这条时间记录？'})).response===1){store.data.records=store.data.records.filter(r=>r.id!==p);persist();}break;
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
app.on('before-quit', () => { quitting=true;clearInterval(hitTimer);if(timer&&store){timer.pause('exit');persist();} });
app.on('window-all-closed', () => {});
