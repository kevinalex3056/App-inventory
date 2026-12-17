import { state } from "../state.js";
import { applyPrivacyMask, isPrivacyOn } from "./privacy-mode.js";
import { injectUnifiedUiCss, attachSheetDrag, upgradeModalToSheet } from "./sheet-drag.js";

const IC_GRID = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="3" width="7" height="7" rx="1.8"/><rect x="14" y="14" width="7" height="7" rx="1.8"/><rect x="3" y="14" width="7" height="7" rx="1.8"/></svg>`;
const IC_CARD = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="5" width="20" height="14" rx="2.5"/><line x1="2" y1="10" x2="22" y2="10"/></svg>`;
const IC_SWAP = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7 16V4m0 0L3 8m4-4l4 4"/><path d="M17 8v12m0 0l4-4m-4 4l-4-4"/></svg>`;
const IC_SCAN = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>`;
const IC_USER = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>`;
const IC_X = `<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`;

let _closing = false, _escFn = null;

function _injectToolCardsCss() {
  if (document.getElementById("nexoToolCardsCss")) return;
  const st = document.createElement("style");
  st.id = "nexoToolCardsCss";
  st.textContent = `.nexo-tool-card{text-align:left;background:rgba(25,33,52,.78);border:1px solid rgba(255,255,255,.08);border-radius:17px;padding:13px;cursor:pointer;color:#f8fafc;transition:transform .14s,border-color .16s,background .16s;display:flex;flex-direction:column;gap:9px;min-height:110px}.nexo-tool-card:hover{background:rgba(30,41,64,.95);transform:translateY(-1px)}.nexo-tool-card:active{transform:scale(.97)}.nexo-tool-card.dim{background:rgba(19,25,39,.58);border-color:rgba(255,255,255,.05);color:#94a3b8}.nexo-tool-ic{width:38px;height:38px;border-radius:12px;display:grid;place-items:center;flex-shrink:0}`;
  document.head.appendChild(st);
}

export function injectHeaderActions() {
  injectUnifiedUiCss();
  _injectToolCardsCss();
  const settingsBtn = document.getElementById("settingsBtn");
  const parent = settingsBtn?.parentElement;
  if (!parent || document.getElementById("nexoHeaderPill")) return;

  const pill = document.createElement("div");
  pill.id = "nexoHeaderPill";
  pill.className = "nexo-hdr-pill";

  const privBtn = document.createElement("button");
  privBtn.id = "btnPrivacyToggle"; privBtn.type = "button";
  privBtn.onclick = () => window.togglePrivacyMode?.();

  const sep1 = document.createElement("span"); sep1.className = "nexo-hdr-sep";

  const toolsBtn = document.createElement("button");
  toolsBtn.id = "btnToolsDrawer"; toolsBtn.type = "button"; toolsBtn.title = "Herramientas y Módulos";
  toolsBtn.innerHTML = `${IC_GRID}<span id="toolsAlertDot" style="display:none;position:absolute;top:6px;right:6px;width:6px;height:6px;border-radius:50%;background:#f59e0b;box-shadow:0 0 8px #f59e0b"></span>`;
  toolsBtn.onclick = () => openToolsDrawer();

  const sep2 = document.createElement("span"); sep2.className = "nexo-hdr-sep";

  parent.insertBefore(pill, settingsBtn);
  pill.append(privBtn, sep1, toolsBtn, sep2, settingsBtn);
  applyPrivacyMask();
  updateToolsBadge();
}

export function updateToolsBadge() {
  const dot = document.getElementById("toolsAlertDot");
  if (!dot) return;
  const pending = (state.receivables || []).filter((r) => (Number(r.totalUsd) - Number(r.paidUsd || 0)) > 0.01);
  dot.style.display = pending.length ? "block" : "none";
}

function _openExchangeGapDraggable() {
  closeToolsDrawer(true);
  window.openExchangeGapModal?.();
  setTimeout(() => upgradeModalToSheet({ title: "Brecha y Protección de Margen", showBack: true }), 40);
}

export function closeToolsDrawer(immediate = false) {
  const wrap = document.getElementById("nexoToolsDrawer");
  if (!wrap) return;
  if (_escFn) { document.removeEventListener("keydown", _escFn); _escFn = null; }
  if (immediate) { wrap.remove(); _closing = false; return; }
  if (_closing) return;
  _closing = true;
  wrap.classList.remove("open");
  wrap.style.opacity = "0";
  const sh = document.getElementById("nexoToolsSheet");
  if (sh) { sh.style.transition = "transform .22s cubic-bezier(.4,0,1,1)"; sh.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { wrap.remove(); _closing = false; }, 230);
}

export function openToolsDrawer() {
  injectUnifiedUiCss();
  _injectToolCardsCss();
  closeToolsDrawer(true);
  const pendList = (state.receivables || []).filter((r) => (Number(r.totalUsd) - Number(r.paidUsd || 0)) > 0.01);
  const pendSum = pendList.reduce((a, r) => a + Math.max(0, Number(r.totalUsd) - Number(r.paidUsd || 0)), 0);
  const bcv = Number(state.wallet?.rateBcv || 0), p2p = Number(state.wallet?.rateP2P || 0);
  const gapPct = (bcv > 0 && p2p > 0) ? ((p2p - bcv) / bcv) * 100 : null;
  const pendBadge = pendList.length
    ? `<span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(245,158,11,.16);color:#fbbf24;border:1px solid rgba(245,158,11,.28)">${pendList.length} · ${isPrivacyOn() ? "•••" : "$" + pendSum.toFixed(0)}</span>`
    : `<span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:600;background:rgba(16,185,129,.12);color:#34d399">Al día</span>`;
  const gapBadge = gapPct !== null
    ? `<span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(59,130,246,.16);color:#60a5fa;border:1px solid rgba(59,130,246,.28)">${gapPct >= 0 ? "+" : ""}${gapPct.toFixed(1)}%</span>`
    : "";

  const wrap = document.createElement("div");
  wrap.id = "nexoToolsDrawer"; wrap.className = "nexo-sheet-bg";
  wrap.setAttribute("role", "dialog"); wrap.setAttribute("aria-modal", "true");
  wrap.onclick = (e) => { if (e.target === wrap) closeToolsDrawer(); };

  wrap.innerHTML = `
    <div id="nexoToolsSheet" class="nexo-sheet-panel">
      <div id="nexoToolsHandle" class="nexo-sheet-handle">
        <div class="nexo-sheet-pill"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
          <div>
            <div style="font-size:16px;font-weight:700;color:#f8fafc">Centro de Herramientas</div>
            <div style="font-size:11.5px;color:#94a3b8;margin-top:2px">Desliza hacia abajo para cerrar</div>
          </div>
          <button type="button" id="btnCloseTools" class="nexo-sheet-icbtn">${IC_X}</button>
        </div>
      </div>
      <div class="nexo-sheet-scroll">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <button type="button" class="nexo-tool-card" style="border-color:rgba(16,185,129,.26)" onclick="window.closeToolsDrawer(true);window.openReceivablesModal?.()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(16,185,129,.25)">${IC_CARD}</span>${pendBadge}</div>
            <div><div style="font-size:13px;font-weight:700">Cuentas Cobrar/Pagar</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">Fiados, abonos y WhatsApp</div></div>
          </button>
          <button type="button" class="nexo-tool-card" style="border-color:rgba(59,130,246,.28)" onclick="window._openExchangeGapDraggable()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(59,130,246,.16);color:#60a5fa;border:1px solid rgba(59,130,246,.28)">${IC_SWAP}</span>${gapBadge}</div>
            <div><div style="font-size:13px;font-weight:700">Brecha y Precios</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">Protección BCV vs P2P</div></div>
          </button>
          
          <button type="button" class="nexo-tool-card" style="border-color:rgba(167,139,250,.3)" onclick="window.closeToolsDrawer(true);window.openRateCalculatorModal?.()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(167,139,250,.16);color:#a78bfa;border:1px solid rgba(167,139,250,.28)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="10" x2="8.01" y2="10"/><line x1="12" y1="10" x2="12.01" y2="10"/><line x1="16" y1="10" x2="16.01" y2="10"/><line x1="8" y1="14" x2="8.01" y2="14"/><line x1="12" y1="14" x2="12.01" y2="14"/><line x1="16" y1="14" x2="16.01" y2="18"/><line x1="8" y1="18" x2="12" y2="18"/></svg></span><span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(167,139,250,.14);color:#c4b5fd">${Number(state.wallet?.rateEurBcv) > 0 ? "€ " + Number(state.wallet.rateEurBcv).toFixed(1) : "EUR"}</span></div>
            <div><div style="font-size:13px;font-weight:700">Calculadora Tasas</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">P2P, BCV, EUR, Bs y COP</div></div>
          </button>
          <button type="button" class="nexo-tool-card" style="border-color:rgba(245,158,11,.3)" onclick="window.closeToolsDrawer(true);window.openImportModal?.()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(245,158,11,.15);color:#fbbf24;border:1px solid rgba(245,158,11,.3)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg></span><span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(245,158,11,.14);color:#fde68a">Lote</span></div>
            <div><div style="font-size:13px;font-weight:700">Importación y Costo</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">USA USDT · VE BCV → P2P</div></div>
          </button>
          <button type="button" class="nexo-tool-card" style="border-color:rgba(52,211,153,.32)" onclick="window.closeToolsDrawer(true);window.openLedgerStatementModal?.()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(16,185,129,.3)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg></span><span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(16,185,129,.14);color:#6ee7b7">CSV/PDF</span></div>
            <div><div style="font-size:13px;font-weight:700">Extracto Contable</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">Libro, conciliación y P&L</div></div>
          </button>
      <button type="button" class="nexo-tool-card" style="border-color:rgba(56,189,248,.32)" onclick="window.closeToolsDrawer(true);window.openImeiPassportModal?.()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(14,165,233,.15);color:#38bdf8;border:1px solid rgba(14,165,233,.3)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg></span><span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(14,165,233,.14);color:#6ee7b7">CSV/PDF</span></div>
            <div><div style="font-size:13px;font-weight:700">Hoja de Vida IMEI</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">Libro, conciliación y P&L</div></div>
          </button>
      <button type="button" class="nexo-tool-card" style="border-color:rgba(167,139,250,.32)" onclick="window.closeToolsDrawer(true);window.openCrmModal?.()">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(139,92,246,.15);color:#a78bfa;border:1px solid rgba(139,92,246,.3)"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="16" y2="17"/></svg></span><span style="padding:3px 8px;border-radius:99px;font-size:10px;font-weight:700;background:rgba(139,92,246,.14);color:#6ee7b7">CSV/PDF</span></div>
            <div><div style="font-size:13px;font-weight:700">Directorio CRM</div><div style="font-size:11px;color:#94a3b8;margin-top:2px">Libro, conciliación y P&L</div></div>
          </button>
          <button type="button" class="nexo-tool-card dim" onclick="window.showToast?.('Disponible en Fase 4 · Hoja de Vida IMEI')">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(148,163,184,.1);color:#94a3b8;border:1px solid rgba(255,255,255,.06)">${IC_SCAN}</span><span style="font-size:9.5px;padding:2px 7px;border-radius:99px;background:rgba(255,255,255,.06)">Fase 4</span></div>
            <div><div style="font-size:13px;font-weight:700;color:#cbd5e1">Trazabilidad IMEI</div><div style="font-size:11px;margin-top:2px">Historial por serial</div></div>
          </button>
          <button type="button" class="nexo-tool-card dim" onclick="window.showToast?.('Disponible en Fase 4 · Directorio CRM')">
            <div style="display:flex;justify-content:space-between;align-items:center;width:100%"><span class="nexo-tool-ic" style="background:rgba(148,163,184,.1);color:#94a3b8;border:1px solid rgba(255,255,255,.06)">${IC_USER}</span><span style="font-size:9.5px;padding:2px 7px;border-radius:99px;background:rgba(255,255,255,.06)">Fase 4</span></div>
            <div><div style="font-size:13px;font-weight:700;color:#cbd5e1">Directorio CRM</div><div style="font-size:11px;margin-top:2px">Clientes VIP y prov.</div></div>
          </button>
        </div>
      </div>
    </div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("open"));
  attachSheetDrag({ backdrop: wrap, sheet: document.getElementById("nexoToolsSheet"), handle: document.getElementById("nexoToolsHandle"), onClose: closeToolsDrawer });
  document.getElementById("btnCloseTools")?.addEventListener("click", (e) => { e.stopPropagation(); closeToolsDrawer(); });
  _escFn = (e) => { if (e.key === "Escape") closeToolsDrawer(); };
  document.addEventListener("keydown", _escFn);
}

window._openExchangeGapDraggable = _openExchangeGapDraggable;
window.openToolsDrawer = openToolsDrawer;
window.closeToolsDrawer = closeToolsDrawer;

window.updateToolsBadge = updateToolsBadge;
