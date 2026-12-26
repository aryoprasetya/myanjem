(function(){
  'use strict';

  const API_URL = (window.MYANJEM_CONFIG && window.MYANJEM_CONFIG.apiBaseUrl) || 'https://myanjem-api.prasetyastudioservicehub.workers.dev';

  // Header global hanya merepresentasikan akun RIDER/penumpang.
  // Sesi driver dan admin sepenuhnya terpisah dan tidak boleh mengambil alih
  // tombol Login/avatar pada header, termasuk saat halaman /driver dibuka.
  function readRiderSession(){
    const readValue = key => {
      try { return localStorage.getItem(key) || sessionStorage.getItem(key) || ''; }
      catch (_) { return ''; }
    };
    const riderToken = readValue('ma2_rider_token');
    if (!riderToken) return { token: '', role: '', profile: null, href: '/account' };

    const raw = readValue('ma2_rider_snapshot');
    let profile = null;
    try { profile = raw ? JSON.parse(raw) : null; } catch (_) { profile = null; }
    return {
      token: riderToken,
      role: 'rider',
      profile: profile && typeof profile === 'object' ? profile : null,
      href: '/account'
    };
  }

  function safeProfilePhoto(profile){
    if (!profile) return '';
    const raw = String(profile.photoUrl || profile.photoURL || profile.profilePhotoUrl || profile.profilePhoto || profile.avatarUrl || profile.avatar || '').trim();
    if (!raw) return '';
    try {
      const url = new URL(raw, location.origin);
      if (url.protocol !== 'https:' && url.origin !== location.origin) return '';
      if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
      return url.href;
    } catch (_) { return ''; }
  }

  function buildHeader(){
    const header = document.querySelector('.app-header');
    if (!header) return;

    const session = readRiderSession();
    const profile = session.profile || {};
    const name = String(profile.name || (session.role === 'driver' ? 'Driver MyAnjem' : session.role === 'admin' ? 'Admin MyAnjem' : 'Akun MyAnjem')).trim();
    const initial = (name.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || 'A').toUpperCase();
    const photo = safeProfilePhoto(profile);
    let logoSource = '/logo.png.png';
    try {
      const storedLogo = localStorage.getItem('ma2_logo') || '';
      if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(storedLogo)) logoSource = storedLogo;
      else if (/^https:\/\//i.test(storedLogo)) logoSource = storedLogo;
    } catch (_) {}
    const accountLabel = session.role === 'driver' ? 'Portal driver' : session.role === 'admin' ? 'Panel admin' : 'Akun saya';
    const accountControl = session.token
      ? `<a class="ma-profile-link" data-ma-account-link href="${session.href}" aria-label="Buka ${accountLabel} ${escapeAttribute(name)}" title="${accountLabel}">${photo ? `<img src="${escapeAttribute(photo)}" alt="">` : `<span>${escapeHtml(initial)}</span>`}</a>`
      : '<a class="ma-login-link" data-ma-account-link href="/account?auth=login">Login</a>';
    const mobileAccountControl = session.token
      ? `<a class="ma-mobile-header-account ma-profile-link" data-ma-mobile-account-link href="${session.href}" aria-label="Buka ${accountLabel} ${escapeAttribute(name)}" title="${accountLabel}">${photo ? `<img src="${escapeAttribute(photo)}" alt="">` : `<span>${escapeHtml(initial)}</span>`}</a>`
      : '<a class="ma-mobile-header-account ma-login-link" data-ma-mobile-account-link href="/account?auth=login">Login</a>';

    header.innerHTML = `
      <div class="container header-inner">
        <a class="brand" href="/home" aria-label="MyAnjem — Beranda">
          <span class="brand-mark" id="brandMark"><img src="${escapeAttribute(logoSource)}" alt="Logo MyAnjem"></span>
        </a>
        <nav class="ma-desktop-nav" aria-label="Navigasi utama">
          <a href="/home" data-ma-topnav="home">Beranda</a>
          <a href="/about" data-ma-topnav="about">Tentang</a>
          <a href="/mentalhealth" data-ma-topnav="mentalhealth">Sehat Jiwa</a>
          <a href="/invoice" data-ma-topnav="invoice">Invoice</a>
          ${accountControl}
        </nav>
        <div class="ma-mobile-header-actions">
          ${mobileAccountControl}
          <button class="ma-menu-toggle" type="button" aria-label="Buka menu" aria-expanded="false" aria-controls="maMobileMenu" data-ma-menu-toggle>
            <span></span><span></span><span></span>
          </button>
        </div>
      </div>
      <nav class="ma-mobile-menu" id="maMobileMenu" aria-label="Menu tambahan" hidden>
        <a href="/home">Beranda</a>
        <a href="/about">Tentang</a>
        <a href="/mentalhealth">Sehat Jiwa</a>
        <a href="/invoice">Invoice</a>
      </nav>`;

    const pathname = location.pathname.replace(/\/$/, '') || '/home';
    const activeKey = pathname === '/' || pathname === '/home' ? 'home'
      : pathname === '/about' ? 'about'
      : pathname === '/mentalhealth' ? 'mentalhealth'
      : pathname === '/invoice' ? 'invoice' : '';
    header.querySelectorAll('[data-ma-topnav]').forEach(link => {
      if (link.dataset.maTopnav === activeKey) link.setAttribute('aria-current', 'page');
    });

    const toggle = header.querySelector('[data-ma-menu-toggle]');
    const menu = header.querySelector('#maMobileMenu');
    const setMenu = open => {
      if (!toggle || !menu) return;
      menu.hidden = !open;
      toggle.classList.toggle('is-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    };
    toggle?.addEventListener('click', () => setMenu(menu.hidden));
    menu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
    document.addEventListener('keydown', event => { if (event.key === 'Escape') setMenu(false); });
    document.addEventListener('click', event => {
      if (menu && !menu.hidden && !header.contains(event.target)) setMenu(false);
    });
  }

  function buildMobileNavigation(){
    let nav = document.querySelector('.mobile-bottom');
    if (!nav) {
      nav = document.createElement('nav');
      nav.className = 'mobile-bottom';
    }
    const items = [
      {key:'home', href:'/home', icon:'bx-home-alt-2', label:'Beranda'},
      {key:'book', href:'/order', icon:'bx-map-pin', label:'Pesan'},
      {key:'track', href:'/track', icon:'bx-current-location', label:'Lacak'},
      {key:'driver', href:'/driver', icon:'bx-car', label:'Driver'}
    ];
    const path = location.pathname.replace(/\/$/, '') || '/home';
    const active = path === '/' || path === '/home' ? 'home'
      : path === '/order' ? 'book'
      : path === '/track' ? 'track'
      : path === '/driver' ? 'driver' : '';
    nav.setAttribute('aria-label', 'Navigasi layanan');
    nav.innerHTML = items.map(item => `<a data-nav="${item.key}" href="${item.href}"${active === item.key ? ' class="active" aria-current="page"' : ''}><i class="bx ${item.icon}" aria-hidden="true"></i><span>${item.label}</span></a>`).join('');
    const footer = document.querySelector('footer.site-footer, footer');
    if (footer && footer.parentNode) footer.parentNode.insertBefore(nav, footer);
    else if (!nav.isConnected) document.body.appendChild(nav);
  }

  function findFooter(){
    let footer = document.querySelector('footer.site-footer');
    if (!footer) footer = document.querySelector('footer');
    if (!footer) {
      const legacyFooter = document.querySelector('.footer');
      if (legacyFooter) {
        footer = document.createElement('footer');
        footer.className = 'footer';
        footer.innerHTML = legacyFooter.innerHTML;
        legacyFooter.replaceWith(footer);
      }
    }
    if (!footer) {
      footer = document.createElement('footer');
      footer.className = 'footer';
      document.body.appendChild(footer);
    }
    // Remove old copyright-only divs when a real semantic footer is available.
    document.querySelectorAll('div.footer').forEach(el => { if (el !== footer) el.remove(); });
    const containingMain = footer.closest('main');
    if (containingMain && containingMain.parentNode) {
      containingMain.parentNode.insertBefore(footer, containingMain.nextSibling);
    }
    footer.classList.add('site-footer');
    footer.setAttribute('role', 'contentinfo');
    let footerLogo = '/logo.png.png';
    try {
      const storedLogo = localStorage.getItem('ma2_logo') || '';
      if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(storedLogo)) footerLogo = storedLogo;
      else if (/^https:\/\//i.test(storedLogo)) footerLogo = storedLogo;
    } catch (_) {}
    footer.innerHTML = `
      <div class="ma-footer-inner">
        <section class="ma-footer-about">
          <a class="ma-footer-brand" href="/home" aria-label="MyAnjem beranda"><img src="${escapeAttribute(footerLogo)}" alt="Logo MyAnjem"></a>
          <p>MyAnjem menghubungkan penumpang dengan mitra pengemudi untuk perjalanan yang lebih mudah, tertata, dan nyaman.</p>
          <button class="ma-install-app" type="button" data-ma-install-app><i class="bx bx-download" aria-hidden="true"></i><span>Cara install MyAnjem</span></button>
        </section>
        <section class="ma-footer-column"><h2>Layanan</h2><a href="/order">Pesan perjalanan</a><a href="/track">Lacak pesanan</a><a href="/invoice">Invoice perjalanan</a><a href="/driver">Portal driver</a></section>
        <section class="ma-footer-column"><h2>Informasi</h2><a href="/about">Tentang MyAnjem</a><a href="/mentalhealth">Sehat Jiwa</a><a href="/account">Akun pengguna</a><a href="/invoice">Invoice</a><a href="/privacy">Kebijakan Privasi</a><a href="/terms">Syarat & Ketentuan</a></section>
        <section class="ma-footer-column ma-footer-contact">
          <h2>Hubungi kami</h2>
          <div class="ma-footer-contact-links" aria-label="Kontak dan media sosial MyAnjem">
            <a class="ma-footer-contact-link" href="https://wa.me/6285143080554" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp MyAnjem +62 851-4308-0554" title="WhatsApp MyAnjem">
              <i class="bx bxl-whatsapp" aria-hidden="true"></i><span class="ma-footer-contact-label">WhatsApp +62 851-4308-0554</span>
            </a>
            <a class="ma-footer-contact-link" href="tel:+6285143080554" aria-label="Telepon MyAnjem +62 851-4308-0554" title="Telepon MyAnjem">
              <i class="bx bx-phone" aria-hidden="true"></i><span class="ma-footer-contact-label">Telepon +62 851-4308-0554</span>
            </a>
            <a class="ma-footer-contact-link" href="mailto:anjem.my.id@gmail.com" aria-label="Email anjem.my.id@gmail.com" title="Email MyAnjem">
              <i class="bx bx-envelope" aria-hidden="true"></i><span class="ma-footer-contact-label">anjem.my.id@gmail.com</span>
            </a>
            <a class="ma-footer-contact-link" href="mailto:prasetyastudioservicehub@gmail.com" aria-label="Email prasetyastudioservicehub@gmail.com" title="Email Prasetya Studio Service Hub">
              <i class="bx bx-mail-send" aria-hidden="true"></i><span class="ma-footer-contact-label">prasetyastudioservicehub@gmail.com</span>
            </a>
            <a class="ma-footer-contact-link" href="https://www.instagram.com/myanjem/" target="_blank" rel="noopener noreferrer" aria-label="Instagram @myanjem" title="Instagram @myanjem">
              <i class="bx bxl-instagram" aria-hidden="true"></i><span class="ma-footer-contact-label">Instagram @myanjem</span>
            </a>
            <a class="ma-footer-contact-link" href="https://www.instagram.com/prasetyastudio/" target="_blank" rel="noopener noreferrer" aria-label="Instagram @prasetyastudio" title="Instagram @prasetyastudio">
              <i class="bx bxl-instagram" aria-hidden="true"></i><span class="ma-footer-contact-label">Instagram @prasetyastudio</span>
            </a>
          </div>
        </section>
      </div>
      <div class="ma-footer-bottom"><span>© ${new Date().getFullYear()} MyAnjem. Hak cipta dilindungi.</span><span>Your Ride, Your Way.</span></div>`;
    return footer;
  }

  function escapeHtml(value){
    return String(value == null ? '' : value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  }
  function escapeAttribute(value){ return escapeHtml(value).replace(/`/g, '&#96;'); }

  function refreshHeaderAccount(){
    const header = document.querySelector('.app-header');
    if (!header) return;
    const session = readRiderSession();
    const profile = session.profile || {};
    const name = String(profile.name || (session.role === 'driver' ? 'Driver MyAnjem' : session.role === 'admin' ? 'Admin MyAnjem' : 'Akun MyAnjem')).trim();
    const initial = (name.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || 'A').toUpperCase();
    const photo = safeProfilePhoto(profile);
    const accountLabel = session.role === 'driver' ? 'Portal driver' : session.role === 'admin' ? 'Panel admin' : 'Akun saya';

    const updateAccountLink = link => {
      if (!link) return;
      link.classList.remove('ma-login-link', 'ma-profile-link');
      if (!session.token) {
        link.classList.add('ma-login-link');
        link.href = '/account?auth=login';
        link.textContent = 'Login';
        link.title = 'Login ke akun MyAnjem';
        link.setAttribute('aria-label', 'Login ke akun MyAnjem');
      } else {
        link.classList.add('ma-profile-link');
        link.href = session.href;
        link.title = accountLabel;
        link.setAttribute('aria-label', 'Buka ' + accountLabel.toLowerCase() + ' ' + name);
        link.innerHTML = photo ? `<img src="${escapeAttribute(photo)}" alt="">` : `<span>${escapeHtml(initial)}</span>`;
      }
    };

    updateAccountLink(header.querySelector('[data-ma-account-link]'));
    updateAccountLink(header.querySelector('[data-ma-mobile-account-link]'));
  }

  function syncGlobalAuthUi(){ refreshHeaderAccount(); }

  function setupPwaInstall(){
    const buttons = Array.from(document.querySelectorAll('[data-ma-install-app]'));
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (isStandalone) {
      buttons.forEach(button => { button.hidden = true; });
      return;
    }
    // Do not intercept beforeinstallprompt: Chrome can show and manage its native
    // installation UI. This CTA explains the supported browser-menu flow.
    buttons.forEach(button => {
      button.setAttribute('aria-label', 'Petunjuk memasang aplikasi MyAnjem');
    });
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-ma-install-app]');
      if (!button) return;
      window.alert('Untuk memasang MyAnjem, buka menu Chrome (⋮), lalu pilih “Install app” atau “Tambahkan ke layar utama”. Jika pilihan belum terlihat, buka MyAnjem melalui Chrome dan pastikan koneksi internet aktif.');
    });
    window.addEventListener('appinstalled', () => {
      buttons.forEach(button => { button.hidden = true; });
    });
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

  function boot(){
    buildHeader();
    findFooter();
    setupPwaInstall();
    buildMobileNavigation();
    syncGlobalAuthUi();
    window.addEventListener('storage', event => {
      if (['ma2_rider_token','ma2_rider_snapshot','ma2_driver_token','ma2_driver_snapshot','ma2_admin_token','ma2_admin_snapshot'].includes(event.key)) syncGlobalAuthUi();
    });
    window.addEventListener('ma:authchange', syncGlobalAuthUi);
    window.addEventListener('pageshow', syncGlobalAuthUi);
    enablePageTransitions();
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(error => console.warn('[MyAnjem PWA] Service worker tidak dapat didaftarkan:', error));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
