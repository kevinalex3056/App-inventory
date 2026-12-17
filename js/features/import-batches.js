import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";

let _tab = "est", _impEsc = null, _impClosing = false;
const _batchSel = new Set();
const _draft = {
  model: "", cap: "128GB", color: "", grade: "A", imei: "", bat: "",
  base: "", usShip: "0", fee: "0", extra: "0", marginPct: "25",
  usaAcc: "usdt", usaPaid: true, veMode: "usd_bcv", veAmt: "",
  veAcc: "mercantil", vePaid: false, courier: "Liberty Express", tracking: "",
  bTracking: "", bCourier: "Liberty Express", bUsaAmt: "", bUsaAcc: "none",
  bVeMode: "usd_bcv", bVeAmt: "", bVeAcc: "none", split: "equal", includeAll: false
};
const _esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const _num = (v) => { const n = parseFloat(String(v ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const _fmt = (n, d = 2) => Number.isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "0.00";
const _uid = () => (typeof window.uid === "function" ? window.uid() : `imp_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`);
const _isTransit = (s) => /tr[aá]nsit|camino/i.test(String(s || ""));
const _rates = () => {
  const w = state.wallet || {}, bcv = Math.max(0, +w.rateBcv || 0), rawP2p = Math.max(0, +w.rateP2P || 0);
  return { bcv, p2p: rawP2p || bcv, rawP2p };
};
function _calcVe(mode, amt, r) {
  const n = Math.max(0, _num(amt));
  if (!n) return { bs: 0, usdt: 0, saved: 0, quoteUsd: 0 };
  if (mode === "usd_bcv") {
    const bs = r.bcv > 0 ? n * r.bcv : 0, usdt = r.p2p > 0 ? bs / r.p2p : n;
    return { bs, usdt, saved: Math.max(0, n - usdt), quoteUsd: n };
  }
  const usdt = r.p2p > 0 ? n / r.p2p : 0, quoteUsd = r.bcv > 0 ? n / r.bcv : 0;
  return { bs: n, usdt, saved: Math.max(0, quoteUsd - usdt), quoteUsd };
}

function _injectImpCss() {
  if (document.getElementById("nexoImpCss")) return;
  const st = document.createElement("style");
  st.id = "nexoImpCss";
  st.textContent = `
    #nexoImpSheet{max-width:460px!important;width:100%!important;box-sizing:border-box!important}
    #nexoImpSheet *,#nexoImpSheet *::before,#nexoImpSheet *::after{box-sizing:border-box}
    #nexoImpSheet .nexo-sheet-icbtn{flex:0 0 32px!important;width:32px!important;height:32px!important;border-radius:50%!important;padding:0!important;display:grid!important;place-items:center!important}
    #nexoImpBody{display:flex!important;flex-direction:column!important;gap:10px;width:100%;overflow-x:hidden;overflow-y:auto}
    .ni-no-spin::-webkit-outer-spin-button,.ni-no-spin::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
    .ni-no-spin{-moz-appearance:textfield;appearance:textfield}
    .ni-seg{display:grid;grid-template-columns:1fr 1fr;gap:3px;padding:3px;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.07);border-radius:12px;flex-shrink:0}
    .ni-seg button{border:none;background:transparent;color:#94a3b8;font-size:12px;font-weight:700;padding:8px 6px;border-radius:9px;cursor:pointer}
    .ni-seg button.on{background:#2563eb;color:#fff;box-shadow:0 3px 10px rgba(37,99,235,.35)}
    .ni-card{background:rgba(19,27,44,.88);border:1px solid rgba(255,255,255,.08);border-radius:14px;padding:11px 12px;display:flex;flex-direction:column;gap:8px;width:100%}
    .ni-title{font-size:10.5px;font-weight:800;letter-spacing:.55px;text-transform:uppercase;display:flex;justify-content:space-between;align-items:center;gap:6px}
    .ni-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%}
    .ni-fld{display:flex;flex-direction:column;gap:3px;min-width:0}
    .ni-fld label{font-size:10.5px;color:#94a3b8;font-weight:600}
    .ni-in,.ni-sel{color-scheme:dark;width:100%;min-width:0;height:36px;background:rgba(9,13,22,.82);border:1px solid rgba(255,255,255,.11);border-radius:10px;color:#f8fafc;font-size:12.5px;font-weight:600;padding:0 9px;outline:none}
    .ni-in:focus,.ni-sel:focus{border-color:#60a5fa}
  `;
  document.head.appendChild(st);
}

function _injectImpCss2() {
  if (document.getElementById("nexoImpCss2")) return;
  const st = document.createElement("style");
  st.id = "nexoImpCss2";
  st.textContent = `
    .ni-pill{display:inline-flex;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.09);border-radius:9px;padding:2px;gap:2px}
    .ni-pill button{border:none;background:transparent;color:#94a3b8;font-size:10.5px;font-weight:700;padding:4px 8px;border-radius:7px;cursor:pointer;white-space:nowrap}
    .ni-pill button.on{background:#f59e0b;color:#0f172a}
    .ni-note{font-size:11px;color:#cbd5e1;background:rgba(245,158,11,.09);border:1px solid rgba(245,158,11,.24);border-radius:10px;padding:7px 9px;line-height:1.35}
    .ni-warn{font-size:11px;color:#fde68a;background:rgba(245,158,11,.14);border:1px solid rgba(245,158,11,.35);border-radius:10px;padding:7px 9px}
    .ni-hero{background:linear-gradient(135deg,rgba(16,185,129,.14),rgba(37,99,235,.12));border:1px solid rgba(52,211,153,.32);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:6px;width:100%}
    .ni-big{font-size:24px;font-weight:800;color:#34d399;font-variant-numeric:tabular-nums;letter-spacing:-.5px}
    .ni-chk{display:flex;align-items:center;gap:7px;font-size:11.5px;color:#cbd5e1;cursor:pointer}
    .ni-chk input{accent-color:#2563eb;width:15px;height:15px;flex-shrink:0}
    .ni-row-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;width:100%}
    .ni-btn{height:40px;border:none;border-radius:11px;font-size:12.5px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:5px;padding:0 10px}
    .ni-btn.pri{background:#2563eb;color:#fff}
    .ni-btn.ok{background:#059669;color:#fff}
    .ni-btn.sec{background:rgba(255,255,255,.07);color:#f8fafc;border:1px solid rgba(255,255,255,.12)}
    .ni-item{display:flex;align-items:flex-start;gap:9px;padding:9px 10px;border-radius:11px;background:rgba(9,13,22,.65);border:1px solid rgba(255,255,255,.07);cursor:pointer;width:100%}
    .ni-item.on{border-color:rgba(96,165,250,.45);background:rgba(37,99,235,.12)}
    .ni-chips{display:flex;gap:5px;margin-top:2px}
    .ni-chips button{flex:1;border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.04);color:#cbd5e1;font-size:10.5px;font-weight:700;padding:4px 2px;border-radius:7px;cursor:pointer}
    .ni-chips button.on{background:rgba(59,130,246,.22);border-color:#60a5fa;color:#fff}
  `;
  document.head.appendChild(st);
}

function _estMetrics() {
  const r = _rates();
  const base = Math.max(0, _num(_draft.base)), usShip = Math.max(0, _num(_draft.usShip));
  const fee = Math.max(0, _num(_draft.fee)), extra = Math.max(0, _num(_draft.extra));
  const usa = base + usShip + fee, ve = _calcVe(_draft.veMode, _draft.veAmt, r);
  const landed = usa + ve.usdt + extra, pct = Math.max(0, _num(_draft.marginPct));
  const pvp = landed * (1 + pct / 100);
  return { r, base, usShip, fee, extra, usa, ve, landed, pct, pvp, profit: pvp - landed };
}

function _updateEstCalc() {
  const m = _estMetrics(), veBox = document.getElementById("niVeConv"), totEl = document.getElementById("niLanded");
  const brkEl = document.getElementById("niBrk"), pvpEl = document.getElementById("niPvp");
  if (veBox) {
    if (m.ve.bs > 0 || m.ve.usdt > 0) {
      veBox.style.display = "block";
      veBox.innerHTML = _draft.veMode === "usd_bcv"
        ? `<strong>$${_fmt(m.ve.quoteUsd)}</strong> a BCV = <strong>${_fmt(m.ve.bs)} Bs</strong> → <strong style="color:#34d399">$${_fmt(m.ve.usdt)} USDT reales</strong>${m.ve.saved > 0.01 ? ` (ahorro brecha -$${_fmt(m.ve.saved)})` : ""}`
        : `<strong>${_fmt(m.ve.bs)} Bs</strong> ÷ P2P (${_fmt(m.r.p2p)}) = <strong style="color:#34d399">$${_fmt(m.ve.usdt)} USDT reales</strong>`;
    } else veBox.style.display = "none";
  }
  if (totEl) totEl.textContent = `$${_fmt(m.landed)} USDT`;
  if (brkEl) brkEl.textContent = `USA $${_fmt(m.usa)} · VE $${_fmt(m.ve.usdt)}${m.extra > 0 ? ` · Extra $${_fmt(m.extra)}` : ""}`;
  if (pvpEl) pvpEl.textContent = `PVP sug. (${_fmt(m.pct, 0)}%): $${_fmt(m.pvp)} · Ganancia +$${_fmt(m.profit)}`;
}

function _deductWallet(acc, usdAmt, bsAmt) {
  if (!acc || acc === "none" || !state.wallet) return;
  if (["mercantil", "bdv", "bs_cash"].includes(acc)) {
    state.wallet[acc] = Number(((+state.wallet[acc] || 0) - bsAmt).toFixed(2));
  } else if (acc === "cop") {
    state.wallet.cop = Number(((+state.wallet.cop || 0) - usdAmt * (+state.wallet.rate || 1)).toFixed(2));
  } else if (acc in state.wallet) {
    state.wallet[acc] = Number(((+state.wallet[acc] || 0) - usdAmt).toFixed(2));
  }
}

function _logMov(usdAmt, acc, desc, cat = "Importación / Compra", bsAmt = 0, imei = "", eventType = "flete", itemId = "", itemType = "phone") {
  if (!acc || acc === "none" || !(usdAmt > 0)) return;
  const nat = ["mercantil", "bdv", "bs_cash"].includes(acc) && bsAmt > 0 ? -Number(bsAmt.toFixed(2)) : -window.NexoLedger.usdToNative(usdAmt, acc);
  window.NexoLedger.recordMove({ type: "gasto", eventType, cat, amt: Number(usdAmt.toFixed(2)), acc, nativeAmt: nat, usdEquiv: Number(usdAmt.toFixed(2)), imei, itemId: itemId || null, itemType: itemId ? itemType : null, module: "import", desc });
}

async function _saveEstPhone(btn) {
  const m = _estMetrics(), model = _draft.model.trim();
  const errEl = document.getElementById("niErr");
  const showErr = (msg, focusId) => {
    if (errEl) { errEl.textContent = msg; errEl.style.display = "block"; }
    window.showToast?.(msg);
    const el = focusId ? document.getElementById(focusId) : null;
    if (el) { el.style.borderColor = "#f87171"; el.scrollIntoView({ behavior: "smooth", block: "center" }); setTimeout(() => el.focus(), 250); }
  };
  if (errEl) errEl.style.display = "none";
  if (!model) { showErr("Escribe el modelo del equipo arriba antes de guardar.", "niModel"); return; }
  if (m.landed <= 0) { showErr("Ingresa el costo del equipo antes de guardar.", "niBase"); return; }
  if (_draft.vePaid && m.ve.usdt > 0 && m.ve.bs <= 0) { showErr("Falta tasa BCV en Ajustes para descontar el envío en Bs.", "niVeAmt"); return; }
  if (btn) { btn.disabled = true; btn.textContent = "Guardando..."; }
  try {
    window.pushUndo?.("Importar " + model);
    const pm = _draft.usaAcc === "zinli" ? "Zinli" : _draft.usaAcc === "usd" ? "Efectivo" : "Binance";
    const newPhoneId = _uid();
    state.phones = Array.isArray(state.phones) ? state.phones : [];
    state.phones.unshift({
      id: newPhoneId, model, capacity: _draft.cap.trim(), color: _draft.color.trim(), grade: _draft.grade,
      status: "En tránsito", imei: _draft.imei.trim() || "PENDIENTE", checklist: [], bat: _draft.bat.trim() || "100",
      notes: _draft.tracking ? `Tracking: ${_draft.tracking} (${_draft.courier})` : "",
      cost: Number(m.usa.toFixed(2)), ship: Number(m.ve.usdt.toFixed(2)), extraCost: Number(m.extra.toFixed(2)),
      shipStatus: _draft.vePaid ? "pagado" : "pendiente", payMethod: pm, payCurrency: _draft.usaAcc,
      price: Number(m.pvp.toFixed(2)), createdAt: new Date().toISOString(),
      importDetail: { baseUsd: m.base, usShipUsd: m.usShip, feeUsd: m.fee, veMode: _draft.veMode, veAmt: _num(_draft.veAmt), veBs: Number(m.ve.bs.toFixed(2)), veRealUsdt: Number(m.ve.usdt.toFixed(2)), rateBcv: m.r.bcv, rateP2P: m.r.p2p, courier: _draft.courier, tracking: _draft.tracking.trim(), veAccount: _draft.vePaid ? _draft.veAcc : "pendiente" }
    });
    if (_draft.usaPaid && m.usa > 0) { _deductWallet(_draft.usaAcc, m.usa, 0); _logMov(m.usa, _draft.usaAcc, `Compra USA: ${model}`, "Compra Equipo", 0, _draft.imei.trim(), "compra_inv", newPhoneId, "phone"); }
    if (_draft.vePaid && m.ve.usdt > 0) { _deductWallet(_draft.veAcc, m.ve.usdt, m.ve.bs); _logMov(m.ve.usdt, _draft.veAcc, `Flete VE (${_draft.courier}): ${model}`, "Importación / Compra", m.ve.bs, _draft.imei.trim(), "flete", newPhoneId, "phone"); }
    await window.saveAll?.(); window.renderPhones?.(); window.renderWallet?.();
    window.showToast?.(`${model} agregado En tránsito ($${_fmt(m.landed)})`);
    _draft.model = ""; _draft.imei = ""; _draft.base = ""; _draft.veAmt = "";
    closeImportModal();
  } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = "Guardar En tránsito"; } }
}

function _getBatchPhones() {
  return (state.phones || []).filter((p) => _draft.includeAll ? !/vendid/i.test(p.status || "") : _isTransit(p.status));
}

function _batchCalc() {
  const r = _rates(), list = _getBatchPhones().filter((p) => _batchSel.has(String(p.id)));
  const usaTot = Math.max(0, _num(_draft.bUsaAmt)), ve = _calcVe(_draft.bVeMode, _draft.bVeAmt, r);
  const totVal = list.reduce((s, p) => s + Math.max(0, _num(p.cost)), 0);
  const useVal = _draft.split === "value" && totVal > 0;
  const rows = list.map((p) => {
    const share = list.length ? (useVal ? Math.max(0, _num(p.cost)) / totVal : 1 / list.length) : 0;
    const addUsa = usaTot * share, addVe = ve.usdt * share, addVeBs = ve.bs * share;
    const oldShip = p.shipStatus === "pendiente" ? 0 : Math.max(0, _num(p.ship));
    const after = Math.max(0, _num(p.cost)) + addUsa + (addVe > 0 ? (p.shipStatus === "pendiente" ? addVe : oldShip + addVe) : oldShip) + Math.max(0, _num(p.extraCost));
    return { p, share, addUsa, addVe, addVeBs, after };
  });
  return { r, usaTot, ve, rows, totalAdd: usaTot + ve.usdt };
}

function _updateBatchPreview() {
  const veEl = document.getElementById("niBVeConv"), prevEl = document.getElementById("niBPrev");
  const c = _batchCalc();
  if (veEl) {
    if (c.ve.bs > 0 || c.ve.usdt > 0) {
      veEl.style.display = "block";
      veEl.innerHTML = _draft.bVeMode === "usd_bcv"
        ? `Flete VE: <strong>${_fmt(c.ve.bs)} Bs</strong> → <strong style="color:#34d399">$${_fmt(c.ve.usdt)} USDT reales</strong>`
        : `Flete VE: <strong>${_fmt(c.ve.bs)} Bs</strong> ÷ P2P → <strong style="color:#34d399">$${_fmt(c.ve.usdt)} USDT reales</strong>`;
    } else veEl.style.display = "none";
  }
  if (!prevEl) return;
  if (!c.rows.length || c.totalAdd <= 0) { prevEl.innerHTML = `<div style="font-size:11px;color:#64748b;text-align:center;padding:4px">Marca al menos 1 equipo y coloca un monto de flete.</div>`; return; }
  prevEl.innerHTML = `<div style="font-size:10.5px;font-weight:700;color:#94a3b8;text-transform:uppercase">Vista previa por equipo (${c.rows.length})</div>` +
    c.rows.map((x) => `<div style="display:flex;justify-content:space-between;gap:8px;font-size:11.5px;padding:6px 0;border-bottom:1px solid rgba(255,255,255,.06)"><span style="color:#f8fafc;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${_esc(x.p.model)} <span style="color:#64748b">(${(x.share * 100).toFixed(0)}%)</span></span><span style="white-space:nowrap;color:#34d399;font-weight:700">+$${_fmt(x.addUsa + x.addVe)} → $${_fmt(x.after)}</span></div>`).join("");
}

async function _applyBatch(btn) {
  const c = _batchCalc();
  if (!c.rows.length) { window.showToast?.("Selecciona al menos un equipo"); return; }
  if (c.totalAdd <= 0) { window.showToast?.("Ingresa el monto de flete USA o VE"); return; }
  if (btn) { btn.disabled = true; btn.textContent = "Aplicando..."; }
  try {
    const tag = _draft.bTracking.trim() || `${_draft.bCourier} ${new Date().toISOString().slice(0, 10)}`;
    window.pushUndo?.("Prorrateo lote " + tag);
    c.rows.forEach((x) => {
      const p = x.p;
      if (x.addUsa > 0) p.cost = Number((Math.max(0, _num(p.cost)) + x.addUsa).toFixed(2));
      if (x.addVe > 0) {
        p.ship = p.shipStatus === "pendiente" ? Number(x.addVe.toFixed(2)) : Number((Math.max(0, _num(p.ship)) + x.addVe).toFixed(2));
        p.shipStatus = "pagado";
      }
      p.importBatch = { tag, courier: _draft.bCourier, addUsa: Number(x.addUsa.toFixed(2)), addVeUsdt: Number(x.addVe.toFixed(2)), addVeBs: Number(x.addVeBs.toFixed(2)), rateBcv: c.r.bcv, rateP2P: c.r.p2p, date: new Date().toISOString() };
      if (!String(p.notes || "").includes(tag)) p.notes = [p.notes, `Lote: ${tag}`].filter(Boolean).join(" · ");
    });
    if (_draft.bUsaAcc !== "none" && c.usaTot > 0) { _deductWallet(_draft.bUsaAcc, c.usaTot, 0); _logMov(c.usaTot, _draft.bUsaAcc, `Flete USA lote ${tag} (${c.rows.length} eq.)`, "Importación / Compra", 0, "", "flete"); }
    if (_draft.bVeAcc !== "none" && c.ve.usdt > 0) { _deductWallet(_draft.bVeAcc, c.ve.usdt, c.ve.bs); _logMov(c.ve.usdt, _draft.bVeAcc, `Flete VE lote ${tag} (${c.rows.length} eq.)`, "Importación / Compra", c.ve.bs, "", "flete"); }
    await window.saveAll?.(); window.renderPhones?.(); window.renderWallet?.();
    window.showToast?.(`Prorrateado +$${_fmt(c.totalAdd)} en ${c.rows.length} equipo(s)`);
    _draft.bUsaAmt = ""; _draft.bVeAmt = ""; _batchSel.clear();
    closeImportModal();
  } finally { if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = "Aplicar prorrateo"; } }
}

function _renderEstTab() {
  const r = _rates(), warn = r.rawP2p <= 0 ? `<div class="ni-warn">Falta tasa P2P en Ajustes: usando BCV para conversión.</div>` : "";
  const opt = (arr, cur) => arr.map(([v, l]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${l}</option>`).join("");
  const usaOpts = opt([["usdt", "USDT (Binance)"], ["zinli", "Zinli"], ["usd", "USD Efectivo"]], _draft.usaAcc);
  const veOpts = opt([["mercantil", "Mercantil (Bs)"], ["bdv", "BDV (Bs)"], ["bs_cash", "Bs Efectivo"]], _draft.veAcc);
  const courOpts = opt([["Liberty Express", "Liberty Express"], ["ZOOM", "ZOOM"], ["Otro", "Otro courier"]], _draft.courier);
  return `${warn}
    <div class="ni-card"><div class="ni-title" style="color:#60a5fa"><span>1. Equipo y Tramo USA</span><span style="color:#94a3b8;font-weight:600">1:1 USDT</span></div>
      <div class="ni-grid"><div class="ni-fld"><label>Modelo</label><input id="niModel" class="ni-in" value="${_esc(_draft.model)}" placeholder="iPhone 13" /></div><div class="ni-fld"><label>Capacidad / Color</label><input id="niCap" class="ni-in" value="${_esc(_draft.cap)}" placeholder="128GB" /></div></div>
      <div class="ni-grid"><div class="ni-fld"><label>Costo equipo ($)</label><input id="niBase" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.base)}" placeholder="250" /></div><div class="ni-fld"><label>Envío interno USA ($)</label><input id="niUsShip" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.usShip)}" placeholder="12" /></div></div>
      <div class="ni-grid"><div class="ni-fld"><label>Tax / Comisión ($)</label><input id="niFee" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.fee)}" placeholder="0" /></div><div class="ni-fld"><label>Taller / Extra ($)</label><input id="niExtra" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.extra)}" placeholder="0" /></div></div>
      <div class="ni-grid"><div class="ni-fld"><label>Pagado con</label><select id="niUsaAcc" class="ni-sel">${usaOpts}</select></div><div class="ni-fld" style="justify-content:end"><label class="ni-chk" style="height:36px"><input id="niUsaPaid" type="checkbox" ${_draft.usaPaid ? "checked" : ""} /> Descontar saldo USA</label></div></div>
    </div>
    <div class="ni-card"><div class="ni-title" style="color:#fbbf24"><span>2. Envío Venezuela</span><div class="ni-pill"><button type="button" data-vem="usd_bcv" class="${_draft.veMode === "usd_bcv" ? "on" : ""}">$ BCV</button><button type="button" data-vem="bs" class="${_draft.veMode === "bs" ? "on" : ""}">Bs</button></div></div>
      <div class="ni-grid"><div class="ni-fld"><label id="niVeLbl">${_draft.veMode === "usd_bcv" ? "Cotizado ($ a BCV)" : "Monto directo (Bs)"}</label><input id="niVeAmt" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.veAmt)}" placeholder="${_draft.veMode === "usd_bcv" ? "14" : "13156"}" /></div><div class="ni-fld"><label>Courier</label><select id="niCour" class="ni-sel">${courOpts}</select></div></div>
      <div id="niVeConv" class="ni-note" style="display:none"></div>
      <div class="ni-grid"><div class="ni-fld"><label>Cuenta Bs (si ya pagaste)</label><select id="niVeAcc" class="ni-sel">${veOpts}</select></div><div class="ni-fld" style="justify-content:end"><label class="ni-chk" style="height:36px"><input id="niVePaid" type="checkbox" ${_draft.vePaid ? "checked" : ""} /> Ya pagué envío VE</label></div></div>
    </div>
    <div class="ni-hero"><div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:10.5px;font-weight:700;color:#cbd5e1;text-transform:uppercase">Costo Real Puesto Aquí</span><span style="font-size:10px;color:#94a3b8">BCV ${_fmt(r.bcv)} · P2P ${_fmt(r.p2p)}</span></div><div id="niLanded" class="ni-big">$0.00 USDT</div><div id="niBrk" style="font-size:11px;color:#cbd5e1">USA $0.00 · VE $0.00</div>
      <div class="ni-fld" style="margin-top:2px"><label>Ganancia % → <span id="niPvp" style="color:#f8fafc">PVP sug.: $0.00</span></label><div class="ni-chips">${["15", "20", "25", "30"].map((v) => `<button type="button" data-mg="${v}" class="${String(_draft.marginPct) === v ? "on" : ""}">${v}%</button>`).join("")}<input id="niMargin" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.marginPct)}" style="width:58px;height:28px;font-size:11.5px;text-align:center" /></div></div>
    </div>
    <div id="niErr" style="display:none;font-size:11.5px;font-weight:700;color:#fca5a5;background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.38);border-radius:10px;padding:8px 10px;text-align:center"></div>
    <div class="ni-row-btns"><button type="button" id="niBtnGap" class="ni-btn sec">Proteger en Bs →</button><button type="button" id="niBtnSave" class="ni-btn ok">Guardar En tránsito</button></div>`;
}

function _renderBatchTab() {
  const list = _getBatchPhones(), opt = (arr, cur) => arr.map(([v, l]) => `<option value="${v}" ${cur === v ? "selected" : ""}>${l}</option>`).join("");
  const usaOpts = opt([["none", "No descontar (ya pagado)"], ["usdt", "USDT (Binance)"], ["zinli", "Zinli"], ["usd", "USD Efectivo"]], _draft.bUsaAcc);
  const veOpts = opt([["none", "No descontar (ya pagado)"], ["mercantil", "Mercantil (Bs)"], ["bdv", "BDV (Bs)"], ["bs_cash", "Bs Efectivo"]], _draft.bVeAcc);
  const courOpts = opt([["Liberty Express", "Liberty Express"], ["ZOOM", "ZOOM"], ["Otro", "Otro courier"]], _draft.bCourier);
  const items = list.length ? list.map((p) => {
    const id = String(p.id), on = _batchSel.has(id), st = p.shipStatus === "pendiente" ? "Envío pend." : "Envío pag.";
    return `<label class="ni-item ${on ? "on" : ""}"><input type="checkbox" data-bid="${_esc(id)}" ${on ? "checked" : ""} style="margin-top:2px;accent-color:#2563eb" /><div style="flex:1;min-width:0"><div style="font-size:12.5px;font-weight:700;color:#f8fafc">${_esc(p.model)} <span style="color:#94a3b8;font-weight:600">${_esc(p.capacity || "")}</span></div><div style="font-size:10.5px;color:#94a3b8">${_esc(p.status || "")} · Costo $${_fmt(_num(p.cost))} · ${st}</div></div></label>`;
  }).join("") : `<div style="font-size:12px;color:#94a3b8;text-align:center;padding:12px;background:rgba(9,13,22,.5);border-radius:11px">No hay equipos En tránsito.<br><button type="button" id="niGoEst" class="ni-btn sec" style="height:32px;margin:8px auto 0;display:inline-flex">Ir al Estimador</button></div>`;
  return `
    <div class="ni-card"><div class="ni-title" style="color:#60a5fa"><span>1. Equipos del lote (${list.length})</span><label class="ni-chk" style="font-size:10.5px;text-transform:none"><input id="niIncAll" type="checkbox" ${_draft.includeAll ? "checked" : ""} /> Ver stock</label></div>${items}</div>
    <div class="ni-card"><div class="ni-title" style="color:#fbbf24"><span>2. Fletes a prorratear</span><div class="ni-pill"><button type="button" data-bsplit="equal" class="${_draft.split === "equal" ? "on" : ""}">Iguales</button><button type="button" data-bsplit="value" class="${_draft.split === "value" ? "on" : ""}">Por valor</button></div></div>
      <div class="ni-grid"><div class="ni-fld"><label>Tracking / Valija</label><input id="niBTrk" class="ni-in" value="${_esc(_draft.bTracking)}" placeholder="LIB-49201" /></div><div class="ni-fld"><label>Courier</label><select id="niBCour" class="ni-sel">${courOpts}</select></div></div>
      <div class="ni-grid"><div class="ni-fld"><label>Flete USA total ($)</label><input id="niBUsa" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.bUsaAmt)}" placeholder="0" /></div><div class="ni-fld"><label>Descontar USA de</label><select id="niBUsaAcc" class="ni-sel">${usaOpts}</select></div></div>
      <div style="display:flex;justify-content:space-between;align-items:center"><span style="font-size:10.5px;color:#94a3b8;font-weight:600">Flete VE total</span><div class="ni-pill"><button type="button" data-bvem="usd_bcv" class="${_draft.bVeMode === "usd_bcv" ? "on" : ""}">$ BCV</button><button type="button" data-bvem="bs" class="${_draft.bVeMode === "bs" ? "on" : ""}">Bs</button></div></div>
      <div class="ni-grid"><div class="ni-fld"><label>${_draft.bVeMode === "usd_bcv" ? "Total VE ($ a BCV)" : "Total VE (Bs)"}</label><input id="niBVe" class="ni-in ni-no-spin" type="number" inputmode="decimal" value="${_esc(_draft.bVeAmt)}" placeholder="${_draft.bVeMode === "usd_bcv" ? "28" : "26313"}" /></div><div class="ni-fld"><label>Descontar VE de</label><select id="niBVeAcc" class="ni-sel">${veOpts}</select></div></div>
      <div id="niBVeConv" class="ni-note" style="display:none"></div>
    </div>
    <div id="niBPrev" class="ni-card"></div>
    <button type="button" id="niBtnBatch" class="ni-btn pri" style="width:100%">Aplicar prorrateo</button>`;
}

function _wireEst(body) {
  const bind = (id, key, cb) => body.querySelector("#" + id)?.addEventListener("input", (e) => { _draft[key] = e.target.value; if (id === "niModel" || id === "niBase") { e.target.style.borderColor = ""; const er = document.getElementById("niErr"); if (er) er.style.display = "none"; } cb?.(); });
  bind("niModel", "model"); bind("niCap", "cap"); bind("niBase", "base", _updateEstCalc);
  bind("niUsShip", "usShip", _updateEstCalc); bind("niFee", "fee", _updateEstCalc);
  bind("niExtra", "extra", _updateEstCalc); bind("niVeAmt", "veAmt", _updateEstCalc);
  bind("niMargin", "marginPct", _updateEstCalc);
  body.querySelector("#niUsaAcc")?.addEventListener("change", (e) => { _draft.usaAcc = e.target.value; });
  body.querySelector("#niUsaPaid")?.addEventListener("change", (e) => { _draft.usaPaid = e.target.checked; });
  body.querySelector("#niCour")?.addEventListener("change", (e) => { _draft.courier = e.target.value; });
  body.querySelector("#niVeAcc")?.addEventListener("change", (e) => { _draft.veAcc = e.target.value; });
  body.querySelector("#niVePaid")?.addEventListener("change", (e) => { _draft.vePaid = e.target.checked; });
  body.querySelectorAll("[data-vem]").forEach((b) => b.addEventListener("click", () => {
    _draft.veMode = b.dataset.vem;
    body.querySelectorAll("[data-vem]").forEach((x) => x.classList.toggle("on", x === b));
    const lbl = body.querySelector("#niVeLbl"); if (lbl) lbl.textContent = _draft.veMode === "usd_bcv" ? "Cotizado ($ a BCV)" : "Monto directo (Bs)";
    _updateEstCalc();
  }));
  body.querySelectorAll("[data-mg]").forEach((b) => b.addEventListener("click", () => {
    _draft.marginPct = b.dataset.mg; const inp = body.querySelector("#niMargin"); if (inp) inp.value = b.dataset.mg;
    body.querySelectorAll("[data-mg]").forEach((x) => x.classList.toggle("on", x === b));
    _updateEstCalc();
  }));
  body.querySelector("#niBtnGap")?.addEventListener("click", () => {
    const m = _estMetrics(); closeImportModal(true);
    window._openExchangeGapWith?.(m.landed, m.pvp);
  });
  body.querySelector("#niBtnSave")?.addEventListener("click", (e) => _saveEstPhone(e.currentTarget));
  _updateEstCalc();
}

function _wireBatch(body) {
  body.querySelector("#niGoEst")?.addEventListener("click", () => { _tab = "est"; _renderImpBody(); });
  body.querySelector("#niIncAll")?.addEventListener("change", (e) => { _draft.includeAll = e.target.checked; _renderImpBody(); });
  body.querySelector("#niBTrk")?.addEventListener("input", (e) => { _draft.bTracking = e.target.value; });
  body.querySelector("#niBCour")?.addEventListener("change", (e) => { _draft.bCourier = e.target.value; });
  body.querySelector("#niBUsa")?.addEventListener("input", (e) => { _draft.bUsaAmt = e.target.value; _updateBatchPreview(); });
  body.querySelector("#niBUsaAcc")?.addEventListener("change", (e) => { _draft.bUsaAcc = e.target.value; });
  body.querySelector("#niBVe")?.addEventListener("input", (e) => { _draft.bVeAmt = e.target.value; _updateBatchPreview(); });
  body.querySelector("#niBVeAcc")?.addEventListener("change", (e) => { _draft.bVeAcc = e.target.value; });
  body.querySelectorAll("[data-bid]").forEach((chk) => chk.addEventListener("change", () => {
    if (chk.checked) _batchSel.add(chk.dataset.bid); else _batchSel.delete(chk.dataset.bid);
    chk.closest(".ni-item")?.classList.toggle("on", chk.checked); _updateBatchPreview();
  }));
  body.querySelectorAll("[data-bsplit]").forEach((b) => b.addEventListener("click", () => { _draft.split = b.dataset.bsplit; body.querySelectorAll("[data-bsplit]").forEach((x) => x.classList.toggle("on", x === b)); _updateBatchPreview(); }));
  body.querySelectorAll("[data-bvem]").forEach((b) => b.addEventListener("click", () => { _draft.bVeMode = b.dataset.bvem; _renderImpBody(); }));
  body.querySelector("#niBtnBatch")?.addEventListener("click", (e) => _applyBatch(e.currentTarget));
  _updateBatchPreview();
}

function _renderImpBody() {
  const b = document.getElementById("nexoImpBody"); if (!b) return;
  b.innerHTML = `<div class="ni-seg"><button type="button" data-it="est" class="${_tab === "est" ? "on" : ""}">Estimador</button><button type="button" data-it="batch" class="${_tab === "batch" ? "on" : ""}">Lote / Valija</button></div>${_tab === "est" ? _renderEstTab() : _renderBatchTab()}`;
  b.querySelectorAll("[data-it]").forEach((x) => x.addEventListener("click", () => { _tab = x.dataset.it; _renderImpBody(); }));
  if (_tab === "est") _wireEst(b); else _wireBatch(b);
}

export function closeImportModal(immediate = false) {
  const w = document.getElementById("nexoImpModal"); if (!w) return;
  if (_impEsc) { document.removeEventListener("keydown", _impEsc); _impEsc = null; }
  if (immediate) { w.remove(); _impClosing = false; return; }
  if (_impClosing) return; _impClosing = true; w.classList.remove("open"); w.style.opacity = "0";
  const s = document.getElementById("nexoImpSheet"); if (s) { s.style.transition = "transform .22s ease-in"; s.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _impClosing = false; }, 230);
}

export function openImportModal(tab = "est") {
  injectUnifiedUiCss(); _injectImpCss(); _injectImpCss2(); _tab = tab === "batch" ? "batch" : "est"; closeImportModal(true);
  const w = document.createElement("div"); w.id = "nexoImpModal"; w.className = "nexo-sheet-bg";
  w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.onclick = (e) => { if (e.target === w) closeImportModal(); };
  w.innerHTML = `<div id="nexoImpSheet" class="nexo-sheet-panel"><div id="nexoImpHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div><div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div style="display:flex;align-items:center;gap:10px;min-width:0"><button type="button" id="btnImpBack" class="nexo-sheet-icbtn" title="Volver">‹</button><div><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Importación y Costo Real</div><div style="font-size:11px;color:#94a3b8">USA en USDT · VE en BCV → P2P</div></div></div><button type="button" id="btnImpClose" class="nexo-sheet-icbtn">✕</button></div></div><div id="nexoImpBody" class="nexo-sheet-scroll"></div></div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  attachSheetDrag({ backdrop: w, sheet: document.getElementById("nexoImpSheet"), handle: document.getElementById("nexoImpHandle"), scrollEl: document.getElementById("nexoImpBody"), onClose: closeImportModal });
  document.getElementById("btnImpBack")?.addEventListener("click", (e) => { e.stopPropagation(); closeImportModal(true); window.openToolsDrawer?.(); });
  document.getElementById("btnImpClose")?.addEventListener("click", (e) => { e.stopPropagation(); closeImportModal(); });
  _impEsc = (e) => { if (e.key === "Escape") closeImportModal(); }; document.addEventListener("keydown", _impEsc);
  _renderImpBody();
}

window._openExchangeGapWith = (cost = 0, pvp = 0) => {
  window.openExchangeGapModal?.(Number(cost.toFixed(2)), Number(pvp.toFixed(2)));
  setTimeout(() => import("./sheet-drag.js").then((m) => m.upgradeModalToSheet({ title: "Brecha y Protección de Margen", showBack: true })), 40);
};
window.openImportModal = openImportModal; window.closeImportModal = closeImportModal;
