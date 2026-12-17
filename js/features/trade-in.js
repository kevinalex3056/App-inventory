import { state } from "../state.js";
import { $, esc, icon, uid, parseNum } from "../utils.js";
import "../core-bridge.js";
const {  saveAll, showToast, pushUndo  } = window;

/**
 * Calculates trade-in balance and total projected cost.
 */
export function calcTradeInBalance({ salePriceUsd, tradeInValueUsd, tradeInRepairEstUsd }) {
  const netPaidUsd = Math.max(0, salePriceUsd - tradeInValueUsd);
  const totalReceivedCost = tradeInValueUsd + tradeInRepairEstUsd;
  return { netPaidUsd, totalReceivedCost };
}

/**
 * Renders the trade-in form section for the sell modal.
 */
export function renderTradeInFormSection() {
  return `
    <div id="tradeInContainer" style="margin-top:12px;border:1px solid var(--border);border-radius:var(--radius-sm);overflow:hidden">
      <div id="tradeInHeader" style="padding:10px 12px;background:var(--surface-2);display:flex;justify-content:space-between;align-items:center;cursor:pointer">
        <div style="display:flex;align-items:center;gap:8px;font-size:13px;font-weight:600">
          ${icon("swapH", 16)} Recibir equipo como parte de pago
        </div>
        <input type="checkbox" id="tradeInToggle" name="tradeInActive" style="width:18px;height:18px;accent-color:var(--accent)">
      </div>
      
      <div id="tradeInFields" style="display:none;padding:12px;background:var(--surface);border-top:1px solid var(--border);gap:10px;flex-direction:column">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="field"><label>Modelo Recibido</label><input class="input sm" name="tiModel" placeholder="iPhone 11"></div>
          <div class="field"><label>IMEI / Serial</label><input class="input sm" name="tiImei" placeholder="012345..."></div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px">
          <div class="field"><label>% Batería</label><input class="input sm" name="tiBat" type="text" inputmode="numeric" placeholder="85"></div>
          <div class="field"><label>Grado</label>
            <select class="input sm" name="tiGrade">
              <option value="Grado A+">Grado A+</option>
              <option value="Grado A" selected>Grado A</option>
              <option value="Grado B">Grado B</option>
            </select>
          </div>
          <div class="field"><label>Estado Inicial</label>
            <select class="input sm" name="tiStatus">
              <option value="Disponible">Disponible</option>
              <option value="En revisión" selected>En revisión</option>
            </select>
          </div>
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
          <div class="field"><label>Valor Toma (USD)</label><input class="input sm" name="tiValue" type="text" inputmode="decimal" placeholder="0.00" value="0.00"></div>
          <div class="field"><label>Est. Reparación (USD)</label><input class="input sm" name="tiRepair" type="text" inputmode="decimal" placeholder="0.00" value="0.00"></div>
        </div>
        <div id="tiSummary" style="font-size:11.5px;color:var(--accent);font-weight:600;padding:4px 0"></div>
      </div>
    </div>
  `;
}

/**
 * Initializes listeners for the trade-in section in the DOM.
 */
export function initTradeInListeners(salePriceGetter, onBalanceChange) {
  const toggle = $("#tradeInToggle");
  const fields = $("#tradeInFields");
  if (!toggle || !fields) return;

  toggle.addEventListener("change", (e) => {
    fields.style.display = e.target.checked ? "flex" : "none";
    updateTiSummary();
  });

  const inputs = fields.querySelectorAll('input, select');
  inputs.forEach(input => {
    input.addEventListener("input", updateTiSummary);
  });

  function updateTiSummary() {
    const salePrice = parseNum(salePriceGetter());
    const tiValue = parseNum($('input[name="tiValue"]').value);
    const tiRepair = parseNum($('input[name="tiRepair"]').value);
    
    const { netPaidUsd, totalReceivedCost } = calcTradeInBalance({
      salePriceUsd: salePrice,
      tradeInValueUsd: tiValue,
      tradeInRepairEstUsd: tiRepair
    });

    const summaryEl = $("#tiSummary");
    if (summaryEl) {
      summaryEl.innerHTML = toggle.checked 
        ? `Crédito: $${tiValue.toFixed(2)} | Diferencia a cobrar: <b>$${netPaidUsd.toFixed(2)}</b>`
        : "";
    }
    if (onBalanceChange) onBalanceChange(netPaidUsd);
  }
}

/**
 * Processes the trade-in logic within the transaction.
 */
export async function processTradeInTransaction({ soldItem, fd, netPaidUsd, paymentInfo }) {
  const isTiActive = fd.get("tradeInActive") === "on";
  if (!isTiActive) return null;

  const tiModel = fd.get("tiModel");
  const tiValue = parseNum(fd.get("tiValue"));
  const tiRepair = parseNum(fd.get("tiRepair"));
  const tiId = uid();

  // Create the new phone entry
  const receivedPhone = {
    id: tiId,
    model: tiModel || "Equipo de Permuta",
    imei: fd.get("tiImei") || "N/A",
    bat: fd.get("tiBat") || "N/A",
    notes: `Permuta por venta de ${soldItem.model || soldItem.name}`,
    capacity: "",
    color: "",
    grade: fd.get("tiGrade") || "Grado A",
    status: fd.get("tiStatus") || "En revisión",
    cost: tiValue,
    ship: 0,
    extraCost: tiRepair,
    shipStatus: "pagado",
    payMethod: "Trade-In",
    payCurrency: "usd",
    price: tiValue * 1.2, // Suggested price
    date: new Date().toISOString(),
  };

  state.phones.push(receivedPhone);
  window.NexoLedger?.recordMove({ type: "ingreso", eventType: "trade_in", cat: "Permuta / Trade-In", module: "trade-in", desc: `Permuta recibida: ${receivedPhone.model} (por ${soldItem.model || soldItem.name})`, amt: tiValue, nativeAmt: tiValue, usdEquiv: tiValue, acc: "inventario", itemId: tiId, itemType: "phone", imei: receivedPhone.imei || "" });

  return {
    tradeInId: tiId,
    tradeInModel: receivedPhone.model,
    tradeInCredit: tiValue
  };
}
