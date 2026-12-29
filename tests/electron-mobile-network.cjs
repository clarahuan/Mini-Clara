// Native browser fetch regression. No preload or fetch mock; local test data only.
const {app,BrowserWindow}=require('electron'),http=require('node:http'),fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
app.setPath('userData',path.join(__dirname,'../test-results/native-fetch-'+Date.now()));let server;
app.whenReady().then(async()=>{try{
 const source=fs.readFileSync(path.join(__dirname,'../shared/cloud-api.js'),'utf8');let signups=0;
 server=http.createServer(async(req,res)=>{
  if(req.url==='/'){res.setHeader('Content-Type','text/html');return res.end('<!doctype html><script src="/cloud-api.js"></script>');}
  if(req.url==='/cloud-api.js'){res.setHeader('Content-Type','application/javascript');return res.end(source);}
  if(req.url==='/auth/v1/settings'){res.setHeader('Content-Type','application/json');return res.end('{"external":{"email":true}}');}
  if(req.url==='/auth/v1/signup'&&req.method==='POST'){signups++;res.writeHead(422,{'Content-Type':'application/json'});return res.end('{"error_code":"email_address_not_authorized","msg":"synthetic auth result"}');}
  res.writeHead(404);res.end();
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const w=new BrowserWindow({show:false,width:390,height:844});await w.loadURL('http://127.0.0.1:'+server.address().port);const run=s=>w.webContents.executeJavaScript(s);
 const baseline=await run(`(async()=>{try{const holder={fetchImpl:fetch};await holder.fetchImpl(location.href);return 'ok';}catch(e){return e.message;}})()`);assert.match(baseline,/Illegal invocation/);
 const result=await run(`(async()=>{const api=new ClaraCloud.CloudApi({url:'https://example.supabase.co',key:'synthetic-public-key'});api.url=location.origin;const settings=await api.request('/auth/v1/settings',{auth:false});try{await api.signUp('synthetic@example.invalid','synthetic-password');}catch(e){return {settings,status:e.status,code:e.code};}})()`);
 assert.equal(result.settings.external.email,true);assert.equal(result.status,422);assert.equal(result.code,'email_address_not_authorized');assert.equal(signups,1);
 console.log('NATIVE BROWSER FETCH PASS: original failure reproduced, fixed requests reach server');w.destroy();server.close(()=>app.exit(0));
 }catch(error){console.error(error);server?.close();app.exit(1);}});
