import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";

const EUR_KEY = "rateEurBcv", EUR_DATE_KEY = "rateEurBcvDate";
let _calcFrom = "usd_p2p", _calcTo = "ves", _calcAmt = "100";
let _calcEsc = null, _calcClosing = false;

export function loadCachedEurBcv() {
  if (!state.wallet) return 0;
  const c = Number(localStorage.getItem(EUR_KEY));
  if (Number.isFinite(c) && c > 0 && !(Number(state.wallet.rateEurBcv) > 0)) state.wallet.rateEurBcv = c;
  return Number(state.wallet.rateEurBcv) || 0;
}

async function _fetchJson(url, ms = 7000) {
  const ctrl = new AbortController(), t = setTimeout(() => ctrl.abort(), ms);
  try {
    const res = await fetch(url, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return await res.json();
  } finally { clearTimeout(t); }
}

export async function updateEurBcvManual(raw) {
  const v = Number(String(raw || "").replace(",", "."));
  if (!Number.isFinite(v) || v < 0) return;
  state.wallet.rateEurBcv = v;
  if (v > 0) { localStorage.setItem(EUR_KEY, String(v)); localStorage.setItem(EUR_DATE_KEY, new Date().toISOString()); }
  await window.saveAll?.();
  _renderCalcResults();
}

export async function syncEurBcvRate(silent = true) {
  loadCachedEurBcv();
  if (!navigator.onLine) {
    if (!silent) window.showToast?.("Sin conexión · Usando Euro BCV en caché");
    return { ok: false, offline: true, value: Number(state.wallet?.rateEurBcv) || 0 };
  }
  let val = 0, src = "";
  try { const d = await _fetchJson("https://ve.dolarapi.com/v1/euros/oficial"); if (+d?.promedio > 0) { val = +d.promedio; src = "DolarAPI"; } } catch (_) {}
  if (!(val > 0)) {
    try { const d = await _fetchJson("https://rates.dolarvzla.com/bcv/current.json"); if (+d?.current?.eur > 0) { val = +d.current.eur; src = "DolarVzla"; } } catch (_) {}
  }
  if (val > 0) {
    state.wallet.rateEurBcv = val;
    localStorage.setItem(EUR_KEY, String(val)); localStorage.setItem(EUR_DATE_KEY, new Date().toISOString());
    if (!silent) { window.showToast?.(`Euro BCV: ${val.toFixed(2)} Bs (${src})`); await window.saveAll?.(); }
    _renderCalcResults();
    return { ok: true, value: val, source: src };
  }
  if (!silent) window.showToast?.("No se pudo actualizar · Usando caché");
  return { ok: false, value: Number(state.wallet?.rateEurBcv) || 0 };
}

const META = {
  usd_p2p: { label: "USD (P2P)", short: "P2P", sym: "$", col: "#34d399", bg: "rgba(16,185,129,.15)", dec: 2, q: [["20","$20"],["50","$50"],["100","$100"],["250","$250"],["500","$500"]] },
  usd_bcv: { label: "USD (BCV)", short: "BCV", sym: "$", col: "#60a5fa", bg: "rgba(59,130,246,.16)", dec: 2, q: [["20","$20"],["50","$50"],["100","$100"],["250","$250"],["500","$500"]] },
  eur_bcv: { label: "EUR (BCV)", short: "EUR", sym: "€", col: "#a78bfa", bg: "rgba(167,139,250,.16)", dec: 2, q: [["20","€20"],["50","€50"],["100","€100"],["250","€250"],["500","€500"]] },
  ves: { label: "Bs (VES)", short: "Bs", sym: "Bs", col: "#fbbf24", bg: "rgba(245,158,11,.16)", dec: 2, q: [["1000","1k"],["5000","5k"],["10000","10k"],["50000","50k"]] },
  cop: { label: "COP (Pesos)", short: "COP", sym: "COP", col: "#38bdf8", bg: "rgba(56,189,248,.16)", dec: 0, q: [["20000","20k"],["50000","50k"],["100000","100k"],["200000","200k"]] }
};

function _injectCalcCss() {
  document.getElementById("nexoCalcCss")?.remove();
  const st = document.createElement("style");
  st.id = "nexoCalcCss";
  st.textContent = `
    #nexoCalcSheet{max-width:440px!important;width:100%!important;box-sizing:border-box!important}
    #nexoCalcSheet *,#nexoCalcSheet *::before,#nexoCalcSheet *::after{box-sizing:border-box}
    #nexoCalcSheet .nexo-sheet-icbtn{flex:0 0 32px!important;width:32px!important;height:32px!important;min-width:32px!important;min-height:32px!important;max-width:32px!important;max-height:32px!important;border-radius:50%!important;padding:0!important;line-height:1!important;display:grid!important;place-items:center!important}
    #nexoCalcBody{display:flex!important;flex-direction:column!important;gap:10px;width:100%;overflow-x:hidden;overflow-y:auto}
    .nc-no-spin::-webkit-outer-spin-button,.nc-no-spin::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}
    .nc-no-spin{-moz-appearance:textfield;appearance:textfield}
    .nc-stack{display:flex;flex-direction:column;width:100%}
    .nc-card{width:100%;background:rgba(19,27,44,.9);border:1px solid rgba(255,255,255,.09);border-radius:16px;padding:12px 13px;display:flex;flex-direction:column;gap:9px}
    .nc-card.src{border-color:rgba(96,165,250,.34);background:rgba(15,23,42,.95);padding-bottom:22px}
    .nc-stack>.nc-card:last-child{padding-top:22px}
    .nc-top{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%}
    .nc-lbl{font-size:10px;font-weight:700;letter-spacing:.6px;color:#94a3b8;text-transform:uppercase;white-space:nowrap}
    .nc-rate-txt{font-size:10.5px;font-weight:600;color:#60a5fa;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nc-val-row{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-width:0}
    .nc-sel{color-scheme:dark;flex:0 0 auto;max-width:48%;background:rgba(30,41,59,.96);border:1px solid rgba(255,255,255,.14);color:#f8fafc;font-size:12.5px;font-weight:700;padding:8px 9px;border-radius:11px;cursor:pointer;outline:none}
    .nc-sel:focus{border-color:#60a5fa}
  `;
  document.head.appendChild(st);
}

function _injectCalcCss2() {
  if (document.getElementById("nexoCalcCss2")) return;
  const st = document.createElement("style");
  st.id = "nexoCalcCss2";
  st.textContent = `
    .nc-inp-wrap{flex:1;min-width:0;display:flex;align-items:center;justify-content:flex-end;gap:5px}
    .nc-input,.nc-out-num{width:100%;min-width:0;flex:1;background:transparent;border:none;outline:none;color:#f8fafc;font-size:clamp(21px,5.6vw,26px);font-weight:800;font-variant-numeric:tabular-nums;text-align:right;padding:0;letter-spacing:-.4px}
    .nc-out-num{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
    .nc-clr{flex:0 0 24px;width:24px;height:24px;border-radius:50%;border:none;background:rgba(255,255,255,.09);color:#94a3b8;display:grid;place-items:center;cursor:pointer;padding:0}
    .nc-chev{transition:transform .2s;display:inline-flex;color:#94a3b8}.nc-det[open] .nc-chev{transform:rotate(180deg)}
    .nc-swap-row{height:8px;margin:-4px 0;position:relative;z-index:3;display:flex;align-items:center;justify-content:center}
    .nc-swap-btn{width:36px;height:36px;border-radius:50%;background:#2563eb;border:3px solid #0f1625;color:#fff;display:grid;place-items:center;cursor:pointer;box-shadow:0 4px 14px rgba(37,99,235,.45);transition:transform .2s}
    .nc-swap-btn:active{transform:rotate(180deg) scale(.94)}
    .nc-chips{display:flex;gap:5px;width:100%}
    .nc-chips button{flex:1;min-width:0;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.04);color:#cbd5e1;font-size:11px;font-weight:700;padding:6px 2px;border-radius:8px;cursor:pointer;white-space:nowrap}
    .nc-chips button:hover,.nc-chips button.on{background:rgba(59,130,246,.22);border-color:rgba(96,165,250,.45);color:#fff}
    .nc-copy-btn{width:100%;height:42px;flex-shrink:0;border:none;border-radius:12px;background:#2563eb;color:#fff;font-size:13px;font-weight:700;cursor:pointer;display:flex;align-items:center;justify-content:center;gap:7px;transition:background .15s}
    .nc-copy-btn.ok{background:#059669}
    .nc-det{width:100%;background:rgba(15,23,42,.68);border:1px solid rgba(255,255,255,.08);border-radius:13px;overflow:hidden;flex-shrink:0}
    .nc-det summary{list-style:none;padding:10px 12px;display:flex;align-items:center;justify-content:space-between;gap:8px;cursor:pointer;font-size:11.5px;font-weight:600;color:#cbd5e1;width:100%}
    .nc-det summary::-webkit-details-marker{display:none}
    .nc-mini-row{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:9px 12px;border-top:1px solid rgba(255,255,255,.05);cursor:pointer;width:100%}
    .nc-mini-row:hover{background:rgba(255,255,255,.04)}
    .nc-rgrid{display:grid;grid-template-columns:1fr 1fr;gap:7px;padding:0 12px 12px;width:100%}
    .nc-rcell{background:rgba(9,13,22,.65);border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:7px 9px;min-width:0}
    .nc-sync-mini{background:rgba(167,139,250,.15);border:1px solid rgba(167,139,250,.32);color:#c4b5fd;font-size:10.5px;font-weight:700;padding:4px 8px;border-radius:8px;cursor:pointer;white-space:nowrap}
  `;
  document.head.appendChild(st);
}

const _fmt = (n, d = 2) => Number.isFinite(n) ? n.toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d }) : "0.00";
const _fmtDisp = (k, v) => k === "ves" ? `${_fmt(v, 2)} Bs` : k === "cop" ? `${_fmt(v, 0)} COP` : `${META[k].sym}${_fmt(v, 2)}`;
function _getRates() {
  const w = state.wallet || {}, bcv = +w.rateBcv || 0;
  return { bcv, p2p: +w.rateP2P || bcv, eur: +w.rateEurBcv || 0, cop: +w.rate || 0 };
}
function _convert(from, to, amt, r) {
  const n = Math.max(0, Number(String(amt).replace(",", ".")) || 0);
  if (!n || from === to) return n;
  if (from === "usd_p2p" && to === "cop") return r.cop > 0 ? n * r.cop : 0;
  if (from === "cop" && to === "usd_p2p") return r.cop > 0 ? n / r.cop : 0;
  let ves = 0;
  if (from === "ves") ves = n;
  else if (from === "usd_p2p") ves = r.p2p > 0 ? n * r.p2p : 0;
  else if (from === "usd_bcv") ves = r.bcv > 0 ? n * r.bcv : 0;
  else if (from === "eur_bcv") ves = r.eur > 0 ? n * r.eur : 0;
  else if (from === "cop") ves = (r.cop > 0 && r.p2p > 0) ? (n / r.cop) * r.p2p : 0;
  if (!ves) return 0;
  if (to === "ves") return ves;
  if (to === "usd_p2p") return r.p2p > 0 ? ves / r.p2p : 0;
  if (to === "usd_bcv") return r.bcv > 0 ? ves / r.bcv : 0;
  if (to === "eur_bcv") return r.eur > 0 ? ves / r.eur : 0;
  return (r.p2p > 0 && r.cop > 0) ? (ves / r.p2p) * r.cop : 0;
}
function _pairLabel(from, to, r) {
  const u = _convert(from, to, 1, r);
  if (!u) return "Falta tasa";
  if (u >= 0.01) return `1 ${META[from].short} = ${_fmt(u, u >= 100 && to === "cop" ? 0 : 2)} ${META[to].short}`;
  return `1 ${META[to].short} = ${_fmt(1 / u, from === "cop" ? 0 : 2)} ${META[from].short}`;
}

function _renderCalcResults() {
  const r = _getRates(), n = Math.max(0, Number(String(_calcAmt).replace(",", ".")) || 0);
  const outVal = _convert(_calcFrom, _calcTo, n, r);
  const missing = n > 0 && outVal === 0 && _calcFrom !== _calcTo;
  const set = (id, t) => { const el = document.getElementById(id); if (el) el.textContent = t; };
  set("ncOutNum", missing ? "Sin tasa" : _fmtDisp(_calcTo, outVal));
  set("ncRateTxt", _pairLabel(_calcFrom, _calcTo, r));
  const clr = document.getElementById("ncClear"); if (clr) clr.style.visibility = _calcAmt ? "visible" : "hidden";
  const st = document.getElementById("nexoCalcStatus");
  if (st) {
    const dt = localStorage.getItem(EUR_DATE_KEY);
    const sd = dt ? new Date(dt).toLocaleDateString("es-VE", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }) : "Sin fecha";
    st.innerHTML = `<span style="display:inline-block;width:6px;height:6px;border-radius:50%;background:${navigator.onLine ? "#34d399" : "#fbbf24"};margin-right:5px"></span>${navigator.onLine ? "En línea" : "Offline"} · ${sd}`;
  }
  const qEl = document.getElementById("ncQuick");
  if (qEl && qEl.dataset.src !== _calcFrom) {
    qEl.dataset.src = _calcFrom;
    qEl.innerHTML = META[_calcFrom].q.map(([v, l]) => `<button type="button" data-q="${v}">${l}</button>`).join("");
    qEl.querySelectorAll("[data-q]").forEach((b) => b.addEventListener("click", () => {
      _calcAmt = b.dataset.q; const inp = document.getElementById("ncInput"); if (inp) inp.value = _calcAmt; _renderCalcResults();
    }));
  }
  qEl?.querySelectorAll("button").forEach((b) => b.classList.toggle("on", String(_calcAmt) === b.dataset.q));
  const copyBtn = document.getElementById("ncCopyBtn");
  if (copyBtn) copyBtn.dataset.val = outVal.toFixed(META[_calcTo].dec);
  const allEl = document.getElementById("ncAllList");
  if (allEl) {
    allEl.innerHTML = Object.keys(META).filter((k) => k !== _calcFrom && k !== _calcTo).map((k) => {
      const m = META[k], v = _convert(_calcFrom, k, n, r);
      return `<div class="nc-mini-row" data-pick="${k}"><div style="display:flex;align-items:center;gap:8px;min-width:0"><span style="font-size:10px;font-weight:800;padding:4px 7px;border-radius:8px;background:${m.bg};color:${m.col}">${m.short}</span><span style="font-size:12px;color:#cbd5e1;font-weight:600">${m.label}</span></div><span style="font-size:13px;font-weight:800;color:#f8fafc;white-space:nowrap">${n > 0 && !v ? "Sin tasa" : _fmtDisp(k, v)}</span></div>`;
    }).join("");
    allEl.querySelectorAll("[data-pick]").forEach((row) => row.addEventListener("click", () => {
      _calcTo = row.dataset.pick; const sTo = document.getElementById("ncSelTo"); if (sTo) sTo.value = _calcTo; _renderCalcResults();
    }));
  }
  const gap = document.getElementById("ncGap");
  if (gap && r.bcv > 0 && r.p2p > 0) {
    const pct = (((r.p2p - r.bcv) / r.bcv) * 100).toFixed(2), useBcv = _calcFrom === "usd_bcv" || _calcTo === "usd_bcv";
    const bcvAmt = _calcFrom === "usd_bcv" ? n : _convert(_calcFrom, "usd_bcv", n, r);
    gap.style.display = "block";
    gap.innerHTML = (useBcv && n > 0) ? `Brecha <strong style="color:#60a5fa">+${pct}%</strong> · $${_fmt(bcvAmt)} a BCV = <strong style="color:#fbbf24">$${_fmt((bcvAmt * r.bcv) / r.p2p)} USDT</strong> reales` : `Brecha BCV/P2P: <strong style="color:#60a5fa">+${pct}%</strong> · ${_fmt(r.bcv)} vs ${_fmt(r.p2p)} Bs`;
  } else if (gap) gap.style.display = "none";
  const eIn = document.getElementById("ncEurIn"); if (eIn && document.activeElement !== eIn) eIn.value = r.eur > 0 ? r.eur.toFixed(2) : "";
  set("ncRateSum", `Tasas activas · € ${r.eur > 0 ? _fmt(r.eur) : "—"}`);
  set("ncRP2p", r.p2p > 0 ? `${_fmt(r.p2p)} Bs` : "—"); set("ncRBcv", r.bcv > 0 ? `${_fmt(r.bcv)} Bs` : "—"); set("ncRCop", r.cop > 0 ? `${_fmt(r.cop, 0)} COP` : "—");
}

export function closeRateCalculatorModal(immediate = false) {
  const w = document.getElementById("nexoCalcModal"); if (!w) return;
  if (_calcEsc) { document.removeEventListener("keydown", _calcEsc); _calcEsc = null; }
  if (immediate) { w.remove(); _calcClosing = false; return; }
  if (_calcClosing) return; _calcClosing = true;
  w.classList.remove("open"); w.style.opacity = "0";
  const s = document.getElementById("nexoCalcSheet"); if (s) { s.style.transition = "transform .22s ease-in"; s.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _calcClosing = false; }, 230);
}

export function openRateCalculatorModal() {
  injectUnifiedUiCss(); _injectCalcCss(); _injectCalcCss2(); loadCachedEurBcv(); closeRateCalculatorModal(true);
  const opts = (sel) => Object.entries(META).map(([k, m]) => `<option value="${k}" ${k === sel ? "selected" : ""}>${m.label}</option>`).join("");
  const wrap = document.createElement("div"); wrap.id = "nexoCalcModal"; wrap.className = "nexo-sheet-bg";
  wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true");
  wrap.onclick = (e) => { if (e.target === wrap) closeRateCalculatorModal(); };
  wrap.innerHTML = `<div id="nexoCalcSheet" class="nexo-sheet-panel">
    <div id="nexoCalcHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div style="display:flex;align-items:center;gap:10px;min-width:0">
          <button type="button" id="btnCalcBack" class="nexo-sheet-icbtn" title="Volver">‹</button>
          <div style="min-width:0"><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Conversor de Tasas</div><div id="nexoCalcStatus" style="font-size:11px;color:#94a3b8">Cargando...</div></div>
        </div>
        <button type="button" id="btnCalcClose" class="nexo-sheet-icbtn">✕</button>
      </div>
    </div>
    <div id="nexoCalcBody" class="nexo-sheet-scroll">
      <div class="nc-stack">
        <div class="nc-card src"><div class="nc-top"><span class="nc-lbl">Tú tienes (De)</span><span style="font-size:10px;color:#64748b">Escribe un monto</span></div>
          <div class="nc-val-row"><select id="ncSelFrom" class="nc-sel">${opts(_calcFrom)}</select><div class="nc-inp-wrap"><input id="ncInput" class="nc-input nc-no-spin" type="number" inputmode="decimal" step="any" value="${_calcAmt}" placeholder="0.00" /><button type="button" id="ncClear" class="nc-clr" title="Borrar">✕</button></div></div>
          <div id="ncQuick" class="nc-chips"></div>
        </div>
        <div class="nc-swap-row"><button type="button" id="ncSwap" class="nc-swap-btn" title="Invertir monedas">⇅</button></div>
        <div class="nc-card"><div class="nc-top"><span class="nc-lbl">Recibes (A)</span><span id="ncRateTxt" class="nc-rate-txt">—</span></div>
          <div class="nc-val-row"><select id="ncSelTo" class="nc-sel">${opts(_calcTo)}</select><div id="ncOutNum" class="nc-out-num">0.00</div></div>
        </div>
      </div>
      <button type="button" id="ncCopyBtn" class="nc-copy-btn">Copiar resultado</button>
      <div id="ncGap" style="font-size:11px;color:#94a3b8;padding:8px 10px;border-radius:11px;background:rgba(59,130,246,.08);border:1px solid rgba(59,130,246,.18);text-align:center"></div>
      <details class="nc-det"><summary><span>Ver las otras monedas</span><span class="nc-chev"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span></summary><div id="ncAllList"></div></details>
      <details class="nc-det"><summary><span id="ncRateSum">Tasas activas</span><span class="nc-chev"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg></span></summary>
        <div class="nc-rgrid">
          <div class="nc-rcell"><div style="font-size:9.5px;color:#34d399;font-weight:700">USD P2P</div><div id="ncRP2p" style="font-size:12.5px;font-weight:700;color:#f8fafc;margin-top:2px">—</div></div>
          <div class="nc-rcell"><div style="font-size:9.5px;color:#60a5fa;font-weight:700">USD BCV</div><div id="ncRBcv" style="font-size:12.5px;font-weight:700;color:#f8fafc;margin-top:2px">—</div></div>
          <div class="nc-rcell"><div style="font-size:9.5px;color:#a78bfa;font-weight:700">EUR BCV (EDIT.)</div><input id="ncEurIn" class="nc-no-spin" type="number" inputmode="decimal" step="0.01" style="width:100%;background:transparent;border:none;outline:none;color:#f8fafc;font-size:12.5px;font-weight:700;margin-top:2px;padding:0" /></div>
          <div class="nc-rcell"><div style="font-size:9.5px;color:#38bdf8;font-weight:700">COP / USD</div><div id="ncRCop" style="font-size:12.5px;font-weight:700;color:#f8fafc;margin-top:2px">—</div></div>
        </div><div style="padding:0 12px 12px"><button type="button" id="btnSyncEur" class="nc-sync-mini" style="width:100%;padding:8px;font-size:11.5px">↻ Actualizar tasa EUR BCV</button></div>
      </details>
    </div>
  </div>`;
  document.body.appendChild(wrap); requestAnimationFrame(() => wrap.classList.add("open"));
  attachSheetDrag({ backdrop: wrap, sheet: document.getElementById("nexoCalcSheet"), handle: document.getElementById("nexoCalcHandle"), scrollEl: document.getElementById("nexoCalcBody"), onClose: closeRateCalculatorModal });
  const sF = document.getElementById("ncSelFrom"), sT = document.getElementById("ncSelTo"), inp = document.getElementById("ncInput");
  sF?.addEventListener("change", () => { if (sF.value === _calcTo) { _calcTo = _calcFrom; sT.value = _calcTo; } _calcFrom = sF.value; _renderCalcResults(); });
  sT?.addEventListener("change", () => { if (sT.value === _calcFrom) { _calcFrom = _calcTo; sF.value = _calcFrom; } _calcTo = sT.value; _renderCalcResults(); });
  document.getElementById("ncSwap")?.addEventListener("click", () => { const t = _calcFrom; _calcFrom = _calcTo; _calcTo = t; sF.value = _calcFrom; sT.value = _calcTo; _renderCalcResults(); });
  document.getElementById("ncClear")?.addEventListener("click", () => { _calcAmt = ""; inp.value = ""; inp.focus(); _renderCalcResults(); });
  inp?.addEventListener("input", () => { _calcAmt = inp.value; _renderCalcResults(); }); inp?.addEventListener("focus", () => inp.select());
  let _copyT = null;
  document.getElementById("ncCopyBtn")?.addEventListener("click", (e) => {
    const btn = e.currentTarget;
    const v = btn.dataset.val || "0";
    navigator.clipboard?.writeText(v).catch(() => {});
    btn.classList.add("ok");
    btn.textContent = "Copiado: " + v;
    clearTimeout(_copyT);
    _copyT = setTimeout(() => {
      if (!btn.isConnected) return;
      btn.classList.remove("ok");
      btn.textContent = "Copiar resultado";
    }, 1100);
  });
  document.getElementById("btnCalcBack")?.addEventListener("click", (e) => { e.stopPropagation(); closeRateCalculatorModal(true); window.openToolsDrawer?.(); });
  document.getElementById("btnCalcClose")?.addEventListener("click", (e) => { e.stopPropagation(); closeRateCalculatorModal(); });
  document.getElementById("ncEurIn")?.addEventListener("change", (e) => updateEurBcvManual(e.target.value));
  document.getElementById("btnSyncEur")?.addEventListener("click", async (e) => {
    e.preventDefault(); e.stopPropagation();
    const btn = e.currentTarget;
    btn.disabled = true; btn.textContent = "Actualizando...";
    try { await syncEurBcvRate(false); }
    finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = "↻ Actualizar tasa EUR BCV"; } }
  });
  _calcEsc = (e) => { if (e.key === "Escape") closeRateCalculatorModal(); }; document.addEventListener("keydown", _calcEsc);
  _renderCalcResults(); if (!(Number(state.wallet?.rateEurBcv) > 0) && navigator.onLine) syncEurBcvRate(true);
}
window.syncEurBcvRate = syncEurBcvRate; window.updateEurBcvManual = updateEurBcvManual;
window.openRateCalculatorModal = openRateCalculatorModal; window.closeRateCalculatorModal = closeRateCalculatorModal;
loadCachedEurBcv();
