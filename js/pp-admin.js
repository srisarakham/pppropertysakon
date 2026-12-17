/* ============================================================================
 * js/pp-admin.js — Controller หลังบ้านแอดมินครบวงจร www.pppropertysakon.website
 * Multi-Upload รูป WebP ไม่จำกัด + ตรวจย้อนหลัง วัน/เดือน/ปี + ถังขยะ 30 วัน + Audit Log
 * ============================================================================ */
(function () {
  'use strict';

  const D = window.PP_DATA;
  const C = window.PP_CORE;
  const P = window.PP_POSTER;

  let currentRole = null; // 'admin' | 'staff' | 'user'
  let currentUser = null; // { id, username, displayName, pin, permissionLevel, active }
  let editorImages = []; // [{ url, group, caption }]
  let pendingConfirmFn = null;

  /* ==========================================================================
   * ระบบกำหนดสิทธิ์ผู้ใช้งาน 4 ระดับ (RBAC — บังคับใช้จริงทั้งหน้าจอและโค้ด 2 ชั้น)
   * 1. add_edit_delete : เพิ่ม + แก้ไข + ลบ
   * 2. add_edit        : เพิ่ม + แก้ไข
   * 3. add_only        : เพิ่ม อย่างเดียว
   * 4. edit_only       : แก้ไข อย่างเดียว
   * ========================================================================== */
  const PERM_META = {
    super_admin: {
      label: '👑 Admin สูงสุด',
      badgeClass: 'badge-dark',
      canAdd: true,
      canEdit: true,
      canDelete: true,
      hint: '👑 สิทธิ์สูงสุด (Super Admin): เพิ่ม • แก้ไข • ลบถาวร • ตั้งค่าร้าน และจัดการผู้ใช้งานทั้งหมดในระบบได้ครบ 100%'
    },
    add_edit_delete: {
      label: '1. เพิ่ม • แก้ไข • ลบ',
      badgeClass: 'badge-green',
      canAdd: true,
      canEdit: true,
      canDelete: true,
      hint: '✅ สิทธิ์ระดับ 1: เพิ่มประกาศใหม่/คัดลอกได้ • แก้ไข/เปลี่ยนสถานะ/ปักหมุดได้ • ลบลงถังขยะได้ (ไม่สามารถแก้ตั้งค่าร้านหรือจัดการผู้ใช้)'
    },
    add_edit: {
      label: '2. เพิ่ม • แก้ไข',
      badgeClass: 'badge-sky',
      canAdd: true,
      canEdit: true,
      canDelete: false,
      hint: '✅ สิทธิ์ระดับ 2: เพิ่มประกาศใหม่/คัดลอกได้ • แก้ไข/เปลี่ยนสถานะ/ปักหมุดได้ • 🚫 ห้ามลบรายการทุกชนิด'
    },
    add_only: {
      label: '3. เพิ่ม อย่างเดียว',
      badgeClass: 'badge-gold',
      canAdd: true,
      canEdit: false,
      canDelete: false,
      hint: '✅ สิทธิ์ระดับ 3: เพิ่มประกาศใหม่ได้เท่านั้น • 🚫 ห้ามแก้ไขประกาศเดิม • 🚫 ห้ามเปลี่ยนสถานะ/ปักหมุด • 🚫 ห้ามลบรายการ'
    },
    edit_only: {
      label: '4. แก้ไข อย่างเดียว',
      badgeClass: 'badge-purple',
      canAdd: false,
      canEdit: true,
      canDelete: false,
      hint: '✅ สิทธิ์ระดับ 4: แก้ไขประกาศเดิมและปรับสถานะได้เท่านั้น • 🚫 ห้ามเพิ่มประกาศใหม่/คัดลอก • 🚫 ห้ามลบรายการ'
    }
  };

  function isSuperAdmin() {
    return currentRole === 'admin' || (currentUser && currentUser.permissionLevel === 'super_admin');
  }
  function getPermObj() {
    if (isSuperAdmin()) return PERM_META.super_admin;
    if (currentUser && PERM_META[currentUser.permissionLevel]) {
      return PERM_META[currentUser.permissionLevel];
    }
    return { canAdd: false, canEdit: false, canDelete: false };
  }
  function canAdd() { return Boolean(getPermObj().canAdd); }
  function canEdit() { return Boolean(getPermObj().canEdit); }
  function canDelete() { return Boolean(getPermObj().canDelete); }
  function getActorName() {
    if (currentUser) {
      return (currentUser.displayName || currentUser.username) + ' (@' + currentUser.username + ')';
    }
    return isSuperAdmin() ? 'Admin สูงสุด' : (currentRole || 'User');
  }

  function applyPermissionUI() {
    const isAdmin = isSuperAdmin();
    const allowAdd = canAdd();
    const allowDel = canDelete();
    const setShow = function (id, visible, disp) {
      const el = document.getElementById(id);
      if (el) el.style.display = visible ? (disp || '') : 'none';
    };
    setShow('navSettingsBtn', isAdmin, 'flex');
    setShow('navUsersBtn', isAdmin, 'flex');
    const navEditorBtn = document.querySelector('.admin-nav-btn[data-admin-tab="editor"]');
    if (navEditorBtn) navEditorBtn.style.display = allowAdd ? 'flex' : 'none';
    setShow('btnQuickNewProp', allowAdd, 'inline-flex');
    setShow('btnAddPropFromList', allowAdd, 'inline-flex');
    setShow('btnClearSampleProps', allowDel, 'inline-flex');
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toastMsg');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = 'none'; }, 3800);
  }

  function askConfirm(title, text, onYes) {
    document.getElementById('confirmTitle').textContent = title;
    document.getElementById('confirmText').textContent = text;
    pendingConfirmFn = onYes;
    document.getElementById('confirmModal').classList.add('open');
  }
  function closeConfirm() {
    document.getElementById('confirmModal').classList.remove('open');
    pendingConfirmFn = null;
  }

  const tabHistory = [];
  let tabHistIdx = -1;

  function switchTab(tabId, fromHistory) {
    if (tabId === 'settings' && !isSuperAdmin()) {
      showToast('🚫 เฉพาะ Admin สูงสุดเท่านั้นที่เข้าตั้งค่าร้านได้ค่ะ');
      return;
    }
    if (tabId === 'users' && !isSuperAdmin()) {
      showToast('🚫 เฉพาะ Admin สูงสุดเท่านั้นที่จัดการผู้ใช้งานและสิทธิ์ได้ค่ะ');
      return;
    }
    if (!fromHistory) {
      if (tabHistory[tabHistIdx] !== tabId) {
        tabHistory.splice(tabHistIdx + 1);
        tabHistory.push(tabId);
        tabHistIdx = tabHistory.length - 1;
      }
    }
    document.querySelectorAll('.admin-tab-pane').forEach(function (el) {
      el.style.display = el.id === 'tab-' + tabId ? 'block' : 'none';
    });
    document.querySelectorAll('.admin-nav-btn[data-admin-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-admin-tab') === tabId);
    });
    if (tabId === 'dashboard') renderDashboard();
    if (tabId === 'properties') renderPropList();
    if (tabId === 'leads') renderLeads();
    if (tabId === 'settings') renderSettingsForm();
    if (tabId === 'users') renderUsers();
    if (tabId === 'trash') renderTrashAndAudit();
    if (typeof window.PP_SYNC_TOP_SCROLL === 'function') {
      setTimeout(window.PP_SYNC_TOP_SCROLL, 50);
    }
  }

  window.PP_ADMIN_NAV = {
    canBack: function () { return tabHistIdx > 0; },
    canForward: function () { return tabHistIdx >= 0 && tabHistIdx < tabHistory.length - 1; },
    back: function () {
      if (tabHistIdx > 0) {
        tabHistIdx--;
        switchTab(tabHistory[tabHistIdx], true);
      }
    },
    forward: function () {
      if (tabHistIdx >= 0 && tabHistIdx < tabHistory.length - 1) {
        tabHistIdx++;
        switchTab(tabHistory[tabHistIdx], true);
      }
    },
    home: function () { switchTab('dashboard'); }
  };

  function formatStatusBadge(st) {
    const map = {
      available: '<span class="badge badge-green">พร้อมขาย</span>',
      reserved: '<span class="badge badge-gold">ติดจอง</span>',
      sold: '<span class="badge badge-red">ขายแล้ว</span>',
      draft: '<span class="badge badge-sky">ฉบับร่าง</span>',
      hidden: '<span class="badge badge-dark">ซ่อนอยู่</span>'
    };
    return map[st] || st;
  }

  /* ==========================================================================
   * 1. Dashboard & Date-Range Audit (วัน/เดือน/ปี)
   * ========================================================================== */
  function setDatePreset(preset) {
    const now = new Date();
    const toEl = document.getElementById('dashToDate');
    const fromEl = document.getElementById('dashFromDate');
    const todayIso = C.toIsoDate(now);
    if (preset === 'today') {
      fromEl.value = todayIso;
      toEl.value = todayIso;
    } else if (preset === 'month') {
      fromEl.value = now.getFullYear() + '-' + String(now.getMonth() + 1).padStart(2, '0') + '-01';
      toEl.value = todayIso;
    } else if (preset === 'year') {
      fromEl.value = now.getFullYear() + '-01-01';
      toEl.value = todayIso;
    } else {
      fromEl.value = '';
      toEl.value = '';
    }
    renderDashboard();
  }

  function inDateRange(isoTimestamp, fromIso, toIso) {
    if (!fromIso && !toIso) return true;
    const d = String(isoTimestamp || '').slice(0, 10);
    if (!d) return true;
    if (fromIso && d < fromIso) return false;
    if (toIso && d > toIso) return false;
    return true;
  }

  function renderDashboard() {
    const db = C.getDB();
    const fromIso = document.getElementById('dashFromDate').value;
    const toIso = document.getElementById('dashToDate').value;

    const liveProps = (db.properties || []).filter(function (p) { return !p.deletedAt; });
    const filteredProps = liveProps.filter(function (p) { return inDateRange(p.createdAt || p.updatedAt, fromIso, toIso); });
    const liveLeads = (db.leads || []).filter(function (l) { return !l.deletedAt; });
    const filteredLeads = liveLeads.filter(function (l) { return inDateRange(l.createdAt, fromIso, toIso); });

    document.getElementById('navPropCount').textContent = liveProps.length;
    document.getElementById('navLeadCount').textContent = liveLeads.filter(function (l) { return l.status === 'new'; }).length;
    const navUsrCnt = document.getElementById('navUserCount');
    if (navUsrCnt) navUsrCnt.textContent = (db.users || []).filter(function (u) { return !u.deletedAt; }).length;

    const availCount = filteredProps.filter(function (p) { return p.status === 'available'; }).length;
    const soldCount = filteredProps.filter(function (p) { return p.status === 'sold' || p.status === 'reserved'; }).length;
    const totalViews = filteredProps.reduce(function (acc, p) { return acc + (Number(p.views) || 0); }, 0);
    const totalPhotos = filteredProps.reduce(function (acc, p) { return acc + ((p.images && p.images.length) || 0); }, 0);

    document.getElementById('dashKpiGrid').innerHTML =
      '<div class="stat-card"><div class="stat-icon">🏡</div><div><div class="stat-val">' + availCount + '</div><div class="stat-lbl">ประกาศพร้อมขาย</div></div></div>' +
      '<div class="stat-card"><div class="stat-icon">🏷️</div><div><div class="stat-val">' + soldCount + '</div><div class="stat-lbl">ติดจอง / ขายแล้ว</div></div></div>' +
      '<div class="stat-card"><div class="stat-icon">👥</div><div><div class="stat-val">' + filteredLeads.length + '</div><div class="stat-lbl">ลูกค้าทัก / ฝากขาย</div></div></div>' +
      '<div class="stat-card"><div class="stat-icon">👁️</div><div><div class="stat-val">' + C.formatNumber(totalViews) + '</div><div class="stat-lbl">ยอดเข้าชม (' + totalPhotos + ' รูป)</div></div></div>';

    const tbody = document.getElementById('dashTableBody');
    if (!filteredProps.length) {
      tbody.innerHTML = '<tr><td colspan="8" style="text-align:center;color:var(--text-muted);padding:20px;">ไม่พบประกาศในช่วงวันที่ที่เลือก</td></tr>';
      return;
    }
    tbody.innerHTML = filteredProps.map(function (p) {
      const displayTitle = (p.title && p.title.trim()) ? p.title.trim() : '(ฉบับร่าง — กดแก้ไขเพื่อตั้งชื่อ)';
      const titleHtml = (p.title && p.title.trim())
        ? C.escapeHtml(displayTitle)
        : '<span style="color:#64748b;font-style:italic;">' + C.escapeHtml(displayTitle) + '</span>';
      return '<tr>' +
        '<td class="col-center col-nowrap">' + C.getTodayThaiDate(p.createdAt) + '</td>' +
        '<td class="col-left col-nowrap"><strong>' + C.escapeHtml(p.code) + '</strong></td>' +
        '<td class="col-left col-title-single" title="' + C.escapeHtml(displayTitle) + '">' + titleHtml + '</td>' +
        '<td class="col-left col-nowrap">' + C.escapeHtml(p.province) + ' / ' + C.escapeHtml(p.district || '-') + '</td>' +
        '<td class="col-right col-nowrap"><strong>' + C.formatPriceShort(p.price) + '</strong></td>' +
        '<td class="col-center col-nowrap">' + formatStatusBadge(p.status) + '</td>' +
        '<td class="col-center col-nowrap">👁️ ' + (p.views || 0) + ' / 💬 ' + (p.inquiries || 0) + '</td>' +
        '<td class="col-center col-nowrap">' +
          (canEdit()
            ? '<button type="button" class="btn btn-outline btn-sm" data-ed-prop="' + p.id + '">✏️ แก้ไข</button>'
            : '<span class="badge badge-sky">👁️ ดูอย่างเดียว</span>') +
        '</td>' +
      '</tr>';
    }).join('');
  }

  /* ==========================================================================
   * 2. Properties List Management
   * ========================================================================== */
  function renderPropList() {
    const db = C.getDB();
    const provSel = document.getElementById('admFilterProv');
    const prevProv = provSel.value;
    const provs = C.getAllProvinces(db.settings);
    provSel.innerHTML = '<option value="">ทุกจังหวัด</option>' +
      provs.map(function (p) { return '<option value="' + C.escapeHtml(p) + '">' + C.escapeHtml(p) + '</option>'; }).join('');
    if (prevProv) provSel.value = prevProv;

    const kw = (document.getElementById('admSearchProp').value || '').trim().toLowerCase();
    const grp = document.getElementById('admFilterGroup').value;
    const st = document.getElementById('admFilterStatus').value;
    const pv = provSel.value;

    let list = (db.properties || []).filter(function (p) { return !p.deletedAt; });
    if (grp !== 'all') list = list.filter(function (p) { return p.group === grp; });
    if (st !== 'all') list = list.filter(function (p) { return p.status === st; });
    if (pv) list = list.filter(function (p) { return p.province === pv; });
    if (kw) {
      list = list.filter(function (p) {
        return [p.code, p.title, p.province, p.district, p.subdistrict].join(' ').toLowerCase().indexOf(kw) !== -1;
      });
    }

    const tbody = document.getElementById('admPropTableBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="6" style="text-align:center;padding:24px;color:var(--text-muted);">ยังไม่มีรายการประกาศที่ตรงเงื่อนไข</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (p) {
      const firstUrl = (p.images && p.images[0] && p.images[0].url) ? p.images[0].url : 'assets/images/hero-isan-estate.jpg';
      const isIdb = String(firstUrl).startsWith('idb://');
      return '<tr>' +
        '<td><img ' + (isIdb ? 'src="assets/images/hero-isan-estate.jpg" data-idb-src="' + C.escapeHtml(firstUrl) + '"' : 'src="' + C.escapeHtml(firstUrl) + '"') + ' style="width:84px;height:56px;object-fit:cover;border-radius:8px;"></td>' +
        '<td class="col-nowrap"><strong>' + C.escapeHtml(p.code) + '</strong><br><small style="color:var(--text-muted);">สร้าง: ' + C.getTodayThaiDate(p.createdAt) + '<br>แก้ล่าสุด: ' + C.getTodayThaiDate(p.updatedAt) + '</small></td>' +
        '<td>' + (p.pinned ? '<span class="badge badge-gold">📌 ปักหมุด</span> ' : '') + (p.isSample ? '<span class="badge badge-sky">ตัวอย่าง</span> ' : '') +
          '<strong>' + C.escapeHtml((p.title && p.title.trim()) ? p.title.slice(0, 68) : '(ฉบับร่าง — กดแก้ไขเพื่อตั้งชื่อ)') + '</strong><br>' +
          '<small style="color:var(--text-muted);">📍 อ.' + C.escapeHtml(p.district || '-') + ' จ.' + C.escapeHtml(p.province) + ' • 📷 ' + ((p.images && p.images.length) || 0) + ' รูป</small></td>' +
        '<td class="col-nowrap"><strong>' + C.formatPriceShort(p.price) + '</strong>' + (p.originalPrice > p.price ? '<br><small style="text-decoration:line-through;color:#94a3b8;">' + C.formatPriceShort(p.originalPrice) + '</small>' : '') + '</td>' +
        '<td>' +
          '<select class="select-ctrl" style="padding:6px 8px;font-size:13.5px;" data-quick-status="' + p.id + '"' + (canEdit() ? '' : ' disabled title="บัญชีนี้ไม่มีสิทธิ์แก้ไขสถานะ"') + '>' +
            '<option value="available"' + (p.status === 'available' ? ' selected' : '') + '>🟢 พร้อมขาย</option>' +
            '<option value="reserved"' + (p.status === 'reserved' ? ' selected' : '') + '>🟡 ติดจอง</option>' +
            '<option value="sold"' + (p.status === 'sold' ? ' selected' : '') + '>🔴 ขายแล้ว</option>' +
            '<option value="draft"' + (p.status === 'draft' ? ' selected' : '') + '>📝 ฉบับร่าง</option>' +
            '<option value="hidden"' + (p.status === 'hidden' ? ' selected' : '') + '>👁️ ซ่อน</option>' +
          '</select>' +
        '</td>' +
        '<td><div class="admin-action-grid">' +
          (canEdit() ? '<button type="button" class="btn btn-act-edit btn-sm" data-ed-prop="' + p.id + '">✏️ แก้ไข</button>' : '') +
          '<button type="button" class="btn btn-act-share btn-sm" data-adm-share="' + p.id + '">📣 แชร์</button>' +
          (canEdit() ? '<button type="button" class="btn btn-act-pin btn-sm" data-pin-prop="' + p.id + '" title="ปักหมุด">' + (p.pinned ? '📌 เลิกหมุด' : '📌 ปักหมุด') + '</button>' : '') +
          (canAdd() ? '<button type="button" class="btn btn-act-dup btn-sm" data-dup-prop="' + p.id + '" title="คัดลอกประกาศ">📋 คัดลอก</button>' : '') +
          '<a href="index.html?code=' + encodeURIComponent(p.code) + '" target="_blank" class="btn btn-act-view btn-sm">👁️ ดูจริง</a>' +
          (canDelete() ? '<button type="button" class="btn btn-act-del btn-sm" data-del-prop="' + p.id + '">🗑️ ลบ</button>' : '') +
        '</div></td>' +
      '</tr>';
    }).join('');
    C.hydrateImagesInContainer(tbody);
  }

  /* ==========================================================================
   * 3. Property Editor + Unlimited WebP Multi-Upload + Sort & Cover
   * ========================================================================== */
  function fillEditorLookups() {
    const db = C.getDB();
    const typeSel = document.getElementById('edType');
    typeSel.innerHTML = D.PROPERTY_TYPES.map(function (t) {
      return '<option value="' + t.id + '" data-group="' + t.group + '">' + C.escapeHtml(t.labelTh) + '</option>';
    }).join('');

    const provSel = document.getElementById('edProvince');
    const provs = C.getAllProvinces(db.settings);
    provSel.innerHTML = provs.map(function (p) {
      return '<option value="' + C.escapeHtml(p) + '">' + C.escapeHtml(p) + '</option>';
    }).join('');
    updateEditorDistrictDatalist(provSel.value);
  }

  function updateEditorDistrictDatalist(prov) {
    const dl = document.getElementById('districtDatalist');
    const dists = (D.PROVINCES_DATA[prov] && Object.keys(D.PROVINCES_DATA[prov].districts || {})) || [];
    dl.innerHTML = dists.map(function (d) { return '<option value="' + C.escapeHtml(d) + '">'; }).join('');
  }

  function updateEditorSubdistrictDatalist(prov, dist) {
    const dl = document.getElementById('subdistrictDatalist');
    const subs = (D.PROVINCES_DATA[prov] && D.PROVINCES_DATA[prov].districts && D.PROVINCES_DATA[prov].districts[dist]) || [];
    dl.innerHTML = subs.map(function (s) { return '<option value="' + C.escapeHtml(s) + '">'; }).join('');
  }

  function updateEditorAutoCalc() {
    const price = Number(document.getElementById('edPrice').value) || 0;
    const rai = Number(document.getElementById('edRai').value) || 0;
    const ngan = Number(document.getElementById('edNgan').value) || 0;
    const sqw = Number(document.getElementById('edSqw').value) || 0;
    const totalSqw = C.raiNganWahToSqw(rai, ngan, sqw);
    const pSqw = C.calcPricePerSqw(price, rai, ngan, sqw);
    const pRai = C.calcPricePerRai(price, rai, ngan, sqw);
    document.getElementById('edAutoCalcLine').textContent = totalSqw > 0
      ? '📐 พื้นที่รวม ' + C.formatNumber(totalSqw) + ' ตร.ว. (' + C.formatNumber(totalSqw * 4) + ' ตร.ม.) • เฉลี่ย ฿' + C.formatNumber(pSqw) + '/ตร.ว. (฿' + C.formatNumber(pRai) + '/ไร่)'
      : '💡 กรอกจำนวน ไร่ / งาน / ตร.ว. และราคา เพื่อให้ระบบคำนวณราคาต่อหน่วยให้อัตโนมัติค่ะ';
  }

  async function renderEditorImages() {
    const grid = document.getElementById('edImagesGrid');
    if (!editorImages.length) {
      grid.innerHTML = '<div style="grid-column:1/-1;color:var(--text-muted);font-size:14.5px;padding:8px 0;">ยังไม่มีรูปภาพ กดกรอบด้านบนเพื่อเลือกรูปจากมือถือหรือคอมพิวเตอร์ได้ไม่จำกัดค่ะ</div>';
      return;
    }
    grid.innerHTML = '';
    for (let i = 0; i < editorImages.length; i++) {
      const item = editorImages[i];
      const resolved = await C.resolveImageUrl(item.url);
      const card = document.createElement('div');
      card.className = 'img-sort-card' + (i === 0 ? ' is-cover' : '');
      card.innerHTML =
        '<img src="' + C.escapeHtml(resolved) + '" alt="รูปที่ ' + (i + 1) + '">' +
        '<div style="font-size:12px;font-weight:800;margin:4px 0;color:var(--brand-primary-dark);">' + (i === 0 ? '⭐ รูปหน้าปกหลัก' : 'รูปที่ ' + (i + 1)) + '</div>' +
        '<select class="select-ctrl" style="padding:3px 5px;font-size:12px;margin-bottom:4px;" data-img-group="' + i + '">' +
          ['ภายนอก', 'ภายใน', 'ถนนทางเข้า', 'ผังแปลง', 'แบบบ้าน 3D', 'ผลงานจริง'].map(function (g) {
            return '<option value="' + g + '"' + (item.group === g ? ' selected' : '') + '>' + g + '</option>';
          }).join('') +
        '</select>' +
        '<div style="display:flex;gap:4px;flex-wrap:wrap;">' +
          (i > 0 ? '<button type="button" class="btn btn-gold btn-sm" style="padding:3px 6px;font-size:11.5px;" data-img-cover="' + i + '">⭐ ปก</button>' : '') +
          (i > 0 ? '<button type="button" class="btn btn-outline btn-sm" style="padding:3px 6px;font-size:11.5px;" data-img-left="' + i + '">◀</button>' : '') +
          (i < editorImages.length - 1 ? '<button type="button" class="btn btn-outline btn-sm" style="padding:3px 6px;font-size:11.5px;" data-img-right="' + i + '">▶</button>' : '') +
          '<button type="button" class="btn btn-danger btn-sm" style="padding:3px 6px;font-size:11.5px;" data-img-del="' + i + '">✕</button>' +
        '</div>';
      grid.appendChild(card);
    }
  }

  function openEditorForNew() {
    if (!canAdd()) {
      showToast('🚫 บัญชีนี้ไม่มีสิทธิ์เพิ่มประกาศใหม่ค่ะ');
      return;
    }
    fillEditorLookups();
    const db = C.getDB();
    document.getElementById('editorHeading').textContent = '➕ เพิ่มประกาศใหม่ (ที่ดิน / บ้าน / รับสร้างบ้าน)';
    document.getElementById('propEditorForm').reset();
    document.getElementById('edId').value = '';
    document.getElementById('edProvince').value = 'สกลนคร';
    updateEditorDistrictDatalist('สกลนคร');
    document.getElementById('edCode').value = C.generatePropertyCode('สกลนคร', 'land', db.properties);
    document.getElementById('edDeed').value = 'โฉนดครุฑแดง (น.ส.4 จ.)';
    document.getElementById('edLat').value = 17.1545;
    document.getElementById('edLng').value = 104.1348;
    document.getElementById('edApplyWatermark').checked = db.settings.watermarkEnabled !== false;
    editorImages = [];
    renderEditorImages();
    updateEditorAutoCalc();
    switchTab('editor');
  }

  function openEditorForEdit(id) {
    if (!canEdit()) {
      showToast('🚫 บัญชีนี้ไม่มีสิทธิ์แก้ไขประกาศเดิมค่ะ');
      return;
    }
    fillEditorLookups();
    const db = C.getDB();
    const p = db.properties.find(function (x) { return x.id === id; });
    if (!p) return;
    document.getElementById('editorHeading').textContent = '✏️ แก้ไขประกาศ: ' + p.code;
    document.getElementById('edId').value = p.id;
    document.getElementById('edCode').value = p.code || '';
    document.getElementById('edType').value = p.type || 'land_empty';
    document.getElementById('edStatus').value = p.status || 'available';
    document.getElementById('edTitle').value = p.title || '';
    document.getElementById('edTitleEn').value = p.titleEn || '';
    document.getElementById('edProvince').value = p.province || 'สกลนคร';
    updateEditorDistrictDatalist(p.province || 'สกลนคร');
    document.getElementById('edDistrict').value = p.district || '';
    document.getElementById('edSubdistrict').value = p.subdistrict || '';
    document.getElementById('edPrice').value = p.price || 0;
    document.getElementById('edOriginalPrice').value = p.originalPrice || 0;
    document.getElementById('edBadges').value = (p.badges || []).join(', ');
    document.getElementById('edRai').value = p.rai || 0;
    document.getElementById('edNgan').value = p.ngan || 0;
    document.getElementById('edSqw').value = p.sqw || 0;
    document.getElementById('edUsableSqm').value = p.usableSqm || 0;
    document.getElementById('edPinned').checked = Boolean(p.pinned);
    document.getElementById('edBed').value = p.bedrooms || 0;
    document.getElementById('edBath').value = p.bathrooms || 0;
    document.getElementById('edPark').value = p.parking || 0;
    document.getElementById('edWidth').value = p.frontWidth || 0;
    document.getElementById('edDepth').value = p.depth || 0;
    document.getElementById('edDeed').value = p.deedType || '';
    document.getElementById('edRoad').value = p.roadType || '';
    document.getElementById('edTransfer').value = p.transferTerm || '';
    document.getElementById('edUtilities').value = (p.utilities || []).join(', ');
    document.getElementById('edFreebies').value = (p.freebies || []).join(', ');
    document.getElementById('edLat').value = p.lat || 17.1545;
    document.getElementById('edLng').value = p.lng || 104.1348;
    document.getElementById('edHidePin').checked = Boolean(p.hideExactPin);
    document.getElementById('edNearby').value = (p.nearby || []).join('\n');
    document.getElementById('edVideoUrl').value = p.videoUrl || '';
    document.getElementById('edDesc').value = p.description || '';
    editorImages = C.deepClone(p.images || []);
    renderEditorImages();
    updateEditorAutoCalc();
    switchTab('editor');
  }

  async function savePropertyFromEditor(forceStatus) {
    const db = C.getDB();
    const id = document.getElementById('edId').value.trim();
    const typeVal = document.getElementById('edType').value;
    const typeObj = D.PROPERTY_TYPES.find(function (t) { return t.id === typeVal; }) || D.PROPERTY_TYPES[0];
    const splitCsv = function (s) { return String(s || '').split(',').map(function (x) { return x.trim(); }).filter(Boolean); };
    const splitLines = function (s) { return String(s || '').split(/\r?\n/).map(function (x) { return x.trim(); }).filter(Boolean); };

    const nowIso = new Date().toISOString();
    const existing = id ? db.properties.find(function (x) { return x.id === id; }) : null;
    if (existing && !canEdit()) {
      showToast('🚫 บัญชีนี้ไม่มีสิทธิ์แก้ไขประกาศเดิมค่ะ');
      return;
    }
    if (!existing && !canAdd()) {
      showToast('🚫 บัญชีนี้ไม่มีสิทธิ์เพิ่มประกาศใหม่ค่ะ');
      return;
    }

    const record = Object.assign({}, existing || {}, {
      id: existing ? existing.id : 'prop-' + Date.now(),
      code: document.getElementById('edCode').value.trim() || C.generatePropertyCode(document.getElementById('edProvince').value, typeObj.group, db.properties),
      title: document.getElementById('edTitle').value.trim(),
      titleEn: document.getElementById('edTitleEn').value.trim(),
      type: typeVal,
      group: typeObj.group,
      status: forceStatus || document.getElementById('edStatus').value,
      badges: splitCsv(document.getElementById('edBadges').value),
      pinned: document.getElementById('edPinned').checked,
      price: Number(document.getElementById('edPrice').value) || 0,
      originalPrice: Number(document.getElementById('edOriginalPrice').value) || 0,
      province: document.getElementById('edProvince').value,
      district: document.getElementById('edDistrict').value.trim(),
      subdistrict: document.getElementById('edSubdistrict').value.trim(),
      zoneTag: document.getElementById('edDistrict').value.trim(),
      rai: Number(document.getElementById('edRai').value) || 0,
      ngan: Number(document.getElementById('edNgan').value) || 0,
      sqw: Number(document.getElementById('edSqw').value) || 0,
      usableSqm: Number(document.getElementById('edUsableSqm').value) || 0,
      bedrooms: Number(document.getElementById('edBed').value) || 0,
      bathrooms: Number(document.getElementById('edBath').value) || 0,
      parking: Number(document.getElementById('edPark').value) || 0,
      frontWidth: Number(document.getElementById('edWidth').value) || 0,
      depth: Number(document.getElementById('edDepth').value) || 0,
      deedType: document.getElementById('edDeed').value.trim(),
      roadType: document.getElementById('edRoad').value.trim(),
      transferTerm: document.getElementById('edTransfer').value.trim(),
      utilities: splitCsv(document.getElementById('edUtilities').value),
      freebies: splitCsv(document.getElementById('edFreebies').value),
      lat: Number(document.getElementById('edLat').value) || 17.1545,
      lng: Number(document.getElementById('edLng').value) || 104.1348,
      hideExactPin: document.getElementById('edHidePin').checked,
      nearby: splitLines(document.getElementById('edNearby').value),
      videoUrl: document.getElementById('edVideoUrl').value.trim(),
      description: document.getElementById('edDesc').value.trim(),
      images: editorImages.length ? C.deepClone(editorImages) : [{ url: 'assets/images/hero-isan-estate.jpg', group: 'ภายนอก', caption: document.getElementById('edTitle').value.trim() }],
      updatedAt: nowIso,
      createdAt: existing ? existing.createdAt : nowIso,
      deletedAt: null,
      isSample: false
    });

    if (existing) {
      const idx = db.properties.findIndex(function (x) { return x.id === existing.id; });
      db.properties[idx] = record;
      C.appendAudit(db, getActorName(), 'UPDATE_PROPERTY', record.code, record.title);
    } else {
      db.properties.unshift(record);
      C.appendAudit(db, getActorName(), 'CREATE_PROPERTY', record.code, record.title);
    }

    await C.saveDB(db, { webhookEvent: existing ? 'property_updated' : 'property_created', payload: { code: record.code, title: record.title, price: record.price } });
    showToast('✅ บันทึกประกาศ ' + record.code + ' เรียบร้อยแล้วค่ะ (ซิงก์ไปหน้าเว็บทันที!)');
    switchTab('properties');
  }

  /* ==========================================================================
   * 4. Leads Management
   * ========================================================================== */
  function renderLeads() {
    const db = C.getDB();
    const fromIso = document.getElementById('leadFromDate').value;
    const toIso = document.getElementById('leadToDate').value;
    const kw = (document.getElementById('leadSearchTxt').value || '').trim().toLowerCase();
    const typeMap = { viewing: '📅 นัดดูทรัพย์', sell: '📝 ฝากขาย/เช่า', build: '🏗️ ขอใบเสนอราคาสร้างบ้าน', callback: '📞 ฝากเบอร์โทรกลับ' };

    let list = (db.leads || []).filter(function (l) {
      if (l.deletedAt) return false;
      if (!inDateRange(l.createdAt, fromIso, toIso)) return false;
      if (kw) {
        return [l.name, l.phone, l.province, l.propCode, l.message].join(' ').toLowerCase().indexOf(kw) !== -1;
      }
      return true;
    });

    const tbody = document.getElementById('admLeadsTableBody');
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">ยังไม่มีรายชื่อลูกค้าติดต่อในช่วงวันที่ที่เลือก</td></tr>';
      return;
    }
    tbody.innerHTML = list.map(function (l) {
      return '<tr>' +
        '<td>' + C.escapeHtml(l.date || C.getTodayThaiDate(l.createdAt)) + '</td>' +
        '<td><span class="badge badge-sky">' + (typeMap[l.type] || l.type) + '</span></td>' +
        '<td><strong>' + C.escapeHtml(l.name) + '</strong><br>' + C.escapeHtml(l.phone) + '</td>' +
        '<td>' + C.escapeHtml(l.province) + (l.propCode ? '<br><code>' + C.escapeHtml(l.propCode) + '</code>' : '') + '</td>' +
        '<td>' + C.escapeHtml(l.message || '-') + (l.preferredTime ? '<br><small style="color:var(--brand-primary);">⏰ ' + C.escapeHtml(l.preferredTime) + '</small>' : '') + '</td>' +
        '<td><select class="select-ctrl" style="padding:5px 7px;font-size:13px;" data-lead-status="' + l.id + '"' + (canEdit() ? '' : ' disabled title="ไม่มีสิทธิ์แก้ไข"') + '>' +
          '<option value="new"' + (l.status === 'new' ? ' selected' : '') + '>🔴 ใหม่</option>' +
          '<option value="contacted"' + (l.status === 'contacted' ? ' selected' : '') + '>🟡 ติดต่อแล้ว</option>' +
          '<option value="scheduled"' + (l.status === 'scheduled' ? ' selected' : '') + '>🔵 นัดดูหน้างาน</option>' +
          '<option value="closed"' + (l.status === 'closed' ? ' selected' : '') + '>🟢 ปิดการขาย</option>' +
        '</select></td>' +
        '<td>' + (canDelete() ? '<button type="button" class="btn btn-danger btn-sm" data-del-lead="' + l.id + '">🗑️ ลบ</button>' : '-') + '</td>' +
      '</tr>';
    }).join('');
  }

  /* ==========================================================================
   * 5. Settings (6 ช่องทางติดต่อว่างไว้ก่อน + ทีมขาย + โลโก้ + โทนสี + Cloud)
   * ========================================================================== */
  function renderSettingsForm() {
    const s = C.getDB().settings;
    const contactNamesEl = document.getElementById('setContactNames');
    if (contactNamesEl) contactNamesEl.value = s.contactNames || '';
    document.getElementById('setEmail').value = s.email || '';
    document.getElementById('setLineId').value = s.lineId || '';
    document.getElementById('setLineUrl').value = s.lineUrl || '';
    document.getElementById('setPhoneMain').value = s.phoneMain || '';
    document.getElementById('setFacebook').value = s.facebookUrl || '';
    document.getElementById('setTiktok').value = s.tiktokUrl || '';
    document.getElementById('setInstagram').value = s.instagramUrl || '';
    document.getElementById('setYoutube').value = s.youtubeUrl || '';
    document.getElementById('setOfficeHours').value = s.officeHours || '';
    document.getElementById('setOfficeAddress').value = s.officeAddress || '';
    document.getElementById('setTheme').value = s.theme || 'eco-green';
    document.getElementById('setWatermark').value = s.watermarkText || '';
    document.getElementById('setExtraProvinces').value = (s.extraProvinces || []).join(', ');
    document.getElementById('setAdminPin').value = s.adminPin || '1612';
    document.getElementById('setStaffPin').value = s.staffPin || '0000';
    document.getElementById('setFbUrl').value = (s.cloudConfig && s.cloudConfig.firebaseDatabaseUrl) || '';
    document.getElementById('setR2Url').value = (s.cloudConfig && s.cloudConfig.r2UploadEndpoint) || '';
    document.getElementById('setWebhook').value = (s.cloudConfig && s.cloudConfig.webhookUrl) || '';
    renderSettingsTeamList();
  }

  function renderSettingsTeamList() {
    renderAdminFooter();
    const list = C.getDB().settings.salesTeam || [];
    const wrap = document.getElementById('settingsTeamList');
    if (!list.length) {
      wrap.innerHTML = '<div style="font-size:14px;color:var(--text-muted);">ยังไม่ได้เพิ่มรายชื่อทีมขาย (เพิ่มได้ไม่จำกัดช่องด้านบน)</div>';
      return;
    }
    wrap.innerHTML = list.map(function (m, idx) {
      return '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:var(--bg-subtle);">' +
        '<div><strong>' + C.escapeHtml(m.name) + '</strong> (' + C.escapeHtml(m.area || 'สกลนคร') + ') • 📞 ' + C.escapeHtml(m.phone || '-') + ' • 💬 ' + C.escapeHtml(m.line || '-') + '</div>' +
        '<button type="button" class="btn btn-danger btn-sm" data-del-team="' + idx + '">ลบ</button>' +
      '</div>';
    }).join('');
  }

  /* ==========================================================================
   * 5.5 Users Management & 4-Level RBAC (เพิ่ม / แก้ไข / ลบ ผู้ใช้)
   * ========================================================================== */
  function updateUserPermHint() {
    const sel = document.getElementById('usrPerm');
    const hint = document.getElementById('usrPermHint');
    if (!sel || !hint) return;
    const meta = PERM_META[sel.value] || PERM_META.add_edit_delete;
    hint.textContent = meta.hint;
  }

  function renderUsers() {
    const db = C.getDB();
    if (!Array.isArray(db.users)) db.users = [];
    const liveUsers = db.users.filter(function (u) { return !u.deletedAt; });
    const navUsrCnt = document.getElementById('navUserCount');
    if (navUsrCnt) navUsrCnt.textContent = liveUsers.length;

    const fromIso = document.getElementById('userFromDate')?.value || '';
    const toIso = document.getElementById('userToDate')?.value || '';
    const kw = (document.getElementById('userSearchTxt')?.value || '').trim().toLowerCase();
    const permFilter = document.getElementById('userFilterPerm')?.value || 'all';

    const list = liveUsers.filter(function (u) {
      if (!inDateRange(u.createdAt, fromIso, toIso)) return false;
      if (permFilter !== 'all' && u.permissionLevel !== permFilter) return false;
      if (kw) {
        return [u.username, u.displayName, u.phone].join(' ').toLowerCase().indexOf(kw) !== -1;
      }
      return true;
    });

    const tbody = document.getElementById('admUsersTableBody');
    if (!tbody) return;
    if (!list.length) {
      tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;padding:24px;color:var(--text-muted);">ยังไม่มีรายชื่อผู้ใช้งาน — กดปุ่ม "➕ เพิ่มผู้ใช้ใหม่" ด้านบนเพื่อสร้างบัญชีพร้อมกำหนดสิทธิ์ 4 ระดับได้เลยค่ะ</td></tr>';
      return;
    }

    tbody.innerHTML = list.map(function (u) {
      const meta = PERM_META[u.permissionLevel] || PERM_META.add_edit;
      const isActive = u.active !== false;
      return '<tr>' +
        '<td class="col-center col-nowrap">' + C.getTodayThaiDate(u.createdAt) + '</td>' +
        '<td class="col-left col-nowrap"><strong>' + C.escapeHtml(u.username) + '</strong></td>' +
        '<td class="col-left"><strong>' + C.escapeHtml(u.displayName) + '</strong>' + (u.phone ? '<br><small style="color:var(--text-muted);">📞 ' + C.escapeHtml(u.phone) + '</small>' : '') + '</td>' +
        '<td class="col-center col-nowrap"><span class="usr-pin-mask" data-real-pin="' + C.escapeHtml(u.pin) + '">••••••</span> <button type="button" class="btn btn-outline btn-sm" style="padding:2px 6px;font-size:12px;" data-reveal-pin="1" title="แสดง/ซ่อนรหัส">👁️</button></td>' +
        '<td class="col-center col-nowrap"><span class="badge ' + meta.badgeClass + '">' + C.escapeHtml(meta.label) + '</span></td>' +
        '<td class="col-center col-nowrap">' + (isActive ? '<span class="badge badge-green">🟢 เปิดใช้</span>' : '<span class="badge badge-red">🔴 ระงับ</span>') + '</td>' +
        '<td class="col-center col-nowrap"><div class="user-action-row" style="justify-content:center;">' +
          '<button type="button" class="btn btn-act-edit btn-sm" data-ed-user="' + u.id + '">✏️ แก้ไข</button>' +
          '<button type="button" class="btn btn-outline btn-sm" data-toggle-user="' + u.id + '">' + (isActive ? '⏸️ ระงับ' : '▶️ เปิดใช้') + '</button>' +
          '<button type="button" class="btn btn-act-del btn-sm" data-del-user="' + u.id + '">🗑️ ลบ</button>' +
        '</div></td>' +
      '</tr>';
    }).join('');
  }

  function openUserModal(userId) {
    if (!isSuperAdmin()) {
      showToast('🚫 เฉพาะ Admin สูงสุดเท่านั้นที่เพิ่ม/แก้ไขผู้ใช้ได้ค่ะ');
      return;
    }
    const db = C.getDB();
    if (!Array.isArray(db.users)) db.users = [];
    const u = userId ? db.users.find(function (x) { return x.id === userId; }) : null;
    document.getElementById('userModalTitle').textContent = u ? ('✏️ แก้ไขผู้ใช้งาน: ' + u.username) : '➕ เพิ่มผู้ใช้งานใหม่ & กำหนดสิทธิ์';
    document.getElementById('usrId').value = u ? u.id : '';
    document.getElementById('usrUsername').value = u ? u.username : '';
    document.getElementById('usrDisplayName').value = u ? u.displayName : '';
    document.getElementById('usrPin').value = u ? u.pin : '';
    document.getElementById('usrPin').type = 'password';
    const pinBtn = document.getElementById('btnToggleUsrPin');
    if (pinBtn) pinBtn.textContent = '👁️ แสดง';
    document.getElementById('usrPhone').value = u ? (u.phone || '') : '';
    document.getElementById('usrPerm').value = u && PERM_META[u.permissionLevel] ? u.permissionLevel : 'add_edit_delete';
    document.getElementById('usrActive').value = (u && u.active === false) ? 'false' : 'true';
    updateUserPermHint();
    document.getElementById('userModal').classList.add('open');
  }

  function closeUserModal() {
    document.getElementById('userModal').classList.remove('open');
  }

  async function saveUserFromModal() {
    if (!isSuperAdmin()) return;
    const db = C.getDB();
    if (!Array.isArray(db.users)) db.users = [];
    const id = document.getElementById('usrId').value.trim();
    const username = document.getElementById('usrUsername').value.trim();
    const displayName = document.getElementById('usrDisplayName').value.trim();
    const pin = document.getElementById('usrPin').value.trim();
    const phone = document.getElementById('usrPhone').value.trim();
    const permissionLevel = document.getElementById('usrPerm').value;
    const active = document.getElementById('usrActive').value !== 'false';

    if (!username || !displayName || !pin) {
      showToast('⚠️ กรุณากรอก ชื่อผู้ใช้ (Username), ชื่อ-นามสกุล และรหัส PIN ให้ครบค่ะ');
      return;
    }
    const dup = db.users.find(function (x) {
      return !x.deletedAt && x.id !== id && String(x.username || '').toLowerCase() === username.toLowerCase();
    });
    if (dup) {
      showToast('❌ ชื่อผู้ใช้ "' + username + '" มีอยู่ในระบบแล้ว กรุณาใช้ชื่ออื่นค่ะ');
      return;
    }

    const nowIso = new Date().toISOString();
    const existing = id ? db.users.find(function (x) { return x.id === id; }) : null;
    const permLabel = (PERM_META[permissionLevel] && PERM_META[permissionLevel].label) || permissionLevel;

    if (existing) {
      existing.username = username;
      existing.displayName = displayName;
      existing.pin = pin;
      existing.phone = phone;
      existing.permissionLevel = permissionLevel;
      existing.active = active;
      existing.updatedAt = nowIso;
      C.appendAudit(db, getActorName(), 'UPDATE_USER', username, displayName + ' • สิทธิ์: ' + permLabel);
    } else {
      db.users.unshift({
        id: 'usr-' + Date.now() + '-' + Math.random().toString(36).slice(2, 5),
        username: username,
        displayName: displayName,
        pin: pin,
        phone: phone,
        permissionLevel: permissionLevel,
        active: active,
        createdAt: nowIso,
        updatedAt: nowIso,
        deletedAt: null
      });
      C.appendAudit(db, getActorName(), 'CREATE_USER', username, displayName + ' • สิทธิ์: ' + permLabel);
    }

    await C.saveDB(db);
    closeUserModal();
    renderUsers();
    showToast(existing ? ('✅ แก้ไขผู้ใช้งาน ' + username + ' เรียบร้อยแล้วค่ะ!') : ('✅ เพิ่มผู้ใช้งาน ' + username + ' (' + permLabel + ') เรียบร้อยแล้วค่ะ!'));
  }

  /* ==========================================================================
   * 6. Trash (กู้คืน 30 วัน) & Audit Log
   * ========================================================================== */
  function renderTrashAndAudit() {
    const db = C.getDB();
    const trashedProps = (db.properties || []).filter(function (p) { return p.deletedAt; });
    const trashedLeads = (db.leads || []).filter(function (l) { return l.deletedAt; });
    const trashedUsers = (db.users || []).filter(function (u) { return u.deletedAt; });
    const wrap = document.getElementById('trashListWrap');
    const itemsHtml = [];

    trashedProps.forEach(function (p) {
      itemsHtml.push('<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 12px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:#fff7ed;">' +
        '<div><span class="badge badge-gold">ประกาศ</span> <strong>' + C.escapeHtml(p.code) + '</strong> ' + C.escapeHtml(p.title.slice(0, 60)) + ' <small>(ลบเมื่อ ' + C.getTodayThaiDate(p.deletedAt) + ')</small></div>' +
        '<div style="display:flex;gap:6px;">' +
          (canEdit() || isSuperAdmin() ? '<button type="button" class="btn btn-primary btn-sm" data-restore-prop="' + p.id + '">♻️ กู้คืน</button>' : '') +
          (isSuperAdmin() ? '<button type="button" class="btn btn-danger btn-sm" data-purge-prop="' + p.id + '">ลบถาวร</button>' : '') +
        '</div></div>');
    });
    trashedLeads.forEach(function (l) {
      itemsHtml.push('<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 12px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:#fff7ed;">' +
        '<div><span class="badge badge-sky">ลูกค้า</span> <strong>' + C.escapeHtml(l.name) + '</strong> (' + C.escapeHtml(l.phone) + ') <small>(ลบเมื่อ ' + C.getTodayThaiDate(l.deletedAt) + ')</small></div>' +
        '<div style="display:flex;gap:6px;">' +
          (canEdit() || isSuperAdmin() ? '<button type="button" class="btn btn-primary btn-sm" data-restore-lead="' + l.id + '">♻️ กู้คืน</button>' : '') +
          (isSuperAdmin() ? '<button type="button" class="btn btn-danger btn-sm" data-purge-lead="' + l.id + '">ลบถาวร</button>' : '') +
        '</div></div>');
    });
    if (isSuperAdmin()) {
      trashedUsers.forEach(function (u) {
        const meta = PERM_META[u.permissionLevel] || PERM_META.add_edit;
        itemsHtml.push('<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;padding:9px 12px;border:1px solid var(--border-soft);border-radius:9px;margin-bottom:6px;background:#fff7ed;">' +
          '<div><span class="badge badge-purple">ผู้ใช้งาน</span> <strong>' + C.escapeHtml(u.username) + '</strong> (' + C.escapeHtml(u.displayName) + ' • ' + C.escapeHtml(meta.label) + ') <small>(ลบเมื่อ ' + C.getTodayThaiDate(u.deletedAt) + ')</small></div>' +
          '<div style="display:flex;gap:6px;">' +
            '<button type="button" class="btn btn-primary btn-sm" data-restore-user="' + u.id + '">♻️ กู้คืน</button>' +
            '<button type="button" class="btn btn-danger btn-sm" data-purge-user="' + u.id + '">ลบถาวร</button>' +
          '</div></div>');
      });
    }
    wrap.innerHTML = itemsHtml.length ? itemsHtml.join('') : '<div style="color:var(--text-muted);font-size:14.5px;">ถังขยะว่างเปล่าค่ะ</div>';

    const fDate = (document.getElementById('auditFilterDate').value || '').trim().toLowerCase();
    const logs = (db.auditLogs || []).filter(function (lg) {
      if (!fDate) return true;
      return (String(lg.date || '') + ' ' + String(lg.isoDate || '') + ' ' + String(lg.target || '')).toLowerCase().indexOf(fDate) !== -1;
    });
    document.getElementById('auditTableBody').innerHTML = logs.slice(0, 120).map(function (lg) {
      const t = lg.timestamp ? new Date(lg.timestamp).toLocaleTimeString('th-TH') : '-';
      return '<tr><td>' + C.escapeHtml(lg.date) + '</td><td>' + C.escapeHtml(t) + '</td><td>' + C.escapeHtml(lg.actor) + '</td><td><code>' + C.escapeHtml(lg.action) + '</code></td><td>' + C.escapeHtml(lg.target) + '</td><td>' + C.escapeHtml(lg.detail) + '</td></tr>';
    }).join('');
  }

  /* ==========================================================================
   * Admin 1-Click Social Share Modal
   * ========================================================================== */
  async function openAdminShareModal(id) {
    const db = C.getDB();
    const p = db.properties.find(function (x) { return x.id === id; });
    if (!p) return;
    const s = db.settings;
    const caption = P.buildSocialCaption(p, s);
    const body = document.getElementById('admShareBody');
    body.innerHTML =
      '<div class="two-col">' +
        '<div>' +
          '<label class="field-label">📝 แคปชันพร้อมโพสต์ 7 จังหวัด (1 คลิก)</label>' +
          '<textarea id="admCapBox" class="textarea-ctrl" rows="11" style="font-size:14px;">' + C.escapeHtml(caption) + '</textarea>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="admCopyCap">📋 คัดลอกแคปชัน</button>' +
            '<button type="button" class="btn btn-gold btn-sm" id="admDlH">⬇️ โปสเตอร์ 1200×630 (FB/LINE)</button>' +
            '<button type="button" class="btn btn-sky btn-sm" id="admDlV">⬇️ โปสเตอร์ 1080×1350 (TikTok)</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="admDlQr">⬇️ QR ป้ายไวนิล</button>' +
          '</div>' +
        '</div>' +
        '<div><img id="admPosterPrev" alt="ตัวอย่างโปสเตอร์" style="width:100%;border-radius:10px;border:1.5px solid var(--border-soft);"></div>' +
      '</div>';
    document.getElementById('admShareModal').classList.add('open');
    P.generatePosterDataUrl(p, 'horizontal', s).then(function (u) {
      const img = document.getElementById('admPosterPrev');
      if (img) img.src = u;
    });
    document.getElementById('admCopyCap').addEventListener('click', async function () {
      const t = document.getElementById('admCapBox').value;
      const ok = await C.copyText(t);
      showToast(ok ? 'คัดลอกแคปชันเรียบร้อยแล้วค่ะ!' : 'กรุณากด Ctrl+C เพื่อคัดลอกข้อความในกล่องค่ะ');
    });
    document.getElementById('admDlH').addEventListener('click', async function () {
      const u = await P.downloadPosterPng(p, 'horizontal', s);
      document.getElementById('admPosterPrev').src = u;
      showToast('ดาวน์โหลดโปสเตอร์ Facebook/LINE เรียบร้อยค่ะ!');
    });
    document.getElementById('admDlV').addEventListener('click', async function () {
      const u = await P.downloadPosterPng(p, 'vertical', s);
      document.getElementById('admPosterPrev').src = u;
      showToast('ดาวน์โหลดโปสเตอร์ TikTok/Reels เรียบร้อยค่ะ!');
    });
    document.getElementById('admDlQr').addEventListener('click', function () {
      P.downloadQrPng(p, s);
      showToast('ดาวน์โหลด QR Code ป้ายไวนิลเรียบร้อยค่ะ!');
    });
  }

  /* ==========================================================================
   * Bind Events & Boot
   * ========================================================================== */
  function bindEvents() {
    document.getElementById('confirmNo').addEventListener('click', closeConfirm);
    document.getElementById('confirmCloseX').addEventListener('click', closeConfirm);
    document.getElementById('confirmYes').addEventListener('click', function () {
      const fn = pendingConfirmFn;
      closeConfirm();
      if (typeof fn === 'function') fn();
    });
    document.getElementById('btnCloseAdmShare').addEventListener('click', function () {
      document.getElementById('admShareModal').classList.remove('open');
    });

    // Login แบบปลอดภัย 2 ช่องว่าง (Username + Password/PIN — ไม่โชว์ลิสต์ผู้ใช้ ไม่ใบ้รหัสผ่าน)
    document.getElementById('adminLoginForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      const db = C.getDB();
      const uname = (document.getElementById('loginUsername')?.value || '').trim().toLowerCase();
      const pin = (document.getElementById('loginPin')?.value || '').trim();
      if (!uname || !pin) {
        showToast('⚠️ กรุณากรอกชื่อผู้ใช้และรหัสผ่านให้ครบค่ะ');
        return;
      }
      const matched = (db.users || []).find(function (u) {
        return !u.deletedAt && String(u.username || '').toLowerCase() === uname;
      });
      if (!matched || String(matched.pin || '') !== pin) {
        showToast('❌ ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้องค่ะ');
        return;
      }
      if (matched.active === false) {
        showToast('🚫 บัญชีนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบค่ะ');
        return;
      }
      currentUser = matched;
      currentRole = matched.permissionLevel === 'super_admin' ? 'admin' : 'user';
      const pMeta = PERM_META[matched.permissionLevel] || PERM_META.add_edit;
      document.getElementById('adminLoginScreen').style.display = 'none';
      document.getElementById('adminWorkspace').style.display = 'grid';
      document.getElementById('adminRoleLabel').textContent = (currentRole === 'admin' ? '👑 ' : '🔑 ') + matched.displayName + ' (' + pMeta.label + ')';
      document.getElementById('adminPlatformLabel').textContent = 'โหมด: ' + C.getRuntimePlatform();
      applyPermissionUI();
      switchTab('dashboard');
      showToast('✅ เข้าสู่ระบบสำเร็จ ยินดีต้อนรับ ' + matched.displayName + ' ค่ะ!');
    });

    document.getElementById('btnAdminLogout').addEventListener('click', function () {
      askConfirm('ยืนยันออกจากระบบ', 'ท่านแน่ใจหรือไม่ที่จะออกจากระบบหลังบ้านแอดมิน?', function () {
        currentRole = null;
        currentUser = null;
        document.getElementById('adminWorkspace').style.display = 'none';
        document.getElementById('adminLoginScreen').style.display = 'flex';
        const lu = document.getElementById('loginUsername');
        if (lu) lu.value = '';
        document.getElementById('loginPin').value = '';
      });
    });

    // เมนู Admin มือถือ/แท็บเล็ต (ปุ่ม ☰ เมนู เปิด/ปิดแผง 6 แท็บ + พับเก็บอัตโนมัติเมื่อเลือกแท็บ)
    const mobMenuBtn = document.getElementById('btnAdminMobMenu');
    const mobMenuWrap = document.getElementById('adminSidebarMenuWrap');
    function setAdminMobMenu(open) {
      if (!mobMenuWrap || !mobMenuBtn) return;
      mobMenuWrap.classList.toggle('is-open', Boolean(open));
      mobMenuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
      mobMenuBtn.textContent = open ? '✕ ปิดเมนู' : '☰ เมนู';
    }
    if (mobMenuBtn && mobMenuWrap) {
      mobMenuBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        setAdminMobMenu(!mobMenuWrap.classList.contains('is-open'));
      });
      document.addEventListener('click', function (ev) {
        if (!mobMenuWrap.classList.contains('is-open')) return;
        if (ev.target.closest('.admin-sidebar')) return;
        setAdminMobMenu(false);
      });
    }

    document.querySelectorAll('.admin-nav-btn[data-admin-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const t = btn.getAttribute('data-admin-tab');
        if (t === 'editor') openEditorForNew();
        else switchTab(t);
        setAdminMobMenu(false);
      });
    });

    document.getElementById('btnQuickNewProp').addEventListener('click', openEditorForNew);
    document.getElementById('btnAddPropFromList').addEventListener('click', openEditorForNew);
    document.getElementById('btnCancelEdit').addEventListener('click', function () { switchTab('properties'); });

    document.querySelectorAll('[data-date-preset]').forEach(function (b) {
      b.addEventListener('click', function () { setDatePreset(b.getAttribute('data-date-preset')); });
    });
    document.getElementById('dashFromDate').addEventListener('change', renderDashboard);
    document.getElementById('dashToDate').addEventListener('change', renderDashboard);

    document.getElementById('admSearchProp').addEventListener('input', renderPropList);
    document.getElementById('admFilterGroup').addEventListener('change', renderPropList);
    document.getElementById('admFilterStatus').addEventListener('change', renderPropList);
    document.getElementById('admFilterProv').addEventListener('change', renderPropList);

    document.getElementById('leadFromDate').addEventListener('change', renderLeads);
    document.getElementById('leadToDate').addEventListener('change', renderLeads);
    document.getElementById('leadSearchTxt').addEventListener('input', renderLeads);
    document.getElementById('auditFilterDate').addEventListener('input', renderTrashAndAudit);

    // Users Tab & Modal Controls (RBAC)
    document.getElementById('btnAddNewUser')?.addEventListener('click', function () { openUserModal(null); });
    document.getElementById('btnCloseUserModal')?.addEventListener('click', closeUserModal);
    document.getElementById('btnCancelUserModal')?.addEventListener('click', closeUserModal);
    document.getElementById('usrPerm')?.addEventListener('change', updateUserPermHint);
    document.getElementById('userEditorForm')?.addEventListener('submit', function (ev) {
      ev.preventDefault();
      saveUserFromModal();
    });
    document.getElementById('userFromDate')?.addEventListener('change', renderUsers);
    document.getElementById('userToDate')?.addEventListener('change', renderUsers);
    document.getElementById('userSearchTxt')?.addEventListener('input', renderUsers);
    document.getElementById('userFilterPerm')?.addEventListener('change', renderUsers);
    document.getElementById('btnExportUsersCsv')?.addEventListener('click', function () {
      const db = C.getDB();
      const rows = (db.users || []).filter(function (u) { return !u.deletedAt; }).map(function (u) {
        const meta = PERM_META[u.permissionLevel] || PERM_META.add_edit;
        return [C.getTodayThaiDate(u.createdAt), u.username, u.displayName, u.phone || '', meta.label, u.active === false ? 'ระงับ' : 'เปิดใช้'];
      });
      C.exportCsvFile('Users_PPPropertySakon_' + C.toIsoDate() + '.csv', ['วันที่สร้าง', 'ชื่อผู้ใช้', 'ชื่อ-นามสกุล', 'เบอร์โทร/แผนก', 'ระดับสิทธิ์', 'สถานะ'], rows);
      showToast('📊 ส่งออกรายชื่อผู้ใช้งาน Excel (.csv) เรียบร้อยแล้วค่ะ!');
    });

    // Clear all sample properties in 1 click
    document.getElementById('btnClearSampleProps').addEventListener('click', function () {
      if (!canDelete()) {
        showToast('🚫 บัญชีนี้ไม่มีสิทธิ์ลบรายการค่ะ');
        return;
      }
      askConfirm('ลบข้อมูลตัวอย่างทั้งหมด', 'ต้องการย้ายประกาศตัวอย่างทั้งหมดลงถังขยะเพื่อลงทรัพย์จริงของร้านใช่ไหมคะ? (กู้คืนได้ในถังขยะ)', async function () {
        const db = C.getDB();
        let cnt = 0;
        db.properties.forEach(function (p) {
          if (p.isSample && !p.deletedAt) { p.deletedAt = new Date().toISOString(); cnt++; }
        });
        C.appendAudit(db, getActorName(), 'CLEAR_SAMPLES', 'Sample Listings', 'ย้ายรายการตัวอย่างลงถังขยะ ' + cnt + ' รายการ');
        await C.saveDB(db);
        renderPropList();
        renderDashboard();
        showToast('ย้ายข้อมูลตัวอย่าง ' + cnt + ' รายการลงถังขยะเรียบร้อยแล้วค่ะ!');
      });
    });

    // Global delegated clicks in admin
    document.addEventListener('click', async function (ev) {
      const edBtn = ev.target.closest('[data-ed-prop]');
      if (edBtn) { openEditorForEdit(edBtn.getAttribute('data-ed-prop')); return; }

      const shBtn = ev.target.closest('[data-adm-share]');
      if (shBtn) { openAdminShareModal(shBtn.getAttribute('data-adm-share')); return; }

      const pinBtn = ev.target.closest('[data-pin-prop]');
      if (pinBtn) {
        if (!canEdit()) { showToast('🚫 บัญชีนี้ไม่มีสิทธิ์แก้ไข/ปักหมุดค่ะ'); return; }
        const db = C.getDB();
        const p = db.properties.find(function (x) { return x.id === pinBtn.getAttribute('data-pin-prop'); });
        if (p) {
          p.pinned = !p.pinned;
          p.updatedAt = new Date().toISOString();
          C.appendAudit(db, getActorName(), 'PIN_TOGGLE', p.code, p.pinned ? 'ปักหมุดบนสุด' : 'ยกเลิกปักหมุด');
          await C.saveDB(db);
          renderPropList();
          showToast(p.pinned ? 'ปักหมุด ' + p.code + ' บนสุดแล้วค่ะ' : 'ยกเลิกปักหมุดแล้วค่ะ');
        }
        return;
      }

      const dupBtn = ev.target.closest('[data-dup-prop]');
      if (dupBtn) {
        if (!canAdd()) { showToast('🚫 บัญชีนี้ไม่มีสิทธิ์เพิ่ม/คัดลอกประกาศค่ะ'); return; }
        const db = C.getDB();
        const orig = db.properties.find(function (x) { return x.id === dupBtn.getAttribute('data-dup-prop'); });
        if (orig) {
          const copy = C.deepClone(orig);
          copy.id = 'prop-' + Date.now();
          copy.code = C.generatePropertyCode(copy.province, copy.group, db.properties);
          copy.title = '[คัดลอก] ' + copy.title;
          copy.status = 'draft';
          copy.isSample = false;
          copy.createdAt = new Date().toISOString();
          copy.updatedAt = copy.createdAt;
          db.properties.unshift(copy);
          C.appendAudit(db, getActorName(), 'DUPLICATE', copy.code, 'คัดลอกจาก ' + orig.code);
          await C.saveDB(db);
          if (canEdit()) openEditorForEdit(copy.id);
          else renderPropList();
          showToast('คัดลอกประกาศเป็น ' + copy.code + ' แล้วค่ะ!');
        }
        return;
      }

      const delProp = ev.target.closest('[data-del-prop]');
      if (delProp) {
        if (!canDelete()) { showToast('🚫 บัญชีนี้ไม่มีสิทธิ์ลบประกาศค่ะ'); return; }
        const id = delProp.getAttribute('data-del-prop');
        const db = C.getDB();
        const p = db.properties.find(function (x) { return x.id === id; });
        if (!p) return;
        askConfirm('ยืนยันลบประกาศ', 'ต้องการลบประกาศ [' + p.code + '] ย้ายลงถังขยะ (กู้คืนได้ 30 วัน) ใช่ไหมคะ?', async function () {
          p.deletedAt = new Date().toISOString();
          C.appendAudit(db, getActorName(), 'TRASH_PROPERTY', p.code, p.title);
          await C.saveDB(db);
          renderPropList();
          renderDashboard();
          showToast('ย้ายประกาศลงถังขยะแล้วค่ะ (กู้คืนได้ในแท็บถังขยะ)');
        });
        return;
      }

      const delLead = ev.target.closest('[data-del-lead]');
      if (delLead) {
        if (!canDelete()) { showToast('🚫 บัญชีนี้ไม่มีสิทธิ์ลบรายชื่อลูกค้าค่ะ'); return; }
        const id = delLead.getAttribute('data-del-lead');
        const db = C.getDB();
        const l = db.leads.find(function (x) { return x.id === id; });
        if (!l) return;
        askConfirm('ยืนยันลบรายชื่อลูกค้า', 'ต้องการย้ายข้อมูลลูกค้า "' + l.name + '" ลงถังขยะใช่ไหมคะ?', async function () {
          l.deletedAt = new Date().toISOString();
          C.appendAudit(db, getActorName(), 'TRASH_LEAD', l.name, l.phone);
          await C.saveDB(db);
          renderLeads();
          showToast('ย้ายรายชื่อลูกค้าลงถังขยะเรียบร้อยค่ะ');
        });
        return;
      }

      // แสดง/ซ่อนรหัสผ่านในตารางรายชื่อผู้ใช้ (เฉพาะตอน Admin กดดู)
      const revPin = ev.target.closest('[data-reveal-pin]');
      if (revPin) {
        const span = revPin.parentElement && revPin.parentElement.querySelector('.usr-pin-mask');
        if (span) {
          const showing = span.getAttribute('data-shown') === '1';
          span.textContent = showing ? '••••••' : (span.getAttribute('data-real-pin') || '');
          span.setAttribute('data-shown', showing ? '0' : '1');
          revPin.textContent = showing ? '👁️' : '🙈';
        }
        return;
      }

      // User CRUD actions (Admin เท่านั้น)
      const edUser = ev.target.closest('[data-ed-user]');
      if (edUser) { openUserModal(edUser.getAttribute('data-ed-user')); return; }

      const togUser = ev.target.closest('[data-toggle-user]');
      if (togUser) {
        if (!isSuperAdmin()) { showToast('🚫 เฉพาะ Admin สูงสุดเท่านั้นค่ะ'); return; }
        const db = C.getDB();
        const u = (db.users || []).find(function (x) { return x.id === togUser.getAttribute('data-toggle-user'); });
        if (u) {
          const activeSuperAdmins = (db.users || []).filter(function (x) { return !x.deletedAt && x.active !== false && x.permissionLevel === 'super_admin'; });
          if (u.permissionLevel === 'super_admin' && u.active !== false && activeSuperAdmins.length <= 1) {
            showToast('⚠️ ห้ามระงับ Admin สูงสุดคนสุดท้ายของระบบค่ะ (ต้องสร้าง Admin สูงสุดคนอื่นไว้ก่อน)');
            return;
          }
          u.active = u.active === false ? true : false;
          u.updatedAt = new Date().toISOString();
          C.appendAudit(db, getActorName(), 'USER_STATUS', u.username, u.active ? 'เปิดใช้งาน' : 'ระงับชั่วคราว');
          await C.saveDB(db);
          renderUsers();
          showToast(u.active ? ('🟢 เปิดใช้งานบัญชี ' + u.username + ' แล้วค่ะ') : ('🔴 ระงับบัญชี ' + u.username + ' ชั่วคราวแล้วค่ะ'));
        }
        return;
      }

      const delUser = ev.target.closest('[data-del-user]');
      if (delUser) {
        if (!isSuperAdmin()) { showToast('🚫 เฉพาะ Admin สูงสุดเท่านั้นค่ะ'); return; }
        const id = delUser.getAttribute('data-del-user');
        const db = C.getDB();
        const u = (db.users || []).find(function (x) { return x.id === id; });
        if (!u) return;
        const activeSuperAdmins = (db.users || []).filter(function (x) { return !x.deletedAt && x.active !== false && x.permissionLevel === 'super_admin'; });
        if (u.permissionLevel === 'super_admin' && activeSuperAdmins.length <= 1) {
          showToast('⚠️ ห้ามลบ Admin สูงสุดคนสุดท้ายค่ะ (ให้แก้ไขชื่อ/รหัสผ่าน หรือสร้าง Admin สูงสุดคนใหม่ก่อนแล้วค่อยลบ)');
          return;
        }
        askConfirm('ยืนยันลบผู้ใช้งาน', 'ต้องการลบผู้ใช้งาน "' + u.displayName + ' (' + u.username + ')" ย้ายลงถังขยะ (กู้คืนได้ 30 วัน) ใช่ไหมคะ?', async function () {
          u.deletedAt = new Date().toISOString();
          C.appendAudit(db, getActorName(), 'TRASH_USER', u.username, u.displayName);
          await C.saveDB(db);
          renderUsers();
          showToast('🗑️ ย้ายผู้ใช้งาน ' + u.username + ' ลงถังขยะแล้วค่ะ (เข้าด้วยชื่อนี้ไม่ได้แล้ว)');
        });
        return;
      }

      const restUser = ev.target.closest('[data-restore-user]');
      if (restUser) {
        if (!isSuperAdmin()) return;
        const db = C.getDB();
        const u = (db.users || []).find(function (x) { return x.id === restUser.getAttribute('data-restore-user'); });
        if (u) {
          u.deletedAt = null;
          C.appendAudit(db, getActorName(), 'RESTORE_USER', u.username, 'กู้คืนผู้ใช้งานจากถังขยะ');
          await C.saveDB(db);
          renderTrashAndAudit();
          renderUsers();
          showToast('♻️ กู้คืนผู้ใช้งาน ' + u.username + ' เรียบร้อยแล้วค่ะ!');
        }
        return;
      }

      const purgeUser = ev.target.closest('[data-purge-user]');
      if (purgeUser) {
        if (!isSuperAdmin()) return;
        const id = purgeUser.getAttribute('data-purge-user');
        askConfirm('ลบผู้ใช้งานถาวร', 'ต้องการลบผู้ใช้งานนี้ออกจากระบบถาวรใช่ไหมคะ?', async function () {
          const db = C.getDB();
          const u = (db.users || []).find(function (x) { return x.id === id; });
          db.users = (db.users || []).filter(function (x) { return x.id !== id; });
          C.appendAudit(db, getActorName(), 'PURGE_USER', u ? u.username : id, 'ลบถาวร');
          await C.saveDB(db);
          renderTrashAndAudit();
          showToast('ลบผู้ใช้งานถาวรเรียบร้อยแล้วค่ะ');
        });
        return;
      }

      const restProp = ev.target.closest('[data-restore-prop]');
      if (restProp) {
        const db = C.getDB();
        const p = db.properties.find(function (x) { return x.id === restProp.getAttribute('data-restore-prop'); });
        if (p) {
          p.deletedAt = null;
          C.appendAudit(db, currentRole, 'RESTORE_PROPERTY', p.code, 'กู้คืนจากถังขยะ');
          await C.saveDB(db);
          renderTrashAndAudit();
          showToast('♻️ กู้คืนประกาศ ' + p.code + ' เรียบร้อยแล้วค่ะ!');
        }
        return;
      }

      const purgeProp = ev.target.closest('[data-purge-prop]');
      if (purgeProp) {
        const id = purgeProp.getAttribute('data-purge-prop');
        askConfirm('ลบถาวร (ไม่สามารถกู้คืนได้)', 'ท่านแน่ใจหรือไม่ที่จะลบประกาศนี้ออกจากระบบถาวร?', async function () {
          const db = C.getDB();
          const p = db.properties.find(function (x) { return x.id === id; });
          db.properties = db.properties.filter(function (x) { return x.id !== id; });
          C.appendAudit(db, currentRole, 'PURGE_PROPERTY', p ? p.code : id, 'ลบถาวร');
          await C.saveDB(db);
          renderTrashAndAudit();
          showToast('ลบประกาศถาวรเรียบร้อยแล้วค่ะ');
        });
        return;
      }

      const restLead = ev.target.closest('[data-restore-lead]');
      if (restLead) {
        const db = C.getDB();
        const l = db.leads.find(function (x) { return x.id === restLead.getAttribute('data-restore-lead'); });
        if (l) {
          l.deletedAt = null;
          C.appendAudit(db, currentRole, 'RESTORE_LEAD', l.name, 'กู้คืนจากถังขยะ');
          await C.saveDB(db);
          renderTrashAndAudit();
          showToast('♻️ กู้คืนรายชื่อลูกค้าเรียบร้อยค่ะ');
        }
        return;
      }

      const purgeLead = ev.target.closest('[data-purge-lead]');
      if (purgeLead) {
        const id = purgeLead.getAttribute('data-purge-lead');
        askConfirm('ลบถาวร', 'ต้องการลบรายชื่อลูกค้านี้ถาวรใช่ไหมคะ?', async function () {
          const db = C.getDB();
          db.leads = db.leads.filter(function (x) { return x.id !== id; });
          C.appendAudit(db, currentRole, 'PURGE_LEAD', id, 'ลบถาวร');
          await C.saveDB(db);
          renderTrashAndAudit();
          showToast('ลบรายชื่อลูกค้าถาวรเรียบร้อยค่ะ');
        });
        return;
      }

      const delTeam = ev.target.closest('[data-del-team]');
      if (delTeam) {
        const idx = Number(delTeam.getAttribute('data-del-team'));
        const db = C.getDB();
        db.settings.salesTeam.splice(idx, 1);
        await C.saveDB(db);
        renderSettingsTeamList();
        showToast('ลบรายชื่อทีมขายแล้วค่ะ');
      }
    });

    // Quick status change on property / lead
    document.addEventListener('change', async function (ev) {
      const qs = ev.target.closest('[data-quick-status]');
      if (qs) {
        if (!canEdit()) {
          showToast('🚫 บัญชีนี้ไม่มีสิทธิ์แก้ไขสถานะประกาศค่ะ');
          renderPropList();
          return;
        }
        const db = C.getDB();
        const p = db.properties.find(function (x) { return x.id === qs.getAttribute('data-quick-status'); });
        if (p) {
          p.status = qs.value;
          p.updatedAt = new Date().toISOString();
          C.appendAudit(db, getActorName(), 'STATUS_CHANGE', p.code, 'เปลี่ยนสถานะเป็น ' + qs.value);
          await C.saveDB(db);
          showToast('อัปเดตสถานะ ' + p.code + ' ทันทีแล้วค่ะ!');
        }
        return;
      }
      const ls = ev.target.closest('[data-lead-status]');
      if (ls) {
        if (!canEdit()) {
          showToast('🚫 บัญชีนี้ไม่มีสิทธิ์แก้ไขสถานะลูกค้าค่ะ');
          renderLeads();
          return;
        }
        const db = C.getDB();
        const l = db.leads.find(function (x) { return x.id === ls.getAttribute('data-lead-status'); });
        if (l) {
          l.status = ls.value;
          C.appendAudit(db, getActorName(), 'LEAD_STATUS', l.name, ls.value);
          await C.saveDB(db);
          showToast('อัปเดตสถานะติดตามลูกค้าแล้วค่ะ');
        }
      }
    });

    // Editor inputs & Multi-upload WebP
    document.getElementById('edProvince').addEventListener('change', function (e) {
      updateEditorDistrictDatalist(e.target.value);
      if (!document.getElementById('edId').value) {
        const t = D.PROPERTY_TYPES.find(function (x) { return x.id === document.getElementById('edType').value; });
        document.getElementById('edCode').value = C.generatePropertyCode(e.target.value, t ? t.group : 'land', C.getDB().properties);
      }
    });
    document.getElementById('edDistrict').addEventListener('input', function (e) {
      updateEditorSubdistrictDatalist(document.getElementById('edProvince').value, e.target.value);
    });
    ['edPrice', 'edRai', 'edNgan', 'edSqw'].forEach(function (id) {
      document.getElementById(id).addEventListener('input', updateEditorAutoCalc);
    });
    document.getElementById('btnParseMap').addEventListener('click', function () {
      const parsed = C.parseGoogleMapsInput(document.getElementById('edMapPaste').value);
      if (parsed) {
        document.getElementById('edLat').value = parsed.lat;
        document.getElementById('edLng').value = parsed.lng;
        showToast('✅ ดึงพิกัดแผนที่สำเร็จ: ' + parsed.lat + ', ' + parsed.lng);
      } else {
        showToast('⚠️ ไม่พบตัวเลขพิกัด กรุณาวางลิงก์ Google Maps ที่มี @lat,lng หรือพิมพ์ 17.1545, 104.1348 ค่ะ');
      }
    });

    const dropzone = document.getElementById('uploadDropzone');
    const fileInput = document.getElementById('edImageFiles');
    dropzone.addEventListener('click', function () { fileInput.click(); });
    fileInput.addEventListener('change', async function (ev) {
      const files = Array.from(ev.target.files || []);
      if (!files.length) return;
      const useWm = document.getElementById('edApplyWatermark').checked;
      const wmText = useWm ? (C.getDB().settings.watermarkText || 'PP PROPERTY SAKON NAKHON') : '';
      showToast('⏳ กำลังย่อและแปลง ' + files.length + ' รูปเป็น WebP คมชัด...');
      for (let i = 0; i < files.length; i++) {
        try {
          const res = await C.processUploadedImage(files[i], { maxWidth: 1600, quality: 0.84, watermarkText: wmText });
          const mediaId = 'img-' + Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2, 6);
          await C.saveMediaToIDB(mediaId, res.dataUrl);
          editorImages.push({ url: 'idb://' + mediaId, group: 'ภายนอก', caption: files[i].name.replace(/\.[^.]+$/, '') });
        } catch (err) {
          console.error(err);
        }
      }
      fileInput.value = '';
      await renderEditorImages();
      showToast('✅ อัปโหลดและแปลงรูป WebP เพิ่มอีก ' + files.length + ' รูปเรียบร้อยแล้วค่ะ!');
    });

    document.getElementById('btnAddExternalImg').addEventListener('click', async function () {
      const url = document.getElementById('edExternalImgUrl').value.trim();
      if (!url) return;
      editorImages.push({ url: url, group: 'ภายนอก', caption: '' });
      document.getElementById('edExternalImgUrl').value = '';
      await renderEditorImages();
      showToast('เพิ่มลิงก์รูปภายนอกเรียบร้อยค่ะ');
    });

    document.getElementById('edImagesGrid').addEventListener('click', async function (ev) {
      const cov = ev.target.closest('[data-img-cover]');
      if (cov) {
        const i = Number(cov.getAttribute('data-img-cover'));
        const item = editorImages.splice(i, 1)[0];
        editorImages.unshift(item);
        await renderEditorImages();
        return;
      }
      const lft = ev.target.closest('[data-img-left]');
      if (lft) {
        const i = Number(lft.getAttribute('data-img-left'));
        const tmp = editorImages[i - 1]; editorImages[i - 1] = editorImages[i]; editorImages[i] = tmp;
        await renderEditorImages();
        return;
      }
      const rgt = ev.target.closest('[data-img-right]');
      if (rgt) {
        const i = Number(rgt.getAttribute('data-img-right'));
        const tmp = editorImages[i + 1]; editorImages[i + 1] = editorImages[i]; editorImages[i] = tmp;
        await renderEditorImages();
        return;
      }
      const del = ev.target.closest('[data-img-del]');
      if (del) {
        const i = Number(del.getAttribute('data-img-del'));
        editorImages.splice(i, 1);
        await renderEditorImages();
      }
    });
    document.getElementById('edImagesGrid').addEventListener('change', function (ev) {
      const g = ev.target.closest('[data-img-group]');
      if (g) {
        const i = Number(g.getAttribute('data-img-group'));
        if (editorImages[i]) editorImages[i].group = g.value;
      }
    });

    document.getElementById('propEditorForm').addEventListener('submit', function (ev) {
      ev.preventDefault();
      savePropertyFromEditor(null);
    });
    document.getElementById('btnSaveDraft').addEventListener('click', function () {
      savePropertyFromEditor('draft');
    });

    // Settings save + Team + Logo + Backup/Restore
    document.getElementById('btnAddTeamMember').addEventListener('click', async function () {
      const name = document.getElementById('tmName').value.trim();
      if (!name) { showToast('กรุณากรอกชื่อทีมขายก่อนค่ะ'); return; }
      const db = C.getDB();
      if (!Array.isArray(db.settings.salesTeam)) db.settings.salesTeam = [];
      db.settings.salesTeam.push({
        name: name,
        area: document.getElementById('tmArea').value.trim() || 'สกลนคร',
        phone: document.getElementById('tmPhone').value.trim(),
        line: document.getElementById('tmLine').value.trim()
      });
      ['tmName', 'tmArea', 'tmPhone', 'tmLine'].forEach(function (id) { document.getElementById(id).value = ''; });
      await C.saveDB(db);
      renderSettingsTeamList();
      showToast('เพิ่มรายชื่อทีมขายเรียบร้อยค่ะ');
    });

    document.getElementById('setLogoFile').addEventListener('change', async function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const res = await C.processUploadedImage(f, { maxWidth: 400, quality: 0.9, watermarkText: '' });
      const db = C.getDB();
      db.settings.logoDataUrl = res.dataUrl;
      await C.saveDB(db);
      const sbLogo = document.getElementById('sidebarBrandLogo');
      if (sbLogo) sbLogo.src = res.dataUrl;
      showToast('✅ อัปเดตโลโก้บริษัทเรียบร้อยแล้วค่ะ!');
    });

    document.getElementById('settingsForm').addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const db = C.getDB();
      const s = db.settings;
      const contactNamesEl = document.getElementById('setContactNames');
      if (contactNamesEl) s.contactNames = contactNamesEl.value.trim();
      s.email = document.getElementById('setEmail').value.trim();
      s.lineId = document.getElementById('setLineId').value.trim();
      s.lineUrl = document.getElementById('setLineUrl').value.trim();
      s.phoneMain = document.getElementById('setPhoneMain').value.trim();
      s.facebookUrl = document.getElementById('setFacebook').value.trim();
      s.tiktokUrl = document.getElementById('setTiktok').value.trim();
      s.instagramUrl = document.getElementById('setInstagram').value.trim();
      s.youtubeUrl = document.getElementById('setYoutube').value.trim();
      s.officeHours = document.getElementById('setOfficeHours').value.trim();
      s.officeAddress = document.getElementById('setOfficeAddress').value.trim();
      s.theme = document.getElementById('setTheme').value;
      s.watermarkText = document.getElementById('setWatermark').value.trim();
      s.extraProvinces = document.getElementById('setExtraProvinces').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean);
      s.adminPin = document.getElementById('setAdminPin').value.trim() || '1612';
      s.staffPin = document.getElementById('setStaffPin').value.trim() || '0000';
      s.cloudConfig.firebaseDatabaseUrl = document.getElementById('setFbUrl').value.trim();
      s.cloudConfig.r2UploadEndpoint = document.getElementById('setR2Url').value.trim();
      s.cloudConfig.webhookUrl = document.getElementById('setWebhook').value.trim();
      C.applyTheme(s.theme);
      C.appendAudit(db, currentRole, 'UPDATE_SETTINGS', 'Store Settings', 'อัปเดตช่องทางติดต่อ/ธีม/การเชื่อมต่อ');
      await C.saveDB(db);
      renderAdminFooter();
      showToast('✅ บันทึกการตั้งค่าร้านเรียบร้อยแล้วค่ะ หน้าเว็บลูกค้าอัปเดตทันที 100%!');
    });

    // ปุ่มทดสอบเชื่อมต่อและซิงก์ Firebase Realtime Database สด
    const btnTestFb = document.getElementById('btnTestFbSync');
    if (btnTestFb) {
      btnTestFb.addEventListener('click', async function () {
        const box = document.getElementById('fbSyncStatusBox');
        const customUrl = (document.getElementById('setFbUrl')?.value || '').trim();
        btnTestFb.disabled = true;
        btnTestFb.textContent = '⏳ กำลังทดสอบซิงก์...';
        const res = await C.testFirebaseSync(customUrl);
        btnTestFb.disabled = false;
        btnTestFb.textContent = '🔄 ทดสอบซิงก์ Firebase ทันที';
        if (box) {
          box.style.display = 'block';
          box.style.background = res.ok ? '#ecfdf5' : '#fef2f2';
          box.style.borderColor = res.ok ? '#10b981' : '#ef4444';
          box.style.color = res.ok ? '#065f46' : '#991b1b';
          box.innerHTML = res.ok
            ? ('✅ <strong>' + C.escapeHtml(res.message) + '</strong> • สถานะ: HTTP ' + res.status + ' • ประกาศบน Cloud: <strong>' + res.propCount + ' รายการ</strong> • อัปเดตล่าสุด: <code>' + C.escapeHtml(res.updatedAt) + '</code>')
            : ('❌ <strong>' + C.escapeHtml(res.message) + '</strong>');
        }
        if (res.ok) renderDashboard();
        showToast(res.ok ? '✅ เชื่อมต่อและซิงก์ Firebase สำเร็จ 100%!' : ('❌ ' + res.message));
      });
    }

    document.getElementById('btnBackupJson').addEventListener('click', function () {
      const db = C.getDB();
      const blob = new Blob([JSON.stringify(db, null, 2)], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'Backup_PPPropertySakon_' + C.toIsoDate() + '.json';
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      showToast('⬇️ สำรองฐานข้อมูล JSON เรียบร้อยแล้วค่ะ!');
    });

    document.getElementById('restoreJsonInput').addEventListener('change', function (ev) {
      const f = ev.target.files && ev.target.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function (e) {
        try {
          const parsed = JSON.parse(e.target.result);
          if (!parsed || !Array.isArray(parsed.properties)) throw new Error('รูปแบบไฟล์ไม่ถูกต้อง');
          askConfirm('ยืนยันกู้คืนฐานข้อมูล', 'ต้องการนำเข้าข้อมูลจากไฟล์ ' + f.name + ' แทนข้อมูลปัจจุบันใช่ไหมคะ?', async function () {
            C.appendAudit(parsed, currentRole, 'RESTORE_JSON', f.name, 'กู้คืนข้อมูลจากไฟล์สำรอง');
            await C.saveDB(parsed);
            renderDashboard();
            renderSettingsForm();
            showToast('✅ กู้คืนฐานข้อมูลสำเร็จแล้วค่ะ!');
          });
        } catch (err) {
          showToast('❌ ไฟล์สำรองไม่ถูกต้องค่ะ');
        }
      };
      reader.readAsText(f);
      ev.target.value = '';
    });

    // Export Excel CSV
    document.getElementById('btnExportReportCsv').addEventListener('click', function () {
      const db = C.getDB();
      const fromIso = document.getElementById('dashFromDate').value;
      const toIso = document.getElementById('dashToDate').value;
      const rows = (db.properties || []).filter(function (p) { return !p.deletedAt && inDateRange(p.createdAt, fromIso, toIso); }).map(function (p) {
        return [C.getTodayThaiDate(p.createdAt), p.code, p.title, p.province, p.district, p.subdistrict, p.price, C.formatLandArea(p.rai, p.ngan, p.sqw), p.usableSqm, p.status, p.views || 0];
      });
      C.exportCsvFile('Report_PPPropertySakon_' + C.toIsoDate() + '.csv', ['วันที่สร้าง', 'รหัสประกาศ', 'ชื่อประกาศ', 'จังหวัด', 'อำเภอ', 'ตำบล', 'ราคา(บาท)', 'ขนาดที่ดิน', 'พื้นที่ใช้สอย(ตร.ม.)', 'สถานะ', 'ยอดวิว'], rows);
      showToast('📊 ส่งออกไฟล์ Excel (.csv) เรียบร้อยแล้วค่ะ!');
    });

    document.getElementById('btnExportLeadsCsv').addEventListener('click', function () {
      const db = C.getDB();
      const rows = (db.leads || []).filter(function (l) { return !l.deletedAt; }).map(function (l) {
        return [l.date, l.type, l.name, l.phone, l.province, l.propCode, l.preferredTime, l.message, l.status];
      });
      C.exportCsvFile('Leads_PPPropertySakon_' + C.toIsoDate() + '.csv', ['วัน/เดือน/ปี', 'ประเภท', 'ชื่อลูกค้า', 'ติดต่อ', 'จังหวัด', 'รหัสประกาศ', 'เวลาสะดวก', 'รายละเอียด', 'สถานะ'], rows);
      showToast('📊 ส่งออกรายชื่อลูกค้า Excel (.csv) เรียบร้อยแล้วค่ะ!');
    });
  }

  function renderAdminFooter() {
    const el = document.getElementById('adminFooterContact');
    if (!el) return;
    const s = C.getDB().settings || {};
    const logoSrc = s.logoDataUrl || 'assets/images/logo-pp-propertysakon.jpg?v=1.7';
    const domainClean = (s.domain || 'www.pppropertysakon.website').replace(/^https?:\/\//i, '');
    const domainHref = 'https://' + domainClean;
    const mapsHref = s.officeAddress ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.officeAddress) : '';
    const lineHref = C.buildLineContactUrl(s, 'สวัสดีครับ สนใจสอบถามบ้าน/ที่ดิน/รับสร้างบ้านจากเว็บ ' + domainClean);
    const svgUser = '<svg viewBox="0 0 24 24" fill="#fef3c7" width="18" height="18"><path d="M12 12c2.7 0 4.8-2.1 4.8-4.8S14.7 2.4 12 2.4 7.2 4.5 7.2 7.2 9.3 12 12 12zm0 2.4c-3.2 0-9.6 1.6-9.6 4.8v2.4h19.2v-2.4c0-3.2-6.4-4.8-9.6-4.8z"/></svg>';
    const svgPhone = '<svg viewBox="0 0 24 24" fill="#4ade80"><path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24c1.12.37 2.33.57 3.58.57a1 1 0 011 1V20a1 1 0 01-1 1C10.61 21 3 13.39 3 4a1 1 0 011-1h3.5a1 1 0 011 1c0 1.25.2 2.46.57 3.58a1 1 0 01-.25 1.01l-2.2 2.2z"/></svg>';
    const svgLine = '<svg viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="#06c755"/><path fill="#ffffff" d="M19.5 11.2c0-3.5-3.4-6.3-7.5-6.3S4.5 7.7 4.5 11.2c0 3.1 2.7 5.7 6.3 6.2.2.1.6.2.7.5.1.2 0 .6 0 .8l-.2 1.1c-.1.3-.3 1.2 1.1.7 1.4-.6 7.1-4.2 7.1-9.3z"/></svg>';
    const svgFb = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="11" fill="#1877f2"/><path fill="#ffffff" d="M15.2 12.8l.4-2.6h-2.5V8.5c0-.7.3-1.4 1.5-1.4h1.2V4.8s-1-.2-2-.2c-2.1 0-3.5 1.3-3.5 3.6v2h-2.3v2.6h2.3V19h2.8v-6.2h2.1z"/></svg>';
    const svgMail = '<svg viewBox="0 0 24 24" fill="#fb923c"><path d="M20 4H4a2 2 0 00-2 2v12a2 2 0 002 2h16a2 2 0 002-2V6a2 2 0 00-2-2zm0 4l-8 5-8-5V6l8 5 8-5v2z"/></svg>';
    const svgWeb = '<svg viewBox="0 0 24 24" fill="none" stroke="#38bdf8" stroke-width="2"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5a14.5 14.5 0 010 19M12 2.5a14.5 14.5 0 000 19"/></svg>';
    const svgPin = '<svg viewBox="0 0 24 24" fill="#4ade80"><path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 010-5 2.5 2.5 0 010 5z"/></svg>';

    el.innerHTML =
      '<div class="pp-exec-footer">' +
        '<div>' +
          '<div class="pp-exec-brand-row">' +
            '<img class="pp-exec-logo-circle" src="' + C.escapeHtml(logoSrc) + '" alt="pp propertysakon">' +
            '<div>' +
              '<div class="pp-exec-brand-slug">pp propertysakon</div>' +
              '<div class="pp-exec-brand-th">' + C.escapeHtml(s.companyNameTh || 'บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)') + '</div>' +
            '</div>' +
          '</div>' +
          '<p class="pp-exec-desc">' +
            'ศูนย์รวมซื้อ-ขายที่ดิน บ้านเดี่ยว อาคารพาณิชย์ และรับสร้างบ้านครบวงจร<br>' +
            '<span class="pp-exec-desc-strong">คัดสรรทำเลคุณภาพ ตรวจโฉนดจริง 100% ดูแลครบจบถึงวันโอน</span><br>' +
            'ครอบคลุมจังหวัดสกลนคร และพื้นที่ภาคอีสาน 7 จังหวัด' +
          '</p>' +
          '<div class="pp-exec-owner-badge">' + svgUser + '<span>ผู้ติดต่อประสานงาน: <strong>' + C.escapeHtml(s.contactNames || 'คุณต้น , คุณสไปร์ท') + '</strong></span></div>' +
        '</div>' +
        '<div>' +
          '<h4 class="pp-exec-col-title">บริการของเรา</h4>' +
          '<ul class="pp-exec-links">' +
            '<li><a href="index.html#listingsSection">ซื้อ-ขายที่ดิน 7 จังหวัดอีสาน</a></li>' +
            '<li><a href="index.html#listingsSection">ซื้อ-ขายบ้านเดี่ยว / อาคารพาณิชย์</a></li>' +
            '<li><a href="index.html#builderSection">บริการรับสร้างบ้านครบวงจร</a></li>' +
            '<li><a href="index.html#toolsSection">เครื่องคำนวณผ่อนบ้าน &amp; แปลงที่ดิน</a></li>' +
            '<li><a href="index.html" target="_blank" style="color:#fef3c7;">เปิดดูหน้าเว็บลูกค้าจริง ↗</a></li>' +
          '</ul>' +
        '</div>' +
        '<div>' +
          '<h4 class="pp-exec-col-title">ติดต่อเรา</h4>' +
          '<div class="pp-exec-org-name">PP PROPERTY SAKON NAKHON</div>' +
          '<div class="pp-exec-contact-list">' +
            (s.phoneMain ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgPhone + '</span><a href="' + C.escapeHtml(C.buildTelUrl(s.phoneMain)) + '">' + C.escapeHtml(s.phoneMain) + '</a></div>' : '') +
            (s.lineId ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgLine + '</span><div><a href="' + C.escapeHtml(lineHref) + '" target="_blank" rel="noopener">' + C.escapeHtml(s.lineId) + '</a> <button type="button" class="pp-exec-mini-copy" data-adm-copy="' + C.escapeHtml(s.lineId) + '">คัดลอก</button></div></div>' : '') +
            (s.facebookUrl ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgFb + '</span><a href="' + C.escapeHtml(s.facebookUrl) + '" target="_blank" rel="noopener">เพจ บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)</a></div>' : '') +
            (s.email ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgMail + '</span><a href="mailto:' + C.escapeHtml(s.email) + '">' + C.escapeHtml(s.email) + '</a></div>' : '') +
            '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgWeb + '</span><a href="' + C.escapeHtml(domainHref) + '" target="_blank" rel="noopener">' + C.escapeHtml(domainClean) + '</a></div>' +
            (s.officeAddress ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgPin + '</span><a href="' + C.escapeHtml(mapsHref) + '" target="_blank" rel="noopener">' + C.escapeHtml(s.officeAddress) + '</a></div>' : '') +
          '</div>' +
        '</div>' +
      '</div>' +
      '<div class="pp-exec-footer-bottom">' +
        '<div>&copy; 2026 <strong>' + C.escapeHtml(s.companyNameTh || 'บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)') + '</strong> (' + C.escapeHtml(s.companyNameEn || 'BAAN LAE TEEDIN PP PROPERTY') + ')</div>' +
        '<div>🕒 ' + C.escapeHtml(s.officeHours || 'เปิดบริการทุกวัน 08:30 – 18:00 น.') + '</div>' +
      '</div>';

    el.querySelectorAll('[data-adm-copy]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const val = btn.getAttribute('data-adm-copy') || '';
        const ok = await C.copyText(val);
        showToast(ok ? ('✅ คัดลอกเบอร์เพิ่มเพื่อน LINE: ' + val + ' แล้วค่ะ!') : ('💬 เบอร์ไลน์: ' + val));
      });
    });
  }

  async function boot() {
    C.applyTheme();
    const s = C.getDB().settings || {};
    const logoSrc = s.logoDataUrl || 'assets/images/logo-pp-propertysakon.jpg?v=1.7';
    document.getElementById('loginLogoWrap').innerHTML = '<img src="' + C.escapeHtml(logoSrc) + '" alt="pp propertysakon">';
    const sbLogo = document.getElementById('sidebarBrandLogo');
    if (sbLogo) sbLogo.src = logoSrc;
    renderAdminFooter();
    bindEvents();
    await C.initSync();
    renderAdminFooter();
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
