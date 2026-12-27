/**
 * MyAnjem v7.0.7 — MyBakul marketplace, unified account and profile recovery
 * Database utama tetap menggunakan Spreadsheet yang ditetapkan pada DB_ID_OVERRIDE.
 * setupMyAnjemV2() menambahkan tab/kolom baru tanpa menghapus data lama.
 * Frontend statis di-host terpisah dan berkomunikasi melalui API JSONP/POST.
 */

const APP_VERSION = '7.0.7';
const DB_PROPERTY = 'MYANJEM_V2_DB_ID';
const DB_ID_OVERRIDE = '1wvfFQ6_ix22TyezGC8B03Hmf0eh-5IRiDzcuWjrZOF4'; // Optional: paste a dedicated spreadsheet ID here.
const ADMIN_USERNAME = 'admin';
const ADMIN_PASSWORD = 'CHANGE_THIS_BEFORE_DEPLOYMENT'; // Fallback lama; utamakan Script Property MYANJEM_ADMIN_PASSWORD.
const SESSION_TTL_SECONDS = 2592000; // 30 days; session records are stored in Spreadsheet
const EMAIL_OTP_TTL_SECONDS = 600;
const EMAIL_OTP_COOLDOWN_SECONDS = 60;
const MAX_ID_DOCUMENT_BYTES = 2 * 1024 * 1024;
const MAX_PROFILE_PHOTO_BYTES = 1536 * 1024;
const MAX_CHAT_MESSAGE_LENGTH = 1200;

const TABLES = {
  CONFIG: 'MA2_CONFIG',
  DRIVERS: 'MA2_DRIVERS',
  ORDERS: 'MA2_ORDERS',
  PAYMENTS: 'MA2_PAYMENTS',
  EVENTS: 'MA2_EVENTS',
  RIDERS: 'MA2_RIDERS',
  RIDER_ORDERS: 'MA2_RIDER_ORDERS',
  AUDIT: 'MA2_AUDIT',
  WITHDRAWALS: 'MA2_WITHDRAWALS',
  REPORTS: 'MA2_REPORTS',
  VOUCHERS: 'MA2_VOUCHERS',
  HOLIDAYS: 'MA2_HOLIDAYS',
  SESSIONS: 'MA2_SESSIONS',
  CHATS: 'MA2_CHATS',
  BANNERS: 'MA2_BANNERS',
  SELLERS: 'MA2_SELLERS',
  PRODUCTS: 'MA2_PRODUCTS',
  BAKUL_ORDERS: 'MA2_BAKUL_ORDERS',
  BAKUL_EVENTS: 'MA2_BAKUL_EVENTS',
  BAKUL_PROMOS: 'MA2_BAKUL_PROMOS',
};

const HEADERS = {
  MA2_CONFIG: ['key', 'value'],
  MA2_DRIVERS: [
    'driverId','name','phone','email','vehicleType','vehicleBrand','plate','region',
    'passwordSalt','passwordHash','status','online','baseFare','farePerKm','rating',
    'ratingCount','balance','lat','lng','lastLocationAt','createdAt','approvedAt','lastLoginAt',
    'emailVerified','identityDocType','identityDocFileId','identityDocFileName','payoutMethod','payoutDetails','payoutUpdatedAt','passwordResetAt','welcomeEmailSentAt',
    'firstName','lastName','gender','isStudent','university','universityOther','profilePhotoFileId','profilePhotoUrl','carBaseFare','carFarePerKm','carFareIncludedKm'
  ],
  MA2_ORDERS: [
    'orderId','createdAt','updatedAt','riderName','riderPhone','driverId','driverName',
    'pickupAddress','pickupLat','pickupLng','dropoffAddress','dropoffLat','dropoffLng',
    'distanceKm','durationMin','fare','paymentMethod','paymentStatus','orderStatus','note',
    'cancelReason','acceptedAt','arrivedAt','startedAt','completedAt',
    'rating','ratingComment','ratedAt','invoiceToken','riderId','originalFare','voucherCode','discountAmount',
    'vehicleType','passengerCount','bookingMode','scheduleAt','ticketCode',
    'taxEnabled','taxLabel','taxRatePercent','taxAmount','subtotal','driverFareAcceptedAt'
  ],
  MA2_PAYMENTS: ['paymentId','orderId','method','amount','status','reference','updatedAt','creditedAt'],
  MA2_EVENTS: ['eventId','orderId','actorType','actorId','eventType','message','createdAt'],
  MA2_RIDERS: ['riderId','name','phone','email','passwordSalt','passwordHash','status','createdAt','lastLoginAt','emailVerified','passwordResetAt','welcomeEmailSentAt'],
  MA2_RIDER_ORDERS: ['linkId','orderId','riderId','createdAt'],
  MA2_AUDIT: ['auditId','actor','action','targetType','targetId','detail','createdAt'],
  MA2_WITHDRAWALS: ['withdrawalId','driverId','driverName','amount','method','destination','status','requestedAt','processedAt','adminNote'],
  MA2_REPORTS: ['reportId','reportType','orderId','reporterName','reporterPhone','details','status','createdAt','adminNote'],
  MA2_VOUCHERS: ['voucherCode','description','discountType','discountValue','minimumOrder','maximumDiscount','usageLimit','usedCount','startAt','endAt','status','createdAt','updatedAt'],
  MA2_HOLIDAYS: ['holidayDate','title','description','year','category','isActive','source','createdAt'],
  MA2_SESSIONS: ['tokenHash','role','userId','createdAt','expiresAt','revokedAt'],
  MA2_CHATS: ['chatId','orderId','senderRole','senderId','senderName','message','createdAt','readAt','readByRole'],
  MA2_BANNERS: ['bannerId','title','imageUrl','targetUrl','altText','status','sortOrder','startAt','endAt','createdAt','updatedAt'],
  MA2_SELLERS: ['sellerId','storeName','ownerName','phone','email','passwordSalt','passwordHash','status','pickupAddress','pickupLat','pickupLng','bankName','bankAccount','bankHolder','ewalletName','ewalletNumber','qrisFileId','qrisImageUrl','whatsapp','createdAt','updatedAt','approvedAt','lastLoginAt','passwordResetAt'],
  MA2_PRODUCTS: ['productId','sellerId','name','description','category','price','stock','imageFileId','imageUrl','status','featured','createdAt','updatedAt'],
  MA2_BAKUL_ORDERS: ['orderId','receiptNumber','createdAt','updatedAt','buyerId','buyerName','buyerPhone','sellerId','storeName','itemsJson','itemsSubtotal','discountAmount','promoCode','distanceKm','shippingFee','totalAmount','pickupAddress','pickupLat','pickupLng','dropoffAddress','dropoffLat','dropoffLng','driverId','driverName','orderStatus','sellerPaymentStatus','sellerPaymentMethod','sellerPaymentSnapshot','driverFeeSettlement','buyerNote','sellerNote','acceptedAt','pickedUpAt','deliveredAt'],
  MA2_BAKUL_EVENTS: ['eventId','orderId','actorType','actorId','eventType','message','createdAt'],
  MA2_BAKUL_PROMOS: ['promoId','sellerId','code','description','discountType','discountValue','minimumOrder','maximumDiscount','usageLimit','usedCount','startAt','endAt','status','createdAt','updatedAt']
};


/**
 * MyAnjem V2 — JSONP API Gateway
 * Frontend: Static HTML hosted externally
 * Backend: Google Apps Script + Google Spreadsheet
 *
 * Compatible with:
 * ?ma2=1&action=bootstrap&payload=...&callback=...
 */

function doGet(e) {
  const params = (e && e.parameter) ? e.parameter : {};

  // Semua request frontend menggunakan JSONP.
  if (String(params.ma2 || '') === '1') {
    return handleJsonp_(params);
  }

  // Endpoint dibuka tanpa parameter API.
  return ContentService
    .createTextOutput(JSON.stringify({
      ok: false,
      message: 'MyAnjem V2 API aktif. Gunakan endpoint JSONP.'
    }))
    .setMimeType(ContentService.MimeType.JSON);
}

/** POST API menerima application/x-www-form-urlencoded dan JSON; Worker meneruskan JSON secara CORS. */
function doPost(e) {
  // POST endpoint returning JSON directly. Avoid HtmlService here because its
  // Warden/bootstrap wrapper assumes a Google-hosted response origin and can
  // reject requests when the response is proxied through Cloudflare Workers.
  const params = Object.assign({}, (e && e.parameter) ? e.parameter : {});
  const body = e && e.postData ? String(e.postData.contents || '') : '';
  const contentType = e && e.postData ? String(e.postData.type || '').toLowerCase() : '';

  if (body && contentType.indexOf('application/json') >= 0) {
    try {
      Object.assign(params, JSON.parse(body));
    } catch (parseError) {
      return ContentService.createTextOutput(JSON.stringify(fail_('Format JSON POST tidak valid.')))
        .setMimeType(ContentService.MimeType.JSON);
    }
  }

  let result;
  try {
    if (String(params.ma2 || '') !== '1') {
      throw new Error('Endpoint MyAnjem tidak valid.');
    }
    const payload = params.payload ? JSON.parse(String(params.payload)) : {};
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new Error('Format payload tidak valid.');
    }
    result = api(String(params.action || ''), payload);
  } catch (err) {
    result = fail_(err && err.message ? err.message : 'Permintaan POST gagal.');
  }

  return ContentService
    .createTextOutput(JSON.stringify(result || fail_('Server tidak mengembalikan hasil.')))
    .setMimeType(ContentService.MimeType.JSON);
}


/**
 * Memproses request JSONP dari empat halaman frontend.
 */
function handleJsonp_(params) {
  const callback = String(params.callback || '');

  // Validasi callback untuk mencegah injeksi JavaScript.
  if (!/^__ma2_cb_[A-Za-z0-9_$]+$/.test(callback)) {
    return ContentService
      .createTextOutput('/* Invalid JSONP callback */')
      .setMimeType(ContentService.MimeType.JAVASCRIPT);
  }

  let payload = {};

  try {
    // Payload dikirim frontend dalam format Base64 URL-safe.
    const encoded = String(params.payload || '');

    if (encoded) {
      const bytes = Utilities.base64DecodeWebSafe(encoded);
      const decoded = Utilities.newBlob(bytes)
        .getDataAsString('UTF-8');

      payload = JSON.parse(decoded);

      if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
        throw new Error('Format payload tidak valid.');
      }
    }

    const result = api(String(params.action || ''), payload);

    return jsonpResponse_(callback, result);

  } catch (error) {
    console.error(error.stack || error);

    return jsonpResponse_(callback, {
      ok: false,
      message: error.message || 'Terjadi kesalahan pada API MyAnjem.'
    });
  }
}


/**
 * Membungkus respons menjadi JavaScript JSONP.
 */
function jsonpResponse_(callback, data) {
  const json = JSON.stringify(data || {
    ok: false,
    message: 'Respons server kosong.'
  });

  return ContentService
    .createTextOutput(callback + '(' + json + ');')
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}

/** Run once from the Apps Script editor. Opens the configured database and safely adds missing tables/columns. */
function setupMyAnjemV2() {
  const props = PropertiesService.getScriptProperties();
  let id = DB_ID_OVERRIDE || props.getProperty(DB_PROPERTY);
  let ss;
  if (id) {
    ss = SpreadsheetApp.openById(id);
  } else {
    ss = SpreadsheetApp.create('MyAnjem Database V2');
    id = ss.getId();
    props.setProperty(DB_PROPERTY, id);
  }
  ensureTables_(ss);
  ensureUnassignedOrderExpiryTrigger_();
  Logger.log('MyAnjem v7.0.7 database: ' + ss.getUrl());
  Logger.log('Pastikan Script Properties MYANJEM_TURNSTILE_SECRET sudah diisi sebelum menerima pesanan/pendaftaran driver.');
  return ss.getUrl();
}

const UNASSIGNED_ORDER_SUGGEST_AFTER_MS = 15 * 60 * 1000;
const UNASSIGNED_ORDER_CANCEL_AFTER_MS = 20 * 60 * 1000;

function installMyAnjemAutomations() {
  ensureUnassignedOrderExpiryTrigger_();
  Logger.log('Trigger pembatalan pesanan tanpa driver sudah terpasang.');
  return 'MyAnjem automations installed';
}

function ensureUnassignedOrderExpiryTrigger_() {
  const handler = 'expireUnassignedOrders_';
  const exists = ScriptApp.getProjectTriggers().some(trigger => trigger.getHandlerFunction() === handler);
  if (!exists) {
    ScriptApp.newTrigger(handler).timeBased().everyMinutes(1).create();
  }
}

function orderWaitingStartedAtMs_(order) {
  // Orders are broadcast to eligible drivers immediately after creation,
  // including scheduled bookings; therefore the wait window starts at createdAt.
  const time = Date.parse(String(order && order.createdAt || ''));
  return Number.isFinite(time) ? time : Date.now();
}

function orderWaitingMinutes_(order, nowMs) {
  if (!order || order.orderStatus !== 'REQUESTED' || String(order.driverId || '')) return 0;
  return Math.max(0, Math.floor(((nowMs || Date.now()) - orderWaitingStartedAtMs_(order)) / 60000));
}

function cancelExpiredUnassignedOrder_(order, nowMs) {
  if (!order || order.orderStatus !== 'REQUESTED' || String(order.driverId || '')) return order;
  const currentMs = nowMs || Date.now();
  let startedAt = orderWaitingStartedAtMs_(order);
  if (String(order.bookingMode || '') === 'SCHEDULED' && order.scheduleAt) {
    const scheduledMs = new Date(order.scheduleAt).getTime();
    if (Number.isFinite(scheduledMs)) {
      // Scheduled MyCar orders enter the normal 20-minute timeout only
      // after the agreed pickup time, never while waiting for the future date.
      if (currentMs < scheduledMs) return order;
      startedAt = Math.max(startedAt, scheduledMs);
    }
  }
  if (currentMs - startedAt < UNASSIGNED_ORDER_CANCEL_AFTER_MS) return order;
  const timestamp = now_();
  const reason = 'Dibatalkan otomatis setelah 20 menit belum ada driver yang menerima pesanan.';
  const patch = { orderStatus: 'CANCELLED', cancelReason: reason, updatedAt: timestamp };
  update_(TABLES.ORDERS, order._row, patch);
  addEvent_(order.orderId, 'SYSTEM', 'SYSTEM', 'AUTO_CANCELLED', reason);
  // Return the updated in-memory record; avoid re-reading the full sheet for
  // every expired order in the one-minute maintenance trigger.
  return Object.assign({}, order, patch);
}

function expireUnassignedOrderById_(orderId) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const order = find_(TABLES.ORDERS, 'orderId', orderId);
    return cancelExpiredUnassignedOrder_(order, Date.now());
  } finally {
    lock.releaseLock();
  }
}

function expireUnassignedOrders_() {
  const lock = LockService.getScriptLock();
  lock.waitLock(20000);
  let cancelled = 0;
  try {
    const nowMs = Date.now();
    records_(TABLES.ORDERS).forEach(order => {
      const before = order.orderStatus;
      const after = cancelExpiredUnassignedOrder_(order, nowMs);
      if (before === 'REQUESTED' && after && after.orderStatus === 'CANCELLED') cancelled++;
    });
  } finally {
    lock.releaseLock();
  }
  if (cancelled) console.log('Auto-cancelled unassigned orders: ' + cancelled);
  return cancelled;
}


/** Public RPC called by google.script.run from index.html. */
function api(action, payload) {
  payload = payload || {};
  try {
    const requestedAction = String(action || '');

    ensureDatabase_();
    switch (requestedAction) {
      case 'bootstrap': return ok_({ version: APP_VERSION, settings: publicSettings_() });
      case 'publicBanners': return publicBanners_();
      case 'publicBakulProducts': return publicBakulProducts_(payload);
      case 'publicBakulProduct': return publicBakulProduct_(payload);
      case 'sellerRegister': return sellerRegister_(payload);
      case 'sellerLogin': return sellerLogin_(payload);
      case 'sellerMe': return sellerMe_(payload);
      case 'sellerSaveProfile': return sellerSaveProfile_(payload);
      case 'sellerUpdateAccount': return sellerUpdateAccount_(payload);
      case 'sellerSaveProduct': return sellerSaveProduct_(payload);
      case 'sellerDeleteProduct': return sellerDeleteProduct_(payload);
      case 'sellerSavePromo': return sellerSavePromo_(payload);
      case 'sellerDashboard': return sellerDashboard_(payload);
      case 'createBakulOrder': return createBakulOrder_(payload);
      case 'buyerBakulOrders': return buyerBakulOrders_(payload);
      case 'sellerOrderAction': return sellerOrderAction_(payload);
      case 'bakulDriverAction': return bakulDriverAction_(payload);
      case 'adminBakulDashboard': return adminBakulDashboard_(payload);
      case 'adminBakulAction': return adminBakulAction_(payload);
      case 'todayHoliday': return todayHoliday_();
      case 'sendEmailOtp': return sendEmailOtp_(payload);
      case 'sendAccountEmailOtp': return sendAccountEmailOtp_(payload);
      case 'registerRider': return registerRider_(payload);
      case 'riderLogin': return riderLogin_(payload);
      case 'riderMe': return riderMe_(payload);
      case 'riderUpdate': return riderUpdate_(payload);
      case 'forgotPassword': return forgotPassword_(payload);
      case 'rateDriver': return rateDriver_(payload);
      case 'submitSupportReport': return submitSupportReport_(payload);
      case 'publicInvoice': return publicInvoice_(payload);
      case 'publicInvoiceByOrderPhone': return publicInvoiceByOrderPhone_(payload);
      case 'riderLogout': return logout_(payload);
      case 'registerDriver': return registerDriver_(payload);
      case 'driverLogin': return driverLogin_(payload);
      case 'driverMe': return driverMe_(payload);
      case 'adminLogin': return adminLogin_(payload);
      case 'publicDrivers': return publicDrivers_();
      case 'chatList': return chatList_(payload);
      case 'chatSend': return chatSend_(payload);
      case 'createOrder': return createOrder_(payload);
      case 'voucherPreview': return voucherPreview_(payload);
      case 'getOrder': return getOrder_(payload);
      case 'cancelCustomerOrder': return cancelCustomerOrder_(payload);
      case 'submitPaymentReference': return submitPaymentReference_(payload);
      case 'driverDashboard': return driverDashboard_(payload);
      case 'requestWithdrawal': return requestWithdrawal_(payload);
      case 'adminDriverDocument': return adminDriverDocument_(payload);
      case 'driverUpdate': return driverUpdate_(payload);
      case 'driverLocation': return driverLocation_(payload);
      case 'driverAction': return driverAction_(payload);
      case 'adminDashboard': return adminDashboard_(payload);
      case 'adminAction': return adminAction_(payload);
      case 'logout': return logout_(payload);
      default: return fail_('Aksi tidak dikenali. Muat ulang aplikasi.');
    }
  } catch (err) {
    console.error(err && err.stack ? err.stack : err);
    return fail_(err && err.message ? err.message : 'Terjadi kesalahan server.');
  }
}

/* ------------------------------ DATABASE ------------------------------ */

function ensureDatabase_() {
  const props = PropertiesService.getScriptProperties();
  let id = DB_ID_OVERRIDE || props.getProperty(DB_PROPERTY);
  if (!id) {
    const created = SpreadsheetApp.create('MyAnjem Database V2');
    id = created.getId();
    props.setProperty(DB_PROPERTY, id);
  }
  const cache = CacheService.getScriptCache();
  const readyKey = 'MYANJEM_SCHEMA_READY_' + APP_VERSION + '_' + id;
  if (cache.get(readyKey) !== '1') {
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      if (cache.get(readyKey) !== '1') {
        ensureTables_(SpreadsheetApp.openById(id));
        cache.put(readyKey, '1', 21600);
      }
    } finally { lock.releaseLock(); }
  }
  return SpreadsheetApp.openById(id);
}

/** Jalankan sekali secara manual dari editor Apps Script untuk memberi izin layanan. */
function authorizeMyAnjemServices() {
  const id = DB_ID_OVERRIDE || PropertiesService.getScriptProperties().getProperty(DB_PROPERTY);
  if (id) SpreadsheetApp.openById(id).getId();
  DriveApp.getRootFolder().getId();
  const remainingMailQuota = MailApp.getRemainingDailyQuota();
  // A deliberately invalid probe authorizes UrlFetchApp's external_request scope
  // without exposing or using the production Turnstile secret.
  const turnstileProbe = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'post',
    payload: { secret: 'MYANJEM_AUTHORIZATION_PROBE', response: 'MYANJEM_INVALID_PROBE_TOKEN' },
    muteHttpExceptions: true
  });
  Logger.log('Izin Spreadsheet, Drive, Mail, dan UrlFetch tersedia untuk MyAnjem.');
  Logger.log('Sisa kuota penerima email hari ini: ' + remainingMailQuota);
  Logger.log('Turnstile authorization probe HTTP: ' + turnstileProbe.getResponseCode());
  return { authorized: true, remainingMailQuota: remainingMailQuota, urlFetchAuthorized: true };
}

/**
 * Diagnostic manual dari Apps Script editor, bukan endpoint publik.
 * Set Script Properties:
 *   MYANJEM_MAIL_TEST_TO = alamat email yang dapat kamu periksa
 *   MYANJEM_RESET_DIAGNOSTIC_ROLE = rider, driver, atau seller
 * Jalankan untuk memastikan email cocok dengan akun dan MailApp siap.
 */
function diagnoseMyAnjemResetEmail() {
  const props = PropertiesService.getScriptProperties();
  const email = normalizeEmail_(props.getProperty('MYANJEM_MAIL_TEST_TO'));
  const role = String(props.getProperty('MYANJEM_RESET_DIAGNOSTIC_ROLE') || 'rider').trim().toLowerCase();

  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    throw new Error('Atur Script Property MYANJEM_MAIL_TEST_TO dengan email yang valid.');
  }
  if (!['rider', 'driver', 'seller'].includes(role)) {
    throw new Error('MYANJEM_RESET_DIAGNOSTIC_ROLE hanya boleh rider, driver, atau seller.');
  }

  const table = role === 'driver' ? TABLES.DRIVERS : role === 'seller' ? TABLES.SELLERS : TABLES.RIDERS;
  const accountMatched = records_(table).some(function (account) {
    return normalizeEmail_(account.email) === email;
  });
  const remainingMailQuota = MailApp.getRemainingDailyQuota();
  const report = {
    role: role,
    accountMatched: accountMatched,
    mailServiceAvailable: Number(remainingMailQuota) > 0,
    remainingMailQuota: Number(remainingMailQuota)
  };

  Logger.log(JSON.stringify(report));
  return report;
}

/**
 * Mengirim satu email uji ke MYANJEM_MAIL_TEST_TO.
 * Jalankan manual hanya setelah authorizeMyAnjemServices().
 * Tidak dipanggil oleh endpoint publik.
 */
function testMyAnjemEmailDelivery() {
  const props = PropertiesService.getScriptProperties();
  const email = normalizeEmail_(props.getProperty('MYANJEM_MAIL_TEST_TO'));
  if (!email || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(email)) {
    throw new Error('Atur Script Property MYANJEM_MAIL_TEST_TO dengan email tujuan uji yang valid.');
  }

  const quota = MailApp.getRemainingDailyQuota();
  if (Number(quota) < 1) {
    throw new Error('Kuota email harian Apps Script sudah habis.');
  }

  MailApp.sendEmail({
    to: email,
    subject: 'Tes pengiriman email MyAnjem',
    body: 'Ini adalah email uji dari layanan email MyAnjem. Jika email ini diterima, MailApp berhasil mengirim pesan.',
    htmlBody: '<p>Ini adalah email uji dari <strong>MyAnjem</strong>.</p><p>Jika email ini diterima, layanan MailApp berhasil mengirim pesan.</p>',
    name: 'MyAnjem'
  });

  Logger.log('MailApp menerima email uji untuk dikirim. Sisa kuota: ' + MailApp.getRemainingDailyQuota());
  return 'MailApp menerima email uji. Periksa Inbox, Spam, dan Promosi.';
}

function ensureTables_(ss) {
  Object.keys(HEADERS).forEach(name => {
    let sh = ss.getSheetByName(name);
    if (!sh) sh = ss.insertSheet(name);

    const expected = HEADERS[name];
    let lastCol = sh.getLastColumn();
    let current = lastCol > 0
      ? sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(v => String(v || '').trim())
      : [];

    // Treat a genuinely empty sheet as a new table.
    while (current.length && !current[current.length - 1]) current.pop();
    if (!current.some(Boolean)) {
      if (sh.getLastRow() > 1) {
        throw new Error('Tabel ' + name + ' memiliki data tetapi baris header kosong. Tidak ada data yang diubah; periksa header setelah membuat cadangan.');
      }
      const width = expected.length;
      if (sh.getMaxColumns() < width) sh.insertColumnsAfter(sh.getMaxColumns(), width - sh.getMaxColumns());
      sh.getRange(1, 1, 1, width).setValues([expected]);
      current = expected.slice();
    } else {
      // Preserve the existing column order. Duplicate non-empty names are ambiguous
      // and must be resolved manually; no values or headers are overwritten here.
      const seen = new Set();
      const duplicates = [];
      current.forEach(h => {
        if (!h) return;
        if (seen.has(h)) duplicates.push(h);
        seen.add(h);
      });
      if (duplicates.length) {
        throw new Error('Header tabel ' + name + ' memiliki nama kolom ganda (' + duplicates.join(', ') + '). Tidak ada data yang diubah. Perbaiki hanya header yang duplikat setelah membuat cadangan.');
      }

      // V5/V6 sheets may have valid columns in a different order or be missing
      // newer fields. Append only missing expected columns to the far right.
      const missing = expected.filter(h => !seen.has(h));
      if (missing.length) {
        const appendAt = Math.max(1, sh.getLastColumn() + 1);
        const requiredLastCol = appendAt + missing.length - 1;
        if (sh.getMaxColumns() < requiredLastCol) {
          sh.insertColumnsAfter(sh.getMaxColumns(), requiredLastCol - sh.getMaxColumns());
        }
        sh.getRange(1, appendAt, 1, missing.length).setValues([missing]);
        current = current.concat(missing);
      }
    }

    const effectiveLastCol = Math.max(sh.getLastColumn(), current.length);
    if (sh.getMaxColumns() < effectiveLastCol) sh.insertColumnsAfter(sh.getMaxColumns(), effectiveLastCol - sh.getMaxColumns());
    sh.setFrozenRows(1);
    if (effectiveLastCol > 0) sh.getRange(1, 1, 1, effectiveLastCol).setFontWeight('bold').setBackground('#fce7f3');

    // Format phone columns by header name, not by assumed column position.
    const actualHeaders = sh.getRange(1, 1, 1, effectiveLastCol).getDisplayValues()[0].map(v => String(v || '').trim());
    ['phone','riderPhone','reporterPhone'].forEach(field => {
      const col = actualHeaders.indexOf(field) + 1;
      if (col > 0) {
        const lastRow = sh.getLastRow();
        if (lastRow >= 2) {
          const range = sh.getRange(2, col, lastRow - 1, 1);
          const values = range.getValues().map(row => {
            const value = row[0];
            return [value === '' || value === null ? '' : phone_(value)];
          });
          range.setNumberFormat('@');
          range.setValues(values);
        } else {
          sh.getRange(2, col, 1, 1).setNumberFormat('@');
        }
      }
    });
  });

  const cfg = readConfig_();
  // Tarif motor diperbarui menjadi Rp6.000 untuk 1–3 km dan Rp1.500/km berikutnya.
  // Nilai lama 5 km dimigrasikan satu kali agar instalasi aktif mengikuti ketentuan baru.
  if (!('fareIncludedKm' in cfg) || Number(cfg.fareIncludedKm) === 5) {
    upsertConfig_('defaultBaseFare', '6000');
    upsertConfig_('defaultFarePerKm', '1500');
    upsertConfig_('minimumFare', '6000');
    upsertConfig_('fareIncludedKm', '3');
  }
  const defaults = {
    brand: 'MyAnjem', defaultBaseFare: '6000', defaultFarePerKm: '1500', minimumFare: '6000', fareIncludedKm: '3',
    defaultCarBaseFare1: '15000', defaultCarBaseFare4: '20000', defaultCarBaseFare5: '25000',
    defaultCarFarePerKm: '1500', carFareIncludedKm: '3',
    taxEnabled: 'false', taxRatePercent: '0', taxLabel: 'Pajak layanan',
    cancelFee: '0', bankName: 'Bank / E-Wallet', bankAccount: 'Atur nomor rekening di panel admin',
    bankHolder: 'MyAnjem', helpPhone: '', supportEmail: '', instagramUrl: '', qrisImageUrl: '', qrisMerchantName: 'MyAnjem'
  };
  Object.keys(defaults).forEach(k => { if (!(k in cfg)) upsertConfig_(k, defaults[k]); });
  seedHolidayCalendar_(ss.getSheetByName(TABLES.HOLIDAYS));
}

function db_() {
  const id = DB_ID_OVERRIDE || PropertiesService.getScriptProperties().getProperty(DB_PROPERTY);
  if (!id) throw new Error('Database belum dibuat. Jalankan setupMyAnjemV2() terlebih dahulu.');
  return SpreadsheetApp.openById(id);
}

function sheet_(table) {
  const sh = db_().getSheetByName(table);
  if (!sh) throw new Error('Tabel ' + table + ' tidak ditemukan. Jalankan setupMyAnjemV2().');
  return sh;
}

function records_(table) {
  const sh = sheet_(table);
  const values = sh.getDataRange().getValues();
  if (values.length < 2) return [];
  const headers = values[0].map(String);
  return values.slice(1).map((row, idx) => {
    const obj = { _row: idx + 2 };
    headers.forEach((h, i) => {
      let value = serial_(row[i]);
      if (['phone','riderPhone','reporterPhone'].includes(h) && value !== '' && value != null) value = phone_(value);
      obj[h] = value;
    });
    return obj;
  }).filter(r => Object.keys(r).some(k => k !== '_row' && r[k] !== '' && r[k] !== null));
}

function tableHeaders_(sh) {
  const width = sh.getLastColumn();
  if (!width) return [];
  return sh.getRange(1, 1, 1, width).getDisplayValues()[0].map(v => String(v || '').trim());
}

function append_(table, obj) {
  const sh = sheet_(table);
  const headers = tableHeaders_(sh);
  if (!headers.length) throw new Error('Header tabel ' + table + ' belum tersedia. Jalankan setupMyAnjemV2().');
  const row = headers.map(h => h && obj[h] !== undefined ? obj[h] : '');
  const rowNumber = Math.max(2, sh.getLastRow() + 1);
  ['phone','riderPhone','reporterPhone'].forEach(field => {
    const index = headers.indexOf(field);
    if (index >= 0) {
      const value = row[index];
      row[index] = value === '' || value == null ? '' : String(phone_(value));
      sh.getRange(rowNumber, index + 1).setNumberFormat('@');
    }
  });
  sh.getRange(rowNumber, 1, 1, headers.length).setValues([row]);
}

function update_(table, rowNumber, patch) {
  const sh = sheet_(table);
  const headers = tableHeaders_(sh);
  if (!headers.length) throw new Error('Header tabel ' + table + ' belum tersedia.');
  const current = sh.getRange(rowNumber, 1, 1, headers.length).getValues()[0];
  Object.keys(patch || {}).forEach(field => {
    const index = headers.indexOf(field);
    if (index >= 0) current[index] = patch[field];
  });
  ['phone','riderPhone','reporterPhone'].forEach(field => {
    const index = headers.indexOf(field);
    if (index >= 0 && current[index] !== '' && current[index] != null) {
      current[index] = String(phone_(current[index]));
      sh.getRange(rowNumber, index + 1).setNumberFormat('@');
    }
  });
  sh.getRange(rowNumber, 1, 1, headers.length).setValues([current]);
}

function find_(table, field, value) {
  const target = String(value == null ? '' : value).trim();
  return records_(table).find(r => String(r[field] == null ? '' : r[field]).trim() === target) || null;
}

function readConfig_() {
  const out = {};
  records_(TABLES.CONFIG).forEach(r => out[String(r.key)] = String(r.value == null ? '' : r.value));
  return out;
}

function upsertConfig_(key, value) {
  const found = find_(TABLES.CONFIG, 'key', key);
  if (found) update_(TABLES.CONFIG, found._row, { value: String(value) });
  else append_(TABLES.CONFIG, { key: String(key), value: String(value) });
}


function seedHolidayCalendar_(sheet) {
  if (!sheet || sheet.getLastRow() > 1) return;
  const rows = [
    ['2026-01-01','Tahun Baru 2026 Masehi','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-01-16','Isra Mikraj Nabi Muhammad SAW','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-02-17','Tahun Baru Imlek 2577 Kongzili','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-03-19','Hari Suci Nyepi (Tahun Baru Saka 1948)','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-03-21','Hari Raya Idulfitri 1447 Hijriah','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-03-22','Hari Raya Idulfitri 1447 Hijriah','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-04-03','Wafat Yesus Kristus','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-04-05','Kebangkitan Yesus Kristus (Paskah)','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-05-01','Hari Buruh Internasional','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-05-14','Kenaikan Yesus Kristus','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-05-27','Iduladha 1447 Hijriah','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-05-31','Hari Raya Waisak 2570 BE','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-06-01','Hari Lahir Pancasila','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-06-16','1 Muharam 1448 Hijriah','Tahun Baru Islam','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-08-17','Hari Kemerdekaan Republik Indonesia','Hari Proklamasi Kemerdekaan','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-08-25','Maulid Nabi Muhammad SAW','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-12-25','Hari Natal','Hari libur nasional','2026','Hari Libur Nasional',true,'SKB 3 Menteri 2026',''],
    ['2026-02-16','Cuti Bersama Tahun Baru Imlek','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-03-18','Cuti Bersama Hari Suci Nyepi','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-03-20','Cuti Bersama Idulfitri','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-03-23','Cuti Bersama Idulfitri','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-03-24','Cuti Bersama Idulfitri','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-05-15','Cuti Bersama Kenaikan Yesus Kristus','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-05-28','Cuti Bersama Iduladha','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-12-24','Cuti Bersama Hari Natal','Cuti bersama','2026','Cuti Bersama',true,'SKB 3 Menteri 2026',''],
    ['2026-10-01','Hari Kesaktian Pancasila','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional',''],
    ['2026-10-02','Hari Batik Nasional','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional',''],
    ['2026-10-22','Hari Santri Nasional','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional',''],
    ['2026-10-28','Hari Sumpah Pemuda','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional',''],
    ['2026-11-10','Hari Pahlawan','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional',''],
    ['2026-11-25','Hari Guru Nasional','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional',''],
    ['2026-12-22','Hari Ibu','Peringatan nasional','2026','Peringatan Nasional',true,'Kalender peringatan nasional','']
  ];
  const now = now_();
  const fields = HEADERS.MA2_HOLIDAYS;
  rows.forEach(r => {
    const record = {};
    fields.forEach((field, index) => { record[field] = index === 7 ? now : r[index]; });
    append_(TABLES.HOLIDAYS, record);
  });
}

function todayHoliday_() {
  const today = Utilities.formatDate(new Date(), 'Asia/Jakarta', 'yyyy-MM-dd');
  const events = records_(TABLES.HOLIDAYS).filter(x => String(x.holidayDate) === today && String(x.isActive).toLowerCase() !== 'false');
  return ok_({ date: today, holiday: events.length ? {
    title: String(events[0].title || ''),
    description: String(events[0].description || ''),
    category: String(events[0].category || '')
  } : null });
}

function publicSettings_() {
  const c = readConfig_();
  return {
    brand: c.brand || 'MyAnjem',
    defaultBaseFare: number_(c.defaultBaseFare, 6000),
    defaultFarePerKm: number_(c.defaultFarePerKm, 1500),
    minimumFare: number_(c.minimumFare, 6000),
    fareIncludedKm: number_(c.fareIncludedKm, 3),
    defaultCarBaseFare1: number_(c.defaultCarBaseFare1, 15000),
    defaultCarBaseFare4: number_(c.defaultCarBaseFare4, 20000),
    defaultCarBaseFare5: number_(c.defaultCarBaseFare5, 25000),
    defaultCarFarePerKm: number_(c.defaultCarFarePerKm, 1500),
    carFareIncludedKm: number_(c.carFareIncludedKm, 3),
    taxEnabled: String(c.taxEnabled || 'false').toLowerCase() === 'true',
    taxRatePercent: Math.max(0, Math.min(100, number_(c.taxRatePercent, 0))),
    taxLabel: clean_(c.taxLabel || 'Pajak layanan', 40),
    cancelFee: number_(c.cancelFee, 0),
    bankName: c.bankName || '',
    bankAccount: c.bankAccount || '',
    bankHolder: c.bankHolder || '',
    helpPhone: c.helpPhone || '',
    supportEmail: c.supportEmail || '',
    instagramUrl: c.instagramUrl || '',
    qrisImageUrl: c.qrisImageUrl || '',
    qrisMerchantName: c.qrisMerchantName || 'MyAnjem'
  };
}

function serial_(v) {
  return v instanceof Date ? v.toISOString() : v;
}

/* ------------------------------ SECURITY ------------------------------ */

function randomId_(prefix) {
  return prefix + '-' + Utilities.getUuid().replace(/-/g, '').substring(0, 10).toUpperCase();
}


function hashPassword_(password, salt) {
  const normalizedSalt = String(salt == null ? '' : salt).trim();

  const bytes = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    normalizedSalt + String(password == null ? '' : password),
    Utilities.Charset.UTF_8
  );

  return Utilities.base64Encode(bytes);
}


function sessionTokenHash_(token) {
  return Utilities.base64Encode(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(token || ''), Utilities.Charset.UTF_8));
}

function createSession_(role, userId, extra) {
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  const createdAt = now_();
  const expiresAt = new Date(Date.now() + SESSION_TTL_SECONDS * 1000).toISOString();
  const session = { role: role, userId: userId, extra: extra || {}, expiresAt: expiresAt };
  append_(TABLES.SESSIONS, { tokenHash: sessionTokenHash_(token), role: role, userId: userId, createdAt: createdAt, expiresAt: expiresAt, revokedAt: '' });
  CacheService.getScriptCache().put('MYANJEM_V2_SESSION_' + token, JSON.stringify(session), Math.min(21600, SESSION_TTL_SECONDS));
  return token;
}

function session_(token, role) {
  if (!token) throw new Error('Sesi tidak ditemukan. Silakan masuk kembali.');
  const cache = CacheService.getScriptCache();
  const key = 'MYANJEM_V2_SESSION_' + String(token);
  let raw = cache.get(key);
  let session = raw ? JSON.parse(raw) : null;
  if (!session) {
    const tokenHash = sessionTokenHash_(token);
    const row = find_(TABLES.SESSIONS, 'tokenHash', tokenHash);
    if (!row || row.revokedAt) throw new Error('Sesi tidak valid atau sudah keluar. Silakan masuk kembali.');
    if (!row.expiresAt || new Date(row.expiresAt).getTime() <= Date.now()) throw new Error('Sesi sudah berakhir. Silakan masuk kembali.');
    session = { role: row.role, userId: row.userId, extra: {}, expiresAt: row.expiresAt };
    cache.put(key, JSON.stringify(session), Math.min(21600, Math.max(60, Math.floor((new Date(row.expiresAt).getTime() - Date.now()) / 1000))));
  }
  if (new Date(session.expiresAt || 0).getTime() <= Date.now()) {
    cache.remove(key);
    throw new Error('Sesi sudah berakhir. Silakan masuk kembali.');
  }
  if (role && session.role !== role) throw new Error('Akses tidak diizinkan untuk peran akun ini.');
  return session;
}

function logout_(p) {
  const token = String(p.token || '');
  if (token) {
    CacheService.getScriptCache().remove('MYANJEM_V2_SESSION_' + token);
    const row = find_(TABLES.SESSIONS, 'tokenHash', sessionTokenHash_(token));
    if (row && !row.revokedAt) update_(TABLES.SESSIONS, row._row, { revokedAt: now_() });
  }
  return ok_({ loggedOut: true });
}

/* ------------------------------ EMAIL VERIFICATION ------------------------------ */
function sendEmailOtp_(p) {
  const role = String(p.role || '');
  if (!['rider', 'driver', 'seller'].includes(role)) return fail_('Jenis verifikasi tidak valid.');
  if (role === 'seller') verifyTurnstileToken_(p.turnstileToken, 'seller_register');
  return sendEmailOtpCore_(role, p.email);
}

/** Email OTP for an authenticated profile email change. The existing account
 * session is required, so this route does not bypass seller-registration Turnstile. */
function sendAccountEmailOtp_(p) {
  const role = String(p.role || '').trim().toLowerCase();
  if (!['rider', 'driver', 'seller'].includes(role)) return fail_('Jenis akun tidak valid.');
  const s = session_(p.token, role);
  const email = normalizeEmail_(p.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return fail_('Masukkan alamat email baru yang valid.');
  const table = role === 'rider' ? TABLES.RIDERS : role === 'driver' ? TABLES.DRIVERS : TABLES.SELLERS;
  const idField = role === 'rider' ? 'riderId' : role === 'driver' ? 'driverId' : 'sellerId';
  const own = find_(table, idField, s.userId);
  if (!own) return fail_('Akun tidak ditemukan.');
  if (normalizeEmail_(own.email) === email) return fail_('Email tersebut sudah menjadi email akun ini.');
  if (records_(table).some(row => row[idField] !== s.userId && normalizeEmail_(row.email) === email)) return fail_('Email sudah digunakan akun lain.');
  return sendEmailOtpCore_(role, email);
}

function sendEmailOtpCore_(role, emailValue) {
  const email = normalizeEmail_(emailValue);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return fail_('Masukkan alamat email yang valid.');
  const cache = CacheService.getScriptCache();
  const key = 'MYANJEM_V4_OTP_' + role + '_' + email;
  const cooldown = cache.get(key + '_cooldown');
  if (cooldown) return fail_('Kode sudah dikirim. Coba kirim ulang setelah 60 detik.');
  const otpSeed = Utilities.getUuid().replace(/-/g, '').substring(0, 8);
  const otp = String(parseInt(otpSeed, 16) % 1000000).padStart(6, '0');
  const salt = Utilities.getUuid();
  const hash = hashPassword_(otp, salt);
  cache.put(key, JSON.stringify({ salt: salt, hash: hash, attempts: 0, expiresAt: Date.now() + EMAIL_OTP_TTL_SECONDS * 1000 }), EMAIL_OTP_TTL_SECONDS);
  cache.put(key + '_cooldown', '1', EMAIL_OTP_COOLDOWN_SECONDS);
  const roleLabel = role === 'driver' ? 'perubahan profil driver' : role === 'seller' ? 'perubahan profil listing MyBakul' : 'perubahan profil penumpang';
  const htmlBody = '<div style="font-family:Arial,sans-serif;color:#25212a;max-width:520px;margin:auto">' +
    '<h2 style="color:#c92d75">Verifikasi Email MyAnjem</h2><p>Gunakan kode berikut untuk melanjutkan ' + roleLabel + '.</p>' +
    '<p style="font-size:30px;font-weight:bold;letter-spacing:8px;background:#fff0f6;padding:16px;text-align:center;border-radius:10px">' + otp + '</p>' +
    '<p>Kode berlaku selama 10 menit. Jangan bagikan kode ini kepada siapa pun.</p><p style="color:#777">Abaikan email ini jika kamu tidak meminta kode verifikasi.</p></div>';
  try {
    MailApp.sendEmail({ to: email, subject: 'Kode verifikasi MyAnjem', htmlBody: htmlBody, body: 'Kode verifikasi MyAnjem: ' + otp + '. Berlaku 10 menit.' });
    return ok_({ sent: true, expiresIn: EMAIL_OTP_TTL_SECONDS });
  } catch (err) {
    cache.remove(key); cache.remove(key + '_cooldown');
    return fail_('Email belum dapat dikirim. Pastikan izin MailApp sudah diberikan dan kuota email tersedia.');
  }
}

function consumeEmailOtp_(role, email, otp) {
  const key = 'MYANJEM_V4_OTP_' + role + '_' + String(email || '').trim().toLowerCase();
  const cache = CacheService.getScriptCache();
  const raw = cache.get(key);
  if (!raw) return false;
  const state = JSON.parse(raw);
  const remainingMs = Number(state.expiresAt || 0) - Date.now();
  if (!Number.isFinite(remainingMs) || remainingMs <= 0 || Number(state.attempts || 0) >= 5) {
    cache.remove(key);
    cache.remove(key + '_cooldown');
    return false;
  }
  const valid = hashPassword_(String(otp || ''), state.salt) === String(state.hash || '');
  if (!valid) {
    state.attempts = Number(state.attempts || 0) + 1;
    cache.put(key, JSON.stringify(state), Math.max(1, Math.ceil(remainingMs / 1000)));
    return false;
  }
  cache.remove(key);
  cache.remove(key + '_cooldown');
  return true;
}

/* ------------------------------ PASSENGER ACCOUNTS ------------------------------ */

function safeRider_(r) {
  if (!r) return null;
  return {
    riderId: String(r.riderId || ''),
    name: String(r.name || ''),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    status: String(r.status || 'ACTIVE'),
    createdAt: serial_(r.createdAt)
  };
}

function registerRider_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const name = clean_(p.name, 90);
    const phone = phone_(p.phone);
    const email = clean_(String(p.email || '').toLowerCase(), 120);
    const password = String(p.password || '');
    if (name.length < 2) return fail_('Nama lengkap minimal 2 karakter.');
    if (!/^0[0-9]{8,14}$/.test(phone)) return fail_('Nomor telepon harus memakai format 08xxxxxxxxxx.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail_('Email wajib diisi dengan alamat yang valid.');
    if (password.length < 8) return fail_('Kata sandi minimal 8 karakter.');
    if (records_(TABLES.RIDERS).some(r => String(r.phone) === phone || String(r.email || '').toLowerCase() === email)) return fail_('Nomor telepon atau email sudah terdaftar. Silakan masuk.');
    if (!consumeEmailOtp_('rider', email, p.emailOtp)) return fail_('Kode verifikasi email salah atau kedaluwarsa. Kirim kode baru.');
    const salt = Utilities.getUuid();
    const rider = {
      riderId: randomId_('RDR'), name: name, phone: phone, email: email,
      passwordSalt: salt, passwordHash: hashPassword_(password, salt),
      status: 'ACTIVE', createdAt: now_(), lastLoginAt: now_(), emailVerified: true
    };
    append_(TABLES.RIDERS, rider);
    const welcomeEmailSent = sendWelcomeEmail_('rider', rider);
    if (welcomeEmailSent) {
      const savedRider = find_(TABLES.RIDERS, 'riderId', rider.riderId);
      if (savedRider) update_(TABLES.RIDERS, savedRider._row, { welcomeEmailSentAt: now_() });
    }
    const token = createSession_('rider', rider.riderId);
    return ok_({ token: token, rider: safeRider_(rider), welcomeEmailSent: welcomeEmailSent });
  } finally {
    lock.releaseLock();
  }
}

function riderLogin_(p) {
  const phone = phone_(p.phone);
  const password = String(p.password || '');
  if (phone.length < 9 || !password) return fail_('Masukkan nomor telepon dan kata sandi.');
  const rider = find_(TABLES.RIDERS, 'phone', phone);
  if (!rider || hashPassword_(password, rider.passwordSalt) !== String(rider.passwordHash)) return fail_('Nomor telepon atau kata sandi salah.');
  if (String(rider.status) !== 'ACTIVE') return fail_('Akun penumpang sedang dinonaktifkan. Hubungi bantuan MyAnjem.');
  update_(TABLES.RIDERS, rider._row, { lastLoginAt: now_() });
  const token = createSession_('rider', rider.riderId);
  return ok_({ token: token, rider: safeRider_(rider) });
}

function riderMe_(p) {
  const s = session_(p.token, 'rider');
  const rider = find_(TABLES.RIDERS, 'riderId', s.userId);
  if (!rider || String(rider.status) !== 'ACTIVE') throw new Error('Akun penumpang tidak aktif.');
  const links = records_(TABLES.RIDER_ORDERS).filter(x => String(x.riderId) === String(rider.riderId));
  const allOrders = links.map(x => find_(TABLES.ORDERS, 'orderId', x.orderId)).filter(Boolean)
    .sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const orders = allOrders.slice(0, 50).map(safeOrder_);
  const totalSpent = allOrders.reduce((sum, o) => {
    const paid = o.paymentStatus === 'PAID' || o.paymentStatus === 'PAID_CASH' || (o.paymentMethod === 'CASH' && o.orderStatus === 'COMPLETED');
    return sum + (paid ? number_(o.fare, 0) : 0);
  }, 0);
  return ok_({ rider: safeRider_(rider), orders: orders, totalSpent: totalSpent, totalTrips: allOrders.length });
}

function riderUpdate_(p) {
  const s = session_(p.token, 'rider');
  const rider = find_(TABLES.RIDERS, 'riderId', s.userId);
  if (!rider || rider.status !== 'ACTIVE') return fail_('Akun penumpang tidak aktif.');
  const patch = {};
  const name = p.name === undefined ? rider.name : clean_(p.name, 90);
  const phone = p.phone === undefined ? phone_(rider.phone) : phone_(p.phone);
  const email = p.email === undefined ? String(rider.email || '').toLowerCase() : clean_(String(p.email || '').toLowerCase(), 120);
  if (name.length < 2) return fail_('Nama minimal 2 karakter.');
  if (!/^0[0-9]{8,14}$/.test(phone)) return fail_('Nomor telepon harus memakai format 08xxxxxxxxxx.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail_('Email tidak valid.');
  const duplicate = records_(TABLES.RIDERS).find(x => x.riderId !== rider.riderId && (phone_(x.phone) === phone || String(x.email || '').toLowerCase() === email));
  if (duplicate) return fail_('Nomor telepon atau email sudah digunakan akun lain.');
  const emailChanged = email !== String(rider.email || '').toLowerCase();
  patch.name = name; patch.phone = phone; patch.email = email;
  if (p.newPassword !== undefined && String(p.newPassword)) {
    if (String(p.newPassword).length < 8) return fail_('Kata sandi baru minimal 8 karakter.');
    if (hashPassword_(String(p.currentPassword || ''), rider.passwordSalt) !== String(rider.passwordHash)) return fail_('Kata sandi saat ini tidak cocok.');
    const salt = Utilities.getUuid();
    patch.passwordSalt = salt; patch.passwordHash = hashPassword_(String(p.newPassword), salt); patch.passwordResetAt = now_();
  }
  if (emailChanged && !consumeEmailOtp_('rider', email, p.emailOtp)) return fail_('Verifikasi email baru salah atau kedaluwarsa.');
  update_(TABLES.RIDERS, rider._row, patch);
  return ok_({ rider: safeRider_(find_(TABLES.RIDERS, 'riderId', rider.riderId)) });
}

function normalizeEmail_(value) {
  return String(value == null ? '' : value).trim().toLowerCase();
}

function forgotPassword_(p) {
  // Password recovery is available for passengers, drivers, and MyBakul sellers.
  const role = String(p && p.role || 'rider').trim().toLowerCase();
  const email = normalizeEmail_(p && p.email);
  const genericMessage = 'Jika email tersebut terdaftar pada akun MyAnjem, instruksi pemulihan akan dikirim. Periksa Inbox, Spam, dan Promosi.';

  if (!['rider', 'driver', 'seller'].includes(role) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 120) {
    return fail_('Masukkan email akun yang valid.');
  }

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const cache = CacheService.getScriptCache();
    const throttleKey = 'MYANJEM_RESET_' + role + '_' + hashPassword_(email, 'reset');
    if (cache.get(throttleKey)) return fail_('Permintaan reset baru saja dilakukan. Coba lagi beberapa menit.');

    // Check the mail service before account lookup so service/quota errors do not
    // reveal whether an email address belongs to an account.
    let remainingQuota;
    try {
      remainingQuota = MailApp.getRemainingDailyQuota();
    } catch (mailAuthError) {
      console.error('Password reset mail service unavailable: ' + String(mailAuthError && mailAuthError.name || 'MailServiceError'));
      return fail_('Layanan email MyAnjem belum siap. Admin perlu menjalankan authorizeMyAnjemServices() dari Apps Script.');
    }
    if (Number(remainingQuota) < 1) return fail_('Kuota pengiriman email MyAnjem hari ini sudah habis. Coba lagi besok.');

    const table = role === 'driver' ? TABLES.DRIVERS : role === 'seller' ? TABLES.SELLERS : TABLES.RIDERS;
    const account = records_(table).find(row => normalizeEmail_(row.email) === email);
    cache.put(throttleKey, '1', 300);
    if (!account) {
      console.warn('Password reset request received without a matching account; role=' + role + '.');
      return ok_({ accepted: true, message: genericMessage });
    }

    const tempPassword = Utilities.getUuid().replace(/-/g, '').slice(0, 12) + 'Aa9!' + Utilities.getUuid().replace(/-/g, '').slice(0, 12);
    const newSalt = Utilities.getUuid();
    const oldState = {
      passwordSalt: account.passwordSalt || '',
      passwordHash: account.passwordHash || '',
      passwordResetAt: account.passwordResetAt || ''
    };
    update_(table, account._row, {
      passwordSalt: newSalt,
      passwordHash: hashPassword_(tempPassword, newSalt),
      passwordResetAt: now_()
    });

    try {
      const body =
        'Kami menerima permintaan pemulihan akun MyAnjem.\n\n' +
        'Kata sandi sementara Anda: ' + tempPassword + '\n\n' +
        'Masuk melalui halaman Akun MyAnjem, buka Edit profil, lalu ganti kata sandi sementara ini dengan kata sandi baru. ' +
        'Jangan bagikan kata sandi kepada siapa pun.\n\n' +
        'Jika Anda tidak meminta pemulihan ini, segera hubungi tim MyAnjem.';
      const htmlBody =
        '<div style="font-family:Arial,sans-serif;max-width:520px;margin:24px auto;padding:24px;color:#29232b">' +
          '<h2 style="color:#c92d75">Pemulihan akun MyAnjem</h2>' +
          '<p>Kami menerima permintaan pemulihan akun Anda.</p>' +
          '<p style="padding:16px;background:#fff0f6;border-radius:10px;font-size:20px;letter-spacing:1px;text-align:center"><strong>' + tempPassword + '</strong></p>' +
          '<p>Masuk melalui halaman Akun MyAnjem, buka <strong>Edit profil</strong>, lalu ganti kata sandi sementara ini dengan kata sandi baru.</p>' +
          '<p>Jangan bagikan kata sandi ini kepada siapa pun.</p>' +
          '<p style="font-size:12px;color:#777">Abaikan email ini jika Anda tidak meminta pemulihan akun.</p>' +
        '</div>';
      MailApp.sendEmail({ to: email, subject: 'Pemulihan akun MyAnjem — kata sandi sementara', body: body, htmlBody: htmlBody, name: 'MyAnjem' });
    } catch (sendError) {
      try { update_(table, account._row, oldState); }
      catch (rollbackError) { console.error('CRITICAL: failed to roll back password after mail failure: ' + String(rollbackError && rollbackError.name || 'RollbackError')); }
      console.error('Password reset email dispatch failed for role=' + role + ': ' + String(sendError && sendError.name || 'MailSendError'));
      // The same neutral response is used to prevent account enumeration.
      return ok_({ accepted: true, message: genericMessage });
    }
    return ok_({ accepted: true, message: genericMessage });
  } finally {
    lock.releaseLock();
  }
}

function rateDriver_(p) {
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const order = find_(TABLES.ORDERS, 'orderId', clean_(p.orderId, 40));
    if (!order) return fail_('Perjalanan tidak ditemukan.');
    if (order.orderStatus !== 'COMPLETED') return fail_('Penilaian hanya tersedia setelah perjalanan selesai.');
    const ratingRaw = Number(p.rating);
    if (!Number.isFinite(ratingRaw) || ratingRaw < 1 || ratingRaw > 5) return fail_('Pilih nilai bintang 1 sampai 5.');
    const rating = Math.round(ratingRaw);
    if (order.rating) return fail_('Perjalanan ini sudah diberi penilaian.');
    if (p.token) {
      const session = session_(p.token, 'rider');
      const rider = find_(TABLES.RIDERS, 'riderId', session.userId);
      const link = records_(TABLES.RIDER_ORDERS).some(x => x.orderId === order.orderId && x.riderId === session.userId);
      if (!rider || !link) return fail_('Perjalanan tidak terhubung dengan akun ini.');
    } else if (phone_(p.phone) !== phone_(order.riderPhone)) return fail_('Nomor telepon tidak cocok dengan pesanan.');
    if (!order.driverId) return fail_('Driver perjalanan tidak ditemukan.');
    const driver = find_(TABLES.DRIVERS, 'driverId', order.driverId);
    if (!driver) return fail_('Akun driver tidak ditemukan.');
    const comment = clean_(p.comment || '', 300);
    update_(TABLES.ORDERS, order._row, { rating: rating, ratingComment: comment, ratedAt: now_() });
    const allRated = records_(TABLES.ORDERS).filter(x => String(x.driverId) === String(driver.driverId) && number_(x.rating, 0) > 0);
    const count = allRated.length;
    const average = count ? allRated.reduce((sum,x) => sum + number_(x.rating, 0), 0) / count : 5;
    update_(TABLES.DRIVERS, driver._row, { rating: Math.round(average * 10) / 10, ratingCount: count });
    addEvent_(order.orderId, 'CUSTOMER', order.riderPhone, 'RATED', 'Penumpang memberikan penilaian ' + rating + '/5');
    return ok_({ rating: rating, driverRating: Math.round(average * 10) / 10, ratingCount: count });
  } finally { lock.releaseLock(); }
}

function submitSupportReport_(p) {
  const type = clean_(p.reportType || 'GENERAL', 40).toUpperCase();
  const allowed = ['CUSTOMER_SERVICE','HARASSMENT','VIOLENCE','SAFETY','PAYMENT','OTHER'];
  if (!allowed.includes(type)) return fail_('Jenis laporan tidak valid.');
  const details = clean_(p.details || '', 2000);
  if (details.length < 15) return fail_('Ceritakan kejadian atau kendala minimal 15 karakter.');
  const reporterPhone = p.reporterPhone ? phone_(p.reporterPhone) : '';
  if (reporterPhone && !/^0[0-9]{8,14}$/.test(reporterPhone)) return fail_('Nomor pelapor gunakan format 08xxxxxxxxxx.');
  const id = randomId_('RPT');
  append_(TABLES.REPORTS, {
    reportId: id, reportType: type, orderId: clean_(p.orderId || '', 40),
    reporterName: clean_(p.reporterName || '', 90), reporterPhone: reporterPhone,
    details: details, status: 'NEW', createdAt: now_(), adminNote: ''
  });
  const supportEmail = publicSettings_().supportEmail;
  if (supportEmail) {
    try { MailApp.sendEmail({to:supportEmail,subject:'Laporan MyAnjem baru: '+type,body:'Kode laporan: '+id+'\nJenis: '+type+'\nPesanan: '+clean_(p.orderId||'',40)+'\nPelapor: '+clean_(p.reporterName||'',90)+'\nTelepon: '+(reporterPhone||'—')+'\n\n'+details}); }
    catch (mailError) { console.error('Notifikasi email laporan gagal: '+mailError); }
  }
  return ok_({ reportId: id, status: 'NEW', message: 'Laporan diterima. Simpan kode laporan ini: ' + id });
}

/* ------------------------------ PUBLIC INVOICE ------------------------------ */

/**
 * Invoice melalui token unik.
 * Tetap kompatibel dengan link invoice versi sebelumnya.
 */
function publicInvoice_(p) {
  const token = clean_(p.token || '', 80);

  if (token.length < 20) {
    return fail_('Token invoice tidak valid.');
  }

  const order = find_(TABLES.ORDERS, 'invoiceToken', token);

  if (!order) {
    return fail_('Invoice tidak ditemukan atau token tidak valid.');
  }

  return publicInvoiceData_(order);
}

/**
 * Invoice melalui verifikasi ID pesanan + nomor telepon.
 * Action API: publicInvoiceByOrderPhone
 */
function publicInvoiceByOrderPhone_(p) {
  const orderId = clean_(p.orderId || '', 40);
  const phone = phone_(p.phone || '');

  if (!orderId || !phone) {
    return fail_('Masukkan ID pesanan dan nomor telepon.');
  }

  if (!/^0[0-9]{8,14}$/.test(phone)) {
    return fail_('Format nomor telepon tidak valid.');
  }

  const order = find_(TABLES.ORDERS, 'orderId', orderId);

  // Pesan generik agar tidak membocorkan keberadaan data pesanan.
  if (!order || phone_(order.riderPhone) !== phone) {
    return fail_('Invoice tidak ditemukan atau data verifikasi tidak cocok.');
  }

  return publicInvoiceData_(order);
}

/**
 * Membuat data invoice publik yang aman untuk frontend.
 * Nomor telepon dimasking dan data sensitif internal tidak dikirim.
 */
function publicInvoiceData_(order) {
  if (!order) {
    return fail_('Invoice tidak ditemukan.');
  }

  const driver = order.driverId
    ? find_(TABLES.DRIVERS, 'driverId', order.driverId)
    : null;

  const link = records_(TABLES.RIDER_ORDERS)
    .find(x => String(x.orderId) === String(order.orderId));

  const rider = link
    ? find_(TABLES.RIDERS, 'riderId', link.riderId)
    : null;

  const phone = phone_(order.riderPhone || '');

  const maskedPhone = phone.length > 5
    ? phone.slice(0, 3) + '****' + phone.slice(-2)
    : '—';

  const publicOrder = safeOrder_(order);

  // Hindari mengirim nomor telepon lengkap pada data invoice publik.
  publicOrder.riderPhone = maskedPhone;

  // Jangan expose ID akun rider yang sebenarnya.
  publicOrder.riderId = rider ? 'RIDER-VERIFIED' : 'GUEST';

  const publicEvents = records_(TABLES.EVENTS)
    .filter(x => String(x.orderId) === String(order.orderId))
    .sort((a, b) => String(a.createdAt).localeCompare(String(b.createdAt)))
    .slice(-30)
    .map(x => ({
      eventType: x.eventType,
      message: x.message,
      createdAt: x.createdAt
    }));

  return ok_({
    order: publicOrder,

    rider: {
      riderId: rider ? 'RIDER-VERIFIED' : 'GUEST',
      name: String(order.riderName || ''),
      phone: maskedPhone
    },

    driver: driver
      ? {
          driverId: String(driver.driverId || ''),
          name: String(driver.name || ''),
          vehicle: String(driver.vehicleBrand || driver.vehicleType || ''),
          plate: String(driver.plate || '')
        }
      : null,

    events: publicEvents,
    verified: true
  });
}

/* ------------------------------ DRIVER ------------------------------ */

/**
 * Verify Cloudflare Turnstile token server-side. Never trust the browser widget alone.
 * Script Properties required: MYANJEM_TURNSTILE_SECRET.
 */
function verifyTurnstileToken_(token, expectedAction) {
  const secret = String(PropertiesService.getScriptProperties().getProperty('MYANJEM_TURNSTILE_SECRET') || '').trim();
  const responseToken = String(token || '').trim();
  if (!secret) throw new Error('Verifikasi keamanan belum dikonfigurasi. Admin perlu mengatur MYANJEM_TURNSTILE_SECRET pada Script Properties.');
  if (!responseToken || responseToken.length > 2048) throw new Error('Selesaikan verifikasi keamanan terlebih dahulu.');

  let response;
  try {
    response = UrlFetchApp.fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'post',
      payload: {
        secret: secret,
        response: responseToken,
        idempotency_key: Utilities.getUuid()
      },
      muteHttpExceptions: true
    });
  } catch (error) {
    console.error('Turnstile Siteverify transport error: ' + error);
    throw new Error('Layanan verifikasi sedang tidak tersedia. Coba lagi beberapa saat.');
  }

  if (response.getResponseCode() !== 200) {
    console.error('Turnstile Siteverify HTTP ' + response.getResponseCode());
    throw new Error('Layanan verifikasi sedang tidak tersedia. Coba lagi beberapa saat.');
  }

  let result;
  try { result = JSON.parse(response.getContentText() || '{}'); }
  catch (error) { throw new Error('Respons verifikasi tidak valid. Silakan ulangi.'); }

  if (result.success !== true) {
    console.warn('Turnstile rejected token: ' + JSON.stringify(result['error-codes'] || []));
    throw new Error('Verifikasi keamanan gagal atau kedaluwarsa. Silakan ulangi verifikasi.');
  }

  const hostname = String(result.hostname || '').toLowerCase();
  const allowedHostnames = ['www.myanjem.my.id', 'myanjem.my.id', 'apps.myanjem.my.id'];
  if (!allowedHostnames.includes(hostname)) throw new Error('Domain verifikasi tidak cocok. Muat ulang halaman dari domain resmi MyAnjem.');
  if (String(result.action || '') !== String(expectedAction || '')) throw new Error('Tujuan verifikasi tidak cocok. Silakan ulangi.');
  return true;
}

function registerDriver_(p) {
  verifyTurnstileToken_(p.turnstileToken, 'driver_register');
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    const firstName = clean_(p.firstName || '', 50);
    const lastName = clean_(p.lastName || '', 50);
    const name = clean_((firstName + ' ' + lastName).trim() || p.name, 100);
    const phone = phone_(p.phone), email = clean_(String(p.email || '').toLowerCase(), 120);
    const password = String(p.password || ''), plate = clean_(p.plate, 20).toUpperCase();
    const gender = ['Laki-laki','Perempuan','Lainnya'].includes(String(p.gender || '')) ? String(p.gender) : '';
    const isStudent = String(p.isStudent).toLowerCase() === 'true';
    const university = isStudent ? clean_(p.university || '', 120) : '';
    const universityOther = isStudent && university === '__OTHER__' ? clean_(p.universityOther || '', 120) : '';
    if (!firstName || firstName.length < 2 || !lastName || lastName.length < 1) return fail_('Nama depan dan nama belakang wajib diisi.');
    if (!gender) return fail_('Pilih gender terlebih dahulu.');
    if (isStudent && (!university || (university === '__OTHER__' && universityOther.length < 3))) return fail_('Pilih universitas atau isi nama universitas secara mandiri.');
    if (!/^0[0-9]{8,14}$/.test(phone)) return fail_('Nomor telepon harus memakai format 08xxxxxxxxxx.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail_('Email wajib diisi dengan alamat yang valid.');
    if (password.length < 8) return fail_('Kata sandi minimal 8 karakter.');
    if (plate.length < 3) return fail_('Nomor polisi kendaraan wajib diisi.');
    if (records_(TABLES.DRIVERS).some(d => String(d.phone) === phone || String(d.email || '').toLowerCase() === email)) return fail_('Nomor telepon atau email sudah terdaftar.');
    if (!consumeEmailOtp_('driver', email, p.emailOtp)) return fail_('Kode verifikasi email salah atau kedaluwarsa. Kirim kode baru.');
    const doc = p.identityDocument || {};
    if (!doc.base64 || !doc.mimeType || !doc.fileName) return fail_('Unggah KTP atau KTM untuk verifikasi identitas.');
    const photo = p.profilePhoto || {};
    if (!photo.base64 || !photo.mimeType || !photo.fileName) return fail_('Foto profil driver wajib diunggah.');
    const storedDoc = saveDriverDocument_(doc);
    const storedPhoto = saveDriverProfilePhoto_(photo);
    const salt = Utilities.getUuid(), settings = publicSettings_();
    const isCar = p.vehicleType === 'Mobil';
    const d = {
      driverId: randomId_('DRV'), name: name, phone: phone, email: email,
      vehicleType: isCar ? 'Mobil' : 'Motor', vehicleBrand: clean_(p.vehicleBrand, 60), plate: plate, region: clean_(p.region, 100),
      passwordSalt: salt, passwordHash: hashPassword_(password, salt), status: 'PENDING', online: false,
      baseFare: isCar ? settings.defaultBaseFare : Math.max(0, number_(p.baseFare, settings.defaultBaseFare)),
      farePerKm: isCar ? settings.defaultFarePerKm : Math.max(0, number_(p.farePerKm, settings.defaultFarePerKm)),
      carBaseFare: Math.max(0, number_(p.carBaseFare, settings.defaultCarBaseFare1)),
      carFarePerKm: Math.max(0, number_(p.carFarePerKm, settings.defaultCarFarePerKm)),
      carFareIncludedKm: Math.max(0, number_(p.carFareIncludedKm, settings.carFareIncludedKm)),
      rating: 5, ratingCount: 0, balance: 0, lat: '', lng: '', lastLocationAt: '',
      createdAt: now_(), approvedAt: '', lastLoginAt: '', emailVerified: true,
      identityDocType: doc.documentType === 'KTM' ? 'KTM' : 'KTP', identityDocFileId: storedDoc.fileId, identityDocFileName: storedDoc.fileName,
      profilePhotoFileId: storedPhoto.fileId, profilePhotoUrl: storedPhoto.url,
      firstName: firstName, lastName: lastName, gender: gender, isStudent: isStudent, university: university, universityOther: universityOther,
      payoutMethod: '', payoutDetails: '', payoutUpdatedAt: ''
    };
    append_(TABLES.DRIVERS, d);
    return ok_({ driverId: d.driverId, status: d.status, message: 'Pendaftaran berhasil. Akun menunggu pemeriksaan foto dan dokumen identitas.' });
  } finally {
    lock.releaseLock();
  }
}

function saveDriverProfilePhoto_(photo) {
  const mimeType = String(photo.mimeType || '').toLowerCase();
  if (!['image/jpeg','image/png','image/webp'].includes(mimeType)) throw new Error('Foto profil harus JPG, PNG, atau WEBP.');
  const encoded = String(photo.base64 || '').replace(/^data:[^,]+,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (!encoded || encoded.length > Math.ceil(MAX_PROFILE_PHOTO_BYTES / 3) * 4 + 16) throw new Error('Ukuran foto profil maksimal 1,5 MB.');
  const bytes = Utilities.base64Decode(encoded);
  if (!bytes.length || bytes.length > MAX_PROFILE_PHOTO_BYTES) throw new Error('Ukuran foto profil maksimal 1,5 MB.');
  const sig = bytes.slice(0, 12).map(b => (b + 256) % 256);
  const valid = (mimeType === 'image/jpeg' && sig[0] === 0xFF && sig[1] === 0xD8 && sig[2] === 0xFF) ||
    (mimeType === 'image/png' && sig.slice(0,8).join(',') === '137,80,78,71,13,10,26,10') ||
    (mimeType === 'image/webp' && sig.slice(0,4).join(',') === '82,73,70,70' && sig.slice(8,12).join(',') === '87,69,66,80');
  if (!valid) throw new Error('Isi gambar tidak sesuai dengan format foto yang dipilih.');
  const name = clean_(photo.fileName || 'foto-driver', 70).replace(/[\\/:*?"<>|]/g, '_');
  const blob = Utilities.newBlob(bytes, mimeType, 'MyAnjem-Profile-' + Date.now() + '-' + name);
  const props = PropertiesService.getScriptProperties();
  let folder = null;
  const folderId = props.getProperty('MYANJEM_DRIVER_PHOTO_FOLDER_ID');
  if (folderId) { try { folder = DriveApp.getFolderById(folderId); } catch (e) {} }
  if (!folder) { folder = DriveApp.createFolder('MyAnjem - Foto Profil Driver'); props.setProperty('MYANJEM_DRIVER_PHOTO_FOLDER_ID', folder.getId()); }
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { fileId: file.getId(), url: '/api/driver-photo?id=' + encodeURIComponent(file.getId()) };
}

function saveDriverDocument_(doc) {
  const mimeType = String(doc.mimeType || '').toLowerCase();
  if (!['image/jpeg','image/png','application/pdf'].includes(mimeType)) throw new Error('Dokumen harus berformat JPG, PNG, atau PDF.');
  const encoded = String(doc.base64 || '').replace(/^data:[^,]+,/, '').replace(/[^A-Za-z0-9+/=]/g, '');
  if (encoded.length > Math.ceil(MAX_ID_DOCUMENT_BYTES / 3) * 4 + 16) throw new Error('Ukuran dokumen maksimal 2 MB.');
  const bytes = Utilities.base64Decode(encoded);
  if (!bytes.length || bytes.length > MAX_ID_DOCUMENT_BYTES) throw new Error('Ukuran dokumen maksimal 2 MB.');
  // Do not trust the browser-supplied MIME type alone; verify the file signature.
  const signature = bytes.slice(0, 8).map(function(b) { return (b + 256) % 256; });
  const isJpeg = signature[0] === 0xFF && signature[1] === 0xD8 && signature[2] === 0xFF;
  const isPng = signature.join(',') === '137,80,78,71,13,10,26,10';
  const isPdf = signature[0] === 0x25 && signature[1] === 0x50 && signature[2] === 0x44 && signature[3] === 0x46;
  if ((mimeType === 'image/jpeg' && !isJpeg) || (mimeType === 'image/png' && !isPng) || (mimeType === 'application/pdf' && !isPdf)) {
    throw new Error('Isi file tidak sesuai dengan format dokumen yang dipilih. Pilih ulang JPG, PNG, atau PDF yang valid.');
  }
  const cleanName = clean_(doc.fileName || 'identitas', 80).replace(/[\\/:*?"<>|]/g, '_');
  const blob = Utilities.newBlob(bytes, mimeType, 'MyAnjem-' + Date.now() + '-' + cleanName);
  const props = PropertiesService.getScriptProperties();
  let folderId = props.getProperty('MYANJEM_DRIVER_DOC_FOLDER_ID');
  let folder;
  if (folderId) { try { folder = DriveApp.getFolderById(folderId); } catch (e) { folder = null; } }
  if (!folder) { folder = DriveApp.createFolder('MyAnjem - Dokumen Identitas Driver'); props.setProperty('MYANJEM_DRIVER_DOC_FOLDER_ID', folder.getId()); }
  const file = folder.createFile(blob);
  return { fileId: file.getId(), fileName: cleanName };
}


function driverLogin_(p) {
  const inputPhone = phone_(p.phone);
  const inputPassword = String(p.password == null ? '' : p.password);

  if (!inputPhone || !inputPassword) {
    return fail_('Nomor telepon dan kata sandi wajib diisi.');
  }

  const drivers = records_(TABLES.DRIVERS);

  // Normalisasi nomor telepon dari input dan Spreadsheet.
  const d = drivers.find(function(driver) {
    return phone_(driver.phone) === inputPhone;
  });

  if (!d) {
    return fail_('Nomor telepon atau kata sandi salah.');
  }

  const salt = String(d.passwordSalt == null ? '' : d.passwordSalt).trim();
  const storedHash = String(d.passwordHash == null ? '' : d.passwordHash).trim();

  if (!salt || !storedHash) {
    console.error('Driver memiliki data autentikasi yang tidak lengkap: ' + d.driverId);
    return fail_('Data keamanan akun bermasalah. Hubungi admin MyAnjem.');
  }

  const calculatedHash = hashPassword_(inputPassword, salt);

  // Verifikasi password tanpa melewati autentikasi.
  if (calculatedHash !== storedHash) {
    return fail_('Nomor telepon atau kata sandi salah.');
  }

  if (d.status === 'REJECTED' || d.status === 'SUSPENDED') {
    return fail_('Akun driver belum dapat digunakan. Hubungi admin MyAnjem.');
  }

  if (d.status !== 'APPROVED') {
    return fail_('Akun driver masih menunggu persetujuan admin.');
  }

  const token = createSession_('driver', d.driverId);

  update_(TABLES.DRIVERS, d._row, {
    lastLoginAt: now_()
  });

  return ok_({
    token: token,
    driver: safeDriver_(d)
  });
}


function driverMe_(p) {
  const session = session_(p.token, 'driver');
  const driver = find_(TABLES.DRIVERS, 'driverId', session.userId);
  if (!driver) return fail_('Akun driver tidak ditemukan.');
  return ok_({ driver: safeDriver_(driver) });
}

function publicDrivers_() {
  const allDrivers = records_(TABLES.DRIVERS);
  const activeOrders = records_(TABLES.ORDERS).filter(o => ['ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus) && o.driverId);
  const activeDeliveries = records_(TABLES.BAKUL_ORDERS).filter(o => ['ACCEPTED','PICKED_UP'].includes(o.orderStatus) && o.driverId);
  const busyIds = new Set(activeOrders.concat(activeDeliveries).map(o => String(o.driverId)));
  const approved = allDrivers.filter(d => d.status === 'APPROVED');
  const online = approved.filter(d => String(d.online).toLowerCase() === 'true');
  const available = online.filter(d => !busyIds.has(String(d.driverId)));
  const drivers = online.map(d => Object.assign(publicDriver_(d), { busy: busyIds.has(String(d.driverId)) }));
  const countType = (list, type) => list.filter(d => String(d.vehicleType || 'Motor') === type).length;
  return ok_({ drivers: drivers, availability: {
    onlineDrivers: online.length,
    busyDrivers: online.filter(d => busyIds.has(String(d.driverId))).length,
    availableDrivers: available.length,
    verifiedVehicles: { Motor: countType(approved, 'Motor'), Mobil: countType(approved, 'Mobil') },
    onlineVehicles: { Motor: countType(online, 'Motor'), Mobil: countType(online, 'Mobil') },
    availableVehicles: { Motor: countType(available, 'Motor'), Mobil: countType(available, 'Mobil') }
  } });
}

function driverDashboard_(p) {
  expireUnassignedOrders_();
  const s = session_(p.token, 'driver');
  const d = find_(TABLES.DRIVERS, 'driverId', s.userId);
  if (!d) return fail_('Akun driver tidak ditemukan.');
  const allOrders = records_(TABLES.ORDERS);
  const declinedIds = new Set(records_(TABLES.EVENTS).filter(e => e.eventType === 'DRIVER_DECLINED' && String(e.actorId) === String(d.driverId)).map(e => String(e.orderId)));
  const assigned = allOrders.filter(o => String(o.driverId) === String(d.driverId));
  const activeTrips = assigned.filter(o => ['ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus));
  const allBakulOrders = records_(TABLES.BAKUL_ORDERS);
  const assignedDeliveries = allBakulOrders.filter(o => String(o.driverId) === String(d.driverId));
  const activeDeliveries = assignedDeliveries.filter(o => ['ACCEPTED','PICKED_UP'].includes(o.orderStatus));
  const canReceive = d.status === 'APPROVED' && String(d.online) === 'true' && activeTrips.length === 0 && activeDeliveries.length === 0;
  const broadcast = canReceive
    ? allOrders.filter(o => {
        if (o.orderStatus !== 'REQUESTED' || String(o.driverId || '') || declinedIds.has(String(o.orderId))) return false;
        if (String(o.vehicleType || 'Motor') !== String(d.vehicleType || 'Motor')) return false;
        if (String(o.bookingMode || '') === 'SCHEDULED' && o.scheduleAt) {
          const scheduledMs = new Date(o.scheduleAt).getTime();
          // Driver dispatch opens 15 minutes before the agreed pickup time.
          if (Number.isFinite(scheduledMs) && scheduledMs > Date.now() + 15 * 60 * 1000) return false;
        }
        return true;
      })
    : [];
  const bakulDeclinedIds = new Set(records_(TABLES.BAKUL_EVENTS).filter(e => e.eventType === 'DRIVER_DECLINED' && String(e.actorId) === String(d.driverId)).map(e => String(e.orderId)));
  const deliveryBroadcast = canReceive && String(d.vehicleType || '') === 'Motor'
    ? allBakulOrders.filter(o => o.orderStatus === 'READY' && !String(o.driverId || '') && !bakulDeclinedIds.has(String(o.orderId)))
    : [];
  const orders = assigned.concat(broadcast).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 120);
  const deliveryOrders = assignedDeliveries.concat(deliveryBroadcast).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 100).map(safeBakulDriverOrder_);
  const completed = assigned.filter(o => o.orderStatus === 'COMPLETED');
  const settledDeliveries = assignedDeliveries.filter(o => o.orderStatus === 'DELIVERED' && o.driverFeeSettlement === 'PAID_DIRECT');
  return ok_({
    driver: safeDriver_(d), orders: orders.map(safeOrder_), deliveryOrders: deliveryOrders,
    withdrawals: records_(TABLES.WITHDRAWALS).filter(w => String(w.driverId) === String(d.driverId)).sort((a,b) => String(b.requestedAt).localeCompare(String(a.requestedAt))).slice(0, 30),
    stats: { total: completed.length + assignedDeliveries.filter(o => o.orderStatus === 'DELIVERED').length, active: activeTrips.length + activeDeliveries.length, openRequests: broadcast.length + deliveryBroadcast.length,
      earnings: completed.reduce((sum,o) => sum + number_(o.fare,0), 0) + settledDeliveries.reduce((sum,o) => sum + number_(o.shippingFee,0), 0) }
  });
}

function driverUpdate_(p) {
  const s = session_(p.token, 'driver');
  const d = find_(TABLES.DRIVERS, 'driverId', s.userId);
  if (!d) return fail_('Akun driver tidak ditemukan.');
  const patch = {};
  if (p.online !== undefined) {
    if (d.status !== 'APPROVED' && p.online) return fail_('Akun harus disetujui admin sebelum bisa online.');
    if (p.online === false) {
      const activeTrip = records_(TABLES.ORDERS).some(o => String(o.driverId) === String(d.driverId) && ['ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus));
      const activeDelivery = records_(TABLES.BAKUL_ORDERS).some(o => String(o.driverId) === String(d.driverId) && ['ACCEPTED','PICKED_UP'].includes(o.orderStatus));
      if (activeTrip || activeDelivery) return fail_('Selesaikan atau lepaskan tugas aktif sebelum menonaktifkan status online.');
    }
    patch.online = Boolean(p.online);
  }
  if (p.baseFare !== undefined) { if (d.vehicleType === 'Mobil') return fail_('Tarif mobil diatur melalui kolom tarif mobil.'); const value = number_(p.baseFare, NaN); if (!isFinite(value) || value < 0 || value > 7000) return fail_('Tarif awal motor maksimal Rp7.000.'); patch.baseFare = value; }
  if (p.farePerKm !== undefined) { if (d.vehicleType === 'Mobil') return fail_('Tarif mobil diatur melalui kolom tarif mobil.'); const value = number_(p.farePerKm, NaN); if (!isFinite(value) || value < 0 || value > 2000) return fail_('Tarif tambahan motor maksimal Rp2.000 per km.'); patch.farePerKm = value; }
  if (p.carBaseFare !== undefined) { if (d.vehicleType !== 'Mobil') return fail_('Tarif mobil hanya tersedia untuk driver mobil.'); const value = number_(p.carBaseFare, NaN); if (!isFinite(value) || value < 0) return fail_('Tarif dasar mobil harus berupa angka nol atau lebih.'); patch.carBaseFare = value; }
  if (p.carFarePerKm !== undefined) { if (d.vehicleType !== 'Mobil') return fail_('Tarif mobil hanya tersedia untuk driver mobil.'); const value = number_(p.carFarePerKm, NaN); if (!isFinite(value) || value < 0) return fail_('Tarif per km mobil harus berupa angka nol atau lebih.'); patch.carFarePerKm = value; }
  if (p.carFareIncludedKm !== undefined) { if (d.vehicleType !== 'Mobil') return fail_('Tarif mobil hanya tersedia untuk driver mobil.'); const value = number_(p.carFareIncludedKm, NaN); if (!isFinite(value) || value < 0) return fail_('Jarak dasar tarif mobil harus berupa angka nol atau lebih.'); patch.carFareIncludedKm = value; }
  if (p.profilePhoto) { const photo = saveDriverProfilePhoto_(p.profilePhoto); patch.profilePhotoFileId = photo.fileId; patch.profilePhotoUrl = photo.url; }
  if (p.vehicleBrand !== undefined) patch.vehicleBrand = clean_(p.vehicleBrand, 60);
  if (p.plate !== undefined) patch.plate = clean_(p.plate, 20).toUpperCase();
  if (p.payoutMethod !== undefined) { const m = String(p.payoutMethod || ''); if (!['BANK','QRIS'].includes(m)) return fail_('Metode pencairan tidak valid.'); patch.payoutMethod = m; }
  if (p.payoutDetails !== undefined) { const v = clean_(p.payoutDetails, 220); if (v.length < 5) return fail_('Detail rekening atau QRIS belum lengkap.'); patch.payoutDetails = v; }
  if (p.name !== undefined) {
    const name = clean_(p.name, 90);
    if (name.length < 2) return fail_('Nama minimal 2 karakter.');
    patch.name = name;
    const nameParts = name.split(/\s+/).filter(Boolean);
    patch.firstName = nameParts.shift() || name;
    patch.lastName = nameParts.join(' ');
  }
  if (p.phone !== undefined) {
    const phone = phone_(p.phone);
    if (!/^0[0-9]{8,14}$/.test(phone)) return fail_('Nomor telepon harus memakai format 08xxxxxxxxxx.');
    if (records_(TABLES.DRIVERS).some(row => row.driverId !== d.driverId && phone_(row.phone) === phone)) return fail_('Nomor telepon sudah digunakan driver lain.');
    patch.phone = phone;
  }
  let emailChanged = false;
  let nextEmail = normalizeEmail_(d.email);
  if (p.email !== undefined) {
    nextEmail = normalizeEmail_(p.email);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(nextEmail) || nextEmail.length > 120) return fail_('Email tidak valid.');
    if (records_(TABLES.DRIVERS).some(row => row.driverId !== d.driverId && normalizeEmail_(row.email) === nextEmail)) return fail_('Email sudah digunakan driver lain.');
    emailChanged = nextEmail !== normalizeEmail_(d.email);
    patch.email = nextEmail;
  }
  if (p.newPassword !== undefined && String(p.newPassword)) {
    const password = String(p.newPassword);
    if (password.length < 8) return fail_('Kata sandi baru minimal 8 karakter.');
    if (hashPassword_(String(p.currentPassword || ''), d.passwordSalt) !== String(d.passwordHash)) return fail_('Kata sandi saat ini tidak cocok. Gunakan kata sandi sementara dari email jika baru melakukan pemulihan.');
    const salt = Utilities.getUuid();
    patch.passwordSalt = salt;
    patch.passwordHash = hashPassword_(password, salt);
    patch.passwordResetAt = now_();
  }
  if (emailChanged && !consumeEmailOtp_('driver', nextEmail, p.emailOtp)) return fail_('Kode verifikasi email salah atau kedaluwarsa.');
  if (p.payoutMethod !== undefined || p.payoutDetails !== undefined) patch.payoutUpdatedAt = now_();
  if (!Object.keys(patch).length) return fail_('Tidak ada perubahan yang disimpan.');
  update_(TABLES.DRIVERS, d._row, patch);
  return ok_({ driver: safeDriver_(find_(TABLES.DRIVERS, 'driverId', d.driverId)) });
}

function driverLocation_(p) {
  const s = session_(p.token, 'driver');
  const d = find_(TABLES.DRIVERS, 'driverId', s.userId);
  if (!d) return fail_('Akun driver tidak ditemukan.');
  if (String(d.online) !== 'true') return fail_('Aktifkan status online sebelum membagikan lokasi.');
  const lat = number_(p.lat, NaN), lng = number_(p.lng, NaN);
  if (!isFinite(lat) || !isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return fail_('Koordinat GPS tidak valid.');
  update_(TABLES.DRIVERS, d._row, { lat: lat, lng: lng, lastLocationAt: now_() });
  return ok_({ saved: true, at: now_() });
}

function driverAction_(p) {
  const s = session_(p.token, 'driver');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    let o = find_(TABLES.ORDERS, 'orderId', p.orderId);
    const d = find_(TABLES.DRIVERS, 'driverId', s.userId);
    if (o) o = cancelExpiredUnassignedOrder_(o, Date.now());
    if (!o || !d) return fail_('Pesanan atau akun driver tidak ditemukan.');
    const action = String(p.action || '');
    const unassignedBroadcast = o.orderStatus === 'REQUESTED' && !String(o.driverId || '');
    if (action !== 'accept' && action !== 'decline' && String(o.driverId) !== String(d.driverId)) return fail_('Pesanan ini bukan untuk akun Anda.');
    if ((action === 'accept' || action === 'decline') && !unassignedBroadcast && String(o.driverId) !== String(d.driverId)) return fail_('Pesanan sudah ditangani driver lain.');
    const patch = { updatedAt: now_() };
    const eventMessages = {
      accept: ['ACCEPTED','Driver menerima pesanan'],
      decline: ['DECLINED','Driver menolak pesanan'],
      arrive: ['ARRIVED','Driver tiba di titik jemput'],
      start: ['ON_TRIP','Perjalanan dimulai'],
      complete: ['COMPLETED','Perjalanan selesai'],
      cancel: ['CANCELLED','Driver membatalkan pesanan']
    };
    if (!eventMessages[action]) return fail_('Aksi perjalanan tidak valid.');
    if (action === 'accept') {
      if (o.orderStatus !== 'REQUESTED') return fail_('Pesanan sudah diproses atau tidak lagi tersedia.');
      if (String(o.vehicleType || 'Motor') !== String(d.vehicleType || 'Motor')) return fail_('Jenis kendaraan tidak sesuai dengan pesanan.');
      if (String(o.bookingMode || '') === 'SCHEDULED' && o.scheduleAt) {
        const scheduledMs = new Date(o.scheduleAt).getTime();
        if (Number.isFinite(scheduledMs) && scheduledMs > Date.now() + 15 * 60 * 1000) return fail_('Pesanan terjadwal baru dapat diambil maksimal 15 menit sebelum waktu jemput.');
      }
      if (d.status !== 'APPROVED' || String(d.online) !== 'true') return fail_('Aktifkan status online dan pastikan akun disetujui admin.');
      if (number_(o.distanceKm, 0) > 30 && p.confirmLongDistance !== true) return fail_('Jarak pesanan lebih dari 30 km. Konfirmasikan bahwa Anda bersedia mengambil perjalanan ini.');
      const alreadyCarrying = records_(TABLES.ORDERS).some(x => String(x.driverId) === String(d.driverId) && String(x.orderId) !== String(o.orderId) && ['ACCEPTED','ARRIVED','ON_TRIP'].includes(x.orderStatus));
      const alreadyDelivering = records_(TABLES.BAKUL_ORDERS).some(x => String(x.driverId) === String(d.driverId) && ['ACCEPTED','PICKED_UP'].includes(x.orderStatus));
      if (alreadyCarrying || alreadyDelivering) return fail_('Selesaikan tugas aktif terlebih dahulu sebelum menerima pesanan baru.');
      if (o.driverId && String(o.driverId) !== String(d.driverId)) return fail_('Pesanan sudah diterima driver lain.');
      patch.orderStatus = 'ACCEPTED'; patch.acceptedAt = now_(); patch.driverId = d.driverId; patch.driverName = d.name;
      if (String(o.vehicleType || 'Motor') === 'Mobil') {
        const cfg = publicSettings_();
        const km = Math.max(0, number_(o.distanceKm, 0));
        const included = Math.max(0, number_(d.carFareIncludedKm, cfg.carFareIncludedKm));
        const started = Math.max(0, Math.ceil(km - included - 1e-9));
        const driverSubtotalBeforeVoucher = Math.max(0, number_(d.carBaseFare, cfg.defaultCarBaseFare1) + started * number_(d.carFarePerKm, cfg.defaultCarFarePerKm));
        const subtotal = Math.max(0, driverSubtotalBeforeVoucher - number_(o.discountAmount, 0));
        const tax = calculateTax_(subtotal, cfg);
        patch.subtotal = subtotal; patch.taxEnabled = cfg.taxEnabled; patch.taxLabel = cfg.taxLabel; patch.taxRatePercent = cfg.taxEnabled ? cfg.taxRatePercent : 0; patch.taxAmount = tax; patch.fare = subtotal + tax; patch.originalFare = driverSubtotalBeforeVoucher; patch.driverFareAcceptedAt = now_();
      }
    } else if (action === 'decline') {
      if (o.orderStatus !== 'REQUESTED') return fail_('Pesanan tidak dapat ditolak pada tahap ini.');
      if (unassignedBroadcast) {
        addEvent_(o.orderId, 'DRIVER', d.driverId, 'DRIVER_DECLINED', 'Driver melewati tawaran pesanan');
        return ok_({ declined: true, order: safeOrder_(o) });
      }
      patch.orderStatus = 'REQUESTED'; patch.driverId = ''; patch.driverName = '';
    } else if (action === 'arrive') {
      if (o.orderStatus !== 'ACCEPTED') return fail_('Tandai tiba setelah pesanan diterima.');
      patch.orderStatus = 'ARRIVED'; patch.arrivedAt = now_();
    } else if (action === 'start') {
      if (o.orderStatus !== 'ARRIVED') return fail_('Perjalanan dapat dimulai setelah driver tiba.');
      patch.orderStatus = 'ON_TRIP'; patch.startedAt = now_();
    } else if (action === 'complete') {
      if (o.orderStatus !== 'ON_TRIP') return fail_('Pesanan belum dalam perjalanan.');
      patch.orderStatus = 'COMPLETED'; patch.completedAt = now_();
      if (o.paymentMethod === 'CASH') patch.paymentStatus = 'PAID_CASH';
    } else if (action === 'cancel') {
      if (!['REQUESTED','ACCEPTED','ARRIVED'].includes(o.orderStatus)) return fail_('Pesanan tidak dapat dibatalkan pada tahap ini.');
      patch.orderStatus = 'CANCELLED'; patch.cancelReason = clean_(p.reason || 'Dibatalkan driver', 180);
      patch.driverId = ''; patch.driverName = '';
    }
    update_(TABLES.ORDERS, o._row, patch);
    if (action === 'accept' && String(o.vehicleType || 'Motor') === 'Mobil') { const pay = find_(TABLES.PAYMENTS, 'orderId', o.orderId); if (pay && !['PAID','PAID_CASH'].includes(String(pay.status))) update_(TABLES.PAYMENTS, pay._row, { amount: number_(patch.fare, o.fare), updatedAt: now_() }); }
    addEvent_(o.orderId, 'DRIVER', d.driverId, eventMessages[action][0], eventMessages[action][1]);
    if (action === 'complete') {
      const pay = find_(TABLES.PAYMENTS, 'orderId', o.orderId);
      if (pay && o.paymentMethod === 'CASH') {
        update_(TABLES.PAYMENTS, pay._row, { status: 'PAID_CASH', updatedAt: now_() });
      } else if (pay && ['TRANSFER','QRIS'].includes(String(o.paymentMethod)) && pay.status !== 'PAID') {
        update_(TABLES.PAYMENTS, pay._row, { status: 'WAITING_CONFIRMATION', updatedAt: now_() });
        const completedOrder = find_(TABLES.ORDERS, 'orderId', o.orderId);
        if (completedOrder) update_(TABLES.ORDERS, completedOrder._row, { paymentStatus: 'WAITING_CONFIRMATION', updatedAt: now_() });
      } else if (pay && pay.status === 'PAID' && o.paymentMethod !== 'CASH') {
        if (creditDriverWallet_(o, pay)) update_(TABLES.PAYMENTS, pay._row, { creditedAt: now_(), updatedAt: now_() });
      }
    }
    return ok_({ order: safeOrder_(find_(TABLES.ORDERS, 'orderId', o.orderId)) });
  } finally {
    lock.releaseLock();
  }
}

/* ------------------------------ DRIVER WALLET / DOCUMENTS ------------------------------ */
function creditDriverWallet_(order, payment) {
  // Always use the latest persisted order, especially after a driver-specific car fare was accepted.
  const current = payment && payment.orderId ? (find_(TABLES.ORDERS, 'orderId', payment.orderId) || order) : order;
  if (!current || !payment || current.paymentMethod === 'CASH' || payment.status !== 'PAID' || payment.creditedAt || !current.driverId) return false;
  const driver = find_(TABLES.DRIVERS, 'driverId', current.driverId);
  if (!driver) return false;
  const netEarning = current.subtotal !== '' && current.subtotal !== undefined ? number_(current.subtotal, number_(payment.amount, 0)) : Math.max(0, number_(payment.amount, 0) - number_(current.taxAmount, 0));
  update_(TABLES.DRIVERS, driver._row, { balance: number_(driver.balance, 0) + netEarning });
  return true;
}

function requestWithdrawal_(p) {
  const s = session_(p.token, 'driver');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const d = find_(TABLES.DRIVERS, 'driverId', s.userId);
    if (!d || d.status !== 'APPROVED') return fail_('Akun driver belum aktif.');
    const amount = Math.floor(number_(p.amount, 0));
    const balance = number_(d.balance, 0);
    if (amount < 10000) return fail_('Minimal penarikan Rp10.000.');
    if (amount > balance) return fail_('Saldo tidak mencukupi.');
    const method = String(d.payoutMethod || '');
    const destination = String(d.payoutDetails || '').trim();
    if (!['BANK','QRIS'].includes(method) || destination.length < 5) return fail_('Lengkapi rekening bank atau detail QRIS di profil pencairan terlebih dahulu.');
    const id = randomId_('WD');
    append_(TABLES.WITHDRAWALS, { withdrawalId: id, driverId: d.driverId, driverName: d.name, amount: amount, method: method, destination: destination, status: 'PENDING', requestedAt: now_(), processedAt: '', adminNote: '' });
    update_(TABLES.DRIVERS, d._row, { balance: balance - amount });
    return ok_({ withdrawalId: id, balance: balance - amount });
  } finally { lock.releaseLock(); }
}

function adminDriverDocument_(p) {
  session_(p.token, 'admin');
  const d = find_(TABLES.DRIVERS, 'driverId', p.driverId);
  if (!d || !d.identityDocFileId) return fail_('Dokumen identitas tidak ditemukan.');
  const file = DriveApp.getFileById(String(d.identityDocFileId));
  const blob = file.getBlob();
  return ok_({ fileName: file.getName(), mimeType: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) });
}

/* ------------------------------ CUSTOMER ORDERS ------------------------------ */

function createOrder_(p) {
  verifyTurnstileToken_(p.turnstileToken, 'create_order');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const riderName = clean_(p.riderName, 90);
    const riderPhone = phone_(p.riderPhone);
    const pickupAddress = clean_(p.pickupAddress, 240);
    const dropoffAddress = clean_(p.dropoffAddress, 240);
    const pickupLat = number_(p.pickupLat, NaN), pickupLng = number_(p.pickupLng, NaN);
    const dropoffLat = number_(p.dropoffLat, NaN), dropoffLng = number_(p.dropoffLng, NaN);
    const distanceKm = Math.max(0.1, Math.min(300, number_(p.distanceKm, 1)));
    const durationMin = Math.max(1, Math.min(600, number_(p.durationMin, distanceKm * 3)));
    const vehicleType = String(p.vehicleType || 'Motor') === 'Mobil' ? 'Mobil' : 'Motor';
    const passengerCount = vehicleType === 'Mobil' ? (number_(p.passengerCount, 1) >= 5 ? 5 : number_(p.passengerCount, 1) >= 4 ? 4 : 1) : 1;
    const bookingMode = vehicleType === 'Mobil' && String(p.bookingMode || 'NOW') === 'SCHEDULED' ? 'SCHEDULED' : 'NOW';
    let scheduleAt = '';
    if (bookingMode === 'SCHEDULED') {
      const requestedSchedule = new Date(String(p.scheduleAt || ''));
      if (!isFinite(requestedSchedule.getTime()) || requestedSchedule.getTime() <= Date.now()) return fail_('Tanggal dan jam penjemputan terjadwal harus berada di masa depan.');
      scheduleAt = requestedSchedule.toISOString();
    }
    if (vehicleType === 'Mobil') {
      const approvedCars = records_(TABLES.DRIVERS).filter(d => d.vehicleType === 'Mobil' && d.status === 'APPROVED');
      if (!approvedCars.length) return fail_('Layanan mobil belum dapat dipesan karena belum ada mitra mobil yang diverifikasi.');
      if (bookingMode === 'NOW') {
        const busyIds = new Set(
          records_(TABLES.ORDERS).filter(x => ['ACCEPTED','ARRIVED','ON_TRIP'].includes(x.orderStatus) && x.driverId).map(x => String(x.driverId))
            .concat(records_(TABLES.BAKUL_ORDERS).filter(x => ['ACCEPTED','PICKED_UP'].includes(x.orderStatus) && x.driverId).map(x => String(x.driverId)))
        );
        const availableCar = approvedCars.some(d => String(d.online).toLowerCase() === 'true' && !busyIds.has(String(d.driverId)));
        if (!availableCar) return fail_('Belum ada driver mobil terverifikasi yang sedang tersedia. Pilih jadwal penjemputan atau coba lagi nanti.');
      }
    }
    if (riderName.length < 2) return fail_('Nama penumpang wajib diisi.');
    if (!/^0[0-9]{8,14}$/.test(riderPhone)) return fail_('Nomor telepon penumpang harus memakai format 08xxxxxxxxxx.');
    let accountRider = null;
    if (p.riderToken) {
      const riderSession = session_(p.riderToken, 'rider');
      accountRider = find_(TABLES.RIDERS, 'riderId', riderSession.userId);
      if (!accountRider || String(accountRider.status) !== 'ACTIVE' || String(accountRider.phone) !== riderPhone) {
        return fail_('Sesi akun penumpang tidak cocok. Silakan masuk kembali.');
      }
      if (String(accountRider.name) !== riderName) return fail_('Nama pesanan harus sesuai dengan nama akun.');
    }
    if (!pickupAddress || !dropoffAddress) return fail_('Alamat jemput dan tujuan wajib diisi.');
    if (![pickupLat,pickupLng,dropoffLat,dropoffLng].every(isFinite)) return fail_('Pilih alamat dari hasil pencarian agar titik peta tersimpan.');
    const requestedMethod = String(p.paymentMethod || 'CASH');
    if (requestedMethod === 'TRANSFER') return fail_('Pembayaran transfer sedang dalam persiapan (Coming Soon). Pilih tunai atau QRIS jika tersedia.');
    const method = requestedMethod === 'QRIS' ? 'QRIS' : 'CASH';
    const cfg = publicSettings_();
    if (method === 'QRIS' && !cfg.qrisImageUrl) return fail_('QRIS belum diatur oleh admin. Pilih tunai.');
    // Customer orders are broadcast to approved drivers who are online; the first atomic accept assigns the trip.
    const driver = null;
    const originalFare = calculateVehicleFare_(distanceKm, cfg, vehicleType, passengerCount);
    const voucherCode = clean_(String(p.voucherCode || '').toUpperCase(), 24);
    let discountAmount = 0;
    if (voucherCode) {
      const voucherResult = validateVoucher_(voucherCode, originalFare);
      if (!voucherResult.ok) return fail_(voucherResult.message);
      discountAmount = voucherResult.discountAmount;
      voucherResult.voucher.usedCount = number_(voucherResult.voucher.usedCount, 0) + 1;
    }
    const subtotal = Math.max(0, originalFare - discountAmount);
    const taxAmount = calculateTax_(subtotal, cfg);
    const fare = subtotal + taxAmount;
    const orderId = randomId_('MA');
    const o = {
      orderId: orderId, createdAt: now_(), updatedAt: now_(),
      riderName: riderName, riderPhone: riderPhone, riderId: accountRider ? accountRider.riderId : '',
      invoiceToken: Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, ''), rating: '', ratingComment: '', ratedAt: '',
      driverId: driver ? driver.driverId : '', driverName: driver ? driver.name : '',
      pickupAddress: pickupAddress, pickupLat: pickupLat, pickupLng: pickupLng,
      dropoffAddress: dropoffAddress, dropoffLat: dropoffLat, dropoffLng: dropoffLng,
      distanceKm: distanceKm, durationMin: durationMin, fare: fare,
      originalFare: originalFare, voucherCode: voucherCode, discountAmount: discountAmount, subtotal: subtotal,
      taxEnabled: cfg.taxEnabled, taxLabel: cfg.taxLabel, taxRatePercent: cfg.taxEnabled ? cfg.taxRatePercent : 0, taxAmount: taxAmount, driverFareAcceptedAt: '',
      paymentMethod: method, paymentStatus: method === 'CASH' ? 'PAY_ON_COMPLETION' : 'UNPAID',
      orderStatus: 'REQUESTED', note: clean_(p.note, 240), cancelReason: '',
      vehicleType: vehicleType, passengerCount: passengerCount, bookingMode: bookingMode, scheduleAt: scheduleAt, ticketCode: randomId_('TKT'),
      acceptedAt: '', arrivedAt: '', startedAt: '', completedAt: ''
    };
    append_(TABLES.ORDERS, o);
    if (voucherCode) {
      const usedVoucher = find_(TABLES.VOUCHERS, 'voucherCode', voucherCode);
      if (usedVoucher) update_(TABLES.VOUCHERS, usedVoucher._row, { usedCount: number_(usedVoucher.usedCount, 0) + 1, updatedAt: now_() });
    }
    if (accountRider) append_(TABLES.RIDER_ORDERS, { linkId: randomId_('RLK'), orderId: orderId, riderId: accountRider.riderId, createdAt: now_() });
    addEvent_(orderId, 'CUSTOMER', accountRider ? accountRider.riderId : riderPhone, 'REQUESTED', 'Pesanan dibuat oleh penumpang');
    append_(TABLES.PAYMENTS, {
      paymentId: randomId_('PAY'), orderId: orderId, method: method, amount: fare,
      status: method === 'CASH' ? 'PAY_ON_COMPLETION' : 'UNPAID', reference: '', updatedAt: now_(), creditedAt: ''
    });
    return ok_({ order: safeOrder_(o), settings: cfg });
  } finally {
    lock.releaseLock();
  }
}

function cancelCustomerOrder_(p) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const id = clean_(p.orderId, 40), phone = phone_(p.phone);
    let o = find_(TABLES.ORDERS, 'orderId', id);
    if (!o || String(o.riderPhone) !== phone) return fail_('Pesanan tidak ditemukan.');
    o = cancelExpiredUnassignedOrder_(o, Date.now()) || o;
    if (o.orderStatus !== 'REQUESTED') return fail_(o.cancelReason || 'Pesanan hanya dapat dibatalkan penumpang sebelum diterima driver. Hubungi admin jika ada kendala.');
    update_(TABLES.ORDERS, o._row, { orderStatus: 'CANCELLED', cancelReason: 'Dibatalkan penumpang', updatedAt: now_() });
    addEvent_(id, 'CUSTOMER', phone, 'CANCELLED', 'Pesanan dibatalkan penumpang');
    return ok_({ cancelled: true });
  } finally {
    lock.releaseLock();
  }
}

function submitPaymentReference_(p) {
  const id = clean_(p.orderId, 40), phone = phone_(p.phone), reference = clean_(p.reference, 120);
  if (reference.length < 3) return fail_('Masukkan nomor referensi atau catatan transfer.');
  const o = find_(TABLES.ORDERS, 'orderId', id);
  if (!o || String(o.riderPhone) !== phone) return fail_('Pesanan tidak ditemukan.');
  if (!['TRANSFER','QRIS'].includes(String(o.paymentMethod))) return fail_('Pesanan ini menggunakan pembayaran tunai.');
  const pay = find_(TABLES.PAYMENTS, 'orderId', id);
  if (!pay) return fail_('Data pembayaran tidak ditemukan.');
  if (pay.status === 'PAID' || pay.creditedAt) return fail_('Pembayaran pesanan ini sudah dikonfirmasi.');
  if (['CANCELLED','DECLINED'].includes(String(o.orderStatus))) return fail_('Pesanan sudah dibatalkan atau ditolak; hubungi admin untuk bantuan.');
  update_(TABLES.PAYMENTS, pay._row, { reference: reference, status: 'WAITING_CONFIRMATION', updatedAt: now_() });
  update_(TABLES.ORDERS, o._row, { paymentStatus: 'WAITING_CONFIRMATION', updatedAt: now_() });
  addEvent_(id, 'CUSTOMER', phone, 'PAYMENT_REFERENCE', 'Referensi transfer dikirim untuk verifikasi admin');
  return ok_({ submitted: true });
}

function getOrder_(p) {
  const id = clean_(p.orderId, 40);
  const phone = phone_(p.phone);
  let o = find_(TABLES.ORDERS, 'orderId', id);
  if (!o || String(o.riderPhone) !== phone) return fail_('Pesanan tidak ditemukan. Periksa kode pesanan dan nomor telepon.');
  o = expireUnassignedOrderById_(id) || o;
  const waitingMinutes = orderWaitingMinutes_(o, Date.now());
  let d = o.driverId ? find_(TABLES.DRIVERS, 'driverId', o.driverId) : null;
  const events = records_(TABLES.EVENTS).filter(e => String(e.orderId) === id)
    .sort((a,b) => String(a.createdAt).localeCompare(String(b.createdAt))).slice(-30)
    .map(e => ({ eventType: e.eventType, message: e.message, createdAt: e.createdAt }));
  let publicTrackingDriver = d ? publicDriver_(d) : null;
  if (publicTrackingDriver) {
    publicTrackingDriver.phone = d.phone || '';
    publicTrackingDriver.lat = ['ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus) && d.lat !== '' ? number_(d.lat, NaN) : null;
    publicTrackingDriver.lng = ['ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus) && d.lng !== '' ? number_(d.lng, NaN) : null;
    publicTrackingDriver.lastLocationAt = ['ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus) ? d.lastLocationAt || '' : '';
  }
  const orderView = safeOrder_(o);
  orderView.waitingMinutes = waitingMinutes;
  orderView.suggestCancel = o.orderStatus === 'REQUESTED' && waitingMinutes >= 15;
  orderView.autoCancelInMinutes = o.orderStatus === 'REQUESTED' ? Math.max(0, 20 - waitingMinutes) : 0;
  return ok_({ order: orderView, driver: publicTrackingDriver, events: events, settings: publicSettings_() });
}

/* ------------------------------ ORDER CHAT ------------------------------ */
function chatOrderAccess_(p) {
  const order = find_(TABLES.ORDERS, 'orderId', clean_(p.orderId, 40));
  if (!order) throw new Error('Pesanan tidak ditemukan.');
  const role = String(p.role || '').toLowerCase();
  if (role === 'driver') {
    const session = session_(p.token, 'driver');
    if (String(order.driverId || '') !== String(session.userId)) throw new Error('Chat hanya tersedia untuk driver yang menangani pesanan ini.');
    const driver = find_(TABLES.DRIVERS, 'driverId', session.userId);
    return { order: order, role: role, userId: session.userId, name: driver ? driver.name : 'Driver' };
  }
  if (role === 'rider') {
    let rider = null;
    if (p.token) { const session = session_(p.token, 'rider'); rider = find_(TABLES.RIDERS, 'riderId', session.userId); }
    if (rider) {
      if (String(order.riderId || '') !== String(rider.riderId)) throw new Error('Pesanan ini bukan milik akun Anda.');
      return { order: order, role: role, userId: rider.riderId, name: rider.name };
    }
    const phone = phone_(p.phone);
    if (!phone || phone !== phone_(order.riderPhone)) throw new Error('Verifikasi nomor penumpang tidak cocok.');
    return { order: order, role: role, userId: phone, name: order.riderName || 'Penumpang' };
  }
  throw new Error('Peran chat tidak valid.');
}

function chatList_(p) {
  const access = chatOrderAccess_(p);
  const rows = records_(TABLES.CHATS).filter(x => String(x.orderId) === String(access.order.orderId)).sort((a,b) => String(a.createdAt).localeCompare(String(b.createdAt))).slice(-100);
  const unseen = rows.filter(x => String(x.senderRole) !== access.role && !x.readAt);
  if (unseen.length) {
    const sh = sheet_(TABLES.CHATS);
    unseen.forEach(x => update_(TABLES.CHATS, x._row, { readAt: now_(), readByRole: access.role }));
  }
  return ok_({ messages: rows.map(x => ({ chatId:x.chatId, senderRole:x.senderRole, senderName:x.senderName, message:x.message, createdAt:x.createdAt, mine:String(x.senderRole)===access.role })) });
}

function chatSend_(p) {
  const access = chatOrderAccess_(p);
  const message = clean_(p.message || '', MAX_CHAT_MESSAGE_LENGTH);
  if (!message) return fail_('Pesan tidak boleh kosong.');
  if (['COMPLETED','CANCELLED','DECLINED'].includes(String(access.order.orderStatus))) return fail_('Chat untuk pesanan ini sudah ditutup.');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    append_(TABLES.CHATS, { chatId: randomId_('MSG'), orderId: access.order.orderId, senderRole: access.role,
      senderId: access.userId, senderName: clean_(access.name, 90), message: message, createdAt: now_(), readAt: '', readByRole: '' });
  } finally { lock.releaseLock(); }
  return ok_({ sent: true });
}

function publicBanners_() {
  const now = Date.now();
  const banners = records_(TABLES.BANNERS).filter(b => {
    if (String(b.status || '').toUpperCase() !== 'ACTIVE') return false;
    const start = b.startAt ? new Date(b.startAt).getTime() : NaN;
    const end = b.endAt ? new Date(b.endAt).getTime() : NaN;
    if (Number.isFinite(start) && start > now) return false;
    if (Number.isFinite(end) && end < now) return false;
    return /^https:\/\//i.test(String(b.imageUrl || ''));
  }).sort((a,b) => number_(a.sortOrder,0)-number_(b.sortOrder,0) || String(b.createdAt).localeCompare(String(a.createdAt)))
    .slice(0, 12).map(b => ({ bannerId:String(b.bannerId), title:String(b.title||''), imageUrl:String(b.imageUrl),
      targetUrl:String(b.targetUrl||''), altText:String(b.altText||b.title||'Informasi MyAnjem') }));
  return ok_({ banners:banners });
}

/* ------------------------------ ADMIN ------------------------------ */

function adminLogin_(p) {
  const configuredPassword = String(PropertiesService.getScriptProperties().getProperty('MYANJEM_ADMIN_PASSWORD') || ADMIN_PASSWORD);
  if (configuredPassword === 'CHANGE_THIS_BEFORE_DEPLOYMENT' || configuredPassword.length < 14) {
    return fail_('Admin belum dikonfigurasi. Atur Script Property MYANJEM_ADMIN_PASSWORD dengan kata sandi unik minimal 14 karakter.');
  }
  if (String(p.username || '') !== ADMIN_USERNAME || String(p.password || '') !== configuredPassword) return fail_('Username atau kata sandi admin salah.');
  const token = createSession_('admin', 'ADMIN');
  return ok_({ token: token });
}

function adminDashboard_(p) {
  session_(p.token, 'admin');
  const drivers = records_(TABLES.DRIVERS).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const riders = records_(TABLES.RIDERS).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
  const audit = records_(TABLES.AUDIT).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 150);
  const orders = records_(TABLES.ORDERS).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 250);
  const payments = records_(TABLES.PAYMENTS).sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 200);
  return ok_({
    drivers: drivers.map(safeDriver_), riders: riders.map(safeRider_), orders: orders.map(safeOrder_), payments: payments, audit: audit,
    withdrawals: records_(TABLES.WITHDRAWALS).sort((a,b) => String(b.requestedAt).localeCompare(String(a.requestedAt))).slice(0, 200),
    reports: records_(TABLES.REPORTS).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 200),
    vouchers: records_(TABLES.VOUCHERS).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 300),
    banners: records_(TABLES.BANNERS).sort((a,b) => number_(a.sortOrder,0)-number_(b.sortOrder,0) || String(b.createdAt).localeCompare(String(a.createdAt))).slice(0, 100),
    settings: publicSettings_(),
    stats: {
      drivers: drivers.length,
      riders: riders.length,
      pendingDrivers: drivers.filter(d => d.status === 'PENDING').length,
      onlineDrivers: drivers.filter(d => d.status === 'APPROVED' && String(d.online) === 'true').length,
      orders: orders.length,
      activeOrders: orders.filter(o => ['REQUESTED','ACCEPTED','ARRIVED','ON_TRIP'].includes(o.orderStatus)).length,
      completedOrders: orders.filter(o => o.orderStatus === 'COMPLETED').length,
      grossRevenue: orders.filter(o => o.orderStatus === 'COMPLETED').reduce((sum,o) => sum + number_(o.fare,0), 0),
      pendingPayments: payments.filter(x => ['UNPAID','WAITING_CONFIRMATION'].includes(x.status)).length
    }
  });
}

function adminAction_(p) {
  session_(p.token, 'admin');
  const action = String(p.action || '');
  if (action === 'saveSettings') {
    const input = p.settings || {};
    const numeric = ['defaultBaseFare','defaultFarePerKm','minimumFare','cancelFee','fareIncludedKm','defaultCarBaseFare1','defaultCarBaseFare4','defaultCarBaseFare5','defaultCarFarePerKm','carFareIncludedKm'];
    const numericValues = {};
    numeric.forEach(key => { if (input[key] === undefined) return; const value = number_(input[key], NaN); if (!Number.isFinite(value) || value < 0 || value > 100000000) throw new Error('Nilai pengaturan tarif tidak valid: '+key); numericValues[key] = Math.round(value); });
    if (input.qrisImageUrl && !/^https:\/\//i.test(String(input.qrisImageUrl))) throw new Error('URL QRIS harus menggunakan HTTPS.');
    const taxEnabled = String(input.taxEnabled).toLowerCase() === 'true';
    const taxRate = number_(input.taxRatePercent, 0);
    if (!Number.isFinite(taxRate) || taxRate < 0 || taxRate > 100) throw new Error('Persentase pajak harus berada pada rentang 0–100%.');
    Object.keys(numericValues).forEach(key => upsertConfig_(key, numericValues[key]));
    ['brand','helpPhone','supportEmail','instagramUrl','bankName','bankAccount','bankHolder','qrisImageUrl','qrisMerchantName'].forEach(key => { if (input[key] !== undefined) upsertConfig_(key, clean_(input[key], key==='brand'?60:180)); });
    upsertConfig_('taxEnabled', taxEnabled ? 'true' : 'false');
    upsertConfig_('taxRatePercent', taxRate);
    upsertConfig_('taxLabel', clean_(input.taxLabel || 'Pajak layanan', 40));
    auditAdmin_('saveSettings','CONFIG','GLOBAL','Pengaturan tarif dan pajak diperbarui');
    return ok_({ settings:publicSettings_() });
  }
  if (action === 'saveBanner') {
    const id = clean_(p.bannerId || '', 48);
    const title = clean_(p.title || '', 100);
    const imageUrl = String(p.imageUrl || '').trim();
    const targetUrl = String(p.targetUrl || '').trim();
    if (title.length < 2) return fail_('Judul informasi minimal 2 karakter.');
    if (!/^https:\/\//i.test(imageUrl) || imageUrl.length > 1800) return fail_('URL gambar wajib berupa HTTPS yang valid.');
    if (targetUrl && !(/^https:\/\//i.test(targetUrl) || (/^\/(?!\/)/.test(targetUrl)))) return fail_('Tautan harus berupa HTTPS atau URL internal yang diawali satu garis miring.');
    if (targetUrl.length > 1800) return fail_('Tautan terlalu panjang.');
    const status = String(p.status || 'ACTIVE').toUpperCase() === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE';
    const sortOrder = Math.max(0, Math.min(999, Math.floor(number_(p.sortOrder, 0))));
    const data = { title:title, imageUrl:imageUrl, targetUrl:targetUrl, altText:clean_(p.altText || title, 140), status:status, sortOrder:sortOrder,
      startAt:clean_(p.startAt || '', 40), endAt:clean_(p.endAt || '', 40), updatedAt:now_() };
    if (data.startAt && !Number.isFinite(new Date(data.startAt).getTime())) return fail_('Tanggal mulai tidak valid.');
    if (data.endAt && !Number.isFinite(new Date(data.endAt).getTime())) return fail_('Tanggal akhir tidak valid.');
    if (data.startAt && data.endAt && new Date(data.endAt).getTime() < new Date(data.startAt).getTime()) return fail_('Tanggal akhir tidak boleh sebelum tanggal mulai.');
    let savedId = id;
    if (id) { const old = find_(TABLES.BANNERS,'bannerId',id); if (!old) return fail_('Informasi banner tidak ditemukan.'); update_(TABLES.BANNERS,old._row,data); }
    else { if (records_(TABLES.BANNERS).length >= 100) return fail_('Maksimal 100 banner informasi. Hapus banner lama sebelum menambah yang baru.'); savedId = randomId_('BNR'); data.bannerId=savedId; data.createdAt=now_(); append_(TABLES.BANNERS,data); }
    auditAdmin_('saveBanner','BANNER',savedId,'Informasi beranda diperbarui');
    return ok_({ saved:true, bannerId:savedId });
  }
  if (action === 'deleteBanner') {
    const item = find_(TABLES.BANNERS,'bannerId',p.bannerId); if (!item) return fail_('Informasi banner tidak ditemukan.');
    sheet_(TABLES.BANNERS).deleteRow(item._row); auditAdmin_('deleteBanner','BANNER',item.bannerId,'Informasi beranda dihapus'); return ok_({ deleted:true });
  }
  if (action === 'createVoucher') {
    const code = clean_(String(p.voucherCode || '').toUpperCase(), 24);
    const description = clean_(p.description || '', 120);
    const discountType = String(p.discountType || 'FIXED').toUpperCase();
    const discountValue = number_(p.discountValue, 0);
    if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return fail_('Kode voucher 3–24 karakter, hanya huruf, angka, - atau _.');
    if (find_(TABLES.VOUCHERS, 'voucherCode', code)) return fail_('Kode voucher sudah digunakan.');
    if (!['FIXED','PERCENT'].includes(discountType) || discountValue <= 0 || (discountType === 'PERCENT' && discountValue > 100)) return fail_('Nilai diskon voucher tidak valid.');
    const voucher = {
      voucherCode: code, description: description, discountType: discountType, discountValue: discountValue,
      minimumOrder: Math.max(0, number_(p.minimumOrder, 0)), maximumDiscount: Math.max(0, number_(p.maximumDiscount, 0)),
      usageLimit: Math.max(0, Math.floor(number_(p.usageLimit, 0))), usedCount: 0,
      startAt: clean_(p.startAt || '', 30), endAt: clean_(p.endAt || '', 30), status: 'ACTIVE',
      createdAt: now_(), updatedAt: now_()
    };
    append_(TABLES.VOUCHERS, voucher);
    auditAdmin_('createVoucher', 'VOUCHER', code, 'Voucher baru dibuat');
    return ok_({ voucher: voucher });
  }
  if (action === 'voucherStatus') {
    const voucher = find_(TABLES.VOUCHERS, 'voucherCode', String(p.voucherCode || '').toUpperCase());
    if (!voucher) return fail_('Voucher tidak ditemukan.');
    const status = String(p.status || '').toUpperCase();
    if (!['ACTIVE','INACTIVE'].includes(status)) return fail_('Status voucher tidak valid.');
    update_(TABLES.VOUCHERS, voucher._row, { status: status, updatedAt: now_() });
    auditAdmin_('voucherStatus', 'VOUCHER', voucher.voucherCode, 'Status voucher diubah menjadi ' + status);
    return ok_({ updated: true });
  }
  if (action === 'riderStatus') {
    const rider = find_(TABLES.RIDERS, 'riderId', p.riderId);
    if (!rider) return fail_('Penumpang tidak ditemukan.');
    const next = String(p.status || '');
    if (!['ACTIVE','SUSPENDED'].includes(next)) return fail_('Status penumpang tidak valid.');
    update_(TABLES.RIDERS, rider._row, { status: next });
    auditAdmin_('riderStatus', 'RIDER', rider.riderId, 'Status penumpang diubah menjadi ' + next);
    return ok_({ updated: true });
  }
  if (action === 'driverStatus') {
    const d = find_(TABLES.DRIVERS, 'driverId', p.driverId);
    if (!d) return fail_('Driver tidak ditemukan.');
    const next = String(p.status || '');
    if (!['APPROVED','REJECTED','SUSPENDED'].includes(next)) return fail_('Status driver tidak valid.');
    if (next === 'APPROVED' && !d.identityDocFileId) return fail_('Dokumen identitas driver belum tersedia.');
    update_(TABLES.DRIVERS, d._row, { status: next, online: false, approvedAt: next === 'APPROVED' ? now_() : d.approvedAt });
    let welcomeEmailSent = false;
    if (next === 'APPROVED' && d.status !== 'APPROVED' && !d.welcomeEmailSentAt) {
      welcomeEmailSent = sendWelcomeEmail_('driver', d);
      if (welcomeEmailSent) update_(TABLES.DRIVERS, d._row, { welcomeEmailSentAt: now_() });
    }
    auditAdmin_('driverStatus', 'DRIVER', d.driverId, 'Status driver diubah menjadi ' + next);
    return ok_({ updated: true, welcomeEmailSent: welcomeEmailSent });
  }
  if (action === 'assignOrder') {
    // Serialize admin assignment against driver acceptance so a manual assignment
    // cannot overwrite a broadcast order that a driver has just claimed.
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      const o = find_(TABLES.ORDERS, 'orderId', p.orderId);
      const d = find_(TABLES.DRIVERS, 'driverId', p.driverId);
      if (!o || !d) return fail_('Pesanan atau driver tidak ditemukan.');
      if (!['REQUESTED','DECLINED'].includes(o.orderStatus)) return fail_('Pesanan sudah berjalan dan tidak dapat dipindahkan.');
      if (o.driverId && String(o.driverId) !== String(d.driverId)) return fail_('Pesanan sudah ditugaskan atau diterima driver lain.');
      if (d.status !== 'APPROVED') return fail_('Driver belum disetujui.');
      if (String(o.vehicleType || 'Motor') !== String(d.vehicleType || 'Motor')) return fail_('Jenis kendaraan driver tidak sesuai dengan pesanan.');
      const alreadyCarrying = records_(TABLES.ORDERS).some(x => String(x.driverId) === String(d.driverId) && String(x.orderId) !== String(o.orderId) && ['ACCEPTED','ARRIVED','ON_TRIP'].includes(x.orderStatus));
      if (alreadyCarrying) return fail_('Driver sedang membawa penumpang dan belum dapat menerima penugasan baru.');
      update_(TABLES.ORDERS, o._row, { driverId: d.driverId, driverName: d.name, orderStatus: 'REQUESTED', updatedAt: now_() });
      addEvent_(o.orderId, 'ADMIN', 'ADMIN', 'ASSIGNED', 'Admin menugaskan driver ' + d.name);
      auditAdmin_('assignOrder', 'ORDER', o.orderId, 'Driver ditugaskan: ' + d.name);
      return ok_({ assigned: true });
    } finally {
      lock.releaseLock();
    }
  }
  if (action === 'paymentConfirm') {
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      const pay = find_(TABLES.PAYMENTS, 'paymentId', p.paymentId);
      if (!pay) return fail_('Data pembayaran tidak ditemukan.');
      const next = p.status === 'REJECTED' ? 'REJECTED' : 'PAID';
      if (pay.creditedAt && next !== 'PAID') return fail_('Pembayaran sudah dikreditkan ke saldo driver dan tidak dapat ditolak dari panel ini.');
      const paymentPatch = { status: next, updatedAt: now_() };
      if (p.reference) paymentPatch.reference = clean_(p.reference, 100);
      const o = find_(TABLES.ORDERS, 'orderId', pay.orderId);
      if (next === 'PAID' && o && o.orderStatus === 'COMPLETED' && o.paymentMethod !== 'CASH') {
        const credit = creditDriverWallet_(o, Object.assign({}, pay, { status: 'PAID' }));
        if (credit) paymentPatch.creditedAt = now_();
      }
      update_(TABLES.PAYMENTS, pay._row, paymentPatch);
      if (o) update_(TABLES.ORDERS, o._row, { paymentStatus: next, updatedAt: now_() });
      auditAdmin_('paymentConfirm', 'PAYMENT', pay.paymentId, 'Status pembayaran diubah menjadi ' + next);
      return ok_({ updated: true });
    } finally { lock.releaseLock(); }
  }
  if (action === 'withdrawalStatus') {
    const lock = LockService.getScriptLock(); lock.waitLock(10000);
    try {
      const w = find_(TABLES.WITHDRAWALS, 'withdrawalId', p.withdrawalId);
      if (!w) return fail_('Permintaan penarikan tidak ditemukan.');
      if (w.status !== 'PENDING') return fail_('Permintaan ini sudah diproses.');
      const next = p.status === 'PAID' ? 'PAID' : 'REJECTED';
      const driver = find_(TABLES.DRIVERS, 'driverId', w.driverId);
      if (next === 'REJECTED' && driver) update_(TABLES.DRIVERS, driver._row, { balance: number_(driver.balance, 0) + number_(w.amount, 0) });
      update_(TABLES.WITHDRAWALS, w._row, { status: next, processedAt: now_(), adminNote: clean_(p.adminNote || '', 180) });
      auditAdmin_('withdrawalStatus', 'WITHDRAWAL', w.withdrawalId, 'Status penarikan menjadi ' + next);
      return ok_({ updated: true });
    } finally { lock.releaseLock(); }
  }
  if (action === 'reportStatus') {
    const report = find_(TABLES.REPORTS, 'reportId', p.reportId);
    if (!report) return fail_('Laporan tidak ditemukan.');
    const next = ['REVIEWING','RESOLVED','CLOSED'].includes(String(p.status)) ? String(p.status) : 'REVIEWING';
    update_(TABLES.REPORTS, report._row, { status: next, adminNote: clean_(p.adminNote || '', 500) });
    auditAdmin_('reportStatus', 'REPORT', report.reportId, 'Status laporan menjadi ' + next);
    return ok_({ updated: true });
  }
  if (action === 'cancelOrder') {
    const o = find_(TABLES.ORDERS, 'orderId', p.orderId);
    if (!o) return fail_('Pesanan tidak ditemukan.');
    if (['COMPLETED','CANCELLED'].includes(o.orderStatus)) return fail_('Pesanan sudah selesai atau dibatalkan.');
    update_(TABLES.ORDERS, o._row, { orderStatus: 'CANCELLED', cancelReason: clean_(p.reason || 'Dibatalkan admin', 180), updatedAt: now_() });
    addEvent_(o.orderId, 'ADMIN', 'ADMIN', 'CANCELLED', 'Pesanan dibatalkan oleh admin');
    auditAdmin_('cancelOrder', 'ORDER', o.orderId, 'Pesanan dibatalkan admin');
    return ok_({ updated: true });
  }
  return fail_('Aksi admin tidak dikenali.');
}

function auditAdmin_(action, targetType, targetId, detail) {
  append_(TABLES.AUDIT, { auditId: randomId_('AUD'), actor: 'ADMIN', action: clean_(action, 60), targetType: clean_(targetType, 40), targetId: clean_(targetId, 80), detail: clean_(detail, 240), createdAt: now_() });
}

/* ------------------------------ HELPERS ------------------------------ */

/** Build a same-origin photo URL. Vercel /api/driver-photo fetches the public
 * Drive file server-side so the browser never reads a cross-origin Drive response.
 */
function driverPhotoUrl_(driver) {
  if (!driver) return '';
  let fileId = String(driver.profilePhotoFileId || '').trim();
  const oldUrl = String(driver.profilePhotoUrl || '').trim();
  if (!fileId) {
    const match = oldUrl.match(/[?&]id=([^&]+)/) || oldUrl.match(/\/d\/([^/?]+)/);
    if (match) {
      try { fileId = decodeURIComponent(match[1]); } catch (e) { fileId = match[1]; }
    }
  }
  if (fileId && fileId !== 'LOCAL_DEMO_ONLY') {
    return '/api/driver-photo?id=' + encodeURIComponent(fileId);
  }
  return oldUrl;
}

function publicDriver_(d) {
  if (!d) return null;
  return {
    driverId: d.driverId, name: d.name, vehicleType: d.vehicleType,
    vehicleBrand: d.vehicleBrand, plate: d.plate, region: d.region, profilePhotoUrl: driverPhotoUrl_(d), profilePhotoFileId: d.profilePhotoFileId || '',
    online: String(d.online) === 'true', baseFare: number_(d.baseFare, 0),
    farePerKm: number_(d.farePerKm, 0), rating: number_(d.rating, 5),
    ratingCount: number_(d.ratingCount, 0)
  };
}

function safeDriver_(d) {
  if (!d) return null;
  return {
    driverId: d.driverId, name: d.name, phone: d.phone, email: d.email,
    vehicleType: d.vehicleType, vehicleBrand: d.vehicleBrand, plate: d.plate, region: d.region,
    firstName: d.firstName || '', lastName: d.lastName || '', gender: d.gender || '', isStudent: String(d.isStudent).toLowerCase() === 'true', university: d.university || '', universityOther: d.universityOther || '', profilePhotoUrl: driverPhotoUrl_(d), profilePhotoFileId: d.profilePhotoFileId || '',
    carBaseFare: number_(d.carBaseFare, 0), carFarePerKm: number_(d.carFarePerKm, 0), carFareIncludedKm: number_(d.carFareIncludedKm, 3),
    status: d.status, online: String(d.online) === 'true',
    baseFare: number_(d.baseFare,0), farePerKm: number_(d.farePerKm,0),
    rating: number_(d.rating,5), ratingCount: number_(d.ratingCount,0), balance: number_(d.balance,0),
    lat: d.lat === '' ? null : number_(d.lat, NaN), lng: d.lng === '' ? null : number_(d.lng, NaN),
    lastLocationAt: d.lastLocationAt, createdAt: d.createdAt, approvedAt: d.approvedAt,
    emailVerified: String(d.emailVerified) === 'true', hasIdentityDocument: Boolean(d.identityDocFileId),
    identityDocType: d.identityDocType || '', identityDocFileName: d.identityDocFileName || '',
    payoutMethod: d.payoutMethod || '', payoutDetails: d.payoutDetails || '', payoutUpdatedAt: d.payoutUpdatedAt || ''
  };
}


/* ------------------------------ FARES & VOUCHERS ------------------------------ */
function calculateDefaultFare_(distanceKm, settings) {
  return calculateVehicleFare_(distanceKm, settings, 'Motor', 1);
}

function calculateTax_(subtotal, settings) {
  const cfg = settings || publicSettings_();
  if (!cfg.taxEnabled) return 0;
  const rate = Math.max(0, Math.min(100, number_(cfg.taxRatePercent, 0)));
  return Math.round(Math.max(0, number_(subtotal, 0)) * rate / 100);
}

function calculateVehicleFare_(distanceKm, settings, vehicleType, passengerCount) {
  const cfg = settings || publicSettings_();
  const km = Math.max(0, number_(distanceKm, 0));
  const isCar = String(vehicleType || 'Motor') === 'Mobil';
  const pax = Math.max(1, number_(passengerCount, 1));
  const includedKm = Math.max(0, number_(isCar ? cfg.carFareIncludedKm : cfg.fareIncludedKm, 3));
  const extraStartedKm = Math.max(0, Math.ceil(km - includedKm - 1e-9));
  let base, perKm, minimum;
  if (isCar) {
    base = pax >= 5 ? number_(cfg.defaultCarBaseFare5, 25000) : pax >= 4 ? number_(cfg.defaultCarBaseFare4, 20000) : number_(cfg.defaultCarBaseFare1, 15000);
    perKm = number_(cfg.defaultCarFarePerKm, 1500);
    minimum = base;
  } else {
    base = number_(cfg.defaultBaseFare, 6000);
    perKm = number_(cfg.defaultFarePerKm, 1500);
    minimum = number_(cfg.minimumFare, 6000);
  }
  return Math.max(minimum, base + extraStartedKm * perKm);
}

function validateVoucher_(code, orderFare) {
  const voucher = find_(TABLES.VOUCHERS, 'voucherCode', String(code || '').toUpperCase());
  if (!voucher) return { ok: false, message: 'Kode voucher tidak ditemukan.' };
  if (String(voucher.status || '').toUpperCase() !== 'ACTIVE') return { ok: false, message: 'Voucher sedang tidak aktif.' };
  const now = Date.now();
  let startValue = String(voucher.startAt || '').trim();
  if (startValue && /^\d{4}-\d{2}-\d{2}$/.test(startValue)) startValue += 'T00:00:00+07:00';
  const start = startValue ? Date.parse(startValue) : NaN;
  let endValue = String(voucher.endAt || '').trim();
  if (endValue && /^\d{4}-\d{2}-\d{2}$/.test(endValue)) endValue += 'T23:59:59+07:00';
  const end = endValue ? Date.parse(endValue) : NaN;
  if (isFinite(start) && now < start) return { ok: false, message: 'Voucher belum mulai berlaku.' };
  if (isFinite(end) && now > end) return { ok: false, message: 'Masa berlaku voucher sudah berakhir.' };
  const limit = Math.max(0, number_(voucher.usageLimit, 0));
  const used = Math.max(0, number_(voucher.usedCount, 0));
  if (limit > 0 && used >= limit) return { ok: false, message: 'Kuota voucher sudah habis.' };
  const fare = Math.max(0, number_(orderFare, 0));
  if (fare < number_(voucher.minimumOrder, 0)) return { ok: false, message: 'Pesanan belum mencapai minimum transaksi voucher.' };
  let discount = String(voucher.discountType).toUpperCase() === 'PERCENT'
    ? Math.floor(fare * number_(voucher.discountValue, 0) / 100)
    : Math.floor(number_(voucher.discountValue, 0));
  const cap = number_(voucher.maximumDiscount, 0);
  if (cap > 0) discount = Math.min(discount, cap);
  discount = Math.max(0, Math.min(fare, discount));
  if (discount <= 0) return { ok: false, message: 'Voucher tidak memberikan potongan pada pesanan ini.' };
  return { ok: true, voucher: voucher, discountAmount: discount };
}

function voucherPreview_(p) {
  const code = clean_(String(p.voucherCode || '').toUpperCase(), 24);
  if (!code) return fail_('Masukkan kode voucher.');
  const distance = Math.max(0.1, Math.min(300, number_(p.distanceKm, 0)));
  const originalFare = calculateVehicleFare_(distance, publicSettings_(), p.vehicleType || 'Motor', p.passengerCount || 1);
  const checked = validateVoucher_(code, originalFare);
  if (!checked.ok) return fail_(checked.message);
  return ok_({
    originalFare: originalFare,
    discountAmount: checked.discountAmount,
    finalFare: Math.max(0, originalFare - checked.discountAmount),
    voucher: {
      voucherCode: checked.voucher.voucherCode,
      description: checked.voucher.description,
      discountType: checked.voucher.discountType,
      discountValue: checked.voucher.discountValue,
      maximumDiscount: checked.voucher.maximumDiscount
    }
  });
}

function sendWelcomeEmail_(role, account) {
  const email = String(account && account.email || '').trim().toLowerCase();
  if (!email) return false;
  const name = String(account.name || 'Pengguna MyAnjem');
  const safeName = name.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const isDriver = role === 'driver';
  const subject = isDriver ? 'Akun Driver MyAnjem berhasil diverifikasi' : 'Selamat datang di MyAnjem! Akun kamu berhasil dibuat';
  const headline = isDriver ? 'Akun driver kamu telah diverifikasi!' : 'Selamat, akun MyAnjem kamu berhasil dibuat!';
  const message = isDriver
    ? 'Pemeriksaan dokumen dan verifikasi akun kamu telah selesai. Akun driver sekarang aktif dan kamu dapat masuk untuk mulai menerima pesanan.'
    : 'Pendaftaran akun penumpang kamu berhasil. Sekarang kamu dapat masuk, memesan perjalanan, dan melihat riwayat pesanan melalui MyAnjem.';
  const htmlBody = '<div style="font-family:Arial,sans-serif;max-width:560px;margin:24px auto;padding:28px;border:1px solid #f2dce7;border-radius:18px;color:#29232b">' +
    '<div style="font-size:25px;font-weight:800;color:#e83e8c">MyAnjem</div><p style="color:#8a7e88;font-size:12px;letter-spacing:1px">YOUR RIDE, YOUR WAY</p>' +
    '<h2 style="color:#c92d75">' + headline + '</h2><p>Halo <b>' + safeName + '</b>,</p><p>' + message + '</p>' +
    '<p style="background:#fff0f6;padding:14px;border-radius:10px"><b>ID akun:</b> ' + String(account.riderId || account.driverId || '') + '</p>' +
    '<p>Terima kasih telah menjadi bagian dari MyAnjem. Semoga perjalananmu selalu nyaman dan aman.</p><p style="color:#888;font-size:12px">Email otomatis dari MyAnjem. Mohon tidak membalas email ini.</p></div>';
  try {
    MailApp.sendEmail({ to: email, subject: subject, htmlBody: htmlBody, body: headline + '\n\nHalo ' + name + ',\n' + message + '\nID akun: ' + String(account.riderId || account.driverId || '') + '\n\nTerima kasih telah menggunakan MyAnjem.' });
    return true;
  } catch (err) {
    console.error('Welcome email failed for ' + role + ': ' + err);
    return false;
  }
}

function safeOrder_(o) {
  if (!o) return null;
  const out = {};
  HEADERS[TABLES.ORDERS].forEach(k => out[k] = o[k] === undefined ? '' : o[k]);
  return out;
}

function addEvent_(orderId, actorType, actorId, eventType, message) {
  append_(TABLES.EVENTS, {
    eventId: randomId_('EVT'), orderId: orderId, actorType: actorType, actorId: actorId,
    eventType: eventType, message: message, createdAt: now_()
  });
}


/* ------------------------------ UTILITIES ------------------------------ */
function now_() { return new Date().toISOString(); }
/* ======================== MYBAKUL MARKETPLACE ======================== */
function safeSeller_(seller) {
  if (!seller) return null;
  return {
    sellerId: seller.sellerId, storeName: seller.storeName, ownerName: seller.ownerName,
    phone: seller.phone, email: seller.email, status: seller.status,
    pickupAddress: seller.pickupAddress, pickupLat: seller.pickupLat, pickupLng: seller.pickupLng,
    bankName: seller.bankName, bankAccount: seller.bankAccount, bankHolder: seller.bankHolder,
    ewalletName: seller.ewalletName, ewalletNumber: seller.ewalletNumber,
    qrisImageUrl: seller.qrisImageUrl, whatsapp: seller.whatsapp,
    createdAt: seller.createdAt, approvedAt: seller.approvedAt
  };
}

function safeBakulProduct_(product, seller) {
  return {
    productId: product.productId, sellerId: product.sellerId,
    storeName: seller ? seller.storeName : '', name: product.name,
    description: product.description, category: product.category,
    price: number_(product.price, 0), stock: number_(product.stock, 0),
    imageUrl: product.imageUrl, status: product.status,
    featured: String(product.featured) === 'true',
    createdAt: product.createdAt, updatedAt: product.updatedAt
  };
}

function safeBakulOrder_(order) {
  if (!order) return null;
  let items = [];
  try { items = JSON.parse(String(order.itemsJson || '[]')); } catch (_) { items = []; }
  let payment = {};
  try { payment = JSON.parse(String(order.sellerPaymentSnapshot || '{}')); } catch (_) { payment = {}; }
  return {
    orderId: order.orderId, receiptNumber: order.receiptNumber,
    createdAt: order.createdAt, updatedAt: order.updatedAt,
    buyerId: order.buyerId, buyerName: order.buyerName, buyerPhone: order.buyerPhone,
    sellerId: order.sellerId, storeName: order.storeName,
    items: items, itemsSubtotal: number_(order.itemsSubtotal, 0),
    discountAmount: number_(order.discountAmount, 0), promoCode: order.promoCode,
    distanceKm: number_(order.distanceKm, 0), shippingFee: number_(order.shippingFee, 0),
    totalAmount: number_(order.totalAmount, 0),
    pickupAddress: order.pickupAddress, pickupLat: order.pickupLat, pickupLng: order.pickupLng,
    dropoffAddress: order.dropoffAddress, dropoffLat: order.dropoffLat, dropoffLng: order.dropoffLng,
    driverId: order.driverId, driverName: order.driverName, orderStatus: order.orderStatus,
    sellerPaymentStatus: order.sellerPaymentStatus, sellerPaymentMethod: order.sellerPaymentMethod,
    sellerPayment: payment, driverFeeSettlement: order.driverFeeSettlement,
    buyerNote: order.buyerNote, sellerNote: order.sellerNote,
    acceptedAt: order.acceptedAt, pickedUpAt: order.pickedUpAt, deliveredAt: order.deliveredAt
  };
}

function safeBakulDriverOrder_(order) {
  const safe = safeBakulOrder_(order);
  if (!safe) return null;
  // Driver needs the pickup contact, but must never receive seller payment details.
  let paymentSnapshot = {};
  try { paymentSnapshot = JSON.parse(String(order.sellerPaymentSnapshot || '{}')); } catch (_) {}
  safe.sellerWhatsApp = phone_(paymentSnapshot.whatsapp || '');
  safe.sellerPayment = {};
  safe.sellerPaymentMethod = '';
  return safe;
}

function sellerRegister_(p) {
  verifyTurnstileToken_(p.turnstileToken, 'seller_register');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const storeName = clean_(p.storeName, 90), ownerName = clean_(p.ownerName, 90);
    const phone = phone_(p.phone), email = clean_(String(p.email || '').toLowerCase(), 120);
    const password = String(p.password || '');
    if (storeName.length < 3 || ownerName.length < 2) return fail_('Nama toko minimal 3 karakter dan nama pemilik minimal 2 karakter.');
    if (!/^0[0-9]{8,14}$/.test(phone)) return fail_('Nomor telepon harus memakai format 08xxxxxxxxxx.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail_('Email toko tidak valid.');
    if (password.length < 10) return fail_('Kata sandi listing minimal 10 karakter.');
    if (records_(TABLES.SELLERS).some(x => String(x.phone) === phone || String(x.email).toLowerCase() === email)) return fail_('Nomor telepon atau email sudah digunakan listing lain.');
    if (!consumeEmailOtp_('seller', email, p.emailOtp)) return fail_('Kode verifikasi email salah atau kedaluwarsa.');
    const salt = Utilities.getUuid();
    const seller = {
      sellerId: randomId_('SLR'), storeName: storeName, ownerName: ownerName,
      phone: phone, email: email, passwordSalt: salt, passwordHash: hashPassword_(password, salt),
      status: 'PENDING', pickupAddress: '', pickupLat: '', pickupLng: '',
      bankName: '', bankAccount: '', bankHolder: '', ewalletName: '', ewalletNumber: '',
      qrisFileId: '', qrisImageUrl: '', whatsapp: phone,
      createdAt: now_(), updatedAt: now_(), approvedAt: '', lastLoginAt: ''
    };
    append_(TABLES.SELLERS, seller);
    return ok_({ registered: true, sellerId: seller.sellerId, status: seller.status,
      message: 'Pendaftaran listing diterima. Akun akan aktif setelah pemeriksaan admin.' });
  } finally { lock.releaseLock(); }
}

function sellerLogin_(p) {
  const phone = phone_(p.phone), password = String(p.password || '');
  if (!phone || !password) return fail_('Nomor telepon dan kata sandi wajib diisi.');
  const seller = records_(TABLES.SELLERS).find(x => phone_(x.phone) === phone);
  if (!seller || hashPassword_(password, seller.passwordSalt) !== String(seller.passwordHash)) return fail_('Nomor telepon atau kata sandi salah.');
  if (seller.status !== 'ACTIVE') return fail_(seller.status === 'PENDING' ? 'Akun listing masih menunggu persetujuan admin.' : 'Akun listing belum dapat digunakan.');
  update_(TABLES.SELLERS, seller._row, { lastLoginAt: now_() });
  return ok_({ token: createSession_('seller', seller.sellerId), seller: safeSeller_(seller) });
}

function sellerMe_(p) {
  const session = session_(p.token, 'seller');
  const seller = find_(TABLES.SELLERS, 'sellerId', session.userId);
  if (!seller || seller.status !== 'ACTIVE') throw new Error('Akun listing tidak aktif.');
  return ok_({ seller: safeSeller_(seller) });
}

function sellerUpdateAccount_(p) {
  const s = session_(p.token, 'seller');
  const seller = find_(TABLES.SELLERS, 'sellerId', s.userId);
  if (!seller || seller.status !== 'ACTIVE') return fail_('Akun listing tidak aktif.');
  const storeName = clean_(p.storeName === undefined ? seller.storeName : p.storeName, 90);
  const ownerName = clean_(p.ownerName === undefined ? seller.ownerName : p.ownerName, 90);
  const phone = phone_(p.phone === undefined ? seller.phone : p.phone);
  const email = normalizeEmail_(p.email === undefined ? seller.email : p.email);
  if (storeName.length < 3) return fail_('Nama toko minimal 3 karakter.');
  if (ownerName.length < 2) return fail_('Nama pemilik minimal 2 karakter.');
  if (!/^0[0-9]{8,14}$/.test(phone)) return fail_('Nomor telepon harus memakai format 08xxxxxxxxxx.');
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 120) return fail_('Email tidak valid.');
  const duplicate = records_(TABLES.SELLERS).find(row => row.sellerId !== seller.sellerId && (phone_(row.phone) === phone || normalizeEmail_(row.email) === email));
  if (duplicate) return fail_('Nomor telepon atau email sudah digunakan listing lain.');
  const emailChanged = email !== normalizeEmail_(seller.email);
  const patch = { storeName: storeName, ownerName: ownerName, phone: phone, email: email, updatedAt: now_() };
  if (p.newPassword !== undefined && String(p.newPassword)) {
    const password = String(p.newPassword);
    if (password.length < 10) return fail_('Kata sandi listing minimal 10 karakter.');
    if (hashPassword_(String(p.currentPassword || ''), seller.passwordSalt) !== String(seller.passwordHash)) return fail_('Kata sandi saat ini tidak cocok. Gunakan kata sandi sementara dari email jika baru melakukan pemulihan.');
    const salt = Utilities.getUuid();
    patch.passwordSalt = salt;
    patch.passwordHash = hashPassword_(password, salt);
    patch.passwordResetAt = now_();
  }
  if (emailChanged && !consumeEmailOtp_('seller', email, p.emailOtp)) return fail_('Kode verifikasi email salah atau kedaluwarsa.');
  update_(TABLES.SELLERS, seller._row, patch);
  return ok_({ seller: safeSeller_(find_(TABLES.SELLERS, 'sellerId', seller.sellerId)) });
}

function saveBakulMedia_(media, label) {
  if (!media || !media.base64) throw new Error('Pilih file gambar terlebih dahulu.');
  const mime = String(media.mimeType || '').toLowerCase();
  if (!['image/jpeg','image/png','image/webp'].includes(mime)) throw new Error('Gambar harus JPG, PNG, atau WEBP.');
  const encoded = String(media.base64).replace(/^data:[^,]+,/, '');
  const bytes = Utilities.base64Decode(encoded);
  if (!bytes.length || bytes.length > 2 * 1024 * 1024) throw new Error('Ukuran gambar maksimal 2 MB setelah kompresi.');
  // Inspect basic file signature; declared MIME alone is not trusted.
  const b = bytes;
  const jpeg = b.length > 3 && (b[0] & 255) === 255 && (b[1] & 255) === 216 && (b[2] & 255) === 255;
  const png = b.length > 8 && (b[0] & 255) === 137 && String.fromCharCode.apply(null, b.slice(1, 4)) === 'PNG';
  const webp = b.length > 12 && String.fromCharCode.apply(null, b.slice(8, 12)) === 'WEBP';
  if (!(mime === 'image/jpeg' && jpeg) && !(mime === 'image/png' && png) && !(mime === 'image/webp' && webp)) throw new Error('Format file gambar tidak sesuai dengan isi file.');
  const folders = DriveApp.getFoldersByName('MyAnjem MyBakul Media');
  const folder = folders.hasNext() ? folders.next() : DriveApp.createFolder('MyAnjem MyBakul Media');
  const ext = mime === 'image/jpeg' ? 'jpg' : mime === 'image/png' ? 'png' : 'webp';
  const blob = Utilities.newBlob(bytes, mime, clean_(label || 'bakul-image', 50) + '-' + Utilities.getUuid().slice(0, 8) + '.' + ext);
  const file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return { fileId: file.getId(), url: '/api/mybakul-image?id=' + encodeURIComponent(file.getId()) };
}

function sellerSaveProfile_(p) {
  const session = session_(p.token, 'seller');
  const seller = find_(TABLES.SELLERS, 'sellerId', session.userId);
  if (!seller || seller.status !== 'ACTIVE') return fail_('Akun listing tidak aktif.');
  const pickupAddress = clean_(p.pickupAddress, 240);
  const pickupLat = number_(p.pickupLat, NaN), pickupLng = number_(p.pickupLng, NaN);
  if (pickupAddress && (!isFinite(pickupLat) || !isFinite(pickupLng) || Math.abs(pickupLat) > 90 || Math.abs(pickupLng) > 180)) return fail_('Pilih titik lokasi toko yang valid untuk menghitung ongkir.');
  const patch = {
    pickupAddress: pickupAddress, pickupLat: pickupAddress ? pickupLat : '', pickupLng: pickupAddress ? pickupLng : '',
    bankName: clean_(p.bankName, 70), bankAccount: clean_(p.bankAccount, 100), bankHolder: clean_(p.bankHolder, 90),
    ewalletName: clean_(p.ewalletName, 50), ewalletNumber: clean_(p.ewalletNumber, 80),
    whatsapp: phone_(p.whatsapp || seller.phone), updatedAt: now_()
  };
  if (p.qrisImage && p.qrisImage.base64) {
    const saved = saveBakulMedia_(p.qrisImage, 'qris');
    patch.qrisFileId = saved.fileId; patch.qrisImageUrl = saved.url;
  }
  update_(TABLES.SELLERS, seller._row, patch);
  return ok_({ seller: safeSeller_(find_(TABLES.SELLERS, 'sellerId', seller.sellerId)) });
}

function publicBakulProducts_(p) {
  const sellerMap = {};
  records_(TABLES.SELLERS).filter(s => s.status === 'ACTIVE').forEach(s => sellerMap[String(s.sellerId)] = s);
  const query = clean_(p.q || '', 100).toLowerCase();
  const category = clean_(p.category || '', 60);
  const sort = String(p.sort || 'popular');
  let products = records_(TABLES.PRODUCTS).filter(x => x.status === 'ACTIVE' && sellerMap[String(x.sellerId)]);
  if (query) products = products.filter(x => [x.name,x.description,x.category,sellerMap[String(x.sellerId)].storeName].join(' ').toLowerCase().includes(query));
  if (category && category !== 'Semua') products = products.filter(x => x.category === category);
  if (sort === 'price-low') products.sort((a,b) => number_(a.price,0)-number_(b.price,0));
  else if (sort === 'price-high') products.sort((a,b) => number_(b.price,0)-number_(a.price,0));
  else products.sort((a,b) => (String(b.featured)==='true' ? 1:0)-(String(a.featured)==='true' ? 1:0) || String(b.createdAt).localeCompare(String(a.createdAt)));
  const categories = Array.from(new Set(products.map(x => String(x.category || 'Lainnya')))).sort();
  return ok_({ products: products.slice(0, 100).map(x => safeBakulProduct_(x, sellerMap[String(x.sellerId)])), categories: categories, total: products.length });
}

function publicBakulProduct_(p) {
  const product = find_(TABLES.PRODUCTS, 'productId', p.productId);
  if (!product || product.status !== 'ACTIVE') return fail_('Produk tidak ditemukan atau sedang tidak tersedia.');
  const seller = find_(TABLES.SELLERS, 'sellerId', product.sellerId);
  if (!seller || seller.status !== 'ACTIVE') return fail_('Toko sedang tidak aktif.');
  return ok_({ product: safeBakulProduct_(product, seller), seller: {
    sellerId: seller.sellerId, storeName: seller.storeName, pickupAddress: seller.pickupAddress, pickupLat: seller.pickupLat, pickupLng: seller.pickupLng,
    whatsapp: seller.whatsapp
  } });
}

function sellerSaveProduct_(p) {
  const session = session_(p.token, 'seller');
  const seller = find_(TABLES.SELLERS, 'sellerId', session.userId);
  if (!seller || seller.status !== 'ACTIVE') return fail_('Akun listing tidak aktif.');
  const name = clean_(p.name, 120), description = clean_(p.description, 2000);
  const category = clean_(p.category || 'Lainnya', 60);
  const price = Math.floor(number_(p.price, NaN)), stock = Math.floor(number_(p.stock, NaN));
  if (name.length < 2) return fail_('Nama produk minimal 2 karakter.');
  if (!Number.isFinite(price) || price < 1 || price > 100000000) return fail_('Harga produk tidak valid.');
  if (!Number.isFinite(stock) || stock < 0 || stock > 100000) return fail_('Stok produk tidak valid.');
  const id = clean_(p.productId || '', 50);
  let existing = id ? find_(TABLES.PRODUCTS, 'productId', id) : null;
  if (existing && String(existing.sellerId) !== String(seller.sellerId)) return fail_('Produk ini bukan milik toko Anda.');
  let imageFileId = existing ? existing.imageFileId : '', imageUrl = existing ? existing.imageUrl : '';
  if (p.image && p.image.base64) { const saved = saveBakulMedia_(p.image, 'product'); imageFileId = saved.fileId; imageUrl = saved.url; }
  if (!imageUrl) return fail_('Foto produk wajib diunggah.');
  const data = { sellerId: seller.sellerId, name: name, description: description, category: category, price: price, stock: stock,
    imageFileId: imageFileId, imageUrl: imageUrl, status: p.status === 'INACTIVE' ? 'INACTIVE' : 'ACTIVE',
    featured: String(p.featured) === 'true', updatedAt: now_() };
  if (existing) update_(TABLES.PRODUCTS, existing._row, data);
  else { data.productId = randomId_('PRD'); data.createdAt = now_(); append_(TABLES.PRODUCTS, data); }
  return ok_({ saved: true });
}

function sellerDeleteProduct_(p) {
  const session = session_(p.token, 'seller');
  const product = find_(TABLES.PRODUCTS, 'productId', p.productId);
  if (!product || String(product.sellerId) !== String(session.userId)) return fail_('Produk tidak ditemukan.');
  update_(TABLES.PRODUCTS, product._row, { status: 'INACTIVE', updatedAt: now_() });
  return ok_({ deleted: true });
}

function sellerSavePromo_(p) {
  const session = session_(p.token, 'seller');
  const seller = find_(TABLES.SELLERS, 'sellerId', session.userId);
  if (!seller || seller.status !== 'ACTIVE') return fail_('Akun listing tidak aktif.');
  const code = clean_(String(p.code || '').toUpperCase(), 24);
  const discountType = String(p.discountType || 'FIXED').toUpperCase();
  const discountValue = number_(p.discountValue, 0);
  if (!/^[A-Z0-9_-]{3,24}$/.test(code)) return fail_('Kode promo 3–24 karakter, hanya huruf/angka/-/_.');
  if (records_(TABLES.BAKUL_PROMOS).some(x => x.sellerId === seller.sellerId && x.code === code)) return fail_('Kode promo sudah digunakan toko ini.');
  if (!['FIXED','PERCENT'].includes(discountType) || discountValue <= 0 || (discountType === 'PERCENT' && discountValue > 100)) return fail_('Nilai diskon tidak valid.');
  const promo = { promoId: randomId_('BPR'), sellerId: seller.sellerId, code: code, description: clean_(p.description, 100),
    discountType: discountType, discountValue: discountValue, minimumOrder: Math.max(0, number_(p.minimumOrder,0)),
    maximumDiscount: Math.max(0, number_(p.maximumDiscount,0)), usageLimit: Math.max(0, Math.floor(number_(p.usageLimit,0))), usedCount: 0,
    startAt: clean_(p.startAt,30), endAt: clean_(p.endAt,30), status: 'ACTIVE', createdAt: now_(), updatedAt: now_() };
  append_(TABLES.BAKUL_PROMOS, promo);
  return ok_({ saved: true, promoId: promo.promoId });
}

function haversineDistanceKm_(lat1, lon1, lat2, lon2) {
  const rad = n => Number(n) * Math.PI / 180;
  const dLat = rad(lat2-lat1), dLon = rad(lon2-lon1);
  const a = Math.sin(dLat/2)**2 + Math.cos(rad(lat1))*Math.cos(rad(lat2))*Math.sin(dLon/2)**2;
  return 6371 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

function createBakulOrder_(p) {
  const session = session_(p.riderToken, 'rider');
  const buyer = find_(TABLES.RIDERS, 'riderId', session.userId);
  if (!buyer || buyer.status !== 'ACTIVE') return fail_('Akun pembeli tidak aktif.');
  const lock = LockService.getScriptLock(); lock.waitLock(20000);
  try {
    const seller = find_(TABLES.SELLERS, 'sellerId', p.sellerId);
    if (!seller || seller.status !== 'ACTIVE') return fail_('Toko tidak tersedia.');
    if (!seller.pickupAddress || !isFinite(number_(seller.pickupLat, NaN)) || !isFinite(number_(seller.pickupLng, NaN))) return fail_('Toko belum melengkapi lokasi pengiriman.');
    const dropoffAddress = clean_(p.dropoffAddress, 240);
    const dropoffLat = number_(p.dropoffLat, NaN), dropoffLng = number_(p.dropoffLng, NaN);
    if (!dropoffAddress || !isFinite(dropoffLat) || !isFinite(dropoffLng) || Math.abs(dropoffLat)>90 || Math.abs(dropoffLng)>180) return fail_('Pilih alamat tujuan yang lengkap dari pencarian lokasi.');
    if (!Array.isArray(p.items) || !p.items.length || p.items.length > 30) return fail_('Keranjang kosong atau terlalu banyak jenis produk.');
    const seen = new Set(), lineItems = [];
    let itemsSubtotal = 0;
    p.items.forEach(entry => {
      const productId = clean_(entry.productId, 50), qty = Math.floor(number_(entry.qty, 0));
      if (!productId || qty < 1 || qty > 99 || seen.has(productId)) throw new Error('Isi keranjang tidak valid.');
      seen.add(productId);
      const product = find_(TABLES.PRODUCTS, 'productId', productId);
      if (!product || product.status !== 'ACTIVE' || String(product.sellerId) !== String(seller.sellerId)) throw new Error('Produk berubah atau tidak lagi tersedia. Perbarui keranjang.');
      if (number_(product.stock,0) < qty) throw new Error('Stok ' + product.name + ' tidak mencukupi.');
      const lineTotal = number_(product.price,0) * qty;
      itemsSubtotal += lineTotal;
      lineItems.push({ productId: product.productId, name: product.name, imageUrl: product.imageUrl, qty: qty, unitPrice: number_(product.price,0), lineTotal: lineTotal });
    });
    const promoCode = clean_(String(p.promoCode || '').toUpperCase(), 24);
    let discountAmount = 0;
    if (promoCode) {
      const promo = records_(TABLES.BAKUL_PROMOS).find(x => x.sellerId === seller.sellerId && x.code === promoCode && x.status === 'ACTIVE');
      if (!promo) return fail_('Kode promo tidak tersedia.');
      const nowMs = Date.now();
      let promoStart = String(promo.startAt || '').trim();
      let promoEnd = String(promo.endAt || '').trim();
      if (/^\d{4}-\d{2}-\d{2}$/.test(promoStart)) promoStart += 'T00:00:00+07:00';
      if (/^\d{4}-\d{2}-\d{2}$/.test(promoEnd)) promoEnd += 'T23:59:59+07:00';
      if (promoStart && new Date(promoStart).getTime() > nowMs) return fail_('Promo belum dimulai.');
      if (promoEnd && new Date(promoEnd).getTime() < nowMs) return fail_('Promo sudah berakhir.');
      if (number_(promo.usageLimit,0)>0 && number_(promo.usedCount,0)>=number_(promo.usageLimit,0)) return fail_('Kuota promo sudah habis.');
      if (itemsSubtotal < number_(promo.minimumOrder,0)) return fail_('Belanja belum mencapai minimum promo.');
      discountAmount = promo.discountType === 'PERCENT' ? Math.round(itemsSubtotal * number_(promo.discountValue,0) / 100) : Math.round(number_(promo.discountValue,0));
      if (number_(promo.maximumDiscount,0)>0) discountAmount = Math.min(discountAmount, number_(promo.maximumDiscount,0));
      discountAmount = Math.min(itemsSubtotal, discountAmount);
    }
    const straightKm = haversineDistanceKm_(number_(seller.pickupLat,0),number_(seller.pickupLng,0),dropoffLat,dropoffLng);
    const distanceKm = Math.max(0.1, Math.min(300, straightKm * 1.25));
    const bakulFareSettings = publicSettings_();
    const bakulIncludedKm = 3; // Kebijakan MyBakul: tarif dasar mencakup jarak sampai 3 km.
    const bakulBaseFare = Math.max(6000, number_(bakulFareSettings.defaultBaseFare, 6000));
    const bakulExtraKm = Math.max(0, Math.ceil(distanceKm - bakulIncludedKm - 1e-9));
    const shippingFee = Math.max(number_(bakulFareSettings.minimumFare, 6000), bakulBaseFare + bakulExtraKm * 1500);
    const totalAmount = Math.max(0, itemsSubtotal - discountAmount) + shippingFee;
    const paymentSnapshot = {
      bankName: seller.bankName, bankAccount: seller.bankAccount, bankHolder: seller.bankHolder,
      ewalletName: seller.ewalletName, ewalletNumber: seller.ewalletNumber,
      qrisImageUrl: seller.qrisImageUrl, whatsapp: seller.whatsapp,
      paymentNotice: 'Pembayaran barang dan ongkir dilakukan langsung kepada penjual. MyAnjem tidak menerima atau memproses dana.'
    };
    if (!paymentSnapshot.bankAccount && !paymentSnapshot.ewalletNumber && !paymentSnapshot.qrisImageUrl) return fail_('Toko belum mengatur informasi pembayaran langsung. Hubungi toko atau pilih toko lain.');
    const chosenPaymentMethod = String(p.paymentMethod || 'TRANSFER').toUpperCase();
    if (chosenPaymentMethod === 'TRANSFER' && !paymentSnapshot.bankAccount) return fail_('Toko belum mengatur rekening bank. Pilih metode pembayaran lain.');
    if (chosenPaymentMethod === 'EWALLET' && !paymentSnapshot.ewalletNumber) return fail_('Toko belum mengatur e-wallet. Pilih metode pembayaran lain.');
    if (chosenPaymentMethod === 'QRIS' && !paymentSnapshot.qrisImageUrl) return fail_('Toko belum mengunggah gambar QRIS. Pilih metode pembayaran lain.');
    if (!['TRANSFER','EWALLET','QRIS'].includes(chosenPaymentMethod)) return fail_('Metode pembayaran langsung tidak valid.');
    const orderId = randomId_('MBK'), receiptNumber = 'MBK-' + Utilities.formatDate(new Date(), Session.getScriptTimeZone() || 'Asia/Jakarta', 'yyyyMMdd') + '-' + orderId.slice(-6);
    const order = { orderId: orderId, receiptNumber: receiptNumber, createdAt: now_(), updatedAt: now_(),
      buyerId: buyer.riderId, buyerName: buyer.name, buyerPhone: buyer.phone, sellerId: seller.sellerId, storeName: seller.storeName,
      itemsJson: JSON.stringify(lineItems), itemsSubtotal: itemsSubtotal, discountAmount: discountAmount, promoCode: promoCode,
      distanceKm: distanceKm, shippingFee: shippingFee, totalAmount: totalAmount,
      pickupAddress: seller.pickupAddress, pickupLat: seller.pickupLat, pickupLng: seller.pickupLng,
      dropoffAddress: dropoffAddress, dropoffLat: dropoffLat, dropoffLng: dropoffLng,
      driverId: '', driverName: '', orderStatus: 'WAITING_SELLER_PAYMENT', sellerPaymentStatus: 'WAITING_DIRECT_PAYMENT',
      sellerPaymentMethod: chosenPaymentMethod, sellerPaymentSnapshot: JSON.stringify(paymentSnapshot),
      driverFeeSettlement: 'UNPAID_DIRECT_TO_DRIVER', buyerNote: clean_(p.buyerNote, 500), sellerNote: '',
      acceptedAt: '', pickedUpAt: '', deliveredAt: '' };
    const promoToUpdate = promoCode ? records_(TABLES.BAKUL_PROMOS).find(x => String(x.sellerId) === String(seller.sellerId) && x.code === promoCode && x.status === 'ACTIVE') : null;
    const decremented = [];
    let promoIncremented = false;
    try {
      lineItems.forEach(item => {
        const product = find_(TABLES.PRODUCTS, 'productId', item.productId);
        if (!product || number_(product.stock,0) < item.qty) throw new Error('Stok berubah ketika pesanan sedang diproses. Silakan coba kembali.');
        update_(TABLES.PRODUCTS, product._row, { stock: number_(product.stock,0)-item.qty, updatedAt: now_() });
        decremented.push({ productId: product.productId, qty: item.qty });
      });
      // Update promo usage before committing the order row, then compensate if
      // the order write fails. All operations are protected by ScriptLock.
      if (promoToUpdate) {
        update_(TABLES.BAKUL_PROMOS, promoToUpdate._row, { usedCount: number_(promoToUpdate.usedCount,0)+1, updatedAt: now_() });
        promoIncremented = true;
      }
      append_(TABLES.BAKUL_ORDERS, order);
      // Event logging must not turn a committed order into a reported failure.
      try {
        append_(TABLES.BAKUL_EVENTS, { eventId: randomId_('BEV'), orderId: orderId, actorType: 'BUYER', actorId: buyer.riderId, eventType: 'ORDER_CREATED', message: 'Pesanan dibuat. Pembeli membayar langsung ke penjual.', createdAt: now_() });
      } catch (eventError) {
        console.warn('MyBakul order event could not be recorded: ' + eventError);
      }
    } catch (commitError) {
      // If the order row was written before an upstream Sheets error surfaced,
      // mark it cancelled so it cannot be dispatched without a matching stock reservation.
      try {
        const persistedOrder = find_(TABLES.BAKUL_ORDERS, 'orderId', orderId);
        if (persistedOrder) update_(TABLES.BAKUL_ORDERS, persistedOrder._row, {
          orderStatus: 'CANCELLED', sellerPaymentStatus: 'NOT_PROCESSED',
          sellerNote: 'Dibatalkan otomatis karena penyimpanan checkout gagal.', updatedAt: now_()
        });
      } catch (rollbackOrderError) {
        console.error('MyBakul order rollback warning: ' + rollbackOrderError);
      }
      if (promoIncremented && promoToUpdate) {
        try {
          const currentPromo = find_(TABLES.BAKUL_PROMOS, 'promoId', promoToUpdate.promoId);
          if (currentPromo) update_(TABLES.BAKUL_PROMOS, currentPromo._row, { usedCount: Math.max(0, number_(currentPromo.usedCount,0)-1), updatedAt: now_() });
        } catch (rollbackPromoError) {
          console.error('MyBakul promo rollback warning: ' + rollbackPromoError);
        }
      }
      decremented.forEach(item => {
        try {
          const product = find_(TABLES.PRODUCTS, 'productId', item.productId);
          if (product) update_(TABLES.PRODUCTS, product._row, { stock: number_(product.stock,0)+item.qty, updatedAt: now_() });
        } catch (rollbackStockError) {
          console.error('MyBakul stock rollback warning: ' + rollbackStockError);
        }
      });
      throw commitError;
    }
    return ok_({ order: safeBakulOrder_(order) });
  } finally { lock.releaseLock(); }
}

function buyerBakulOrders_(p) {
  const session = session_(p.riderToken, 'rider');
  const orders = records_(TABLES.BAKUL_ORDERS).filter(x => String(x.buyerId) === String(session.userId)).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,100);
  return ok_({ orders: orders.map(safeBakulOrder_) });
}

function sellerDashboard_(p) {
  const session = session_(p.token, 'seller');
  const seller = find_(TABLES.SELLERS, 'sellerId', session.userId);
  if (!seller || seller.status !== 'ACTIVE') throw new Error('Akun listing tidak aktif.');
  const products = records_(TABLES.PRODUCTS).filter(x => String(x.sellerId) === String(seller.sellerId)).sort((a,b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  const orders = records_(TABLES.BAKUL_ORDERS).filter(x => String(x.sellerId) === String(seller.sellerId)).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,100);
  const promos = records_(TABLES.BAKUL_PROMOS).filter(x => String(x.sellerId) === String(seller.sellerId));
  return ok_({ seller: safeSeller_(seller), products: products.map(x => safeBakulProduct_(x,seller)), orders: orders.map(safeBakulOrder_), promos: promos,
    stats: { products: products.length, lowStock: products.filter(x=>number_(x.stock,0)<=5 && x.status==='ACTIVE').length,
      orders: orders.length, needsAction: orders.filter(x=>['WAITING_SELLER_PAYMENT','PROCESSING'].includes(x.orderStatus)).length,
      sales: orders.filter(x=>x.sellerPaymentStatus==='PAID_DIRECT').reduce((sum,x)=>sum+number_(x.itemsSubtotal,0)-number_(x.discountAmount,0),0) } });
}

function sellerOrderAction_(p) {
  const session = session_(p.token, 'seller');
  const lock = LockService.getScriptLock(); lock.waitLock(10000);
  try {
    const order = find_(TABLES.BAKUL_ORDERS, 'orderId', p.orderId);
    if (!order || String(order.sellerId) !== String(session.userId)) return fail_('Pesanan tidak ditemukan di toko Anda.');
    const action = String(p.action || '');
    const patch = { updatedAt: now_() };
    if (action === 'confirm_payment') {
      if (order.orderStatus !== 'WAITING_SELLER_PAYMENT') return fail_('Pesanan bukan menunggu konfirmasi pembayaran.');
      patch.sellerPaymentStatus = 'PAID_DIRECT'; patch.orderStatus = 'PROCESSING';
    } else if (action === 'mark_ready') {
      if (order.orderStatus !== 'PROCESSING' || order.sellerPaymentStatus !== 'PAID_DIRECT') return fail_('Konfirmasi pembayaran langsung terlebih dahulu.');
      patch.orderStatus = 'READY';
    } else if (action === 'cancel') {
      if (!['WAITING_SELLER_PAYMENT','PROCESSING'].includes(order.orderStatus)) return fail_('Pesanan tidak dapat dibatalkan pada tahap ini.');
      patch.orderStatus = 'CANCELLED'; patch.sellerNote = clean_(p.note || 'Dibatalkan oleh penjual.', 300);
      let items = []; try { items = JSON.parse(order.itemsJson || '[]'); } catch (_) {}
      items.forEach(item => { const product=find_(TABLES.PRODUCTS,'productId',item.productId); if(product) update_(TABLES.PRODUCTS,product._row,{stock:number_(product.stock,0)+number_(item.qty,0),updatedAt:now_()}); });
    } else if (action === 'confirm_driver_fee') {
      if (order.orderStatus !== 'DELIVERED') return fail_('Biaya driver hanya dapat dikonfirmasi setelah pengiriman selesai.');
      patch.driverFeeSettlement = 'PAID_DIRECT';
    } else return fail_('Aksi penjual tidak dikenal.');
    update_(TABLES.BAKUL_ORDERS, order._row, patch);
    append_(TABLES.BAKUL_EVENTS, { eventId: randomId_('BEV'), orderId: order.orderId, actorType: 'SELLER', actorId: session.userId, eventType: action.toUpperCase(), message: action === 'confirm_payment' ? 'Penjual mengonfirmasi pembayaran langsung.' : action === 'mark_ready' ? 'Pesanan siap diambil driver.' : action === 'confirm_driver_fee' ? 'Penjual menandai ongkir sudah dibayarkan langsung ke driver.' : 'Pesanan dibatalkan penjual.', createdAt: now_() });
    return ok_({ order: safeBakulOrder_(find_(TABLES.BAKUL_ORDERS, 'orderId', order.orderId)) });
  } finally { lock.releaseLock(); }
}

function bakulDriverAction_(p) {
  const session = session_(p.token, 'driver');
  const lock = LockService.getScriptLock(); lock.waitLock(15000);
  try {
    const driver = find_(TABLES.DRIVERS, 'driverId', session.userId);
    const order = find_(TABLES.BAKUL_ORDERS, 'orderId', p.orderId);
    if (!driver || !order) return fail_('Pesanan atau akun driver tidak ditemukan.');
    if (driver.vehicleType !== 'Motor') return fail_('Pengiriman MyBakul hanya tersedia untuk driver motor. Driver mobil tidak dapat mengambil order ini.');
    if (driver.status !== 'APPROVED' || String(driver.online) !== 'true') return fail_('Akun driver harus terverifikasi dan berstatus online.');
    const action = String(p.action || '');
    const isBroadcast = order.orderStatus === 'READY' && !String(order.driverId || '');
    if (action !== 'accept' && action !== 'decline' && String(order.driverId) !== String(driver.driverId)) return fail_('Pesanan ini bukan untuk akun Anda.');
    if (action === 'accept') {
      if (!isBroadcast) return fail_('Pesanan sudah diambil driver lain atau belum siap.');
      const busyRide = records_(TABLES.ORDERS).some(x=>String(x.driverId)===String(driver.driverId)&&['ACCEPTED','ARRIVED','ON_TRIP'].includes(x.orderStatus));
      const busyDelivery = records_(TABLES.BAKUL_ORDERS).some(x=>String(x.driverId)===String(driver.driverId)&&['ACCEPTED','PICKED_UP'].includes(x.orderStatus));
      if (busyRide || busyDelivery) return fail_('Selesaikan tugas aktif terlebih dahulu.');
      update_(TABLES.BAKUL_ORDERS, order._row, { driverId: driver.driverId, driverName: driver.name, orderStatus: 'ACCEPTED', acceptedAt: now_(), updatedAt: now_() });
    } else if (action === 'decline') {
      if (!isBroadcast) return fail_('Tawaran tidak lagi tersedia.');
      append_(TABLES.BAKUL_EVENTS, { eventId: randomId_('BEV'), orderId: order.orderId, actorType: 'DRIVER', actorId: driver.driverId, eventType: 'DRIVER_DECLINED', message: 'Driver melewati tawaran pengiriman.', createdAt: now_() });
      return ok_({ declined: true });
    } else if (action === 'pickup') {
      if (order.orderStatus !== 'ACCEPTED') return fail_('Pengambilan hanya dapat dicatat setelah menerima order.');
      update_(TABLES.BAKUL_ORDERS, order._row, { orderStatus: 'PICKED_UP', pickedUpAt: now_(), updatedAt: now_() });
    } else if (action === 'complete') {
      if (order.orderStatus !== 'PICKED_UP') return fail_('Pesanan belum diambil dari penjual.');
      update_(TABLES.BAKUL_ORDERS, order._row, { orderStatus: 'DELIVERED', deliveredAt: now_(), updatedAt: now_(), driverFeeSettlement: 'UNPAID_DIRECT_TO_DRIVER' });
    } else if (action === 'cancel') {
      if (order.orderStatus !== 'ACCEPTED') return fail_('Order tidak dapat dilepas setelah diambil dari penjual.');
      update_(TABLES.BAKUL_ORDERS, order._row, { orderStatus: 'READY', driverId: '', driverName: '', updatedAt: now_() });
    } else return fail_('Aksi driver MyBakul tidak dikenal.');
    append_(TABLES.BAKUL_EVENTS, { eventId: randomId_('BEV'), orderId: order.orderId, actorType: 'DRIVER', actorId: driver.driverId, eventType: action.toUpperCase(), message: action === 'accept' ? 'Driver motor mengambil tawaran pengiriman.' : action === 'pickup' ? 'Barang diambil dari toko.' : action === 'complete' ? 'Barang telah diantar ke pembeli.' : 'Driver melepas tugas sebelum mengambil barang.', createdAt: now_() });
    return ok_({ order: safeBakulDriverOrder_(find_(TABLES.BAKUL_ORDERS, 'orderId', order.orderId)) });
  } finally { lock.releaseLock(); }
}

function adminBakulDashboard_(p) {
  session_(p.token, 'admin');
  const sellers = records_(TABLES.SELLERS).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const products = records_(TABLES.PRODUCTS).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)));
  const orders = records_(TABLES.BAKUL_ORDERS).sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt))).slice(0,200);
  return ok_({ sellers: sellers.map(safeSeller_), products: products.map(x=>safeBakulProduct_(x,find_(TABLES.SELLERS,'sellerId',x.sellerId))), orders: orders.map(safeBakulOrder_),
    stats: { sellers: sellers.length, pendingSellers: sellers.filter(x=>x.status==='PENDING').length, activeProducts: products.filter(x=>x.status==='ACTIVE').length, orders: orders.length } });
}

function adminBakulAction_(p) {
  session_(p.token, 'admin');
  const action = String(p.action || '');
  if (action === 'seller_status') {
    const seller = find_(TABLES.SELLERS, 'sellerId', p.sellerId);
    if (!seller) return fail_('Listing tidak ditemukan.');
    const status = String(p.status || '');
    if (!['ACTIVE','SUSPENDED','REJECTED'].includes(status)) return fail_('Status listing tidak valid.');
    update_(TABLES.SELLERS, seller._row, { status: status, approvedAt: status === 'ACTIVE' ? now_() : seller.approvedAt, updatedAt: now_() });
    auditAdmin_('bakulSellerStatus','SELLER',seller.sellerId,'Status listing diubah: '+status);
    return ok_({ updated: true });
  }
  if (action === 'product_status') {
    const product = find_(TABLES.PRODUCTS, 'productId', p.productId);
    if (!product) return fail_('Produk tidak ditemukan.');
    const status = String(p.status || 'INACTIVE');
    if (!['ACTIVE','INACTIVE'].includes(status)) return fail_('Status produk tidak valid.');
    update_(TABLES.PRODUCTS, product._row, { status: status, updatedAt: now_() });
    auditAdmin_('bakulProductStatus','PRODUCT',product.productId,'Status produk diubah: '+status);
    return ok_({ updated: true });
  }
  return fail_('Aksi admin MyBakul tidak dikenal.');
}


function ok_(data) { return Object.assign({ ok: true }, data || {}); }
function fail_(message) { return { ok: false, message: String(message || 'Permintaan gagal.') }; }
function clean_(v, max) { return String(v == null ? '' : v).replace(/[<>]/g, '').trim().substring(0, max || 200); }

function phone_(v) {
  let phone = String(v == null ? '' : v)
    .trim()
    .replace(/[^0-9+]/g, '');

  // Format internasional Indonesia menjadi format lokal.
  if (phone.startsWith('+62')) {
    phone = '0' + phone.substring(3);
  } else if (phone.startsWith('62')) {
    phone = '0' + phone.substring(2);
  }

  // Pulihkan angka 0 yang mungkin hilang akibat format Spreadsheet.
  if (/^8\d{8,12}$/.test(phone)) {
    phone = '0' + phone;
  }
  // Selalu simpan dalam bentuk string lokal 08..., bukan angka spreadsheet.

  return phone;
}

function number_(v, fallback) { const n = Number(v); return isFinite(n) ? n : fallback; }
function roundTo500_(n) { return Math.ceil(n / 500) * 500; }


function diagnoseDriverAccount(phone) {
  const target = phone_(phone);
  const drivers = records_(TABLES.DRIVERS);

  const d = drivers.find(function(x) {
    return phone_(x.phone) === target;
  });

  if (!d) {
    Logger.log('HASIL: DRIVER TIDAK DITEMUKAN');
    Logger.log('Nomor pencarian: ' + target);
    return;
  }

  Logger.log('HASIL: DRIVER DITEMUKAN');
  Logger.log('ID: ' + d.driverId);
  Logger.log('Nama: ' + d.name);
  Logger.log('Nomor tersimpan: ' + d.phone);
  Logger.log('Nomor normalisasi: ' + phone_(d.phone));
  Logger.log('Status: ' + d.status);
  Logger.log('Salt tersedia: ' + Boolean(d.passwordSalt));
  Logger.log('Hash tersedia: ' + Boolean(d.passwordHash));
  Logger.log('Panjang hash: ' + String(d.passwordHash || '').length);
}
