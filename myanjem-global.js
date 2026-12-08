(function(){
  'use strict';

  const API_URL = 'https://script.google.com/macros/s/AKfycbwt335iYhISEc2K3MadptgWrt23DJr72nyG_Bq5t2ItD6H4nV7LnVubpY_3LIMPHono/exec';
  const EXPECTED_BACKEND_VERSION = '6.8.0';
  const ROTATE_MS = 8000;
  let bannerRoot = null;

  function safeUrl(raw, allowPath){
    const value = String(raw || '').trim();
    if (/^https:\/\//i.test(value)) return value;
    if (allowPath && value.startsWith('/') && !value.startsWith('//')) return value;
    return '';
  }

  function imageUrl(raw){
    const value = safeUrl(raw, false);
    if (!value) return '';
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase();
      if (['drive.google.com','docs.google.com','drive.usercontent.google.com'].includes(host)) {
        let id = url.searchParams.get('id') || '';
        const match = url.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,200})/);
        if (!id && match) id = match[1];
        if (id && /^[A-Za-z0-9_-]{10,200}$/.test(id)) {
          return '/api/driver-photo?id=' + encodeURIComponent(id);
        }
      }
      return value;
    } catch (_) { return ''; }
  }

  function jsonp(action, payload){
    return new Promise((resolve, reject) => {
      const callback = '__ma2_cb_' + Date.now() + '_' + Math.random().toString(36).slice(2);
      const script = document.createElement('script');
      let settled = false;
      let timer;
      const cleanup = () => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        try { delete window[callback]; } catch (_) { window[callback] = undefined; }
        script.remove();
      };
      timer = setTimeout(() => { cleanup(); reject(new Error('Endpoint banner footer tidak merespons dalam 15 detik.')); }, 15000);
      window[callback] = result => { cleanup(); resolve(result); };
      const url = new URL(API_URL);
      const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(payload || {})))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
      url.searchParams.set('ma2', '1');
      url.searchParams.set('action', action);
      if (encoded) url.searchParams.set('payload', encoded);
      url.searchParams.set('callback', callback);
      url.searchParams.set('_', String(Date.now()));
      script.src = url.toString();
      script.onerror = () => { cleanup(); reject(new Error('Tidak dapat menghubungi endpoint banner My ANJEM.')); };
      document.head.appendChild(script);
    });
  }

  function adsVisitorId(){
    try { let id=localStorage.getItem('myanjem_ads_visitor_id'); if(!id){id=(window.crypto&&crypto.randomUUID)?crypto.randomUUID():'v'+Date.now().toString(36)+Math.random().toString(36).slice(2);localStorage.setItem('myanjem_ads_visitor_id',id);} return id; }
    catch(_){ return 'v'+Date.now().toString(36)+Math.random().toString(36).slice(2); }
  }
  function trackAd(item,eventType){
    if(!item || !item.bannerId || !navigator.sendBeacon) return;
    const payload={bannerId:String(item.bannerId),eventType,visitorId:adsVisitorId(),pagePath:location.pathname,referrer:document.referrer||'',userAgent:navigator.userAgent||''};
    const body=new URLSearchParams({ma2:'1',action:'adsTrackEvent',payload:JSON.stringify(payload)});
    try { navigator.sendBeacon(API_URL,body); } catch(_){ /* metrik tidak boleh mengganggu navigasi */ }
  }

  function findFooter(){
    return document.querySelector('footer.site-footer')
      || document.querySelector('footer.footer')
      || document.querySelector('footer');
  }

  function makeElement(tag, className, text){
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function createFooterBanner(items){
    const footer = findFooter();
    if (!footer || !footer.parentNode || !items.length) return;

    const root = makeElement('section', 'myanjem-footer-ads');
    root.id = 'myanjem-footer-ads';
    root.setAttribute('aria-label', 'Banner promosi My ANJEM');

    const heading = makeElement('div', 'myanjem-footer-ad-heading');
    const label = makeElement('span', 'myanjem-footer-ad-label', 'PROMO & INFORMASI');
    const note = makeElement('span', 'myanjem-footer-ad-note', 'Pilihan penawaran untukmu');
    heading.append(label, note);

    const frame = makeElement('div', 'myanjem-footer-ad-frame');
    const stage = makeElement('div', 'myanjem-footer-ad-stage');
    const controls = makeElement('div', 'myanjem-footer-ad-controls');
    const previous = makeElement('button', 'myanjem-footer-ad-arrow is-prev', '‹');
    previous.type = 'button';
    previous.setAttribute('aria-label', 'Banner sebelumnya');
    const next = makeElement('button', 'myanjem-footer-ad-arrow is-next', '›');
    next.type = 'button';
    next.setAttribute('aria-label', 'Banner berikutnya');
    controls.append(previous, next);

    const meta = makeElement('div', 'myanjem-footer-ad-meta');
    const title = makeElement('div', 'myanjem-footer-ad-title');
    const dots = makeElement('div', 'myanjem-footer-ad-dots');
    meta.append(title, dots);
    frame.append(stage, controls);
    root.append(heading, frame, meta);
    footer.parentNode.insertBefore(root, footer);
    bannerRoot = root;

    let index = 0;
    let timer = null;
    let currentItem = null;
    let isInView = false;
    let lastImpressionBanner = '';
    function recordVisibleImpression(){
      if(!isInView || !currentItem || !currentItem.bannerId) return;
      const key=String(currentItem.bannerId);
      if(key===lastImpressionBanner) return;
      lastImpressionBanner=key;
      trackAd(currentItem,'IMPRESSION');
    }
    if('IntersectionObserver' in window){
      const observer=new IntersectionObserver(entries=>{
        entries.forEach(entry=>{
          if(entry.target===root){isInView=entry.isIntersecting && entry.intersectionRatio>=0.5;recordVisibleImpression();}
        });
      },{threshold:[0,0.5,1]});
      observer.observe(root);
    }else{
      isInView=true;
    }
    const dotButtons = items.map((item, i) => {
      const dot = makeElement('button', 'myanjem-footer-ad-dot');
      dot.type = 'button';
      dot.setAttribute('aria-label', 'Tampilkan banner ' + (i + 1));
      dot.addEventListener('click', () => show(i, true));
      dots.append(dot);
      return dot;
    });

    function stopRotation(){ if (timer) { clearInterval(timer); timer = null; } }
    function startRotation(){
      stopRotation();
      if (items.length < 2 || document.hidden) return;
      timer = setInterval(() => show((index + 1) % items.length, false), ROTATE_MS);
    }

    function show(nextIndex, interacted){
      index = (nextIndex + items.length) % items.length;
      const item = items[index];
      currentItem=item;
      lastImpressionBanner='';
      recordVisibleImpression();
      const src = imageUrl(item.imageUrl);
      stage.replaceChildren();
      const image = makeElement('img', 'myanjem-footer-ad-image');
      image.src = src;
      image.alt = String(item.altText || item.title || 'Banner promosi My ANJEM');
      image.loading = 'lazy';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        const fallback = makeElement('div', 'myanjem-footer-ad-fallback', 'Banner tidak dapat dimuat. Periksa URL gambar dan izin aksesnya di dashboard admin.');
        stage.replaceChildren(fallback);
      }, { once: true });

      const target = safeUrl(item.targetUrl, true);
      if (target){
        const link = makeElement('a', 'myanjem-footer-ad-link');
        link.href = target;
        link.setAttribute('aria-label', 'Buka ' + String(item.title || 'informasi promosi'));
        if (/^https:\/\//i.test(target)){ link.target = '_blank'; link.rel = 'noopener noreferrer'; }
        link.addEventListener('click', () => trackAd(item,'CLICK'), { passive: true });
        link.append(image);
        stage.append(link);
      } else stage.append(image);

      title.textContent = String(item.title || 'Informasi My ANJEM');
      dotButtons.forEach((dot, i) => {
        dot.classList.toggle('is-active', i === index);
        dot.setAttribute('aria-current', i === index ? 'true' : 'false');
      });
      previous.hidden = next.hidden = items.length < 2;
      if (interacted) startRotation();
    }

    previous.addEventListener('click', () => show(index - 1, true));
    next.addEventListener('click', () => show(index + 1, true));
    root.addEventListener('mouseenter', stopRotation);
    root.addEventListener('mouseleave', startRotation);
    root.addEventListener('focusin', stopRotation);
    root.addEventListener('focusout', event => {
      if (!root.contains(event.relatedTarget)) startRotation();
    });
    document.addEventListener('visibilitychange', () => document.hidden ? stopRotation() : startRotation());

    show(0, false);
    startRotation();
  }

  async function loadFooterBanners(){
    try {
      const result = await jsonp('footerBanners');
      if (!result || result.ok !== true) throw new Error(result && result.message ? result.message : 'Respons API banner footer tidak valid.');
      if (String(result.version || '') !== EXPECTED_BACKEND_VERSION) {
        throw new Error('Backend banner harus versi ' + EXPECTED_BACKEND_VERSION + ' (terdeteksi ' + String(result.version || 'tanpa versi') + ').');
      }
      const items = (Array.isArray(result.banners) ? result.banners : [])
        .filter(item => item && imageUrl(item.imageUrl));
      if (!items.length) return;
      createFooterBanner(items);
    } catch (error) {
      console.warn('[MyAnjem banner footer]', error);
    }
  }

  function enablePageTransitions(){
    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const anchor = event.target.closest('a[href]');
      if (!anchor || anchor.target || anchor.hasAttribute('download') || anchor.getAttribute('href').startsWith('#')) return;
      let destination; try { destination = new URL(anchor.href, location.href); } catch (_) { return; }
      if (destination.origin !== location.origin || destination.href === location.href) return;
      if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      event.preventDefault();
      document.body.classList.add('ma-page-leaving');
      setTimeout(() => location.assign(destination.href), 145);
    }, true);
  }

  function boot(){ loadFooterBanners(); enablePageTransitions(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
