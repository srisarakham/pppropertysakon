/* ============================================================================
 * js/pp-app.js — Controller หน้าบ้านลูกค้า www.pppropertysakon.website
 * ครบทุกฟีเจอร์ตามคำตอบ 30 ข้อ • ปลอดข้อมูลเบอร์/อีเมลส่วนตัวจนกว่า Admin จะกรอกเอง
 * ============================================================================ */
(function () {
  'use strict';

  const D = window.PP_DATA;
  const C = window.PP_CORE;
  const P = window.PP_POSTER;

  const state = {
    group: 'all',
    province: '',
    district: '',
    subdistrict: '',
    maxPrice: '',
    sort: 'pinned',
    keyword: '',
    quickFilter: '',
    favOnly: false,
    lang: C.getLang(),
    heroIdx: 0
  };

  const HERO_SLIDES = [
    'assets/images/hero-isan-estate.jpg',
    'assets/images/land-mountain-stream.jpg',
    'assets/images/house-modern-green.jpg',
    'assets/images/build-nordic-garden.jpg'
  ];

  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById('toastMsg');
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.style.display = 'none'; }, 3800);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.add('open');
  }
  function closeModal(id) {
    const el = document.getElementById(id);
    if (el) el.classList.remove('open');
  }

  function applyLang() {
    const dict = D.I18N[state.lang] || D.I18N.th;
    document.querySelectorAll('[data-i18n]').forEach(function (el) {
      const k = el.getAttribute('data-i18n');
      if (dict[k]) el.textContent = dict[k];
    });
    const btn = document.getElementById('btnToggleLang');
    if (btn) btn.textContent = state.lang === 'th' ? '🇹🇭 ไทย / EN' : '🇬🇧 EN / ไทย';
  }

  function renderBrandAndSettings() {
    const db = C.getDB();
    const s = db.settings;
    C.applyTheme(s.theme);

    const logoSrc = s.logoDataUrl || 'assets/images/logo-pp-propertysakon.jpg?v=1.7';
    const logoWrap = document.getElementById('brandLogoWrap');
    if (logoWrap) {
      logoWrap.innerHTML = '<img src="' + C.escapeHtml(logoSrc) + '" alt="pp propertysakon">';
    }
    const officeLogo = document.getElementById('officeLogoImg');
    if (officeLogo) officeLogo.src = logoSrc;
    const footerLogo = document.getElementById('footerLogoImg');
    if (footerLogo) footerLogo.src = logoSrc;
    const setText = function (id, val) { const el = document.getElementById(id); if (el) el.textContent = val; };
    setText('brandNameTh', s.companyNameTh);
    setText('brandNameEn', s.companyNameEn);
    setText('footerCompanyTh', s.companyNameTh);
    setText('footerCompanyEn', s.companyNameEn);
    setText('contactBoxCompany', s.companyNameTh);
    setText('contactBoxAddress', (s.officeAddress || '') + (s.officeHours ? ' • ' + s.officeHours : ''));
    setText('qrDomainCaption', s.domain || 'www.pppropertysakon.website');
    setText('topOfficeHours', '🕒 ' + (s.officeHours || 'เปิดบริการทุกวัน 08:30 – 18:00 น.'));

    // ช่องทางติดต่อด้านบน (คลิกลิงก์โทร / แอดไลน์ / เฟสบุ๊ค / อีเมล ได้ทันที)
    const topContactEl = document.getElementById('topContactText');
    if (topContactEl) {
      const topHtml = [];
      if (s.phoneMain) {
        const who = s.contactNames ? ' (' + C.escapeHtml(s.contactNames) + ')' : '';
        topHtml.push('<a class="top-contact-pill is-tel" href="' + C.escapeHtml(C.buildTelUrl(s.phoneMain)) + '">📞 ' + C.escapeHtml(s.phoneMain) + who + '</a>');
      }
      if (s.lineId || s.lineUrl) {
        const lineHref = C.buildLineContactUrl(s, 'สวัสดีครับ สนใจสอบถามบ้าน/ที่ดิน/รับสร้างบ้าน');
        topHtml.push('<a class="top-contact-pill is-line" href="' + C.escapeHtml(lineHref) + '" target="_blank" rel="noopener">💬 LINE: ' + C.escapeHtml(s.lineId || 'แอดไลน์') + '</a>');
      }
      if (s.facebookUrl) {
        topHtml.push('<a class="top-contact-pill is-fb" href="' + C.escapeHtml(s.facebookUrl) + '" target="_blank" rel="noopener">📘 Facebook เพจ</a>');
      }
      if (s.email) {
        topHtml.push('<a class="top-contact-pill is-mail" href="mailto:' + C.escapeHtml(s.email) + '">📧 ' + C.escapeHtml(s.email) + '</a>');
      }
      topContactEl.innerHTML = '<span class="top-contact-bar">' + topHtml.join('') + '</span>';
    }

    // แสดงรายการช่องทางติดต่อทางการครบทั้ง 7 รายการ สีสันสดใส กดเชื่อมลิงก์ได้ทันที
    const chList = document.getElementById('contactChannelsList');
    if (chList) {
      chList.className = 'contact-channels-grid';
      const domainClean = (s.domain || 'www.pppropertysakon.website').replace(/^https?:\/\//i, '');
      const domainHref = 'https://' + domainClean;
      const mapsHref = s.officeAddress ? 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(s.officeAddress) : '';
      const lineHref = C.buildLineContactUrl(s, 'สวัสดีครับ สนใจสอบถามบ้าน/ที่ดิน/รับสร้างบ้านจากเว็บ ' + domainClean);
      const cards = [];

      if (s.officeAddress) {
        cards.push(
          '<div class="contact-ch-card ch-theme-address">' +
            '<div class="contact-ch-left"><span class="contact-ch-ico">📍</span><div class="contact-ch-meta"><div class="contact-ch-label">ที่อยู่สำนักงาน</div><div class="contact-ch-val">' + C.escapeHtml(s.officeAddress) + '</div></div></div>' +
            '<div class="contact-ch-actions"><a class="contact-ch-btn" href="' + C.escapeHtml(mapsHref) + '" target="_blank" rel="noopener">🗺️ แผนที่</a></div>' +
          '</div>'
        );
      }
      if (s.contactNames) {
        cards.push(
          '<div class="contact-ch-card ch-theme-person">' +
            '<div class="contact-ch-left"><span class="contact-ch-ico">👥</span><div class="contact-ch-meta"><div class="contact-ch-label">ชื่อผู้ติดต่อประสานงาน</div><div class="contact-ch-val">' + C.escapeHtml(s.contactNames) + '</div></div></div>' +
          '</div>'
        );
      }
      if (s.phoneMain) {
        cards.push(
          '<div class="contact-ch-card ch-theme-phone">' +
            '<div class="contact-ch-left"><span class="contact-ch-ico">📞</span><div class="contact-ch-meta"><div class="contact-ch-label">เบอร์โทรศัพท์ติดต่อ</div><div class="contact-ch-val">' + C.escapeHtml(s.phoneMain) + '</div></div></div>' +
            '<div class="contact-ch-actions"><a class="contact-ch-btn" href="' + C.escapeHtml(C.buildTelUrl(s.phoneMain)) + '">📞 โทรออกทันที</a></div>' +
          '</div>'
        );
      }
      if (s.lineId || s.lineUrl) {
        const lineShow = s.lineId || s.lineUrl;
        cards.push(
          '<div class="contact-ch-card ch-theme-line">' +
            '<div class="contact-ch-left"><span class="contact-ch-ico">💬</span><div class="contact-ch-meta"><div class="contact-ch-label">LINE (เพิ่มเพื่อนตรงช่องหมายเลขโทรศัพท์)</div><div class="contact-ch-val">' + C.escapeHtml(lineShow) + '</div></div></div>' +
            '<div class="contact-ch-actions">' +
              '<a class="contact-ch-btn" href="' + C.escapeHtml(lineHref) + '" target="_blank" rel="noopener">💬 ทัก LINE</a>' +
              '<button type="button" class="contact-ch-btn is-copy" data-copy-text="' + C.escapeHtml(lineShow) + '">📋 คัดลอก</button>' +
            '</div>' +
          '</div>'
        );
      }
      if (s.facebookUrl) {
        cards.push(
          '<div class="contact-ch-card ch-theme-fb">' +
            '<div class="contact-ch-left"><span class="contact-ch-ico">📘</span><div class="contact-ch-meta"><div class="contact-ch-label">เพจ Facebook อย่างเป็นทางการ</div><div class="contact-ch-val">บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)</div></div></div>' +
            '<div class="contact-ch-actions"><a class="contact-ch-btn" href="' + C.escapeHtml(s.facebookUrl) + '" target="_blank" rel="noopener">📘 เปิดเพจ FB</a></div>' +
          '</div>'
        );
      }
      if (s.email) {
        cards.push(
          '<div class="contact-ch-card ch-theme-email">' +
            '<div class="contact-ch-left"><span class="contact-ch-ico">📧</span><div class="contact-ch-meta"><div class="contact-ch-label">อีเมลติดต่อ</div><div class="contact-ch-val">' + C.escapeHtml(s.email) + '</div></div></div>' +
            '<div class="contact-ch-actions"><a class="contact-ch-btn" href="mailto:' + C.escapeHtml(s.email) + '">✉️ ส่งอีเมล</a></div>' +
          '</div>'
        );
      }
      cards.push(
        '<div class="contact-ch-card ch-theme-web">' +
          '<div class="contact-ch-left"><span class="contact-ch-ico">🌐</span><div class="contact-ch-meta"><div class="contact-ch-label">เว็บไซต์ทางการ</div><div class="contact-ch-val">' + C.escapeHtml(domainClean) + '</div></div></div>' +
          '<div class="contact-ch-actions"><a class="contact-ch-btn" href="' + C.escapeHtml(domainHref) + '" target="_blank" rel="noopener">🌐 เปิดเว็บ</a></div>' +
        '</div>'
      );
      if (s.tiktokUrl) {
        cards.push(
          '<div class="contact-ch-card"><div class="contact-ch-left"><span class="contact-ch-ico" style="background:#111827;">🎵</span><div class="contact-ch-meta"><div class="contact-ch-label">TikTok</div><div class="contact-ch-val">' + C.escapeHtml(s.tiktokUrl) + '</div></div></div><div class="contact-ch-actions"><a class="contact-ch-btn" style="background:#111827;" href="' + C.escapeHtml(s.tiktokUrl) + '" target="_blank" rel="noopener">เปิด TikTok</a></div></div>'
        );
      }
      if (s.instagramUrl) {
        cards.push(
          '<div class="contact-ch-card"><div class="contact-ch-left"><span class="contact-ch-ico" style="background:#db2777;">📸</span><div class="contact-ch-meta"><div class="contact-ch-label">Instagram</div><div class="contact-ch-val">' + C.escapeHtml(s.instagramUrl) + '</div></div></div><div class="contact-ch-actions"><a class="contact-ch-btn" style="background:#db2777;" href="' + C.escapeHtml(s.instagramUrl) + '" target="_blank" rel="noopener">เปิด IG</a></div></div>'
        );
      }
      chList.innerHTML = cards.join('');
      chList.querySelectorAll('[data-copy-text]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const val = btn.getAttribute('data-copy-text') || '';
          const ok = await C.copyText(val);
          showToast(ok ? ('✅ คัดลอกเบอร์เพิ่มเพื่อน LINE: ' + val + ' แล้วค่ะ! (วางในช่องค้นหาด้วยเบอร์โทรในแอป LINE ได้ทันที)') : ('💬 เบอร์เพิ่มเพื่อน LINE: ' + val));
        });
      });
    }

    // ช่องทางติดต่อท้ายเว็บ (Footer 3 คอลัมน์เรียบหรูตามต้นแบบ AIRMUANGDEE — คงสีพื้นหลังเขียวหยกเดิม 100%)
    const footerFullEl = document.getElementById('footerContactFull');
    if (footerFullEl) {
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

      footerFullEl.innerHTML =
        '<div class="pp-exec-footer">' +
          '<div>' +
            '<div class="pp-exec-brand-row">' +
              '<img id="footerLogoImg" class="pp-exec-logo-circle" src="' + C.escapeHtml(logoSrc) + '" alt="pp propertysakon">' +
              '<div>' +
                '<div class="pp-exec-brand-slug">pp propertysakon</div>' +
                '<div class="pp-exec-brand-th" id="footerCompanyTh">' + C.escapeHtml(s.companyNameTh || 'บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)') + '</div>' +
              '</div>' +
            '</div>' +
            '<p class="pp-exec-desc">' +
              'ศูนย์รวมซื้อ-ขายที่ดิน บ้านเดี่ยว อาคารพาณิชย์ และรับสร้างบ้านครบวงจร<br>' +
              '<span class="pp-exec-desc-strong">คัดสรรทำเลคุณภาพ ตรวจโฉนดจริง 100% ดูแลครบจบถึงวันโอน</span><br>' +
              'ครอบคลุมครบทุก 18 อำเภอ จังหวัดสกลนคร' +
            '</p>' +
            '<div class="pp-exec-owner-badge">' + svgUser + '<span>ผู้ติดต่อประสานงาน: <strong>' + C.escapeHtml(s.contactNames || 'คุณต้น , คุณสไปร์ท') + '</strong></span></div>' +
          '</div>' +
          '<div>' +
            '<h4 class="pp-exec-col-title">บริการของเรา</h4>' +
            '<ul class="pp-exec-links">' +
              '<li><a href="#listingsSection">ซื้อ-ขายที่ดิน จ.สกลนคร</a></li>' +
              '<li><a href="#listingsSection">ซื้อ-ขายบ้านเดี่ยว / อาคารพาณิชย์</a></li>' +
              '<li><a href="#builderSection">บริการรับสร้างบ้านครบวงจร</a></li>' +
              '<li><a href="#toolsSection">เครื่องคำนวณผ่อนบ้าน &amp; แปลงที่ดิน</a></li>' +
              '<li><a href="#leadSection" style="color:#fef3c7;">ฝากขายที่ดิน-บ้านฟรี / นัดดูทรัพย์</a></li>' +
            '</ul>' +
            '<div id="footerProvinces" style="display:flex;flex-wrap:wrap;gap:6px;margin-top:14px;"></div>' +
          '</div>' +
          '<div>' +
            '<h4 class="pp-exec-col-title">ติดต่อเรา</h4>' +
            '<div class="pp-exec-org-name">PP PROPERTY SAKON NAKHON</div>' +
            '<div class="pp-exec-contact-list">' +
              (s.phoneMain ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgPhone + '</span><a href="' + C.escapeHtml(C.buildTelUrl(s.phoneMain)) + '">' + C.escapeHtml(s.phoneMain) + '</a></div>' : '') +
              (s.lineId ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgLine + '</span><div><a href="' + C.escapeHtml(lineHref) + '" target="_blank" rel="noopener">' + C.escapeHtml(s.lineId) + '</a> <button type="button" class="pp-exec-mini-copy" data-ft-copy="' + C.escapeHtml(s.lineId) + '">คัดลอก</button></div></div>' : '') +
              (s.facebookUrl ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgFb + '</span><a href="' + C.escapeHtml(s.facebookUrl) + '" target="_blank" rel="noopener">เพจ บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)</a></div>' : '') +
              (s.email ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgMail + '</span><a href="mailto:' + C.escapeHtml(s.email) + '">' + C.escapeHtml(s.email) + '</a></div>' : '') +
              '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgWeb + '</span><a href="' + C.escapeHtml(domainHref) + '" target="_blank" rel="noopener">' + C.escapeHtml(domainClean) + '</a></div>' +
              (s.officeAddress ? '<div class="pp-exec-contact-row"><span class="pp-exec-ico">' + svgPin + '</span><a href="' + C.escapeHtml(mapsHref) + '" target="_blank" rel="noopener">' + C.escapeHtml(s.officeAddress) + '</a></div>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="pp-exec-footer-bottom">' +
          '<div>&copy; 2026 <strong>' + C.escapeHtml(s.companyNameTh || 'บ้านและที่ดิน พีพี พร็อพเพอร์ตี้ (สกลนคร)') + '</strong> (<span id="footerCompanyEn">' + C.escapeHtml(s.companyNameEn || 'BAAN LAE TEEDIN PP PROPERTY (SAKON NAKHON)') + '</span>)</div>' +
          '<div>🕒 ' + C.escapeHtml(s.officeHours || 'เปิดบริการทุกวัน 08:30 – 18:00 น.') + '</div>' +
        '</div>';

      footerFullEl.querySelectorAll('[data-ft-copy]').forEach(function (btn) {
        btn.addEventListener('click', async function () {
          const val = btn.getAttribute('data-ft-copy') || '';
          const ok = await C.copyText(val);
          showToast(ok ? ('✅ คัดลอกเบอร์เพิ่มเพื่อน LINE: ' + val + ' แล้วค่ะ!') : ('💬 เบอร์ไลน์: ' + val));
        });
      });
    }

    // ทีมขายหลายคน (ถ้าแอดมินเพิ่มไว้ — กดโทร, กดทัก LINE และกดคัดลอกเบอร์ไลน์ได้ครบ 100%)
    const teamWrap = document.getElementById('salesTeamPublicWrap');
    if (teamWrap) {
      if (Array.isArray(s.salesTeam) && s.salesTeam.length) {
        teamWrap.innerHTML = '<div style="font-weight:800;font-size:15px;margin-bottom:6px;color:var(--brand-primary-dark);">👥 ทีมที่ปรึกษาการขายประจำพื้นที่:</div>' +
          s.salesTeam.map(function (m) {
            const memberLineUrl = m.line ? C.buildLineContactUrl({ lineId: m.line, lineUrl: '' }, '') : '';
            return '<div style="font-size:14.5px;padding:7px 10px;border:1px solid var(--border-soft);border-radius:8px;margin-bottom:6px;display:flex;flex-wrap:wrap;align-items:center;gap:6px;">' +
              '<span><strong>' + C.escapeHtml(m.name) + '</strong> (' + C.escapeHtml(m.area || 'สกลนคร') + ')</span>' +
              (m.phone ? '• <a href="' + C.buildTelUrl(m.phone) + '" style="color:var(--brand-primary);font-weight:800;">📞 ' + C.escapeHtml(m.phone) + '</a>' : '') +
              (m.line ? '• <a class="team-line-link" href="' + C.escapeHtml(memberLineUrl) + '" target="_blank" rel="noopener">💬 ' + C.escapeHtml(m.line) + '</a> <button type="button" class="team-copy-mini" data-copy-team="' + C.escapeHtml(m.line) + '">คัดลอก</button>' : '') +
            '</div>';
          }).join('');
        teamWrap.querySelectorAll('[data-copy-team]').forEach(function (btn) {
          btn.addEventListener('click', async function () {
            const val = btn.getAttribute('data-copy-team') || '';
            const ok = await C.copyText(val);
            showToast(ok ? ('✅ คัดลอกเบอร์เพิ่มเพื่อน LINE: ' + val + ' แล้วค่ะ!') : ('💬 เบอร์ไลน์: ' + val));
          });
        });
      } else {
        teamWrap.innerHTML = '';
      }
    }

    const qrImg = document.getElementById('publicQrImg');
    if (qrImg) {
      qrImg.src = P.createQrDataUrl('https://' + (s.domain || 'www.pppropertysakon.website') + '/', 200);
    }

    // Populate province & Sakon Nakhon 18-district dropdowns (v4.7)
    const provinces = C.getAllProvinces(s);
    const sakonDists = Object.keys((D.PROVINCES_DATA['สกลนคร'] && D.PROVINCES_DATA['สกลนคร'].districts) || {});
    const heroDistSel = document.getElementById('heroDistrict');
    if (heroDistSel) {
      const prevD = heroDistSel.value;
      heroDistSel.innerHTML = '<option value="">ทุกอำเภอ (' + sakonDists.length + ' อำเภอ)</option>' +
        sakonDists.map(function (d) { return '<option value="' + C.escapeHtml(d) + '">อ.' + C.escapeHtml(d) + '</option>'; }).join('');
      if (prevD && sakonDists.indexOf(prevD) !== -1) heroDistSel.value = prevD;
    }
    const fillProv = function (id, includeAll) {
      const sel = document.getElementById(id);
      if (!sel || sel.tagName !== 'SELECT') return;
      const prev = sel.value;
      let html = (includeAll && provinces.length > 1) ? '<option value="">ทุกจังหวัด</option>' : '';
      provinces.forEach(function (p) {
        html += '<option value="' + C.escapeHtml(p) + '">' + (p === 'สกลนคร' ? 'จ.สกลนคร' : C.escapeHtml(p)) + '</option>';
      });
      sel.innerHTML = html;
      if (prev && provinces.indexOf(prev) !== -1) sel.value = prev;
      else if (provinces.indexOf('สกลนคร') !== -1) sel.value = 'สกลนคร';
    };
    fillProv('fltProvince', false);
    fillProv('leadProvince', false);
    populateDistricts(document.getElementById('fltProvince')?.value || 'สกลนคร');
    if (state.district) {
      const fltD = document.getElementById('fltDistrict');
      if (fltD) fltD.value = state.district;
    }

    // Footer zones (ครบทั้ง 18 อำเภอ จ.สกลนคร)
    const fp = document.getElementById('footerProvinces');
    if (fp) {
      const zones = (D.PROVINCES_DATA['สกลนคร'] && D.PROVINCES_DATA['สกลนคร'].featuredDistricts) || [];
      fp.innerHTML = zones.map(function (z) {
        return '<button type="button" class="chip" data-footer-dist="' + C.escapeHtml(z.district) + '" style="padding:3px 8px;font-size:12px;">' + C.escapeHtml(z.district) + '</button>';
      }).join('');
    }
  }

  function populateDistricts(prov) {
    const dSel = document.getElementById('fltDistrict');
    const sSel = document.getElementById('fltSubdistrict');
    if (!dSel || !sSel) return;
    if (!prov || !D.PROVINCES_DATA[prov]) {
      dSel.innerHTML = '<option value="">ทุกอำเภอ</option>';
      sSel.innerHTML = '<option value="">ทุกตำบล</option>';
      return;
    }
    const dists = Object.keys(D.PROVINCES_DATA[prov].districts || {});
    dSel.innerHTML = '<option value="">ทุกอำเภอ (' + dists.length + ')</option>' +
      dists.map(function (d) { return '<option value="' + C.escapeHtml(d) + '">' + C.escapeHtml(d) + '</option>'; }).join('');
    sSel.innerHTML = '<option value="">ทุกตำบล</option>';
  }

  function populateSubdistricts(prov, dist) {
    const sSel = document.getElementById('fltSubdistrict');
    if (!sSel) return;
    const subs = (D.PROVINCES_DATA[prov] && D.PROVINCES_DATA[prov].districts && D.PROVINCES_DATA[prov].districts[dist]) || [];
    sSel.innerHTML = '<option value="">ทุกตำบล</option>' +
      subs.map(function (s) { return '<option value="' + C.escapeHtml(s) + '">' + C.escapeHtml(s) + '</option>'; }).join('');
  }

  function getActiveProperties() {
    const db = C.getDB();
    return (db.properties || []).filter(function (p) {
      return !p.deletedAt && p.status !== 'hidden' && p.status !== 'draft';
    });
  }

  function getFilteredProperties() {
    const favs = C.getFavorites();
    let list = getActiveProperties();
    if (state.group !== 'all') list = list.filter(function (p) { return p.group === state.group; });
    if (state.province) list = list.filter(function (p) { return p.province === state.province; });
    if (state.district) list = list.filter(function (p) { return p.district === state.district; });
    if (state.subdistrict) list = list.filter(function (p) { return p.subdistrict === state.subdistrict; });
    if (state.maxPrice) {
      const mx = Number(state.maxPrice);
      list = list.filter(function (p) { return Number(p.price) <= mx; });
    }
    if (state.favOnly) list = list.filter(function (p) { return favs.indexOf(p.id) !== -1; });
    if (state.quickFilter) {
      if (state.quickFilter === 'skn_city') list = list.filter(function (p) { return p.province === 'สกลนคร' && p.district === 'เมืองสกลนคร'; });
      else if (state.quickFilter === 'skn_phuphan') list = list.filter(function (p) { return (p.title + ' ' + p.zoneTag + ' ' + p.district).indexOf('ภูพาน') !== -1; });
      else if (state.quickFilter === 'skn_sawang') list = list.filter(function (p) { return p.district === 'สว่างแดนดิน'; });
      else if (state.quickFilter === 'skn_phangkhon') list = list.filter(function (p) { return p.district === 'พังโคน'; });
      else if (state.quickFilter === 'under2m') list = list.filter(function (p) { return Number(p.price) <= 2000000; });
      else if (state.quickFilter === 'red_deed') list = list.filter(function (p) { return (p.deedType || '').indexOf('ครุฑแดง') !== -1; });
      else if (state.quickFilter === 'free_transfer') list = list.filter(function (p) { return ((p.transferTerm || '') + ' ' + (p.badges || []).join(' ')).indexOf('ฟรีโอน') !== -1; });
      else if (state.quickFilter === 'discount') list = list.filter(function (p) { return Number(p.originalPrice) > Number(p.price); });
    }
    if (state.keyword) {
      const kw = state.keyword.toLowerCase();
      list = list.filter(function (p) {
        const hay = [p.code, p.title, p.titleEn, p.province, p.district, p.subdistrict, p.zoneTag, p.deedType, p.description].join(' ').toLowerCase();
        return hay.indexOf(kw) !== -1;
      });
    }

    list = list.slice();
    if (state.sort === 'pinned') {
      list.sort(function (a, b) {
        if (Boolean(b.pinned) !== Boolean(a.pinned)) return b.pinned ? 1 : -1;
        return String(b.updatedAt || '').localeCompare(String(a.updatedAt || ''));
      });
    } else if (state.sort === 'newest') {
      list.sort(function (a, b) { return String(b.createdAt || '').localeCompare(String(a.createdAt || '')); });
    } else if (state.sort === 'price_asc') {
      list.sort(function (a, b) { return (Number(a.price) || 0) - (Number(b.price) || 0); });
    } else if (state.sort === 'price_desc') {
      list.sort(function (a, b) { return (Number(b.price) || 0) - (Number(a.price) || 0); });
    } else if (state.sort === 'area_desc') {
      list.sort(function (a, b) {
        return C.raiNganWahToSqw(b.rai, b.ngan, b.sqw) - C.raiNganWahToSqw(a.rai, a.ngan, a.sqw);
      });
    }
    return list;
  }

  function renderPropertyCard(p) {
    const favs = C.getFavorites();
    const cmps = C.getCompareList();
    const isFav = favs.indexOf(p.id) !== -1;
    const isCmp = cmps.indexOf(p.id) !== -1;
    const firstUrl = (p.images && p.images[0] && p.images[0].url) ? p.images[0].url : 'assets/images/hero-isan-estate.jpg';
    const isIdb = String(firstUrl).startsWith('idb://');
    const titleShow = (state.lang === 'en' && p.titleEn) ? p.titleEn : p.title;
    const statusBadge = p.status === 'sold'
      ? '<span class="badge badge-red">ขายแล้ว (SOLD)</span>'
      : (p.status === 'reserved' ? '<span class="badge badge-gold">ติดจองแล้ว</span>' : '');
    const badgesHtml = (p.badges || []).slice(0, 2).map(function (b, idx) {
      const cls = b.indexOf('ลด') !== -1 ? 'badge-red' : (idx === 0 ? 'badge-green' : 'badge-gold');
      return '<span class="badge ' + cls + '">' + C.escapeHtml(b) + '</span>';
    }).join('');
    const priceSqw = p.group === 'land' ? C.calcPricePerSqw(p.price, p.rai, p.ngan, p.sqw) : 0;
    const landArea = C.formatLandArea(p.rai, p.ngan, p.sqw);
    const specs = [];
    if (C.raiNganWahToSqw(p.rai, p.ngan, p.sqw) > 0) specs.push('📏 ' + landArea);
    if (p.usableSqm > 0) specs.push('📐 ' + p.usableSqm + ' ตร.ม.');
    if (p.bedrooms > 0) specs.push('🛏️ ' + p.bedrooms + ' นอน');
    if (p.bathrooms > 0) specs.push('🚿 ' + p.bathrooms + ' น้ำ');
    if (p.parking > 0) specs.push('🚗 ' + p.parking + ' จอด');

    return '<article class="prop-card">' +
      '<div class="prop-media" data-open-detail="' + C.escapeHtml(p.id) + '">' +
        '<img ' + (isIdb ? 'src="assets/images/hero-isan-estate.jpg" data-idb-src="' + C.escapeHtml(firstUrl) + '"' : 'src="' + C.escapeHtml(firstUrl) + '"') + ' alt="' + C.escapeHtml(titleShow) + '" loading="lazy">' +
        '<div class="prop-badges-top">' + statusBadge + badgesHtml + '</div>' +
        '<button type="button" class="card-fav-btn ' + (isFav ? 'active' : '') + '" data-fav="' + C.escapeHtml(p.id) + '" title="บันทึกรายการโปรด">' + (isFav ? '❤️' : '🤍') + '</button>' +
        '<div class="media-bottom-strip">' +
          '<span class="photo-count-pill">📷 ' + ((p.images && p.images.length) || 1) + ' รูป</span>' +
          '<span class="code-pill">' + C.escapeHtml(p.code) + '</span>' +
        '</div>' +
      '</div>' +
      '<div class="prop-body">' +
        '<div class="prop-loc">📍 ต.' + C.escapeHtml(p.subdistrict || '-') + ' อ.' + C.escapeHtml(p.district || '-') + ' จ.' + C.escapeHtml(p.province || 'สกลนคร') + '</div>' +
        '<h3 class="prop-title" data-open-detail="' + C.escapeHtml(p.id) + '">' + C.escapeHtml(titleShow) + '</h3>' +
        '<div class="prop-price-row">' +
          '<span class="prop-price">' + C.formatPriceShort(p.price) + '</span>' +
          (p.originalPrice > p.price ? '<span class="prop-old-price">' + C.formatPriceShort(p.originalPrice) + '</span>' : '') +
          (priceSqw > 0 ? '<span class="prop-unit-price">฿' + C.formatNumber(priceSqw) + '/ตร.ว.</span>' : '') +
        '</div>' +
        '<div class="prop-specs">' + specs.map(function (x) { return '<span>' + x + '</span>'; }).join('') + '</div>' +
        '<div class="prop-card-actions">' +
          '<button type="button" class="btn btn-primary" data-open-detail="' + C.escapeHtml(p.id) + '">ดูรายละเอียด</button>' +
          '<button type="button" class="btn btn-outline" data-open-share="' + C.escapeHtml(p.id) + '">📣 แชร์</button>' +
          '<button type="button" class="btn btn-outline" data-compare="' + C.escapeHtml(p.id) + '" title="เปรียบเทียบทรัพย์">' + (isCmp ? '✅ เทียบแล้ว' : '⚖️ เทียบ') + '</button>' +
        '</div>' +
      '</div>' +
    '</article>';
  }

  function renderListings() {
    const allActive = getActiveProperties();
    const filtered = getFilteredProperties();
    const statEl = document.getElementById('statActiveCount');
    if (statEl) statEl.textContent = allActive.length + ' รายการ';

    const favBadge = document.getElementById('favCountBadge');
    if (favBadge) favBadge.textContent = C.getFavorites().length;

    const summary = document.getElementById('resultsSummaryText');
    if (summary) {
      summary.textContent = 'พบทั้งหมด ' + filtered.length + ' รายการ' +
        (state.district ? ' ใน อ.' + state.district + ' จ.สกลนคร' : ' ครอบคลุม จ.สกลนคร (ครบ 18 อำเภอ)');
    }

    const grid = document.getElementById('propertiesGrid');
    if (grid) {
      if (!filtered.length) {
        grid.innerHTML = '<div class="panel-card" style="grid-column:1/-1;text-align:center;padding:34px;">' +
          '<div style="font-size:38px;margin-bottom:8px;">🌿</div>' +
          '<strong>ยังไม่พบรายการที่ตรงกับเงื่อนไขที่เลือก</strong>' +
          '<p style="color:var(--text-muted);margin:6px 0 14px;">ลองกดล้างตัวกรอง หรือส่งความต้องการให้ทีมงานช่วยจัดหาแปลงที่ดิน/บ้านให้ฟรีค่ะ</p>' +
          '<button type="button" class="btn btn-primary" id="btnEmptyReset">แสดงทรัพย์ทั้งหมด</button></div>';
        const er = document.getElementById('btnEmptyReset');
        if (er) er.addEventListener('click', resetAllFilters);
      } else {
        grid.innerHTML = filtered.map(renderPropertyCard).join('');
        C.hydrateImagesInContainer(grid);
      }
    }

    // โซนแคตตาล็อกรับสร้างบ้าน
    const bGrid = document.getElementById('builderCatalogGrid');
    if (bGrid) {
      const builds = allActive.filter(function (p) { return p.group === 'build'; });
      bGrid.innerHTML = builds.length
        ? builds.map(renderPropertyCard).join('')
        : '<div class="panel-card" style="grid-column:1/-1;">เพิ่มแบบบ้านรับสร้างบ้านได้ในหน้า Admin ค่ะ</div>';
      C.hydrateImagesInContainer(bGrid);
    }

    renderCompareDock();
    renderProvinceTiles();
  }

  function renderBuilderSpecs() {
    const tbl = document.getElementById('buildSpecTable');
    if (!tbl) return;
    const t1 = D.BUILD_SPEC_TIERS[0];
    const t2 = D.BUILD_SPEC_TIERS[1];
    let html = '<thead><tr><th>หมวดวัสดุ</th><th>' + t1.nameTh + '<br><small>~฿' + C.formatNumber(t1.ratePerSqm) + '/ตร.ม.</small></th><th>' + t2.nameTh + '<br><small>~฿' + C.formatNumber(t2.ratePerSqm) + '/ตร.ม.</small></th></tr></thead><tbody>';
    t1.specs.forEach(function (row, idx) {
      const r2 = t2.specs[idx] || ['', ''];
      html += '<tr><td><strong>' + C.escapeHtml(row[0]) + '</strong></td><td>' + C.escapeHtml(row[1]) + '</td><td>' + C.escapeHtml(r2[1]) + '</td></tr>';
    });
    html += '</tbody>';
    tbl.innerHTML = html;
  }

  function renderProvinceTiles() {
    const grid = document.getElementById('provinceTilesGrid');
    if (!grid) return;
    const active = getActiveProperties();
    const skn = D.PROVINCES_DATA['สกลนคร'] || {};
    const zones = skn.featuredDistricts || [];
    grid.innerHTML = zones.map(function (z) {
      const cnt = active.filter(function (x) { return x.district === z.district; }).length;
      const isActive = state.district === z.district;
      return '<div class="prov-tile ' + (isActive ? 'active' : '') + '" data-map-dist="' + C.escapeHtml(z.district) + '" title="คลิกดูแผนที่และทรัพย์ใน อ.' + C.escapeHtml(z.district) + '">' +
        '<div class="prov-tile-head"><span class="prov-tile-name">📍 ' + C.escapeHtml(z.label) + (z.isPrimary ? ' ★' : '') + '</span><span class="badge badge-green prov-tile-cnt">' + cnt + '</span></div>' +
        '<div class="prov-tile-sub">' + C.escapeHtml(z.sub || '') + '</div>' +
      '</div>';
    }).join('');
  }

  function focusDistrictMap(distName) {
    const skn = D.PROVINCES_DATA['สกลนคร'] || { lat: 17.1545, lng: 104.1348, featuredDistricts: [] };
    const z = (skn.featuredDistricts || []).find(function (x) { return x.district === distName; });
    const lat = z ? z.lat : skn.lat;
    const lng = z ? z.lng : skn.lng;
    const label = z ? ('📍 อ.' + z.district + ' จ.สกลนคร') : '📍 แผนที่จังหวัดสกลนคร (ครบ 18 อำเภอ)';
    const iframe = document.getElementById('isanMapIframe');
    const title = document.getElementById('mapActiveTitle');
    const link = document.getElementById('mapOpenGmaps');
    const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);
    if (iframe) {
      const box = iframe.parentElement;
      const oldOff = box ? box.querySelector('.pp-offline-map-card') : null;
      if (isOffline) {
        iframe.style.display = 'none';
        if (box && !oldOff) {
          const card = document.createElement('div');
          card.className = 'pp-offline-map-card';
          card.innerHTML = '<div style="font-size:34px;margin-bottom:6px;">🗺️</div><strong>โหมดออฟไลน์ (ไม่มีอินเทอร์เน็ต)</strong><div style="font-size:14.5px;color:#334155;margin:4px 0 10px;">พิกัดพื้นที่ ' + C.escapeHtml(label) + ': ' + lat + ', ' + lng + '</div><div style="font-size:13.5px;color:#0f6b4e;">เมื่อเชื่อมต่ออินเทอร์เน็ต แผนที่จริงจะแสดงให้อัตโนมัติค่ะ</div>';
          box.appendChild(card);
        } else if (oldOff) {
          oldOff.querySelector('div:nth-child(3)').textContent = 'พิกัดพื้นที่ ' + label + ': ' + lat + ', ' + lng;
        }
      } else {
        if (oldOff) oldOff.remove();
        iframe.style.display = '';
        iframe.src = buildOsmEmbedUrl(lat, lng, z ? 0.14 : 0.24);
      }
    }
    if (title) title.textContent = label;
    if (link) link.href = 'https://www.google.com/maps/search/?api=1&query=' + lat + ',' + lng;
  }

  function buildOsmEmbedUrl(lat, lng, delta) {
    const la = Number(lat) || 17.1545;
    const ln = Number(lng) || 104.1348;
    const d = Number(delta) || 0.25;
    const bbox = [
      (ln - d * 1.25).toFixed(5),
      (la - d * 0.85).toFixed(5),
      (ln + d * 1.25).toFixed(5),
      (la + d * 0.85).toFixed(5)
    ].join('%2C');
    return 'https://www.openstreetmap.org/export/embed.html?bbox=' + bbox + '&layer=mapnik&marker=' + la.toFixed(5) + '%2C' + ln.toFixed(5);
  }

  function focusProvinceMap(prov) {
    const info = D.PROVINCES_DATA[prov] || D.PROVINCES_DATA['สกลนคร'];
    const iframe = document.getElementById('isanMapIframe');
    const title = document.getElementById('mapActiveTitle');
    const link = document.getElementById('mapOpenGmaps');
    const isOffline = (typeof navigator !== 'undefined' && navigator.onLine === false);
    if (iframe) {
      const box = iframe.parentElement;
      const oldOff = box ? box.querySelector('.pp-offline-map-card') : null;
      if (isOffline) {
        iframe.style.display = 'none';
        if (box && !oldOff) {
          const card = document.createElement('div');
          card.className = 'pp-offline-map-card';
          card.innerHTML = '<div style="font-size:34px;margin-bottom:6px;">🗺️</div><strong>โหมดออฟไลน์ (ไม่มีอินเทอร์เน็ต)</strong><div style="font-size:14.5px;color:#334155;margin:4px 0 10px;">พิกัดพื้นที่ จ.' + C.escapeHtml(prov) + ': ' + info.lat + ', ' + info.lng + '</div><div style="font-size:13.5px;color:#0f6b4e;">เมื่อเชื่อมต่ออินเทอร์เน็ต แผนที่จริงจะแสดงให้อัตโนมัติค่ะ</div>';
          box.appendChild(card);
        } else if (oldOff) {
          oldOff.querySelector('div:nth-child(3)').textContent = 'พิกัดพื้นที่ จ.' + prov + ': ' + info.lat + ', ' + info.lng;
        }
      } else {
        if (oldOff) oldOff.remove();
        iframe.style.display = '';
        iframe.src = buildOsmEmbedUrl(info.lat, info.lng, 0.24);
      }
    }
    if (title) title.textContent = '📍 แผนที่จังหวัด' + prov + (info.isPrimary ? ' (พื้นที่หลัก)' : '');
    if (link) link.href = 'https://www.google.com/maps/search/?api=1&query=' + info.lat + ',' + info.lng;
  }

  function renderArticles() {
    const grid = document.getElementById('articlesGrid');
    if (!grid) return;
    const arts = C.getDB().articles || [];
    grid.innerHTML = arts.map(function (a) {
      return '<article class="panel-card" style="display:flex;flex-direction:column;justify-content:space-between;gap:10px;">' +
        '<div><span class="badge badge-green">' + C.escapeHtml(a.tag) + '</span> <small style="color:var(--text-muted);margin-left:6px;">' + C.escapeHtml(a.date) + '</small>' +
        '<h3 style="margin:8px 0 6px;font-size:18px;color:var(--brand-primary-dark);">' + C.escapeHtml(a.title) + '</h3>' +
        '<p style="margin:0;font-size:14.5px;color:var(--text-muted);">' + C.escapeHtml(a.summary) + '</p></div>' +
        '<button type="button" class="btn btn-outline btn-sm" data-read-article="' + C.escapeHtml(a.id) + '">อ่านบทความเต็ม →</button>' +
      '</article>';
    }).join('');
  }

  /* ==========================================================================
   * Calculators
   * ========================================================================== */
  function updateAllCalculators() {
    // 1. Build Budget
    const bSqm = Number(document.getElementById('bldAreaSqm')?.value) || 0;
    const bRate = Number(document.getElementById('bldGrade')?.value) || 13500;
    const bMult = Number(document.getElementById('bldFloors')?.value) || 1;
    const bRes = C.calcBuildBudget(bSqm, Math.round(bRate * bMult));
    const bBox = document.getElementById('bldResultBox');
    if (bBox) {
      bBox.innerHTML = '<div>งบประมาณก่อสร้างโดยประมาณ:</div>' +
        '<div class="calc-big-num">฿' + C.formatNumber(bRes.estimatedBudget) + '</div>' +
        '<div style="font-size:14px;color:var(--text-muted);">ช่วงงบประมาณ: ฿' + C.formatNumber(bRes.lowRange) + ' – ฿' + C.formatNumber(bRes.highRange) + ' (ฟรีเขียนแบบ+ยื่นกู้)</div>';
    }

    // 2. Mortgage
    const mRes = C.calcMortgage(
      document.getElementById('mPrice')?.value,
      document.getElementById('mDown')?.value,
      document.getElementById('mRate')?.value,
      document.getElementById('mYears')?.value
    );
    const mBox = document.getElementById('mortgageResultBox');
    if (mBox) {
      mBox.innerHTML = '<div>ค่างวดผ่อนโดยประมาณต่อเดือน:</div>' +
        '<div class="calc-big-num">฿' + C.formatNumber(mRes.monthlyPayment) + ' / เดือน</div>' +
        '<div style="font-size:14px;color:var(--text-muted);">ยอดกู้: ฿' + C.formatNumber(mRes.loanAmount) + ' • เงินดาวน์: ฿' + C.formatNumber(mRes.downAmount) + '</div>';
    }

    // 3. Land Converter
    const r = Number(document.getElementById('cRai')?.value) || 0;
    const g = Number(document.getElementById('cNgan')?.value) || 0;
    const w = Number(document.getElementById('cSqw')?.value) || 0;
    const tp = Number(document.getElementById('cTotalPrice')?.value) || 0;
    const totalSqw = C.raiNganWahToSqw(r, g, w);
    const totalSqm = totalSqw * 4;
    const pSqw = C.calcPricePerSqw(tp, r, g, w);
    const pRai = C.calcPricePerRai(tp, r, g, w);
    const lBox = document.getElementById('landConvResultBox');
    if (lBox) {
      lBox.innerHTML = '<div>พื้นที่รวม: <strong>' + C.formatNumber(totalSqw) + ' ตร.ว.</strong> (' + C.formatNumber(totalSqm) + ' ตร.ม.)</div>' +
        '<div class="calc-big-num">฿' + C.formatNumber(pSqw) + ' / ตร.ว.</div>' +
        '<div style="font-size:14px;color:var(--text-muted);">เฉลี่ยต่อไร่: ฿' + C.formatNumber(pRai) + ' / ไร่</div>';
    }

    // 4. Transfer Fee
    const tRes = C.calcTransferFees(
      document.getElementById('tAppraised')?.value,
      document.getElementById('tSale')?.value,
      document.getElementById('tHeld5')?.value === 'yes'
    );
    const tBox = document.getElementById('transferResultBox');
    if (tBox) {
      tBox.innerHTML = '<div>ค่าธรรมเนียมโอน (2%): <strong>฿' + C.formatNumber(tRes.transferFee) + '</strong> (คนละครึ่ง ฿' + C.formatNumber(tRes.transferHalf) + ')</div>' +
        '<div>' + tRes.stampLabel + ': <strong>฿' + C.formatNumber(tRes.stampOrSbt) + '</strong></div>' +
        '<div style="font-size:14px;color:var(--text-muted);margin-top:4px;">ค่าจดจำนอง (กรณีกู้ธนาคาร 1%): ฿' + C.formatNumber(tRes.mortgageFee) + '</div>';
    }
  }

  /* ==========================================================================
   * Detail Modal + Lightbox + Share Modal + Compare Modal
   * ========================================================================== */
  async function openDetailModal(id) {
    const db = C.getDB();
    const p = (db.properties || []).find(function (x) { return x.id === id; });
    if (!p) return;

    // เก็บสถิติยอดวิว
    p.views = (Number(p.views) || 0) + 1;
    C.saveDB(db);

    const s = db.settings;
    document.getElementById('detailModalTitle').textContent = '[' + p.code + '] ' + p.title;
    const imgs = (p.images && p.images.length) ? p.images : [{ url: 'assets/images/hero-isan-estate.jpg', group: 'ภายนอก', caption: p.title }];
    const resolvedUrls = [];
    for (let i = 0; i < imgs.length; i++) {
      resolvedUrls.push(await C.resolveImageUrl(imgs[i].url));
    }

    const totalSqw = C.raiNganWahToSqw(p.rai, p.ngan, p.sqw);
    const priceSqw = C.calcPricePerSqw(p.price, p.rai, p.ngan, p.sqw);
    const priceRai = C.calcPricePerRai(p.price, p.rai, p.ngan, p.sqw);
    const estLoan = C.calcMortgage(p.price, 10, 3.5, 30);
    const mapZoom = p.hideExactPin ? 12 : 15;
    const gmapsLink = 'https://www.google.com/maps?q=' + (p.lat || 17.1545) + ',' + (p.lng || 104.1348);
    const streetViewLink = 'https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=' + (p.lat || 17.1545) + ',' + (p.lng || 104.1348);
    const lineMsg = 'สวัสดีครับ สนใจประกาศ ' + p.code + ' : ' + p.title + ' ราคา ' + C.formatPriceShort(p.price);
    const lineUrl = C.buildLineContactUrl(s, lineMsg);
    const telUrl = C.buildTelUrl(s.phoneMain);

    const body = document.getElementById('detailModalBody');
    body.innerHTML =
      '<div class="gallery-main" id="detMainWrap">' +
        '<img id="detMainImg" src="' + C.escapeHtml(resolvedUrls[0]) + '" alt="' + C.escapeHtml(p.title) + '">' +
        '<div class="media-bottom-strip">' +
          '<span class="photo-count-pill" id="detPhotoCaption">' + C.escapeHtml(imgs[0].group ? '[' + imgs[0].group + '] ' + (imgs[0].caption || '') : (imgs[0].caption || 'คลิกที่รูปเพื่อขยายเต็มจอ')) + '</span>' +
          '<span class="code-pill">🔍 คลิกซูมเต็มจอ</span>' +
        '</div>' +
      '</div>' +
      '<div class="gallery-thumbs" id="detThumbs">' +
        resolvedUrls.map(function (u, i) {
          return '<div class="gallery-thumb ' + (i === 0 ? 'active' : '') + '" data-thumb-idx="' + i + '"><img src="' + C.escapeHtml(u) + '" alt="รูปที่ ' + (i + 1) + '"></div>';
        }).join('') +
      '</div>' +

      '<div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:10px;margin:14px 0;padding:14px;background:var(--brand-primary-light);border-radius:12px;border:2px solid var(--brand-primary);">' +
        '<div>' +
          '<div style="font-size:14px;font-weight:800;color:var(--brand-primary);">📍 ต.' + C.escapeHtml(p.subdistrict || '-') + ' อ.' + C.escapeHtml(p.district || '-') + ' จ.' + C.escapeHtml(p.province) + ' • 👁️ ' + C.formatNumber(p.views) + ' ครั้ง</div>' +
          '<div style="font-size:28px;font-weight:900;color:var(--brand-primary-dark);">' + C.formatPrice(p.price) +
            (p.originalPrice > p.price ? ' <span class="prop-old-price" style="font-size:17px;">' + C.formatPriceShort(p.originalPrice) + '</span>' : '') +
          '</div>' +
          (priceSqw > 0 ? '<div style="font-size:14.5px;font-weight:700;color:#0369a1;">เฉลี่ย ฿' + C.formatNumber(priceSqw) + '/ตร.ว. (฿' + C.formatNumber(priceRai) + '/ไร่)</div>' : '') +
          '<div style="font-size:14px;color:var(--text-muted);">ผ่อนธนาคารเบื้องต้นประมาณ <strong>฿' + C.formatNumber(estLoan.monthlyPayment) + '/เดือน</strong> (ดาวน์ 10%, 30 ปี)</div>' +
        '</div>' +
        '<div style="display:flex;flex-wrap:wrap;gap:8px;">' +
          (telUrl ? '<a href="' + telUrl + '" class="btn btn-primary btn-sm" data-track-inq="' + p.id + '">📞 โทรเลย</a>' : '<button type="button" class="btn btn-primary btn-sm" id="detBookBtn">📅 นัดดูทรัพย์</button>') +
          (lineUrl ? '<a href="' + C.escapeHtml(lineUrl) + '" target="_blank" rel="noopener" class="btn btn-line btn-sm" data-track-inq="' + p.id + '">💬 ทัก LINE</a>' : '') +
          '<button type="button" class="btn btn-gold btn-sm" id="detShareBtn">📣 แชร์ / โปสเตอร์ / QR</button>' +
          '<button type="button" class="btn btn-outline btn-sm" id="detBrochureBtn">🖨️ โบรชัวร์ A4</button>' +
        '</div>' +
      '</div>' +

      '<div class="two-col" style="margin-bottom:16px;">' +
        '<div class="panel-card" style="padding:14px;">' +
          '<h4 style="margin:0 0 8px;color:var(--brand-primary-dark);">📋 ข้อมูลสำคัญของทรัพย์</h4>' +
          '<table class="spec-table">' +
            '<tr><th>รหัสประกาศ</th><td><strong>' + C.escapeHtml(p.code) + '</strong></td></tr>' +
            '<tr><th>ขนาดที่ดิน</th><td>' + C.formatLandArea(p.rai, p.ngan, p.sqw) + (totalSqw ? ' (' + C.formatNumber(totalSqw) + ' ตร.ว.)' : '') + '</td></tr>' +
            (p.usableSqm ? '<tr><th>พื้นที่ใช้สอย</th><td>' + p.usableSqm + ' ตร.ม.</td></tr>' : '') +
            (p.bedrooms ? '<tr><th>ฟังก์ชันบ้าน</th><td>' + p.bedrooms + ' นอน • ' + p.bathrooms + ' น้ำ • ' + (p.kitchen || 1) + ' ครัว • ' + (p.parking || 0) + ' จอดรถ</td></tr>' : '') +
            '<tr><th>เอกสารสิทธิ์</th><td>' + C.escapeHtml(p.deedType || '-') + '</td></tr>' +
            (p.frontWidth ? '<tr><th>หน้ากว้าง × ลึก</th><td>' + p.frontWidth + ' ม. × ' + (p.depth || '-') + ' ม.</td></tr>' : '') +
            '<tr><th>ถนนหน้าแปลง</th><td>' + C.escapeHtml(p.roadType || '-') + '</td></tr>' +
            '<tr><th>เงื่อนไขโอน</th><td>' + C.escapeHtml(p.transferTerm || '-') + '</td></tr>' +
            (p.houseCondition ? '<tr><th>สภาพ / ทิศ</th><td>' + C.escapeHtml(p.houseCondition) + (p.houseDirection ? ' (' + C.escapeHtml(p.houseDirection) + ')' : '') + '</td></tr>' : '') +
          '</table>' +
        '</div>' +
        '<div class="panel-card" style="padding:14px;">' +
          '<h4 style="margin:0 0 8px;color:var(--brand-primary-dark);">✨ รายละเอียด &amp; จุดเด่น</h4>' +
          '<p style="margin:0 0 10px;white-space:pre-line;font-size:15.5px;">' + C.escapeHtml(p.description || '') + '</p>' +
          (p.utilities && p.utilities.length ? '<div style="margin-bottom:8px;"><strong>⚡ สาธารณูปโภค:</strong> ' + p.utilities.map(function (u) { return '<span class="badge badge-sky" style="margin:2px;">' + C.escapeHtml(u) + '</span>'; }).join('') + '</div>' : '') +
          (p.freebies && p.freebies.length ? '<div style="margin-bottom:8px;"><strong>🎁 ของแถมฟรี:</strong> ' + p.freebies.map(function (u) { return '<span class="badge badge-gold" style="margin:2px;">' + C.escapeHtml(u) + '</span>'; }).join('') + '</div>' : '') +
          (p.nearby && p.nearby.length ? '<div><strong>📍 สถานที่ใกล้เคียง:</strong><ul style="margin:5px 0 0 18px;padding:0;font-size:14.5px;">' + p.nearby.map(function (n) { return '<li>' + C.escapeHtml(n) + '</li>'; }).join('') + '</ul></div>' : '') +
          (p.videoUrl ? '<div style="margin-top:10px;"><a href="' + C.escapeHtml(p.videoUrl) + '" target="_blank" rel="noopener" class="btn btn-danger btn-sm">▶️ เปิดดูคลิปวิดีโอพาชมสถานที่จริง</a></div>' : '') +
        '</div>' +
      '</div>' +

      '<div class="panel-card" style="padding:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;">' +
          '<strong>🗺️ แผนที่ทำเล ' + (p.hideExactPin ? '(แสดงโซนตำบล/อำเภอเพื่อความปลอดภัย นัดดูพิกัดจริงกับทีมงานฟรี)' : '(ตำแหน่งแปลงจริง)') + '</strong>' +
          '<div style="display:flex;gap:6px;flex-wrap:wrap;">' +
            '<a href="' + gmapsLink + '" target="_blank" rel="noopener" class="btn btn-primary btn-sm">🧭 นำทาง Google Maps</a>' +
            '<a href="' + streetViewLink + '" target="_blank" rel="noopener" class="btn btn-outline btn-sm">🛣️ Street View</a>' +
          '</div>' +
        '</div>' +
        '<div class="map-iframe-box">' +
          ((typeof navigator !== 'undefined' && navigator.onLine === false)
            ? '<div class="pp-offline-map-card"><div style="font-size:32px;margin-bottom:6px;">📍</div><strong>โหมดออฟไลน์ — พิกัดแปลง GPS</strong><div style="font-size:14.5px;color:#334155;margin:4px 0;">' + (p.lat || 17.1545) + ', ' + (p.lng || 104.1348) + ' (ต.' + C.escapeHtml(p.subdistrict || '-') + ' อ.' + C.escapeHtml(p.district || '-') + ' จ.' + C.escapeHtml(p.province || 'สกลนคร') + ')</div><div style="font-size:13.5px;color:#0f6b4e;">ต่อเน็ตแล้วกดปุ่ม "นำทาง Google Maps" ด้านบนได้ทันทีค่ะ</div></div>'
            : '<iframe title="แผนที่ประกาศ" loading="lazy" referrerpolicy="no-referrer-when-downgrade" src="' + buildOsmEmbedUrl(p.lat || 17.1545, p.lng || 104.1348, p.hideExactPin ? 0.09 : 0.022) + '"></iframe>') +
        '</div>' +
      '</div>';

    let activeIdx = 0;
    const mainImg = document.getElementById('detMainImg');
    const capEl = document.getElementById('detPhotoCaption');
    body.querySelectorAll('[data-thumb-idx]').forEach(function (th) {
      th.addEventListener('click', function () {
        activeIdx = Number(th.getAttribute('data-thumb-idx')) || 0;
        mainImg.src = resolvedUrls[activeIdx];
        capEl.textContent = imgs[activeIdx].group ? '[' + imgs[activeIdx].group + '] ' + (imgs[activeIdx].caption || '') : (imgs[activeIdx].caption || '');
        body.querySelectorAll('[data-thumb-idx]').forEach(function (x) { x.classList.remove('active'); });
        th.classList.add('active');
      });
    });

    document.getElementById('detMainWrap').addEventListener('click', function () {
      document.getElementById('lightboxImg').src = resolvedUrls[activeIdx];
      document.getElementById('lightboxCaption').textContent = imgs[activeIdx].caption || p.title;
      openModal('lightboxModal');
    });

    document.getElementById('detShareBtn').addEventListener('click', function () { openShareModal(p.id); });
    document.getElementById('detBrochureBtn').addEventListener('click', function () { window.print(); });
    const bk = document.getElementById('detBookBtn');
    if (bk) {
      bk.addEventListener('click', function () {
        closeModal('detailModal');
        jumpToLeadForm('viewing', p.province, p.code);
      });
    }
    body.querySelectorAll('[data-track-inq]').forEach(function (a) {
      a.addEventListener('click', function () {
        p.inquiries = (Number(p.inquiries) || 0) + 1;
        C.saveDB(db);
      });
    });

    openModal('detailModal');
  }

  async function openShareModal(id) {
    const db = C.getDB();
    const p = (db.properties || []).find(function (x) { return x.id === id; });
    if (!p) return;
    const s = db.settings;
    const caption = P.buildSocialCaption(p, s);
    const shareUrl = 'https://' + (s.domain || 'www.pppropertysakon.website') + '/?code=' + encodeURIComponent(p.code || p.id);
    const qrData = P.createQrDataUrl(shareUrl, 220);

    const body = document.getElementById('shareModalBody');
    body.innerHTML =
      '<div class="two-col">' +
        '<div>' +
          '<label class="field-label">📝 แคปชันพร้อมโพสต์ Facebook / LINE / TikTok / Marketplace (ครบแฮชแท็ก จ.สกลนคร)</label>' +
          '<textarea id="shareCaptionBox" class="textarea-ctrl" rows="12" style="font-size:14.5px;">' + C.escapeHtml(caption) + '</textarea>' +
          '<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:10px;">' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnCopyCaption">📋 คัดลอกแคปชัน 1 คลิก</button>' +
            '<button type="button" class="btn btn-line btn-sm" id="btnShareLine">💬 ส่งเข้า LINE</button>' +
            '<button type="button" class="btn btn-sky btn-sm" id="btnShareFb">📘 แชร์ Facebook</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="btnNativeShare">📲 แชร์ผ่านมือถือ</button>' +
          '</div>' +
        '</div>' +
        '<div style="display:flex;flex-direction:column;gap:12px;">' +
          '<div class="panel-card" style="padding:12px;">' +
            '<strong style="color:var(--brand-primary-dark);">🖼️ สร้างภาพโปสเตอร์สรุปทรัพย์ (PNG คมชัดพร้อม QR)</strong>' +
            '<div style="display:flex;flex-wrap:wrap;gap:8px;margin:10px 0;">' +
              '<button type="button" class="btn btn-gold btn-sm" id="btnDlPosterHoriz">⬇️ โปสเตอร์แนวนอน 1200×630 (FB/LINE)</button>' +
              '<button type="button" class="btn btn-primary btn-sm" id="btnDlPosterVert">⬇️ โปสเตอร์แนวตั้ง 1080×1350 (TikTok/Reels)</button>' +
            '</div>' +
            '<img id="posterPreviewImg" alt="ตัวอย่างโปสเตอร์" style="width:100%;border-radius:10px;border:1.5px solid var(--border-soft);background:#f8faf7;">' +
          '</div>' +
          '<div class="panel-card" style="padding:12px;display:flex;align-items:center;gap:14px;">' +
            '<img src="' + qrData + '" alt="QR ประจำแปลง" style="width:110px;height:110px;border:1px solid var(--border-soft);border-radius:8px;">' +
            '<div>' +
              '<strong>QR Code ประจำแปลง (' + C.escapeHtml(p.code) + ')</strong>' +
              '<div style="font-size:13.5px;color:var(--text-muted);margin:4px 0 8px;">ดาวน์โหลดความละเอียดสูงไปพิมพ์ติดป้ายไวนิลหน้าแปลงที่ดินจริง</div>' +
              '<button type="button" class="btn btn-outline btn-sm" id="btnDlQrVinyl">⬇️ โหลด QR ป้ายไวนิล (PNG)</button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    openModal('shareModal');

    // สร้างตัวอย่างโปสเตอร์แนวนอนทันที
    P.generatePosterDataUrl(p, 'horizontal', s).then(function (url) {
      const img = document.getElementById('posterPreviewImg');
      if (img) img.src = url;
    });

    document.getElementById('btnCopyCaption').addEventListener('click', async function () {
      const txt = document.getElementById('shareCaptionBox').value;
      const ok = await C.copyText(txt);
      showToast(ok ? 'คัดลอกแคปชันพร้อมแฮชแท็ก จ.สกลนคร เรียบร้อยแล้วค่ะ!' : 'กรุณากด Ctrl+C เพื่อคัดลอกข้อความในกล่องค่ะ');
    });
    document.getElementById('btnShareLine').addEventListener('click', function () {
      window.open('https://social-plugins.line.me/lineit/share?url=' + encodeURIComponent(shareUrl) + '&text=' + encodeURIComponent(p.title + ' ' + C.formatPriceShort(p.price)), '_blank');
    });
    document.getElementById('btnShareFb').addEventListener('click', function () {
      window.open('https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(shareUrl), '_blank');
    });
    document.getElementById('btnNativeShare').addEventListener('click', function () {
      if (navigator.share) {
        navigator.share({ title: p.title, text: document.getElementById('shareCaptionBox').value, url: shareUrl }).catch(function () {});
      } else {
        showToast('เบราว์เซอร์นี้ไม่รองรับ Native Share — กดปุ่มคัดลอกแคปชันแทนได้เลยค่ะ');
      }
    });
    document.getElementById('btnDlPosterHoriz').addEventListener('click', async function () {
      const url = await P.downloadPosterPng(p, 'horizontal', s);
      const img = document.getElementById('posterPreviewImg');
      if (img) img.src = url;
      showToast('ดาวน์โหลดโปสเตอร์ Facebook/LINE (1200×630) เรียบร้อยแล้วค่ะ!');
    });
    document.getElementById('btnDlPosterVert').addEventListener('click', async function () {
      const url = await P.downloadPosterPng(p, 'vertical', s);
      const img = document.getElementById('posterPreviewImg');
      if (img) img.src = url;
      showToast('ดาวน์โหลดโปสเตอร์ TikTok/Reels (1080×1350) เรียบร้อยแล้วค่ะ!');
    });
    document.getElementById('btnDlQrVinyl').addEventListener('click', function () {
      P.downloadQrPng(p, s);
      showToast('ดาวน์โหลด QR Code ป้ายไวนิล (PNG) เรียบร้อยแล้วค่ะ!');
    });
  }

  function renderCompareDock() {
    const dock = document.getElementById('compareDock');
    const cnt = document.getElementById('compareCount');
    const arr = C.getCompareList();
    if (cnt) cnt.textContent = arr.length;
    if (dock) dock.classList.toggle('open', arr.length > 0);
  }

  function openCompareModal() {
    const ids = C.getCompareList();
    const db = C.getDB();
    const items = ids.map(function (id) { return db.properties.find(function (p) { return p.id === id; }); }).filter(Boolean);
    const body = document.getElementById('compareModalBody');
    if (!items.length) {
      body.innerHTML = '<p>ยังไม่ได้เลือกทรัพย์สำหรับเปรียบเทียบค่ะ</p>';
      openModal('compareModal');
      return;
    }
    const rows = [
      ['รหัสประกาศ', function (p) { return '<strong>' + C.escapeHtml(p.code) + '</strong>'; }],
      ['ราคา', function (p) { return '<strong style="color:var(--brand-primary);font-size:18px;">' + C.formatPriceShort(p.price) + '</strong>'; }],
      ['ทำเล', function (p) { return 'อ.' + C.escapeHtml(p.district) + ' จ.' + C.escapeHtml(p.province); }],
      ['ขนาดที่ดิน', function (p) { return C.formatLandArea(p.rai, p.ngan, p.sqw); }],
      ['พื้นที่ใช้สอย', function (p) { return p.usableSqm ? p.usableSqm + ' ตร.ม.' : '-'; }],
      ['ห้องนอน/น้ำ/จอด', function (p) { return p.bedrooms ? (p.bedrooms + ' นอน / ' + p.bathrooms + ' น้ำ / ' + p.parking + ' จอด') : '-'; }],
      ['เอกสารสิทธิ์', function (p) { return C.escapeHtml(p.deedType || '-'); }],
      ['เงื่อนไขโอน', function (p) { return C.escapeHtml(p.transferTerm || '-'); }]
    ];
    let html = '<div style="overflow-x:auto;"><table class="spec-table"><thead><tr><th>หัวข้อ</th>' +
      items.map(function (p) { return '<th>' + C.escapeHtml(p.title.slice(0, 48)) + '</th>'; }).join('') +
      '</tr></thead><tbody>';
    rows.forEach(function (r) {
      html += '<tr><th>' + r[0] + '</th>' + items.map(function (p) { return '<td>' + r[1](p) + '</td>'; }).join('') + '</tr>';
    });
    html += '</tbody></table></div>';
    body.innerHTML = html;
    openModal('compareModal');
  }

  function jumpToLeadForm(type, prov, code) {
    if (type) document.getElementById('leadType').value = type;
    if (prov) document.getElementById('leadProvince').value = prov;
    if (code) document.getElementById('leadPropCode').value = code;
    document.getElementById('leadSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function resetAllFilters() {
    state.group = 'all';
    state.province = '';
    state.district = '';
    state.subdistrict = '';
    state.maxPrice = '';
    state.sort = 'pinned';
    state.keyword = '';
    state.quickFilter = '';
    state.favOnly = false;
    const fltProvEl = document.getElementById('fltProvince');
    if (fltProvEl) fltProvEl.value = 'สกลนคร';
    const heroDistEl = document.getElementById('heroDistrict');
    if (heroDistEl) heroDistEl.value = '';
    populateDistricts('สกลนคร');
    document.getElementById('fltMaxPrice').value = '';
    document.getElementById('fltSort').value = 'pinned';
    document.getElementById('fltKeyword').value = '';
    document.querySelectorAll('#groupTabs .tab-pill').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-group') === 'all');
    });
    focusDistrictMap('');
    renderListings();
  }

  /* ==========================================================================
   * Hero Slider
   * ========================================================================== */
  function initHeroSlider() {
    const dotsWrap = document.getElementById('heroSlideDots');
    const heroImg = document.getElementById('heroSlideImg');
    if (!dotsWrap || !heroImg) return;
    dotsWrap.innerHTML = HERO_SLIDES.map(function (_, i) {
      return '<button type="button" class="slide-dot ' + (i === 0 ? 'active' : '') + '" data-slide="' + i + '" aria-label="ภาพที่ ' + (i + 1) + '"></button>';
    }).join('');
    function setSlide(idx) {
      state.heroIdx = idx % HERO_SLIDES.length;
      heroImg.src = HERO_SLIDES[state.heroIdx];
      dotsWrap.querySelectorAll('.slide-dot').forEach(function (d, i) {
        d.classList.toggle('active', i === state.heroIdx);
      });
    }
    dotsWrap.addEventListener('click', function (ev) {
      const btn = ev.target.closest('.slide-dot');
      if (btn) setSlide(Number(btn.getAttribute('data-slide')) || 0);
    });
    setInterval(function () { setSlide(state.heroIdx + 1); }, 6500);
  }

  /* ==========================================================================
   * Bind Events & Boot
   * ========================================================================== */
  function bindEvents() {
    document.getElementById('btnMobileMenu')?.addEventListener('click', function () {
      document.getElementById('navMenu')?.classList.toggle('open');
    });
    document.getElementById('btnToggleLang')?.addEventListener('click', function () {
      state.lang = state.lang === 'th' ? 'en' : 'th';
      C.setLang(state.lang);
      applyLang();
      renderListings();
    });

    document.addEventListener('click', function (ev) {
      const scrollBtn = ev.target.closest('[data-scroll]');
      if (scrollBtn) {
        const t = document.getElementById(scrollBtn.getAttribute('data-scroll'));
        if (t) t.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById('navMenu')?.classList.remove('open');
        return;
      }
      const gj = ev.target.closest('[data-group-jump]');
      if (gj) {
        state.group = gj.getAttribute('data-group-jump');
        document.querySelectorAll('#groupTabs .tab-pill').forEach(function (b) {
          b.classList.toggle('active', b.getAttribute('data-group') === state.group);
        });
        renderListings();
        document.getElementById('listingsSection')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        document.getElementById('navMenu')?.classList.remove('open');
        return;
      }
      const ol = ev.target.closest('[data-open-lead]');
      if (ol) {
        jumpToLeadForm(ol.getAttribute('data-open-lead'), state.province || 'สกลนคร', '');
        return;
      }
      const det = ev.target.closest('[data-open-detail]');
      if (det) {
        openDetailModal(det.getAttribute('data-open-detail'));
        return;
      }
      const sh = ev.target.closest('[data-open-share]');
      if (sh) {
        openShareModal(sh.getAttribute('data-open-share'));
        return;
      }
      const fav = ev.target.closest('[data-fav]');
      if (fav) {
        ev.stopPropagation();
        C.toggleFavorite(fav.getAttribute('data-fav'));
        renderListings();
        showToast('อัปเดตรายการโปรดเรียบร้อยแล้วค่ะ ❤️');
        return;
      }
      const cmp = ev.target.closest('[data-compare]');
      if (cmp) {
        C.toggleCompare(cmp.getAttribute('data-compare'));
        renderListings();
        showToast('เพิ่ม/อัปเดตในรายการเปรียบเทียบแล้วค่ะ (เลือกได้สูงสุด 3 รายการ)');
        return;
      }
      const md = ev.target.closest('[data-map-dist], [data-footer-dist]');
      if (md) {
        const dist = md.getAttribute('data-map-dist') || md.getAttribute('data-footer-dist');
        const toggleOff = md.hasAttribute('data-map-dist') && state.district === dist;
        state.province = 'สกลนคร';
        state.district = toggleOff ? '' : dist;
        state.subdistrict = '';
        focusDistrictMap(state.district);
        const fltProvEl = document.getElementById('fltProvince');
        if (fltProvEl) fltProvEl.value = 'สกลนคร';
        populateDistricts('สกลนคร');
        const fltDistEl = document.getElementById('fltDistrict');
        if (fltDistEl) fltDistEl.value = state.district;
        if (state.district) populateSubdistricts('สกลนคร', state.district);
        renderListings();
        if (md.hasAttribute('data-footer-dist')) {
          document.getElementById('listingsSection')?.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }
      const mp = ev.target.closest('[data-map-prov], [data-footer-prov]');
      if (mp) {
        const prov = mp.getAttribute('data-map-prov') || mp.getAttribute('data-footer-prov');
        focusProvinceMap(prov);
        state.province = prov;
        const fltProvEl = document.getElementById('fltProvince');
        if (fltProvEl) fltProvEl.value = prov;
        populateDistricts(prov);
        renderListings();
        if (mp.hasAttribute('data-footer-prov')) {
          document.getElementById('listingsSection')?.scrollIntoView({ behavior: 'smooth' });
        }
        return;
      }
      const ra = ev.target.closest('[data-read-article]');
      if (ra) {
        const a = (C.getDB().articles || []).find(function (x) { return x.id === ra.getAttribute('data-read-article'); });
        if (a) {
          document.getElementById('articleModalTitle').textContent = a.title;
          document.getElementById('articleModalBody').innerHTML =
            '<div style="margin-bottom:10px;"><span class="badge badge-green">' + C.escapeHtml(a.tag) + '</span> <small style="color:var(--text-muted);margin-left:8px;">วันที่ ' + C.escapeHtml(a.date) + '</small></div>' +
            '<div style="white-space:pre-line;font-size:17px;line-height:1.75;">' + C.escapeHtml(a.body) + '</div>';
          openModal('articleModal');
        }
        return;
      }
      const cm = ev.target.closest('[data-close-modal]');
      if (cm) {
        closeModal(cm.getAttribute('data-close-modal'));
      }
    });

    document.getElementById('btnCloseLightbox')?.addEventListener('click', function () { closeModal('lightboxModal'); });
    document.getElementById('lightboxModal')?.addEventListener('click', function (ev) {
      if (ev.target.id === 'lightboxModal') closeModal('lightboxModal');
    });

    document.getElementById('btnHeroSearch')?.addEventListener('click', function () {
      state.group = document.getElementById('heroGroup').value;
      state.province = 'สกลนคร';
      state.district = document.getElementById('heroDistrict')?.value || '';
      state.subdistrict = '';
      state.maxPrice = document.getElementById('heroBudget').value;
      state.keyword = document.getElementById('heroKeyword').value.trim();
      const fltProvEl = document.getElementById('fltProvince');
      if (fltProvEl) fltProvEl.value = 'สกลนคร';
      populateDistricts('สกลนคร');
      const fltDistEl = document.getElementById('fltDistrict');
      if (fltDistEl) fltDistEl.value = state.district;
      if (state.district) populateSubdistricts('สกลนคร', state.district);
      document.getElementById('fltMaxPrice').value = state.maxPrice;
      document.getElementById('fltKeyword').value = state.keyword;
      document.querySelectorAll('#groupTabs .tab-pill').forEach(function (b) {
        b.classList.toggle('active', b.getAttribute('data-group') === state.group);
      });
      if (state.district) focusDistrictMap(state.district);
      renderListings();
      document.getElementById('listingsSection').scrollIntoView({ behavior: 'smooth', block: 'start' });
    });

    document.getElementById('groupTabs')?.addEventListener('click', function (ev) {
      const b = ev.target.closest('.tab-pill');
      if (!b) return;
      state.group = b.getAttribute('data-group');
      document.querySelectorAll('#groupTabs .tab-pill').forEach(function (x) { x.classList.remove('active'); });
      b.classList.add('active');
      renderListings();
    });

    document.getElementById('quickChipsRow')?.addEventListener('click', function (ev) {
      const c = ev.target.closest('.chip');
      if (!c) return;
      const q = c.getAttribute('data-quick');
      state.quickFilter = state.quickFilter === q ? '' : q;
      document.querySelectorAll('#quickChipsRow .chip').forEach(function (x) {
        x.classList.toggle('active', x.getAttribute('data-quick') === state.quickFilter);
      });
      renderListings();
    });

    document.getElementById('fltProvince')?.addEventListener('change', function (e) {
      state.province = e.target.value;
      state.district = '';
      state.subdistrict = '';
      populateDistricts(state.province);
      if (state.province) focusProvinceMap(state.province);
      renderListings();
    });
    document.getElementById('fltDistrict')?.addEventListener('change', function (e) {
      state.district = e.target.value;
      state.subdistrict = '';
      populateSubdistricts(state.province || 'สกลนคร', state.district);
      focusDistrictMap(state.district);
      renderListings();
    });
    document.getElementById('fltSubdistrict')?.addEventListener('change', function (e) {
      state.subdistrict = e.target.value;
      renderListings();
    });
    document.getElementById('fltMaxPrice')?.addEventListener('change', function (e) {
      state.maxPrice = e.target.value;
      renderListings();
    });
    document.getElementById('fltSort')?.addEventListener('change', function (e) {
      state.sort = e.target.value;
      renderListings();
    });
    document.getElementById('fltKeyword')?.addEventListener('input', function (e) {
      state.keyword = e.target.value.trim();
      renderListings();
    });
    document.getElementById('btnResetFilters')?.addEventListener('click', resetAllFilters);
    document.getElementById('btnToggleFavOnly')?.addEventListener('click', function () {
      state.favOnly = !state.favOnly;
      renderListings();
      showToast(state.favOnly ? 'กำลังแสดงเฉพาะรายการโปรด ❤️' : 'แสดงทรัพย์ทั้งหมดค่ะ');
    });

    document.getElementById('btnOpenCompare')?.addEventListener('click', openCompareModal);
    document.getElementById('btnClearCompare')?.addEventListener('click', function () {
      localStorage.setItem('pppropertysakon_compare_v1', '[]');
      renderListings();
    });

    // Mobile thumb bar & Hero LINE
    function triggerLineOrForm() {
      const s = C.getDB().settings;
      const url = C.buildLineContactUrl(s, 'สวัสดีครับ สนใจสอบถามบ้าน/ที่ดิน/รับสร้างบ้านจากเว็บ www.pppropertysakon.website');
      if (url) window.open(url, '_blank');
      else {
        jumpToLeadForm('callback', 'สกลนคร', '');
        showToast('กรอกฟอร์มด้านล่างได้เลย หรือแอดมินเพิ่ม LINE ID ในหน้าตั้งค่าร้านค่ะ');
      }
    }
    document.getElementById('heroLineBtn')?.addEventListener('click', triggerLineOrForm);
    document.getElementById('mobLineBtn')?.addEventListener('click', triggerLineOrForm);
    document.getElementById('mobCallBtn')?.addEventListener('click', function () {
      const s = C.getDB().settings;
      const tel = C.buildTelUrl(s.phoneMain);
      if (tel) window.location.href = tel;
      else {
        jumpToLeadForm('callback', 'สกลนคร', '');
        showToast('ยังไม่ได้ระบุเบอร์โทรในหน้าตั้งค่าร้าน กรุณากรอกฟอร์มฝากเบอร์ให้โทรกลับค่ะ');
      }
    });

    // Calculators
    ['bldAreaSqm', 'bldGrade', 'bldFloors', 'mPrice', 'mDown', 'mRate', 'mYears', 'cRai', 'cNgan', 'cSqw', 'cTotalPrice', 'tAppraised', 'tSale', 'tHeld5'].forEach(function (id) {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener('input', updateAllCalculators);
        el.addEventListener('change', updateAllCalculators);
      }
    });

    // Lead Form
    document.getElementById('publicLeadForm')?.addEventListener('submit', async function (ev) {
      ev.preventDefault();
      const db = C.getDB();
      const lead = {
        id: 'lead-' + Date.now(),
        type: document.getElementById('leadType').value,
        province: document.getElementById('leadProvince').value || 'สกลนคร',
        name: document.getElementById('leadName').value.trim(),
        phone: document.getElementById('leadPhone').value.trim(),
        propCode: document.getElementById('leadPropCode').value.trim(),
        preferredTime: document.getElementById('leadPreferredTime').value.trim(),
        message: document.getElementById('leadMessage').value.trim(),
        status: 'new',
        date: C.getTodayThaiDate(),
        isoDate: C.toIsoDate(),
        createdAt: new Date().toISOString(),
        deletedAt: null
      };
      db.leads.unshift(lead);
      C.appendAudit(db, 'Customer', 'NEW_LEAD', lead.name, lead.type + ' (' + lead.province + ')');
      await C.saveDB(db, { webhookEvent: 'new_lead', payload: lead });
      ev.target.reset();
      showToast('✅ ส่งข้อมูลสำเร็จแล้วค่ะ! บันทึกเข้าหลังบ้านเรียบร้อย ทีมงานจะติดต่อกลับโดยเร็วที่สุด');
    });
  }

  async function boot() {
    renderBrandAndSettings();
    applyLang();
    renderBuilderSpecs();
    renderListings();
    renderArticles();
    updateAllCalculators();
    initHeroSlider();
    bindEvents();

    // ซิงก์ข้อมูลจากเซิร์ฟเวอร์ / แท็บอื่นแบบเรียลไทม์
    C.subscribe(function () {
      renderBrandAndSettings();
      renderListings();
      renderArticles();
    });
    await C.initSync();

    // รองรับเปิดลิงก์ตรงจาก QR Code / แชร์โซเชียล ?code=PP-SKN-2569-001
    try {
      const params = new URLSearchParams(location.search);
      const code = params.get('code');
      if (code) {
        const found = (C.getDB().properties || []).find(function (p) { return p.code === code || p.id === code; });
        if (found) openDetailModal(found.id);
      }
    } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', boot);
})();
