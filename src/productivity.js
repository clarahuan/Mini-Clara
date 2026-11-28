const {randomUUID}=require('node:crypto');
const {taskPose}=require('./activity');
function migrate(data){
 if(!data.categoryDetails)data.categoryDetails=data.categories.map((name,order)=>({id:randomUUID(),name,color:'#718766',order,hidden:false}));
 for(const r of [...data.records,...(data.active?[data.active]:[])])if(!r.categoryId)r.categoryId=data.categoryDetails.find(c=>c.name===r.category)?.id;
 if(!data.lastTasks)data.lastTasks=[];
 if(!data.restCategoryId)data.restCategoryId=data.categoryDetails.find(c=>c.name==='休息')?.id;
 if(!data.readingCategoryIds)data.readingCategoryIds=data.categoryDetails.filter(c=>['专业课学习','英语学习','阅读'].includes(c.name)).map(c=>c.id);
 for(const c of data.categoryDetails)if(!c.pose)c.pose=data.readingCategoryIds.includes(c.id)?'reading':taskPose({category:c.name});
}
function rememberTask(data,p){data.lastTasks=[{name:p.name.trim(),category:p.category,mode:p.mode,minutes:p.minutes},...data.lastTasks.filter(t=>t.name!==p.name.trim()||t.category!==p.category)].slice(0,6);}
function updateRecord(data,p){
 const r=data.records.find(r=>r.id===p?.id);if(!r)throw Error('记录不存在');
 const timesChanged=r.startedAt!==p.startedAt||r.endedAt!==p.endedAt||r.effectiveDurationMs!==p.effectiveDurationMs;
 if(typeof p.name!=='string'||!p.name.trim()||p.name.length>120||!data.categories.includes(p.category)||!Number.isFinite(p.startedAt)||!Number.isFinite(p.endedAt)||!Number.isFinite(p.effectiveDurationMs)||p.effectiveDurationMs<0||(timesChanged&&(p.startedAt>=p.endedAt||p.endedAt>Date.now()||p.effectiveDurationMs>p.endedAt-p.startedAt)))throw Error('请检查名称、分类、起止时间与有效时长');
 Object.assign(r,{name:p.name.trim(),category:p.category,categoryId:data.categoryDetails.find(c=>c.name===p.category)?.id,startedAt:p.startedAt,endedAt:p.endedAt,effectiveDurationMs:p.effectiveDurationMs,pausedDurationMs:p.endedAt-p.startedAt-p.effectiveDurationMs,updatedAt:Date.now(),version:(r.version||1)+1,syncStatus:'pending'});
 if(timesChanged){r.segments=[{startedAt:p.startedAt,endedAt:p.endedAt,durationMs:p.effectiveDurationMs}];r.timeAdjusted=true;}return r;
}
function saveCategory(data,p){
 if(p?.pose!==undefined&&!['standing','reading','coding'].includes(p.pose))throw Error('场景动作无效');
 if(!p||typeof p.name!=='string'||!p.name.trim()||p.name.length>30||!/^#[0-9a-f]{6}$/i.test(p.color))throw Error('分类名称或颜色无效');
 let c=data.categoryDetails.find(c=>c.id===p.id);const name=p.name.trim();if(data.categoryDetails.some(x=>x.name===name&&x.id!==p.id))throw Error('分类名称重复');
 if(c){const previous=c.name;c.name=name;c.color=p.color;c.hidden=!!p.hidden;for(const r of [...data.records,...(data.active?[data.active]:[])])if(r.categoryId===c.id||r.category===previous){r.category=name;r.categoryId=c.id;r.updatedAt=Date.now();r.version=(r.version||1)+1;r.syncStatus='pending';}for(const t of [...data.lastTasks,...(data.completedTask?[data.completedTask]:[]),...(data.focusTask?[data.focusTask]:[])])if(t.category===previous)t.category=name;}
 else{c={id:randomUUID(),name,color:p.color,order:data.categoryDetails.length,hidden:!!p.hidden};data.categoryDetails.push(c);}
 c.pose=p.pose??c.pose??taskPose({category:c.name});
 data.categories=data.categoryDetails.map(c=>c.name);return c;
}
function moveCategory(data,p){const list=data.categoryDetails;const i=list.findIndex(c=>c.id===p?.id),j=i+p?.direction;if(i<0||![1,-1].includes(p.direction)||j<0||j>=list.length)return;[list[i],list[j]]=[list[j],list[i]];list.forEach((c,n)=>c.order=n);data.categories=list.map(c=>c.name);}
module.exports={migrate,rememberTask,updateRecord,saveCategory,moveCategory};
