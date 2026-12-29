const {test}=require('node:test'),assert=require('node:assert/strict');
const {CloudApi}=require('../shared/cloud-api');
const config={url:'https://example.supabase.co',key:'synthetic-publishable'};
test('requests work without AbortSignal.timeout and preserve API errors',async()=>{
 const old=AbortSignal.timeout;AbortSignal.timeout=undefined;
 try{
  const api=new CloudApi({...config,fetchImpl:async(url,options)=>{assert.ok(options.signal);assert.equal(options.headers.apikey,config.key);return {ok:false,status:422,json:async()=>({error_code:'email_address_not_authorized',msg:'not allowed'})};}});
  await assert.rejects(api.signUp('synthetic@example.invalid','synthetic-password'),e=>e.code==='email_address_not_authorized'&&e.status===422);
 }finally{AbortSignal.timeout=old;}
});
test('transport failures have a specific code rather than a generic client TypeError',async()=>{
 const api=new CloudApi({...config,fetchImpl:async()=>{throw new TypeError('Failed to fetch');}});
 await assert.rejects(api.request('/auth/v1/settings',{auth:false}),e=>e.code==='CLOUD_NETWORK');
});
test('Gmail wrapped confirmation links are decoded locally and only sent to the configured project',async()=>{
 let calls=0;const api=new CloudApi({...config,fetchImpl:async(url,options)=>{calls++;assert.equal(url,config.url+'/auth/v1/verify');assert.deepEqual(JSON.parse(options.body),{token_hash:'synthetic-token',type:'signup'});return {ok:true,json:async()=>({access_token:'synthetic',refresh_token:'synthetic-refresh'})};}});
 const target=config.url+'/auth/v1/verify?token=synthetic-token&type=signup&redirect_to=http://localhost:3000';
 await api.verifyLink('https://www.google.com/url?q='+encodeURIComponent(target)+'&source=gmail');assert.equal(calls,1);
 await assert.rejects(api.verifyLink('https://www.google.com/url?q='+encodeURIComponent('https://evil.example/auth/v1/verify?token=x&type=signup')),/本项目/);
 await assert.rejects(api.verifyLink(config.url+'/auth/v1/verify?token=x&type=recovery'),/注册邮箱/);assert.equal(calls,1);
});
