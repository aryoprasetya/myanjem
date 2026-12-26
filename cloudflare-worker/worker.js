/**
 * MyAnjem API Gateway — Cloudflare Worker
 * Browser-facing API: https://myanjem-api.myanjem.workers.dev
 * Upstream Apps Script URL is stored as the secret MYANJEM_GAS_URL.
 * The Apps Script URL is never shipped to frontend files.
 */

const DEFAULT_ALLOWED_ORIGINS = [
  'https://www.myanjem.my.id',
  'https://myanjem.my.id'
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

function parseNonce(bodyText) {
  try {
    return String(new URLSearchParams(bodyText).get('nonce') || '')
      .replace(/[^A-Za-z0-9_-]/g, '')
      .slice(0, 80);
  } catch (_) {
    return '';
  }
}

function postBridgeError(nonce, message, origin, allowList, status = 502) {
  const safeMessage = String(message || 'Layanan API sedang bermasalah.').slice(0, 240);
  const result = {
    __myanjem: true,
    nonce,
    result: { ok: false, message: safeMessage }
  };
  const serialized = JSON.stringify(result).replace(/</g, '\\u003c');
  const headers = corsHeaders(origin, allowList);
  headers.set('Content-Type', 'text/html; charset=utf-8');
  headers.set('Cache-Control', 'no-store, max-age=0');
  headers.set('X-Content-Type-Options', 'nosniff');
  // This HTML is loaded in the hidden form iframe. The parent validates
  // both event.source and the request nonce before accepting the message.
  const html = '<!doctype html><html><head><meta charset="utf-8"></head><body>' +
    '<script>(function(){var m=' + serialized + ';' +
    'try{window.parent.postMessage(m,"*");}catch(e){}' +
    '})();<\\/script></body></html>';
  return new Response(html, { status, headers });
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
        version: '1.0.0',
        upstreamConfigured: Boolean(env.MYANJEM_GAS_URL)
      }, 200, origin, allowList);
    }

    const gasUrl = String(env.MYANJEM_GAS_URL || '').trim();
    if (!validGasUrl(gasUrl)) {
      const message = 'Konfigurasi upstream Apps Script belum benar di Cloudflare Worker.';
      if (request.method === 'POST') {
        const body = await request.text();
        return postBridgeError(parseNonce(body), message, origin, allowList, 503);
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
    let nonce = '';
    if (request.method === 'POST') {
      const declaredLength = Number(request.headers.get('Content-Length') || 0);
      if (declaredLength > MAX_POST_BYTES) {
        const body = await request.text();
        return postBridgeError(parseNonce(body), 'Ukuran data melebihi batas gateway.', origin, allowList, 413);
      }
      bodyBuffer = await request.arrayBuffer();
      if (bodyBuffer.byteLength > MAX_POST_BYTES) {
        const text = new TextDecoder().decode(bodyBuffer.slice(0, Math.min(bodyBuffer.byteLength, 65536)));
        return postBridgeError(parseNonce(text), 'Ukuran data melebihi batas gateway.', origin, allowList, 413);
      }
      const text = new TextDecoder().decode(bodyBuffer);
      nonce = parseNonce(text);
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

      // Do not forward upstream frame/security headers that can refer to Google's
      // hostname. The iframe response is intentionally served from this Worker.
      if (!upstreamResponse.ok) {
        const message = 'Server database merespons HTTP ' + upstreamResponse.status + '.';
        if (request.method === 'POST') {
          return postBridgeError(nonce, message, origin, allowList, 502);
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
        return postBridgeError(nonce, message, origin, allowList, 502);
      }
      return jsonpError(requestUrl, message, origin, allowList, 200);
    }
  }
};
