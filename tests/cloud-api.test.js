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
