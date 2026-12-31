// Build the explicitly authorized public frontend; private data stays in Supabase.
const fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'..'),out=path.join(root,'output/github-pages');fs.mkdirSync(out,{recursive:true});
for(const name of fs.readdirSync(path.join(root,'mobile-web'),{withFileTypes:true}))if(name.isFile())fs.copyFileSync(path.join(root,'mobile-web',name.name),path.join(out,name.name));
for(const name of ['cloud-api.js','journal-stats.js','mobile-timer.js'])fs.copyFileSync(path.join(root,'shared',name),path.join(out,name));
const config=require('../src/cloud-config.json');fs.writeFileSync(path.join(out,'config.js'),'const CLARA_CONFIG='+JSON.stringify({url:config.url,key:config.key})+';\n');
const manifest=JSON.parse(fs.readFileSync(path.join(out,'manifest.webmanifest'),'utf8'));Object.assign(manifest,{id:'./',start_url:'./',scope:'./',name:'Mini Clara 时间手账'});fs.writeFileSync(path.join(out,'manifest.webmanifest'),JSON.stringify(manifest));
const sw=fs.readFileSync(path.join(out,'sw.js'),'utf8').replace("data:{url:'/'}","data:{url:self.registration.scope}").replace("await clients.openWindow('/');","await clients.openWindow(self.registration.scope);").replace('new URL(win.url).origin===self.location.origin','win.url.startsWith(self.registration.scope)');fs.writeFileSync(path.join(out,'sw.js'),sw);
fs.writeFileSync(path.join(out,'.nojekyll'),'');
console.log('Prepared output/github-pages. No deployment performed; no user data or service keys included.');
