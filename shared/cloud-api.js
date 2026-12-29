(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.ClaraCloud=factory();})(typeof globalThis!=='undefined'?globalThis:this,()=>{
 class CloudApi{
  constructor({url,key,fetchImpl=globalThis.fetch.bind(globalThis)}){if(!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(url))throw Error('云端地址无效');Object.assign(this,{url,key,fetchImpl});this.session=null;this.refreshing=null;}
  async request(path,{method='GET',body,auth=true,headers={}}={}){
   if(auth)await this.ensureSession();
   const controller=new AbortController();let timedOut=false;const timeout=setTimeout(()=>{timedOut=true;controller.abort();},20000);
   try{
    let response;
    try{response=await this.fetchImpl(this.url+path,{method,headers:{apikey:this.key,...(auth?{Authorization:'Bearer '+this.session.access_token}:{}),...(body?{'Content-Type':'application/json'}:{}),...headers},...(body?{body:JSON.stringify(body)}:{}),signal:controller.signal});}
    catch(cause){const error=Error(timedOut?'连接云服务超时':'网页未能连接云服务');error.code=timedOut?'CLOUD_TIMEOUT':'CLOUD_NETWORK';throw error;}
    const data=await response.json().catch(()=>null);if(!response.ok){const error=Error(data?.msg||data?.message||data?.error_description||'云端连接失败');error.code=data?.code||data?.error_code;error.status=response.status;throw error;}return data;
   }finally{clearTimeout(timeout);}
  }
  setSession(data){this.session={...data,expires_at:data.expires_at||Math.floor(Date.now()/1000)+(data.expires_in||3600)};return this.session;}
  async signIn(email,password){return this.setSession(await this.request('/auth/v1/token?grant_type=password',{method:'POST',auth:false,body:{email,password}}));}
  async signUp(email,password){return this.request('/auth/v1/signup',{method:'POST',auth:false,body:{email,password}});}
  async verifyLink(link){let u;try{u=new URL(link);if(u.origin==='https://www.google.com'&&u.pathname==='/url'){const target=u.searchParams.get('q')||u.searchParams.get('url');u=new URL(target);}}catch{throw Error('验证链接格式无效，请复制邮件按钮的完整链接');}if(u.origin!==this.url||u.pathname!=='/auth/v1/verify'||u.username||u.password)throw Error('请使用本项目发送的邮箱验证链接');const token=u.searchParams.get('token')||u.searchParams.get('token_hash'),type=u.searchParams.get('type');if(!token||!['signup','email'].includes(type))throw Error('请使用注册邮箱验证链接');return this.setSession(await this.request('/auth/v1/verify',{method:'POST',auth:false,body:{token_hash:token,type}}));}
  async ensureSession(){if(!this.session?.refresh_token)throw Error('请先登录');if(this.session.expires_at>Date.now()/1000+90)return;if(!this.refreshing)this.refreshing=this.request('/auth/v1/token?grant_type=refresh_token',{method:'POST',auth:false,body:{refresh_token:this.session.refresh_token}}).then(d=>this.setSession(d)).finally(()=>{this.refreshing=null;});return this.refreshing;}
  async signOut(){try{if(this.session)await this.request('/auth/v1/logout?scope=local',{method:'POST',body:{}});}finally{this.session=null;}}
  async rows(kind,since){const result=[];let cursor;for(;;){const query=new URLSearchParams({select:'id,data,revision,updated_at',order:'updated_at.asc,id.asc',limit:'500'});if(since)query.set('updated_at','gte.'+since);if(cursor)query.set('or',`(updated_at.gt.${cursor.updated_at},and(updated_at.eq.${cursor.updated_at},id.gt.${cursor.id}))`);const rows=await this.request('/rest/v1/mini_clara_'+kind+'?'+query);result.push(...rows);if(rows.length<500)return result;cursor=rows.at(-1);}}
  write(kind,id,data,revision=null){return this.request('/rest/v1/rpc/mini_clara_write',{method:'POST',body:{p_kind:kind,p_id:id,p_data:data,p_expected:revision}});}
  now(){return this.request('/rest/v1/rpc/mini_clara_now',{method:'POST',body:{}});}
 }
 return {CloudApi};
});
