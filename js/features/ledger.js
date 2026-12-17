import { state } from "../state.js";

export const BS_ACCS = ["mercantil", "bdv", "bs_cash"];
export const ALL_ACCS = ["usd", "usdt", "zinli", "mercantil", "bdv", "bs_cash", "cop"];
export const NON_OPEX_EVENTS = new Set([
  "compra_inv", "flete", "taller", "cambio_divisa", "transferencia",
  "cobro_cxc", "pago_cxp", "apartado", "apartado_cancelado", "trade_in",
  "ajuste_stock", "ajuste_costo", "reintegro", "reverso", "aporte_capital",
  "retiro", "apertura", "arqueo"
]);
export const LEGACY_NON_OPEX_CATS = new Set([
  "Compra Equipo", "Compra Accesorio", "Ajuste Stock", "Envío",
  "Importación / Compra", "Taller / Reparación", "Apartado",
  "Devolución Apartado", "Cobro / Crédito", "Proveedor / Compra",
  "Ajuste Cuenta", "Ajuste Equipo", "Reintegro", "Permuta / Trade-In", "Venta",
  "Saldo Inicial", "Ajuste Arqueo"
]);
export const EVENT_LABELS = {
  venta: "Venta", compra_inv: "Compra inventario", flete: "Flete / Importación",
  taller: "Taller (capitalizado)", cambio_divisa: "Cambio divisa",
  transferencia: "Transferencia", cobro_cxc: "Cobro CxC", pago_cxp: "Pago CxP",
  apartado: "Apartado", apartado_cancelado: "Apartado cancelado",
  trade_in: "Permuta (no caja)", ajuste_stock: "Ajuste stock",
  ajuste_costo: "Ajuste costo", reintegro: "Reintegro inventario",
  gasto_op: "Gasto operativo", ingreso_manual: "Ingreso manual",
  reverso: "Contra-asiento", aporte_capital: "Aporte capital", retiro: "Retiro",
  apertura: "Saldo inicial", arqueo: "Ajuste arqueo"
};

export const isBsAcc = (acc) => BS_ACCS.includes(acc);
export const uidSafe = () => (typeof window.uid === "function" ? window.uid() : `lg_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`);

export function getRatesSnapshot(override = null) {
  const w = state.wallet || {};
  const bcv = Math.max(0, Number(override?.bcv ?? w.rateBcv) || 0);
  const p2p = Math.max(0, Number(override?.p2p ?? (w.rateP2P || w.rateParalelo || bcv)) || 0);
  const eur = Math.max(0, Number(override?.eur ?? w.rateEurBcv) || 0);
  const cop = Math.max(0, Number(override?.cop ?? w.rate) || 0);
  const usdtZinli = Math.max(0.0001, Number(override?.usdtZinli ?? w.usdtZinli) || 1);
  return { bcv, p2p, eur, cop, usdtZinli };
}
export function rateForAcc(acc, rates = getRatesSnapshot(), bsRateType = "p2p") {
  if (isBsAcc(acc)) return bsRateType === "bcv" ? (rates.bcv || rates.p2p) : (rates.p2p || rates.bcv);
  if (acc === "cop") return rates.cop;
  if (acc === "zinli") return rates.usdtZinli;
  return 1;
}
export function usdToNative(usdAmt, acc, rates = getRatesSnapshot(), bsRateType = "p2p") {
  const n = Number(usdAmt) || 0;
  if (isBsAcc(acc) || acc === "cop" || acc === "zinli") return Number((n * rateForAcc(acc, rates, bsRateType)).toFixed(2));
  return Number(n.toFixed(2));
}
export function nativeToUsd(nativeAmt, acc, rates = getRatesSnapshot()) {
  const n = Number(nativeAmt) || 0;
  if (isBsAcc(acc)) { const p2p = rates.p2p || rates.bcv; return p2p > 0 ? Number((n / p2p).toFixed(2)) : 0; }
  if (acc === "cop") return rates.cop > 0 ? Number((n / rates.cop).toFixed(2)) : 0;
  if (acc === "zinli") return Number((n / (rates.usdtZinli || 1)).toFixed(2));
  return Number(n.toFixed(2));
}
export function applyNativeDelta(acc, nativeDelta, { allowNegative = true } = {}) {
  if (!state.wallet || !acc || acc === "inventario" || acc === "none" || !(acc in state.wallet)) return null;
  const cur = Number(state.wallet[acc]) || 0;
  const next = allowNegative ? cur + nativeDelta : Math.max(0, cur + nativeDelta);
  state.wallet[acc] = Number(next.toFixed(2));
  return state.wallet[acc];
}
export function recordMove(opts = {}) {
  state.movs = Array.isArray(state.movs) ? state.movs : [];
  const rates = getRatesSnapshot(opts.rates);
  const acc = opts.acc || opts.currency || "usd";
  const bsRateType = opts.bsRateType || (isBsAcc(acc) ? "p2p" : null);
  const sign = opts.type === "gasto" ? -1 : 1;
  const amtNum = Number(opts.amt ?? opts.amount ?? 0) || 0;
  const hasNative = opts.nativeAmt !== undefined && opts.nativeAmt !== null && Number.isFinite(Number(opts.nativeAmt));
  const nativeAmt = hasNative ? Number(Number(opts.nativeAmt).toFixed(2)) : Number((sign * usdToNative(Math.abs(amtNum), acc, rates, bsRateType || "p2p")).toFixed(2));
  const usdEquiv = opts.usdEquiv !== undefined && Number.isFinite(Number(opts.usdEquiv))
    ? Number(Number(opts.usdEquiv).toFixed(2))
    : (acc === "inventario" ? Number(Math.abs(amtNum).toFixed(2)) : Number(Math.abs(nativeToUsd(nativeAmt, acc, rates)).toFixed(2)));
  const balanceAfter = opts.balanceAfter !== undefined ? opts.balanceAfter : (state.wallet && acc in state.wallet ? Number((Number(state.wallet[acc]) || 0).toFixed(2)) : null);
  const eventType = opts.eventType || (opts.type === "transfer" ? "cambio_divisa" : (opts.type === "gasto" ? "gasto_op" : "ingreso_manual"));
  const mv = {
    id: opts.id || uidSafe(),
    date: opts.date || new Date().toISOString(),
    type: opts.type || "gasto",
    eventType,
    cat: opts.cat || EVENT_LABELS[eventType] || "Movimiento",
    desc: String(opts.desc || ""),
    amt: Number(Math.abs(amtNum).toFixed(2)),
    amount: Number(Math.abs(amtNum).toFixed(2)),
    acc, currency: acc,
    nativeAmt, walletDelta: nativeAmt,
    usdEquiv,
    rateUsed: opts.rateUsed ?? rateForAcc(acc, rates, bsRateType || "p2p"),
    bsRateType,
    rates,
    balanceAfter,
    affectsPnL: opts.affectsPnL !== undefined ? !!opts.affectsPnL : !NON_OPEX_EVENTS.has(eventType),
    module: opts.module || "core",
    refId: opts.refId ?? null,
    saleId: opts.saleId ?? null,
    itemId: opts.itemId ?? null,
    itemType: opts.itemType ?? null,
    imei: opts.imei || "",
    qtyChange: opts.qtyChange ?? null,
    repairId: opts.repairId ?? null,
    prevStatus: opts.prevStatus ?? null,
    isNewProduct: !!opts.isNewProduct,
    reversesId: opts.reversesId ?? null,
    reversed: false,
    meta: opts.meta || null
  };
  if (opts.type === "transfer") {
    mv.from = opts.from; mv.to = opts.to;
    mv.amtIn = Number((Number(opts.amtIn) || 0).toFixed(2));
    mv.balanceAfterTo = opts.balanceAfterTo ?? (state.wallet && opts.to in state.wallet ? Number((Number(state.wallet[opts.to]) || 0).toFixed(2)) : null);
    mv.nativeAmt = -Math.abs(Number(opts.amt) || 0);
    mv.walletDelta = mv.nativeAmt;
  }
  if (isBsAcc(acc)) mv.bsAmt = Number(Math.abs(nativeAmt).toFixed(2));
  state.movs.push(mv);
  return mv;
}
export function resolveLegacyNativeDelta(m) {
  if (m.nativeAmt !== undefined && Number.isFinite(Number(m.nativeAmt))) return Number(m.nativeAmt);
  if (m.walletDelta !== undefined && Number.isFinite(Number(m.walletDelta))) return Number(m.walletDelta);
  const sign = m.type === "gasto" ? -1 : 1;
  const amt = Math.abs(Number(m.amt ?? m.amount ?? 0) || 0);
  if (isBsAcc(m.acc)) {
    if (Number(m.bsAmt) > 0) return Number((sign * Math.abs(Number(m.bsAmt))).toFixed(2));
    const r = Number(m.rateUsed || (m.bsRateType === "bcv" ? m.rates?.bcv : m.rates?.p2p) || state.wallet?.rateP2P || state.wallet?.rateBcv) || 1;
    return Number((sign * (LEGACY_NON_OPEX_CATS.has(m.cat) ? amt * r : amt)).toFixed(2));
  }
  if (m.acc === "cop") {
    const r = Number(m.rateUsed || m.rate || m.rates?.cop || state.wallet?.rate) || 1;
    return Number((sign * (LEGACY_NON_OPEX_CATS.has(m.cat) ? amt * r : amt)).toFixed(2));
  }
  return Number((sign * amt).toFixed(2));
}
export function recordReversal(orig, { desc = "", applyWallet = true, meta = null, module = "reversal" } = {}) {
  if (!orig || orig.reversed) return null;
  const revId = uidSafe();
  let revMv = null;
  if (orig.type === "transfer") {
    if (applyWallet) {
      applyNativeDelta(orig.from, Math.abs(Number(orig.amt) || 0));
      applyNativeDelta(orig.to, -Math.abs(Number(orig.amtIn) || 0));
    }
    revMv = recordMove({
      id: revId, type: "transfer", eventType: "reverso", cat: "Contra-asiento",
      from: orig.to, to: orig.from, amt: orig.amtIn, amtIn: orig.amt,
      acc: orig.to, rates: orig.rates, usdEquiv: orig.usdEquiv, affectsPnL: false,
      reversesId: orig.id, refId: orig.refId || orig.id, module,
      desc: desc || `Reverso transferencia: ${orig.desc || ""}`, meta
    });
  } else {
    const origDelta = resolveLegacyNativeDelta(orig);
    const revDelta = Number((-origDelta).toFixed(2));
    if (applyWallet && orig.acc && orig.acc !== "inventario" && orig.acc !== "none") {
      applyNativeDelta(orig.acc, revDelta);
    }
    const revType = orig.type === "gasto" ? "ingreso" : "gasto";
    revMv = recordMove({
      id: revId, type: revType, eventType: "reverso", cat: "Contra-asiento",
      acc: orig.acc || "usd", amt: orig.amt ?? orig.amount ?? 0,
      nativeAmt: revDelta, usdEquiv: orig.usdEquiv ?? orig.amt ?? 0,
      rates: orig.rates, rateUsed: orig.rateUsed, bsRateType: orig.bsRateType,
      affectsPnL: false, reversesId: orig.id, refId: orig.refId || orig.id,
      saleId: orig.saleId, itemId: orig.itemId, itemType: orig.itemType,
      imei: orig.imei || "", module,
      desc: desc || `Reverso: ${orig.desc || orig.cat || ""}`, meta
    });
  }
  orig.reversed = true; orig.reversedAt = new Date().toISOString(); orig.reversedById = revId;
  return revMv;
}
export function classifyMove(m) {
  if (m.eventType) return m.eventType;
  if (m.reversesId) return "reverso";
  if (m.type === "transfer") return m.from === m.to ? "transferencia" : "cambio_divisa";
  const c = String(m.cat || "");
  if (c === "Venta") return "venta";
  if (c === "Compra Equipo" || c === "Compra Accesorio") return "compra_inv";
  if (c === "Envío" || c === "Importación / Compra") return "flete";
  if (c === "Taller / Reparación") return "taller";
  if (c === "Apartado") return "apartado";
  if (c === "Devolución Apartado") return "apartado_cancelado";
  if (c === "Cobro / Crédito") return "cobro_cxc";
  if (c === "Proveedor / Compra") return "pago_cxp";
  if (c === "Ajuste Stock") return "ajuste_stock";
  if (c === "Ajuste Equipo" || c === "Ajuste Cuenta") return "ajuste_costo";
  if (c === "Reintegro") return "reintegro";
  if (c === "Contra-asiento") return "reverso";
  if (c === "Permuta / Trade-In") return "trade_in";
  if (c === "Saldo Inicial") return "apertura";
  if (c === "Ajuste Arqueo") return "arqueo";
  const d = String(m.desc || "");
  if (/^compra\s+(usa|equipo|accesorio|inventario)\b/i.test(d)) return "compra_inv";
  if (/^flete\s+(ve|usa|lote)\b/i.test(d) || /^pago env[ií]o pendiente:/i.test(d)) return "flete";
  if (/^reversi[oó]n al borrar cuenta:/i.test(d) || /^reverso\b/i.test(d) || /^anulaci[oó]n venta:/i.test(d)) return "reverso";
  if (/^reintegro por eliminaci[oó]n:/i.test(d)) return "reintegro";
  if (/^abono inicial cr[eé]dito:/i.test(d)) return "cobro_cxc";
  if (m.module === "import" && m.type === "gasto") return "flete";
  return m.type === "gasto" ? "gasto_op" : "ingreso_manual";
}
export function moveUsdEquiv(m) {
  if (m.usdEquiv !== undefined && Number.isFinite(Number(m.usdEquiv))) return Number(m.usdEquiv);
  const delta = resolveLegacyNativeDelta(m);
  return Math.abs(nativeToUsd(delta, m.acc || "usd", getRatesSnapshot(m.rates)));
}
export function getSortedMovs({ includeReversed = true } = {}) {
  return (Array.isArray(state.movs) ? state.movs : [])
    .map((m, idx) => ({ m, idx }))
    .filter(({ m }) => includeReversed || (!m.reversed && m.eventType !== "reverso"))
    .sort((a, b) => (new Date(b.m.date || 0) - new Date(a.m.date || 0)) || (b.idx - a.idx))
    .map(({ m }) => m);
}
export function computeReconciliation(monthKey = "all") {
  const byAcc = {};
  for (const acc of ALL_ACCS) {
    byAcc[acc] = {
      acc, realBalance: Number((Number(state.wallet?.[acc]) || 0).toFixed(2)),
      allNet: 0, hasOpening: false, openingTotal: 0, priorNet: 0,
      periodOpening: 0, periodInflows: 0, periodOutflows: 0, periodArqueos: 0,
      reversosNet: 0, reversedCount: 0, count: 0, legacyUnrated: 0
    };
  }
  const addFlow = (acc, delta, m, mDate) => {
    const r = byAcc[acc]; if (!r) return;
    r.allNet += delta; r.count++;
    const ev = classifyMove(m);
    if (ev === "apertura" && !m.reversed) { r.hasOpening = true; r.openingTotal += delta; }
    if ((isBsAcc(acc) || acc === "cop") && !m.rates && !m.rateUsed && !m.bsAmt) r.legacyUnrated++;
    if (monthKey !== "all" && mDate && mDate < monthKey) { r.priorNet += delta; return; }
    if (monthKey !== "all" && mDate !== monthKey) return;
    if (m.reversed || ev === "reverso") { r.reversedCount++; r.reversosNet += delta; return; }
    if (ev === "apertura") { r.periodOpening += delta; return; }
    if (ev === "arqueo") { r.periodArqueos += delta; return; }
    if (delta >= 0) r.periodInflows += delta; else r.periodOutflows += Math.abs(delta);
  };
  for (const m of (state.movs || [])) {
    const mDate = String(m.date || "").slice(0, 7);
    if (m.type === "transfer") {
      addFlow(m.from, -Math.abs(Number(m.amt) || 0), m, mDate);
      addFlow(m.to, Math.abs(Number(m.amtIn) || 0), m, mDate);
    } else {
      addFlow(m.acc, resolveLegacyNativeDelta(m), m, mDate);
    }
  }
  const rates = getRatesSnapshot();
  return ALL_ACCS.map((acc) => {
    const r = byAcc[acc];
    const ledgerNet = Number(r.allNet.toFixed(2));
    const diff = Number((r.realBalance - ledgerNet).toFixed(2));
    const status = Math.abs(diff) < 0.05 ? "cuadrada" : (r.hasOpening ? "descuadre" : "sin_apertura");
    const periodBase = Number((r.priorNet + r.periodOpening).toFixed(2));
    const periodTheoretical = Number((periodBase + r.periodInflows - r.periodOutflows + r.periodArqueos + r.reversosNet).toFixed(2));
    return {
      acc, realBalance: r.realBalance, net: ledgerNet, ledgerNet,
      inflows: Number(r.periodInflows.toFixed(2)),
      outflows: Number(r.periodOutflows.toFixed(2)),
      arqueos: Number(r.periodArqueos.toFixed(2)),
      reversosNet: Number(r.reversosNet.toFixed(2)),
      openingTotal: Number(r.openingTotal.toFixed(2)),
      periodBase, periodTheoretical,
      reversedCount: r.reversedCount, count: r.count,
      legacyUnrated: r.legacyUnrated, hasOpening: r.hasOpening,
      baseOrDiff: diff, diff, status,
      realUsdEquiv: Number(nativeToUsd(r.realBalance, acc, rates).toFixed(2)),
      ledgerUsdEquiv: Number(nativeToUsd(ledgerNet, acc, rates).toFixed(2)),
      diffUsdEquiv: Number(nativeToUsd(diff, acc, rates).toFixed(2))
    };
  });
}
export function applyAccountReconciliation(acc, countedNative, { reason = "", includeInPnL = false, forceOpening = false } = {}) {
  if (!ALL_ACCS.includes(acc)) return null;
  const counted = Number(countedNative);
  if (!Number.isFinite(counted)) return null;
  const cur = computeReconciliation("all").find((r) => r.acc === acc);
  if (!cur) return null;
  const deltaWallet = Number((counted - cur.realBalance).toFixed(2));
  const deltaLedger = Number((counted - cur.ledgerNet).toFixed(2));
  if (Math.abs(deltaWallet) >= 0.005 && state.wallet) state.wallet[acc] = Number(counted.toFixed(2));
  if (Math.abs(deltaLedger) < 0.005) return { acc, counted: Number(counted.toFixed(2)), deltaWallet, deltaLedger: 0, mov: null };
  const isOpening = forceOpening || !cur.hasOpening;
  const eventType = isOpening ? "apertura" : "arqueo";
  const absUsd = Math.abs(nativeToUsd(deltaLedger, acc));
  const desc = reason && reason.trim() ? reason.trim() : (isOpening ? "Saldo inicial / Apertura" : (deltaLedger > 0 ? "Arqueo: sobrante detectado" : "Arqueo: faltante detectado"));
  const mov = recordMove({
    type: deltaLedger >= 0 ? "ingreso" : "gasto",
    eventType, cat: isOpening ? "Saldo Inicial" : "Ajuste Arqueo", module: "reconciliation",
    acc, amt: absUsd, nativeAmt: deltaLedger, usdEquiv: absUsd,
    balanceAfter: Number(counted.toFixed(2)), affectsPnL: isOpening ? false : !!includeInPnL, desc,
    meta: { walletDeltaApplied: deltaWallet, prevReal: cur.realBalance, prevLedger: cur.ledgerNet, counted: Number(counted.toFixed(2)) }
  });
  return { acc, counted: Number(counted.toFixed(2)), deltaWallet, deltaLedger, mov, isOpening };
}
export function buildLedgerCsv(movs) {
  const h = ["Fecha", "ID", "Evento", "Categoria", "Tipo", "Cuenta", "Delta_Nativo", "Equiv_USDT_USD", "Saldo_Post", "Tasa_BCV", "Tasa_P2P", "Tasa_COP", "IMEI", "Sale_ID", "Reversa_De", "Estado", "Descripcion"];
  const q = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const lines = [h.join(";")];
  for (const m of movs) {
    const r = m.rates || {};
    const est = m.reversed ? "REVERTIDO" : (m.eventType === "reverso" ? "CONTRASIENTO" : "ACTIVO");
    lines.push([
      String(m.date || "").replace("T", " ").slice(0, 19), m.id, classifyMove(m), m.cat || "", m.type || "",
      m.type === "transfer" ? `${m.from}->${m.to}` : (m.acc || ""),
      resolveLegacyNativeDelta(m).toFixed(2), moveUsdEquiv(m).toFixed(2),
      m.balanceAfter ?? "", r.bcv ?? "", r.p2p ?? "", r.cop ?? "",
      m.imei || "", m.saleId || "", m.reversesId || "", est, m.desc || ""
    ].map(q).join(";"));
  }
  return "\uFEFF" + lines.join("\r\n");
}

window.NexoLedger = {
  BS_ACCS, ALL_ACCS, NON_OPEX_EVENTS, LEGACY_NON_OPEX_CATS, EVENT_LABELS,
  isBsAcc, getRatesSnapshot, rateForAcc, usdToNative, nativeToUsd,
  applyNativeDelta, recordMove, resolveLegacyNativeDelta, recordReversal,
  classifyMove, moveUsdEquiv, getSortedMovs, computeReconciliation,
  applyAccountReconciliation, buildLedgerCsv
};
