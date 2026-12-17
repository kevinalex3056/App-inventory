import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";
import { isBsAcc } from "./ledger.js";
import { getReceiptConfig, openReceiptConfigModal, DEFAULT_RC_TERMS } from "./receipt-config.js";

let _rcSale = null, _rcDays = 30, _rcShowPay = true, _rcNote = "", _rcBlob = null, _rcUrl = "", _rcEsc = null, _rcClosing = false;
let _rcLogoImg = null, _rcLogoSrc = "";
const _f = (n, d = 2) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const _esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const _fmtD = (d) => { const s = String(d || "").slice(0, 10); const m = s.match(/^(\d{4})-(\d{2})-(\d{2})$/); return m ? `${m[3]}/${m[2]}/${m[1]}` : (s || "—"); };
const _waNum = (r) => { const d = String(r || "").replace(/\D/g, ""); if (!d) return ""; if (d.startsWith("0058")) return d.slice(2); if (d.startsWith("0")) return "58" + d.slice(1); if (d.startsWith("58")) return d; return (d.length === 10 && d.startsWith("4")) ? "58" + d : d; };
const _accLbl = (a) => ({ usd: "Efectivo USD", usdt: "USDT", zinli: "Zinli", mercantil: "Mercantil (Bs)", bdv: "BDV (Bs)", bs_cash: "Bs Efectivo", cop: "COP" }[a] || String(a || "").toUpperCase());
const _savedW = (h) => {
  if (h.warrantyDays !== null && h.warrantyDays !== undefined && h.warrantyDays !== "" && Number.isFinite(Number(h.warrantyDays))) return Number(h.warrantyDays);
  const d = Number(getReceiptConfig().defaultWarrantyDays);
  return Number.isFinite(d) ? d : 30;
};
function _ensureLogo(src) {
  if (!src) { _rcLogoImg = null; _rcLogoSrc = ""; return null; }
  if (src === _rcLogoSrc) return _rcLogoImg?.complete && _rcLogoImg.naturalWidth > 0 ? _rcLogoImg : null;
  _rcLogoSrc = src; const img = new Image();
  img.onload = () => { if (_rcSale && _rcLogoSrc === src) _updatePreview(); };
  img.onerror = () => { if (_rcLogoSrc === src) _rcLogoImg = null; };
  img.src = src; _rcLogoImg = img;
  return img.complete && img.naturalWidth > 0 ? img : null;
}
function _injectRcCss() {
  if (document.getElementById("nexoRcCss")) return;
  const st = document.createElement("style"); st.id = "nexoRcCss";
  st.textContent = `
    #nexoRcModal{z-index:10020!important}
    #nexoRcSheet{max-width:480px!important;width:100%!important;box-sizing:border-box!important}
    #nexoRcSheet *{box-sizing:border-box}
    #nexoRcSheet .nexo-sheet-icbtn{flex:0 0 32px!important;width:32px!important;height:32px!important;border-radius:50%!important;padding:0!important;display:grid!important;place-items:center!important}
    #nexoRcBody{display:flex!important;flex-direction:column!important;gap:10px;overflow-y:auto;overflow-x:hidden}
    .rc-prev{flex:0 0 auto;background:#0b1120;border:1px solid rgba(255,255,255,.1);border-radius:14px;padding:10px;display:flex;justify-content:center}
    .rc-prev img{width:100%;max-width:340px;height:auto;border-radius:10px;display:block;box-shadow:0 10px 26px rgba(0,0,0,.45)}
    .rc-box{flex:0 0 auto;background:rgba(19,27,44,.9);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}
    .rc-in{color-scheme:dark;width:100%;height:34px;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.12);border-radius:9px;color:#f8fafc;font-size:12px;padding:0 10px}
    .rc-grid{flex:0 0 auto;display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px}
    .rc-btn{height:36px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#f8fafc;border-radius:10px;font-size:11.5px;font-weight:700;cursor:pointer}
    .rc-btn.pri{background:#2563eb;border-color:transparent}.rc-btn.wa{background:#059669;border-color:transparent}
    .rc-btn.sm{height:28px;font-size:10.5px;padding:0 10px;border-radius:8px;width:auto}
  `;
  document.head.appendChild(st);
}
function _wrap(ctx, txt, maxW) {
  const words = String(txt || "").split(/\s+/), lines = []; let cur = "";
  for (const w of words) {
    const t = cur ? cur + " " + w : w;
    if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines.length ? lines : [""];
}
function _findLinks(h) {
  const movs = state.movs || [];
  const mv = movs.find((m) => !m.reversed && m.saleId && String(m.saleId) === String(h.id) && m.eventType === "venta")
    || movs.find((m) => !m.reversed && m.cat === "Venta" && h.imei && h.imei !== "N/A" && m.imei === h.imei);
  const ti = movs.find((m) => !m.reversed && m.saleId && String(m.saleId) === String(h.id) && m.eventType === "trade_in");
  return { mv, ti };
}

function _buildCanvas(h) {
  const cfg = getReceiptConfig(), logo = _ensureLogo(cfg.logoDataUrl);
  const snap = h.snapshot || {}, { mv, ti } = _findLinks(h);
  const biz = (state.settings?.businessName || "NEXUS STORE PRO").toUpperCase();
  const folio = "NX-" + String(h.id || "000000").slice(-6).toUpperCase();
  const ig = cfg.instagram ? (cfg.instagram.startsWith("@") ? cfg.instagram : "@" + cfg.instagram) : "";
  const metaParts = [cfg.rif, cfg.phone, ig].filter(Boolean);
  const metaStr = metaParts.join(" · "), addrStr = cfg.address || "";
  const cap = snap.capacity ? ` (${snap.capacity})` : "", rawBat = snap.bat ?? h.bat;
  const rows = [["Cliente", h.client || "Cliente General", false, "#0F172A"], ["Producto", (h.name || "Equipo / Accesorio") + cap, true, "#0F172A"]];
  if (h.type !== "acc" && h.imei && h.imei !== "N/A" && !/por\s*confirmar/i.test(h.imei)) rows.push(["IMEI / S/N", String(h.imei), false, "#0F172A"]);
  if (h.type !== "acc" && rawBat != null && rawBat !== "") rows.push(["Batería", `${rawBat}%`, false, "#0F172A"]);
  if (Array.isArray(snap.checklist) && snap.checklist.length) rows.push(["Detalles", snap.checklist.join(" · "), false, "#334155"]);
  rows.push(["Fecha de venta", _fmtD(h.date), false, "#0F172A"], ["Total pagado", `$${_f(h.sell)}`, true, "#059669"]);
  const payLines = [];
  if (_rcShowPay && mv) {
    payLines.push(`Cuenta: ${_accLbl(mv.acc)}`);
    const nat = Math.abs(Number(mv.nativeAmt ?? mv.bsAmt ?? 0));
    if (isBsAcc(mv.acc) && nat > 0) payLines.push(`Monto en Bs: Bs ${_f(nat)}${mv.rateUsed ? ` (Tasa ${_f(mv.rateUsed)}${mv.bsRateType ? " " + mv.bsRateType.toUpperCase() : ""})` : ""}`);
    else if (mv.acc === "cop" && nat > 0) payLines.push(`Monto en COP: ${_f(nat, 0)} COP${mv.rateUsed ? ` (Tasa ${_f(mv.rateUsed)})` : ""}`);
  }
  if (_rcShowPay && ti) payLines.push(`Permuta recibida: ${ti.desc || "Equipo"} (Ref. $${_f(ti.usdEquiv || ti.amt)})`);

  const endDt = _rcDays > 0 && h.date ? _fmtD(new Date(new Date(h.date).getTime() + _rcDays * 86400000).toISOString()) : "";
  const tmp = document.createElement("canvas").getContext("2d");
  tmp.font = "600 14px Inter, system-ui, sans-serif";
  const measured = rows.map(([l, v, b, c]) => ({ l, b, c, lines: _wrap(tmp, v, 310) }));
  const rowsH = measured.reduce((s, r) => s + Math.max(44, 24 + r.lines.length * 18), 0);
  tmp.font = "12px Inter, system-ui, sans-serif";
  const noteLines = _rcNote.trim() ? _wrap(tmp, _rcNote.trim(), 448) : [];
  tmp.font = "11px Inter, system-ui, sans-serif";
  const wLines = _rcDays > 0 ? _wrap(tmp, cfg.warrantyTerms || DEFAULT_RC_TERMS, 452) : ["Revisado y conforme al momento de la entrega."];
  const hdrH = 114 + (metaStr ? 16 : 0) + (addrStr ? 15 : 0);
  const payH = payLines.length ? 30 + payLines.length * 18 + 12 : 0;
  const noteH = noteLines.length ? 30 + noteLines.length * 17 + 12 : 0;
  const wBoxH = 56 + wLines.length * 16;
  const H = 28 + hdrH + 38 + rowsH + payH + noteH + wBoxH + 64;

  const canvas = document.createElement("canvas"), sc = 2;
  canvas.width = 600 * sc; canvas.height = H * sc;
  const ctx = canvas.getContext("2d"); ctx.scale(sc, sc);
  ctx.fillStyle = "#F1F5F9"; ctx.fillRect(0, 0, 600, H);
  ctx.fillStyle = "#FFFFFF"; ctx.shadowColor = "rgba(15,23,42,.1)"; ctx.shadowBlur = 22; ctx.shadowOffsetY = 8;
  ctx.beginPath(); ctx.roundRect(32, 28, 536, H - 56, 20); ctx.fill();
  ctx.shadowBlur = 0; ctx.shadowOffsetY = 0;
  ctx.fillStyle = "#0F172A"; ctx.beginPath(); ctx.roundRect(32, 28, 536, hdrH, [20, 20, 0, 0]); ctx.fill();

  let tx = 56;
  if (logo) {
    ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.beginPath(); ctx.roundRect(54, 48, 56, 56, 12); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.roundRect(54, 48, 56, 56, 12); ctx.clip();
    const scL = Math.min(52 / logo.naturalWidth, 52 / logo.naturalHeight);
    const lw = logo.naturalWidth * scL, lh = logo.naturalHeight * scL;
    ctx.drawImage(logo, 54 + (56 - lw) / 2, 48 + (56 - lh) / 2, lw, lh);
    ctx.restore(); tx = 124;
  }
  const maxBizW = 420 - tx;
  ctx.fillStyle = "#FFFFFF"; ctx.font = "bold 19px Inter, system-ui, sans-serif"; ctx.fillText(biz, tx, 69, maxBizW);
  ctx.fillStyle = "#94A3B8"; ctx.font = "11px Inter, system-ui, sans-serif"; ctx.fillText("NOTA DE ENTREGA & GARANTÍA", tx, 90);
  ctx.fillStyle = "#64748B"; ctx.font = "10.5px Inter, system-ui, sans-serif"; ctx.fillText(`Folio: ${folio}`, tx, 108);
  let my = 125;
  if (metaStr) { ctx.fillStyle = "#CBD5E1"; ctx.font = "10.5px Inter, system-ui, sans-serif"; ctx.fillText(metaStr, 56, my, 488); my += 15; }
  if (addrStr) { ctx.fillStyle = "#94A3B8"; ctx.font = "10px Inter, system-ui, sans-serif"; ctx.fillText(addrStr, 56, my, 488); }
  ctx.fillStyle = "rgba(16,185,129,.18)"; ctx.beginPath(); ctx.roundRect(430, 56, 114, 28, 14); ctx.fill();
  ctx.fillStyle = "#34D399"; ctx.font = "bold 11px Inter, system-ui, sans-serif"; ctx.textAlign = "center"; ctx.fillText("VERIFICADO", 487, 74); ctx.textAlign = "left";

  let y = 28 + hdrH + 34;
  for (const r of measured) {
    ctx.fillStyle = "#64748B"; ctx.font = "bold 11px Inter, system-ui, sans-serif"; ctx.fillText(r.l.toUpperCase(), 56, y);
    ctx.fillStyle = r.c; ctx.font = `${r.b ? "bold" : "600"} 14px Inter, system-ui, sans-serif`; ctx.textAlign = "right";
    r.lines.forEach((ln, idx) => ctx.fillText(ln, 544, y + idx * 18));
    ctx.textAlign = "left";
    const step = Math.max(44, 24 + r.lines.length * 18);
    ctx.strokeStyle = "#E2E8F0"; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(56, y + step - 20); ctx.lineTo(544, y + step - 20); ctx.stroke();
    y += step;
  }
  if (payLines.length) {
    const bh = 28 + payLines.length * 18;
    ctx.fillStyle = "#EFF6FF"; ctx.beginPath(); ctx.roundRect(56, y, 488, bh, 11); ctx.fill();
    ctx.fillStyle = "#1D4ED8"; ctx.font = "bold 10.5px Inter, system-ui, sans-serif"; ctx.fillText("DETALLE DE PAGO", 72, y + 18);
    ctx.fillStyle = "#1E293B"; ctx.font = "12px Inter, system-ui, sans-serif";
    payLines.forEach((ln, idx) => ctx.fillText(ln, 72, y + 36 + idx * 18));
    y += bh + 12;
  }
  if (noteLines.length) {
    const nh = 28 + noteLines.length * 17;
    ctx.fillStyle = "#FFFBEB"; ctx.beginPath(); ctx.roundRect(56, y, 488, nh, 11); ctx.fill();
    ctx.fillStyle = "#B45309"; ctx.font = "bold 10.5px Inter, system-ui, sans-serif"; ctx.fillText("OBSERVACIONES", 72, y + 18);
    ctx.fillStyle = "#334155"; ctx.font = "12px Inter, system-ui, sans-serif";
    noteLines.forEach((ln, idx) => ctx.fillText(ln, 72, y + 35 + idx * 17));
    y += nh + 12;
  }
  ctx.fillStyle = _rcDays > 0 ? "#F0FDF4" : "#F8FAFC"; ctx.beginPath(); ctx.roundRect(56, y, 488, wBoxH, 12); ctx.fill();
  ctx.fillStyle = _rcDays > 0 ? "#166534" : "#334155"; ctx.font = "bold 13px Inter, system-ui, sans-serif";
  ctx.fillText(_rcDays > 0 ? `Garantía de ${_rcDays} días por defectos de fábrica` : "Equipo entregado probado · Sin garantía extendida", 74, y + 27);
  ctx.fillStyle = "#475569"; ctx.font = "11px Inter, system-ui, sans-serif";
  ctx.fillText(_rcDays > 0 ? `Válida hasta ${endDt} presentando esta nota.` : `Folio de referencia: ${folio}`, 74, y + 46);
  wLines.forEach((ln, i) => ctx.fillText(ln, 74, y + 63 + i * 16));
  ctx.fillStyle = "#94A3B8"; ctx.font = "10.5px Inter, system-ui, sans-serif"; ctx.textAlign = "center";
  ctx.fillText(`${cfg.footerNote} · ${biz}`, 300, H - 40, 500);
  return canvas;
}

function _waMsg(h) {
  const cfg = getReceiptConfig(), biz = state.settings?.businessName || "Nexus Store Pro";
  const folio = "NX-" + String(h.id || "000000").slice(-6).toUpperCase();
  const lines = [`🧾 *NOTA DE ENTREGA — ${biz}*`, `Folio: ${folio}`, ``, `• *Cliente:* ${h.client || "Cliente"}`, `• *Equipo:* ${h.name}`];
  if (h.type !== "acc" && h.imei && h.imei !== "N/A" && !/por\s*confirmar/i.test(h.imei)) lines.push(`• *IMEI:* ${h.imei}`);
  lines.push(`• *Total pagado:* $${_f(h.sell)}`, `• *Fecha:* ${_fmtD(h.date)}`);
  lines.push(_rcDays > 0 ? `• *Garantía:* ${_rcDays} días` : `• *Garantía:* Equipo probado en entrega`);
  if (_rcNote.trim()) lines.push(`• *Nota:* ${_rcNote.trim()}`);
  const ig = cfg.instagram ? (cfg.instagram.startsWith("@") ? cfg.instagram : "@" + cfg.instagram) : "";
  lines.push(``, `${cfg.footerNote}${ig ? " · " + ig : ""}`);
  return lines.join("\n");
}
function _updatePreview() {
  if (!_rcSale) return;
  const cv = _buildCanvas(_rcSale), img = document.getElementById("rcImg");
  if (img) img.src = cv.toDataURL("image/png");
  cv.toBlob((blob) => { if (_rcUrl) URL.revokeObjectURL(_rcUrl); _rcBlob = blob; _rcUrl = blob ? URL.createObjectURL(blob) : ""; }, "image/png");
  const sb = document.getElementById("rcSaveW");
  if (sb) sb.style.display = _rcDays !== _savedW(_rcSale) ? "inline-flex" : "none";
}
function _downloadPng() {
  if (!_rcBlob || !_rcSale) return;
  const a = document.createElement("a"); a.href = _rcUrl; a.download = `nota-${String(_rcSale.id).slice(-6)}.png`;
  document.body.appendChild(a); a.click(); a.remove();
  window.showToast?.("Nota de entrega PNG descargada", true);
}
export function closeReceiptModal(immediate = false) {
  const w = document.getElementById("nexoRcModal"); if (!w) return;
  if (_rcEsc) { document.removeEventListener("keydown", _rcEsc, true); _rcEsc = null; }
  if (immediate) { w.remove(); _rcClosing = false; if (_rcUrl) { URL.revokeObjectURL(_rcUrl); _rcUrl = ""; } return; }
  if (_rcClosing) return; _rcClosing = true; w.classList.remove("open"); w.style.opacity = "0";
  const sh = document.getElementById("nexoRcSheet"); if (sh) { sh.style.transition = "transform .22s ease-in"; sh.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _rcClosing = false; if (_rcUrl) { URL.revokeObjectURL(_rcUrl); _rcUrl = ""; } }, 230);
}
export function openReceiptModal(id) {
  const h = (state.hist || []).find((x) => String(x.id) === String(id));
  if (!h) { window.showToast?.("Venta no encontrada"); return; }
  injectUnifiedUiCss(); _injectRcCss(); closeReceiptModal(true);
  _rcSale = h; _rcDays = _savedW(h); _rcShowPay = true; _rcNote = "";
  const wOpts = [[0, "Sin garantía (probado)"], [7, "7 días"], [15, "15 días"], [30, "30 días"], [60, "60 días"], [90, "90 días"], [180, "180 días"], [365, "1 año"]];
  if (!wOpts.some(([d]) => d === _rcDays)) wOpts.push([_rcDays, `${_rcDays} días`]);
  const optHtml = wOpts.sort((a, b) => a[0] - b[0]).map(([d, l]) => `<option value="${d}" ${d === _rcDays ? "selected" : ""}>${l}</option>`).join("");
  const w = document.createElement("div"); w.id = "nexoRcModal"; w.className = "nexo-sheet-bg";
  w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.onclick = (e) => { if (e.target === w) closeReceiptModal(); };
  w.innerHTML = `<div id="nexoRcSheet" class="nexo-sheet-panel">
    <div id="nexoRcHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px">
        <div style="min-width:0;flex:1"><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Nota de Entrega</div><div style="font-size:11px;color:#94a3b8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${_esc(h.name)} · ${_esc(h.client || "Cliente")}</div></div>
        <button type="button" id="btnRcCfg" class="nexo-sheet-icbtn" title="Personalizar logo, RIF y garantía">⚙</button>
        <button type="button" id="btnRcClose" class="nexo-sheet-icbtn">✕</button>
      </div>
    </div>
    <div id="nexoRcBody" class="nexo-sheet-scroll">
      <div class="rc-prev"><img id="rcImg" alt="Vista previa de nota de entrega" /></div>
      <div class="rc-box">
        <div style="display:flex;gap:8px;align-items:flex-end">
          <div style="flex:1"><label style="font-size:10.5px;color:#cbd5e1;display:block;margin-bottom:3px">Garantía</label><select id="rcW" class="rc-in">${optHtml}</select></div>
          <button type="button" id="rcSaveW" class="rc-btn sm pri" style="display:none;align-items:center">Guardar en venta</button>
        </div>
        <div><label style="font-size:10.5px;color:#cbd5e1;display:block;margin-bottom:3px">Nota opcional (ej: incluye cable / funda)</label><input id="rcNote" class="rc-in" type="text" placeholder="Opcional..." /></div>
        <label style="font-size:11px;color:#cbd5e1;display:flex;align-items:center;gap:6px"><input id="rcPay" type="checkbox" checked /> Mostrar cuenta / desglose en Bs y permuta</label>
      </div>
      <div class="rc-grid">
        <button type="button" id="rcShare" class="rc-btn pri">Compartir</button>
        <button type="button" id="rcDl" class="rc-btn">Descargar PNG</button>
        <button type="button" id="rcWa" class="rc-btn wa">WhatsApp</button>
      </div>
    </div>
  </div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  attachSheetDrag({ backdrop: w, sheet: document.getElementById("nexoRcSheet"), handle: document.getElementById("nexoRcHandle"), scrollEl: document.getElementById("nexoRcBody"), onClose: closeReceiptModal });
  w.querySelector("#btnRcCfg").onclick = (e) => { e.stopPropagation(); openReceiptConfigModal(() => _updatePreview()); };
  w.querySelector("#btnRcClose").onclick = (e) => { e.stopPropagation(); closeReceiptModal(); };
  w.querySelector("#rcW").onchange = (e) => { _rcDays = Number(e.target.value) || 0; _updatePreview(); };
  w.querySelector("#rcNote").oninput = (e) => { _rcNote = e.target.value; clearTimeout(window._rcNT); window._rcNT = setTimeout(_updatePreview, 150); };
  w.querySelector("#rcPay").onchange = (e) => { _rcShowPay = e.target.checked; _updatePreview(); };
  w.querySelector("#rcSaveW").onclick = async () => {
    h.warrantyDays = _rcDays; await window.saveAll?.(); window.renderHistory?.();
    w.querySelector("#rcSaveW").style.display = "none";
    window.showToast?.(`Garantía actualizada a ${_rcDays} días`, true);
  };
  w.querySelector("#rcDl").onclick = _downloadPng;
  w.querySelector("#rcShare").onclick = async () => {
    if (!_rcBlob) return;
    const file = new File([_rcBlob], `nota-${String(h.id).slice(-6)}.png`, { type: "image/png" });
    const data = { title: `Nota de entrega ${h.name}`, text: _waMsg(h), files: [file] };
    if (navigator.canShare && navigator.canShare(data)) {
      try { await navigator.share(data); window.showToast?.("Nota compartida", true); return; } catch (err) { if (err.name === "AbortError") return; }
    }
    _downloadPng();
  };
  w.querySelector("#rcWa").onclick = () => {
    let raw = h.clientPhone || "";
    if (!raw) { raw = prompt("Número de WhatsApp (ej: 04241234567):", "") || ""; if (!raw) return; }
    const wa = _waNum(raw); if (!wa) return window.showToast?.("Número inválido");
    window.open(`https://wa.me/${wa}?text=${encodeURIComponent(_waMsg(h))}`, "_blank");
  };
  _rcEsc = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); closeReceiptModal(); } };
  document.addEventListener("keydown", _rcEsc, true);
  _updatePreview();
}
Object.assign(window, { openReceiptModal, closeReceiptModal, generateSaleReceipt: openReceiptModal });
