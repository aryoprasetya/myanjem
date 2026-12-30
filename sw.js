/* MyAnjem Apps Service Worker v1.0.0 — apps.myanjem.my.id */
const CACHE_NAME='myanjem-apps-v1.0.0-r9';
const SHELL=[
  '/offline.html',
  '/apps/manifest.webmanifest',
  '/apps/apps.css?v=1.0.0-r8',
  '/apps/myanjem-apps-api.js?v=1.0.0-r8',
  '/apps/myanjem-image-cropper.js?v=1.0.0-r8',
  '/myanjem-consistency.css?v=1.0.0-r8',
  '/myanjem-global.js?v=1.0.0-r8',
  '/myanjem-config.js?v=1.0.0',
  '/myanjem-turnstile.js?v=1.0.0',
  '/',
  '/myride',
  '/mycar',
  '/mybakul',
  '/logo.png.png',
  '/icons/icon-192.png',
  '/apps/assets/services/myride.webp',
  '/apps/assets/services/mycar.webp',
  '/apps/assets/services/mybakul.webp',
  '/apps/assets/banners/banner.png',
  '/apps/assets/banners/banner2.png',
  '/apps/assets/banners/banner3.png',
  '/apps/assets/audio/notif.mp3',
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
  '/driver-terdekat',
  '/account',
  '/share-location'
];
self.addEventListener('message',event=>{if(event.data&&event.data.type==='SKIP_WAITING')self.skipWaiting();});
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
function isStaticAsset(path){return /\.(?:js|css|png|webp|jpg|jpeg|webmanifest|svg|woff2?|mp3)$/i.test(path);}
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
