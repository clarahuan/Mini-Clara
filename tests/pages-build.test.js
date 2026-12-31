const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),cp=require('node:child_process');
const root=path.join(__dirname,'..');
test('Pages package stays within repository scope and contains no private backend credentials',async()=>{
 cp.execFileSync(process.execPath,['scripts/build-mobile-pages.cjs'],{cwd:root});const out=path.join(root,'output/github-pages');
 const manifest=JSON.parse(fs.readFileSync(path.join(out,'manifest.webmanifest'),'utf8'));assert.equal(manifest.start_url,'./');assert.equal(manifest.scope,'./');
 for(const file of fs.readdirSync(out)){assert.ok(!/\.env|data\.json|cloud-session|\.ts$/.test(file));if(/\.js$|\.html$/.test(file))assert.doesNotMatch(fs.readFileSync(path.join(out,file),'utf8'),/sb_secret_|SUPABASE_SERVICE_ROLE_KEY/);}
 const handlers={};let opened,shown;const scope='https://clarahuan.github.io/Mini-Clara/';
 vm.runInNewContext(fs.readFileSync(path.join(out,'sw.js'),'utf8'),{self:{registration:{scope,showNotification:async(title,options)=>{shown=options;}},addEventListener:(name,handler)=>handlers[name]=handler},URL,clients:{matchAll:async()=>[{url:'https://clarahuan.github.io/Expense_Tracker/',focus:async()=>{throw Error('must not focus unrelated app');}}],openWindow:async url=>{opened=url;}}});
 let promise;handlers.push({data:{json:()=>({title:'test'})},waitUntil:p=>promise=p});await promise;assert.equal(shown.data.url,scope);
 handlers.notificationclick({notification:{close(){}},waitUntil:p=>promise=p});await promise;assert.equal(opened,scope);
});
