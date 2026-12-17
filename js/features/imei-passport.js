import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";
import { EVENT_LABELS, classifyMove, resolveLegacyNativeDelta, moveUsdEquiv, isBsAcc } from "./ledger.js";

let _ipQ = "", _ipTab = "all", _ipKey = null, _ipReturnCrm = null, _ipEsc = null, _ipClosing = false;
const _esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const _fmt = (n, d = 2) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const _norm = (v) => { const s = String(v || "").trim().toUpperCase().replace(/\s+/g, ""); return (!s || ["N/A","NA","-","PORCONFIRMAR","PENDIENTE","SINIMEI","S/N","SN","0"].includes(s)) ? "" : s; };
const _fmtDt = (d) => d ? String(d).replace("T", " ").slice(0, 16) : "—";
const _waNum = (r) => { const d = String(r || "").replace(/\D/g, ""); if (!d) return ""; if (d.startsWith("0058")) return d.slice(2); if (d.startsWith("0")) return "58" + d.slice(1); if (d.startsWith("58")) return d; return (d.length === 10 && d.startsWith("4")) ? "58" + d : d; };
const _nat = (a, acc) => isBsAcc(acc) ? `${a < 0 ? "-" : "+"}Bs ${_fmt(Math.abs(a))}` : acc === "cop" ? `${a < 0 ? "-" : "+"}${_fmt(Math.abs(a), 0)} COP` : `${a < 0 ? "-" : "+"}$${_fmt(Math.abs(a))}`;

function _buildPassports() {
  const map = new Map();
  const get = (key, imei) => {
    if (!map.has(key)) map.set(key, { key, imei: imei || "", model: "", phone: null, sales: [], voids: [], movs: [], phoneIds: new Set(), saleIds: new Set(), repairs: [] });
    return map.get(key);
  };
  for (const p of (state.phones || [])) {
    const im = _norm(p.imei), g = get(im ? "imei:" + im : "id:" + p.id, im);
    g.phone = p; g.phoneIds.add(String(p.id));
    if (p.model) g.model = p.model;
  }
  for (const h of (state.hist || [])) {
    if (h.type === "acc") continue;
    const im = _norm(h.imei), g = get(im ? "imei:" + im : "sale:" + h.id, im);
    g.sales.push(h); g.saleIds.add(String(h.id));
    if (h.itemId) g.phoneIds.add(String(h.itemId));
    if (h.snapshot?.id) g.phoneIds.add(String(h.snapshot.id));
    if (!g.model && h.name) g.model = h.name;
  }
  for (const v of (state.voidedSales || [])) {
    if (v.type === "acc") continue;
    const im = _norm(v.imei), g = get(im ? "imei:" + im : "sale:" + v.id, im);
    g.voids.push(v); g.saleIds.add(String(v.id));
    if (!g.model && v.name) g.model = v.name;
  }
  const byTime = (a, b) => (new Date(b.voidedAt || b.date || 0) - new Date(a.voidedAt || a.date || 0));
  const out = [];
  for (const g of map.values()) {
    g.sales.sort(byTime); g.voids.sort(byTime);
    g.movs = (state.movs || []).filter((m) => (g.imei && _norm(m.imei) === g.imei) || (m.itemId && g.phoneIds.has(String(m.itemId))) || (m.saleId && g.saleIds.has(String(m.saleId)))).sort(byTime);
    const src = g.phone || g.sales[0] || g.voids[0] || {}, snap = src.snapshot || {};
    g.repairs = Array.isArray(g.phone?.repairs) ? g.phone.repairs : (Array.isArray(snap.repairs) ? snap.repairs : []);
    g.bat = g.phone?.bat ?? snap.bat ?? null;
    g.baseCost = +(src.cost ?? snap.cost ?? 0) || 0;
    g.ship = +(src.ship ?? snap.ship ?? 0) || 0;
    g.extra = +(src.extraCost ?? snap.extraCost ?? 0) || 0;
    g.totalCost = +(g.baseCost + g.ship + g.extra).toFixed(2);
    g.reentered = !!(g.phone && g.sales.length);
    g.status = g.phone ? (g.phone.status === "Apartado" ? "apartado" : "stock") : (g.sales.length ? "vendido" : "anulado");
    g.sellOrPrice = g.phone ? (+g.phone.price || 0) : (+(g.sales[0]?.sell ?? src.sell ?? 0) || 0);
    g.profit = +(g.sellOrPrice - g.totalCost).toFixed(2);
    g.marginPct = g.sellOrPrice > 0 ? (g.profit / g.sellOrPrice) * 100 : 0;
    g.client = g.sales[0]?.client || g.phone?.apartadoClient || g.voids[0]?.client || "";
    g.clientPhone = g.sales[0]?.clientPhone || g.phone?.apartadoPhone || g.voids[0]?.clientPhone || "";
    g.hasAlert = g.repairs.length > 0 || g.voids.length > 0 || g.reentered;
    g.lastAt = g.movs[0]?.date || g.sales[0]?.date || g.voids[0]?.voidedAt || g.phone?.date || "";
    out.push(g);
  }
  return out.sort((a, b) => (new Date(b.lastAt || 0) - new Date(a.lastAt || 0)));
}

function _injectIpCss() {
  if (document.getElementById("nexoIpCss")) return;
  const st = document.createElement("style"); st.id = "nexoIpCss";
  st.textContent = `
    #nexoIpSheet{max-width:520px!important;width:100%!important;box-sizing:border-box!important}
    #nexoIpSheet *{box-sizing:border-box}
    #nexoIpSheet .nexo-sheet-icbtn{flex:0 0 32px!important;width:32px!important;height:32px!important;border-radius:50%!important;padding:0!important;display:grid!important;place-items:center!important}
    #nexoIpBody{display:flex!important;flex-direction:column!important;gap:10px;overflow-x:hidden;overflow-y:auto}
    .ip-in{flex:0 0 auto;color-scheme:dark;width:100%;height:36px;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.12);border-radius:10px;color:#f8fafc;font-size:12.5px;padding:0 11px}
    .ip-seg{flex:0 0 auto;display:flex;gap:4px;overflow-x:auto;padding-bottom:2px}
    .ip-seg button{flex:0 0 auto;border:1px solid rgba(255,255,255,.1);background:rgba(9,13,22,.7);color:#94a3b8;font-size:11px;font-weight:700;padding:6px 10px;border-radius:99px;cursor:pointer}
    .ip-seg button.on{background:#0284c7;border-color:transparent;color:#fff}
    .ip-card{flex:0 0 auto;background:rgba(19,27,44,.9);border:1px solid rgba(255,255,255,.08);border-radius:13px;padding:11px 12px;display:flex;flex-direction:column;gap:6px}
    .ip-item{cursor:pointer;transition:border-color .15s}.ip-item:hover{border-color:rgba(56,189,248,.45)}
    .ip-tag{display:inline-block;padding:2px 7px;border-radius:99px;font-size:9.5px;font-weight:700;margin-right:4px;background:rgba(56,189,248,.16);color:#7dd3fc}
    .ip-tag.ok{background:rgba(16,185,129,.18);color:#6ee7b7}.ip-tag.warn{background:rgba(245,158,11,.18);color:#fcd34d}.ip-tag.err{background:rgba(239,68,68,.2);color:#fca5a5}
    .ip-kpi{display:flex;justify-content:space-between;font-size:12px;padding:2px 0}
    .ip-grid{display:grid;grid-template-columns:repeat(3,1fr);gap:6px}
    .ip-btn{height:34px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#f8fafc;border-radius:9px;font-size:11px;font-weight:700;cursor:pointer}
    .ip-btn.wa{background:#059669;border-color:transparent}.ip-btn.blue{background:#0284c7;border-color:transparent}
    .ip-row{display:flex;justify-content:space-between;align-items:flex-start;gap:8px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:11.5px}.ip-row:last-child{border-bottom:none}
  `;
  document.head.appendChild(st);
}
function _clientMsg(g) {
  const biz = state.settings?.businessName || "Nexus Store Pro", s = g.sales[0];
  const st = g.status === "vendido" ? `Entregado el ${_fmtDt(s?.date).slice(0, 10)}` : g.status === "apartado" ? "Apartado" : "Disponible";
  const lines = [`📱 *FICHA DE EQUIPO — ${biz}*`, ``, `• *Modelo:* ${g.model || "Equipo"}`, `• *IMEI:* ${g.imei || "N/A"}`];
  if (g.bat != null) lines.push(`• *Batería:* ${g.bat}%`);
  lines.push(`• *Estado:* ${st}`);
  if (g.sellOrPrice > 0) lines.push(`• *${g.status === "vendido" ? "Precio de venta" : "Precio"}:* $${_fmt(g.sellOrPrice)}`);
  if (g.status === "vendido" && g.client) lines.push(`• *Titular:* ${g.client}`);
  lines.push(``, `Conserva este resumen con tu IMEI para cualquier soporte o garantía. ¡Gracias por tu compra!`);
  return lines.join("\n");
}
function _printAudit(g) {
  const biz = state.settings?.businessName || "Nexus Store Pro";
  const repRows = g.repairs.map((r) => `<tr><td>${_esc(_fmtDt(r.date))}</td><td>${_esc(r.desc || r.detail || r.note || "Taller")}</td><td style="text-align:right">$${_fmt(r.costUsd ?? r.cost ?? 0)}</td></tr>`).join("");
  const movRows = g.movs.map((m) => `<tr><td>${_esc(_fmtDt(m.date))}</td><td>${_esc(EVENT_LABELS[classifyMove(m)] || "")}</td><td>${_esc(m.desc || m.cat)}</td><td>${_esc(m.acc || "")}</td><td style="text-align:right">${_nat(resolveLegacyNativeDelta(m), m.acc)}</td><td>${m.reversed ? "REV" : ""}</td></tr>`).join("");
  const win = window.open("", "_blank"); if (!win) return;
  win.document.write(`<html><head><title>Hoja de Vida ${_esc(g.imei || g.model)}</title><style>body{font-family:Arial,sans-serif;font-size:11px;padding:18px;color:#111}table{width:100%;border-collapse:collapse;margin-top:8px}th,td{border:1px solid #ddd;padding:5px;text-align:left}th{background:#f1f5f9}.k{display:flex;gap:16px;flex-wrap:wrap;margin:10px 0}</style></head><body><h2>${_esc(biz)} — Hoja de Vida (Uso Interno)</h2><p><b>${_esc(g.model)}</b> · IMEI: <b>${_esc(g.imei || "N/A")}</b> · Estado: ${_esc(g.status.toUpperCase())}</p><div class="k"><div><b>Compra:</b> $${_fmt(g.baseCost)}</div><div><b>Flete:</b> $${_fmt(g.ship)}</div><div><b>Taller:</b> $${_fmt(g.extra)}</div><div><b>Costo real:</b> $${_fmt(g.totalCost)}</div><div><b>${g.status === "vendido" ? "Venta" : "Precio"}:</b> $${_fmt(g.sellOrPrice)}</div><div><b>Utilidad:</b> $${_fmt(g.profit)} (${g.marginPct.toFixed(1)}%)</div></div>${repRows ? `<h3>Taller</h3><table><tr><th>Fecha</th><th>Detalle</th><th>Costo</th></tr>${repRows}</table>` : ""}<h3>Movimientos contables (${g.movs.length})</h3><table><tr><th>Fecha</th><th>Evento</th><th>Descripción</th><th>Cuenta</th><th>Monto</th><th>Est.</th></tr>${movRows || '<tr><td colspan="6">Sin movimientos vinculados</td></tr>'}</table></body></html>`);
  win.document.close(); setTimeout(() => win.print(), 250);
}

const _stBadge = (g) => g.status === "vendido" ? `<span class="ip-tag ok">Vendido</span>` : g.status === "apartado" ? `<span class="ip-tag warn">Apartado</span>` : g.status === "stock" ? `<span class="ip-tag">En stock</span>` : `<span class="ip-tag err">Anulado</span>`;
function _renderListHtml(all) {
  const q = _ipQ.trim().toLowerCase();
  const rows = all.filter((g) => {
    if (_ipTab !== "all" && (_ipTab === "alert" ? !g.hasAlert : g.status !== _ipTab)) return false;
    if (!q) return true;
    return `${g.imei} ${g.model} ${g.client} ${g.clientPhone} ${g.phone?.notes || ""}`.toLowerCase().includes(q);
  });
  if (!rows.length) return `<div class="ip-card" style="text-align:center;color:#64748b;font-size:12px;padding:22px">Sin equipos para este filtro o búsqueda.</div>`;
  return rows.slice(0, 80).map((g) => {
    const pCol = g.profit >= 0 ? "#34d399" : "#f87171";
    const al = (g.reentered ? `<span class="ip-tag warn">Reingresado</span>` : "") + (g.repairs.length ? `<span class="ip-tag warn">Taller (${g.repairs.length})</span>` : "") + (g.voids.length ? `<span class="ip-tag err">Anul. (${g.voids.length})</span>` : "");
    return `<div class="ip-card ip-item" data-ipkey="${_esc(g.key)}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <div style="min-width:0"><div>${_stBadge(g)}${al}</div><div style="font-size:13px;font-weight:700;color:#f8fafc;margin-top:3px">${_esc(g.model || "Equipo")}</div><div style="font-size:10.5px;color:#94a3b8;font-variant-numeric:tabular-nums">IMEI: ${_esc(g.imei || "Sin IMEI")}${g.client ? ` · ${_esc(g.client)}` : ""}</div></div>
        <div style="text-align:right;white-space:nowrap"><div style="font-size:12.5px;font-weight:800;color:#f8fafc">$${_fmt(g.sellOrPrice)}</div><div style="font-size:10px;color:${pCol}">${g.status === "vendido" ? "Gan." : "Proy."} $${_fmt(g.profit)}</div></div>
      </div>
      <div style="font-size:10px;color:#64748b">Costo real $${_fmt(g.totalCost)} · ${g.movs.length} mov. · ${_esc(_fmtDt(g.lastAt).slice(0, 10))}</div>
    </div>`;
  }).join("");
}
function _renderDetail(b, g) {
  const s = g.sales[0], pCol = g.profit >= 0 ? "#34d399" : "#f87171";
  const pendShip = g.phone?.shipStatus === "pendiente" ? " (pend.)" : "";
  const evs = [
    ...g.sales.map((h) => ({ d: h.date, tag: "Venta", cls: "ok", title: `Vendido a ${h.client || "Cliente"}`, sub: h.clientPhone || "", val: `+$${_fmt(h.sell)}`, col: "#34d399" })),
    ...g.voids.map((v) => ({ d: v.voidedAt || v.date, tag: "Anulada", cls: "err", title: `Venta anulada (${v.client || "Cliente"})`, sub: "", val: `$${_fmt(v.sell)}`, col: "#fca5a5" })),
    ...g.movs.map((m) => {
      const ev = classifyMove(m), nat = resolveLegacyNativeDelta(m);
      return { d: m.date, tag: m.reversed ? "REVERTIDO" : (EVENT_LABELS[ev] || ev), cls: m.reversed ? "err" : ev === "reverso" ? "warn" : "", title: m.desc || m.cat, sub: `${m.acc || ""} · ≈ $${_fmt(moveUsdEquiv(m))} USDT${m.rateUsed && m.rateUsed !== 1 ? ` · Tasa ${_fmt(m.rateUsed)}` : ""}`, val: _nat(nat, m.acc), col: m.reversed ? "#64748b" : nat >= 0 ? "#34d399" : "#f87171" };
    })
  ].sort((a, b2) => (new Date(b2.d || 0) - new Date(a.d || 0)));
  b.innerHTML = `<button type="button" id="ipBackList" class="ip-btn" style="width:fit-content;padding:0 12px;height:30px">← Volver a la lista</button>
    <div class="ip-card">
      <div>${_stBadge(g)}${g.reentered ? `<span class="ip-tag warn">Reingresado</span>` : ""}${g.voids.length ? `<span class="ip-tag err">${g.voids.length} anul.</span>` : ""}</div>
      <div style="font-size:15px;font-weight:800;color:#f8fafc">${_esc(g.model || "Equipo")}</div>
      <div style="font-size:11px;color:#94a3b8;font-variant-numeric:tabular-nums">IMEI: <b style="color:#e2e8f0">${_esc(g.imei || "Sin IMEI")}</b>${g.bat != null ? ` · Batería ${g.bat}%` : ""}${g.client ? ` · ${_esc(g.client)}${g.clientPhone ? ` (${_esc(g.clientPhone)})` : ""}` : ""}</div>
      ${g.phone?.notes ? `<div style="font-size:11px;color:#cbd5e1;background:rgba(9,13,22,.5);padding:6px 8px;border-radius:8px">${_esc(g.phone.notes)}</div>` : ""}
    </div>
    <div class="ip-card">
      <div style="font-size:10.5px;font-weight:800;color:#38bdf8;text-transform:uppercase">Costo real aterrizado y margen</div>
      <div class="ip-kpi"><span style="color:#cbd5e1">Compra base</span><span>$${_fmt(g.baseCost)}</span></div>
      <div class="ip-kpi"><span style="color:#cbd5e1">Flete / envío${pendShip}</span><span>$${_fmt(g.ship)}</span></div>
      <div class="ip-kpi"><span style="color:#cbd5e1">Taller / reparaciones (${g.repairs.length})</span><span>$${_fmt(g.extra)}</span></div>
      <div class="ip-kpi" style="border-top:1px solid rgba(255,255,255,.08);padding-top:5px;font-weight:800"><span>Costo real total</span><span>$${_fmt(g.totalCost)}</span></div>
      <div class="ip-kpi"><span style="color:#cbd5e1">${g.status === "vendido" ? `Venta (${_fmtDt(s?.date).slice(0, 10)})` : "Precio objetivo"}</span><span>$${_fmt(g.sellOrPrice)}</span></div>
      <div class="ip-kpi" style="font-weight:800"><span>${g.status === "vendido" ? "Utilidad neta real" : "Margen proyectado"}</span><span style="color:${pCol}">$${_fmt(g.profit)} (${g.marginPct.toFixed(1)}%)</span></div>
    </div>
    <div class="ip-grid">
      <button type="button" id="ipWa" class="ip-btn wa">WhatsApp</button>
      <button type="button" id="ipCopy" class="ip-btn">Copiar ficha</button>
      <button type="button" id="ipPdf" class="ip-btn blue">PDF interno</button>
    </div>
    ${g.sales.length ? `<button type="button" id="ipReceipt" class="ip-btn" style="border-color:rgba(16,185,129,.45);color:#6ee7b7">Nota de Entrega / Recibo PNG</button>` : ""}
    <button type="button" id="ipEditImeiBtn" class="ip-btn" style="${!g.imei ? "border-color:rgba(245,158,11,.55);color:#fbbf24" : ""}">${g.imei ? "Editar IMEI / Serial" : "Asignar IMEI pendiente"}</button>
    <div id="ipEditImeiBox" style="display:none;background:rgba(15,23,42,.92);border:1px solid rgba(56,189,248,.35);border-radius:11px;padding:10px;gap:8px;flex-direction:column">
      <div style="font-size:11px;color:#cbd5e1;font-weight:700">Nuevo IMEI o Serial</div>
      <input id="ipImeiIn" type="text" value="${_esc(g.imei || "")}" placeholder="Ej: 352678430044955" style="height:34px;background:#090d16;border:1px solid rgba(255,255,255,.15);border-radius:8px;color:#f8fafc;padding:0 10px;font-size:12.5px;width:100%" />
      <div id="ipImeiHint" style="font-size:10.5px;color:#94a3b8"></div>
      <div id="ipImeiErr" style="font-size:11px;color:#f87171;display:none"></div>
      <div style="display:flex;gap:7px">
        <button type="button" id="ipImeiSave" class="ip-btn blue" style="flex:1;height:32px">Guardar IMEI</button>
        <button type="button" id="ipImeiCancel" class="ip-btn" style="height:32px">Cancelar</button>
      </div>
    </div>
    ${g.phone ? `<div style="display:grid;grid-template-columns:1fr 1fr;gap:6px"><button type="button" id="ipRepair" class="ip-btn">Abrir Taller</button><button type="button" id="ipEdit" class="ip-btn">Editar Equipo</button></div>` : ""}
    ${g.repairs.length ? `<div class="ip-card"><div style="font-size:10.5px;font-weight:800;color:#fcd34d;text-transform:uppercase">Historial de Taller</div>${g.repairs.map((r) => `<div class="ip-row"><div><b style="color:#f8fafc">${_esc(r.desc || r.detail || r.note || "Reparación")}</b><div style="font-size:10px;color:#94a3b8">${_esc(_fmtDt(r.date))}</div></div><b style="color:#fca5a5">$${_fmt(r.costUsd ?? r.cost ?? 0)}</b></div>`).join("")}</div>` : ""}
    <div class="ip-card"><div style="font-size:10.5px;font-weight:800;color:#93c5fd;text-transform:uppercase">Línea de tiempo (${evs.length})</div>${evs.length ? evs.map((e) => `<div class="ip-row"><div style="min-width:0;flex:1"><div><span class="ip-tag ${e.cls}">${_esc(e.tag)}</span><span style="color:#f8fafc">${_esc(e.title)}</span></div><div style="font-size:10px;color:#94a3b8">${_esc(_fmtDt(e.d))}${e.sub ? ` · ${_esc(e.sub)}` : ""}</div></div><div style="font-weight:800;color:${e.col};white-space:nowrap">${e.val}</div></div>`).join("") : `<div style="font-size:11.5px;color:#64748b;text-align:center;padding:8px">Sin movimientos contables vinculados.</div>`}</div>`;
  b.querySelector("#ipBackList").onclick = () => {
    if (_ipReturnCrm) { const rk = _ipReturnCrm; _ipReturnCrm = null; _ipKey = null; closeImeiPassportModal(true); window.openCrmModal?.("", rk); return; }
    _ipKey = null; renderImeiPassport();
  };
  b.querySelector("#ipWa").onclick = () => window.open(`https://wa.me/${_waNum(g.clientPhone)}?text=${encodeURIComponent(_clientMsg(g))}`, "_blank");
  b.querySelector("#ipCopy").onclick = () => navigator.clipboard?.writeText(_clientMsg(g)).then(() => window.showToast?.("Ficha copiada", true)).catch(() => window.showToast?.("No se pudo copiar"));
  b.querySelector("#ipPdf").onclick = () => _printAudit(g);
  b.querySelector("#ipReceipt")?.addEventListener("click", () => window.openReceiptModal?.(g.sales[0].id));
  const _eb = b.querySelector("#ipEditImeiBox"), _ein = b.querySelector("#ipImeiIn"), _eh = b.querySelector("#ipImeiHint"), _ee = b.querySelector("#ipImeiErr");
  b.querySelector("#ipEditImeiBtn")?.addEventListener("click", () => {
    const open = _eb.style.display === "flex"; _eb.style.display = open ? "none" : "flex";
    if (!open) { _ee.style.display = "none"; _ein.focus(); _ein.select(); }
  });
  b.querySelector("#ipImeiCancel")?.addEventListener("click", () => { _eb.style.display = "none"; });
  _ein?.addEventListener("input", () => {
    const v = String(_ein.value || "").trim().replace(/\s+/g, "");
    _eh.textContent = /^\d+$/.test(v) && v.length !== 15 ? "Sugerencia: un IMEI telefónico suele tener 15 dígitos." : "";
  });
  b.querySelector("#ipImeiSave")?.addEventListener("click", async () => {
    const raw = String(_ein.value || "").trim().toUpperCase().replace(/\s+/g, "");
    const n = _norm(raw);
    if (!n || n.length < 4) { _ee.textContent = "Ingresa un IMEI o serial válido (mín. 4 caracteres, sin PORCONFIRMAR/N/A)."; _ee.style.display = "block"; return; }
    const dp = (state.phones || []).find((p) => !g.phoneIds.has(String(p.id)) && _norm(p.imei) === n);
    if (dp) { _ee.textContent = "Ya existe otro equipo activo con ese IMEI: " + (dp.model || dp.name || ""); _ee.style.display = "block"; return; }
    const ds = (state.hist || []).find((h) => h.type !== "acc" && !g.saleIds.has(String(h.id)) && _norm(h.imei) === n);
    if (ds && !confirm("Ese IMEI ya figura en otra venta (" + (ds.name || "") + " - " + (ds.client || "") + "). ¿Vincular igualmente (ej. reingreso/permuta)?")) return;
    const prev = g.imei || "";
    const stamp = (obj) => { if (!obj) return; if (prev && prev !== n && !obj.imeiPrev) obj.imeiPrev = prev; obj.imei = n; };
    for (const p of (state.phones || [])) { if (g.phoneIds.has(String(p.id)) || p === g.phone) stamp(p); }
    for (const s of g.sales) { stamp(s); if (s.snapshot) stamp(s.snapshot); }
    for (const v of g.voids) { stamp(v); if (v.snapshot) stamp(v.snapshot); }
    for (const m of g.movs) { if (m.imei !== n) stamp(m); }
    if (Array.isArray(state.receivables)) {
      for (const r of state.receivables) {
        if ((r.saleId && g.saleIds.has(String(r.saleId))) || (prev && _norm(r.imei) === prev)) stamp(r);
      }
    }
    await window.saveAll?.();
    _ipKey = "imei:" + n;
    renderImeiPassport();
    window.renderPhones?.();
    window.renderHistory?.();
    window.showToast?.("IMEI actualizado y sincronizado", true);
  });
  b.querySelector("#ipRepair")?.addEventListener("click", () => { closeImeiPassportModal(true); window.openRepairModal?.(g.phone.id); });
  b.querySelector("#ipEdit")?.addEventListener("click", () => { closeImeiPassportModal(true); window.editPhone?.(g.phone.id); });
}
export function renderImeiPassport() {
  const b = document.getElementById("nexoIpBody"); if (!b) return;
  const all = _buildPassports();
  if (_ipKey) { const g = all.find((x) => x.key === _ipKey); if (g) return _renderDetail(b, g); _ipKey = null; }
  const tabs = [["all", `Todos (${all.length})`], ["stock", "En stock"], ["apartado", "Apartados"], ["vendido", "Vendidos"], ["alert", "Alertas"]];
  b.innerHTML = `<input id="ipQ" class="ip-in" value="${_esc(_ipQ)}" placeholder="Buscar IMEI, últimos 4, modelo o cliente..." />
    <div class="ip-seg">${tabs.map(([k, l]) => `<button type="button" data-ipt="${k}" class="${_ipTab === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="ipList" style="display:flex;flex-direction:column;gap:8px">${_renderListHtml(all)}</div>`;
  const bindItems = () => b.querySelectorAll("[data-ipkey]").forEach((el) => el.onclick = () => { _ipKey = el.dataset.ipkey; renderImeiPassport(); });
  bindItems();
  b.querySelectorAll("[data-ipt]").forEach((el) => el.onclick = () => { _ipTab = el.dataset.ipt; renderImeiPassport(); });
  b.querySelector("#ipQ").oninput = (e) => { _ipQ = e.target.value; b.querySelector("#ipList").innerHTML = _renderListHtml(all); bindItems(); };
}
export function closeImeiPassportModal(immediate = false) {
  const w = document.getElementById("nexoIpModal"); if (!w) return;
  if (_ipEsc) { document.removeEventListener("keydown", _ipEsc); _ipEsc = null; }
  if (immediate) { w.remove(); _ipClosing = false; return; }
  if (_ipClosing) return; _ipClosing = true; w.classList.remove("open"); w.style.opacity = "0";
  const sh = document.getElementById("nexoIpSheet"); if (sh) { sh.style.transition = "transform .22s ease-in"; sh.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _ipClosing = false; }, 230);
}
export function openImeiPassportModal(target = "", opts = {}) {
  injectUnifiedUiCss(); _injectIpCss(); closeImeiPassportModal(true);
  const t = String(target || "").trim(); _ipKey = null; _ipQ = ""; _ipTab = "all"; _ipReturnCrm = opts?.returnToCrmKey || null;
  if (t) {
    const tn = _norm(t), hit = _buildPassports().find((g) => g.phoneIds.has(t) || g.saleIds.has(t) || (tn && g.imei === tn));
    if (hit) _ipKey = hit.key; else _ipQ = t;
  }
  const w = document.createElement("div"); w.id = "nexoIpModal"; w.className = "nexo-sheet-bg";
  w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.onclick = (e) => { if (e.target === w) closeImeiPassportModal(); };
  w.innerHTML = `<div id="nexoIpSheet" class="nexo-sheet-panel"><div id="nexoIpHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div><div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div style="display:flex;align-items:center;gap:10px;min-width:0"><button type="button" id="btnIpBack" class="nexo-sheet-icbtn" title="Herramientas">‹</button><div><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Hoja de Vida IMEI</div><div style="font-size:11px;color:#94a3b8">Costo real, taller, movimientos y garantía</div></div></div><button type="button" id="btnIpClose" class="nexo-sheet-icbtn">✕</button></div></div><div id="nexoIpBody" class="nexo-sheet-scroll"></div></div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  attachSheetDrag({ backdrop: w, sheet: document.getElementById("nexoIpSheet"), handle: document.getElementById("nexoIpHandle"), scrollEl: document.getElementById("nexoIpBody"), onClose: closeImeiPassportModal });
  document.getElementById("btnIpBack").onclick = (e) => {
    e.stopPropagation();
    if (_ipReturnCrm) { const rk = _ipReturnCrm; _ipReturnCrm = null; _ipKey = null; closeImeiPassportModal(true); window.openCrmModal?.("", rk); return; }
    closeImeiPassportModal(true); window.openToolsDrawer?.();
  };
  document.getElementById("btnIpClose").onclick = (e) => { e.stopPropagation(); closeImeiPassportModal(); };
  _ipEsc = (e) => { if (e.key === "Escape") closeImeiPassportModal(); }; document.addEventListener("keydown", _ipEsc);
  renderImeiPassport();
}
Object.assign(window, { openImeiPassportModal, closeImeiPassportModal, renderImeiPassport });
