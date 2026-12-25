const GEO_CACHE = new Map();
const CACHE_LIMIT = 300;

function json(res, status, body, cacheControl = 'no-store') {
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', cacheControl);
  return res.status(status).json(body);
}

function validCoordinate(value, min, max) {
  if (value === undefined || value === null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

function readQuery(req, key, fallback = '') {
  const value = req.query && req.query[key];
  return Array.isArray(value) ? String(value[0] || fallback) : String(value ?? fallback);
}

function cacheGet(key) {
  const item = GEO_CACHE.get(key);
  if (!item) return null;
  if (item.expiresAt <= Date.now()) {
    GEO_CACHE.delete(key);
    return null;
  }
  return item.value;
}

function cacheSet(key, value, ttlMs) {
  if (GEO_CACHE.size >= CACHE_LIMIT) {
    const firstKey = GEO_CACHE.keys().next().value;
    if (firstKey) GEO_CACHE.delete(firstKey);
  }
  GEO_CACHE.set(key, { value, expiresAt: Date.now() + ttlMs });
}

function buildPhotonUrl(mode, req) {
  const params = new URLSearchParams();
  params.set('lang', 'id');

  if (mode === 'search') {
    const q = readQuery(req, 'q').trim();
    if (q.length < 2 || q.length > 120) throw Object.assign(new Error('Masukkan nama tempat atau alamat minimal 2 karakter.'), { status: 400 });
    params.set('q', q);
    params.set('limit', String(Math.max(1, Math.min(12, Number(readQuery(req, 'limit', '8')) || 8))));
    params.set('countrycode', 'ID');
    const lat = validCoordinate(readQuery(req, 'lat'), -90, 90);
    const lon = validCoordinate(readQuery(req, 'lon'), -180, 180);
    if (lat !== null && lon !== null) {
      params.set('lat', String(lat));
      params.set('lon', String(lon));
      params.set('zoom', String(Math.max(1, Math.min(18, Number(readQuery(req, 'zoom', '14')) || 14))));
      params.set('location_bias_scale', String(Math.max(0, Math.min(1, Number(readQuery(req, 'location_bias_scale', '0.15')) || 0.15))));
    }
    if (readQuery(req, 'nearbyMall') === '1') params.append('osm_tag', 'shop:mall');
    return { url: 'https://photon.komoot.io/api/?' + params.toString(), ttl: 30000, key: 'search:' + params.toString() };
  }

  if (mode === 'reverse' || mode === 'nearby') {
    const lat = validCoordinate(readQuery(req, 'lat'), -90, 90);
    const lon = validCoordinate(readQuery(req, 'lon'), -180, 180);
    if (lat === null || lon === null) throw Object.assign(new Error('Koordinat latitude dan longitude tidak valid.'), { status: 400 });
    params.set('lat', String(lat));
    params.set('lon', String(lon));
    params.set('limit', mode === 'nearby' ? '18' : '1');
    if (mode === 'nearby') {
      params.append('osm_tag', 'amenity');
      params.append('osm_tag', 'shop');
    }
    const query = params.toString();
    return { url: 'https://photon.komoot.io/reverse?' + query, ttl: mode === 'nearby' ? 60000 : 600000, key: mode + ':' + query };
  }

  if (mode === 'health') {
    return { url: 'https://photon.komoot.io/status', ttl: 10000, key: 'health' };
  }

  throw Object.assign(new Error('Mode geocoding tidak didukung.'), { status: 400 });
}

async function fetchPhoton(url) {
  let lastError;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(url, {
        method: 'GET',
        signal: controller.signal,
        headers: {
          'Accept': 'application/geo+json, application/json',
          'User-Agent': 'MyAnjemLocationSearch/6.11.5 (+https://www.myanjem.my.id; contact: anjem.my.id@gmail.com)'
        }
      });
      clearTimeout(timeout);
      if (response.ok) {
        const raw = await response.text();
        let data;
        try { data = JSON.parse(raw); }
        catch (_) { data = { statusText: String(raw || '').trim().slice(0, 200) }; }
        if (!data || typeof data !== 'object') throw new Error('Respons geocoding tidak valid.');
        return data;
      }
      const status = response.status;
      try { await response.body?.cancel(); } catch (_) {}
      const error = new Error('Layanan Photon mengembalikan HTTP ' + status + '.');
      error.providerStatus = status;
      lastError = error;
      if (![429, 500, 502, 503, 504].includes(status) || attempt === 1) break;
      const retryHeader = Number(response.headers.get('retry-after') || 0);
      await new Promise(resolve => setTimeout(resolve, Math.min(1200, Math.max(300, retryHeader * 1000 || 350))));
    } catch (error) {
      clearTimeout(timeout);
      lastError = error;
      if (attempt === 1) break;
      await new Promise(resolve => setTimeout(resolve, 250));
    }
  }
  throw lastError || new Error('Provider geocoding tidak merespons.');
}

module.exports = async function geocode(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', 'GET');
    return json(res, 405, { ok: false, code: 'METHOD_NOT_ALLOWED', message: 'Gunakan GET untuk pencarian lokasi.' });
  }

  let target;
  try {
    const mode = readQuery(req, 'mode', 'search');
    target = buildPhotonUrl(mode, req);
    const cached = cacheGet(target.key);
    if (cached) {
      res.setHeader('X-Geo-Provider', 'photon-cache');
      return json(res, 200, { ok: true, ...cached, cached: true }, 'public, max-age=0, s-maxage=15, stale-while-revalidate=45');
    }

    const data = await fetchPhoton(target.url);
    cacheSet(target.key, data, target.ttl);
    res.setHeader('X-Geo-Provider', 'photon');
    return json(res, 200, { ok: true, ...data, cached: false }, 'public, max-age=0, s-maxage=15, stale-while-revalidate=45');
  } catch (error) {
    const status = Number(error && error.status) || 502;
    const providerStatus = Number(error && error.providerStatus) || null;
    console.error('[MyAnjem geocode]', error && error.message ? error.message : error);
    let message;
    if (status === 400) message = error.message;
    else if (providerStatus === 429) message = 'Layanan pencarian lokasi sedang membatasi permintaan (HTTP 429). Coba lagi sebentar.';
    else if (providerStatus && providerStatus >= 500) message = 'Layanan peta sedang mengalami gangguan (HTTP ' + providerStatus + '). Coba lagi beberapa saat.';
    else if (providerStatus) message = 'Layanan peta menolak permintaan (HTTP ' + providerStatus + '). Coba lagi nanti.';
    else message = 'Server pencarian lokasi tidak dapat menghubungi provider. Coba lagi beberapa saat.';
    res.setHeader('X-Geo-Provider', 'photon-error');
    return json(res, status, { ok: false, code: providerStatus ? 'UPSTREAM_HTTP_ERROR' : 'GEOCODE_UNAVAILABLE', message, providerStatus });
  }
};
