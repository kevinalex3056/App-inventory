import { state } from "../state.js";
import { $, fNum, fMoney, esc, icon } from "../utils.js";
import { openModal, modalHeader, closeModal } from "../modals.js";

/**
 * Calculates absolute gap in Bs and percentage difference between P2P and BCV rates.
 */
export function calcExchangeGap(bcvRate, p2pRate) {
  const bcv = Number(bcvRate) || 1;
  const p2p = Number(p2pRate) || bcv;
  const gapBs = Math.max(0, p2p - bcv);
  const gapPct = bcv > 0 ? ((p2p - bcv) / bcv) * 100 : 0;
  return { bcv, p2p, gapBs, gapPct };
}

/**
 * Calculates protected sale price, adjusted prices for BCV/P2P/COP,
 * and actual net USDT remaining after inventory replacement.
 */
export function calcProtectedSalePrice({
  costUsd = 0,
  targetMarginPct = 20,
  payCurrency = "usd",
  bsRateType = "bcv",
  customPriceUsd = null
}) {
  const w = state?.wallet || {};
  const rates = state?.settings?.rates || {};
  const bcvRate = Number(w.rateBcv || rates.bcv) || 1;
  const p2pRate = Number(w.rateP2P || rates.p2p) || bcvRate;
  const copRate = Number(w.rate || rates.cop) || 1;

  const cost = Number(costUsd) || 0;
  const marginPct = Number(targetMarginPct) || 0;
  const baseUsd = customPriceUsd !== null && customPriceUsd !== undefined && customPriceUsd > 0
    ? Number(customPriceUsd)
    : cost * (1 + marginPct / 100);

  const adjustedUsdBCV = baseUsd * (p2pRate / bcvRate);
  const totalBsBCV = adjustedUsdBCV * bcvRate;
  const totalBsP2P = baseUsd * p2pRate;
  const totalCOP = baseUsd * copRate;

  let chargedBs = 0;
  let chargedCop = 0;
  let chargedUsdNominal = baseUsd;
  let realUsdtNet = baseUsd;

  const isBs = ["mercantil", "bdv", "bs_cash"].includes(payCurrency);

  if (isBs) {
    const activeRate = bsRateType === "p2p" ? p2pRate : bcvRate;
    chargedBs = baseUsd * activeRate;
    realUsdtNet = chargedBs / p2pRate;
    chargedUsdNominal = baseUsd;
  } else if (payCurrency === "cop") {
    chargedCop = totalCOP;
    realUsdtNet = chargedCop / copRate;
    chargedUsdNominal = baseUsd;
  } else {
    realUsdtNet = baseUsd;
    chargedUsdNominal = baseUsd;
  }

  const realMarginUsd = realUsdtNet - cost;
  const realMarginPct = cost > 0 ? (realMarginUsd / cost) * 100 : (realUsdtNet > 0 ? 100 : 0);

  return {
    costUsd: cost,
    baseUsd,
    marginPct,
    adjustedUsdBCV,
    totalBsBCV,
    totalBsP2P,
    totalCOP,
    chargedBs,
    chargedCop,
    chargedUsdNominal,
    realUsdtNet,
    realMarginUsd,
    realMarginPct,
    bcvRate,
    p2pRate,
    copRate,
    isProtected: realMarginUsd >= 0
  };
}

/**
 * Modal with live interactive simulation of gap and margin protection.
 */
export function openExchangeGapModal(presetCostUsd = 0, presetPriceUsd = 0) {
  const w = state?.wallet || {};
  const rates = state?.settings?.rates || {};
  const bcv = Number(w.rateBcv || rates.bcv) || 1;
  const p2p = Number(w.rateP2P || rates.p2p) || bcv;
  const cop = Number(w.rate || rates.cop) || 1;

  const initialCost = Number(presetCostUsd) || 100;
  const initialPrice = Number(presetPriceUsd) || (initialCost > 0 ? initialCost * 1.25 : 125);
  const initialMargin = initialCost > 0 ? ((initialPrice - initialCost) / initialCost) * 100 : 25;

  openModal(`${modalHeader("Calculadora de Brecha & Protección de Margen")}
    <div style="padding:12px;background:var(--surface-2);border-radius:10px;margin-bottom:14px;border:1px solid var(--border)">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
        <div>
          <label style="font-size:10.5px;color:var(--muted);text-transform:uppercase;font-weight:600">Tasa BCV</label>
          <input type="number" id="egBcvRate" class="input sm" value="${bcv}" step="0.01" style="margin-top:2px">
        </div>
        <div>
          <label style="font-size:10.5px;color:var(--muted);text-transform:uppercase;font-weight:600">Tasa Binance P2P</label>
          <input type="number" id="egP2pRate" class="input sm" value="${p2p}" step="0.01" style="margin-top:2px">
        </div>
      </div>
      <div id="egGapSummary" style="margin-top:8px;font-size:12px;color:var(--accent);font-weight:600"></div>
    </div>

    <form id="fExGap" class="form-grid" onsubmit="return false;">
      <div class="field"><label>Costo Inventario (USD)</label><input class="input" id="egCostUsd" type="number" step="0.01" value="${initialCost}"></div>
      <div class="field"><label>Margen Deseado (%)</label><input class="input" id="egMarginPct" type="number" step="0.1" value="${initialMargin.toFixed(1)}"></div>

      <div class="field full">
        <label>Moneda de Cobro Simular</label>
        <select class="input" id="egPayCurrency">
          <option value="mercantil">Bolívares (Mercantil / BDV / Cash)</option>
          <option value="cop">Pesos COP</option>
          <option value="usd">Efectivo USD / USDT</option>
        </select>
      </div>

      <div class="field full" id="egBsRateTypeWrap">
        <label>Tasa aplicada al cobrar en Bs</label>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:4px">
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer">
            <input type="radio" name="egBsRateType" value="bcv" checked> BCV Oficial
          </label>
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer">
            <input type="radio" name="egBsRateType" value="p2p"> Binance P2P
          </label>
        </div>
      </div>

      <div class="field full">
        <div id="egSimulationCard" style="background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:12px"></div>
      </div>

      <div class="modal-foot full">
        <button type="button" class="btn ghost" onclick="closeModals()">Cerrar</button>
        <button type="button" class="btn primary" id="egSaveRatesBtn">${icon("check", 15)} Aplicar Tasas en Caja</button>
      </div>
    </form>
  `);

  const updateSim = () => {
    const bcvVal = Number($("#egBcvRate")?.value) || bcv;
    const p2pVal = Number($("#egP2pRate")?.value) || p2p;
    const costVal = Number($("#egCostUsd")?.value) || 0;
    const marginVal = Number($("#egMarginPct")?.value) || 0;
    const payCur = $("#egPayCurrency")?.value || "mercantil";
    const bsRateType = document.querySelector('input[name="egBsRateType"]:checked')?.value || "bcv";

    const gap = calcExchangeGap(bcvVal, p2pVal);
    const gapEl = $("#egGapSummary");
    if (gapEl) {
      gapEl.innerHTML = `Brecha: <b>+${fNum(gap.gapBs)} Bs</b> (+${gap.gapPct.toFixed(2)}%)`;
    }

    const calc = calcProtectedSalePrice({
      costUsd: costVal,
      targetMarginPct: marginVal,
      payCurrency: payCur,
      bsRateType,
    });

    const isBs = ["mercantil", "bdv", "bs_cash"].includes(payCur);
    const bsTypeWrap = $("#egBsRateTypeWrap");
    if (bsTypeWrap) bsTypeWrap.style.display = isBs ? "block" : "none";

    const card = $("#egSimulationCard");
    if (card) {
      const isWarn = calc.realMarginUsd < 0;
      card.style.borderColor = isWarn ? "var(--red)" : (calc.realMarginPct < calc.marginPct ? "var(--amber)" : "var(--green)");
      card.innerHTML = `
        <div style="font-size:11px;text-transform:uppercase;color:var(--muted);font-weight:700">Precio Sugerido & Reposición Real</div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px">
          <div>
            <span style="font-size:10px;color:var(--faint)">PRECIO BASE USD</span>
            <div style="font-size:16px;font-weight:700">${fMoney(calc.baseUsd)}</div>
          </div>
          <div>
            <span style="font-size:10px;color:var(--faint)">AJUSTADO A TASA BCV</span>
            <div style="font-size:16px;font-weight:700;color:var(--accent)">${fMoney(calc.adjustedUsdBCV)}</div>
          </div>
        </div>

        <div style="margin-top:10px;padding:8px;border-radius:6px;background:var(--surface-2);font-size:12px">
          <div>Cobro en Bolívares BCV: <b>${fNum(calc.baseUsd * bcvVal)} Bs</b></div>
          <div>Cobro Ajustado (Para Recomprar USDT): <b>${fNum(calc.totalBsBCV)} Bs</b></div>
          <div style="margin-top:4px;color:var(--amber)">Si cobras a tasa BCV sin ajustar, recibes netos <b>${fMoney(calc.realUsdtNet)} USDT</b>.</div>
        </div>

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:10px;padding-top:8px;border-top:1px dashed var(--border)">
          <span style="font-size:12px;color:var(--muted)">Ganancia Real Post-P2P:</span>
          <span style="font-size:14px;font-weight:700;color:${isWarn ? "var(--red)" : "var(--green)"}">${fMoney(calc.realMarginUsd)} (${calc.realMarginPct.toFixed(1)}%)</span>
        </div>
      `;
    }
  };

  ["egBcvRate", "egP2pRate", "egCostUsd", "egMarginPct", "egPayCurrency"].forEach(id => {
    $(`#${id}`)?.addEventListener("input", updateSim);
    $(`#${id}`)?.addEventListener("change", updateSim);
  });
  document.querySelectorAll('input[name="egBsRateType"]').forEach(el => el.addEventListener("change", updateSim));

  $("#egSaveRatesBtn")?.addEventListener("click", async () => {
    const bcvVal = Number($("#egBcvRate")?.value);
    const p2pVal = Number($("#egP2pRate")?.value);
    if (bcvVal > 0) state.wallet.rateBcv = bcvVal;
    if (p2pVal > 0) state.wallet.rateP2P = p2pVal;
    if (typeof window.saveAll === "function") await window.saveAll();
    if (typeof window.showToast === "function") window.showToast("Tasas actualizadas desde Calculadora de Brecha");
    if (typeof window.renderWallet === "function") window.renderWallet();
    closeModal();
  });

  updateSim();
}

if (typeof window !== "undefined") {
  window.calcExchangeGap = calcExchangeGap;
  window.calcProtectedSalePrice = calcProtectedSalePrice;
  window.openExchangeGapModal = openExchangeGapModal;
  window.renderSellGapAlert = renderSellGapAlert;
}

/**
 * Compact preview alert to render in sell modal (prepSell) when collecting in Bs or COP.
 */
export function renderSellGapAlert(sellUsd = 0, costUsd = 0, account = "usd", bsRateType = "bcv") {
  const price = Number(sellUsd) || 0;
  const cost = Number(costUsd) || 0;
  const isBs = ["mercantil", "bdv", "bs_cash"].includes(account);
  const isCop = account === "cop";

  if (!isBs && !isCop) return "";

  const calc = calcProtectedSalePrice({
    costUsd: cost,
    targetMarginPct: 0,
    payCurrency: account,
    bsRateType,
    customPriceUsd: price
  });

  const gap = calcExchangeGap(calc.bcvRate, calc.p2pRate);
  const isWarn = calc.realMarginUsd < 0;
  const isLossRisk = isBs && bsRateType === "bcv" && gap.gapPct > 3;

  return `
    <div class="sell-gap-badge" style="margin-top:8px;padding:8px 10px;border-radius:8px;background:${isWarn ? "var(--red-bg)" : (isLossRisk ? "var(--amber-bg)" : "var(--green-bg)")};border:1px solid ${isWarn ? "var(--red)" : (isLossRisk ? "var(--amber)" : "var(--green)")};font-size:11.5px">
      <div style="display:flex;justify-content:space-between;align-items:center;font-weight:600;color:${isWarn ? "var(--red)" : (isLossRisk ? "var(--amber)" : "var(--green)")}">
        <span>${icon("zap", 12)} USDT Real Post-P2P: <b>${fMoney(calc.realUsdtNet)}</b></span>
        <span>Margen Real: <b>${calc.realMarginPct.toFixed(1)}%</b></span>
      </div>
      ${isLossRisk ? `<div style="font-size:10.5px;color:var(--text);margin-top:3px">⚠️ Brecha del <b>+${gap.gapPct.toFixed(1)}%</b> en P2P. Para mantener $${fMoney(price)} netos, sugiere cobro a Tasa P2P o ajusta el monto a transferir.</div>` : ""}
    </div>
  `;
}
