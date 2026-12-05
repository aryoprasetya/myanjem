(function(){
  'use strict';

  const API_URL = 'https://script.google.com/macros/s/AKfycbzGW_SbJPh6xzeGzonBDIUYEkVcIk1TyWDtcbyXwoYv9Okc47HfZVoVSzzEljQVG_CI/exec';
  const SEEN_KEY = 'myanjem:popup-ad:shown:v6.7';
  const CLOSE_DELAY_MS = 20000;
  const SHOW_DELAY_MS = 900;
  let modalTimer = null;
  let countdownTimer = null;
  let closeEnabled = false;
  let modal = null;
  let previousOverflow = '';
  let activeKeyHandler = null;

  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'
  }[ch]));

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

  function rpc(action){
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
      timer = setTimeout(() => { cleanup(); reject(new Error('Endpoint popup tidak merespons dalam 15 detik.')); }, 15000);
      window[callback] = result => { cleanup(); resolve(result); };
      const url = new URL(API_URL);
      url.searchParams.set('ma2', '1');
      url.searchParams.set('action', action);
      url.searchParams.set('callback', callback);
      url.searchParams.set('_', String(Date.now()));
      script.src = url.toString();
      script.onerror = () => { cleanup(); reject(new Error('Tidak dapat menghubungi endpoint popup My ANJEM.')); };
      document.head.appendChild(script);
    });
  }

  function storageGet(){
    try { return sessionStorage.getItem(SEEN_KEY) === '1'; } catch (_) { return false; }
  }
  function storageSet(){
    try { sessionStorage.setItem(SEEN_KEY, '1'); } catch (_) {}
  }

  function setCloseState(button, status, count){
    button.disabled = !closeEnabled;
    button.setAttribute('aria-label', closeEnabled ? 'Tutup iklan' : 'Tombol tutup tersedia dalam ' + count + ' detik');
    status.textContent = closeEnabled ? 'Iklan dapat ditutup' : 'Tutup dalam ' + count + ' dtk';
    if (closeEnabled) status.classList.add('is-ready');
  }

  function closePopup(){
    if (!modal || !closeEnabled) return;
    clearInterval(countdownTimer);
    if (activeKeyHandler) { document.removeEventListener('keydown', activeKeyHandler); activeKeyHandler = null; }
    modal.classList.add('is-closing');
    document.body.style.overflow = previousOverflow;
    const current = modal;
    modal = null;
    setTimeout(() => current.remove(), 260);
  }

  function createPopup(items){
    const overlay = document.createElement('div');
    overlay.className = 'ma-ad-overlay';
    overlay.setAttribute('data-ma-ad-popup', 'true');
    const dialog = document.createElement('section');
    dialog.className = 'ma-ad-dialog';
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    dialog.setAttribute('aria-label', 'Iklan dan informasi My ANJEM');
    dialog.tabIndex = -1;

    const top = document.createElement('div');
    top.className = 'ma-ad-topbar';
    const brand = document.createElement('div');
    brand.className = 'ma-ad-brand';
    brand.innerHTML = '<span class="ma-ad-brand-mark">✦</span><span><b>My ANJEM</b><small>PROMO & INFORMASI</small></span>';
    const closeGroup = document.createElement('div');
    closeGroup.className = 'ma-ad-close-group';
    const countdown = document.createElement('span');
    countdown.className = 'ma-ad-countdown';
    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'ma-ad-close';
    close.disabled = true;
    close.textContent = '×';
    close.addEventListener('click', closePopup);
    closeGroup.append(countdown, close);
    top.append(brand, closeGroup);

    const media = document.createElement('div');
    media.className = 'ma-ad-media';
    const footer = document.createElement('div');
    footer.className = 'ma-ad-footer';
    const title = document.createElement('div');
    title.className = 'ma-ad-title';
    const navigation = document.createElement('div');
    navigation.className = 'ma-ad-navigation';
    const prev = document.createElement('button');
    prev.type = 'button'; prev.className = 'ma-ad-nav'; prev.textContent = '‹'; prev.setAttribute('aria-label','Iklan sebelumnya');
    const indicator = document.createElement('span'); indicator.className = 'ma-ad-indicator';
    const next = document.createElement('button');
    next.type = 'button'; next.className = 'ma-ad-nav'; next.textContent = '›'; next.setAttribute('aria-label','Iklan berikutnya');
    navigation.append(prev, indicator, next);
    footer.append(title, navigation);
    dialog.append(top, media, footer);
    overlay.append(dialog);
    document.body.append(overlay);

    previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    modal = overlay;

    let index = 0;
    function renderSlide(){
      const item = items[index];
      const src = imageUrl(item.imageUrl);
      media.replaceChildren();
      const target = safeUrl(item.targetUrl, true);
      const image = document.createElement('img');
      image.className = 'ma-ad-image';
      image.src = src;
      image.alt = String(item.altText || item.title || 'Banner My ANJEM');
      image.loading = 'eager';
      image.decoding = 'async';
      image.addEventListener('error', () => {
        const fallback = document.createElement('div');
        fallback.className = 'ma-ad-image-fallback';
        fallback.textContent = 'Gambar iklan tidak dapat dimuat. Periksa URL gambar di dashboard admin.';
        media.replaceChildren(fallback);
      }, { once: true });
      if (target){
        const link = document.createElement('a');
        link.className = 'ma-ad-image-link';
        link.href = target;
        if (/^https:\/\//i.test(target)){ link.target = '_blank'; link.rel = 'noopener noreferrer'; }
        link.setAttribute('aria-label', 'Buka ' + String(item.title || 'iklan'));
        link.append(image);
        media.append(link);
      } else media.append(image);
      title.textContent = String(item.title || 'Informasi My ANJEM');
      indicator.textContent = items.length > 1 ? (index + 1) + ' / ' + items.length : 'IKLAN';
      prev.hidden = next.hidden = items.length < 2;
    }
    prev.addEventListener('click', () => { index = (index - 1 + items.length) % items.length; renderSlide(); });
    next.addEventListener('click', () => { index = (index + 1) % items.length; renderSlide(); });
    overlay.addEventListener('click', event => { if (event.target === overlay) closePopup(); });
    activeKeyHandler = function(event){ if (event.key === 'Escape' && closeEnabled) closePopup(); };
    document.addEventListener('keydown', activeKeyHandler);

    closeEnabled = false;
    const deadline = Date.now() + CLOSE_DELAY_MS;
    function updateCountdown(){
      const remaining = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      if (remaining <= 0){
        closeEnabled = true;
        setCloseState(close, countdown, 0);
        clearInterval(countdownTimer);
        close.focus({ preventScroll: true });
      } else setCloseState(close, countdown, remaining);
    }
    updateCountdown();
    countdownTimer = setInterval(updateCountdown, 250);
    requestAnimationFrame(() => overlay.classList.add('is-visible'));
  }

  async function loadPopup(){
    if (storageGet()) return;
    try {
      const result = await rpc('bannerPopup');
      if (!result || result.ok !== true) throw new Error(result && result.message ? result.message : 'Respons endpoint popup tidak valid.');
      if (String(result.version || '') !== '6.7.0') {
        throw new Error('Backend belum v6.7.0 (terdeteksi ' + String(result.version || 'tanpa versi') + '). Deploy Code.gs v6.7 dan cek URL /exec.');
      }
      const items = (Array.isArray(result.banners) ? result.banners : []).filter(item => imageUrl(item && item.imageUrl));
      if (!items.length) { storageSet(); return; }
      storageSet();
      modalTimer = setTimeout(() => createPopup(items), SHOW_DELAY_MS);
    } catch (error) {
      // Jangan membuat slot kosong. Log ini hanya untuk diagnosis teknis.
      console.warn('[MyAnjem popup iklan]', error);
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

  function boot(){ loadPopup(); enablePageTransitions(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
  window.addEventListener('pagehide', () => { clearTimeout(modalTimer); clearInterval(countdownTimer); });
})();
