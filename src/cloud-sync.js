const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {CloudApi}=require('../shared/cloud-api');
function canonical(value){if(Array.isArray(value))return value.map(canonical);if(value&&typeof value==='object')return Object.fromEntries(Object.keys(value).sort().map(k=>[k,canonical(value[k])]));return value;}
const hash=value=>crypto.createHash('sha256').update(JSON.stringify(canonical(value))).digest('hex');
function valid(kind,data){if(!data||typeof data.id!=='string')return false;if(Number.isFinite(data.deletedAt))return true;if(kind==='categories')return typeof data.name==='string'&&/^#[0-9a-f]{6}$/i.test(data.color);return typeof data.name==='string'&&Number.isFinite(data.startedAt)&&Number.isFinite(data.endedAt)&&Number.isFinite(data.effectiveDurationMs)&&data.effectiveDurationMs>=0&&(!data.segments||Array.isArray(data.segments));}
class CloudSync{
 constructor({store,config,safeStorage,onChange=()=>{},snapshot=()=>null,api}){
  Object.assign(this,{store,config,safeStorage,onChange,snapshot});this.api=api||new CloudApi(config);this.busy=false;this.lastAttempt=0;this.error='';this.closed=false;this.timer=null;
  this.metaFile=path.join(store.dir,'cloud-sync.json');this.sessionFile=path.join(store.dir,'cloud-session.dat');
  try{this.meta=JSON.parse(fs.readFileSync(this.metaFile,'utf8'));}catch{this.meta={accounts:{}};}this.meta.accounts??={};
  try{if(safeStorage?.isEncryptionAvailable()&&fs.existsSync(this.sessionFile))this.api.session=JSON.parse(safeStorage.decryptString(fs.readFileSync(this.sessionFile)));}catch{this.error='登录凭证无法读取，请重新登录';}
 }
 account(){const id=this.api.session?.user?.id;if(!id)return null;return this.meta.accounts[id]??=( {enabled:false,items:{records:{},categories:{}},conflicts:{},since:null,lastSyncedAt:null});}
 status(){const a=this.account();const counts={};for(const kind of ["records","categories"]){const local=this.list(kind),items=a?.items[kind]||{};let pending=0,synced=0,deletions=0;for(const item of local){if(items[item.id]?.hash===hash(item))synced++;else pending++;}for(const [id,base]of Object.entries(items))if(!base.deleted&&!local.some(r=>r.id===id))deletions++;counts[kind]={local:local.length,pending,synced,deletions};}return {counts,connected:!!a,email:this.api.session?.user?.email||'',enabled:!!a?.enabled,busy:this.busy,error:this.error,lastSyncedAt:a?.lastSyncedAt||null,conflicts:Object.entries(a?.conflicts||{}).map(([key,c])=>({key,name:c.local?.name||c.remote?.data?.name||c.id,kind:c.kind})),persistentSession:!!this.safeStorage?.isEncryptionAvailable(),webUrl:this.config.webUrl};}
 save(){const tmp=this.metaFile+'.tmp';fs.writeFileSync(tmp,JSON.stringify(this.meta));fs.renameSync(tmp,this.metaFile);this.saveSession();}
 saveSession(){if(this.api.session&&this.safeStorage?.isEncryptionAvailable())fs.writeFileSync(this.sessionFile,this.safeStorage.encryptString(JSON.stringify(this.api.session)));}
 async signIn(email,password){if(this.busy)throw Error('同步中，请稍后再登录');if(typeof email!=='string'||typeof password!=='string'||email.length>254||password.length>512)throw Error('登录信息无效');await this.api.signIn(email.trim(),password);this.error='';this.account();this.save();this.onChange();}
 async signOut(){if(this.busy)throw Error('同步中，请稍后退出');clearTimeout(this.timer);this.timer=null;await this.api.signOut().catch(()=>{});if(fs.existsSync(this.sessionFile))fs.unlinkSync(this.sessionFile);this.error='';this.onChange();}
 list(kind){return kind==='records'?this.store.data.records:this.store.data.categoryDetails;}
 setList(kind,list){if(kind==='records')this.store.data.records=list;else{this.store.data.categoryDetails=list;this.store.data.categories=list.map(c=>c.name);}}
 applyRemote(kind,row){if(!valid(kind,row.data))throw Error('云端记录格式无效，已保留本机数据');let list=this.list(kind).filter(r=>r.id!==row.id);if(!row.data.deletedAt)list.push(row.data);if(kind==='records')list.sort((a,b)=>b.startedAt-a.startedAt);else list.sort((a,b)=>(a.order||0)-(b.order||0));this.setList(kind,list);}
 mark(a,kind,row){a.items[kind][row.id]={revision:row.revision,hash:row.data.deletedAt?null:hash(row.data),deleted:!!row.data.deletedAt};}
 async pullKind(a,kind){
  const rows=await this.api.rows(kind,a.since);let changed=false;
  for(const row of rows)if(!valid(kind,row.data)||row.data.id!==row.id)throw Error('云端数据格式无效，已保留本机数据');
  for(const row of rows){const base=a.items[kind][row.id],local=this.list(kind).find(r=>r.id===row.id),lh=local?hash(local):null,rh=row.data.deletedAt?null:hash(row.data),key=kind+':'+row.id;
   if(base&&row.revision===base.revision&&lh!==rh)continue;
   if(lh===rh||(!base&&!local)||(base&&lh===base.hash)){
    if(lh!==rh){this.applyRemote(kind,row);changed=true;}this.mark(a,kind,row);delete a.conflicts[key];
   }else a.conflicts[key]={kind,id:row.id,local:local||null,remote:row};
  }
  return changed;
 }
 async pushKind(a,kind){
  const local=new Map(this.list(kind).map(r=>[r.id,r]));
  for(const id of new Set([...local.keys(),...Object.keys(a.items[kind])])){
   if(a.conflicts[kind+':'+id])continue;const item=local.get(id),base=a.items[kind][id],lh=item?hash(item):null;
   if(base&&base.hash===lh)continue;if(!item&&(!base||base.deleted))continue;
   const payload=item||{id,deletedAt:Date.now()};
   try{const revision=await this.api.write(kind,id,payload,base?.revision??null);a.items[kind][id]={revision,hash:lh,deleted:!item};}
   catch(error){if(/SYNC_CONFLICT/.test(error.message)){const current=(await this.api.rows(kind)).find(r=>r.id===id);a.conflicts[kind+':'+id]={kind,id,local:item||null,remote:current};}else throw error;}
  }
 }
 async sync({enable=false}={}){
  const a=this.account();if(!a)throw Error('请先登录云账号');if(enable){a.enabled=true;this.save();}if(!a.enabled)throw Error('请先确认同步本机记录');if(this.busy)return;this.busy=true;this.lastAttempt=Date.now();this.error='';this.onChange();
  try{
   const watermark=await this.api.now();let changed=false;
   for(const kind of ['categories','records']){if(await this.pullKind(a,kind)){changed=true;this.store.save();}await this.pushKind(a,kind);this.save();}
   const id=this.store.data.deviceId,devices=await this.api.rows('devices');const device=devices.find(d=>d.id===id);await this.api.write('devices',id,{id,name:'桌面 Clara',capturedAt:Date.now(),active:this.snapshot()},device?.revision??null);
   a.since=new Date(Date.parse(watermark)-60000).toISOString();a.lastSyncedAt=Date.now();if(changed)this.store.save();this.save();
  }catch(error){this.error=/fetch|network|timeout/i.test(error.message)?'网络暂不可用，记录仍保存在本机，稍后重试':error.message;if(error.status===401||error.status===400&&error.code==='refresh_token_not_found')this.error='登录已过期，请重新登录';this.save();}
  finally{this.busy=false;this.onChange();}
 }
 async resolve(key,choice){const a=this.account(),conflict=a?.conflicts[key];if(this.busy)throw Error('同步中，请稍后处理冲突');if(!conflict?.remote||!['local','remote'].includes(choice))throw Error('冲突信息无效，请重新同步');const {kind,remote,id}=conflict;
  if(choice==='remote'){this.applyRemote(kind,remote);this.mark(a,kind,remote);this.store.save();}else{const local=this.list(kind).find(r=>r.id===id)||{id,deletedAt:Date.now()},revision=await this.api.write(kind,id,local,remote.revision);this.mark(a,kind,{id,data:local,revision});}
  delete a.conflicts[key];this.save();this.onChange();
 }
 schedule(){if(this.closed||!this.account()?.enabled||this.timer)return;const delay=Math.max(1500,60000-(Date.now()-this.lastAttempt));this.timer=setTimeout(()=>{this.timer=null;if(!this.closed)this.sync().catch(()=>{});},delay);}
 close(){this.closed=true;clearTimeout(this.timer);this.saveSession();}
}
module.exports={CloudSync,hash,valid};
