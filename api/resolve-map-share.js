const ALLOWED_HOSTS = new Set([
  'maps.app.goo.gl', 'goo.gl', 'www.google.com', 'google.com', 'maps.google.com', 'maps.apple.com'
]);
const REDIRECT_CODES = new Set([301, 302, 303, 307, 308]);

function isAllowedMapUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && (!url.port || url.port === '443') && ALLOWED_HOSTS.has(url.hostname.toLowerCase()) && url.username === '' && url.password === '';
  } catch (_) { return false; }
}

function extractCoordinates(value) {
  const text = String(value || '');
  const patterns = [
    /geo:\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/i,
    /@(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/,
    /!3d(-?\d{1,2}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/i,
    /(?:[?&](?:q|query|ll|center|destination|daddr)=)(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/i
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const lat = Number(match[1]), lng = Number(match[2]);
    if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) return { lat, lng };
  }
  return null;
}

function extractTitle(html) {
  const text = String(html || '').slice(0, 500000);
  const match = text.match(/<meta[^>]+(?:property|name)=["'](?:og:title|twitter:title)["'][^>]+content=["']([^"']+)/i)
    || text.match(/<title[^>]*>([^<]+)<\/title>/i);
  return match ? match[1].replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").trim().slice(0, 180) : '';
}

module.exports = async function resolveMapShare(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return res.status(405).json({ ok: false, message: 'Method not allowed' });
  }

  const raw = String((req.query && req.query.url) || '').trim();
  if (!raw || raw.length > 2048 || !isAllowedMapUrl(raw)) {
    return res.status(400).json({ ok: false, message: 'Tautan peta tidak didukung.' });
  }

  let current = new URL(raw);
  let title = '';
  for (let hop = 0; hop < 6; hop += 1) {
    if (!isAllowedMapUrl(current.href)) return res.status(400).json({ ok: false, message: 'Redirect tautan peta tidak diizinkan.' });
    const coordsInUrl = extractCoordinates(current.href);
    if (coordsInUrl) return res.status(200).json({ ok: true, url: current.href, coordinates: coordsInUrl, title });

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    let response;
    try {
      response = await fetch(current.href, {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'Mozilla/5.0 (compatible; MyAnjemLocationShare/1.0)',
          'Accept': 'text/html,application/xhtml+xml;q=0.9,*/*;q=0.5'
        }
      });
    } catch (error) {
      clearTimeout(timeout);
      return res.status(502).json({ ok: false, message: 'Tautan lokasi tidak dapat dibuka. Bagikan ulang tautan Google Maps yang lengkap.' });
    }

    if (REDIRECT_CODES.has(response.status)) {
      clearTimeout(timeout);
      const location = response.headers.get('location');
      try { await response.body?.cancel(); } catch (_) {}
      if (!location) return res.status(502).json({ ok: false, message: 'Tautan peta memberikan redirect kosong.' });
      try { current = new URL(location, current); } catch (_) { return res.status(400).json({ ok: false, message: 'Redirect tautan peta tidak valid.' }); }
      continue;
    }

    if (!response.ok) { clearTimeout(timeout); return res.status(502).json({ ok: false, message: 'Tautan peta tidak dapat dibaca.' }); }
    const declaredLength = Number(response.headers.get('content-length') || 0);
    if (declaredLength > 500000) {
      clearTimeout(timeout);
      try { await response.body?.cancel(); } catch (_) {}
      return res.status(413).json({ ok: false, message: 'Halaman peta terlalu besar untuk diproses.' });
    }
    let html = '';
    try {
      const reader = response.body?.getReader();
      if (reader) {
        while (html.length < 500000) {
          const { value, done } = await reader.read();
          if (done) break;
          html += Buffer.from(value).toString('utf8');
        }
        try { await reader.cancel(); } catch (_) {}
      }
    } catch (_) { /* URL parsing below may still be sufficient. */ }
    clearTimeout(timeout);
    title = extractTitle(html) || title;
    const coords = extractCoordinates(current.href) || extractCoordinates(html);
    return res.status(200).json({ ok: true, url: current.href, coordinates: coords, title });
  }

  return res.status(508).json({ ok: false, message: 'Tautan peta memiliki terlalu banyak redirect.' });
};
