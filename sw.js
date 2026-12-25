/* V3.4.40: network-first static files; old JS/CSS must not mask a deployed update. */
const CACHE='pigfarm-shell-v3.4.40-network-first-20261224';
importScripts('./data/f03-indexed/index.js');
const ASSETS=[
 './index.html','./index-v3440.html','./firebase-auth-diagnostic.html','./tools/f03-collector.html','./manifest.webmanifest','./favicon.ico',
 './assets/css/workspace.css','./assets/vendor/leaflet/leaflet.js','./assets/vendor/leaflet/leaflet.css','./assets/vendor/leaflet/images/marker-icon.png','./assets/vendor/leaflet/images/marker-icon-2x.png','./assets/vendor/leaflet/images/marker-shadow.png','./assets/vendor/leaflet/images/layers.png','./assets/vendor/leaflet/images/layers-2x.png','./assets/css/app-v3440.css','./assets/css/ui.css','./assets/js/ui.js','./assets/js/health.js',
 './assets/css/desktop.css','./assets/css/geo.css','./assets/js/desktop.js','./assets/js/geo.js',
 './assets/css/mobile.css','./assets/css/farm-info.css','./assets/css/help.css','./assets/js/mobile.js','./assets/js/mobile-viewport.js','./assets/js/f03-services.js','./assets/js/f03-county.js','./assets/js/f03-county-ui.js',
 './assets/js/help.js','./assets/js/pig-core.js','./assets/js/cloud-config.js','./assets/js/address-lookup.js','./assets/js/community-v3440.js','./assets/js/app-v3440.js','./assets/js/pwa-install-v3440.js',
 './data/f03-indexed/index.js','./data/f03-y112-yunlin.js','./data/legacy-farms.js',
 './icons/app-192.png','./icons/app-512.png','./icons/app-maskable-512.png','./icons/apple-touch-icon.png'
];
const PACK_PATHS=Object.keys(self.F03IndexedData.packs).map(path=>'./data/f03-indexed/'+path);
ASSETS.push(...PACK_PATHS);
self.addEventListener('install',event=>{
 event.waitUntil(caches.open(CACHE).then(c=>c.addAll(ASSETS.map(path=>new Request(new URL(path,self.registration.scope),{cache:"reload"})))).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>{
 event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('pigfarm-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',event=>{
 const req=event.request;
 if(req.method!=='GET')return;
 const url=new URL(req.url);
 if(url.origin!==self.location.origin)return;
 const base=new URL('./',self.registration.scope);
 if(!url.pathname.startsWith(base.pathname))return;
 const shell=ASSETS.some(p=>new URL(p,base).pathname===url.pathname);
 const navigation=req.mode==='navigate';
 if(!shell && !navigation)return;
 // Every online load checks the deployment; offline keeps the last complete shell.
 // Avoid caching requests with query params as extra copies: normalize using a shell URL.
 const key=navigation&&url.pathname===base.pathname?new URL('./index.html',base):new URL(url.pathname,base.origin);
 // Immutable regional packs can use the verified versioned precache directly.
 if(PACK_PATHS.some(p=>new URL(p,base).pathname===url.pathname)){
  event.respondWith(caches.open(CACHE).then(async c=>{const hit=await c.match(key);if(hit)return hit;const r=await fetch(req);if(r.ok)await c.put(key,r.clone());return r;}));return;
 }
 event.respondWith(fetch(req,{cache:'no-store'}).then(r=>{
  if(r.ok && r.type!=='opaque'){
   const copy=r.clone();
   event.waitUntil(caches.open(CACHE).then(c=>c.put(key,copy)).catch(()=>{}));
  }
  return r;
 }).catch(()=>caches.match(key).then(hit=>hit||new Response('目前離線且尚無可用的離線頁面。',{status:503,headers:{'Content-Type':'text/plain;charset=utf-8'}}))));
});
