import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";

let _crmQ = "", _crmTab = "all", _crmKey = null, _crmEsc = null, _crmClosing = false;
const _esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const _fmt = (n, d = 2) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: d, maximumFractionDigits: d });
const _fmtDt = (d) => d ? String(d).replace("T", " ").slice(0, 10) : "—";
const _waNum = (r) => {
  const d = String(r || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("0058")) return d.slice(2);
  if (d.startsWith("0")) return "58" + d.slice(1);
  if (d.startsWith("58")) return d;
  return (d.length === 10 && d.startsWith("4")) ? "58" + d : d;
};
const _normName = (n) => String(n || "").trim().toLowerCase().replace(/\s+/g, " ");
const _badName = (n) => {
  const s = _normName(n);
  return !s || ["cliente","n/a","na","-","sin nombre"].includes(s) || /^(con |iphone |samsung |xiaomi |redmi |motorola |laptop |dell )/i.test(s);
};
const _keyFor = (name, phone) => {
  const wa = _waNum(phone);
  if (wa && wa.length >= 7) return "p:" + wa;
  if (_badName(name)) return "";
  return "n:" + _normName(name);
};

function _buildClients() {
  const map = new Map();
  const get = (name, phone) => {
    const key = _keyFor(name, phone);
    if (!key) return null;
    if (!map.has(key)) {
      map.set(key, {
        key, name: String(name || "Cliente").trim() || "Cliente",
        phone: String(phone || "").trim(), wa: _waNum(phone),
        sales: [], voids: [], apartados: [], recs: [],
        totalSpent: 0, totalDebt: 0, lastAt: ""
      });
    }
    const c = map.get(key);
    if ((!c.phone || c.phone.length < 7) && phone) { c.phone = String(phone).trim(); c.wa = _waNum(phone); }
    if (!_badName(name) && (_badName(c.name) || String(name).trim().length > c.name.length)) c.name = String(name).trim();
    return c;
  };

  for (const h of (state.hist || [])) {
    const c = get(h.client, h.clientPhone); if (!c) continue;
    c.sales.push(h);
    c.totalSpent += Number(h.sell || 0);
    if (h.date && (!c.lastAt || h.date > c.lastAt)) c.lastAt = h.date;
  }
  for (const p of (state.phones || [])) {
    if (p.status !== "Apartado") continue;
    const c = get(p.apartadoClient, p.apartadoPhone); if (!c) continue;
    c.apartados.push(p);
    if (p.date && (!c.lastAt || p.date > c.lastAt)) c.lastAt = p.date;
  }
  for (const r of (state.receivables || [])) {
    if (r.type !== "cobrar") continue;
    const c = get(r.person, r.phone); if (!c) continue;
    c.recs.push(r);
    const pend = Math.max(0, Number(r.totalUsd || 0) - Number(r.paidUsd || 0));
    c.totalDebt += pend;
    if (r.createdAt && (!c.lastAt || r.createdAt > c.lastAt)) c.lastAt = r.createdAt;
  }
  for (const v of (state.voidedSales || [])) {
    const c = get(v.client, v.clientPhone); if (!c) continue;
    c.voids.push(v);
  }

  return [...map.values()].map((c) => {
    c.totalSpent = +c.totalSpent.toFixed(2);
    c.totalDebt = +c.totalDebt.toFixed(2);
    c.sales.sort((a, b) => new Date(b.date || 0) - new Date(a.date || 0));
    c.isVip = c.totalSpent >= 500;
    c.hasDebt = c.totalDebt > 0.01;
    c.hasAp = c.apartados.length > 0;
    return c;
  }).sort((a, b) => (b.totalSpent - a.totalSpent) || (new Date(b.lastAt || 0) - new Date(a.lastAt || 0)));
}

function _injectCrmCss() {
  if (document.getElementById("nexoCrmCss")) return;
  const st = document.createElement("style"); st.id = "nexoCrmCss";
  st.textContent = `
    #nexoCrmSheet{max-width:520px!important;width:100%!important;box-sizing:border-box!important}
    #nexoCrmSheet *{box-sizing:border-box}
    #nexoCrmSheet .nexo-sheet-icbtn{flex:0 0 32px!important;width:32px!important;height:32px!important;border-radius:50%!important;padding:0!important;display:grid!important;place-items:center!important}
    #nexoCrmBody{display:flex!important;flex-direction:column!important;gap:10px;overflow-x:hidden;overflow-y:auto}
    .crm-in{flex:0 0 auto;color-scheme:dark;width:100%;height:36px;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.12);border-radius:10px;color:#f8fafc;font-size:12.5px;padding:0 11px}
    .crm-seg{flex:0 0 auto;display:flex;gap:4px;overflow-x:auto;padding-bottom:2px}
    .crm-seg button{flex:0 0 auto;border:1px solid rgba(255,255,255,.1);background:rgba(9,13,22,.7);color:#94a3b8;font-size:11px;font-weight:700;padding:6px 10px;border-radius:99px;cursor:pointer}
    .crm-seg button.on{background:#8b5cf6;border-color:transparent;color:#fff}
    .crm-card{flex:0 0 auto;background:rgba(19,27,44,.9);border:1px solid rgba(255,255,255,.08);border-radius:13px;padding:11px 12px;display:flex;flex-direction:column;gap:6px}
    .crm-item{cursor:pointer;transition:border-color .15s}.crm-item:hover{border-color:rgba(167,139,250,.5)}
    .crm-tag{display:inline-block;padding:2px 7px;border-radius:99px;font-size:9.5px;font-weight:700;margin-right:4px;background:rgba(139,92,246,.2);color:#c4b5fd}
    .crm-tag.vip{background:rgba(245,158,11,.2);color:#fcd34d}.crm-tag.debt{background:rgba(239,68,68,.2);color:#fca5a5}.crm-tag.ap{background:rgba(56,189,248,.2);color:#7dd3fc}
    .crm-kpi{display:flex;justify-content:space-between;font-size:12px;padding:2px 0}
    .crm-btn{height:34px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.06);color:#f8fafc;border-radius:9px;font-size:11px;font-weight:700;cursor:pointer;padding:0 12px}
    .crm-btn.wa{background:#059669;border-color:transparent}.crm-btn.imei{background:rgba(14,165,233,.18);border-color:rgba(56,189,248,.35);color:#7dd3fc;height:28px;padding:0 9px;font-size:10.5px}
    .crm-row{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:7px 0;border-bottom:1px solid rgba(255,255,255,.06);font-size:11.5px}.crm-row:last-child{border-bottom:none}
  `;
  document.head.appendChild(st);
}

function _renderListHtml(all) {
  const q = _crmQ.trim().toLowerCase();
  const rows = all.filter((c) => {
    if (_crmTab === "vip" && !c.isVip) return false;
    if (_crmTab === "debt" && !c.hasDebt) return false;
    if (_crmTab === "ap" && !c.hasAp) return false;
    if (!q) return true;
    return `${c.name} ${c.phone} ${c.sales.map((s) => `${s.name} ${s.imei || ""}`).join(" ")}`.toLowerCase().includes(q);
  });
  if (!rows.length) return `<div class="crm-card" style="text-align:center;color:#64748b;font-size:12px;padding:22px">Sin clientes para este filtro o búsqueda.</div>`;
  return rows.slice(0, 100).map((c) => {
    const badges = (c.isVip ? `<span class="crm-tag vip">VIP</span>` : "") + (c.hasDebt ? `<span class="crm-tag debt">Debe $${_fmt(c.totalDebt)}</span>` : "") + (c.hasAp ? `<span class="crm-tag ap">Apartado</span>` : "");
    return `<div class="crm-card crm-item" data-ckey="${_esc(c.key)}">
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
        <div style="min-width:0">
          ${badges ? `<div>${badges}</div>` : ""}
          <div style="font-size:13.5px;font-weight:700;color:#f8fafc;margin-top:2px">${_esc(c.name)}</div>
          <div style="font-size:10.5px;color:#94a3b8">${_esc(c.phone || "Sin teléfono")} · ${c.sales.length} compra${c.sales.length === 1 ? "" : "s"}</div>
        </div>
        <div style="text-align:right;white-space:nowrap">
          <div style="font-size:13px;font-weight:800;color:#34d399">$${_fmt(c.totalSpent)}</div>
          <div style="font-size:10px;color:#64748b">Últ: ${_esc(_fmtDt(c.lastAt))}</div>
        </div>
      </div>
    </div>`;
  }).join("");
}

function _renderDetail(b, c) {
  const biz = state.settings?.businessName || "Nexus Store Pro";
  const msg = c.hasDebt
    ? `Hola *${c.name}*, te saludamos de *${biz}* 👋 Te recordamos que tienes un saldo pendiente de *$${_fmt(c.totalDebt)}*. Quedamos atentos.`
    : `Hola *${c.name}*, te saludamos de *${biz}* 👋 ¡Gracias por confiar en nosotros! Estamos a la orden para cualquier equipo o soporte.`;
  b.innerHTML = `<button type="button" id="crmBackList" class="crm-btn" style="width:fit-content;height:30px">← Volver al directorio</button>
    <div class="crm-card">
      <div>${c.isVip ? `<span class="crm-tag vip">VIP</span>` : ""}${c.hasDebt ? `<span class="crm-tag debt">Debe $${_fmt(c.totalDebt)}</span>` : ""}${c.hasAp ? `<span class="crm-tag ap">Apartado</span>` : ""}</div>
      <div style="font-size:16px;font-weight:800;color:#f8fafc">${_esc(c.name)}</div>
      <div style="font-size:11.5px;color:#94a3b8">${_esc(c.phone || "Sin teléfono registrado")}</div>
      <div class="crm-kpi" style="margin-top:4px"><span style="color:#cbd5e1">Total comprado (${c.sales.length})</span><b style="color:#34d399">$${_fmt(c.totalSpent)}</b></div>
      ${c.hasDebt ? `<div class="crm-kpi"><span style="color:#cbd5e1">Saldo pendiente CxC</span><b style="color:#fca5a5">$${_fmt(c.totalDebt)}</b></div>` : ""}
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-top:4px">
        <button type="button" id="crmWa" class="crm-btn wa">WhatsApp</button>
        <button type="button" id="crmCopy" class="crm-btn">Copiar teléfono</button>
      </div>
    </div>
    ${c.apartados.length ? `<div class="crm-card"><div style="font-size:10.5px;font-weight:800;color:#7dd3fc;text-transform:uppercase">Apartados activos (${c.apartados.length})</div>${c.apartados.map((p) => `<div class="crm-row"><div style="min-width:0;flex:1"><b style="color:#f8fafc">${_esc(p.model)}</b><div style="font-size:10px;color:#94a3b8">Abono: $${_fmt(p.apartadoAbono || 0)} · Precio: $${_fmt(p.price || 0)}</div></div><button type="button" class="crm-btn imei" data-openimei="${_esc(p.id)}">IMEI</button></div>`).join("")}</div>` : ""}
    ${c.recs.length ? `<div class="crm-card"><div style="font-size:10.5px;font-weight:800;color:#fca5a5;text-transform:uppercase">Cuentas por Cobrar (${c.recs.length})</div>${c.recs.map((r) => {
      const pend = Math.max(0, Number(r.totalUsd || 0) - Number(r.paidUsd || 0));
      return `<div class="crm-row"><div style="min-width:0;flex:1"><b style="color:#f8fafc">${_esc(r.concept || "Crédito")}</b><div style="font-size:10px;color:#94a3b8">Pagado $${_fmt(r.paidUsd || 0)} / $${_fmt(r.totalUsd || 0)}</div></div><b style="color:${pend > 0 ? "#fca5a5" : "#34d399"}">${pend > 0 ? "$" + _fmt(pend) : "Saldado"}</b></div>`;
    }).join("")}</div>` : ""}
    <div class="crm-card"><div style="font-size:10.5px;font-weight:800;color:#c4b5fd;text-transform:uppercase">Historial de compras (${c.sales.length})</div>${c.sales.length ? c.sales.map((h) => `<div class="crm-row"><div style="min-width:0;flex:1"><b style="color:#f8fafc">${_esc(h.name)}</b><div style="font-size:10px;color:#94a3b8">${_esc(_fmtDt(h.date))}${h.imei && h.imei !== "N/A" ? ` · IMEI ${_esc(h.imei)}` : ""} · $${_fmt(h.sell)}</div></div>${h.type !== "acc" ? `<button type="button" class="crm-btn imei" data-openimei="${_esc(h.id)}">IMEI</button>` : ""}</div>`).join("") : `<div style="font-size:11.5px;color:#64748b;text-align:center;padding:8px">Sin compras registradas.</div>`}</div>`;
  b.querySelector("#crmBackList").onclick = () => { _crmKey = null; renderCrmModal(); };
  b.querySelector("#crmWa").onclick = () => {
    if (!c.wa) { window.showToast?.("Este cliente no tiene teléfono válido"); return; }
    window.open(`https://wa.me/${c.wa}?text=${encodeURIComponent(msg)}`, "_blank");
  };
  b.querySelector("#crmCopy").onclick = () => {
    if (!c.phone) { window.showToast?.("Sin teléfono registrado"); return; }
    navigator.clipboard?.writeText(c.phone).then(() => window.showToast?.("Teléfono copiado", true)).catch(() => window.showToast?.("No se pudo copiar"));
  };
  b.querySelectorAll("[data-openimei]").forEach((btn) => btn.onclick = () => {
    closeCrmModal(true);
    window.openImeiPassportModal?.(btn.dataset.openimei, { returnToCrmKey: c.key });
  });
}

export function renderCrmModal() {
  const b = document.getElementById("nexoCrmBody"); if (!b) return;
  const all = _buildClients();
  if (_crmKey) { const c = all.find((x) => x.key === _crmKey); if (c) return _renderDetail(b, c); _crmKey = null; }
  const tabs = [["all", `Todos (${all.length})`], ["vip", "VIP"], ["debt", "Con deuda"], ["ap", "Apartados"]];
  b.innerHTML = `<input id="crmQ" class="crm-in" value="${_esc(_crmQ)}" placeholder="Buscar cliente, teléfono, modelo o IMEI..." />
    <div class="crm-seg">${tabs.map(([k, l]) => `<button type="button" data-ct="${k}" class="${_crmTab === k ? "on" : ""}">${l}</button>`).join("")}</div>
    <div id="crmList" style="display:flex;flex-direction:column;gap:8px">${_renderListHtml(all)}</div>`;
  const bind = () => b.querySelectorAll("[data-ckey]").forEach((el) => el.onclick = () => { _crmKey = el.dataset.ckey; renderCrmModal(); });
  bind();
  b.querySelectorAll("[data-ct]").forEach((el) => el.onclick = () => { _crmTab = el.dataset.ct; renderCrmModal(); });
  b.querySelector("#crmQ").oninput = (e) => { _crmQ = e.target.value; b.querySelector("#crmList").innerHTML = _renderListHtml(all); bind(); };
}

export function closeCrmModal(immediate = false) {
  const w = document.getElementById("nexoCrmModal"); if (!w) return;
  if (_crmEsc) { document.removeEventListener("keydown", _crmEsc); _crmEsc = null; }
  if (immediate) { w.remove(); _crmClosing = false; return; }
  if (_crmClosing) return; _crmClosing = true; w.classList.remove("open"); w.style.opacity = "0";
  const sh = document.getElementById("nexoCrmSheet"); if (sh) { sh.style.transition = "transform .22s ease-in"; sh.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _crmClosing = false; }, 230);
}

export function openCrmModal(query = "", initialKey = null) {
  injectUnifiedUiCss(); _injectCrmCss(); closeCrmModal(true);
  _crmKey = initialKey || null; _crmQ = String(query || ""); _crmTab = "all";
  const w = document.createElement("div"); w.id = "nexoCrmModal"; w.className = "nexo-sheet-bg";
  w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true"); w.onclick = (e) => { if (e.target === w) closeCrmModal(); };
  w.innerHTML = `<div id="nexoCrmSheet" class="nexo-sheet-panel"><div id="nexoCrmHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div><div style="display:flex;align-items:center;justify-content:space-between;gap:10px"><div style="display:flex;align-items:center;gap:10px;min-width:0"><button type="button" id="btnCrmBack" class="nexo-sheet-icbtn" title="Herramientas">‹</button><div><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Directorio CRM</div><div style="font-size:11px;color:#94a3b8">Clientes, compras, deudas e historial IMEI</div></div></div><button type="button" id="btnCrmClose" class="nexo-sheet-icbtn">✕</button></div></div><div id="nexoCrmBody" class="nexo-sheet-scroll"></div></div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  attachSheetDrag({ backdrop: w, sheet: document.getElementById("nexoCrmSheet"), handle: document.getElementById("nexoCrmHandle"), scrollEl: document.getElementById("nexoCrmBody"), onClose: closeCrmModal });
  document.getElementById("btnCrmBack").onclick = (e) => { e.stopPropagation(); closeCrmModal(true); window.openToolsDrawer?.(); };
  document.getElementById("btnCrmClose").onclick = (e) => { e.stopPropagation(); closeCrmModal(); };
  _crmEsc = (e) => { if (e.key === "Escape") closeCrmModal(); }; document.addEventListener("keydown", _crmEsc);
  renderCrmModal();
}
Object.assign(window, { openCrmModal, closeCrmModal, renderCrmModal });
