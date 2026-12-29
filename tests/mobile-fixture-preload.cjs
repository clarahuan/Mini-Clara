// This preload is used only by the isolated mobile UI test, never production.
const today=Date.now(),dayStart=Date.parse(new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Shanghai',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(today))+'T00:00:00+08:00');
const records=[{id:'test-reading',name:'阅读与整理笔记',category:'专业课学习',categoryId:'category-a',startedAt:dayStart+9*3600000,endedAt:dayStart+10*3600000,effectiveDurationMs:3600000,segments:[{startedAt:dayStart+9*3600000,endedAt:dayStart+10*3600000,durationMs:3600000}]}];
window.fetch=async(url,options={})=>{if(localStorage.getItem('fixture-offline'))throw new TypeError('synthetic offline');const parsed=new URL(url);let data;
 if(parsed.pathname==='/rest/v1/rpc/mini_clara_schedule_reminder')data=null;else if(parsed.pathname==='/rest/v1/rpc/mini_clara_write'){const b=JSON.parse(options.body);if(records.some(r=>r.id===b.p_id))throw Error('SYNC_CONFLICT');records.push(b.p_data);data=1;}else if(parsed.pathname==='/auth/v1/token')data={access_token:'synthetic-access-token',refresh_token:'synthetic-refresh-token',expires_in:3600,user:{id:'synthetic-owner',email:'ui-test@example.invalid'}};
 else if(parsed.pathname.endsWith('/mini_clara_now'))data=new Date().toISOString();
 else if(parsed.pathname.endsWith('/mini_clara_records'))data=records.map(r=>({id:r.id,data:r,revision:1,updated_at:new Date().toISOString()}));
 else if(parsed.pathname.endsWith('/mini_clara_categories'))data=[{id:'category-a',data:{id:'category-a',name:'专业课学习',color:'#718766'},revision:1,updated_at:new Date().toISOString()}];
 else if(parsed.pathname.endsWith('/mini_clara_devices'))data=[{id:'test-device',data:{id:'test-device',active:{name:'编程练习',category:'编程开发',mode:'stopwatch',status:'running',elapsedMs:600000},capturedAt:Date.now()},revision:1,updated_at:new Date().toISOString()}];
 else if(parsed.pathname==='/auth/v1/logout')data={};else throw Error('Unexpected test request '+parsed.pathname);
 return new Response(JSON.stringify(data),{status:200,headers:{'Content-Type':'application/json'}});
};
