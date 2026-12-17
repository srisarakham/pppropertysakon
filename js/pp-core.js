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
    'สกลนคร': 'SKN'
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

  function getFirebaseBaseUrl(dbObj) {
    const src = dbObj || (typeof currentDB !== 'undefined' ? currentDB : null);
    const fromDb = src && src.settings && src.settings.cloudConfig && src.settings.cloudConfig.firebaseDatabaseUrl;
    const fromDef = global.PP_DATA && global.PP_DATA.DEFAULT_SETTINGS && global.PP_DATA.DEFAULT_SETTINGS.cloudConfig && global.PP_DATA.DEFAULT_SETTINGS.cloudConfig.firebaseDatabaseUrl;
    const raw = String(fromDb || fromDef || '').trim();
    if (!raw || raw.indexOf('https://') !== 0) return '';
    return raw.replace(/\/+$/, '');
  }

  function sanitizeMediaKey(id) {
    return String(id || '').replace(/[.#$\[\]\/]/g, '_');
  }

  function toCleanArray(val, fallback) {
    if (Array.isArray(val)) return val.filter(function (x) { return x !== null && x !== undefined; });
    if (val && typeof val === 'object') {
      return Object.keys(val).sort().map(function (k) { return val[k]; }).filter(function (x) { return x !== null && x !== undefined; });
    }
    return fallback || [];
  }

  async function saveMediaToLocalIDBOnly(id, dataUrl) {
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

  async function saveMediaToIDB(id, dataUrl) {
    const savedLocal = await saveMediaToLocalIDBOnly(id, dataUrl);
    const safeKey = encodeURIComponent(sanitizeMediaKey(id));
    // Tier 2 Localhost LAN Media Sync: เก็บลง Master Server เพื่อให้เครื่องอื่นในวง LAN ออฟไลน์เห็นรูปเดียวกัน
    if (isLocalServerMode() && id && dataUrl) {
      try {
        await fetch('/api/media/' + safeKey, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: dataUrl, savedAt: new Date().toISOString() })
        });
      } catch (e) {}
    }
    // Tier 4 Cloud Media Sync: อัปโหลดรูป WebP ขึ้น Firebase Realtime Database เพื่อให้ทุกมือถือ/คอมเห็นรูปเดียวกัน 100%
    const fbBase = getFirebaseBaseUrl();
    if (fbBase && id && dataUrl) {
      try {
        await fetch(fbBase + '/pppropertysakon_media/' + safeKey + '.json', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ dataUrl: dataUrl, savedAt: new Date().toISOString() })
        });
      } catch (e) {}
    }
    return savedLocal;
  }

  async function getMediaFromIDB(id) {
    if (mediaCache.has(id)) return mediaCache.get(id);
    const db = await openMediaDB();
    let localVal = null;
    if (db) {
      localVal = await new Promise(function (resolve) {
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
    if (localVal) return localVal;

    const safeKey = encodeURIComponent(sanitizeMediaKey(id));
    // Tier 2 Localhost LAN Media Fallback
    if (isLocalServerMode() && id) {
      try {
        const resLan = await fetch('/api/media/' + safeKey);
        if (resLan.ok) {
          const payloadLan = await resLan.json();
          const lanUrl = payloadLan && payloadLan.dataUrl;
          if (lanUrl) {
            saveMediaToLocalIDBOnly(id, lanUrl).catch(function () {});
            return lanUrl;
          }
        }
      } catch (e) {}
    }

    // Tier 4 Cloud Media Fallback: ถ้าเครื่องนี้ยังไม่มีรูปใน IndexedDB ให้ดึงจาก Firebase Realtime Database แล้วแคชเก็บไว้
    const fbBase = getFirebaseBaseUrl();
    if (fbBase && id) {
      try {
        const res = await fetch(fbBase + '/pppropertysakon_media/' + safeKey + '.json');
        if (res.ok) {
          const payload = await res.json();
          const remoteUrl = payload && typeof payload === 'object' ? payload.dataUrl : (typeof payload === 'string' ? payload : null);
          if (remoteUrl) {
            saveMediaToLocalIDBOnly(id, remoteUrl).catch(function () {});
            return remoteUrl;
          }
        }
      } catch (e) {}
    }
    return null;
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
  function createDefaultUsers(settingsObj) {
    const s = settingsObj || (global.PP_DATA && global.PP_DATA.DEFAULT_SETTINGS) || {};
    const nowIso = '2026-12-16T00:00:00.000Z';
    return [
      {
        id: 'usr-admin-root',
        username: 'admin',
        displayName: 'เจ้าของระบบ (Admin สูงสุด)',
        pin: String(s.adminPin || '1612'),
        phone: s.phoneMain || '',
        permissionLevel: 'super_admin',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null
      },
      {
        id: 'usr-staff-default',
        username: 'staff',
        displayName: 'ทีมขาย / นายหน้าลูกทีม',
        pin: String(s.staffPin || '0000'),
        phone: '',
        permissionLevel: 'add_edit',
        active: true,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null
      }
    ];
  }

  function createDefaultDB() {
    const D = global.PP_DATA;
    const defSettings = deepClone(D.DEFAULT_SETTINGS);
    return {
      schemaVersion: 2,
      // ค่าเริ่มต้นตั้งเป็นวันฐาน (Seed Epoch) เพื่อให้มือถือ/คอมเครื่องใหม่ดึงข้อมูลจริงล่าสุดจาก Firebase ได้เสมอ
      updatedAt: '2026-01-01T00:00:00.000Z',
      usersSeeded: true,
      samplesTrimmedV45: true,
      settings: defSettings,
      properties: deepClone(D.DEFAULT_PROPERTIES),
      leads: [],
      users: createDefaultUsers(defSettings),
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

  function normalizeLoadedDB(parsed) {
    const def = createDefaultDB();
    const out = parsed && typeof parsed === 'object' ? parsed : {};
    out.schemaVersion = out.schemaVersion || 1;
    out.updatedAt = out.updatedAt || def.updatedAt;
    out.settings = Object.assign({}, def.settings, out.settings || {});
    out.settings.cloudConfig = Object.assign({}, def.settings.cloudConfig, out.settings.cloudConfig || {});
    // Smart Migration: เติมค่า Firebase Cloud อัตโนมัติเฉพาะช่องที่ยังว่าง (ไม่ทับค่าที่แอดมินตั้งเอง)
    if (!out.settings.cloudConfig.firebaseDatabaseUrl && def.settings.cloudConfig.firebaseDatabaseUrl) {
      out.settings.cloudConfig.firebaseDatabaseUrl = def.settings.cloudConfig.firebaseDatabaseUrl;
    }
    if (!out.settings.cloudConfig.firebaseProjectId && def.settings.cloudConfig.firebaseProjectId) {
      out.settings.cloudConfig.firebaseProjectId = def.settings.cloudConfig.firebaseProjectId;
    }
    // เติมข้อมูลติดต่อทางการของกิจการอัตโนมัติเฉพาะช่องที่ยังเป็นค่าว่างเดิม (ไม่ทับค่าที่แอดมินแก้เอง)
    if (!out.settings.contactNames) out.settings.contactNames = def.settings.contactNames;
    if (!out.settings.phoneMain) out.settings.phoneMain = def.settings.phoneMain;
    if (!out.settings.email) out.settings.email = def.settings.email;
    if (!out.settings.lineId) out.settings.lineId = def.settings.lineId;
    if (!out.settings.lineUrl) out.settings.lineUrl = def.settings.lineUrl;
    if (!out.settings.facebookUrl) out.settings.facebookUrl = def.settings.facebookUrl;
    if (!out.settings.domain) out.settings.domain = def.settings.domain;
    if (!out.settings.officeAddress || out.settings.officeAddress.indexOf('ระบุที่อยู่สำนักงาน') !== -1) {
      out.settings.officeAddress = def.settings.officeAddress;
    }
    out.settings.extraProvinces = toCleanArray(out.settings.extraProvinces, []);
    const cleanSales = toCleanArray(out.settings.salesTeam, []);
    out.settings.salesTeam = cleanSales.length ? cleanSales : deepClone(def.settings.salesTeam);
    out.settings.stats = Object.assign({}, def.settings.stats, out.settings.stats || {});
    out.properties = (out.properties ? toCleanArray(out.properties, def.properties) : def.properties).map(function (p) {
      if (!p || typeof p !== 'object') return p;
      p.images = toCleanArray(p.images, []);
      p.badges = toCleanArray(p.badges, []);
      p.utilities = toCleanArray(p.utilities, []);
      p.freebies = toCleanArray(p.freebies, []);
      p.nearby = toCleanArray(p.nearby, []);
      return p;
    });
    out.leads = toCleanArray(out.leads, []);
    out.users = toCleanArray(out.users, []);
    // Smart Seed บัญชีผู้ใช้ตั้งต้น 2 ชื่อ (เฉพาะครั้งแรกครั้งเดียว เพื่อให้เจ้าของแก้ชื่อ/เปลี่ยนรหัส/ลบเองได้จริง ลบแล้วไม่สร้างซ้ำ!)
    if (!out.usersSeeded && out.users.length === 0) {
      out.users = createDefaultUsers(out.settings);
      out.usersSeeded = true;
    }
    // Smart Trim ตัวอย่างส่วนเกินเก่า 5 รายการ (ลบเฉพาะตัวอย่างเก่า isSample:true ไม่แตะประกาศจริงของลูกค้าเด็ดขาด!)
    if (!out.samplesTrimmedV45) {
      const extraSampleIds = ['prop-skn-003', 'prop-skn-005', 'prop-nkp-006', 'prop-udn-007', 'prop-kkn-008'];
      out.properties = out.properties.filter(function (p) {
        if (p && p.isSample === true && extraSampleIds.indexOf(p.id) !== -1) return false;
        return true;
      });
      out.samplesTrimmedV45 = true;
    }
    // Smart Update ข้อความตัวอย่างแบบบ้าน & ตั้งค่าเริ่มต้นให้โฟกัสเฉพาะ จ.สกลนคร (ไม่กระทบประกาศจริงของลูกค้าเด็ดขาด!)
    if (!out.sakonOnlyV47) {
      if (out.settings) {
        if (out.settings.taglineTh && out.settings.taglineTh.indexOf('7 จังหวัด') !== -1) {
          out.settings.taglineTh = def.settings.taglineTh;
        }
        if (out.settings.taglineEn && out.settings.taglineEn.indexOf('7 Isan') !== -1) {
          out.settings.taglineEn = def.settings.taglineEn;
        }
        if (Array.isArray(out.settings.salesTeam)) {
          out.settings.salesTeam.forEach(function (m) {
            if (m && m.area && m.area.indexOf('7 จังหวัด') !== -1) m.area = 'จ.สกลนคร (ครบ 18 อำเภอ)';
          });
        }
      }
      out.properties.forEach(function (p) {
        if (p && p.isSample === true && p.id === 'prop-skn-004') {
          p.badges = (p.badges || []).map(function (b) { return b === 'รับสร้าง 7 จังหวัด' ? 'รับสร้างทั่วสกลนคร' : b; });
          if (p.zoneTag && p.zoneTag.indexOf('7 จังหวัด') !== -1) p.zoneTag = 'รับสร้างครบ 18 อำเภอ จ.สกลนคร';
          if (p.roadType && p.roadType.indexOf('6 จังหวัด') !== -1) p.roadType = 'บริการสำรวจหน้างานฟรีทั่ว จ.สกลนคร ครบ 18 อำเภอ';
          p.nearby = (p.nearby || []).map(function (n) {
            return n.indexOf('นครพนม') !== -1 ? 'รับสร้างจริงครบทั้ง 18 อำเภอ จังหวัดสกลนคร (เมืองสกลนคร, สว่างแดนดิน, พังโคน, วานรนิวาส, พรรณานิคม, ภูพาน ฯลฯ)' : n;
          });
        }
      });
      out.sakonOnlyV47 = true;
    }
    out.articles = out.articles ? toCleanArray(out.articles, def.articles) : def.articles;
    out.auditLogs = out.auditLogs ? toCleanArray(out.auditLogs, def.auditLogs) : def.auditLogs;
    const v2 = out.v2_documents && typeof out.v2_documents === 'object' ? out.v2_documents : {};
    out.v2_documents = {
      reservations: toCleanArray(v2.reservations, []),
      quotations: toCleanArray(v2.quotations, []),
      receipts: toCleanArray(v2.receipts, []),
      commissions: toCleanArray(v2.commissions, []),
      constructionLedger: toCleanArray(v2.constructionLedger, [])
    };
    return out;
  }

  function loadDBSync() {
    try {
      const raw = localStorage.getItem(DB_LS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        return normalizeLoadedDB(parsed);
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
    let lastFirebasePullAt = 0;
    async function pullFromFirebase(allowSeed) {
      const fbBase = getFirebaseBaseUrl(currentDB);
      if (!fbBase) return;
      lastFirebasePullAt = Date.now();
      try {
        const cleanUrl = fbBase + '/pppropertysakon_db.json';
        const res = await fetch(cleanUrl);
        if (!res.ok) return;
        const remote = await res.json();
        if (remote && typeof remote === 'object') {
          const normalized = normalizeLoadedDB(remote);
          if (normalized.updatedAt && (!currentDB.updatedAt || normalized.updatedAt > currentDB.updatedAt)) {
            currentDB = normalized;
            try { localStorage.setItem(DB_LS_KEY, JSON.stringify(normalized)); } catch (e) {}
            notifyListeners('firebase');
          }
        } else if (remote === null && allowSeed && currentDB && Array.isArray(currentDB.properties) && currentDB.properties.length > 0) {
          // ฐานข้อมูลบน Firebase เพิ่งเปิดใหม่ยังว่างอยู่ -> ส่งข้อมูลตั้งต้นขึ้นไปเตรียมพร้อมอัตโนมัติ 1 ครั้ง
          fetch(cleanUrl, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(currentDB)
          }).catch(function () {});
        }
      } catch (e) {}
    }

    await pullFromFirebase(true);

    // ดึงข้อมูลอัปเดตอัตโนมัติเมื่อลูกค้าหรือแอดมินสลับกลับมาที่แท็บหน้าเว็บ (จำกัดถี่สุดทุก 10 วินาที ไม่หน่วงเครื่อง)
    if (typeof document !== 'undefined' && document.addEventListener) {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible' && (Date.now() - lastFirebasePullAt) > 10000) {
          pullFromFirebase(false);
        }
      });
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
      // รูปแบบ line.me/ti/p/ ไม่รองรับ ?text= (ต่อเฉพาะ oaMessage เท่านั้น เพื่อป้องกันเปิดเพี้ยนบน iOS/Android)
      if (base.indexOf('oaMessage') !== -1 && base.indexOf('?') === -1 && encoded) {
        return base + '?' + encoded;
      }
      return base;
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

  // คัดลอกข้อความมาตรฐานสากล (ใช้ได้จริงทั้ง file:///, Localhost, HTTPS, Windows, iOS Safari, Android)
  async function copyText(text) {
    const val = String(text == null ? '' : text);
    if (!val) return false;
    try {
      if (typeof navigator !== 'undefined' && navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(val);
        return true;
      }
    } catch (e) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = val;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      try { ta.setSelectionRange(0, val.length); } catch (e) {}
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      return Boolean(ok);
    } catch (e) {
      return false;
    }
  }

  // ทดสอบการเชื่อมต่อและซิงก์ Firebase Realtime Database สดจากหน้าหลังบ้าน
  async function testFirebaseSync(customUrl) {
    const base = String(customUrl || getFirebaseBaseUrl(currentDB) || '').trim().replace(/\/+$/, '');
    if (!base || base.indexOf('https://') !== 0) {
      return { ok: false, status: 0, message: 'ยังไม่ได้ระบุลิงก์ Firebase Realtime Database URL (ต้องขึ้นต้นด้วย https://)' };
    }
    try {
      const url = base + '/pppropertysakon_db.json';
      const res = await fetch(url, { cache: 'no-store' });
      if (!res.ok) {
        return { ok: false, status: res.status, url: base, message: 'เชื่อมต่อไม่สำเร็จ (HTTP ' + res.status + ') กรุณาตรวจ Rules บน Firebase' };
      }
      const remote = await res.json();
      if (remote && typeof remote === 'object') {
        const normalized = normalizeLoadedDB(remote);
        if (normalized.updatedAt && (!currentDB.updatedAt || normalized.updatedAt > currentDB.updatedAt)) {
          currentDB = normalized;
          try { localStorage.setItem(DB_LS_KEY, JSON.stringify(normalized)); } catch (e) {}
          notifyListeners('firebase');
        }
        return {
          ok: true,
          status: res.status,
          url: base,
          propCount: Array.isArray(normalized.properties) ? normalized.properties.length : 0,
          updatedAt: normalized.updatedAt || '-',
          message: 'เชื่อมต่อและซิงก์ Firebase สำเร็จ 100%!'
        };
      }
      // กรณีฐานข้อมูลเพิ่งเปิดใหม่ยังว่าง -> ส่งข้อมูลปัจจุบันขึ้นทันที
      const putRes = await fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(currentDB)
      });
      return {
        ok: putRes.ok,
        status: putRes.status,
        url: base,
        propCount: Array.isArray(currentDB.properties) ? currentDB.properties.length : 0,
        updatedAt: currentDB.updatedAt || '-',
        message: putRes.ok ? 'เชื่อมต่อและส่งข้อมูลตั้งต้นขึ้น Firebase สำเร็จ 100%!' : ('ส่งข้อมูลไม่สำเร็จ (HTTP ' + putRes.status + ')')
      };
    } catch (e) {
      return { ok: false, status: 0, url: base, message: 'เชื่อมต่ออินเทอร์เน็ตหรือ Firebase ไม่ได้: ' + (e && e.message ? e.message : 'Network error') };
    }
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
    copyText: copyText,
    testFirebaseSync: testFirebaseSync,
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
