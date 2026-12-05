(function(){
  'use strict';
  const API_URL='https://script.google.com/macros/s/AKfycbxpXUKQeNXD1S4KyOAz2dWJ3YJiIOwiRa9nTWvX9Qi_4bZaxKEFP5AcePxjDyfp_9dh/exec';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  function rpc(action,payload={}){return new Promise((resolve,reject)=>{const cb='__ma2_cb_'+Date.now()+'_'+Math.random().toString(36).slice(2);const script=document.createElement('script');let done=false;const cleanup=()=>{if(done)return;done=true;clearTimeout(timer);delete window[cb];script.remove()};const timer=setTimeout(()=>{cleanup();reject(new Error('API banner tidak merespons'))},15000);window[cb]=r=>{cleanup();resolve(r)};try{const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(payload)))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');const url=new URL(API_URL);url.searchParams.set('ma2','1');url.searchParams.set('action',action);url.searchParams.set('payload',encoded);url.searchParams.set('callback',cb);url.searchParams.set('_',Date.now());script.src=url.toString();script.onerror=()=>{cleanup();reject(new Error('Gagal memuat banner'))};document.head.appendChild(script)}catch(e){cleanup();reject(e)}})}
  function installSlot(){if(document.getElementById('myanjem-banner-slot'))return;const header=document.querySelector('.app-header');if(!header)return;const slot=document.createElement('section');slot.id='myanjem-banner-slot';slot.className='myanjem-banner-wrap';slot.setAttribute('aria-label','Informasi dan promo');header.insertAdjacentElement('afterend',slot)}
  async function load(){installSlot();const slot=document.getElementById('myanjem-banner-slot');if(!slot)return;try{const result=await rpc('publicBanners');if(!result?.ok||!result.banners?.length){slot.remove();return}slot.innerHTML='<div class="myanjem-banner-list">'+result.banners.map(b=>{const target=String(b.targetUrl||'');const href=/^https:\/\//i.test(target)||(target.startsWith('/')&&!target.startsWith('//'))?target:'#';return `<a class="myanjem-banner-card" href="${esc(href)}" ${/^https?:\/\//i.test(href)?'target="_blank" rel="noopener noreferrer"':''} aria-label="${esc(b.title||'Informasi MyAnjem')}"><img loading="lazy" src="${esc(b.imageUrl)}" alt="${esc(b.altText||b.title||'Banner MyAnjem')}"><div class="myanjem-banner-caption">${esc(b.title||'Informasi MyAnjem')}</div></a>`}).join('')+'</div>'}catch(e){slot.remove()}}
  function enablePageTransitions(){
    document.addEventListener('click',event=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      const anchor=event.target.closest('a[href]');
      if(!anchor||anchor.target||anchor.hasAttribute('download')||anchor.getAttribute('href').startsWith('#'))return;
      let destination;try{destination=new URL(anchor.href,location.href)}catch(e){return}
      if(destination.origin!==location.origin||destination.href===location.href)return;
      if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      event.preventDefault();document.body.classList.add('ma-page-leaving');
      setTimeout(()=>location.assign(destination.href),145);
    },true);
  }
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>{load();enablePageTransitions()},{once:true});else{load();enablePageTransitions()}
})();
