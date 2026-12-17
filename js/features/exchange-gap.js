import { state } from "../state.js";
import { $, fNum, fMoney, icon } from "../utils.js";
import { openModal, modalHeader, closeModal } from "../modals.js";

const DEFAULT_FEES = {
  paypal: { label: "PayPal", pct: 5.4, fixed: 0.30 },
  zinli: { label: "Zinli", pct: 1.0, fixed: 0 },
  binance: { label: "Binance P2P / Pay", pct: 0.35, fixed: 0 },
  custom: { label: "Otra pasarela", pct: 3.0, fixed: 0 }
};
const _fBs = (n) => Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function _injectEgCss() {
  if (document.getElementById("egModalCss")) return;
  const st = document.createElement("style"); st.id = "egModalCss";
  st.textContent = `
    #egTopBox{padding:7px 9px;background:var(--surface-2);border-radius:10px;margin-bottom:6px;border:1px solid var(--border)}
    #egTopBox input,#fExGap input,#fExGap select{color-scheme:dark;height:32px!important;min-height:32px!important;font-size:12px!important;padding-top:0!important;padding-bottom:0!important}
    #egTopBox label,#fExGap .field>label{font-size:10px!important;line-height:1.15!important;margin:0 0 2px!important;display:block}
    #fExGap{display:grid!important;grid-template-columns:1fr 1fr!important;gap:6px 8px!important;margin:0!important}
    #fExGap .field{margin:0!important;min-width:0}
    #fExGap .field.full{grid-column:1 / -1}
    #egFooter{grid-column:1 / -1;position:sticky;bottom:0;z-index:6;display:flex;align-items:center;gap:8px;margin-top:4px;padding:8px 0 4px;border-top:1px solid rgba(255,255,255,.08);background:rgba(15,23,42,.95);backdrop-filter:blur(6px)}
    #egFooter .btn{height:36px!important;min-height:36px!important;padding:0 12px!important;font-size:12px!important;font-weight:700!important;line-height:1!important;white-space:nowrap!important;display:inline-flex!important;align-items:center!important;justify-content:center!important;gap:6px!important;border-radius:10px!important;margin:0!important}
    #egCloseBtn{flex:0 0 92px}
    #egSaveRatesBtn{flex:1 1 auto;transition:background .18s}
    #egSaveRatesBtn.saved{background:#059669!important;border-color:transparent!important}
  `;
  document.head.appendChild(st);
}
export function getGatewayFees() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("nexoGatewayFees") || "{}") || {}; } catch {}
  const fromState = state?.settings?.gatewayFees || {}, out = {};
  for (const [k, def] of Object.entries(DEFAULT_FEES)) {
    const src = fromState[k] || saved[k] || {};
    out[k] = {
      label: def.label,
      pct: Number.isFinite(Number(src.pct)) ? Math.min(95, Math.max(0, Number(src.pct))) : def.pct,
      fixed: Number.isFinite(Number(src.fixed)) ? Math.max(0, Number(src.fixed)) : def.fixed
    };
  }
  return out;
}
export function saveGatewayFees(fees) {
  const clean = {};
  for (const [k, def] of Object.entries(DEFAULT_FEES)) {
    const src = fees?.[k] || {};
    const pct = Number.isFinite(Number(src.pct)) ? Math.min(95, Math.max(0, Number(src.pct))) : def.pct;
    const fixed = Number.isFinite(Number(src.fixed)) ? Math.max(0, Number(src.fixed)) : def.fixed;
    clean[k] = { pct: +pct.toFixed(2), fixed: +fixed.toFixed(2) };
  }
  state.settings = state.settings || {};
  state.settings.gatewayFees = clean;
  try { localStorage.setItem("nexoGatewayFees", JSON.stringify(clean)); } catch {}
  return clean;
}
export function calcExchangeGap(bcvRate, p2pRate) {
  const bcv = Number(bcvRate) || 1, p2p = Number(p2pRate) || bcv;
  return { bcv, p2p, gapBs: Math.max(0, p2p - bcv), gapPct: bcv > 0 ? ((p2p - bcv) / bcv) * 100 : 0 };
}

export function calcProtectedSalePrice({
  costUsd = 0, targetMarginPct = 20, payCurrency = "usd", bsRateType = "bcv",
  customPriceUsd = null, bcvOverride = null, p2pOverride = null, copOverride = null,
  feePct = 0, feeFixed = 0
}) {
  const w = state?.wallet || {}, rates = state?.settings?.rates || {};
  const bcvRate = Number(bcvOverride || w.rateBcv || rates.bcv) || 1;
  const p2pRate = Number(p2pOverride || w.rateP2P || rates.p2p) || bcvRate;
  const copRate = Number(copOverride || w.rate || rates.cop) || 1;
  const cost = Number(costUsd) || 0, marginPct = Number(targetMarginPct) || 0;
  const baseUsd = customPriceUsd > 0 ? Number(customPriceUsd) : cost * (1 + marginPct / 100);
  const adjustedUsdBCV = baseUsd * (p2pRate / bcvRate);
  const totalBsBCV = adjustedUsdBCV * bcvRate, totalBsP2P = baseUsd * p2pRate, totalCOP = baseUsd * copRate;
  const f = Math.min(0.95, Math.max(0, (Number(feePct) || 0) / 100)), fix = Math.max(0, Number(feeFixed) || 0);
  const isGateway = !!(f > 0 || fix > 0 || payCurrency in DEFAULT_FEES);
  const grossToChargeUsd = isGateway ? (baseUsd + fix) / (1 - f) : baseUsd;
  const feeAbsorbedUsd = isGateway ? baseUsd * f + fix : 0;
  let chargedBs = 0, chargedCop = 0, realUsdtNet = baseUsd;
  if (["mercantil", "bdv", "bs_cash"].includes(payCurrency)) {
    chargedBs = baseUsd * (bsRateType === "p2p" ? p2pRate : bcvRate);
    realUsdtNet = chargedBs / p2pRate;
  } else if (payCurrency === "cop") { chargedCop = totalCOP; realUsdtNet = chargedCop / copRate; }
  else if (isGateway) { realUsdtNet = Math.max(0, baseUsd - feeAbsorbedUsd); }
  const realMarginUsd = realUsdtNet - cost;
  const realMarginPct = cost > 0 ? (realMarginUsd / cost) * 100 : (realUsdtNet > 0 ? 100 : 0);
  return { costUsd: cost, baseUsd, marginPct, adjustedUsdBCV, totalBsBCV, totalBsP2P, totalCOP, chargedBs, chargedCop, chargedUsdNominal: baseUsd, realUsdtNet, realMarginUsd, realMarginPct, bcvRate, p2pRate, copRate, grossToChargeUsd, feeAbsorbedUsd, feePct: f * 100, feeFixed: fix, isProtected: realMarginUsd >= 0 };
}

export function openExchangeGapModal(presetCostUsd = 0, presetPriceUsd = 0) {
  _injectEgCss();
  const w = state?.wallet || {}, rates = state?.settings?.rates || {};
  let savedBcv = Number(w.rateBcv || rates.bcv) || 1;
  let savedP2p = Number(w.rateP2P || rates.p2p) || savedBcv;
  const draftFees = JSON.parse(JSON.stringify(getGatewayFees()));
  const initialCost = Number(presetCostUsd) || 100;
  const initialPrice = Number(presetPriceUsd) || (initialCost > 0 ? initialCost * 1.25 : 125);
  const initialMargin = initialCost > 0 ? ((initialPrice - initialCost) / initialCost) * 100 : 25;
  const gwOpt = (k) => `<option value="${k}">${draftFees[k].label} (${draftFees[k].pct}%${draftFees[k].fixed > 0 ? ` + $${draftFees[k].fixed}` : ""})</option>`;

  openModal(`${modalHeader("Brecha y Comisiones")}
    <div id="egTopBox">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
        <div><label for="egBcvRate" style="color:var(--muted);text-transform:uppercase;font-weight:600">Tasa BCV</label><input type="number" id="egBcvRate" class="input sm" value="${savedBcv}" step="0.01"></div>
        <div><label for="egP2pRate" style="color:var(--muted);text-transform:uppercase;font-weight:600">Tasa Binance P2P</label><input type="number" id="egP2pRate" class="input sm" value="${savedP2p}" step="0.01"></div>
      </div>
      <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;margin-top:4px">
        <div id="egGapSummary" style="font-size:11px;color:var(--accent);font-weight:600"></div>
        <span id="egSaveState" style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;display:none"></span>
      </div>
    </div>
    <form id="fExGap" onsubmit="return false;">
      <div class="field"><label for="egCostUsd">Costo Inventario (USD)</label><input class="input" id="egCostUsd" type="number" step="0.01" value="${initialCost}"></div>
      <div class="field"><label for="egMarginPct">Margen Deseado (%)</label><input class="input" id="egMarginPct" type="number" step="0.1" value="${initialMargin.toFixed(1)}"></div>
      <div class="field full"><label for="egPayCurrency">Moneda / Pasarela de Cobro</label>
        <select class="input" id="egPayCurrency">
          <option value="mercantil">Bolívares (Mercantil / BDV / Cash)</option>
          <option value="cop">Pesos COP</option>
          <option value="usd">Efectivo USD / USDT (0%)</option>
          ${gwOpt("paypal")}${gwOpt("zinli")}${gwOpt("binance")}${gwOpt("custom")}
        </select>
      </div>
      <div class="field full" id="egBsRateTypeWrap"><label>Tasa aplicada al cobrar en Bs</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:2px">
          <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;cursor:pointer;margin:0"><input type="radio" name="egBsRateType" value="bcv" checked style="height:auto!important;min-height:0!important"> BCV Oficial</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:11.5px;cursor:pointer;margin:0"><input type="radio" name="egBsRateType" value="p2p" style="height:auto!important;min-height:0!important"> Binance P2P</label>
        </div>
      </div>
      <div class="field full" id="egFeeWrap" style="display:none">
        <div style="display:grid;grid-template-columns:1fr 1fr auto;gap:8px;align-items:end">
          <div><label for="egFeePct">Comisión (%)</label><input class="input" id="egFeePct" type="number" step="0.01" min="0" max="95" value="0"></div>
          <div><label for="egFeeFix">Fija ($)</label><input class="input" id="egFeeFix" type="number" step="0.01" min="0" value="0"></div>
          <button type="button" id="egResetFeeBtn" class="btn ghost sm" title="Restaurar comisión por defecto" style="height:32px;padding:0 9px;font-size:10.5px">Reset</button>
        </div>
      </div>
      <div class="field full"><div id="egSimulationCard" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:8px 10px"></div></div>
      <div id="egFooter">
        <button type="button" id="egCloseBtn" class="btn ghost" onclick="closeModals()">Cerrar</button>
        <button type="button" id="egSaveRatesBtn" class="btn primary">${icon("check", 14)} Guardar cambios</button>
      </div>
    </form>`);

  const payEl = $("#egPayCurrency"), feePctEl = $("#egFeePct"), feeFixEl = $("#egFeeFix");
  const stateEl = $("#egSaveState"), saveBtn = $("#egSaveRatesBtn");
  const snapFees = () => JSON.stringify(Object.keys(DEFAULT_FEES).map((k) => [k, +(draftFees[k].pct).toFixed(2), +(draftFees[k].fixed).toFixed(2)]));
  let savedFeeSnap = snapFees(), flashTimer = null;

  const refreshSaveBadge = () => {
    const bcvCur = Number($("#egBcvRate")?.value), p2pCur = Number($("#egP2pRate")?.value);
    const dirty = Math.abs(bcvCur - savedBcv) > 0.0001 || Math.abs(p2pCur - savedP2p) > 0.0001 || snapFees() !== savedFeeSnap;
    if (!stateEl || flashTimer) return;
    if (dirty) {
      stateEl.style.display = "inline-block";
      stateEl.style.background = "rgba(245,158,11,.18)";
      stateEl.style.color = "#fbbf24";
      stateEl.textContent = "Sin guardar";
    } else stateEl.style.display = "none";
  };
  const syncOptLabel = (k) => {
    const o = payEl?.querySelector(`option[value="${k}"]`);
    if (o && draftFees[k]) o.textContent = `${draftFees[k].label} (${draftFees[k].pct}%${draftFees[k].fixed > 0 ? ` + $${draftFees[k].fixed}` : ""})`;
  };
  payEl?.addEventListener("change", () => {
    const p = draftFees[payEl.value];
    if (p && feePctEl && feeFixEl) { feePctEl.value = p.pct; feeFixEl.value = p.fixed; }
  });
  const onFeeInput = () => {
    const k = payEl?.value;
    if (k in draftFees) {
      draftFees[k].pct = Math.min(95, Math.max(0, Number(feePctEl?.value) || 0));
      draftFees[k].fixed = Math.max(0, Number(feeFixEl?.value) || 0);
      syncOptLabel(k);
    }
  };
  feePctEl?.addEventListener("input", onFeeInput);
  feeFixEl?.addEventListener("input", onFeeInput);
  $("#egResetFeeBtn")?.addEventListener("click", () => {
    const k = payEl?.value;
    if (!(k in DEFAULT_FEES)) return;
    draftFees[k] = { ...DEFAULT_FEES[k] };
    feePctEl.value = draftFees[k].pct; feeFixEl.value = draftFees[k].fixed;
    syncOptLabel(k); updateSim();
  });

  const updateSim = () => {
    const bcvVal = Number($("#egBcvRate")?.value) || savedBcv, p2pVal = Number($("#egP2pRate")?.value) || savedP2p;
    const costVal = Number($("#egCostUsd")?.value) || 0, marginVal = Number($("#egMarginPct")?.value) || 0;
    const payCur = payEl?.value || "mercantil";
    const bsRateType = document.querySelector('input[name="egBsRateType"]:checked')?.value || "bcv";
    const isBs = ["mercantil", "bdv", "bs_cash"].includes(payCur), isGw = payCur in DEFAULT_FEES;
    const gap = calcExchangeGap(bcvVal, p2pVal);
    if ($("#egGapSummary")) $("#egGapSummary").innerHTML = `Brecha: <b>+${_fBs(gap.gapBs)} Bs</b> (+${gap.gapPct.toFixed(2)}%)`;
    if ($("#egBsRateTypeWrap")) $("#egBsRateTypeWrap").style.display = isBs ? "block" : "none";
    if ($("#egFeeWrap")) $("#egFeeWrap").style.display = isGw ? "block" : "none";
    const c = calcProtectedSalePrice({
      costUsd: costVal, targetMarginPct: marginVal, payCurrency: payCur, bsRateType,
      bcvOverride: bcvVal, p2pOverride: p2pVal,
      feePct: isGw ? Number(feePctEl?.value) || 0 : 0, feeFixed: isGw ? Number(feeFixEl?.value) || 0 : 0
    });
    const card = $("#egSimulationCard"); if (card) {
      const isWarn = c.realMarginUsd < 0;
      card.style.borderColor = isWarn ? "var(--red)" : (c.realMarginPct < c.marginPct - 0.1 ? "var(--amber)" : "var(--green)");
      let body = "";
      if (isBs) body = `<div>Cobro en Bs (${bsRateType.toUpperCase()}): <b>${_fBs(c.chargedBs)} Bs</b></div><div>Ajustado p/ recomprar USDT: <b>${_fBs(c.totalBsBCV)} Bs</b></div><div style="margin-top:2px;color:var(--amber)">Neto real al pasar a USDT: <b>${fMoney(c.realUsdtNet)} USDT</b></div>`;
      else if (payCur === "cop") body = `<div>Cobro en COP: <b>${fNum(Math.round(c.totalCOP))} COP</b> (tasa ${fNum(c.copRate)})</div><div style="margin-top:2px;color:var(--green)">Equivalente neto: <b>${fMoney(c.realUsdtNet)} USDT</b></div>`;
      else if (isGw) body = `<div>Para recibir <b>${fMoney(c.baseUsd)}</b> netos, cobra: <b style="color:var(--accent)">${fMoney(c.grossToChargeUsd)}</b></div><div style="margin-top:2px">Comisión si la absorbes: <b>−${fMoney(c.feeAbsorbedUsd)}</b> (${c.feePct.toFixed(2)}% + ${fMoney(c.feeFixed)})</div><div style="margin-top:2px;color:var(--amber)">Sin recargo te quedan: <b>${fMoney(c.realUsdtNet)}</b></div>`;
      else body = `<div>Cobro directo sin comisión ni brecha: <b>${fMoney(c.realUsdtNet)} USDT</b></div>`;
      card.innerHTML = `<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <div><span style="font-size:9.5px;color:var(--faint)">PRECIO BASE USD</span><div style="font-size:15px;font-weight:700">${fMoney(c.baseUsd)}</div></div>
          <div><span style="font-size:9.5px;color:var(--faint)">${isGw ? "COBRAR BRUTO" : "AJUSTADO A BCV"}</span><div style="font-size:15px;font-weight:700;color:var(--accent)">${fMoney(isGw ? c.grossToChargeUsd : c.adjustedUsdBCV)}</div></div>
        </div>
        <div style="margin-top:5px;padding:6px 8px;border-radius:6px;background:var(--surface-2);font-size:11px;line-height:1.35">${body}</div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;padding-top:5px;border-top:1px dashed var(--border)">
          <span style="font-size:11px;color:var(--muted)">Ganancia real ${isGw ? "absorbiendo comisión" : "post-P2P"}:</span>
          <span style="font-size:13px;font-weight:700;color:${isWarn ? "var(--red)" : "var(--green)"}">${fMoney(c.realMarginUsd)} (${c.realMarginPct.toFixed(1)}%)</span>
        </div>`;
    }
    refreshSaveBadge();
  };
  ["egBcvRate", "egP2pRate", "egCostUsd", "egMarginPct", "egPayCurrency", "egFeePct", "egFeeFix"].forEach((id) => {
    $(`#${id}`)?.addEventListener("input", updateSim);
    $(`#${id}`)?.addEventListener("change", updateSim);
  });
  document.querySelectorAll('input[name="egBsRateType"]').forEach((el) => el.addEventListener("change", updateSim));

  saveBtn?.addEventListener("click", async () => {
    const bcvVal = Number($("#egBcvRate")?.value), p2pVal = Number($("#egP2pRate")?.value);
    if (!(bcvVal > 0) || !(p2pVal > 0)) { window.showToast?.("Revisa las tasas (deben ser mayores a 0)"); return; }
    saveBtn.disabled = true;
    try {
      state.wallet.rateBcv = bcvVal; state.wallet.rateP2P = p2pVal; state.wallet.rateParalelo = p2pVal;
      try { localStorage.setItem("rateBcv", String(bcvVal)); localStorage.setItem("rateP2P", String(p2pVal)); } catch {}
      saveGatewayFees(draftFees);
      savedBcv = bcvVal; savedP2p = p2pVal; savedFeeSnap = snapFees();
      await window.saveAll?.();
      window.renderWallet?.();
      window.showToast?.("Tasas y comisiones guardadas", true);
      if (flashTimer) clearTimeout(flashTimer);
      if (stateEl) { stateEl.style.display = "inline-block"; stateEl.style.background = "rgba(16,185,129,.2)"; stateEl.style.color = "#34d399"; stateEl.textContent = "Guardado ✓"; }
      saveBtn.classList.add("saved"); saveBtn.innerHTML = `${icon("check", 14)} Guardado ✓`;
      flashTimer = setTimeout(() => {
        flashTimer = null; saveBtn.classList.remove("saved");
        saveBtn.innerHTML = `${icon("check", 14)} Guardar cambios`; refreshSaveBadge();
      }, 1900);
    } finally { saveBtn.disabled = false; }
  });
  updateSim();
}

export function renderSellGapAlert(sellUsd = 0, costUsd = 0, account = "usd", bsRateType = "bcv") {
  const price = Number(sellUsd) || 0, cost = Number(costUsd) || 0;
  const isBs = ["mercantil", "bdv", "bs_cash"].includes(account), isGw = account in DEFAULT_FEES;
  if (!isBs && account !== "cop" && !isGw) return "";
  const fee = isGw ? getGatewayFees()[account] : { pct: 0, fixed: 0 };
  const c = calcProtectedSalePrice({ costUsd: cost, targetMarginPct: 0, payCurrency: account, bsRateType, customPriceUsd: price, feePct: fee.pct, feeFixed: fee.fixed });
  const gap = calcExchangeGap(c.bcvRate, c.p2pRate);
  const isWarn = c.realMarginUsd < 0, isRisk = (isBs && bsRateType === "bcv" && gap.gapPct > 3) || (isGw && c.feeAbsorbedUsd > 0);
  const col = isWarn ? "var(--red)" : (isRisk ? "var(--amber)" : "var(--green)");
  const bg = isWarn ? "var(--red-bg)" : (isRisk ? "var(--amber-bg)" : "var(--green-bg)");
  const note = isGw && c.feeAbsorbedUsd > 0
    ? `<div style="font-size:10.5px;color:var(--text);margin-top:3px">Comisión ${fee.label} (−${fMoney(c.feeAbsorbedUsd)}). Para recibir ${fMoney(price)} netos, cobra <b>${fMoney(c.grossToChargeUsd)}</b>.</div>`
    : (isBs && bsRateType === "bcv" && gap.gapPct > 3 ? `<div style="font-size:10.5px;color:var(--text);margin-top:3px">⚠️ Brecha +${gap.gapPct.toFixed(1)}% en P2P. Sugiere cobro a Tasa P2P o ajusta el monto.</div>` : "");
  return `<div class="sell-gap-badge" style="margin-top:8px;padding:8px 10px;border-radius:8px;background:${bg};border:1px solid ${col};font-size:11.5px">
    <div style="display:flex;justify-content:space-between;align-items:center;font-weight:600;color:${col}">
      <span>${icon("zap", 12)} ${isGw ? "Neto tras comisión" : "USDT Real Post-P2P"}: <b>${fMoney(c.realUsdtNet)}</b></span>
      <span>Margen Real: <b>${c.realMarginPct.toFixed(1)}%</b></span>
    </div>${note}</div>`;
}
if (typeof window !== "undefined") Object.assign(window, { calcExchangeGap, calcProtectedSalePrice, openExchangeGapModal, renderSellGapAlert, getGatewayFees, saveGatewayFees });
