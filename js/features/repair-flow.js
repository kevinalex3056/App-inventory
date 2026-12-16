import { state } from "../state.js";
import { $, esc, icon, uid, parseNum } from "../utils.js";
import "../core-bridge.js";

const getApi = () => ({
  saveAll: window.saveAll,
  pushUndo: window.pushUndo,
  showToast: window.showToast,
  openModal: window.openModal,
  closeModal: window.closeModal,
  modalHeader: window.modalHeader || ((t) => `<div class="modal-head"><h3>${esc(t)}</h3><button type="button" class="icon-btn" onclick="closeModals()">✕</button></div>`),
  render: window.render,
});

export function getPhoneTotalCost(phone) {
  if (!phone) return 0;
  return (Number(phone.cost) || 0) + (Number(phone.extraCost) || 0) + (phone.shipStatus === "pagado" ? Number(phone.ship) || 0 : 0);
}

export function openRepairModal(phoneId) {
  const phone = state.phones.find((p) => String(p.id) === String(phoneId));
  if (!phone) return;
  const { openModal, closeModal, modalHeader, saveAll, pushUndo, showToast, render } = getApi();
  const repairs = Array.isArray(phone.repairs) ? phone.repairs : [];
  const totalRepair = repairs.reduce((s, r) => s + (Number(r.costUsd) || 0), 0);

  const histHtml = repairs.length
    ? repairs.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 10px;border:1px solid var(--border);border-radius:8px;margin-bottom:6px;font-size:.85rem">
        <div>
          <b>${esc(r.desc)}</b>
          <div style="color:var(--muted);font-size:.75rem">${new Date(r.date).toLocaleDateString()} · Cuenta: ${esc((r.payAccount || "usd").toUpperCase())}</div>
        </div>
        <b style="color:var(--danger,#ef4444)">+$${(Number(r.costUsd) || 0).toFixed(2)}</b>
      </div>`).join("")
    : `<p style="color:var(--muted);font-size:.85rem;margin:4px 0">Sin intervenciones registradas aún.</p>`;

  openModal(`
    ${modalHeader("Taller / Revisión · " + phone.model)}
    <form id="fRepair" class="form-grid" style="align-items:end;gap:10px">
      <div class="field full" style="background:var(--surface2,rgba(255,255,255,.04));padding:10px 12px;border-radius:10px;font-size:.85rem">
        <div style="display:flex;justify-content:space-between;margin-bottom:4px">
          <span>Estado actual: <b>${esc(phone.status || "Disponible")}</b></span>
          <span>Costo base: <b>$${(Number(phone.cost) || 0).toFixed(2)}</b></span>
        </div>
        <div style="display:flex;justify-content:space-between">
          <span>Gastos taller: <b>$${(Number(phone.extraCost) || 0).toFixed(2)}</b></span>
          <span>Costo total: <b>$${getPhoneTotalCost(phone).toFixed(2)}</b></span>
        </div>
      </div>

      <div class="field full">
        <label>Historial de Taller (${repairs.length}) · Total: $${totalRepair.toFixed(2)}</label>
        <div style="max-height:95px;overflow-y:auto">${histHtml}</div>
      </div>

      <div class="field full">
        <label>Diagnóstico / Repuesto / Servicio técnico</label>
        <input class="input" name="desc" required placeholder="Ej. Cambio de batería, pantalla, pin de carga..." />
      </div>

      <div class="field" style="display:flex;flex-direction:column;justify-content:flex-end">
        <label style="min-height:28px;display:flex;align-items:flex-end;margin-bottom:4px">Costo USD (0 = diagnóstico)</label>
        <input class="input" name="costUsd" type="number" step="0.01" min="0" value="0" required />
      </div>

      <div class="field" style="display:flex;flex-direction:column;justify-content:flex-end">
        <label style="min-height:28px;display:flex;align-items:flex-end;margin-bottom:4px">Descontar de Caja</label>
        <select class="input" name="payAccount">
          <option value="usd">Efectivo USD</option>
          <option value="usdt">USDT</option>
          <option value="zinli">Zinli</option>
          <option value="mercantil">Mercantil Bs (P2P)</option>
          <option value="bdv">BDV Bs (P2P)</option>
          <option value="bs_cash">Efectivo Bs (P2P)</option>
          <option value="cop">Pesos COP</option>
          <option value="none">No descontar (ya pagado)</option>
        </select>
      </div>

      <div class="field full" style="margin-top:4px">
        <label style="display:flex;align-items:center;gap:10px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;cursor:pointer;text-transform:none;letter-spacing:normal;font-size:.85rem;color:var(--text)">
          <input type="checkbox" id="markReadyChk" name="markAsReady" style="width:16px;height:16px;min-width:16px;accent-color:var(--accent);margin:0" />
          <span>Finalizar revisión y marcar equipo como <b>Disponible</b></span>
        </label>
      </div>

      <div class="modal-foot full">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn primary">Guardar en Taller</button>
      </div>
    </form>
  `);

  $("#fRepair").onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    const desc = String(fd.get("desc") || "").trim();
    const costUsd = Math.max(0, parseNum(fd.get("costUsd")));
    const payAccount = String(fd.get("payAccount") || "usd");
    const markAsReady = fd.get("markAsReady") === "on";

    if (typeof pushUndo === "function") pushUndo("Taller · " + phone.model);

    addRepairEntry(phone.id, { desc, costUsd, payAccount, markAsReady });

    if (typeof closeModal === "function") closeModal();
    if (typeof saveAll === "function") await saveAll();
    if (typeof render === "function") render();
    if (typeof showToast === "function") {
      showToast(`Taller actualizado · ${phone.model}${markAsReady ? " (Disponible)" : ""}`, true);
    }
  };
}

export function addRepairEntry(phoneId, { desc, costUsd = 0, payAccount = "usd", markAsReady = false }) {
  const phone = state.phones.find((p) => String(p.id) === String(phoneId));
  if (!phone) return null;

  const amt = Math.max(0, Number(costUsd) || 0);
  const prevStatus = phone.status || "Disponible";
  phone.repairs = Array.isArray(phone.repairs) ? phone.repairs : [];
  const entry = {
    id: uid(),
    desc: desc || "Revisión técnica",
    costUsd: amt,
    payAccount,
    date: new Date().toISOString(),
  };
  phone.repairs.push(entry);
  phone.extraCost = (Number(phone.extraCost) || 0) + amt;

  if (markAsReady) {
    phone.status = "Disponible";
  } else if (!phone.status || phone.status === "Disponible") {
    phone.status = "En revisión";
  }

  if (amt > 0 && payAccount && payAccount !== "none" && state.wallet) {
    const isBs = ["mercantil", "bdv", "bs_cash"].includes(payAccount);
    if (isBs) {
      const rate = Number(state.wallet.rateP2P || state.wallet.rateBcv) || 1;
      state.wallet[payAccount] = (Number(state.wallet[payAccount]) || 0) - amt * rate;
    } else if (payAccount === "cop") {
      state.wallet.cop = (Number(state.wallet.cop) || 0) - amt * (Number(state.wallet.rate) || 1);
    } else if (state.wallet[payAccount] !== undefined) {
      state.wallet[payAccount] = (Number(state.wallet[payAccount]) || 0) - amt;
    }

    state.movs = Array.isArray(state.movs) ? state.movs : [];
    state.movs.push({
      id: uid(),
      type: "gasto",
      cat: "Taller / Reparación",
      desc: `Taller ${phone.model}: ${entry.desc}`,
      amt,
      amount: amt,
      acc: payAccount,
      currency: payAccount,
      itemId: phone.id,
      itemType: "phone",
      repairId: entry.id,
      prevStatus,
      date: new Date().toISOString(),
    });
  }

  return entry;
}

if (typeof window !== "undefined") {
  window.openRepairModal = openRepairModal;
  window.addRepairEntry = addRepairEntry;
  window.getPhoneTotalCost = getPhoneTotalCost;
}
