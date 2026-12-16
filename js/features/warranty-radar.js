
import { state, hooks } from "../state.js";

const { saveAll, showToast } = window;

export function getWarrantyStatus(saleRecord, defaultDays = 30) {
  const purchaseDate = new Date(saleRecord.date);
  const now = new Date();
  const diffTime = Math.abs(now - purchaseDate);
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  const warrantyDays = saleRecord.warrantyDays || defaultDays;
  const daysLeft = warrantyDays - diffDays;

  let status = "active";
  if (daysLeft < 0) status = "expired";
  else if (daysLeft <= 5) status = "expiring";

  return {
    status,
    daysLeft: Math.max(0, daysLeft),
    endDate: new Date(purchaseDate.getTime() + warrantyDays * 24 * 60 * 60 * 1000),
    label: status === "expired" ? "Vencida" : status === "expiring" ? "Por vencer" : "Activa",
    badgeClass: status === "expired" ? "danger" : status === "expiring" ? "warning" : "success"
  };
}

export function renderWarrantyBadge(saleRecord) {
  const status = getWarrantyStatus(saleRecord);
  return `<span class="badge ${status.badgeClass}">${status.label} (${status.daysLeft}d)</span>`;
}

export function openWarrantyCheckModal(saleId) {
  const sale = state.hist.find(h => h.id === saleId);
  if (!sale) return;
  const status = getWarrantyStatus(sale);
  
  alert(`Garantía: ${status.label}\nEquipo: ${sale.name}\nFecha límite: ${status.endDate.toLocaleDateString()}`);
}
