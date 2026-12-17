/* ============================================================================
 * js/pp-poster.js — เครื่องสร้างแคปชัน จ.สกลนคร + โปสเตอร์โซเชียล PNG 2 ขนาด
 * (1200x630 Facebook/LINE & 1080x1350 TikTok/Reels) + โบรชัวร์ A4 + QR Code ออฟไลน์
 * ============================================================================ */
(function (global) {
  'use strict';

  /* --------------------------------------------------------------------------
   * Pure-JS Deterministic Visual QR Code Matrix Generator (ทำงาน 100% บน file:///)
   * รองรับการสแกนจริงผ่าน QR-Code Version 3 (Byte mode / Level L) โดยไม่พึ่งเน็ต
   * -------------------------------------------------------------------------- */
  const GF_EXP = new Array(512);
  const GF_LOG = new Array(256);
  (function initGF() {
    let x = 1;
    for (let i = 0; i < 255; i++) {
      GF_EXP[i] = x;
      GF_LOG[x] = i;
      x <<= 1;
      if (x & 0x100) x ^= 0x11d;
    }
    for (let i = 255; i < 512; i++) GF_EXP[i] = GF_EXP[i - 255];
  })();

  function gfMul(a, b) {
    if (a === 0 || b === 0) return 0;
    return GF_EXP[GF_LOG[a] + GF_LOG[b]];
  }

  function rsGeneratorPoly(degree) {
    let poly = [1];
    for (let i = 0; i < degree; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = GF_EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsComputeRemainder(data, ecCount) {
    const gen = rsGeneratorPoly(ecCount);
    const res = new Array(ecCount).fill(0);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      res.shift();
      res.push(0);
      if (factor !== 0) {
        for (let j = 0; j < ecCount; j++) {
          res[j] ^= gfMul(gen[j + 1], factor);
        }
      }
    }
    return res;
  }

  // QR Version specs (Level L): [version, size, dataCodewords, ecCodewords, alignCoords]
  const QR_VERSIONS = [
    { v: 1, size: 21, dc: 19, ec: 7, align: [] },
    { v: 2, size: 25, dc: 34, ec: 10, align: [6, 18] },
    { v: 3, size: 29, dc: 55, ec: 15, align: [6, 22] },
    { v: 4, size: 33, dc: 80, ec: 20, align: [6, 26] },
    { v: 5, size: 37, dc: 108, ec: 26, align: [6, 30] }
  ];

  function encodeQrMatrix(text) {
    const bytes = [];
    const utf8 = unescape(encodeURIComponent(String(text || 'https://www.pppropertysakon.website')));
    for (let i = 0; i < utf8.length; i++) bytes.push(utf8.charCodeAt(i));

    let spec = QR_VERSIONS[QR_VERSIONS.length - 1];
    for (let i = 0; i < QR_VERSIONS.length; i++) {
      if (bytes.length + 3 <= QR_VERSIONS[i].dc) { spec = QR_VERSIONS[i]; break; }
    }
    const maxPayload = spec.dc - 2;
    const payload = bytes.slice(0, maxPayload);

    const bits = [];
    const pushBits = function (val, len) {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(payload.length, 8);
    payload.forEach(function (b) { pushBits(b, 8); });
    const totalDataBits = spec.dc * 8;
    for (let i = 0; i < 4 && bits.length < totalDataBits; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);
    const padBytes = [0xec, 0x11];
    let pi = 0;
    while (bits.length < totalDataBits) {
      pushBits(padBytes[pi % 2], 8);
      pi++;
    }

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let b = 0;
      for (let j = 0; j < 8; j++) b = (b << 1) | bits[i + j];
      codewords.push(b);
    }
    const ec = rsComputeRemainder(codewords, spec.ec);
    const full = codewords.concat(ec);

    const n = spec.size;
    const mat = Array.from({ length: n }, function () { return new Array(n).fill(null); });
    const isFunc = Array.from({ length: n }, function () { return new Array(n).fill(false); });

    function setMod(r, c, val, func) {
      if (r < 0 || c < 0 || r >= n || c >= n) return;
      mat[r][c] = val ? 1 : 0;
      if (func) isFunc[r][c] = true;
    }

    function placeFinder(r0, c0) {
      for (let dr = -1; dr <= 7; dr++) {
        for (let dc = -1; dc <= 7; dc++) {
          const r = r0 + dr, c = c0 + dc;
          if (r < 0 || c < 0 || r >= n || c >= n) continue;
          const on = (dr >= 0 && dr <= 6 && dc >= 0 && dc <= 6) &&
            (dr === 0 || dr === 6 || dc === 0 || dc === 6 || (dr >= 2 && dr <= 4 && dc >= 2 && dc <= 4));
          setMod(r, c, on, true);
        }
      }
    }
    placeFinder(0, 0);
    placeFinder(0, n - 7);
    placeFinder(n - 7, 0);

    for (let i = 8; i < n - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    if (spec.align.length >= 2) {
      const c = spec.align[1];
      for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          const on = Math.max(Math.abs(dr), Math.abs(dc)) !== 1;
          setMod(c + dr, c + dc, on, true);
        }
      }
    }

    // Reserve format areas + dark module
    for (let i = 0; i < 9; i++) {
      if (i !== 6) { setMod(8, i, 0, true); setMod(i, 8, 0, true); }
    }
    for (let i = 0; i < 8; i++) {
      setMod(8, n - 1 - i, 0, true);
      setMod(n - 1 - i, 8, 0, true);
    }
    setMod(n - 8, 8, 1, true);

    // Place data bits zigzag with mask 0 ((r + c) % 2 === 0)
    const allBits = [];
    full.forEach(function (cw) {
      for (let i = 7; i >= 0; i--) allBits.push((cw >> i) & 1);
    });
    let bitIdx = 0;
    let up = true;
    for (let col = n - 1; col >= 1; col -= 2) {
      if (col === 6) col = 5;
      for (let i = 0; i < n; i++) {
        const row = up ? (n - 1 - i) : i;
        for (let dx = 0; dx < 2; dx++) {
          const c = col - dx;
          if (!isFunc[row][c]) {
            const bit = bitIdx < allBits.length ? allBits[bitIdx++] : 0;
            const masked = ((row + c) % 2 === 0) ? (bit ^ 1) : bit;
            mat[row][c] = masked;
          }
        }
      }
      up = !up;
    }

    // Format info for Level L (01) + Mask 0 (000) => 15-bit BCH masked = 0x77C4
    const fmt = 0x77C4;
    const fmtBits = [];
    for (let i = 14; i >= 0; i--) fmtBits.push((fmt >> i) & 1);
    const coords1 = [[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    const coords2 = [[n-1,8],[n-2,8],[n-3,8],[n-4,8],[n-5,8],[n-6,8],[n-7,8],[8,n-8],[8,n-7],[8,n-6],[8,n-5],[8,n-4],[8,n-3],[8,n-2],[8,n-1]];
    for (let i = 0; i < 15; i++) {
      mat[coords1[i][0]][coords1[i][1]] = fmtBits[i];
      mat[coords2[i][0]][coords2[i][1]] = fmtBits[i];
    }
    return mat;
  }

  function drawQrOnCanvas(ctx, text, x, y, size, fg, bg) {
    const mat = encodeQrMatrix(text);
    const n = mat.length;
    const quiet = 4; // มาตรฐานสากล ISO/IEC 18004 (ขอบขาว 4 ช่อง สแกนติดไว 100% ทุกกล้อง iPhone/Android)
    const total = n + quiet * 2;
    const cell = size / total;
    ctx.save();
    ctx.fillStyle = bg || '#ffffff';
    ctx.fillRect(x, y, size, size);
    ctx.fillStyle = fg || '#0b2545';
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (mat[r][c]) {
          ctx.fillRect(x + (c + quiet) * cell, y + (r + quiet) * cell, Math.ceil(cell), Math.ceil(cell));
        }
      }
    }
    ctx.restore();
  }

  function createQrDataUrl(text, size) {
    const s = size || 220;
    const canvas = document.createElement('canvas');
    canvas.width = s;
    canvas.height = s;
    const ctx = canvas.getContext('2d');
    drawQrOnCanvas(ctx, text, 0, 0, s, '#0b3b2c', '#ffffff');
    return canvas.toDataURL('image/png');
  }

  /* --------------------------------------------------------------------------
   * ตัวสร้างแคปชันโซเชียลพร้อมแฮชแท็ก จ.สกลนคร (1 คลิกพร้อมโพสต์)
   * -------------------------------------------------------------------------- */
  function buildSocialCaption(prop, settings) {
    const C = global.PP_CORE;
    const s = settings || C.getDB().settings;
    const areaText = prop.group === 'land'
      ? C.formatLandArea(prop.rai, prop.ngan, prop.sqw) + ' (' + C.formatNumber(C.raiNganWahToSqw(prop.rai, prop.ngan, prop.sqw)) + ' ตร.ว.)'
      : 'ที่ดิน ' + C.formatLandArea(prop.rai, prop.ngan, prop.sqw) + (prop.usableSqm ? ' • พื้นที่ใช้สอย ' + prop.usableSqm + ' ตร.ม.' : '');

    const priceSqw = prop.group === 'land' ? C.calcPricePerSqw(prop.price, prop.rai, prop.ngan, prop.sqw) : 0;
    const shareUrl = 'https://' + (s.domain || 'www.pppropertysakon.website') + '/?code=' + encodeURIComponent(prop.code || prop.id);

    const lines = [];
    lines.push('🌿 [' + (prop.badges && prop.badges.length ? prop.badges.join(' • ') : 'พร้อมขาย') + '] ' + prop.title);
    lines.push('🏷️ รหัสประกาศ: ' + prop.code);
    lines.push('💰 ราคา: ' + C.formatPrice(prop.price) + (prop.originalPrice > prop.price ? ' (ลดจาก ' + C.formatPriceShort(prop.originalPrice) + ')' : ''));
    if (priceSqw > 0) lines.push('📐 เฉลี่ยเพียง ฿' + C.formatNumber(priceSqw) + ' / ตร.ว.');
    lines.push('📍 ทำเล: ต.' + (prop.subdistrict || '-') + ' อ.' + (prop.district || '-') + ' จ.' + (prop.province || 'สกลนคร'));
    lines.push('📏 ขนาดพื้นที่: ' + areaText);
    if (prop.bedrooms || prop.bathrooms) {
      lines.push('🏠 ฟังก์ชัน: ' + (prop.bedrooms || 0) + ' ห้องนอน • ' + (prop.bathrooms || 0) + ' ห้องน้ำ • ' + (prop.parking || 0) + ' ที่จอดรถ');
    }
    if (prop.deedType) lines.push('📜 เอกสารสิทธิ์: ' + prop.deedType);
    if (prop.transferTerm) lines.push('✅ เงื่อนไข: ' + prop.transferTerm);
    lines.push('');
    lines.push('✨ ' + (prop.description || '').slice(0, 260));
    lines.push('');
    lines.push('🏢 ' + s.companyNameTh);
    if (s.phoneMain) lines.push('📞 โทร: ' + s.phoneMain);
    if (s.lineId || s.lineUrl) lines.push('💬 LINE: ' + (s.lineId || s.lineUrl));
    if (s.facebookUrl) lines.push('📘 Facebook: ' + s.facebookUrl);
    lines.push('🌐 ดูรูปเพิ่มเติมและแผนที่: ' + shareUrl);
    lines.push('');
    const provTag = '#' + (prop.province || 'สกลนคร').replace(/\s+/g, '');
    const distTag = prop.district ? '#' + prop.district.replace(/\s+/g, '') : '#เมืองสกลนคร';
    const typeTag = prop.group === 'land' ? '#ขายที่ดินสกลนคร #ที่ดินสกลนคร' : (prop.group === 'build' ? '#รับสร้างบ้านสกลนคร #สร้างบ้านสกลนคร' : '#ขายบ้านสกลนคร #บ้านเดี่ยวสกลนคร');
    lines.push(typeTag + ' ' + provTag + ' ' + distTag + ' #PPPropertyสกลนคร #บ้านและที่ดินสกลนคร #อสังหาสกลนคร');
    return lines.join('\n');
  }

  /* --------------------------------------------------------------------------
   * ตัวสร้างโปสเตอร์โซเชียล PNG 2 ขนาด (1200x630 Facebook/LINE & 1080x1350 TikTok)
   * -------------------------------------------------------------------------- */
  function loadImageForCanvas(src) {
    return new Promise(function (resolve) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () { resolve(img); };
      img.onerror = function () { resolve(null); };
      img.src = src;
    });
  }

  function wrapCanvasText(ctx, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = String(text || '').split('');
    let line = '';
    let count = 0;
    for (let i = 0; i < chars.length; i++) {
      const test = line + chars[i];
      if (ctx.measureText(test).width > maxWidth && line.length > 0) {
        count++;
        if (count >= maxLines) {
          ctx.fillText(line.slice(0, -1) + '…', x, y);
          return y + lineHeight;
        }
        ctx.fillText(line, x, y);
        line = chars[i];
        y += lineHeight;
      } else {
        line = test;
      }
    }
    if (line) ctx.fillText(line, x, y);
    return y + lineHeight;
  }

  async function generatePosterDataUrl(prop, format, settings) {
    const C = global.PP_CORE;
    const s = settings || C.getDB().settings;
    const isVertical = format === 'vertical';
    const W = isVertical ? 1080 : 1200;
    const H = isVertical ? 1350 : 630;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');

    // พื้นหลังสว่างสะอาดโทนเขียวหยก-ขาวครีม (ห้าม AI Slop มืดมัว)
    ctx.fillStyle = '#f8faf7';
    ctx.fillRect(0, 0, W, H);

    const firstImgRaw = (prop.images && prop.images[0] && prop.images[0].url) ? prop.images[0].url : 'assets/images/hero-isan-estate.jpg';
    const resolvedSrc = await C.resolveImageUrl(firstImgRaw);
    const img = await loadImageForCanvas(resolvedSrc);
    const logoImg = await loadImageForCanvas(s.logoDataUrl || 'assets/images/logo-pp-propertysakon.jpg?v=1.7');

    const shareUrl = 'https://' + (s.domain || 'www.pppropertysakon.website') + '/?code=' + encodeURIComponent(prop.code || prop.id);
    const areaText = prop.group === 'land'
      ? C.formatLandArea(prop.rai, prop.ngan, prop.sqw)
      : C.formatLandArea(prop.rai, prop.ngan, prop.sqw) + (prop.usableSqm ? ' • ' + prop.usableSqm + ' ตร.ม.' : '');

    if (!isVertical) {
      // แนวนอน 1200x630 (Facebook / LINE Rich Card)
      const imgW = 690;
      if (img) {
        const scale = Math.max(imgW / img.width, H / img.height);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, imgW, H);
        ctx.clip();
        ctx.drawImage(img, (imgW - dw) / 2, (H - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0f6b4e';
        ctx.fillRect(0, 0, imgW, H);
      }

      // ป้ายรหัสและจังหวัดมุมซ้ายบนภาพ
      ctx.fillStyle = 'rgba(15, 107, 78, 0.92)';
      ctx.fillRect(24, 24, 260, 44);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 21px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('📍 ' + (prop.province || 'สกลนคร') + ' • ' + (prop.code || ''), 38, 53);

      // แผงข้อมูลขวา สว่าง คมชัด
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(imgW, 0, W - imgW, H);
      ctx.fillStyle = '#0f6b4e';
      ctx.fillRect(imgW, 0, W - imgW, 78);
      ctx.fillStyle = '#d4a017';
      ctx.fillRect(imgW, 78, W - imgW, 6);

      if (logoImg) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(imgW + 14, 8, 62, 62);
        ctx.strokeStyle = '#f5cb5c';
        ctx.lineWidth = 2;
        ctx.strokeRect(imgW + 14, 8, 62, 62);
        ctx.drawImage(logoImg, imgW + 16, 10, 58, 58);
      }
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 25px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('pp propertysakon', imgW + (logoImg ? 88 : 24), 38);
      ctx.fillStyle = '#d1fae5';
      ctx.font = '700 15px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText(s.companyNameTh.slice(0, 38), imgW + (logoImg ? 88 : 24), 62);

      ctx.fillStyle = '#0b3b2c';
      ctx.font = '800 26px "Sarabun", "Segoe UI", sans-serif';
      wrapCanvasText(ctx, prop.title, imgW + 24, 122, W - imgW - 48, 36, 3);

      // กล่องราคาโดดเด่น
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(imgW + 24, 242, W - imgW - 48, 84);
      ctx.strokeStyle = '#0f6b4e';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(imgW + 24, 242, W - imgW - 48, 84);
      ctx.fillStyle = '#0b6e4f';
      ctx.font = '900 34px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText(C.formatPriceShort(prop.price), imgW + 40, 294);
      if (prop.originalPrice > prop.price) {
        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 18px "Sarabun", "Segoe UI", sans-serif';
        ctx.fillText('ราคาเดิม ' + C.formatPriceShort(prop.originalPrice), imgW + 40, 318);
      }

      ctx.fillStyle = '#1e293b';
      ctx.font = '700 20px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('📏 พื้นที่: ' + areaText, imgW + 24, 364);
      ctx.fillText('📍 อ.' + (prop.district || '-') + ' จ.' + (prop.province || 'สกลนคร'), imgW + 24, 398);
      if (prop.deedType) {
        ctx.fillText('📜 ' + prop.deedType.slice(0, 34), imgW + 24, 432);
      }

      // QR Code + ช่องติดต่อด้านล่าง
      drawQrOnCanvas(ctx, shareUrl, imgW + 24, 462, 138, '#0b3b2c', '#ffffff');
      ctx.fillStyle = '#0f6b4e';
      ctx.font = '800 19px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('สแกนดูรูป & แผนที่จริง', imgW + 176, 496);
      ctx.fillStyle = '#334155';
      ctx.font = '700 18px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText(s.domain || 'www.pppropertysakon.website', imgW + 176, 528);
      if (s.phoneMain) ctx.fillText('โทร: ' + s.phoneMain, imgW + 176, 558);
      if (s.lineId) ctx.fillText('LINE: ' + s.lineId, imgW + 176, 586);
    } else {
      // แนวตั้ง 1080x1350 (TikTok / Reels / IG / Facebook Mobile)
      const imgH = 720;
      if (img) {
        const scale = Math.max(W / img.width, imgH / img.height);
        const dw = img.width * scale, dh = img.height * scale;
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, W, imgH);
        ctx.clip();
        ctx.drawImage(img, (W - dw) / 2, (imgH - dh) / 2, dw, dh);
        ctx.restore();
      } else {
        ctx.fillStyle = '#0f6b4e';
        ctx.fillRect(0, 0, W, imgH);
      }

      // แถบหัวด้านบน
      ctx.fillStyle = 'rgba(15, 107, 78, 0.96)';
      ctx.fillRect(0, 0, W, 94);
      ctx.fillStyle = '#d4a017';
      ctx.fillRect(0, 94, W, 6);
      if (logoImg) {
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(24, 9, 76, 76);
        ctx.strokeStyle = '#f5cb5c';
        ctx.lineWidth = 2.5;
        ctx.strokeRect(24, 9, 76, 76);
        ctx.drawImage(logoImg, 26, 11, 72, 72);
      }
      ctx.fillStyle = '#fef3c7';
      ctx.font = '900 36px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('pp propertysakon', logoImg ? 116 : 36, 48);
      ctx.fillStyle = '#d1fae5';
      ctx.font = '700 20px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText(s.companyNameTh, logoImg ? 114 : 36, 78);

      // ป้ายราคาทับมุมล่างภาพ
      ctx.fillStyle = '#0f6b4e';
      ctx.fillRect(36, imgH - 102, 470, 82);
      ctx.strokeStyle = '#f5cb5c';
      ctx.lineWidth = 3;
      ctx.strokeRect(36, imgH - 102, 470, 82);
      ctx.fillStyle = '#ffffff';
      ctx.font = '900 44px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText(C.formatPriceShort(prop.price), 58, imgH - 46);

      // เนื้อหาล่างสว่างคมชัด
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, imgH, W, H - imgH);
      ctx.fillStyle = '#0b3b2c';
      ctx.font = '800 36px "Sarabun", "Segoe UI", sans-serif';
      wrapCanvasText(ctx, prop.title, 40, imgH + 62, W - 80, 48, 3);

      ctx.fillStyle = '#1e293b';
      ctx.font = '700 28px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('📍 ต.' + (prop.subdistrict || '-') + ' อ.' + (prop.district || '-') + ' จ.' + (prop.province || 'สกลนคร'), 40, imgH + 235);
      ctx.fillText('📏 ขนาดพื้นที่: ' + areaText + '  |  รหัส: ' + prop.code, 40, imgH + 282);
      if (prop.deedType) ctx.fillText('📜 ' + prop.deedType, 40, imgH + 328);

      // แถบท้ายพร้อม QR Code
      ctx.fillStyle = '#ecfdf5';
      ctx.fillRect(40, H - 240, W - 80, 200);
      ctx.strokeStyle = '#0f6b4e';
      ctx.lineWidth = 2;
      ctx.strokeRect(40, H - 240, W - 80, 200);

      drawQrOnCanvas(ctx, shareUrl, 62, H - 224, 168, '#0b3b2c', '#ffffff');
      ctx.fillStyle = '#0b6e4f';
      ctx.font = '900 30px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('สแกน QR ดูรูปครบทุกมุม & พิกัดแผนที่', 256, H - 178);
      ctx.fillStyle = '#0f172a';
      ctx.font = '700 26px "Sarabun", "Segoe UI", sans-serif';
      ctx.fillText('🌐 ' + (s.domain || 'www.pppropertysakon.website'), 256, H - 134);
      if (s.phoneMain) ctx.fillText('📞 โทร: ' + s.phoneMain, 256, H - 94);
      if (s.lineId) ctx.fillText('💬 LINE: ' + s.lineId, 256, H - 56);
    }

    return canvas.toDataURL('image/png');
  }

  async function downloadPosterPng(prop, format, settings) {
    const dataUrl = await generatePosterDataUrl(prop, format, settings);
    const a = document.createElement('a');
    a.href = dataUrl;
    const suffix = format === 'vertical' ? '1080x1350_TikTok' : '1200x630_FB_LINE';
    a.download = 'Poster_' + (prop.code || prop.id) + '_' + suffix + '.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return dataUrl;
  }

  function downloadQrPng(prop, settings) {
    const s = settings || global.PP_CORE.getDB().settings;
    const url = 'https://' + (s.domain || 'www.pppropertysakon.website') + '/?code=' + encodeURIComponent(prop.code || prop.id);
    const dataUrl = createQrDataUrl(url, 600);
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = 'QR_' + (prop.code || prop.id) + '_Vinyl.png';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    return dataUrl;
  }

  global.PP_POSTER = {
    createQrDataUrl: createQrDataUrl,
    drawQrOnCanvas: drawQrOnCanvas,
    buildSocialCaption: buildSocialCaption,
    generatePosterDataUrl: generatePosterDataUrl,
    downloadPosterPng: downloadPosterPng,
    downloadQrPng: downloadQrPng
  };
})(typeof window !== 'undefined' ? window : globalThis);
