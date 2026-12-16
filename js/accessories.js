import { state, hooks } from "./state.js";
import { $, $$, firebaseConfig, dataLoaded } from "./firebase-store.js";
import { renderSettings } from "./modals.js";
import { renderPhones } from "./phones.js";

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

const renderWallet = (...a) => hooks.renderWallet?.(...a);
const renderHistory = (...a) => hooks.renderHistory?.(...a);
const bootUI = (...a) => hooks.bootUI?.(...a);

function renderAcc() {
        let inv = 0;
        const q = (state.searchQ || "").toLowerCase().trim();
        const items = state.acc.filter((a) => {
          if (!q) return true;
          if (q === "pendiente" || q === "envio" || q === "envío")
            return a.shipStatus === "pendiente";
          return (
            (a.name || "").toLowerCase().includes(q) ||
            (a.notes || "").toLowerCase().includes(q) ||
            (a.shipStatus || "").toLowerCase().includes(q)
          );
        });
        items.forEach(
          (a) => (inv += parseNum(a.cost) * parseNum(a.qty) + parseNum(a.ship)),
        );
        $("#dashGrid").style.display = "grid";
  $("#dashGrid").style.display = "grid";
  $("#dashGrid").innerHTML =
          `<div class="dash-card wide" style="background:var(--green-bg);border-color:transparent">
    <div class="lbl" style="color:var(--green)">${icon("coins", 12)} Valor inventario accesorios</div>
    <div class="val pos" style="font-size:22px;margin-top:6px">${fMoney(inv)}</div></div>`;
        if (!items.length) {
          $("#view-acc").innerHTML = emptyState(
            "plug",
            "Sin accesorios",
            state.searchQ
              ? "No se encontraron coincidencias."
              : "Presiona + para agregar accesorios.",
          );
          return;
        }
        $("#view-acc").innerHTML = items
          .map((a, index) => {
            const low = a.qty <= (state.settings.lowStock || 2);
            const costBase = parseNum(a.cost);
            const costShip = parseNum(a.ship);
            const totalCost = costBase + costShip;
            const margin = parseNum(a.price) - totalCost;
            const roi = totalCost > 0 ? ((margin / totalCost) * 100).toFixed(1) : 0;
            const ageDays = getInventoryAge(a.date);
            const ageBadge = ageDays !== null ? `<span class="badge age${ageDays > 25 ? " slow" : ""}">${ageDays}d</span>` : "";
            const costBreakdown = costShip > 0
              ? `<span class="cost-breakdown" style="font-size:11px;color:var(--muted);margin-left:8px">${fMoney(costBase)} + ${fMoney(costShip)} envío</span>`
              : "";

            return `
       <div class="card ${low ? "warn" : ""}" style="--i:${index}">
         <div class="row">
           <div class="thumb">${icon("plug", 20)}</div>
           <div class="info" style="flex:1;min-width:0">
             <div class="title">${esc(a.name)}</div>
             <div class="sub">
   Costo ${fMoney(totalCost)}${costBreakdown} · Venta ${fMoney(a.price)}
   ${a.shipStatus === "pendiente" ? `<button class="btn warn sm" style="margin-left:6px;padding:2px 6px;font-size:10px" onclick="payShip('acc','${a.id}')">${icon("truck", 11)} Pagar envío (${fMoney(+a.ship || 0)})</button>` : ""}
 </div>
             <div style="display:flex;gap:6px;margin-top:6px;flex-wrap:wrap;align-items:center">
    <span class="badge neutral">${fmtDate(a.date)}</span>${ageBadge}
    <span class="badge ${margin >= 0 ? "pos" : "neg"}">ROI ${roi}%</span>
    ${low ? `<span class="badge warn">${icon("alert", 11)} Stock bajo</span>` : ""}
  </div></div></div>
  <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:12px;padding-top:10px;border-top:1px solid var(--border)">
    <div class="stock"><button onclick="modStock('${a.id}',-1)">${icon("x",12,2.5)}</button><b>${a.qty}</b><button onclick="modStock('${a.id}',1)">${icon("plus",12,2.5)}</button></div>
    <div style="display:flex;gap:6px;align-items:center">
      <button class="btn green sm" style="height:34px;padding:0 12px" onclick="prepSell('acc','${a.id}')">${icon("tag",13)} Vender</button>
      <button class="btn ghost sm" onclick="editAcc('${a.id}')" style="width:34px;min-width:34px;height:34px;padding:0;justify-content:center">${icon("edit",13)}</button>
      <button class="btn ghost sm" onclick="confirmDelete('acc','${a.id}')" style="width:34px;min-width:34px;height:34px;padding:0;justify-content:center;color:var(--red)">${icon("trash",13)}</button>
    </div>
  </div></div>`;
          })
          .join("");
      }

export {
  renderWallet,
  renderHistory,
  bootUI,
  renderAcc
};
