(function (window, document) {
  'use strict';
  var apiPromise = null;
  var widgets = Object.create(null);
  function loadApi() {
    if (window.turnstile) return Promise.resolve(window.turnstile);
    if (apiPromise) return apiPromise;
    apiPromise = new Promise(function (resolve, reject) {
      var existing = document.querySelector('script[data-ma-turnstile]');
      var script = existing || document.createElement('script');
      var timer = window.setTimeout(function () { apiPromise = null; if (script && script.parentNode && !window.turnstile) script.remove(); reject(new Error('Cloudflare Turnstile tidak merespons. Periksa koneksi dan pemblokir konten.')); }, 20000);
      function done() { window.clearTimeout(timer); if (window.turnstile) resolve(window.turnstile); else reject(new Error('Cloudflare Turnstile gagal dimuat.')); }
      script.addEventListener('load', done, { once: true });
      script.addEventListener('error', function () { window.clearTimeout(timer); apiPromise = null; if (script && script.parentNode) script.remove(); reject(new Error('Skrip Cloudflare Turnstile gagal dimuat.')); }, { once: true });
      if (!existing) { script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; script.async = true; script.defer = true; script.setAttribute('data-ma-turnstile', '1'); document.head.appendChild(script); }
    });
    return apiPromise;
  }
  async function render(containerId, action, onToken, onError) {
    var host = document.getElementById(containerId);
    if (!host) throw new Error('Tempat verifikasi keamanan tidak ditemukan.');
    var config = window.MYANJEM_CONFIG || {};
    var siteKey = String(config.turnstileSiteKey || '').trim();
    if (!siteKey || siteKey.indexOf('PASTE_') === 0) throw new Error('Cloudflare Turnstile belum dikonfigurasi. Masukkan Site Key di myanjem-config.js.');
    var turnstile = await loadApi();
    if (widgets[containerId] !== undefined) { try { turnstile.remove(widgets[containerId]); } catch (_) {} delete widgets[containerId]; }
    host.innerHTML = '';
    widgets[containerId] = turnstile.render(host, {
      sitekey: siteKey,
      action: action,
      theme: 'light',
      appearance: 'always',
      callback: function (token) { if (typeof onToken === 'function') onToken(String(token || '')); },
      'expired-callback': function () { if (typeof onToken === 'function') onToken(''); if (typeof onError === 'function') onError('Verifikasi kedaluwarsa. Selesaikan kembali.'); },
      'error-callback': function () { if (typeof onToken === 'function') onToken(''); if (typeof onError === 'function') onError('Verifikasi tidak dapat diselesaikan. Coba lagi.'); return true; },
      'timeout-callback': function () { if (typeof onToken === 'function') onToken(''); if (typeof onError === 'function') onError('Verifikasi melewati batas waktu. Coba lagi.'); }
    });
    return widgets[containerId];
  }
  function reset(containerId) {
    var id = widgets[containerId];
    if (window.turnstile && id !== undefined) { try { window.turnstile.reset(id); } catch (_) {} }
  }
  function remove(containerId) {
    var id = widgets[containerId];
    if (window.turnstile && id !== undefined) { try { window.turnstile.remove(id); } catch (_) {} }
    delete widgets[containerId];
  }
  window.MyAnjemTurnstile = Object.freeze({ render: render, reset: reset, remove: remove, load: loadApi });
})(window, document);
