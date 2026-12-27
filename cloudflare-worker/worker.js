/**
 * MyAnjem API Gateway — Cloudflare Worker
 * Browser-facing API: https://myanjem-api.prasetyastudioservicehub.workers.dev
 * Upstream Apps Script URL is stored as the secret MYANJEM_GAS_URL.
 * The Apps Script URL is never shipped to frontend files.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.myanjem.my.id',
  'https://myanjem.my.id',
  'https://apps.myanjem.my.id'
];
const MAX_POST_BYTES = 35 * 1024 * 1024;

function allowedOrigins(env) {
  const configured = String(env.ALLOWED_ORIGINS || '').trim();
  if (!configured) return DEFAULT_ALLOWED_ORIGINS;
  return configured.split(',').map((value) => value.trim()).filter(Boolean);
}

function jsonResponse(data, status, origin, allowList) {
  const headers = corsHeaders(origin, allowList);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store, max-age=0');
  headers.set('X-Content-Type-Options', 'nosniff');
  return new Response(JSON.stringify(data), { status, headers });
}

function corsHeaders(origin, allowList) {
  const headers = new Headers({
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Requested-With',
    'Access-Control-Max-Age': '86400',
    'Vary': 'Origin'
  });
  if (origin && allowList.includes(origin)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  return headers;
}

function validGasUrl(raw) {
  try {
    const url = new URL(raw);
    return url.protocol === 'https:' &&
      url.hostname === 'script.google.com' &&
      /^\/macros\/s\/[A-Za-z0-9_-]+\/exec\/?$/.test(url.pathname);
  } catch (_) {
    return false;
  }
}

/**
 * Apps Script HtmlService injects root-relative CSS/JS URLs into the HTML
 * wrapper returned by POST. Because the wrapper is served through this
 * Worker, the browser requests /static/... from the Worker origin. Proxy only
 * the known Google Apps Script client assets to Google's fixed host instead
 * of treating those requests as normal MyAnjem API calls.
 */
function isGoogleAppsScriptStaticAsset(pathname) {
  return /^\/static\/macros\/client\/(?:css|js)\/[A-Za-z0-9_.-]+\.(?:css|js)$/.test(pathname);
}

async function proxyGoogleAppsScriptStaticAsset(request, requestUrl, origin, allowList) {
  const assetUrl = new URL(requestUrl.pathname + requestUrl.search, 'https://script.google.com');
  const upstream = await fetch(assetUrl.toString(), {
    method: 'GET',
    headers: {
      'Accept': request.headers.get('Accept') || '*/*',
      'User-Agent': 'MyAnjem-Cloudflare-API-Gateway/1.0'
    },
    redirect: 'follow'
  });

  const headers = corsHeaders(origin, allowList);
  const pathname = requestUrl.pathname;
  const fallbackType = pathname.endsWith('.css')
    ? 'text/css; charset=utf-8'
    : 'application/javascript; charset=utf-8';

  headers.set('Content-Type', upstream.headers.get('Content-Type') || fallbackType);
  headers.set('Cache-Control', upstream.headers.get('Cache-Control') || 'public, max-age=3600');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('Referrer-Policy', 'no-referrer');

  if (!upstream.ok) {
    headers.set('Cache-Control', 'no-store');
    return new Response('Google Apps Script static asset unavailable.', {
      status: upstream.status,
      headers
    });
  }

  return new Response(upstream.body, {
    status: 200,
    headers
  });
}

function jsonpError(requestUrl, message, origin, allowList, status = 200) {
  const callback = requestUrl.searchParams.get('callback') || '';
  const headers = corsHeaders(origin, allowList);
  headers.set('Cache-Control', 'no-store, max-age=0');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (/^__ma2_cb_[A-Za-z0-9_$]+$/.test(callback)) {
    headers.set('Content-Type', 'application/javascript; charset=utf-8');
    const body = callback + '(' + JSON.stringify({ ok: false, message: String(message).slice(0, 240) }) + ');';
    return new Response(body, { status, headers });
  }
  headers.set('Content-Type', 'application/json; charset=utf-8');
  return new Response(JSON.stringify({ ok: false, message: String(message).slice(0, 240) }), { status, headers });
}

export default {
  async fetch(request, env) {
    const requestUrl = new URL(request.url);
    const origin = request.headers.get('Origin') || '';
    const allowList = allowedOrigins(env);

    if (origin && !allowList.includes(origin)) {
      return jsonResponse({ ok: false, message: 'Origin tidak diizinkan.' }, 403, '', allowList);
    }

    // Google Apps Script HtmlService wrapper assets injected into POST responses.
    if (request.method === 'GET' && isGoogleAppsScriptStaticAsset(requestUrl.pathname)) {
      try {
        return await proxyGoogleAppsScriptStaticAsset(request, requestUrl, origin, allowList);
      } catch (_) {
        const headers = corsHeaders(origin, allowList);
        headers.set('Content-Type', 'text/plain; charset=utf-8');
        headers.set('Cache-Control', 'no-store');
        headers.set('X-Content-Type-Options', 'nosniff');
        return new Response('Tidak dapat memuat aset bawaan Google Apps Script.', {
          status: 502,
          headers
        });
      }
    }

    if (request.method === 'OPTIONS') {
      const headers = corsHeaders(origin, allowList);
      headers.set('Cache-Control', 'no-store');
      return new Response(null, { status: 204, headers });
    }

    if (request.method !== 'GET' && request.method !== 'POST') {
      return jsonResponse({ ok: false, message: 'Metode tidak didukung.' }, 405, origin, allowList);
    }

    // Lightweight status endpoint. It does not reveal the upstream URL.
    if (request.method === 'GET' &&
        (requestUrl.pathname === '/health' ||
         (requestUrl.pathname === '/' && !requestUrl.search))) {
      return jsonResponse({
        ok: true,
        service: 'MyAnjem API Gateway',
        version: '1.0.2',
        upstreamConfigured: Boolean(env.MYANJEM_GAS_URL)
      }, 200, origin, allowList);
    }

    const gasUrl = String(env.MYANJEM_GAS_URL || '').trim();
    if (!validGasUrl(gasUrl)) {
      const message = 'Konfigurasi upstream Apps Script belum benar di Cloudflare Worker.';
      if (request.method === 'POST') {
        return jsonResponse({ ok: false, message }, 503, origin, allowList);
      }
      return jsonpError(requestUrl, message, origin, allowList, 503);
    }

    const upstreamUrl = new URL(gasUrl);
    if (request.method === 'GET') {
      upstreamUrl.search = requestUrl.search;
      if (upstreamUrl.search.length > 32768) {
        return jsonpError(requestUrl, 'Parameter API terlalu panjang.', origin, allowList, 414);
      }
    }

    let bodyBuffer;
    if (request.method === 'POST') {
      const declaredLength = Number(request.headers.get('Content-Length') || 0);
      if (declaredLength > MAX_POST_BYTES) {
        return jsonResponse({ ok: false, message: 'Ukuran data melebihi batas gateway.' }, 413, origin, allowList);
      }
      bodyBuffer = await request.arrayBuffer();
      if (bodyBuffer.byteLength > MAX_POST_BYTES) {
        return jsonResponse({ ok: false, message: 'Ukuran data melebihi batas gateway.' }, 413, origin, allowList);
      }
    }

    const upstreamHeaders = new Headers();
    const contentType = request.headers.get('Content-Type');
    if (contentType) upstreamHeaders.set('Content-Type', contentType);
    upstreamHeaders.set('Accept', request.headers.get('Accept') || '*/*');
    upstreamHeaders.set('User-Agent', 'MyAnjem-Cloudflare-API-Gateway/1.0');

    try {
      const upstreamResponse = await fetch(upstreamUrl.toString(), {
        method: request.method,
        headers: upstreamHeaders,
        body: request.method === 'POST' ? bodyBuffer : undefined,
        redirect: 'follow'
      });

      const responseBody = await upstreamResponse.arrayBuffer();
      const responseHeaders = corsHeaders(origin, allowList);
      const upstreamType = upstreamResponse.headers.get('Content-Type');
      responseHeaders.set('Content-Type', upstreamType ||
        (request.method === 'GET' ? 'application/javascript; charset=utf-8' : 'text/html; charset=utf-8'));
      responseHeaders.set('Cache-Control', 'no-store, max-age=0');
      responseHeaders.set('X-Content-Type-Options', 'nosniff');
      responseHeaders.set('Referrer-Policy', 'no-referrer');

      // Return upstream body through the Worker origin; POST responses are JSON
      // and no longer depend on Google's HtmlService iframe wrapper.
      if (!upstreamResponse.ok) {
        const message = 'Server database merespons HTTP ' + upstreamResponse.status + '.';
        if (request.method === 'POST') {
          return jsonResponse({ ok: false, message }, 502, origin, allowList);
        }
        return jsonpError(requestUrl, message, origin, allowList, 200);
      }

      return new Response(responseBody, {
        status: 200,
        headers: responseHeaders
      });
    } catch (error) {
      const message = 'Gateway tidak dapat menghubungi server database. Periksa deployment Apps Script.';
      if (request.method === 'POST') {
        return jsonResponse({ ok: false, message }, 502, origin, allowList);
      }
      return jsonpError(requestUrl, message, origin, allowList, 200);
    }
  }
};
