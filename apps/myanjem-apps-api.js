/* Shared MyAnjem Apps transport and browser utilities. */
(function (window) {
  'use strict';
  const apiUrl = String(window.MYANJEM_CONFIG?.apiBaseUrl || 'https://myanjem-api.prasetyastudioservicehub.workers.dev');
  const storageKeys = Object.freeze({
    rider: ['ma2_rider_token', 'ma2_rider_snapshot'],
    driver: ['ma2_driver_token', 'ma2_driver_snapshot'],
    seller: ['ma2_seller_token', 'ma2_seller_snapshot'],
    admin: ['ma2_admin_token', 'ma2_admin_snapshot']
  });

  function read(key) {
    try { return localStorage.getItem(key) || sessionStorage.getItem(key) || ''; }
    catch (_) { return ''; }
  }
  function write(key, value, remember) {
    try {
      const primary = remember ? localStorage : sessionStorage;
      const secondary = remember ? sessionStorage : localStorage;
      primary.setItem(key, String(value));
      secondary.removeItem(key);
    } catch (_) {
      try { sessionStorage.setItem(key, String(value)); } catch (_) {}
    }
  }
  function token(role) {
    const keys = storageKeys[role];
    return keys ? read(keys[0]) : '';
  }
  function saveSession(role, session, remember = true) {
    const keys = storageKeys[role];
    if (!keys || !session || !session.token) throw new Error('Respons login tidak lengkap.');
    write(keys[0], session.token, remember);
    if (session[role]) write(keys[1], JSON.stringify(session[role]), remember);
    // Remember the most recently selected role so the shared app-header avatar
    // represents the account the user most recently entered.
    write('ma2_active_role', role, remember);
    try { window.dispatchEvent(new Event('ma:authchange')); } catch (_) {}
  }
  function clearSession(role) {
    const keys = storageKeys[role];
    if (!keys) return;
    [localStorage, sessionStorage].forEach(store => {
      try { store.removeItem(keys[0]); store.removeItem(keys[1]); } catch (_) {}
    });
    if (read('ma2_active_role') === role) {
      const fallback = ['rider','driver','seller','admin'].find(candidate => {
        const candidateKeys = storageKeys[candidate];
        return candidateKeys && !!read(candidateKeys[0]);
      }) || '';
      if (fallback) {
        const rememberFallback = (() => { try { return !!localStorage.getItem(storageKeys[fallback][0]); } catch (_) { return false; } })();
        write('ma2_active_role', fallback, rememberFallback);
      }
      else {
        [localStorage, sessionStorage].forEach(store => { try { store.removeItem('ma2_active_role'); } catch (_) {} });
      }
    }
    try { window.dispatchEvent(new Event('ma:authchange')); } catch (_) {}
  }
  async function call(action, payload = {}) {
    const body = new URLSearchParams();
    body.set('ma2', '1');
    body.set('action', String(action || ''));
    body.set('payload', JSON.stringify(payload || {}));
    let response;
    try {
      response = await fetch(apiUrl, {
        method: 'POST', mode: 'cors', credentials: 'omit', cache: 'no-store', redirect: 'follow',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8', 'Accept': 'application/json' },
        body: body.toString(), signal: AbortSignal.timeout ? AbortSignal.timeout(90000) : undefined
      });
    } catch (error) {
      if (error && (error.name === 'TimeoutError' || error.name === 'AbortError')) {
        throw new Error('Server MyAnjem terlalu lama merespons. Periksa koneksi lalu coba kembali.');
      }
      throw new Error('Koneksi ke API MyAnjem ditolak browser. Periksa izin Origin Cloudflare Worker untuk https://apps.myanjem.my.id dan pastikan Worker sudah di-deploy ulang.');
    }
    const text = await response.text();
    let result;
    try { result = JSON.parse(text); }
    catch (_) { throw new Error('Respons API tidak valid. Pastikan Cloudflare Worker dan deployment Apps Script sudah diperbarui.'); }
    if (!response.ok || !result || result.ok !== true) {
      if (response.status === 403) throw new Error(result?.message || 'API menolak akses (HTTP 403). Pastikan https://apps.myanjem.my.id tercantum pada ALLOWED_ORIGINS Cloudflare Worker.');
      if (response.status >= 500) throw new Error(result?.message || ('Server API MyAnjem bermasalah (HTTP ' + response.status + '). Periksa Worker dan deployment Apps Script.'));
      throw new Error(result?.message || ('Permintaan gagal (HTTP ' + response.status + ').'));
    }
    return result;
  }
  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  }
  function money(value) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(Number(value) || 0);
  }
  function date(value) {
    if (!value) return '—';
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString('id-ID', { dateStyle: 'medium', timeStyle: 'short' });
  }
  function notify(message, type = 'info') {
    let host = document.getElementById('appToastHost');
    if (!host) { host = document.createElement('div'); host.id = 'appToastHost'; host.className = 'app-toast-host'; document.body.appendChild(host); }
    const item = document.createElement('div'); item.className = 'app-toast ' + type; item.textContent = String(message || ''); host.appendChild(item);
    window.setTimeout(() => item.remove(), 4200);
  }
  function haversine(a, b) {
    const rad = n => Number(n) * Math.PI / 180;
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 6371 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
  }
  async function geocode(query) {
    const url = new URL('/api/geocode', window.location.origin);
    url.searchParams.set('mode', 'search');
    url.searchParams.set('q', String(query || '').slice(0, 120));
    url.searchParams.set('limit', '7');
    const response = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store' });
    if (!response.ok) throw new Error('Pencarian lokasi belum tersedia. Coba kembali.');
    const data = await response.json();
    return Array.isArray(data.features) ? data.features : [];
  }
  async function imageData(file, maxDimension = 1400, quality = 0.82) {
    if (!file || !String(file.type || '').startsWith('image/')) throw new Error('Pilih file gambar yang valid.');
    let image;
    if (window.createImageBitmap) image = await createImageBitmap(file);
    else image = await new Promise((resolve, reject) => {
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gambar tidak dapat dibaca.')); };
      img.src = url;
    });
    const ratio = Math.min(1, maxDimension / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * ratio));
    canvas.height = Math.max(1, Math.round(image.height * ratio));
    const ctx = canvas.getContext('2d', { alpha: false });
    ctx.drawImage(image, 0, 0, canvas.width, canvas.height);
    if (image.close) image.close();
    let blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
    if (!blob) blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', quality));
    if (!blob || blob.size > 2 * 1024 * 1024) throw new Error('Gambar masih terlalu besar setelah kompresi. Pilih gambar lain.');
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || ''));
      reader.onerror = () => reject(new Error('Gambar gagal dibaca.'));
      reader.readAsDataURL(blob);
    });
    return { mimeType: blob.type, base64: dataUrl };
  }
  window.MyAnjemApps = Object.freeze({ apiUrl, call, token, saveSession, clearSession, esc, money, date, notify, haversine, geocode, imageData });
})(window);
