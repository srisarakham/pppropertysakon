/* ============================================================================
 * js/pp-nav-scroll.js — ระบบมาตรฐานกลางทุกหน้าทุกไฟล์ (Zero-Overlap 100%)
 * 1) แถบนำทางมาตรฐาน [◀ ถอยหลัง] [🏠 โฮม] [เดินหน้า ▶] วางแยกแถวเฉพาะไม่บังทับข้อมูล
 * 2) สกอร์บาร์เลื่อนซ้าย-ขวา 2 ตำแหน่ง (บนแถบนำทาง + เหนือหัวตารางทุกตาราง)
 *    กดคลิกหรือกดค้าง/ลากสไลเดอร์เลื่อนซ้าย-ขวาได้ทันทีโดยไม่ต้องเลื่อนลงบรรทัดสุดท้าย
 * ============================================================================ */
(function (global) {
  'use strict';

  function injectBaseStyles() {
    if (document.getElementById('ppNavScrollBaseCss')) return;
    const style = document.createElement('style');
    style.id = 'ppNavScrollBaseCss';
    style.textContent = [
      '.pp-control-strip{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px 14px;background:#ffffff;border:2px solid #9cc4b1;border-left:6px solid #0f6b4e;border-radius:13px;padding:9px 14px;margin:0 0 16px 0;box-shadow:0 3px 12px rgba(15,107,78,0.10);}',
      '.pp-control-strip.is-page-strip{max-width:1260px;margin:10px auto 12px;width:calc(100% - 36px);}',
      '.pp-control-strip.is-admin-strip{position:sticky;top:8px;z-index:45;}',
      '.pp-nav-group,.pp-scroll-group{display:flex;flex-wrap:wrap;align-items:center;gap:6px;}',
      '.pp-nav-pill{display:inline-flex;align-items:center;justify-content:center;gap:5px;height:34px;padding:0 13px;border-radius:9px;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer;white-space:nowrap;border:1.5px solid transparent;transition:transform 0.12s,filter 0.15s;}',
      '.pp-nav-pill:hover{transform:translateY(-1px);filter:brightness(0.95);}',
      '.pp-nav-pill:disabled{opacity:0.45;cursor:not-allowed;transform:none;}',
      '.pp-nav-back{background:#0284c7;color:#ffffff;border-color:#0369a1;}',
      '.pp-nav-home{background:#0f6b4e;color:#ffffff;border-color:#0a4d38;}',
      '.pp-nav-fwd{background:#6d28d9;color:#ffffff;border-color:#5b21b6;}',
      '.pp-dock-lang-btn{display:inline-flex !important;align-items:center;justify-content:center;gap:5px;height:34px;padding:0 12px !important;border-radius:9px !important;font-family:inherit;font-size:13.5px !important;font-weight:800 !important;cursor:pointer;white-space:nowrap;border:1.5px solid #0f6b4e !important;background:#e7f6f0 !important;color:#063020 !important;margin-left:2px;transition:transform 0.12s,background 0.15s,color 0.15s;}',
      '.pp-dock-lang-btn:hover{background:#0f6b4e !important;color:#ffffff !important;transform:translateY(-1px);}',
      '.pp-sc-btn{display:inline-flex;align-items:center;justify-content:center;gap:4px;height:32px;padding:0 10px;border-radius:8px;font-family:inherit;font-size:13px;font-weight:800;cursor:pointer;white-space:nowrap;border:1.5px solid #0f6b4e;background:#e7f6f0;color:#063020;transition:background 0.14s;}',
      '.pp-sc-btn:hover{background:#0f6b4e;color:#ffffff;}',
      '.pp-sc-btn.edge{background:#fef7e0;border-color:#c9971c;color:#78350f;padding:0 8px;}',
      '.pp-sc-btn.edge:hover{background:#c9971c;color:#ffffff;}',
      '.pp-sc-slider{width:110px;accent-color:#0f6b4e;cursor:pointer;height:6px;}',
      '.pp-sc-pct{font-size:12.5px;font-weight:900;color:#0a4d38;min-width:40px;text-align:center;background:#e7f6f0;border:1px solid #9cc4b1;border-radius:6px;padding:2px 5px;}',
      '.pp-table-scroll-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;background:#eefaf3;border:1.5px solid #9cc4b1;border-bottom:none;border-radius:12px 12px 0 0;padding:7px 12px;margin-top:4px;}',
      '.pp-table-scroll-bar + .admin-table-wrap,.pp-table-scroll-bar + .pp-scroll-target{border-top-left-radius:0;border-top-right-radius:0;}',
      '.pp-table-scroll-title{font-size:13px;font-weight:800;color:#0a4d38;white-space:nowrap;}',
      '.pp-dock-bar{position:fixed;left:0;right:0;bottom:0;z-index:195;display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 14px;background:rgba(255,255,255,0.97);backdrop-filter:blur(8px);border-top:3px solid #0f6b4e;box-shadow:0 -4px 18px rgba(10,77,56,0.16);padding:8px 18px;box-sizing:border-box;}',
      'body.pp-dock-active{padding-bottom:74px !important;}',
      'body.pp-dock-active.pp-is-admin{padding-bottom:0 !important;}',
      'body.pp-dock-active.pp-is-admin #adminLoginScreen{padding-bottom:84px !important;box-sizing:border-box;}',
      'body.pp-dock-active.pp-is-admin #adminWorkspace .admin-main{padding-bottom:84px !important;}',
      'body.pp-dock-active.pp-is-admin #adminWorkspace .admin-sidebar{padding-bottom:14px !important;}',
      '@media(max-width:1040px){body.pp-dock-active.pp-is-admin #adminWorkspace .admin-sidebar{padding-bottom:8px !important;}}',
      '.pp-dock-bar .pp-dock-label{font-size:12.5px;font-weight:800;color:#0a4d38;white-space:nowrap;display:inline-flex;align-items:center;gap:4px;}',
      '.compare-dock.show{bottom:76px !important;}',
      '.toast{bottom:78px !important;}',
      '.pp-adm-mob-toggle{display:none;}',
      '.pp-dock-mob-close{display:none;}',
      '@media(max-width:768px){.pp-control-strip.is-page-strip{width:calc(100% - 20px);padding:8px 10px;}.pp-dock-bar{display:none !important;position:fixed;left:10px;right:10px;bottom:64px;border:2px solid #0f6b4e;border-radius:16px;padding:10px 10px;gap:8px;flex-wrap:wrap;justify-content:center;box-shadow:0 -8px 28px rgba(6,48,32,0.24);z-index:198;}.pp-dock-bar.is-mob-open{display:flex !important;}.pp-dock-bar .pp-nav-group,.pp-dock-bar .pp-scroll-group{width:100%;justify-content:center;gap:6px;}.pp-dock-bar .pp-nav-pill,.pp-dock-bar .pp-dock-lang-btn{height:38px;padding:0 12px !important;font-size:14px !important;}.pp-dock-bar .pp-sc-btn{height:36px;padding:0 10px;font-size:13.5px;}.pp-dock-bar .pp-sc-slider{width:84px;}.pp-dock-bar .pp-sc-pct{font-size:13px;min-width:38px;}.pp-dock-bar .pp-dock-label{display:none;}.pp-dock-mob-close{display:inline-flex;align-items:center;justify-content:center;height:36px;padding:0 12px;border-radius:9px;border:1.5px solid #dc2626;background:#fef2f2;color:#b91c1c;font-family:inherit;font-size:13.5px;font-weight:800;cursor:pointer;}body.pp-dock-active{padding-bottom:66px !important;}body.pp-has-mobile-thumb.pp-dock-active{padding-bottom:68px !important;}body.pp-is-admin .pp-dock-bar{bottom:58px;}body.pp-is-admin .pp-adm-mob-toggle{display:inline-flex;align-items:center;gap:6px;position:fixed;right:12px;bottom:12px;z-index:197;height:40px;padding:0 14px;border-radius:999px;border:2px solid #f5cb5c;background:linear-gradient(135deg,#094432 0%,#0f6b4e 100%);color:#ffffff;font-family:inherit;font-size:14px;font-weight:800;box-shadow:0 6px 18px rgba(6,48,32,0.28);cursor:pointer;}}',
      '@media print{.pp-control-strip,.pp-table-scroll-bar,.pp-dock-bar,.pp-adm-mob-toggle{display:none !important;}}'
    ].join('');
    document.head.appendChild(style);
  }

  /* ==========================================================================
   * ตรวจหาคอนเทนเนอร์ตารางที่เปิดแสดงอยู่จริงบนหน้าจอขณะนั้น
   * ========================================================================== */
  function isVisible(el) {
    if (!el) return false;
    const st = global.getComputedStyle(el);
    if (st.display === 'none' || st.visibility === 'hidden') return false;
    return el.offsetWidth > 0 && el.offsetHeight > 0;
  }

  function findScrollableContainers() {
    const candidates = Array.from(document.querySelectorAll('.admin-table-wrap, .pp-scroll-target'));
    return candidates.filter(isVisible);
  }

  function findActiveScrollTarget() {
    const visible = findScrollableContainers();
    const vh = global.innerHeight || 800;
    // อันดับ 1: ตารางที่กำลังอยู่ในกรอบสายตาจริงและเลื่อนซ้าย-ขวาได้
    for (let i = 0; i < visible.length; i++) {
      if (visible[i].scrollWidth > visible[i].clientWidth + 2) {
        const r = visible[i].getBoundingClientRect();
        if (r.bottom > 60 && r.top < vh - 60) return visible[i];
      }
    }
    // อันดับ 2: ตารางใดก็ได้ที่มองเห็นอยู่และเลื่อนซ้าย-ขวาได้
    for (let i = 0; i < visible.length; i++) {
      if (visible[i].scrollWidth > visible[i].clientWidth + 2) return visible[i];
    }
    return visible[0] || document.scrollingElement || document.documentElement;
  }

  function getScrollPercent(target) {
    if (!target) return 0;
    const maxScroll = Math.max(0, target.scrollWidth - target.clientWidth);
    if (maxScroll <= 0) return 0;
    return Math.round((target.scrollLeft / maxScroll) * 100);
  }

  function scrollTargetBy(target, delta) {
    if (!target) return;
    if (target === document.scrollingElement || target === document.documentElement) {
      global.scrollBy({ left: delta, behavior: 'smooth' });
    } else {
      target.scrollBy({ left: delta, behavior: 'smooth' });
    }
  }

  function scrollTargetToPct(target, pct) {
    if (!target) return;
    const maxScroll = Math.max(0, target.scrollWidth - target.clientWidth);
    const left = Math.round((Math.max(0, Math.min(100, pct)) / 100) * maxScroll);
    if (target === document.scrollingElement || target === document.documentElement) {
      global.scrollTo({ left: left, behavior: 'auto' });
    } else {
      target.scrollLeft = left;
    }
  }

  function bindHoldScroll(btn, getTarget, stepDelta) {
    let holdTimer = null;
    let holdInterval = null;
    const stop = function () {
      if (holdTimer) { clearTimeout(holdTimer); holdTimer = null; }
      if (holdInterval) { clearInterval(holdInterval); holdInterval = null; }
    };
    btn.addEventListener('click', function () {
      scrollTargetBy(getTarget(), stepDelta);
    });
    const startHold = function () {
      stop();
      holdTimer = setTimeout(function () {
        holdInterval = setInterval(function () {
          const t = getTarget();
          if (t && t.scrollLeft !== undefined) t.scrollLeft += (stepDelta > 0 ? 45 : -45);
        }, 25);
      }, 280);
    };
    btn.addEventListener('mousedown', startHold);
    btn.addEventListener('touchstart', startHold, { passive: true });
    ['mouseup', 'mouseleave', 'touchend', 'touchcancel'].forEach(function (ev) {
      btn.addEventListener(ev, stop);
    });
  }

  /* ==========================================================================
   * 1. แถบสกอร์บาร์เหนือหัวตารางทุกตาราง (แยกแถวชัดเจน ไม่ทับหัวตาราง)
   * ========================================================================== */
  function attachBarToContainer(container, idx) {
    if (!container || container.getAttribute('data-pp-scroll-bar') === '1') return;
    container.setAttribute('data-pp-scroll-bar', '1');

    const bar = document.createElement('div');
    bar.className = 'pp-table-scroll-bar';
    bar.setAttribute('data-bar-idx', String(idx));
    bar.innerHTML =
      '<span class="pp-table-scroll-title">↔️ เลื่อนตาราง ซ้าย–ขวา (ไม่ต้องเลื่อนลงท้ายตาราง)</span>' +
      '<div class="pp-scroll-group">' +
        '<button type="button" class="pp-sc-btn edge" data-act="start" title="ซ้ายสุด">⏮ ซ้ายสุด</button>' +
        '<button type="button" class="pp-sc-btn" data-act="left" title="เลื่อนซ้าย (กดค้างได้)">◀ เลื่อนซ้าย</button>' +
        '<input type="range" class="pp-sc-slider" min="0" max="100" value="0" aria-label="แถบเลื่อนตารางซ้ายขวา">' +
        '<span class="pp-sc-pct">0%</span>' +
        '<button type="button" class="pp-sc-btn" data-act="right" title="เลื่อนขวา (กดค้างได้)">เลื่อนขวา ▶</button>' +
        '<button type="button" class="pp-sc-btn edge" data-act="end" title="ขวาสุด">ขวาสุด ⏭</button>' +
      '</div>';

    container.parentNode.insertBefore(bar, container);

    const slider = bar.querySelector('.pp-sc-slider');
    const pctEl = bar.querySelector('.pp-sc-pct');
    const syncBar = function () {
      const pct = getScrollPercent(container);
      const sPct = String(pct);
      const txt = pct + '%';
      if (slider.value !== sPct) slider.value = sPct;
      if (pctEl.textContent !== txt) pctEl.textContent = txt;
    };

    bar.querySelector('[data-act="start"]').addEventListener('click', function () {
      container.scrollTo({ left: 0, behavior: 'smooth' });
    });
    bar.querySelector('[data-act="end"]').addEventListener('click', function () {
      container.scrollTo({ left: container.scrollWidth, behavior: 'smooth' });
    });
    bindHoldScroll(bar.querySelector('[data-act="left"]'), function () { return container; }, -320);
    bindHoldScroll(bar.querySelector('[data-act="right"]'), function () { return container; }, 320);
    slider.addEventListener('input', function () {
      scrollTargetToPct(container, Number(slider.value) || 0);
      pctEl.textContent = slider.value + '%';
    });
    container.addEventListener('scroll', syncBar, { passive: true });
    syncBar();
  }

  function scanAndAttachTableBars() {
    // ครอบตาราง .spec-table ให้รองรับการเลื่อนซ้าย-ขวาผ่านแถบ Dock มาตรฐานเดียว (ไม่สร้างแถบซ้ำบนหัวตาราง)
    document.querySelectorAll('table.spec-table').forEach(function (tbl) {
      const parent = tbl.parentElement;
      if (parent && !parent.classList.contains('admin-table-wrap') && !parent.classList.contains('pp-scroll-target')) {
        parent.classList.add('pp-scroll-target');
        parent.style.overflowX = 'auto';
      }
    });
  }

  /* ==========================================================================
   * 2. แถบนำทางมาตรฐาน [◀ ถอยหลัง] [🏠 โฮม] [เดินหน้า ▶] + สกอร์บาร์ประจำหน้า
   *    วางแยกแถวเฉพาะใน Flow ด้านบนเนื้อหา — ไม่ลอยบังทับข้อความหรือเมนูอื่น 100%
   * ========================================================================== */
  function createControlStrip() {
    if (document.getElementById('ppTopControlStrip')) return;

    const isAdminPage = Boolean(document.getElementById('adminWorkspace'));
    const strip = document.createElement('div');
    strip.id = 'ppTopControlStrip';
    strip.className = 'pp-control-strip ' + (isAdminPage ? 'is-admin-strip' : 'is-page-strip');
    strip.setAttribute('role', 'region');
    strip.setAttribute('aria-label', 'แถบนำทางและเลื่อนซ้ายขวา');
    strip.innerHTML =
      '<div class="pp-nav-group">' +
        '<button type="button" class="pp-nav-pill pp-nav-back" id="ppBtnBack" title="ย้อนกลับ">◀ ถอยหลัง</button>' +
        '<button type="button" class="pp-nav-pill pp-nav-home" id="ppBtnHome" title="กลับหน้าหลัก / บนสุด">🏠 โฮม</button>' +
        '<button type="button" class="pp-nav-pill pp-nav-fwd" id="ppBtnFwd" title="เดินหน้า">เดินหน้า ▶</button>' +
      '</div>' +
      '<div class="pp-scroll-group">' +
        '<button type="button" class="pp-sc-btn edge" id="ppTopScStart" title="เลื่อนซ้ายสุด">⏮ ซ้ายสุด</button>' +
        '<button type="button" class="pp-sc-btn" id="ppTopScLeft" title="เลื่อนซ้าย">◀ เลื่อนซ้าย</button>' +
        '<input type="range" class="pp-sc-slider" id="ppTopScSlider" min="0" max="100" value="0" aria-label="แถบเลื่อนซ้ายขวาประจำหน้า">' +
        '<span class="pp-sc-pct" id="ppTopScPct">0%</span>' +
        '<button type="button" class="pp-sc-btn" id="ppTopScRight" title="เลื่อนขวา">เลื่อนขวา ▶</button>' +
        '<button type="button" class="pp-sc-btn edge" id="ppTopScEnd" title="เลื่อนขวาสุด">ขวาสุด ⏭</button>' +
      '</div>';

    if (isAdminPage) {
      const adminMain = document.querySelector('#adminWorkspace .admin-main');
      if (adminMain) adminMain.insertBefore(strip, adminMain.firstChild);
    } else {
      const navbar = document.querySelector('header.navbar');
      const stickyBar = document.querySelector('nav.sticky-bar');
      const headerBox = document.querySelector('.wrap .header');
      if (navbar && navbar.parentNode) {
        navbar.parentNode.insertBefore(strip, navbar.nextSibling);
      } else if (stickyBar && stickyBar.parentNode) {
        stickyBar.parentNode.insertBefore(strip, stickyBar.nextSibling);
      } else if (headerBox && headerBox.parentNode) {
        headerBox.parentNode.insertBefore(strip, headerBox.nextSibling);
      } else {
        document.body.insertBefore(strip, document.body.firstChild);
      }
    }

    // ผูกปุ่มนำทาง ถอยหลัง / โฮม / เดินหน้า
    document.getElementById('ppBtnBack').addEventListener('click', function () {
      if (isAdminPage && global.PP_ADMIN_NAV && global.PP_ADMIN_NAV.canBack()) {
        global.PP_ADMIN_NAV.back();
      } else {
        global.history.back();
      }
    });
    document.getElementById('ppBtnHome').addEventListener('click', function () {
      if (isAdminPage && global.PP_ADMIN_NAV) {
        global.PP_ADMIN_NAV.home();
        global.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const isIndex = /(^|\/)index\.html$/i.test(location.pathname) || location.pathname === '/' || location.pathname === '';
        if (isIndex) {
          global.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          global.location.href = 'index.html';
        }
      }
    });
    document.getElementById('ppBtnFwd').addEventListener('click', function () {
      if (isAdminPage && global.PP_ADMIN_NAV && global.PP_ADMIN_NAV.canForward()) {
        global.PP_ADMIN_NAV.forward();
      } else {
        global.history.forward();
      }
    });

    // ผูกปุ่มเลื่อนซ้าย-ขวาบนแถบด้านบน
    const slider = document.getElementById('ppTopScSlider');
    const pctEl = document.getElementById('ppTopScPct');

    document.getElementById('ppTopScStart').addEventListener('click', function () {
      const t = findActiveScrollTarget();
      if (t) t.scrollTo({ left: 0, behavior: 'smooth' });
    });
    document.getElementById('ppTopScEnd').addEventListener('click', function () {
      const t = findActiveScrollTarget();
      if (t) t.scrollTo({ left: t.scrollWidth, behavior: 'smooth' });
    });
    bindHoldScroll(document.getElementById('ppTopScLeft'), findActiveScrollTarget, -320);
    bindHoldScroll(document.getElementById('ppTopScRight'), findActiveScrollTarget, 320);
    slider.addEventListener('input', function () {
      const t = findActiveScrollTarget();
      scrollTargetToPct(t, Number(slider.value) || 0);
      pctEl.textContent = slider.value + '%';
    });

    function syncTopSlider() {
      const t = findActiveScrollTarget();
      const pct = getScrollPercent(t);
      const sPct = String(pct);
      const txt = pct + '%';
      if (slider.value !== sPct) slider.value = sPct;
      if (pctEl.textContent !== txt) pctEl.textContent = txt;
      const dSlider = document.getElementById('ppDockScSlider');
      const dPct = document.getElementById('ppDockScPct');
      if (dSlider && dSlider.value !== sPct) dSlider.value = sPct;
      if (dPct && dPct.textContent !== txt) dPct.textContent = txt;
    }
    document.addEventListener('scroll', syncTopSlider, true);
    global.addEventListener('resize', syncTopSlider);
    global.PP_SYNC_TOP_SCROLL = syncTopSlider;
  }

  /* ==========================================================================
   * 3. แถบ Dock ลอยติดขอบล่างจอตลอดเวลา (เลื่อนตามขึ้น-ลงทุกหน้า ทุกไฟล์ ไม่บังข้อมูล)
   *    ครบมาตรฐานภาพที่ 3: [ถอยหลัง/โฮม/เดินหน้า] + [ซ้ายสุด/เลื่อนซ้าย/สไลเดอร์/%/เลื่อนขวา/ขวาสุด]
   * ========================================================================== */
  function createFloatingDockBar() {
    if (document.getElementById('ppFloatingDockBar')) return;
    const isAdminPage = Boolean(document.getElementById('adminWorkspace'));
    const dock = document.createElement('div');
    dock.id = 'ppFloatingDockBar';
    dock.className = 'pp-dock-bar';
    dock.setAttribute('role', 'region');
    dock.setAttribute('aria-label', 'แถบควบคุมนำทางและเลื่อนซ้ายขวาติดตามหน้าจอ');
    dock.innerHTML =
      '<div class="pp-nav-group">' +
        '<button type="button" class="pp-nav-pill pp-nav-back" id="ppDockBack" title="ย้อนกลับ">◀ ถอยหลัง</button>' +
        '<button type="button" class="pp-nav-pill pp-nav-home" id="ppDockHome" title="กลับหน้าหลัก / บนสุด">🏠 โฮม</button>' +
        '<button type="button" class="pp-nav-pill pp-nav-fwd" id="ppDockFwd" title="เดินหน้า">เดินหน้า ▶</button>' +
      '</div>' +
      '<div class="pp-scroll-group">' +
        '<button type="button" class="pp-sc-btn edge" id="ppDockScStart" title="เลื่อนซ้ายสุด">⏮ ซ้ายสุด</button>' +
        '<button type="button" class="pp-sc-btn" id="ppDockScLeft" title="เลื่อนซ้าย (กดค้างได้)">◀ เลื่อนซ้าย</button>' +
        '<input type="range" class="pp-sc-slider" id="ppDockScSlider" min="0" max="100" value="0" aria-label="แถบเลื่อนซ้ายขวาติดจอ">' +
        '<span class="pp-sc-pct" id="ppDockScPct">0%</span>' +
        '<button type="button" class="pp-sc-btn" id="ppDockScRight" title="เลื่อนขวา (กดค้างได้)">เลื่อนขวา ▶</button>' +
        '<button type="button" class="pp-sc-btn edge" id="ppDockScEnd" title="เลื่อนขวาสุด">ขวาสุด ⏭</button>' +
        '<button type="button" class="pp-dock-mob-close" id="ppDockMobClose" title="พับเก็บ">✕ ปิด</button>' +
      '</div>';

    document.body.appendChild(dock);
    document.body.classList.add('pp-dock-active');
    // ย้ายปุ่มสลับภาษา ไทย/EN (ถ้ามีในหน้า) มาวางบนแถบ Dock ด้านล่างอย่างลงตัว (คง Event Listener เดิม 100%)
    const langBtn = document.getElementById('btnToggleLang');
    const navGroup = dock.querySelector('.pp-nav-group');
    if (langBtn && navGroup) {
      langBtn.classList.add('pp-dock-lang-btn');
      navGroup.appendChild(langBtn);
    }
    if (isAdminPage) {
      document.body.classList.add('pp-is-admin');
    }
    if (document.getElementById('mobileThumbBar')) {
      document.body.classList.add('pp-has-mobile-thumb');
    }

    // ปุ่ม 🏠 โฮม 1 คลิกเวอร์ชั่นมือถือ (จอ <= 768px ทั้ง index.html และ admin.html — เวอร์ชั่นคอมพิวเตอร์คงแถบ Dock เดิมครบ 100%)
    function goHomeDirect() {
      const navMenu = document.getElementById('navMenu');
      if (navMenu) navMenu.classList.remove('open');
      const admNav = document.querySelector('.admin-sidebar .admin-nav');
      if (admNav) admNav.classList.remove('is-mob-open');
      if (isAdminPage && global.PP_ADMIN_NAV) {
        global.PP_ADMIN_NAV.home();
        global.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const isIndex = /(^|\/)index\.html$/i.test(location.pathname) || location.pathname === '/' || location.pathname === '';
        if (isIndex) {
          global.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          global.location.href = 'index.html';
        }
      }
    }
    const mobToolsBtn = document.getElementById('mobToolsBtn');
    if (mobToolsBtn) {
      mobToolsBtn.textContent = '🏠 โฮม';
      mobToolsBtn.setAttribute('title', 'กลับหน้าแรก / บนสุด');
      mobToolsBtn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        goHomeDirect();
      });
    } else if (isAdminPage && !document.getElementById('ppAdmMobDockToggle')) {
      const admToggle = document.createElement('button');
      admToggle.type = 'button';
      admToggle.id = 'ppAdmMobDockToggle';
      admToggle.className = 'pp-adm-mob-toggle';
      admToggle.textContent = '🏠 โฮม';
      admToggle.setAttribute('title', 'กลับหน้าแรกหลังบ้าน / บนสุด');
      admToggle.addEventListener('click', function (ev) {
        ev.stopPropagation();
        goHomeDirect();
      });
      document.body.appendChild(admToggle);
    }
    const closeBtn = document.getElementById('ppDockMobClose');
    if (closeBtn) {
      closeBtn.addEventListener('click', function () { dock.classList.remove('is-mob-open'); });
    }

    document.getElementById('ppDockBack').addEventListener('click', function () {
      if (isAdminPage && global.PP_ADMIN_NAV && global.PP_ADMIN_NAV.canBack()) {
        global.PP_ADMIN_NAV.back();
      } else {
        global.history.back();
      }
    });
    document.getElementById('ppDockHome').addEventListener('click', function () {
      if (isAdminPage && global.PP_ADMIN_NAV) {
        global.PP_ADMIN_NAV.home();
        global.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const isIndex = /(^|\/)index\.html$/i.test(location.pathname) || location.pathname === '/' || location.pathname === '';
        if (isIndex) {
          global.scrollTo({ top: 0, behavior: 'smooth' });
        } else {
          global.location.href = 'index.html';
        }
      }
    });
    document.getElementById('ppDockFwd').addEventListener('click', function () {
      if (isAdminPage && global.PP_ADMIN_NAV && global.PP_ADMIN_NAV.canForward()) {
        global.PP_ADMIN_NAV.forward();
      } else {
        global.history.forward();
      }
    });

    const dSlider = document.getElementById('ppDockScSlider');
    const dPctEl = document.getElementById('ppDockScPct');
    document.getElementById('ppDockScStart').addEventListener('click', function () {
      const t = findActiveScrollTarget();
      if (t) t.scrollTo({ left: 0, behavior: 'smooth' });
    });
    document.getElementById('ppDockScEnd').addEventListener('click', function () {
      const t = findActiveScrollTarget();
      if (t) t.scrollTo({ left: t.scrollWidth, behavior: 'smooth' });
    });
    bindHoldScroll(document.getElementById('ppDockScLeft'), findActiveScrollTarget, -320);
    bindHoldScroll(document.getElementById('ppDockScRight'), findActiveScrollTarget, 320);
    dSlider.addEventListener('input', function () {
      const t = findActiveScrollTarget();
      scrollTargetToPct(t, Number(dSlider.value) || 0);
      const txt = dSlider.value + '%';
      if (dPctEl.textContent !== txt) dPctEl.textContent = txt;
    });

    function syncDockSlider() {
      const t = findActiveScrollTarget();
      const pct = getScrollPercent(t);
      const sPct = String(pct);
      const txt = pct + '%';
      if (dSlider.value !== sPct) dSlider.value = sPct;
      if (dPctEl.textContent !== txt) dPctEl.textContent = txt;
    }
    document.addEventListener('scroll', syncDockSlider, true);
    global.addEventListener('resize', syncDockSlider);
    global.PP_SYNC_TOP_SCROLL = syncDockSlider;
    syncDockSlider();
  }

  function syncFixedNavbarOffset() {
    const nav = document.querySelector('header.navbar');
    if (nav) {
      const h = Math.ceil(nav.getBoundingClientRect().height || 0);
      if (h > 20) {
        document.documentElement.style.setProperty('--pp-navbar-h', h + 'px');
        document.body.classList.add('pp-fixed-nav-ready');
      }
    }
    const admSb = document.querySelector('.admin-sidebar');
    if (admSb && global.innerWidth <= 1040) {
      const sbH = Math.ceil(admSb.getBoundingClientRect().height || 0);
      if (sbH > 20) {
        document.documentElement.style.setProperty('--pp-admin-sb-h', sbH + 'px');
      }
    }
  }

  function boot() {
    injectBaseStyles();
    syncFixedNavbarOffset();
    global.addEventListener('resize', syncFixedNavbarOffset);
    global.addEventListener('load', syncFixedNavbarOffset);
    document.addEventListener('click', function () { setTimeout(syncFixedNavbarOffset, 80); }, true);
    document.addEventListener('submit', function () { setTimeout(syncFixedNavbarOffset, 150); }, true);
    setTimeout(syncFixedNavbarOffset, 250);
    // มาตรฐานเดียวทั้งระบบ (อนุมัติ 17/12/2026): ใช้แถบ Dock ติดขอบล่างจอ 1 แถบเดียว ไม่ซ้ำซ้อน
    createFloatingDockBar();
    scanAndAttachTableBars();

    // ตรวจจับตารางที่สร้างทีหลังในป๊อปอัปอย่างปลอดภัย 3 ชั้น (Debounce + Disconnect + กรองแถบตัวเอง ป้องกัน Infinite Loop 100%)
    let moTimer = null;
    let isUpdating = false;
    const mo = new MutationObserver(function (mutations) {
      if (isUpdating) return;
      let hasExternalTable = false;
      for (let i = 0; i < mutations.length; i++) {
        const tgt = mutations[i].target;
        if (tgt && tgt.closest && (tgt.closest('.pp-control-strip') || tgt.closest('.pp-table-scroll-bar') || tgt.closest('.pp-dock-bar'))) continue;
        if (mutations[i].addedNodes && mutations[i].addedNodes.length > 0) {
          hasExternalTable = true;
          break;
        }
      }
      if (!hasExternalTable) return;
      if (moTimer) clearTimeout(moTimer);
      moTimer = setTimeout(function () {
        isUpdating = true;
        try {
          mo.disconnect();
          scanAndAttachTableBars();
          if (typeof global.PP_SYNC_TOP_SCROLL === 'function') global.PP_SYNC_TOP_SCROLL();
        } finally {
          mo.observe(document.body, { childList: true, subtree: true });
          isUpdating = false;
        }
      }, 120);
    });
    mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})(typeof window !== 'undefined' ? window : globalThis);
