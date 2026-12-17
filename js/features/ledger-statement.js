import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";
import { EVENT_LABELS, ALL_ACCS, isBsAcc, classifyMove, resolveLegacyNativeDelta, moveUsdEquiv, getSortedMovs, computeReconciliation, applyAccountReconciliation, buildLedgerCsv } from "./ledger.js";

let _stTab = "movs", _stMonth = "all", _stAcc = "all", _stEvt = "all", _stQ = "", _hideRev = false, _stEsc = null, _stClosing = false;
const _esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const _fmt = (n, d = 2) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const _accLbl = (a) => ({ usd: "USD Efectivo", usdt: "USDT", zinli: "Zinli", mercantil: "Mercantil (Bs)", bdv: "BDV (Bs)", bs_cash: "Bs Efectivo", cop: "COP", inventario: "Inventario (no caja)" }[a] || String(a || "").toUpperCase());
const _fmtNative = (amt, acc) => isBsAcc(acc) ? `${amt < 0 ? "-" : "+"}Bs ${_fmt(Math.abs(amt))}` : acc === "cop" ? `${amt < 0 ? "-" : "+"}${_fmt(Math.abs(amt), 0)} COP` : `${amt < 0 ? "-" : "+"}$${_fmt(Math.abs(amt))}`;
const _fmtBal = (amt, acc) => {
  const neg = amt < 0 ? "-" : "", abs = Math.abs(amt);
  return isBsAcc(acc) ? `${neg}Bs ${_fmt(abs)}` : acc === "cop" ? `${neg}${_fmt(abs, 0)} COP` : `${neg}$${_fmt(abs)}`;
};

function _injectStmtCss() {
  if (document.getElementById("nexoStmtCss")) return;
  const st = document.createElement("style"); st.id = "nexoStmtCss";
  st.textContent = `
    #nexoStmtSheet{max-width:520px!important;width:100%!important;box-sizing:border-box!important}
    #nexoStmtSheet *{box-sizing:border-box}
    #nexoStmtSheet .nexo-sheet-icbtn{flex:0 0 32px!important;width:32px!important;height:32px!important;border-radius:50%!important;padding:0!important;display:grid!important;place-items:center!important}
    #nexoStmtBody{display:flex!important;flex-direction:column!important;gap:10px;overflow-x:hidden;overflow-y:auto}
    .ns-seg{display:grid;grid-template-columns:repeat(3,1fr);gap:3px;padding:3px;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.07);border-radius:12px}
    .ns-seg button{border:none;background:transparent;color:#94a3b8;font-size:11.5px;font-weight:700;padding:8px 4px;border-radius:9px;cursor:pointer}
    .ns-seg button.on{background:#2563eb;color:#fff}
    .ns-flt{display:grid;grid-template-columns:1fr 1fr 1fr;gap:6px}
    .ns-in{color-scheme:dark;width:100%;height:34px;background:rgba(9,13,22,.82);border:1px solid rgba(255,255,255,.11);border-radius:9px;color:#f8fafc;font-size:11.5px;padding:0 8px}
    .ns-card{background:rgba(19,27,44,.88);border:1px solid rgba(255,255,255,.08);border-radius:13px;padding:10px 12px;display:flex;flex-direction:column;gap:6px}
    .ns-row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:8px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:12px}
    .ns-row:last-child{border-bottom:none}
    .ns-tag{display:inline-block;padding:1px 6px;border-radius:99px;font-size:9.5px;font-weight:700;background:rgba(59,130,246,.16);color:#93c5fd;margin-right:4px}
    .ns-tag.rev{background:rgba(239,68,68,.18);color:#fca5a5}
    .ns-tag.contra{background:rgba(245,158,11,.18);color:#fde68a}
    .ns-tag.ok{background:rgba(16,185,129,.18);color:#6ee7b7}
    .ns-tag.warn{background:rgba(245,158,11,.18);color:#fcd34d}
    .ns-tag.err{background:rgba(239,68,68,.2);color:#fca5a5}
    .ns-btns{display:grid;grid-template-columns:1fr 1fr 1fr;gap:7px}
    .ns-btn{height:36px;border:none;border-radius:10px;font-size:11.5px;font-weight:700;cursor:pointer;background:rgba(255,255,255,.07);color:#f8fafc;border:1px solid rgba(255,255,255,.12)}
    .ns-btn.pri{background:#059669;border-color:transparent}
    .ns-btn.blue{background:#2563eb;border-color:transparent}
    .ns-btn.sm{height:28px;padding:0 10px;font-size:10.5px;border-radius:8px;width:auto}
    .ns-kpi{display:flex;justify-content:space-between;font-size:12.5px;padding:3px 0}
    .ns-rec-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px;background:rgba(9,13,22,.45);border-radius:9px;padding:7px 8px;font-size:10.5px}
    .ns-rec-grid span{display:block;color:#94a3b8;font-size:9.5px}
    .ns-rec-grid b{color:#e2e8f0;font-variant-numeric:tabular-nums}
  `;
  document.head.appendChild(st);
}
function _filteredMovs() {
  const q = _stQ.trim().toLowerCase();
  return getSortedMovs({ includeReversed: !_hideRev }).filter((m) => {
    if (_stMonth !== "all" && String(m.date || "").slice(0, 7) !== _stMonth) return false;
    if (_stAcc !== "all" && m.acc !== _stAcc && m.from !== _stAcc && m.to !== _stAcc) return false;
    if (_stEvt !== "all" && classifyMove(m) !== _stEvt) return false;
    if (q && !`${m.desc || ""} ${m.cat || ""} ${m.imei || ""} ${m.saleId || ""}`.toLowerCase().includes(q)) return false;
    return true;
  });
}
function _computeStatement() {
  const mKey = _stMonth, sales = (state.hist || []).filter((h) => mKey === "all" || String(h.date || "").slice(0, 7) === mKey);
  let revenue = 0, cogs = 0;
  sales.forEach((h) => { revenue += +h.sell || 0; cogs += (+h.cost || 0) + (+h.ship || 0) + (+(h.extraCost || h.snapshot?.extraCost) || 0); });
  const cf = { compra_inv: 0, flete: 0, taller: 0, cobro_cxc: 0, pago_cxp: 0, apartado: 0, opex: 0, ingreso_manual: 0, cambio: 0, trade_in: 0, reversos: 0, aperturas: 0, arqueos: 0, otros: 0 };
  (state.movs || []).filter((m) => mKey === "all" || String(m.date || "").slice(0, 7) === mKey).forEach((m) => {
    if (m.reversed) return;
    const ev = classifyMove(m), u = moveUsdEquiv(m), s = m.type === "gasto" ? -1 : 1;
    if (ev === "reverso") { cf.reversos += s * u; return; }
    if (ev === "venta") return;
    if (ev === "apertura") { cf.aperturas += s * u; return; }
    if (ev === "arqueo") {
      if (m.affectsPnL) { if (m.type === "gasto") cf.opex += u; else cf.ingreso_manual += u; }
      else cf.arqueos += s * u;
      return;
    }
    if (ev === "compra_inv") cf.compra_inv += u;
    else if (ev === "flete") cf.flete += u;
    else if (ev === "taller") cf.taller += u;
    else if (ev === "cobro_cxc") cf.cobro_cxc += s * u;
    else if (ev === "pago_cxp") cf.pago_cxp += s * u;
    else if (ev === "apartado") cf.apartado += s * u;
    else if (ev === "cambio_divisa" || ev === "transferencia") cf.cambio += u;
    else if (ev === "trade_in") cf.trade_in += u;
    else if (ev === "gasto_op") cf.opex += u;
    else if (ev === "ingreso_manual") cf.ingreso_manual += u;
    else cf.otros += s * u;
  });
  const gross = revenue - cogs, net = gross - cf.opex;
  const gPct = revenue > 0 ? (gross / revenue) * 100 : 0, nPct = revenue > 0 ? (net / revenue) * 100 : 0;
  return { revenue, cogs, gross, gPct, net, nPct, cf, salesCount: sales.length, voidedCount: (state.voidedSales || []).length };
}
function _renderMovsTab(movs) {
  if (!movs.length) return `<div class="ns-card" style="text-align:center;color:#64748b;font-size:12px;padding:22px">Sin movimientos para estos filtros.</div>`;
  return `<div class="ns-card">${movs.slice(0, 150).map((m) => {
    const ev = classifyMove(m), nat = resolveLegacyNativeDelta(m), u = moveUsdEquiv(m);
    const rt = m.rateUsed && m.rateUsed !== 1 ? ` · Tasa ${_fmt(m.rateUsed)}${m.bsRateType ? ` ${m.bsRateType.toUpperCase()}` : ""}` : "";
    const bal = m.balanceAfter != null ? ` · Saldo ${_fmtBal(m.balanceAfter, m.acc)}` : "";
    const tagCls = m.reversed ? "rev" : ev === "reverso" ? "contra" : ev === "apertura" ? "ok" : ev === "arqueo" ? "warn" : "";
    const valTxt = m.type === "transfer" ? `−${_fmtBal(Math.abs(m.amt), m.from)} → +${_fmtBal(Math.abs(m.amtIn), m.to)}` : _fmtNative(nat, m.acc);
    const col = m.reversed ? "#64748b" : m.type === "transfer" ? "#93c5fd" : nat >= 0 ? "#34d399" : "#f87171";
    const canRev = !m.reversed && ev !== "reverso" && typeof window.undoMove === "function";
    return `<div class="ns-row" style="${m.reversed ? "opacity:.6" : ""}">
      <div style="min-width:0;flex:1">
        <div><span class="ns-tag ${tagCls}">${m.reversed ? "REVERTIDO" : (EVENT_LABELS[ev] || ev)}</span><span style="color:#f8fafc;font-weight:600">${_esc(m.desc || m.cat)}</span></div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:2px">${_esc(String(m.date || "").replace("T", " ").slice(0, 16))} · ${_esc(_accLbl(m.acc))}${rt}${bal}${m.imei ? ` · IMEI ${_esc(m.imei)}` : ""}</div>
      </div>
      <div style="text-align:right;white-space:nowrap">
        <div style="font-weight:800;color:${col}">${valTxt}</div>
        <div style="font-size:10px;color:#94a3b8">≈ $${_fmt(u)} USDT${canRev ? ` · <a href="#" data-rev="${_esc(m.id)}" style="color:#fca5a5;text-decoration:none">Revertir</a>` : ""}</div>
      </div>
    </div>`;
  }).join("")}${movs.length > 150 ? `<div style="font-size:10.5px;color:#94a3b8;text-align:center;padding-top:4px">Mostrando 150 de ${movs.length}. Exporta CSV para ver todos.</div>` : ""}</div>`;
}
function _openArqueoDialog(row) {
  document.getElementById("nexoArqueoModal")?.remove();
  const ov = document.createElement("div");
  ov.id = "nexoArqueoModal";
  ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true");
  ov.style.cssText = "position:fixed;inset:0;z-index:10040;background:rgba(4,7,14,.78);backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px";
  const isOpening = !row.hasOpening;
  ov.innerHTML = `<div style="width:100%;max-width:410px;background:rgba(19,27,44,.99);border:1px solid rgba(255,255,255,.14);border-radius:18px;padding:16px;color:#f8fafc;box-shadow:0 24px 70px rgba(0,0,0,.8)">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
      <div><div style="font-size:14.5px;font-weight:800">${isOpening ? "Saldo inicial · " : "Arqueo de caja · "}${_esc(_accLbl(row.acc))}</div><div style="font-size:11px;color:#94a3b8">${isOpening ? "Fija la línea base real del libro (no afecta P&L)" : "Compara tu banco/efectivo real contra el libro"}</div></div>
      <button type="button" id="arqClose" class="ns-btn sm" style="border-radius:50%;width:28px;padding:0">✕</button>
    </div>
    <div class="ns-rec-grid" style="margin-bottom:10px;grid-template-columns:1fr 1fr">
      <div><span>Saldo en Billetera</span><b>${_fmtBal(row.realBalance, row.acc)}</b></div>
      <div><span>Saldo teórico Libro</span><b>${_fmtBal(row.ledgerNet, row.acc)}</b></div>
    </div>
    <form id="arqForm" style="display:flex;flex-direction:column;gap:9px">
      <div><label style="font-size:11px;color:#cbd5e1;display:block;margin-bottom:4px">Saldo REAL en tu banco / wallet ahora</label><input id="arqVal" class="ns-in" type="number" step="any" required value="${row.realBalance}" inputmode="decimal" /></div>
      <div><label style="font-size:11px;color:#cbd5e1;display:block;margin-bottom:4px">Motivo / nota (opcional)</label><input id="arqReason" class="ns-in" type="text" placeholder="${isOpening ? "Saldo previo al libro contable" : "Ej: comisión bancaria, vuelto..."}" /></div>
      ${isOpening ? "" : `<label style="font-size:11px;color:#cbd5e1;display:flex;align-items:center;gap:6px"><input id="arqPnl" type="checkbox" /> Contar diferencia en P&L (gasto/ingreso operativo)</label>`}
      <div id="arqPreview" style="font-size:11px;line-height:1.4;padding:8px 10px;border-radius:9px;background:rgba(37,99,235,.12);border:1px solid rgba(59,130,246,.28);color:#bfdbfe"></div>
      <div style="display:flex;gap:8px;justify-content:flex-end;margin-top:2px">
        <button type="button" id="arqCancel" class="ns-btn sm">Cancelar</button>
        <button type="submit" class="ns-btn sm pri">${isOpening ? "Fijar apertura" : "Guardar arqueo"}</button>
      </div>
    </form>
  </div>`;
  const close = () => { document.removeEventListener("keydown", onEsc, true); ov.remove(); };
  const onEsc = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(); } };
  document.addEventListener("keydown", onEsc, true);
  ov.onclick = (e) => { if (e.target === ov) close(); };
  document.body.appendChild(ov);
  const valIn = ov.querySelector("#arqVal"), prevEl = ov.querySelector("#arqPreview");
  const updatePrev = () => {
    const v = parseFloat(String(valIn.value || "").replace(",", "."));
    if (!Number.isFinite(v)) { prevEl.textContent = "Ingresa un monto numérico válido."; return; }
    const dw = v - row.realBalance, dl = v - row.ledgerNet;
    const parts = [];
    parts.push(Math.abs(dw) < 0.005 ? "Billetera: sin cambio." : `Billetera: se ajustará ${_fmtNative(dw, row.acc)} → ${_fmtBal(v, row.acc)}.`);
    parts.push(Math.abs(dl) < 0.005 ? "Libro: ya coincide exacto." : `Libro: registrará ${isOpening ? "Saldo inicial" : "Ajuste arqueo"} de ${_fmtNative(dl, row.acc)}.`);
    prevEl.textContent = parts.join(" ");
  };
  valIn.addEventListener("input", updatePrev); updatePrev();
  ov.querySelector("#arqClose").onclick = close;
  ov.querySelector("#arqCancel").onclick = close;
  ov.querySelector("#arqForm").onsubmit = async (e) => {
    e.preventDefault();
    const counted = parseFloat(String(valIn.value || "").replace(",", "."));
    if (!Number.isFinite(counted)) { window.showToast?.("Monto inválido"); return; }
    const reason = ov.querySelector("#arqReason").value || "";
    const incPnl = !!ov.querySelector("#arqPnl")?.checked;
    window.pushUndo?.(`${isOpening ? "Apertura" : "Arqueo"} · ${_accLbl(row.acc)}`);
    const res = applyAccountReconciliation(row.acc, counted, { reason, includeInPnL: incPnl });
    close();
    await window.saveAll?.();
    window.render?.();
    renderLedgerStatement();
    window.showToast?.(res?.mov ? `${res.isOpening ? "Apertura" : "Arqueo"} guardado · ${_accLbl(row.acc)} cuadrada` : `${_accLbl(row.acc)} ya estaba cuadrada`, true);
  };
  setTimeout(() => valIn.focus(), 40);
}
function _renderReconTab() {
  const rowsAll = computeReconciliation(_stMonth);
  const rows = _stAcc === "all" ? rowsAll : rowsAll.filter((r) => r.acc === _stAcc);
  const totReal = rowsAll.reduce((s, r) => s + r.realUsdEquiv, 0);
  const totLed = rowsAll.reduce((s, r) => s + r.ledgerUsdEquiv, 0);
  const totDiff = Number((totReal - totLed).toFixed(2));
  const okCount = rowsAll.filter((r) => r.status === "cuadrada").length;
  const sinAp = rowsAll.filter((r) => r.status === "sin_apertura");
  const legTotal = rowsAll.reduce((s, r) => s + r.legacyUnrated, 0);
  const periodLbl = _stMonth === "all" ? "Histórico" : _stMonth;
  return `<div class="ns-card">
    <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <div><div style="font-size:10.5px;font-weight:800;color:#60a5fa;text-transform:uppercase">Resumen consolidado (USDT / P2P)</div><div style="font-size:10.5px;color:#94a3b8">${okCount}/${rowsAll.length} cuentas cuadradas · Período: ${_esc(periodLbl)}</div></div>
      ${sinAp.length ? `<button type="button" id="nsInitAll" class="ns-btn sm blue">Fijar apertura (${sinAp.length})</button>` : ""}
    </div>
    <div class="ns-kpi"><span style="color:#cbd5e1">Saldo real en Billetera</span><b style="color:#34d399">$${_fmt(totReal)}</b></div>
    <div class="ns-kpi"><span style="color:#cbd5e1">Saldo teórico en Libro</span><b>$${_fmt(totLed)}</b></div>
    <div class="ns-kpi" style="border-top:1px solid rgba(255,255,255,.08);padding-top:5px"><span style="color:#cbd5e1">Diferencia neta</span><b style="color:${Math.abs(totDiff) < 0.05 ? "#34d399" : "#fbbf24"}">${totDiff >= 0 ? "+" : "−"}$${_fmt(Math.abs(totDiff))}</b></div>
    <div style="font-size:10.5px;color:#94a3b8;line-height:1.35"><b>¿Qué es conciliar?</b> Verifica que <i>Saldo inicial + Entradas − Salidas</i> coincida con tu saldo real. Si ves <i>Sin apertura</i>, solo falta registrar el dinero que ya tenías antes de activar el libro.${legTotal ? ` <span style="color:#fcd34d">(${legTotal} mov. previos sin tasa congelada)</span>` : ""}</div>
  </div>` +
  rows.map((r) => {
    const bCls = r.status === "cuadrada" ? "ok" : r.status === "descuadre" ? "err" : "warn";
    const bTxt = r.status === "cuadrada" ? "Cuadrada" : r.status === "descuadre" ? "Descuadre" : "Sin apertura";
    return `<div class="ns-card" style="gap:7px">
      <div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
        <div style="min-width:0"><span class="ns-tag ${bCls}">${bTxt}</span><b style="font-size:12.5px;color:#f8fafc">${_esc(_accLbl(r.acc))}</b></div>
        <button type="button" class="ns-btn sm" data-arq="${_esc(r.acc)}">${r.hasOpening ? "Arqueo" : "Cuadrar"}</button>
      </div>
      <div class="ns-rec-grid">
        <div><span>Real (Billetera)</span><b style="color:#34d399">${_fmtBal(r.realBalance, r.acc)}</b></div>
        <div><span>Teórico (Libro)</span><b>${_fmtBal(r.ledgerNet, r.acc)}</b></div>
        <div><span>Diferencia</span><b style="color:${r.status === "cuadrada" ? "#34d399" : r.status === "descuadre" ? "#f87171" : "#fbbf24"}">${_fmtNative(r.diff, r.acc)}</b></div>
      </div>
      <div style="display:flex;flex-wrap:wrap;gap:6px 12px;font-size:10.5px;color:#94a3b8">
        <span>Base ${_esc(periodLbl)}: <b style="color:#cbd5e1">${_fmtBal(r.periodBase, r.acc)}</b></span>
        <span>Entradas: <b style="color:#34d399">+${_fmt(r.inflows)}</b></span>
        <span>Salidas: <b style="color:#fca5a5">−${_fmt(r.outflows)}</b></span>
        ${Math.abs(r.arqueos) > 0 ? `<span>Arqueos: <b style="color:#fde68a">${_fmtNative(r.arqueos, r.acc)}</b></span>` : ""}
        ${r.reversedCount ? `<span>${r.reversedCount} mov. revert./contra excl.</span>` : ""}
        ${isBsAcc(r.acc) || r.acc === "cop" ? `<span>≈ $${_fmt(r.realUsdEquiv)} USDT</span>` : ""}
      </div>
    </div>`;
  }).join("");
}
function _renderPnlTab() {
  const s = _computeStatement(), c = s.cf;
  const r = (lbl, val, col = "#f8fafc", b = false) => `<div class="ns-kpi" style="${b ? "font-weight:800;border-top:1px solid rgba(255,255,255,.1);padding-top:6px;margin-top:3px" : ""}"><span style="color:#cbd5e1">${lbl}</span><span style="color:${col}">${val}</span></div>`;
  return `<div class="ns-card"><div style="font-size:10.5px;font-weight:800;color:#34d399;text-transform:uppercase">Estado de Resultados Real (${s.salesCount} ventas)</div>
    ${r("Ingresos por ventas", `$${_fmt(s.revenue)}`, "#f8fafc")}
    ${r("Costo de ventas (COGS + envíos + taller)", `−$${_fmt(s.cogs)}`, "#fca5a5")}
    ${r(`Utilidad Bruta (${s.gPct.toFixed(1)}%)`, `$${_fmt(s.gross)}`, s.gross >= 0 ? "#34d399" : "#f87171", true)}
    ${r("Gastos Operativos (OpEx P2P)", `−$${_fmt(c.opex)}`, "#fca5a5")}
    ${r("Ingresos manuales", `+$${_fmt(c.ingreso_manual)}`, "#34d399")}
    ${r(`Utilidad Neta (${s.nPct.toFixed(1)}%)`, `$${_fmt(s.net)}`, s.net >= 0 ? "#34d399" : "#f87171", true)}
  </div>
  <div class="ns-card"><div style="font-size:10.5px;font-weight:800;color:#60a5fa;text-transform:uppercase">Flujo de Caja y Balance (no duplica OpEx)</div>
    ${r("Compras de inventario", `−$${_fmt(c.compra_inv)}`, "#cbd5e1")}
    ${r("Fletes / Importación", `−$${_fmt(c.flete)}`, "#cbd5e1")}
    ${r("Taller capitalizado en equipos", `−$${_fmt(c.taller)}`, "#cbd5e1")}
    ${r("Cobros CxC (neto)", `$${_fmt(c.cobro_cxc)}`, c.cobro_cxc >= 0 ? "#34d399" : "#fca5a5")}
    ${r("Pagos CxP (neto)", `$${_fmt(c.pago_cxp)}`, c.pago_cxp >= 0 ? "#34d399" : "#fca5a5")}
    ${r("Apartados (neto)", `$${_fmt(c.apartado)}`, "#cbd5e1")}
    ${r("Cambios / Transferencias (volumen)", `$${_fmt(c.cambio)}`, "#93c5fd")}
    ${r("Permutas recibidas (no caja)", `$${_fmt(c.trade_in)}`, "#fde68a")}
    ${r("Saldos iniciales (aperturas)", `$${_fmt(c.aperturas)}`, "#6ee7b7")}
    ${r("Arqueos (fuera de P&L)", `$${_fmt(c.arqueos)}`, "#fde68a")}
    ${r(`Contra-asientos / Anulaciones (${s.voidedCount} ventas)`, `$${_fmt(c.reversos)}`, "#fde68a")}
  </div>`;
}
function _downloadCsv(movs) {
  const blob = new Blob([buildLedgerCsv(movs)], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob), a = document.createElement("a");
  a.href = url; a.download = `extracto-contable-${_stMonth}.csv`; a.click(); URL.revokeObjectURL(url);
  window.showToast?.(`CSV exportado (${movs.length} movimientos)`);
}
function _printPdf(movs) {
  const s = _computeStatement(), biz = state.settings?.businessName || "Nexus Store Pro";
  const rows = movs.map((m) => `<tr><td>${_esc(String(m.date || "").slice(0, 16).replace("T", " "))}</td><td>${_esc(EVENT_LABELS[classifyMove(m)] || "")}</td><td>${_esc(m.desc || "")}</td><td>${_esc(m.acc || m.from || "")}</td><td style="text-align:right">${_fmtNative(resolveLegacyNativeDelta(m), m.acc)}</td><td style="text-align:right">$${_fmt(moveUsdEquiv(m))}</td><td>${m.reversed ? "REV" : ""}</td></tr>`).join("");
  const win = window.open("", "_blank"); if (!win) return;
  win.document.write(`<html><head><title>Extracto ${_esc(biz)}</title><style>body{font-family:Arial,sans-serif;font-size:11px;padding:18px;color:#111}table{width:100%;border-collapse:collapse;margin-top:12px}th,td{border:1px solid #ddd;padding:5px;text-align:left}th{background:#f1f5f9}.kpi{display:flex;gap:18px;margin:8px 0}</style></head><body><h2>${_esc(biz)} — Extracto Contable (${_esc(_stMonth)})</h2><div class="kpi"><div><b>Ventas:</b> $${_fmt(s.revenue)}</div><div><b>COGS:</b> $${_fmt(s.cogs)}</div><div><b>U. Bruta:</b> $${_fmt(s.gross)}</div><div><b>OpEx P2P:</b> $${_fmt(s.cf.opex)}</div><div><b>U. Neta:</b> $${_fmt(s.net)}</div></div><table><thead><tr><th>Fecha</th><th>Evento</th><th>Descripción</th><th>Cuenta</th><th>Nativo</th><th>≈ USDT</th><th>Est.</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
  win.document.close(); setTimeout(() => win.print(), 250);
}
function _shareWa() {
  const s = _computeStatement(), biz = state.settings?.businessName || "Nexus Store Pro";
  const msg = `📊 *EXTRACTO CONTABLE — ${biz}*\nPeríodo: ${_stMonth}\n\n• *Ventas:* $${_fmt(s.revenue)}\n• *COGS:* $${_fmt(s.cogs)}\n• *Utilidad Bruta:* $${_fmt(s.gross)} (${s.gPct.toFixed(1)}%)\n• *OpEx real (P2P):* $${_fmt(s.cf.opex)}\n• *Utilidad Neta:* $${_fmt(s.net)} (${s.nPct.toFixed(1)}%)\n\n_Flujo no operativo:_\n• Inventario/Fletes/Taller: $${_fmt(s.cf.compra_inv + s.cf.flete + s.cf.taller)}\n• CxC neto: $${_fmt(s.cf.cobro_cxc)} | CxP neto: $${_fmt(s.cf.pago_cxp)}`;
  window.open(`https://wa.me/?text=${encodeURIComponent(msg)}`, "_blank");
}
export function renderLedgerStatement() {
  const b = document.getElementById("nexoStmtBody"); if (!b) return;
  const months = [...new Set((state.movs || []).map((m) => String(m.date || "").slice(0, 7)).filter(Boolean))].sort().reverse();
  const movs = _filteredMovs();
  b.innerHTML = `<div class="ns-seg"><button type="button" data-st="movs" class="${_stTab === "movs" ? "on" : ""}">Movimientos</button><button type="button" data-st="recon" class="${_stTab === "recon" ? "on" : ""}">Conciliación</button><button type="button" data-st="pnl" class="${_stTab === "pnl" ? "on" : ""}">P&L vs Caja</button></div>
    <div class="ns-flt">
      <select id="nsMonth" class="ns-in"><option value="all">Todo</option>${months.map((m) => `<option value="${m}" ${_stMonth === m ? "selected" : ""}>${m}</option>`).join("")}</select>
      <select id="nsAcc" class="ns-in"><option value="all">Cuentas</option>${ALL_ACCS.map((a) => `<option value="${a}" ${_stAcc === a ? "selected" : ""}>${_accLbl(a)}</option>`).join("")}<option value="inventario" ${_stAcc === "inventario" ? "selected" : ""}>Inventario</option></select>
      <select id="nsEvt" class="ns-in"><option value="all">Eventos</option>${Object.entries(EVENT_LABELS).map(([k, v]) => `<option value="${k}" ${_stEvt === k ? "selected" : ""}>${v}</option>`).join("")}</select>
    </div>
    ${_stTab === "movs" ? `<div style="display:flex;gap:8px;align-items:center"><input id="nsQ" class="ns-in" style="flex:1" value="${_esc(_stQ)}" placeholder="Buscar IMEI, cliente, equipo..." /><label style="font-size:10.5px;color:#cbd5e1;white-space:nowrap;display:flex;align-items:center;gap:4px"><input id="nsHide" type="checkbox" ${_hideRev ? "checked" : ""} /> Ocultar rev.</label></div>` : ""}
    <div class="ns-btns"><button type="button" id="nsCsv" class="ns-btn pri">CSV / Excel</button><button type="button" id="nsPdf" class="ns-btn">PDF / Imprimir</button><button type="button" id="nsWa" class="ns-btn">WhatsApp</button></div>
    ${_stTab === "movs" ? _renderMovsTab(movs) : _stTab === "recon" ? _renderReconTab() : _renderPnlTab()}`;
  b.querySelectorAll("[data-st]").forEach((x) => x.addEventListener("click", () => { _stTab = x.dataset.st; renderLedgerStatement(); }));
  b.querySelector("#nsMonth")?.addEventListener("change", (e) => { _stMonth = e.target.value; renderLedgerStatement(); });
  b.querySelector("#nsAcc")?.addEventListener("change", (e) => { _stAcc = e.target.value; renderLedgerStatement(); });
  b.querySelector("#nsEvt")?.addEventListener("change", (e) => { _stEvt = e.target.value; renderLedgerStatement(); });
  b.querySelector("#nsQ")?.addEventListener("input", (e) => { _stQ = e.target.value; clearTimeout(window._nsQT); window._nsQT = setTimeout(renderLedgerStatement, 180); });
  b.querySelector("#nsHide")?.addEventListener("change", (e) => { _hideRev = e.target.checked; renderLedgerStatement(); });
  b.querySelector("#nsCsv")?.addEventListener("click", () => _downloadCsv(movs));
  b.querySelector("#nsPdf")?.addEventListener("click", () => _printPdf(movs));
  b.querySelector("#nsWa")?.addEventListener("click", _shareWa);
  b.querySelectorAll("[data-rev]").forEach((a) => a.addEventListener("click", (e) => { e.preventDefault(); window.undoMove?.(a.dataset.rev); }));
  b.querySelectorAll("[data-arq]").forEach((btn) => btn.addEventListener("click", () => {
    const row = computeReconciliation("all").find((r) => r.acc === btn.dataset.arq);
    if (row) _openArqueoDialog(row);
  }));
  b.querySelector("#nsInitAll")?.addEventListener("click", () => {
    const pending = computeReconciliation("all").filter((r) => r.status === "sin_apertura");
    if (!pending.length) return;
    const run = async () => {
      window.pushUndo?.("Fijar saldos iniciales");
      pending.forEach((r) => applyAccountReconciliation(r.acc, r.realBalance, { reason: "Saldo inicial / Apertura", forceOpening: true }));
      await window.saveAll?.(); window.render?.(); renderLedgerStatement();
      window.showToast?.(`Apertura registrada en ${pending.length} cuentas`, true);
    };
    if (typeof window.confirmDialog === "function") {
      window.confirmDialog({
        title: `¿Fijar apertura en ${pending.length} cuentas?`,
        text: "Tomará tu saldo actual en Billetera como línea base del libro (no cambia tus saldos ni afecta P&L). Después cualquier diferencia real saldrá como Descuadre.",
        confirmLabel: "Fijar apertura", danger: false, onConfirm: run
      });
    } else run();
  });
}
export function closeLedgerStatementModal(immediate = false) {
  const w = document.getElementById("nexoStmtModal"); if (!w) return;
  document.getElementById("nexoArqueoModal")?.remove();
  if (_stEsc) { document.removeEventListener("keydown", _stEsc); _stEsc = null; }
  if (immediate) { w.remove(); _stClosing = false; return; }
  if (_stClosing) return; _stClosing = true; w.classList.remove("open"); w.style.opacity = "0";
  const s = document.getElementById("nexoStmtSheet"); if (s) { s.style.transition = "transform .22s ease-in"; s.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _stClosing = false; }, 230);
}
export function openLedgerStatementModal(tab = "movs") {
  injectUnifiedUiCss(); _injectStmtCss(); _stTab = tab; closeLedgerStatementModal(true);
  const w = document.createElement("div"); w.id = "nexoStmtModal"; w.className = "nexo-sheet-bg";
  w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.onclick = (e) => { if (e.target === w) closeLedgerStatementModal(); };
  w.innerHTML = `<div id="nexoStmtSheet" class="nexo-sheet-panel"><div id="nexoStmtHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div><div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div style="display:flex;align-items:center;gap:10px;min-width:0"><button type="button" id="btnStmtBack" class="nexo-sheet-icbtn" title="Volver">‹</button><div><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Extracto Contable</div><div style="font-size:11px;color:#94a3b8">Libro mayor, conciliación y P&L real</div></div></div><button type="button" id="btnStmtClose" class="nexo-sheet-icbtn">✕</button></div></div><div id="nexoStmtBody" class="nexo-sheet-scroll"></div></div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  attachSheetDrag({ backdrop: w, sheet: document.getElementById("nexoStmtSheet"), handle: document.getElementById("nexoStmtHandle"), scrollEl: document.getElementById("nexoStmtBody"), onClose: closeLedgerStatementModal });
  document.getElementById("btnStmtBack")?.addEventListener("click", (e) => { e.stopPropagation(); closeLedgerStatementModal(true); window.openToolsDrawer?.(); });
  document.getElementById("btnStmtClose")?.addEventListener("click", (e) => { e.stopPropagation(); closeLedgerStatementModal(); });
  _stEsc = (e) => { if (e.key === "Escape") closeLedgerStatementModal(); }; document.addEventListener("keydown", _stEsc);
  renderLedgerStatement();
}
window.openLedgerStatementModal = openLedgerStatementModal;
window.closeLedgerStatementModal = closeLedgerStatementModal;
window.renderLedgerStatement = renderLedgerStatement;
