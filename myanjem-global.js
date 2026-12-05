(function(){
  'use strict';
  const API_URL='https://script.google.com/macros/s/AKfycbygYKV7W8f9s0Mql_dr5_VXsq6nw1X_BDBsTI6APD9geNlTuARdZy0zLrhBpCwf3xVQ/exec';
  const SLOT_ID='myanjem-banner-slot';
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function rpc(action,payload={}){
    return new Promise((resolve,reject)=>{
      const cb='__ma2_cb_'+Date.now()+'_'+Math.random().toString(36).slice(2);
      const script=document.createElement('script');
      let settled=false;
      const cleanup=()=>{
        if(settled)return;
        settled=true;
        clearTimeout(timer);
        try{delete window[cb]}catch(_){window[cb]=undefined}
        script.remove();
      };
      const timer=setTimeout(()=>{cleanup();reject(new Error('API banner tidak merespons dalam 15 detik.'))},15000);
      window[cb]=result=>{cleanup();resolve(result)};
      try{
        const encoded=btoa(unescape(encodeURIComponent(JSON.stringify(payload))))
          .replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
        const url=new URL(API_URL);
        url.searchParams.set('ma2','1');
        url.searchParams.set('action',action);
        url.searchParams.set('payload',encoded);
        url.searchParams.set('callback',cb);
        url.searchParams.set('_',String(Date.now()));
        script.src=url.toString();
        script.onerror=()=>{cleanup();reject(new Error('Tidak dapat menghubungi layanan banner.'))};
        document.head.appendChild(script);
      }catch(error){cleanup();reject(error)}
    });
  }

  function installSlot(){
    const existing=document.getElementById(SLOT_ID);
    if(existing)return existing;
    const slot=document.createElement('section');
    slot.id=SLOT_ID;
    slot.className='myanjem-banner-wrap';
    slot.setAttribute('aria-label','Banner promosi My ANJEM');
    slot.setAttribute('aria-live','polite');
    const header=document.querySelector('.app-header, .site-header');
    if(header)header.insertAdjacentElement('afterend',slot);
    else {
      const main=document.querySelector('main');
      if(main)main.insertAdjacentElement('beforebegin',slot);
      else document.body.insertAdjacentElement('afterbegin',slot);
    }
    return slot;
  }

  function renderEmpty(slot,message){
    slot.dataset.bannerState='empty';
    slot.innerHTML=`<div class="myanjem-banner-empty" role="status">
      <span class="myanjem-banner-empty-icon" aria-hidden="true">✦</span>
      <span class="myanjem-banner-empty-title">Ruang promosi My ANJEM</span>
      <span class="myanjem-banner-empty-text">${esc(message||'Informasi dan promo terbaru akan tampil di sini.')}</span>
    </div>`;
  }

  function safeTarget(raw){
    const value=String(raw||'').trim();
    if(/^https:\/\//i.test(value))return value;
    if(value.startsWith('/')&&!value.startsWith('//'))return value;
    return '';
  }

  function bannerImageSrc(raw){
    const value=String(raw||'').trim();
    if(!/^https:\/\//i.test(value))return '';
    try{
      const url=new URL(value);
      const host=url.hostname.toLowerCase();
      if(host==='drive.google.com'||host==='docs.google.com'||host==='drive.usercontent.google.com'){
        let fileId=url.searchParams.get('id')||'';
        const match=url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,200})/);
        if(!fileId&&match)fileId=match[1];
        if(fileId&&/^[A-Za-z0-9_-]{10,200}$/.test(fileId))return '/api/driver-photo?id='+encodeURIComponent(fileId);
      }
      return value;
    }catch(_){return ''}
  }

  function renderBanners(slot,banners){
    const valid=(Array.isArray(banners)?banners:[]).map(b=>({...b,displayImageUrl:bannerImageSrc(b?.imageUrl)})).filter(b=>b&&b.displayImageUrl);
    if(!valid.length){renderEmpty(slot,'Banner aktif belum ditambahkan. Tim My ANJEM dapat mengaturnya melalui dashboard admin.');return}
    slot.dataset.bannerState='loaded';
    slot.innerHTML='<div class="myanjem-banner-list">'+valid.map((b,index)=>{
      const title=String(b.title||'Informasi My ANJEM');
      const target=safeTarget(b.targetUrl);
      const label=esc(title);
      const image=esc(String(b.displayImageUrl));
      const alt=esc(b.altText||title);
      const imageMarkup=`<img class="myanjem-banner-image" src="${image}" alt="${alt}" loading="${index===0?'eager':'lazy'}" decoding="async" fetchpriority="${index===0?'high':'auto'}">`;
      const caption=b.title?`<span class="myanjem-banner-caption">${label}</span>`:'';
      if(target){
        const external=/^https:\/\//i.test(target);
        return `<a class="myanjem-banner-card" href="${esc(target)}" aria-label="Buka ${label}" ${external?'target="_blank" rel="noopener noreferrer"':''}>${imageMarkup}${caption}</a>`;
      }
      return `<div class="myanjem-banner-card is-static">${imageMarkup}${caption}</div>`;
    }).join('')+'</div>';
    slot.querySelectorAll('.myanjem-banner-image').forEach(img=>{
      img.addEventListener('error',()=>{
        img.closest('.myanjem-banner-card')?.classList.add('image-error');
        img.alt='Banner tidak dapat dimuat';
        img.remove();
        const card=slot.querySelector('.myanjem-banner-card.image-error');
        if(card&&!card.querySelector('.myanjem-banner-image-error')){
          const fallback=document.createElement('span');
          fallback.className='myanjem-banner-image-error';
          fallback.textContent='Gambar banner tidak dapat dimuat. Periksa kembali URL gambar di dashboard admin.';
          card.prepend(fallback);
        }
      },{once:true});
    });
  }

  async function load(){
    const slot=installSlot();
    renderEmpty(slot,'Memuat informasi dan promo terbaru…');
    try{
      const result=await rpc('publicBanners');
      if(!result||result.ok!==true)throw new Error(result?.message||'Respons layanan banner tidak valid.');
      renderBanners(slot,result.banners||[]);
    }catch(error){
      console.warn('[MyAnjem banner]',error);
      renderEmpty(slot,'Banner belum dapat dimuat. Coba muat ulang halaman atau periksa koneksi API.');
    }
  }

  function enablePageTransitions(){
    document.addEventListener('click',event=>{
      if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
      const anchor=event.target.closest('a[href]');
      if(!anchor||anchor.target||anchor.hasAttribute('download')||anchor.getAttribute('href').startsWith('#'))return;
      let destination;try{destination=new URL(anchor.href,location.href)}catch(_){return}
      if(destination.origin!==location.origin||destination.href===location.href)return;
      if(window.matchMedia&&window.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
      event.preventDefault();document.body.classList.add('ma-page-leaving');
      setTimeout(()=>location.assign(destination.href),145);
    },true);
  }

  function boot(){load();enablePageTransitions()}
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',boot,{once:true});
  else boot();
})();
