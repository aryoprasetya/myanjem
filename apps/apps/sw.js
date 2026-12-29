/* MyAnjem Apps Service Worker v7.0.19 — apps.myanjem.my.id */
const CACHE_NAME='myanjem-apps-v7.0.19';
const SHELL=[
  '/offline.html',
  '/apps/manifest.webmanifest',
  '/apps/apps.css?v=7.0.19',
  '/apps/myanjem-apps-api.js?v=7.0.19',
  '/myanjem-consistency.css?v=7.0.19',
  '/myanjem-global.js?v=7.0.19',
  '/myanjem-config.js?v=7.0.19',
  '/myanjem-turnstile.js?v=7.0.19',
  '/',
  '/myride',
  '/mycar',
  '/mybakul',
  '/logo.png.png',
  '/icons/icon-192.png',
  '/apps/assets/services/myride.webp',
  '/apps/assets/services/mycar.webp',
  '/apps/assets/services/mybakul.webp',
  '/apps/assets/services/myjastip.webp',
  '/apps/assets/services/myjoki.webp',
  '/apps/assets/services/mylaundry.webp',
  '/apps/assets/services/mycleaner.webp',
  '/apps/assets/services/myservice.webp',
  '/driver',
  '/invoice',
  '/track',
  '/riwayat',
  '/tanya',
  '/toko',
  '/account',
  '/share-location'
];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(SHELL)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('myanjem-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
function cacheCopy(event,request,response){
  if(!response||!response.ok||response.type==='opaque'||response.bodyUsed)return;
  let copy;try{copy=response.clone()}catch(_){return}
  event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.put(request,copy)).catch(()=>undefined));
}
function noCacheNavigation(path){
  return path.startsWith('/api/')||['/account','/driver','/invoice','/track','/riwayat','/tanya','/toko','/mybakul/listing','/mybakul/admin','/share-location'].includes(path);
}
function isStaticAsset(path){return /\.(?:js|css|png|webp|jpg|jpeg|webmanifest|svg|woff2?)$/i.test(path);}
self.addEventListener('fetch',event=>{
  const request=event.request;
  if(request.method!=='GET')return;
  let url;try{url=new URL(request.url)}catch(_){return;}
  if(url.origin!==self.location.origin)return;
  if(request.mode==='navigate'&&!noCacheNavigation(url.pathname)){
    event.respondWith((async()=>{
      try{const response=await fetch(request);cacheCopy(event,request,response);return response;}
      catch(_){return (await caches.match(request))||(await caches.match('/offline.html'))||Response.error();}
    })());
    return;
  }
  if(isStaticAsset(url.pathname)){
    event.respondWith((async()=>{
      const cached=await caches.match(request);
      const network=fetch(request).then(response=>{cacheCopy(event,request,response);return response}).catch(()=>null);
      if(cached){event.waitUntil(network.then(()=>undefined));return cached;}
      return (await network)||Response.error();
    })());
  }
});
