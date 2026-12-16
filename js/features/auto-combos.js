import { state } from "../state.js";
import { $, esc, icon, parseNum } from "../utils.js";
import "../core-bridge.js";

export function getSuggestedAccessories(phoneItem, maxItems = 4) {
  if (!state.acc || !state.acc.length) return [];
  const available = state.acc.filter((a) => Number(a.qty) > 0);
  const phoneModel = (phoneItem?.model || "").toLowerCase();

  available.sort((a, b) => {
    const aName = (a.name || "").toLowerCase();
    const bName = (b.name || "").toLowerCase();
    const aMatch = phoneModel && (aName.includes(phoneModel) || phoneModel.includes(aName)) ? 1 : 0;
    const bMatch = phoneModel && (bName.includes(phoneModel) || phoneModel.includes(bName)) ? 1 : 0;
    if (aMatch !== bMatch) return bMatch - aMatch;
    return (parseNum(b.price) - parseNum(b.cost)) - (parseNum(a.price) - parseNum(a.cost));
  });

  return available.slice(0, maxItems);
}

export function renderComboSelector(phoneItem) {
  const suggested = getSuggestedAccessories(phoneItem, 4);
  if (!suggested.length) return "";

  return `
    <div id="comboSection" style="margin-top:12px;border:1px solid var(--border);border-radius:var(--radius-sm);overflow:hidden">
      <div style="padding:10px 12px;background:var(--surface-2);font-size:13px;font-weight:600;display:flex;align-items:center;gap:8px">
        ${icon("tag", 16)} Agregar accesorios en combo (Cross-Selling)
      </div>
      <div style="padding:10px;background:var(--surface);display:flex;flex-direction:column;gap:8px">
        <div style="font-size:11.5px;color:var(--muted)">Marca los accesorios, ajusta su precio o márcalos como <b>Regalo ($0)</b>:</div>
        <div style="display:grid;grid-template-columns:1fr;gap:6px">
          ${suggested.map((acc) => {
            const defPrice = parseNum(acc.price);
            return `
            <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:8px 10px;background:var(--surface-2);border-radius:6px;border:1px solid var(--border)">
              <label style="display:flex;align-items:center;gap:8px;cursor:pointer;flex:1;min-width:0;margin:0;text-transform:none;letter-spacing:normal">
                <input type="checkbox" name="comboAcc" value="${acc.id}" style="width:16px;height:16px;min-width:16px;accent-color:var(--accent);margin:0" onchange="updateComboTotal()">
                <div style="min-width:0">
                  <div style="font-size:12.5px;font-weight:600;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(acc.name)}</div>
                  <div style="font-size:11px;color:var(--muted)">Stock: ${acc.qty} · Costo: $${parseNum(acc.cost).toFixed(2)}</div>
                </div>
              </label>
              <div style="display:flex;align-items:center;gap:6px;flex-shrink:0">
                <div style="position:relative;display:flex;align-items:center">
                  <span style="position:absolute;left:7px;font-size:12px;color:var(--muted);pointer-events:none">$</span>
                  <input type="number" step="0.01" min="0" class="input combo-acc-price" data-acc-id="${acc.id}" data-default-price="${defPrice}" value="${defPrice}" style="width:74px;height:30px;padding:4px 6px 4px 16px;font-size:12.5px;text-align:right;font-weight:700" oninput="onComboPriceInput('${acc.id}')">
                </div>
                <button type="button" class="btn ghost sm combo-gift-btn" data-gift-id="${acc.id}" onclick="toggleComboGift('${acc.id}')" style="height:30px;padding:0 8px;font-size:11px;border:1px solid var(--border)">Regalo</button>
              </div>
            </div>`;
          }).join("")}
        </div>
        <div id="comboSummary" style="font-size:12px;font-weight:600;color:var(--accent);padding-top:2px"></div>
      </div>
    </div>`;
}

export function initComboListeners(basePriceGetter, onTotalChange) {
  if (!document.querySelectorAll('input[name="comboAcc"]').length) return;
  let prevComboTotal = 0;

  window.onComboPriceInput = (accId) => {
    const chk = document.querySelector(`input[name="comboAcc"][value="${accId}"]`);
    if (chk && !chk.checked) chk.checked = true;
    window.updateComboTotal();
  };

  window.toggleComboGift = (accId) => {
    const chk = document.querySelector(`input[name="comboAcc"][value="${accId}"]`);
    const inp = document.querySelector(`.combo-acc-price[data-acc-id="${accId}"]`);
    if (!inp) return;
    if (chk && !chk.checked) chk.checked = true;
    const cur = parseNum(inp.value);
    if (cur > 0) {
      inp.setAttribute("data-prev-price", String(cur));
      inp.value = "0";
    } else {
      inp.value = String(parseNum(inp.getAttribute("data-prev-price")) || parseNum(inp.getAttribute("data-default-price")));
    }
    window.updateComboTotal();
  };

  window.updateComboTotal = () => {
    let total = 0, gifts = 0;
    document.querySelectorAll(".combo-gift-btn").forEach((btn) => {
      const id = btn.getAttribute("data-gift-id");
      const isGift = document.querySelector(`input[name="comboAcc"][value="${id}"]`)?.checked && parseNum(document.querySelector(`.combo-acc-price[data-acc-id="${id}"]`)?.value) === 0;
      btn.style.background = isGift ? "var(--green)" : "transparent";
      btn.style.color = isGift ? "#fff" : "var(--text)";
      btn.style.borderColor = isGift ? "var(--green)" : "var(--border)";
    });
    const selected = document.querySelectorAll('input[name="comboAcc"]:checked');
    selected.forEach((chk) => {
      const val = Math.max(0, parseNum(document.querySelector(`.combo-acc-price[data-acc-id="${chk.value}"]`)?.value));
      total += val;
      if (val === 0) gifts++;
    });
    const sellInput = $("#sellPrice");
    if (sellInput && Math.abs(total - prevComboTotal) > 0.0001) {
      sellInput.value = Math.max(0, Number((parseNum(sellInput.value) + (total - prevComboTotal)).toFixed(2)));
    }
    prevComboTotal = total;
    const sumEl = $("#comboSummary");
    if (sumEl) sumEl.textContent = selected.length ? `Combo: ${selected.length} ítem(s) · Suma al total: +$${total.toFixed(2)}${gifts ? ` · ${gifts} de regalo ($0)` : ""}` : "";
    if (onTotalChange) onTotalChange(total);
  };
}

export async function commitComboSale({ soldPhoneItem, fd, saleId }) {
  const selected = document.querySelectorAll('input[name="comboAcc"]:checked');
  if (!selected.length) return [];
  const addedAccs = [];
  for (const chk of selected) {
    const accItem = state.acc.find((a) => String(a.id) === String(chk.value));
    const inp = document.querySelector(`.combo-acc-price[data-acc-id="${chk.value}"]`);
    const customSell = Math.max(0, parseNum(inp ? inp.value : accItem?.price));
    if (accItem && accItem.qty > 0) {
      const snap = JSON.parse(JSON.stringify(accItem));
      accItem.qty -= 1;
      addedAccs.push({ id: accItem.id, name: accItem.name, cost: accItem.cost, sell: customSell, isGift: customSell === 0, ship: accItem.ship || 0, shipStatus: accItem.shipStatus || "pagado" });
      state.hist.push({
        id: saleId + "-acc-" + accItem.id, type: "acc",
        name: accItem.name + (customSell === 0 ? " (Regalo Combo)" : " (Combo)"),
        imei: "N/A", client: fd.get("client"), clientPhone: fd.get("phone"),
        cost: accItem.cost, ship: accItem.ship || 0, shipStatus: accItem.shipStatus || "pagado",
        qtySold: 1, sell: customSell, isGift: customSell === 0,
        account: fd.get("account") || "usd", date: new Date().toISOString(),
        snapshot: snap, comboParentId: saleId,
      });
    }
  }
  return addedAccs;
}
