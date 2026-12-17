/* ============================================================================
 * js/pp-core.js — ฐานข้อมูลกลาง 4-Tier Sync (IndexedDB + localStorage + API/SSE + Firebase/R2)
 * + ตัวบีบอัด WebP ไม่จำกัด + แปะลายน้ำ + คำนวณอสังหาฯ + ตรวจย้อนหลัง วัน/เดือน/ปี + Audit Log
 * ============================================================================ */
(function (global) {
  'use strict';

  const DB_LS_KEY = 'pppropertysakon_master_db_v1';
  const FAV_LS_KEY = 'pppropertysakon_favorites_v1';
  const CMP_LS_KEY = 'pppropertysakon_compare_v1';
  const LANG_LS_KEY = 'pppropertysakon_lang_v1';
  const IDB_NAME = 'PPPropertySakonMediaDB';
  const IDB_STORE = 'images';

  const PROVINCE_CODES = {
    'สกลนคร': 'SKN',
    'นครพนม': 'NKP',
    'มุกดาหาร': 'MDH',
    'อุดรธานี': 'UDN',
    'กาฬสินธุ์': 'KSN',
    'ร้อยเอ็ด': 'RET',
    'ขอนแก่น': 'KKN'
  };

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function isLocalServerMode() {
    try {
      return (location.protocol === 'http:' || location.protocol === 'https:') &&
        (location.hostname === 'localhost' || location.hostname === '127.0.0.1');
    } catch (e) {
      return false;
    }
  }

  function getRuntimePlatform() {
    try {
      if (location.protocol === 'file:') return 'Explorer (file:///)';
      if (isLocalServerMode()) return 'Localhost (' + location.host + ')';
      return 'Online (' + location.host + ')';
    } catch (e) {
      return 'Offline';
    }
  }

  function getTodayThaiDate(dateObj) {
    const d = dateObj ? new Date(dateObj) : new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return dd + '/' + mm + '/' + yyyy;
  }

  function toIsoDate(dateObj) {
    const d = dateObj ? new Date(dateObj) : new Date();
    const dd = String(d.getDate()).padStart(2, '0');
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const yyyy = d.getFullYear();
    return yyyy + '-' + mm + '-' + dd;
  }

  function formatNumber(n) {
    const num = Number(n);
    if (!isFinite(num)) return '0';
    return Math.round(num).toLocaleString('th-TH');
  }

  function formatPrice(n) {
    const num = Number(n);
    if (!isFinite(num) || num <= 0) return 'ติดต่อสอบถาม';
    if (num >= 1000000) {
      const m = num / 1000000;
      const fixed = Number.isInteger(m) ? m.toString() : m.toFixed(2).replace(/\.?0+$/, '');
      return '฿' + formatNumber(num) + ' (' + fixed + ' ลบ.)';
    }
    return '฿' + formatNumber(num);
  }

  function formatPriceShort(n) {
    const num = Number(n);
    if (!isFinite(num) || num <= 0) return 'สอบถามราคา';
    return '฿' + formatNumber(num);
  }

  function raiNganWahToSqw(rai, ngan, sqw) {
    const r = Number(rai) || 0;
    const g = Number(ngan) || 0;
    const w = Number(sqw) || 0;
    return Math.max(0, (r * 400) + (g * 100) + w);
  }

  function formatLandArea(rai, ngan, sqw) {
    const r = Number(rai) || 0;
    const g = Number(ngan) || 0;
    const w = Number(sqw) || 0;
    const parts = [];
    if (r > 0) parts.push(r + ' ไร่');
    if (g > 0) parts.push(g + ' งาน');
    if (w > 0 || parts.length === 0) parts.push(w + ' ตร.ว.');
    return parts.join(' ');
  }

  function calcPricePerSqw(price, rai, ngan, sqw) {
    const totalSqw = raiNganWahToSqw(rai, ngan, sqw);
    if (!totalSqw || !price) return 0;
    return Math.round(Number(price) / totalSqw);
  }

  function calcPricePerRai(price, rai, ngan, sqw) {
    const totalSqw = raiNganWahToSqw(rai, ngan, sqw);
    if (!totalSqw || !price) return 0;
    return Math.round((Number(price) / totalSqw) * 400);
  }

  function calcMortgage(price, downPercent, annualRatePercent, years) {
    const p = Math.max(0, Number(price) || 0);
    const downAmt = p * ((Number(downPercent) || 0) / 100);
    const loan = Math.max(0, p - downAmt);
    const months = Math.max(1, (Number(years) || 30) * 12);
    const monthlyRate = ((Number(annualRatePercent) || 0) / 100) / 12;
    let monthly = 0;
    if (monthlyRate === 0) {
      monthly = loan / months;
    } else {
      const factor = Math.pow(1 + monthlyRate, months);
      monthly = loan * (monthlyRate * factor) / (factor - 1);
    }
    return {
      downAmount: Math.round(downAmt),
      loanAmount: Math.round(loan),
      monthlyPayment: Math.round(monthly),
      totalPayment: Math.round(monthly * months),
      totalInterest: Math.round((monthly * months) - loan)
    };
  }

  function calcBuildBudget(sqm, ratePerSqm) {
    const area = Math.max(0, Number(sqm) || 0);
    const rate = Math.max(0, Number(ratePerSqm) || 13500);
    const base = Math.round(area * rate);
    return {
      area: area,
      rate: rate,
      estimatedBudget: base,
      lowRange: Math.round(base * 0.95),
      highRange: Math.round(base * 1.08)
    };
  }

  function calcTransferFees(appraisedPrice, salePrice, heldOver5Years) {
    const base = Math.max(Number(appraisedPrice) || 0, Number(salePrice) || 0);
    const transferFee = Math.round(base * 0.02);
    const stampOrSbt = heldOver5Years ? Math.round(base * 0.005) : Math.round(base * 0.033);
    const stampLabel = heldOver5Years ? 'อากรแสตมป์ (0.5%)' : 'ภาษีธุรกิจเฉพาะ (3.3%)';
    const mortgageFee = Math.round(base * 0.01);
    return {
      transferFee: transferFee,
      transferHalf: Math.round(transferFee / 2),
      stampOrSbt: stampOrSbt,
      stampLabel: stampLabel,
      mortgageFee: mortgageFee,
      totalEstimate: transferFee + stampOrSbt
    };
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ==========================================================================
   * IndexedDB Media Store — เก็บรูปภาพ WebP ไม่จำกัดโหมดออฟไลน์ (file:///)
   * ========================================================================== */
  let idbPromise = null;
  function openMediaDB() {
    if (idbPromise) return idbPromise;
    idbPromise = new Promise(function (resolve) {
      if (!global.indexedDB) { resolve(null); return; }
      try {
        const req = global.indexedDB.open(IDB_NAME, 1);
        req.onupgradeneeded = function (e) {
          const db = e.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'id' });
          }
        };
        req.onsuccess = function (e) { resolve(e.target.result); };
        req.onerror = function () { resolve(null); };
      } catch (e) {
        resolve(null);
      }
    });
    return idbPromise;
  }

  const mediaCache = new Map();

  async function saveMediaToIDB(id, dataUrl) {
    mediaCache.set(id, dataUrl);
    const db = await openMediaDB();
    if (!db) return false;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(IDB_STORE, 'readwrite');
        tx.objectStore(IDB_STORE).put({ id: id, dataUrl: dataUrl, savedAt: new Date().toISOString() });
        tx.oncomplete = function () { resolve(true); };
        tx.onerror = function () { resolve(false); };
      } catch (e) { resolve(false); }
    });
  }

  async function getMediaFromIDB(id) {
    if (mediaCache.has(id)) return mediaCache.get(id);
    const db = await openMediaDB();
    if (!db) return null;
    return new Promise(function (resolve) {
      try {
        const tx = db.transaction(IDB_STORE, 'readonly');
        const req = tx.objectStore(IDB_STORE).get(id);
        req.onsuccess = function () {
          const val = req.result ? req.result.dataUrl : null;
          if (val) mediaCache.set(id, val);
          resolve(val);
        };
        req.onerror = function () { resolve(null); };
      } catch (e) { resolve(null); }
    });
  }

  async function resolveImageUrl(url) {
    if (!url) return 'assets/images/hero-isan-estate.jpg';
    if (String(url).startsWith('idb://')) {
      const id = String(url).slice(6);
      const dataUrl = await getMediaFromIDB(id);
      return dataUrl || 'assets/images/hero-isan-estate.jpg';
    }
    return url;
  }

  async function hydrateImagesInContainer(rootEl) {
    if (!rootEl) return;
    const imgs = rootEl.querySelectorAll('img[data-idb-src]');
    for (let i = 0; i < imgs.length; i++) {
      const img = imgs[i];
      const raw = img.getAttribute('data-idb-src');
      const resolved = await resolveImageUrl(raw);
      if (resolved) img.src = resolved;
    }
  }

  /* ==========================================================================
   * Client-Side Image Compression (WebP) + Optional Watermark
   * ========================================================================== */
  function processUploadedImage(file, options) {
    const opts = Object.assign({ maxWidth: 1600, quality: 0.84, watermarkText: '' }, options || {});
    return new Promise(function (resolve, reject) {
      const reader = new FileReader();
      reader.onerror = function () { reject(new Error('อ่านไฟล์รูปไม่สำเร็จ')); };
      reader.onload = function (ev) {
        const img = new Image();
        img.onerror = function () { reject(new Error('ไฟล์ไม่ใช่รูปภาพที่รองรับ')); };
        img.onload = function () {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > opts.maxWidth) {
            h = Math.round(h * (opts.maxWidth / w));
            w = opts.maxWidth;
          }
          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, w, h);

          if (opts.watermarkText) {
            const fontSize = Math.max(15, Math.round(w * 0.022));
            ctx.save();
            ctx.font = '700 ' + fontSize + 'px "Sarabun", "Segoe UI", sans-serif';
            const padX = Math.round(fontSize * 0.8);
            const padY = Math.round(fontSize * 0.45);
            const textW = ctx.measureText(opts.watermarkText).width;
            const boxW = textW + padX * 2;
            const boxH = fontSize + padY * 2;
            const x = w - boxW - Math.round(w * 0.02);
            const y = h - boxH - Math.round(h * 0.025);
            ctx.fillStyle = 'rgba(11, 59, 44, 0.72)';
            ctx.beginPath();
            ctx.roundRect ? ctx.roundRect(x, y, boxW, boxH, 8) : ctx.rect(x, y, boxW, boxH);
            ctx.fill();
            ctx.strokeStyle = 'rgba(229, 193, 88, 0.9)';
            ctx.lineWidth = 1.5;
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.textBaseline = 'middle';
            ctx.fillText(opts.watermarkText, x + padX, y + boxH / 2);
            ctx.restore();
          }

          let out = canvas.toDataURL('image/webp', opts.quality);
          if (!out || out.indexOf('data:image/webp') !== 0) {
            out = canvas.toDataURL('image/jpeg', opts.quality);
          }
          resolve({ dataUrl: out, width: w, height: h, bytes: Math.round((out.length * 3) / 4) });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* ==========================================================================
   * Master Database Store + 4-Tier Auto-Sync
   * ========================================================================== */
  function createDefaultDB() {
    const D = global.PP_DATA;
    return {
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      settings: deepClone(D.DEFAULT_SETTINGS),
      properties: deepClone(D.DEFAULT_PROPERTIES),
      leads: [],
      articles: deepClone(D.DEFAULT_ARTICLES),
      auditLogs: [
        {
          id: 'log-init',
          date: getTodayThaiDate(),
          isoDate: toIsoDate(),
          timestamp: new Date().toISOString(),
          actor: 'System',
          action: 'INIT',
          target: 'www.pppropertysakon.website v1.0',
          detail: 'เริ่มต้นระบบฐานข้อมูลรุ่นที่ 1 พร้อมโครงสร้างรองรับรุ่นที่ 2 (ปลอดข้อมูลเบอร์/อีเมลส่วนตัว)'
        }
      ],
      // โครงสร้างฐานข้อมูลเผื่อรุ่นที่ 2 (ใบจอง / ใบเสนอราคา / ใบเสร็จ / ค่านายหน้า / รายรับ-รายจ่ายก่อสร้าง)
      v2_documents: {
        reservations: [],
        quotations: [],
        receipts: [],
        commissions: [],
        constructionLedger: []
      }
    };
  }

  function loadDBSync() {
    try {
      const raw = localStorage.getItem(DB_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = createDefaultDB();
        parsed.settings = Object.assign({}, def.settings, parsed.settings || {});
        parsed.settings.cloudConfig = Object.assign({}, def.settings.cloudConfig, parsed.settings.cloudConfig || {});
        // เติมข้อมูลติดต่อทางการของกิจการอัตโนมัติเฉพาะช่องที่ยังเป็นค่าว่างเดิม (ไม่ทับค่าที่แอดมินแก้เอง)
        if (!parsed.settings.contactNames) parsed.settings.contactNames = def.settings.contactNames;
        if (!parsed.settings.phoneMain) parsed.settings.phoneMain = def.settings.phoneMain;
        if (!parsed.settings.email) parsed.settings.email = def.settings.email;
        if (!parsed.settings.lineId) parsed.settings.lineId = def.settings.lineId;
        if (!parsed.settings.lineUrl) parsed.settings.lineUrl = def.settings.lineUrl;
        if (!parsed.settings.facebookUrl) parsed.settings.facebookUrl = def.settings.facebookUrl;
        if (!parsed.settings.domain) parsed.settings.domain = def.settings.domain;
        if (!parsed.settings.officeAddress || parsed.settings.officeAddress.indexOf('ระบุที่อยู่สำนักงาน') !== -1) {
          parsed.settings.officeAddress = def.settings.officeAddress;
        }
        if (!Array.isArray(parsed.settings.salesTeam) || parsed.settings.salesTeam.length === 0) {
          parsed.settings.salesTeam = deepClone(def.settings.salesTeam);
        }
        if (!Array.isArray(parsed.properties)) parsed.properties = def.properties;
        if (!Array.isArray(parsed.leads)) parsed.leads = [];
        if (!Array.isArray(parsed.articles)) parsed.articles = def.articles;
        if (!Array.isArray(parsed.auditLogs)) parsed.auditLogs = def.auditLogs;
        if (!parsed.v2_documents) parsed.v2_documents = def.v2_documents;
        return parsed;
      }
    } catch (e) {}
    const fresh = createDefaultDB();
    try { localStorage.setItem(DB_LS_KEY, JSON.stringify(fresh)); } catch (e) {}
    return fresh;
  }

  let currentDB = loadDBSync();
  const listeners = new Set();

  function notifyListeners(source) {
    listeners.forEach(function (fn) {
      try { fn(currentDB, source || 'local'); } catch (e) {}
    });
  }

  function subscribe(fn) {
    listeners.add(fn);
    return function () { listeners.delete(fn); };
  }

  function appendAudit(db, actor, action, target, detail) {
    db.auditLogs.unshift({
      id: 'log-' + Date.now() + '-' + Math.random().toString(36).slice(2, 6),
      date: getTodayThaiDate(),
      isoDate: toIsoDate(),
      timestamp: new Date().toISOString(),
      actor: actor || 'Admin',
      action: action,
      target: target,
      detail: detail || ''
    });
    if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
  }

  async function saveDB(db, meta) {
    db.updatedAt = new Date().toISOString();
    currentDB = db;
    try {
      localStorage.setItem(DB_LS_KEY, JSON.stringify(db));
    } catch (e) {
      console.warn('localStorage quota warning:', e);
    }
    notifyListeners('local');

    // Tier 2: Sync to Localhost Master Server API if running on localhost
    if (isLocalServerMode()) {
      try {
        fetch('/api/db', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(db)
        }).catch(function () {});
      } catch (e) {}
    }

    // Tier 4: Firebase Realtime Database REST Sync (if configured in Admin Settings)
    const fbUrl = db.settings && db.settings.cloudConfig && db.settings.cloudConfig.firebaseDatabaseUrl;
    if (fbUrl && fbUrl.startsWith('https://')) {
      try {
        const cleanUrl = fbUrl.replace(/\/+$/, '') + '/pppropertysakon_db.json';
        fetch(cleanUrl, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(db)
        }).catch(function () {});
      } catch (e) {}
    }

    // Channel 3: Outbound Webhook (if configured and event provided)
    const webhookUrl = db.settings && db.settings.cloudConfig && db.settings.cloudConfig.webhookUrl;
    if (webhookUrl && webhookUrl.startsWith('https://') && meta && meta.webhookEvent) {
      try {
        fetch(webhookUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            event: meta.webhookEvent,
            domain: db.settings.domain,
            timestamp: db.updatedAt,
            payload: meta.payload || {}
          })
        }).catch(function () {});
      } catch (e) {}
    }
    return db;
  }

  async function initSync() {
    // Cross-tab browser sync
    global.addEventListener('storage', function (ev) {
      if (ev.key === DB_LS_KEY && ev.newValue) {
        try {
          currentDB = JSON.parse(ev.newValue);
          notifyListeners('storage-tab');
        } catch (e) {}
      }
    });

    // Pull from Localhost Master Server + SSE Live Stream
    if (isLocalServerMode()) {
      try {
        const res = await fetch('/api/db');
        if (res.ok) {
          const remote = await res.json();
          if (remote && remote.updatedAt && (!currentDB.updatedAt || remote.updatedAt > currentDB.updatedAt)) {
            currentDB = remote;
            try { localStorage.setItem(DB_LS_KEY, JSON.stringify(remote)); } catch (e) {}
            notifyListeners('server-pull');
          }
        }
      } catch (e) {}

      try {
        const es = new EventSource('/api/events');
        es.onmessage = function (ev) {
          try {
            const msg = JSON.parse(ev.data);
            if (msg && msg.type === 'db_updated' && msg.data) {
              currentDB = msg.data;
              try { localStorage.setItem(DB_LS_KEY, JSON.stringify(msg.data)); } catch (e) {}
              notifyListeners('sse');
            }
          } catch (e) {}
        };
      } catch (e) {}
    }

    // Pull from Firebase Realtime DB if configured
    const fbUrl = currentDB.settings && currentDB.settings.cloudConfig && currentDB.settings.cloudConfig.firebaseDatabaseUrl;
    if (fbUrl && fbUrl.startsWith('https://')) {
      try {
        const cleanUrl = fbUrl.replace(/\/+$/, '') + '/pppropertysakon_db.json';
        const res = await fetch(cleanUrl);
        if (res.ok) {
          const remote = await res.json();
          if (remote && remote.updatedAt && (!currentDB.updatedAt || remote.updatedAt > currentDB.updatedAt)) {
            currentDB = remote;
            try { localStorage.setItem(DB_LS_KEY, JSON.stringify(remote)); } catch (e) {}
            notifyListeners('firebase');
          }
        }
      } catch (e) {}
    }
  }

  function applyTheme(themeName) {
    const t = themeName || (currentDB.settings && currentDB.settings.theme) || 'eco-green';
    document.documentElement.setAttribute('data-theme', t);
  }

  function generatePropertyCode(province, group, propertiesList) {
    const list = propertiesList || currentDB.properties || [];
    const pCode = group === 'build' ? 'BLD' : (PROVINCE_CODES[province] || 'ISN');
    const thaiYear = new Date().getFullYear() + 543;
    const prefix = 'PP-' + pCode + '-' + thaiYear + '-';
    let maxNum = 0;
    list.forEach(function (item) {
      if (item.code && item.code.indexOf(prefix) === 0) {
        const num = parseInt(item.code.slice(prefix.length), 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return prefix + String(maxNum + 1).padStart(3, '0');
  }

  function parseGoogleMapsInput(input) {
    const s = String(input || '').trim();
    if (!s) return null;
    const direct = s.match(/(-?\d{1,2}\.\d+)\s*,\s*(-?\d{1,3}\.\d+)/);
    if (direct) return { lat: parseFloat(direct[1]), lng: parseFloat(direct[2]) };
    const atMatch = s.match(/@(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
    if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
    const qMatch = s.match(/[?&]q=(-?\d{1,2}\.\d+),(-?\d{1,3}\.\d+)/);
    if (qMatch) return { lat: parseFloat(qMatch[1]), lng: parseFloat(qMatch[2]) };
    return null;
  }

  function buildLineContactUrl(settings, message) {
    const s = settings || currentDB.settings || {};
    const encoded = encodeURIComponent(message || '');
    if (s.lineUrl && s.lineUrl.trim()) {
      const base = s.lineUrl.trim();
      return base.indexOf('?') !== -1 ? base : base + (encoded ? '?text=' + encoded : '');
    }
    if (s.lineId && s.lineId.trim()) {
      const rawId = s.lineId.trim();
      if (rawId.charAt(0) === '@') {
        const cleanId = rawId.replace(/^@/, '');
        return 'https://line.me/R/oaMessage/@' + encodeURIComponent(cleanId) + '/?' + encoded;
      }
      return 'https://line.me/ti/p/~' + encodeURIComponent(rawId);
    }
    return '';
  }

  function buildTelUrl(phone) {
    const clean = String(phone || '').replace(/[^0-9+]/g, '');
    return clean ? 'tel:' + clean : '';
  }

  function getFavorites() {
    try { return JSON.parse(localStorage.getItem(FAV_LS_KEY) || '[]'); } catch (e) { return []; }
  }
  function toggleFavorite(id) {
    const arr = getFavorites();
    const idx = arr.indexOf(id);
    if (idx === -1) arr.push(id); else arr.splice(idx, 1);
    try { localStorage.setItem(FAV_LS_KEY, JSON.stringify(arr)); } catch (e) {}
    return arr;
  }

  function getCompareList() {
    try { return JSON.parse(localStorage.getItem(CMP_LS_KEY) || '[]'); } catch (e) { return []; }
  }
  function toggleCompare(id) {
    const arr = getCompareList();
    const idx = arr.indexOf(id);
    if (idx !== -1) {
      arr.splice(idx, 1);
    } else {
      if (arr.length >= 3) arr.shift();
      arr.push(id);
    }
    try { localStorage.setItem(CMP_LS_KEY, JSON.stringify(arr)); } catch (e) {}
    return arr;
  }

  function getLang() {
    try { return localStorage.getItem(LANG_LS_KEY) || 'th'; } catch (e) { return 'th'; }
  }
  function setLang(lang) {
    try { localStorage.setItem(LANG_LS_KEY, lang); } catch (e) {}
  }

  function exportCsvFile(filename, headers, rows) {
    const esc = function (v) {
      const s = String(v == null ? '' : v).replace(/"/g, '""');
      return '"' + s + '"';
    };
    const lines = [headers.map(esc).join(',')];
    rows.forEach(function (r) { lines.push(r.map(esc).join(',')); });
    const bom = '\uFEFF';
    const blob = new Blob([bom + lines.join('\r\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  function getAllProvinces(settings) {
    const base = Object.keys(global.PP_DATA.PROVINCES_DATA);
    const extra = (settings && Array.isArray(settings.extraProvinces)) ? settings.extraProvinces : [];
    extra.forEach(function (p) { if (p && base.indexOf(p) === -1) base.push(p); });
    return base;
  }

  function getLogoSvg(size) {
    const s = size || 42;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">' +
      '<rect width="64" height="64" rx="16" fill="url(#ppGrad)"/>' +
      '<path d="M10 43C18 35 25 32 32 36C39 40 46 34 54 27V50C54 52.2 52.2 54 50 54H14C11.8 54 10 52.2 10 50V43Z" fill="#0B4F39" fill-opacity="0.72"/>' +
      '<path d="M16 34L32 18L48 34" stroke="#F7D774" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<path d="M22 31V44H42V31" stroke="#FFFFFF" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/>' +
      '<rect x="29" y="36" width="6" height="8" rx="1.5" fill="#F7D774"/>' +
      '<circle cx="48" cy="18" r="4" fill="#F7D774"/>' +
      '<defs><linearGradient id="ppGrad" x1="0" y1="0" x2="64" y2="64" gradientUnits="userSpaceOnUse">' +
      '<stop stop-color="#0F6B4E"/><stop offset="1" stop-color="#1E8E68"/></linearGradient></defs></svg>';
  }

  global.PP_CORE = {
    getDB: function () { return currentDB; },
    saveDB: saveDB,
    initSync: initSync,
    subscribe: subscribe,
    appendAudit: appendAudit,
    applyTheme: applyTheme,
    getRuntimePlatform: getRuntimePlatform,
    isLocalServerMode: isLocalServerMode,
    getTodayThaiDate: getTodayThaiDate,
    toIsoDate: toIsoDate,
    formatNumber: formatNumber,
    formatPrice: formatPrice,
    formatPriceShort: formatPriceShort,
    raiNganWahToSqw: raiNganWahToSqw,
    formatLandArea: formatLandArea,
    calcPricePerSqw: calcPricePerSqw,
    calcPricePerRai: calcPricePerRai,
    calcMortgage: calcMortgage,
    calcBuildBudget: calcBuildBudget,
    calcTransferFees: calcTransferFees,
    escapeHtml: escapeHtml,
    saveMediaToIDB: saveMediaToIDB,
    getMediaFromIDB: getMediaFromIDB,
    resolveImageUrl: resolveImageUrl,
    hydrateImagesInContainer: hydrateImagesInContainer,
    processUploadedImage: processUploadedImage,
    generatePropertyCode: generatePropertyCode,
    parseGoogleMapsInput: parseGoogleMapsInput,
    buildLineContactUrl: buildLineContactUrl,
    buildTelUrl: buildTelUrl,
    getFavorites: getFavorites,
    toggleFavorite: toggleFavorite,
    getCompareList: getCompareList,
    toggleCompare: toggleCompare,
    getLang: getLang,
    setLang: setLang,
    exportCsvFile: exportCsvFile,
    getAllProvinces: getAllProvinces,
    getLogoSvg: getLogoSvg,
    deepClone: deepClone
  };
})(typeof window !== 'undefined' ? window : globalThis);
