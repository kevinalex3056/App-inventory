import { state, hooks } from "./state.js";
import { $, $$, firebaseConfig, dataLoaded } from "./firebase-store.js";
import { renderSettings } from "./modals.js";
import { calcTradeInBalance } from "./features/trade-in.js";
import { openRepairModal } from "./features/repair-flow.js";

const _w = typeof window !== "undefined" ? window : globalThis;
const saveAll = (...a) => {
  if (typeof _w._saveAllImpl === "function") return _w._saveAllImpl(...a);
  if (typeof _w.saveAll === "function" && _w.saveAll !== saveAll) return _w.saveAll(...a);
  if (typeof _w.saveData === "function") return _w.saveData(...a);
  if (typeof hooks?.saveAll === "function") return hooks.saveAll(...a);
  if (typeof hooks?.saveData === "function") return hooks.saveData(...a);
  return Promise.resolve();
};
if (typeof _w.saveAll !== "function") _w.saveAll = saveAll;

const pushUndo = (label, snapshot) => {
  if (typeof _w._pushUndoImpl === "function") return _w._pushUndoImpl(label, snapshot);
  if (typeof _w.pushUndo === "function" && _w.pushUndo !== pushUndo) return _w.pushUndo(label, snapshot);
  if (typeof state !== "undefined" && state) {
    state.undoStack = state.undoStack || [];
    state.undoStack.push({ label, snapshot, at: Date.now() });
  }
};
if (typeof _w.pushUndo !== "function") _w.pushUndo = pushUndo;

const showToast = (msg, type) => {
  if (typeof _w._showToastImpl === "function") return _w._showToastImpl(msg, type);
  if (typeof _w.showToast === "function" && _w.showToast !== showToast) return _w.showToast(msg, type);
  if (typeof hooks?.toast === "function") return hooks.toast(msg, type);
};
if (typeof _w.showToast !== "function") _w.showToast = showToast;

const calcConvert = (amount, fromAcc, toAcc) => {
  if (typeof _w._calcConvertImpl === "function") return _w._calcConvertImpl(amount, fromAcc, toAcc);
  if (typeof _w.calcConvert === "function" && _w.calcConvert !== calcConvert) return _w.calcConvert(amount, fromAcc, toAcc);
  const amt = Number(amount) || 0;
  if (!amt || fromAcc === toAcc) return amt;
  const w = (typeof state !== "undefined" && state?.wallet) || {};
  const rates = (typeof state !== "undefined" && state?.settings?.rates) || {};
  const bcv = Number(w.rateBcv || rates.bcv) || 1;
  const p2p = Number(w.rateP2P || w.rateParalelo || rates.p2p) || bcv;
  const cop = Number(w.rate || rates.cop) || 1;
  const curOf = acc => {
    const k = String(acc || "").toLowerCase();
    if (k.includes("cop")) return "COP";
    if (k.includes("bs") || k.includes("mercantil") || k.includes("vzla") || k.includes("pago")) return "BS";
    return "USD";
  };
  const toUsd = (v, acc) => {
    const c = curOf(acc);
    if (c === "USD") return v;
    if (c === "COP") return v / cop;
    const rate = String(acc || "").toLowerCase().includes("p2p") || String(acc || "").toLowerCase().includes("usdt") ? p2p : bcv;
    return v / rate;
  };
  const fromUsd = (usd, acc) => {
    const c = curOf(acc);
    if (c === "USD") return usd;
    if (c === "COP") return usd * cop;
    const rate = String(acc || "").toLowerCase().includes("p2p") || String(acc || "").toLowerCase().includes("usdt") ? p2p : bcv;
    return usd * rate;
  };
  return fromUsd(toUsd(amt, fromAcc), toAcc);
};
if (typeof _w.calcConvert !== "function") _w.calcConvert = calcConvert;
_w.openRepairModal = openRepairModal;


const renderAcc = (...a) => hooks.renderAcc?.(...a);
const renderWallet = (...a) => hooks.renderWallet?.(...a);
const renderHistory = (...a) => hooks.renderHistory?.(...a);
const bootUI = (...a) => hooks.bootUI?.(...a);

function renderPhones() {
        let cost = 0,
          price = 0;
        const q = (state.searchQ || "").toLowerCase().trim();
        const stFilter = state.phoneStatusFilter || "todos";

        const items = state.phones.filter((p) => {
          const statusMatch =
            stFilter === "todos" || (p.status || "Disponible") === stFilter;
          if (!statusMatch) return false;
          if (!q) return true;
          if (q === "pendiente" || q === "envio" || q === "envío")
            return p.shipStatus === "pendiente";
          return (
            (p.model || "").toLowerCase().includes(q) ||
            (p.capacity || "").toLowerCase().includes(q) ||
            (p.color || "").toLowerCase().includes(q) ||
            (p.status || "").toLowerCase().includes(q) ||
            (p.imei || "").toLowerCase().includes(q) ||
            (p.notes || "").toLowerCase().includes(q) ||
            (p.shipStatus || "").toLowerCase().includes(q)
          );
        });

        items.forEach((p) => {
          cost +=
            parseNum(p.cost) + parseNum(p.ship) + parseNum(p.extraCost || 0);
          price += parseNum(p.price);
        });
        const totalMargin = price - cost;
        const totalRoi = cost > 0 ? ((totalMargin / cost) * 100).toFixed(1) : 0;

        /* Dash independiente para Equipos */
        const dash = $("#dashGrid");
        if (state.currentTab === "phones") {
          dash.style.display = "grid";
          dash.style.gridTemplateColumns = "repeat(3, 1fr)";
          dash.style.gap = "8px";
          dash.innerHTML = `
    <div class="dash-card" style="background:linear-gradient(160deg,rgba(148,163,184,0.11),rgba(15,23,42,0.72));border:1px solid rgba(148,163,184,0.18);border-radius:12px;padding:10px 9px">
      <div class="lbl" style="color:#94a3b8;font-size:9.5px;font-weight:700;letter-spacing:0.05em">${icon("box", 11)} INVERSIÓN</div>
      <div class="val" style="color:#f8fafc;font-size:15px;font-weight:700;margin-top:4px">${fMoney(cost)}</div>
      <div style="font-size:9.5px;color:#64748b;margin-top:3px">${items.length} ${items.length === 1 ? "equipo" : "equipos"}</div>
    </div>
    <div class="dash-card" style="background:linear-gradient(160deg,rgba(59,130,246,0.14),rgba(15,23,42,0.72));border:1px solid rgba(59,130,246,0.24);border-radius:12px;padding:10px 9px">
      <div class="lbl" style="color:#60a5fa;font-size:9.5px;font-weight:700;letter-spacing:0.05em">${icon("chart", 11)} PROYECTADO</div>
      <div class="val acc" style="color:#60a5fa;font-size:15px;font-weight:700;margin-top:4px">${fMoney(price)}</div>
      <div style="font-size:9.5px;color:#64748b;margin-top:3px">Venta total</div>
    </div>
    <div class="dash-card" style="background:linear-gradient(160deg,rgba(16,185,129,0.15),rgba(15,23,42,0.72));border:1px solid rgba(16,185,129,0.26);border-radius:12px;padding:10px 9px">
      <div class="lbl" style="color:#34d399;font-size:9.5px;font-weight:700;letter-spacing:0.05em">${icon("percentage", 11)} GANANCIA</div>
      <div class="val pos" style="color:#34d399;font-size:15px;font-weight:700;margin-top:4px">${totalMargin >= 0 ? "+" : ""}${fMoney(totalMargin)}</div>
      <span style="display:inline-block;margin-top:3px;padding:1px 6px;border-radius:999px;font-size:9px;font-weight:700;background:rgba(16,185,129,0.18);color:#34d399">${totalRoi}% ROI</span>
    </div>`;
        } else if (state.currentTab === "history") {
          dash.style.display = "grid";
          dash.style.gridTemplateColumns = "repeat(2, 1fr)";
          dash.style.gap = "8px";
          dash.innerHTML = `
    <div class="dash-card" style="background:linear-gradient(160deg,rgba(59,130,246,0.14),rgba(15,23,42,0.72));border:1px solid rgba(59,130,246,0.24);border-radius:12px;padding:10px 11px">
      <div class="lbl" style="color:#60a5fa;font-size:9.5px;font-weight:700;letter-spacing:0.05em">${icon("chart", 11)} INGRESOS</div>
      <div class="val" style="color:#f8fafc;font-size:16px;font-weight:700;margin-top:4px">${fMoney(rev)}</div>
    </div>
    <div class="dash-card" style="background:linear-gradient(160deg,rgba(16,185,129,0.15),rgba(15,23,42,0.72));border:1px solid rgba(16,185,129,0.26);border-radius:12px;padding:10px 11px">
      <div class="lbl" style="color:#34d399;font-size:9.5px;font-weight:700;letter-spacing:0.05em">${icon("percentage", 11)} GANANCIA TOTAL</div>
      <div class="val pos" style="color:#34d399;font-size:16px;font-weight:700;margin-top:4px">+${fMoney(prof)} <span style="font-size:10px;padding:1px 6px;border-radius:999px;background:rgba(16,185,129,0.18)">${histRoi}%</span></div>
    </div>`;
        } else {
          dash.style.display = "none";
        }

        const selectedCount = Object.keys(state.catalogSelectedIds).filter(
          (k) => state.catalogSelectedIds[k],
        ).length;

        const filtersHtml = `
    <div style="display:flex;gap:6px;margin-bottom:12px;overflow-x:auto;padding-bottom:4px">
      <button class="btn sm ${stFilter === "todos" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('todos')">Todos (${state.phones.length})</button>
      <button class="btn sm ${stFilter === "Disponible" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('Disponible')">Disponible (${state.phones.filter((x) => (x.status || "Disponible") === "Disponible").length})</button>
      <button class="btn sm ${stFilter === "En tránsito" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('En tránsito')">En tránsito (${state.phones.filter((x) => x.status === "En tránsito").length})</button>
      <button class="btn sm ${stFilter === "En revisión" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('En revisión')">En revisión (${state.phones.filter((x) => x.status === "En revisión").length})</button>
      <button class="btn sm ${stFilter === "Apartado" ? "primary" : "ghost"}" onclick="setPhoneStatusFilter('Apartado')">Apartado (${state.phones.filter((x) => x.status === "Apartado").length})</button>
    </div>
    <div style="display:flex;gap:8px;margin-bottom:14px;flex-wrap:wrap">
      <button class="btn ghost sm" onclick="copyCatalogWhatsApp('all')" style="flex:1;border: 1px solid var(--border-color);color: var(--green);">${icon("share", 14)} Catálogo WhatsApp (Todos)</button>
      ${selectedCount > 0 ? `<button class="btn primary sm" onclick="copyCatalogWhatsApp('selected')" style="flex:1;border: 1px solid var(--green);background: var(--green-bg);color: var(--green);">${icon("share", 14)} Cotización WhatsApp (${selectedCount})</button>` : ""}
    </div>
  `;

        if (!items.length) {
          $("#view-phones").innerHTML =
            filtersHtml +
            emptyState(
              "phone",
              "Sin equipos",
              state.searchQ
                ? "No se encontraron equipos con esa búsqueda."
                : "Presiona el botón + para agregar tu primer equipo.",
            );
          return;
        }
        $("#view-phones").innerHTML =
          filtersHtml +
           items
             .map((p, index) => {
               const costBase = parseNum(p.cost);
               const costShip = parseNum(p.ship);
               const costExtra = parseNum(p.extraCost || 0);
               const totalCost = costBase + costShip + costExtra;
               const margin = parseNum(p.price) - totalCost;
               const roi = totalCost > 0 ? ((margin / totalCost) * 100).toFixed(1) : 0;
               const lowBat = (+p.bat || 100) < 80;
  const isApartado = p.status === "Apartado";
  const abono = parseNum(p.apartadoAbono || 0);
  const total = parseNum(p.price);
  const saldoRestante = Math.max(0, total - abono);
  const progress = total > 0 ? (abono / total) * 100 : 0;
  const isSelected = !!state.catalogSelectedIds[p.id];
  const ageDays = getInventoryAge(p.date);
  const ageBadge = ageDays !== null ? `<span class="badge age${ageDays > 25 ? " slow" : ""}">${ageDays}d</span>` : "";
  const extrasList = [];
  if (costShip > 0) extrasList.push(`+${fMoney(costShip)} envío`);
  if (costExtra > 0) extrasList.push(`+${fMoney(costExtra)} taller`);
  const costBreakdown = extrasList.length > 0
    ? `<span style="display:block;color:#94a3b8">Base ${fMoney(costBase)}</span><span style="display:block;color:#64748b">${extrasList.join(" · ")}</span>`
    : "";

return `
<div class="card" style="${isSelected ? "border-color:var(--accent);background:var(--surface-2)" : ""}; --i:${index}">
  <div class="row">
    <div style="display:flex;align-items:center;gap:10px">
      <input type="checkbox" ${isSelected ? "checked" : ""} onchange="toggleCatalogSelect('${p.id}')" style="width:18px;height:18px;cursor:pointer">
      <div class="thumb">${icon("phone", 20)}</div>
    </div>
    <div class="info" style="flex:1;min-width:0">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:3px"><div style="font-size:0.6875rem;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:var(--muted);min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.capacity || "Equipo")} ${p.color ? `· ${esc(p.color)}` : ""} ${p.grade ? `· ${esc(p.grade)}` : ""}</div><div style="flex-shrink:0">${getStatusBadge(p.status)}</div></div><div class="title" style="font-size:1rem;font-weight:700;line-height:1.25;word-break:break-word">${esc(p.model)}</div>
        <div class="sub" style="margin-top:4px">
          IMEI: ${esc(p.imei)}
        </div>
    </div>
  </div>

      ${
        isApartado
          ? `
        <div style="margin-top:8px;padding:8px 10px;background:var(--surface-2);border-radius:8px;border:1px solid var(--border);font-size:12px">
          <div style="margin-bottom:6px"><b>Cliente:</b> ${esc(p.apartadoClient || "N/A")} (${esc(p.apartadoPhone || "N/A")})</div>
          <div style="height:6px; background:var(--border); border-radius:3px; margin-bottom:6px; overflow:hidden">
            <div style="width:${progress}%; height:100%; background:var(--green)"></div>
          </div>
          <div style="display:flex; justify-content:space-between; font-size:11px">
            <span>Abonado: ${fMoney(abono)}</span>
            <span>Resta: ${fMoney(saldoRestante)}</span>
          </div>
        </div>
      `
          : ""
      }

             <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap">
               <span class="badge ${lowBat ? "warn" : ""}">${esc(p.bat)}% batería</span>
               <span class="badge neutral">${fmtDate(p.date)}</span>
               ${ageBadge}
               ${p.extraCost > 0 ? `<span class="badge" onclick="window.openRepairModal('${p.id}')" style="cursor:pointer;background:rgba(245,158,11,0.14);color:#fbbf24;border:1px solid rgba(245,158,11,0.28);display:inline-flex;align-items:center;gap:4px">${icon("settings", 11)} Taller: +${fMoney(p.extraCost)}</span>` : ""}
               ${p.shipStatus === "pendiente" ? `<button class="btn warn sm" style="padding:2px 8px;font-size:11px" onclick="payShip('phone','${p.id}')">${icon("truck", 12)} Pagar envío (${fMoney(+p.ship || 0)})</button>` : ""}
             </div>

             <div class="fin-grid" style="display:grid;grid-template-columns:repeat(3,1fr);gap:7px;margin-top:12px">
  <div style="background:rgba(148,163,184,0.06);border:1px solid rgba(148,163,184,0.14);border-radius:10px;padding:8px 9px;min-width:0">
    <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:#94a3b8;text-transform:uppercase">Costo</div>
    <div style="font-size:13.5px;font-weight:700;color:#f1f5f9;font-variant-numeric:tabular-nums;margin-top:2px">${fMoney(totalCost)}</div>
    <div style="font-size:9.5px;color:#64748b;margin-top:2px;line-height:1.25">${costBreakdown || "Equipo base"}</div>
  </div>
  <div style="background:rgba(59,130,246,0.07);border:1px solid rgba(59,130,246,0.18);border-radius:10px;padding:8px 9px;min-width:0">
    <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:#60a5fa;text-transform:uppercase">Venta</div>
    <div style="font-size:13.5px;font-weight:700;color:#ffffff;font-variant-numeric:tabular-nums;margin-top:2px">${fMoney(p.price)}</div>
    <div style="font-size:9.5px;color:#64748b;margin-top:2px;line-height:1.25">${isApartado ? "Apartado" : "PVP lista"}</div>
  </div>
  <div style="background:${margin >= 0 ? "rgba(16,185,129,0.08)" : "rgba(239,68,68,0.08)"};border:1px solid ${margin >= 0 ? "rgba(16,185,129,0.22)" : "rgba(239,68,68,0.22)"};border-radius:10px;padding:8px 9px;min-width:0">
    <div style="font-size:9.5px;font-weight:700;letter-spacing:0.05em;color:${margin >= 0 ? "#34d399" : "#f87171"};text-transform:uppercase">Ganancia</div>
    <div style="font-size:13.5px;font-weight:700;color:${margin >= 0 ? "#34d399" : "#f87171"};font-variant-numeric:tabular-nums;margin-top:2px">${margin >= 0 ? "+" : ""}${fMoney(margin)}</div>
    <span style="display:inline-block;margin-top:3px;padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:${margin >= 0 ? "rgba(16,185,129,0.16)" : "rgba(239,68,68,0.16)"};color:${margin >= 0 ? "#34d399" : "#f87171"}">${roi}% ROI</span>
  </div>
</div>
        <div class="actions" style="display:flex; gap:6px; margin-top:12px; align-items:center;">
          <button class="btn ghost sm" onclick="window.openRepairModal('${p.id}')" style="width:34px;min-width:34px;height:34px;flex:0 0 34px;padding:0;justify-content:center;color:var(--accent)" title="Taller / Revisión">${icon("settings", 14)}</button>
          ${
            isApartado
              ? `
            <button class="btn green sm" style="flex:1" onclick="liquidateApartado('${p.id}')">${icon("check", 14)} Completar venta</button>
            <button class="btn ghost sm" style="flex:1" onclick="cancelApartado('${p.id}')">${icon("x", 14)} Cancelar</button>
          `
              : `
            <button class="btn green sm" style="flex:1" onclick="prepSell('phone','${p.id}')">${icon("tag", 14)} Vender</button>
            <button class="btn ghost sm" style="flex:1" onclick="prepApartado('${p.id}')" title="Apartar equipo">${icon("briefcase", 14)} Apartar</button>
          `
          }
          <button class="btn ghost sm" onclick="event.stopPropagation();window.openImeiPassportModal?.('${p.id}')" title="Hoja de Vida IMEI" style="width:34px;min-width:34px;height:34px;flex:0 0 34px;padding:0;display:grid;place-items:center;border-radius:10px;color:#38bdf8"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><line x1="7" y1="9" x2="17" y2="9"/><line x1="7" y1="13" x2="13" y2="13"/></svg></button>
            <button class="btn ghost sm" onclick="editPhone('${p.id}')" style="width:34px;min-width:34px;height:34px;flex:0 0 34px;padding:0;justify-content:center" title="Editar">${icon("edit", 14)}</button>
          <button class="btn ghost sm" onclick="confirmDelete('phone','${p.id}')" style="width:34px;min-width:34px;height:34px;flex:0 0 34px;padding:0;justify-content:center;color:var(--red)" title="Eliminar">${icon("trash", 14)}</button>
        </div>
      </div>`;
            })
            .join("");
      }

export {
  renderAcc,
  renderWallet,
  renderHistory,
  bootUI,
  renderPhones
};
