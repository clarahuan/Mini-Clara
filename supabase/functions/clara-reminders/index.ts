import { createClient } from 'npm:@supabase/supabase-js@2.89.0';
import webpush from 'npm:web-push@3.6.7';
const site='https://mini-clara-journal.amicabledish5.chatgpt.site';
const cors={'Access-Control-Allow-Headers':'authorization,apikey,content-type','Access-Control-Allow-Methods':'POST,OPTIONS','Cache-Control':'no-store'};
const allowedOrigins=new Set([site,'https://clarahuan.github.io']);
function allowedEndpoint(subscription:any){try{const u=new URL(subscription.endpoint);return u.protocol==='https:'&&(u.hostname==='web.push.apple.com'||u.hostname.endsWith('.push.apple.com')||u.hostname==='fcm.googleapis.com'||u.hostname==='updates.push.services.mozilla.com');}catch{return false;}}
async function vapid(db:any){const read=await db.rpc('mini_clara_push_config');if(read.error)throw read.error;if(read.data)return read.data;const keys=webpush.generateVAPIDKeys(),result=await db.rpc('mini_clara_push_config',{p_public:keys.publicKey,p_private:keys.privateKey});if(result.error)throw result.error;return result.data;}
Deno.serve(async(request:Request)=>{
 const origin=request.headers.get('Origin'),headers={...cors,...(origin&&allowedOrigins.has(origin)?{'Access-Control-Allow-Origin':origin}:{}),'Vary':'Origin'};
 const response=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers:{...headers,'Content-Type':'application/json'}});
 if(origin&&!allowedOrigins.has(origin))return response({message:'Origin not allowed'},403);
 if(request.method==='OPTIONS')return new Response(null,{status:204,headers});
 if(request.method!=='POST')return response({message:'Method not allowed'},405);
 const db=createClient(Deno.env.get('SUPABASE_URL')!,Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,{auth:{persistSession:false,autoRefreshToken:false}});
 try{
  if(Number(request.headers.get('Content-Length')||0)>8192)return response({message:'Request too large'},413);
  const input=await request.json();
  if(input.action==='setup'||input.action==='test'){
   const token=(request.headers.get('Authorization')||'').replace(/^Bearer /,'');
   const {data,error}=await db.auth.getUser(token);if(error||!data.user)return response({message:'请先登录'},401);
   const config=await vapid(db);
   if(input.action==='setup')return response({publicKey:config.publicKey});
   if(typeof input.device!=='string'||!/^[0-9a-f-]{36}$/i.test(input.device))return response({message:'Invalid device'},400);
   const {data:subscription,error:subscriptionError}=await db.from('mini_clara_push_subscriptions').update({last_test_at:new Date().toISOString()}).eq('owner_id',data.user.id).eq('device_id',input.device).lt('last_test_at',new Date(Date.now()-30000).toISOString()).select('subscription').maybeSingle();
   if(subscriptionError||!subscription)return response({message:'请先启用通知，测试间隔至少 30 秒。'},400);
   if(!allowedEndpoint(subscription.subscription))return response({message:'Unsupported push service'},400);
   try{await webpush.sendNotification(subscription.subscription,JSON.stringify({title:'Clara 已经准备好了',body:'这是测试通知。电脑关机时，也可以由云端发送提醒。',tag:'clara-test',url:'/'}),{TTL:120,urgency:'high',timeout:10000,vapidDetails:{subject:site,publicKey:config.publicKey,privateKey:config.privateKey}});}catch{return response({message:'测试推送未能送达通知服务，请重新启用通知。'},502);}
   return response({sent:true});
  }
  if(input.action!=='dispatch'||typeof input.ticket!=='string'||!/^[0-9a-f-]{36}$/i.test(input.ticket))return response({message:'Invalid request'},400);
  const {data:jobs,error}=await db.rpc('mini_clara_claim_notifications',{p_token:input.ticket});if(error)return response({message:'Unauthorized dispatch'},403);
  const config=await vapid(db);
  let sent=0,failed=0;
  for(const job of jobs){
   // Recheck the generation immediately before sending, so a paused/finished task cancels stale work.
   const {data:current}=await db.from('mini_clara_reminders').select('version').eq('owner_id',job.owner).eq('device_id',job.device).maybeSingle();
   if(current?.version!==job.version)continue;
   if(!allowedEndpoint(job.subscription)){failed++;continue;}
   const payload={title:job.finish?'这一段完成了':'起来活动一下吧',body:job.finish?'计时已结束，打开 Clara 保存记录。':'已经专注约 40 分钟，给自己一点活动时间。',tag:'clara-'+job.device+'-'+job.version,url:'/',version:job.version};
   try{await webpush.sendNotification(job.subscription,JSON.stringify(payload),{TTL:300,urgency:'high',timeout:10000,vapidDetails:{subject:site,publicKey:config.publicKey,privateKey:config.privateKey}});sent++;}
   catch(error){failed++;if([404,410].includes(error.statusCode))await db.from('mini_clara_push_subscriptions').delete().eq('owner_id',job.owner).eq('device_id',job.device);}
  }
  return response({sent,failed});
 }catch{return response({message:'通知服务暂不可用'},500);}
});
