(function(){
  'use strict';

  const API_URL = (window.MYANJEM_CONFIG && window.MYANJEM_CONFIG.apiBaseUrl) || 'https://myanjem-api.prasetyastudioservicehub.workers.dev';

  const APPS_HOST = 'apps.myanjem.my.id';
  const APPS_ORIGIN = 'https://' + APPS_HOST;
  const isAppsHost = location.hostname.toLowerCase() === APPS_HOST;
  const SHARED_PROFILE_COOKIE = 'ma2_public_profile';
  const appHref = path => (isAppsHost ? '' : APPS_ORIGIN) + (String(path || '/').startsWith('/') ? String(path || '/') : '/' + String(path));
  window.MyAnjemAppUrl = appHref;

  // Header publik mengikuti profil tampilan dari peran terakhir yang aktif.
  // Cookie lintas subdomain hanya menyimpan nama/foto dan rute akun, bukan token.
  function readCookie(name){
    try {
      const prefix = encodeURIComponent(name) + '=';
      const item = document.cookie.split(';').map(value => value.trim()).find(value => value.startsWith(prefix));
      return item ? decodeURIComponent(item.slice(prefix.length)) : '';
    } catch (_) { return ''; }
  }

  function readSharedAppProfile(){
    const raw = readCookie(SHARED_PROFILE_COOKIE);
    if (!raw || raw.length > 3500) return null;
    try {
      const value = JSON.parse(raw);
      const createdAt = Number(value && value.createdAt || 0);
      if (!value || typeof value !== 'object' || !String(value.name || '').trim() || !createdAt || Date.now() - createdAt > 31 * 86400000) return null;
      return { name:String(value.name).slice(0,90), role:['rider','driver','seller'].includes(value.role)?value.role:'rider', label:String(value.label||'Akun MyAnjem').slice(0,40), accountPath:['/account?role=rider','/account?role=driver','/account?role=seller'].includes(value.accountPath)?value.accountPath:'/account', profilePhotoUrl:String(value.profilePhotoUrl || '').slice(0,1800) };
    } catch (_) { return null; }
  }

  function syncSharedAppProfile(){
    // Cross-subdomain cookie only contains display data (name/photo URL), never an auth token.
    // This lets www.myanjem.my.id render the same avatar as apps.myanjem.my.id.
    if (!isAppsHost) return;
    const readValue = key => {
      try { return localStorage.getItem(key) || sessionStorage.getItem(key) || ''; }
      catch (_) { return ''; }
    };
    const session = readAppsShellSession();
    if (!session.token) {
      document.cookie = SHARED_PROFILE_COOKIE + '=; Domain=myanjem.my.id; Path=/; Max-Age=0; SameSite=Lax; Secure';
      return;
    }
    const profile = session.profile || {};
    const name = String(session.name || profile.name || profile.ownerName || profile.storeName || '').trim().slice(0,90);
    let photo = String(profile.profilePhotoUrl || profile.photoUrl || profile.avatarUrl || profile.storeLogoUrl || profile.logoUrl || '').trim();
    if (photo) {
      try { photo = new URL(photo, APPS_ORIGIN).href; } catch (_) { photo = ''; }
      if (!/^https:\/\//i.test(photo)) photo = '';
    }
    if (!name) return;
    const role = ['rider','driver','seller'].includes(session.role) ? session.role : 'rider';
    const roleLabels = { rider:'Akun Penumpang', driver:'Akun Driver', seller:'Akun Listing' };
    const accountPath = '/account?role=' + role;
    const shared = encodeURIComponent(JSON.stringify({ name, role, label:roleLabels[role], accountPath, profilePhotoUrl:photo, createdAt:Date.now() }));
    if (shared.length > 3500) return;
    document.cookie = SHARED_PROFILE_COOKIE + '=' + shared + '; Domain=myanjem.my.id; Path=/; Max-Age=2592000; SameSite=Lax; Secure';
  }

  function readRiderSession(){
    const readValue = key => {
      try { return localStorage.getItem(key) || sessionStorage.getItem(key) || ''; }
      catch (_) { return ''; }
    };
    const riderToken = readValue('ma2_rider_token');
    if (!riderToken) {
      const sharedProfile = readSharedAppProfile();
      return { token:'', role:sharedProfile?sharedProfile.role:'', profile:sharedProfile, displayOnly:!!sharedProfile, label:sharedProfile?.label||'Akun MyAnjem', href:appHref(sharedProfile?.accountPath||'/account') };
    }

    const raw = readValue('ma2_rider_snapshot');
    let profile = null;
    try { profile = raw ? JSON.parse(raw) : null; } catch (_) { profile = null; }
    return {
      token: riderToken,
      role: 'rider',
      profile: profile && typeof profile === 'object' ? profile : null,
      href: appHref('/account')
    };
  }

  // App shell can represent any signed-in role, unlike the public-site header.
  function readAppsShellSession(){
    const readValue = key => {
      try { return localStorage.getItem(key) || sessionStorage.getItem(key) || ''; }
      catch (_) { return ''; }
    };
    const definitions = {
      rider:  { token:'ma2_rider_token',  snapshot:'ma2_rider_snapshot',  href:appHref('/account?role=rider'),  label:'Penumpang' },
      driver: { token:'ma2_driver_token', snapshot:'ma2_driver_snapshot', href:appHref('/account?role=driver'), label:'Driver' },
      seller: { token:'ma2_seller_token', snapshot:'ma2_seller_snapshot', href:appHref('/account?role=seller'), label:'Listing' },
    };
    const path = location.pathname.replace(/\/+$/, '') || '/';
    const activeRole = readValue('ma2_active_role');
    let routeRole = '';
    if (path === '/driver' || path.startsWith('/driver/')) routeRole = 'driver';
    else if (path.startsWith('/mybakul/listing')) routeRole = 'seller';
    const preferredRole = routeRole || (definitions[activeRole] ? activeRole : '');
    const order = [preferredRole, 'rider','driver','seller'].filter((role, index, all) => role && all.indexOf(role) === index);
    for (const role of order){
      const def = definitions[role];
      const token = readValue(def.token);
      if (!token) continue;
      let profile = null;
      try { profile = JSON.parse(readValue(def.snapshot) || 'null'); } catch (_) { profile = null; }
      profile = profile && typeof profile === 'object' ? profile : {};
      const name = String(profile.ownerName || profile.fullName || profile.name || profile.storeName || profile.displayName || 'Akun MyAnjem').trim();
      const parts = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
      const initials = (parts.length > 1 ? parts[0].charAt(0) + parts[parts.length - 1].charAt(0) : (parts[0] || 'A').charAt(0)).toUpperCase();
      return { token, role, profile, name, initials, href:def.href, label:def.label };
    }
    return { token:'', role:'', profile:null, name:'Akun MyAnjem', initials:'', href:appHref('/account'), label:'Akun' };
  }

  function safeProfilePhoto(profile){
    if (!profile) return '';
    const raw = String(profile.photoUrl || profile.photoURL || profile.profilePhotoUrl || profile.profilePhoto || profile.avatarUrl || profile.avatar || profile.storeLogoUrl || profile.logoUrl || '').trim();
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
    const inAppShell = document.body && document.body.dataset.appShell === 'true';
    const name = String(profile.name || (session.role === 'driver' ? 'Driver MyAnjem' : session.role === 'admin' ? 'Admin MyAnjem' : 'Akun MyAnjem')).trim();
    const initial = (name.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || 'A').toUpperCase();
    const photo = safeProfilePhoto(profile);
    let logoSource = '/logo.png.png';
    try {
      const storedLogo = localStorage.getItem('ma2_logo') || '';
      if (/^data:image\/(?:png|jpeg|jpg|webp|gif);base64,/i.test(storedLogo)) logoSource = storedLogo;
      else if (/^https:\/\//i.test(storedLogo)) logoSource = storedLogo;
    } catch (_) {}
    const accountLabel = session.label || (session.role === 'driver' ? 'Portal driver' : 'Akun saya');
    const accountControl = (session.token || session.displayOnly)
      ? `<a class="ma-profile-link" data-ma-account-link href="${session.href}" aria-label="Buka ${accountLabel} ${escapeAttribute(name)}" title="${accountLabel}">${photo ? `<img src="${escapeAttribute(photo)}" alt="">` : `<span>${escapeHtml(initial)}</span>`}</a>`
      : `<a class="ma-login-link" data-ma-account-link href="${escapeAttribute(appHref('/'))}">Buka WebApp</a>`;
    const mobileAccountControl = (session.token || session.displayOnly)
      ? `<a class="ma-mobile-header-account ma-profile-link" data-ma-mobile-account-link href="${session.href}" aria-label="Buka ${accountLabel} ${escapeAttribute(name)}" title="${accountLabel}">${photo ? `<img src="${escapeAttribute(photo)}" alt="">` : `<span>${escapeHtml(initial)}</span>`}</a>`
      : `<a class="ma-mobile-header-account ma-login-link" data-ma-mobile-account-link href="${escapeAttribute(appHref('/'))}">Buka WebApp</a>`;

    if (inAppShell) {
      header.innerHTML = `
        <div class="container header-inner">
          <a class="brand" href="${escapeAttribute(appHref('/'))}" aria-label="MyAnjem Apps"><span class="brand-mark"><img src="${escapeAttribute(logoSource)}" alt="MyAnjem"></span></a>
          <nav class="ma-desktop-nav ma-app-desktop-nav" aria-label="Layanan MyAnjem">
            <a href="${escapeAttribute(appHref('/'))}">Beranda Apps</a><a href="${escapeAttribute(appHref('/myride'))}">MyRide</a><a href="${escapeAttribute(appHref('/mycar'))}">MyCar</a><a href="${escapeAttribute(appHref('/mybakul'))}">MyBakul</a><a href="${escapeAttribute(appHref('/riwayat'))}">Riwayat</a><a href="${escapeAttribute(appHref('/tanya'))}">Tanya</a><a href="${escapeAttribute(appHref('/mybakul/listing'))}">Listing</a><a href="${escapeAttribute(appHref('/account'))}">Akun</a>
          </nav>
          <div class="ma-mobile-header-actions"><a class="ma-mobile-header-account ma-app-shell-account" data-ma-app-shell-account href="${escapeAttribute(appHref('/account'))}" aria-label="Akun MyAnjem" title="Akun MyAnjem"><i class="bx bx-user" aria-hidden="true"></i></a><button class="ma-menu-toggle" type="button" aria-label="Buka menu" aria-expanded="false" aria-controls="maMobileMenu" data-ma-menu-toggle><span></span><span></span><span></span></button></div>
        </div>
        <nav class="ma-mobile-menu" id="maMobileMenu" aria-label="Menu layanan" hidden><a href="${escapeAttribute(appHref('/'))}">Beranda Apps</a><a href="${escapeAttribute(appHref('/myride'))}">MyRide</a><a href="${escapeAttribute(appHref('/mycar'))}">MyCar</a><a href="${escapeAttribute(appHref('/mybakul'))}">MyBakul</a><a href="${escapeAttribute(appHref('/mybakul/listing'))}">Portal Listing</a><a href="${escapeAttribute(appHref('/riwayat'))}">Riwayat</a><a href="${escapeAttribute(appHref('/tanya'))}">Tanya</a><a href="${escapeAttribute(appHref('/account'))}">Akun</a></nav>`;
      const toggle = header.querySelector('[data-ma-menu-toggle]');
      const menu = header.querySelector('#maMobileMenu');
      const setMenu = open => { if (!toggle || !menu) return; menu.hidden = !open; toggle.classList.toggle('is-open', open); toggle.setAttribute('aria-expanded', String(open)); };
      toggle?.addEventListener('click', () => setMenu(menu.hidden));
      menu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
      document.addEventListener('keydown', event => { if (event.key === 'Escape') setMenu(false); });
      return;
    }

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
    if (!document.body || document.body.dataset.appShell !== 'true') {
      nav?.remove();
      return;
    }
    if (!nav) { nav = document.createElement('nav'); nav.className = 'mobile-bottom'; }
    const items = [
      {key:'home', href:appHref('/'), icon:'bx-home-alt-2', label:'Beranda'},
      {key:'track', href:appHref('/riwayat'), icon:'bx-history', label:'Riwayat'},
      {key:'tanya', href:appHref('/tanya'), icon:'bx-message-rounded-dots', label:'Tanya'},
      {key:'help', href:'https://www.myanjem.my.id/about#help', icon:'bx-help-circle', label:'Bantuan'},
      {key:'account', href:appHref('/account'), icon:'bx-user-circle', label:'Akun'}
    ];
    const path = location.pathname.replace(/\/$/, '') || '/';
    const tab = new URLSearchParams(location.search).get('tab') || '';
    const active = (path === '/' || path === '/apps' || path === '/home' || path === '/myanjem/apps') ? (tab === 'track' ? 'track' : tab === 'tanya' ? 'tanya' : tab === 'bantuan' ? 'help' : 'home')
      : (path === '/track' || path === '/riwayat') ? 'track' : path === '/tanya' ? 'tanya' : path === '/bantuan' ? 'help' : path === '/account' || path === '/apps/account' || path === '/myanjem/apps/account' ? 'account' : path === '/mybakul/listing' || path === '/mybakul/admin' ? 'account' : path === '/mybakul' || path === '/myride' || path === '/mycar' || path === '/toko' ? 'home' : ''; 
    nav.setAttribute('aria-label', 'Navigasi MyAnjem Apps');
    nav.innerHTML = items.map(item => `<a data-nav="${item.key}" class="${item.key === 'tanya' ? 'nav-tanya ' : ''}${active === item.key ? 'active' : ''}" href="${item.href}"${active === item.key ? ' aria-current="page"' : ''}><i class="bx ${item.icon}" aria-hidden="true"></i><span>${item.label}</span></a>`).join('');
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
          <a class="ma-footer-brand" href="${document.body?.dataset.appShell === 'true' ? escapeAttribute(appHref('/')) : '/home'}" aria-label="MyAnjem beranda"><img src="${escapeAttribute(footerLogo)}" alt="Logo MyAnjem"></a>
          <p>MyAnjem menyatukan perjalanan, belanja lokal, dan layanan harian dalam satu ekosistem digital.</p>
          <button class="ma-install-app" type="button" data-ma-install-app><i class="bx bx-download" aria-hidden="true"></i><span>Cara install MyAnjem</span></button>
        </section>
        <section class="ma-footer-column"><h2>Layanan</h2><a href="${escapeAttribute(appHref('/'))}">MyAnjem Apps</a><a href="${escapeAttribute(appHref('/myride'))}">MyRide</a><a href="${escapeAttribute(appHref('/mycar'))}">MyCar</a><a href="${escapeAttribute(appHref('/mybakul'))}">MyBakul</a><a href="${escapeAttribute(appHref('/driver'))}">Portal driver</a><a href="${escapeAttribute(appHref('/mybakul/listing'))}">Portal listing</a></section>
        <section class="ma-footer-column"><h2>Informasi</h2><a href="/about">Tentang MyAnjem</a><a href="/mentalhealth">Sehat Jiwa</a><a href="${escapeAttribute(appHref('/account'))}">Akun terpadu</a><a href="${escapeAttribute(appHref('/invoice'))}">Invoice</a><a href="${escapeAttribute(appHref('/privacy'))}">Kebijakan Privasi</a><a href="${escapeAttribute(appHref('/terms'))}">Syarat & Ketentuan</a></section>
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
    if (document.body && document.body.dataset.appShell === 'true'){
      const link = header.querySelector('[data-ma-app-shell-account]');
      if (!link) return;
      const appSession = readAppsShellSession();
      link.className = 'ma-mobile-header-account ma-app-shell-account' + (appSession.token ? ' is-authenticated' : ' is-guest');
      link.href = appSession.href;
      link.title = appSession.token ? appSession.label + ' · ' + appSession.name : 'Masuk atau buka akun MyAnjem';
      link.setAttribute('aria-label', appSession.token ? 'Akun ' + appSession.label + ': ' + appSession.name : 'Masuk ke akun MyAnjem');
      const photo = safeProfilePhoto(appSession.profile);
      link.innerHTML = appSession.token
        ? (photo ? `<img src="${escapeAttribute(photo)}" alt="">` : `<span>${escapeHtml(appSession.initials || 'A')}</span>`)
        : '<i class="bx bx-user" aria-hidden="true"></i>';
      return;
    }
    const session = readRiderSession();
    const profile = session.profile || {};
    const name = String(profile.name || (session.role === 'driver' ? 'Driver MyAnjem' : session.role === 'admin' ? 'Admin MyAnjem' : 'Akun MyAnjem')).trim();
    const initial = (name.replace(/[^\p{L}\p{N}]/gu, '').charAt(0) || 'A').toUpperCase();
    const photo = safeProfilePhoto(profile);
    const accountLabel = session.label || (session.role === 'driver' ? 'Portal driver' : 'Akun saya');

    const updateAccountLink = link => {
      if (!link) return;
      link.classList.remove('ma-login-link', 'ma-profile-link');
      if (!session.token && !session.displayOnly) {
        link.classList.add('ma-login-link');
        link.href = appHref('/account');
        link.textContent = 'Buka WebApp';
        link.title = 'Buka MyAnjem Apps';
        link.setAttribute('aria-label', 'Buka WebApp MyAnjem');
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

  function syncGlobalAuthUi(){ if (isAppsHost) syncSharedAppProfile(); refreshHeaderAccount(); }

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

  function setupNetworkProgress(){
    if(window.__maNetworkProgressReady||typeof window.fetch!=='function')return;
    window.__maNetworkProgressReady=true;
    const nativeFetch=window.fetch.bind(window);let pending=0,showTimer=0,hideTimer=0;
    const apiBase=String((window.MYANJEM_CONFIG&&window.MYANJEM_CONFIG.apiBaseUrl)||API_URL);
    function getBar(){let bar=document.getElementById('maApiProgress');if(!bar){bar=document.createElement('div');bar.id='maApiProgress';bar.setAttribute('role','progressbar');bar.setAttribute('aria-label','Memuat data');bar.setAttribute('aria-valuemin','0');bar.setAttribute('aria-valuemax','100');document.body.appendChild(bar)}return bar}
    function begin(){pending++;if(hideTimer){clearTimeout(hideTimer);hideTimer=0}if(showTimer)return;showTimer=setTimeout(()=>{showTimer=0;if(pending){const bar=getBar();bar.classList.remove('is-complete');bar.classList.add('is-visible');bar.style.setProperty('--ma-progress','72%')}},150)}
    function end(){pending=Math.max(0,pending-1);if(pending)return;if(showTimer){clearTimeout(showTimer);showTimer=0;return}const bar=document.getElementById('maApiProgress');if(!bar)return;bar.style.setProperty('--ma-progress','100%');bar.classList.remove('is-visible');bar.classList.add('is-complete');hideTimer=setTimeout(()=>{bar.remove();hideTimer=0},360)}
    window.fetch=function(input,init){let url='';try{url=typeof input==='string'?input:(input&&input.url)||''}catch(_){}if(url&&apiBase&&url.startsWith(apiBase))return nativeFetch(input,init);begin();return nativeFetch(input,init).finally(end)};
  }

  function boot(){
    try{localStorage.removeItem('myanjem-appearance-v1');sessionStorage.removeItem('myanjem-appearance-v1');document.documentElement.removeAttribute('data-ma-theme');}catch(_){}
    setupNetworkProgress();
    buildHeader();
    findFooter();
    setupPwaInstall();
    buildMobileNavigation();
    syncGlobalAuthUi();
    window.addEventListener('storage', event => {
      if (['ma2_rider_token','ma2_rider_snapshot','ma2_driver_token','ma2_driver_snapshot','ma2_seller_token','ma2_seller_snapshot','ma2_admin_token','ma2_admin_snapshot'].includes(event.key)) syncGlobalAuthUi();
    });
    window.addEventListener('ma:authchange', syncGlobalAuthUi);
    window.addEventListener('pageshow', syncGlobalAuthUi);
    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('/sw.js').catch(error => console.warn('[MyAnjem PWA] Service worker tidak dapat didaftarkan:', error));
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
  else boot();
})();
