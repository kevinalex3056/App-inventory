import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";
import { state } from "../state.js";
import { sanitizeText } from "./security.js";
import { updateToolsBadge } from "./tools-drawer.js";

let _recFilter = "cobrar";

function _ensureList() {
  if (!Array.isArray(state.receivables)) state.receivables = [];
  return state.receivables;
}

const _REC_ACCS = ["usd", "usdt", "zinli", "mercantil", "bdv", "bs_cash", "cop"];
const _recNum = (v) => { const n = parseFloat(String(v ?? "").trim().replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const _recMult = (acc) => ["mercantil", "bdv", "bs_cash"].includes(acc) ? (Number(state.wallet?.rateP2P || state.wallet?.rateBcv) || 0) : acc === "cop" ? (Number(state.wallet?.rate) || 0) : 1;

function _formatWaPhone(raw) {
  const digits = String(raw || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("0058")) return digits.slice(2);
  if (digits.startsWith("0")) return "58" + digits.slice(1);
  if (digits.startsWith("58")) return digits;
  if (digits.length === 10 && digits.startsWith("4")) return "58" + digits;
  return digits;
}

export function sendReceivableWhatsApp(id) {
  const item = _ensureList().find((r) => r.id === id);
  if (!item) return;
  const wa = _formatWaPhone(item.phone);
  if (!wa) {
    window.showToast?.("Este registro no tiene teléfono válido");
    return;
  }
  const biz = state.settings?.businessName || "Nexo Store";
  const pending = Math.max(0, Number(item.totalUsd) - Number(item.paidUsd || 0));
  const bcv = Number(state.wallet?.rateBcv || 0);
  const bsLine = bcv > 0 ? `\n• *Equivalente BCV:* Bs ${(pending * bcv).toFixed(2)}` : "";
  const dueLine = item.dueDate ? `\n• *Fecha acordada:* ${item.dueDate}` : "";
  const msg = `Hola *${item.person}*, te saludamos de *${biz}* 👋\n\nTe compartimos el estado de tu cuenta:\n• *Detalle:* ${item.concept}\n• *Monto total:* $${Number(item.totalUsd).toFixed(2)}\n• *Abonado:* $${Number(item.paidUsd || 0).toFixed(2)}\n• *Saldo pendiente:* $${pending.toFixed(2)}${bsLine}${dueLine}\n\nQuedamos atentos a tu confirmación. ¡Gracias por tu confianza!`;
  window.open(`https://wa.me/${wa}?text=${encodeURIComponent(msg)}`, "_blank");
}

export async function addReceivableRecord({ type, person, phone, concept, totalUsd, initialPaidUsd = 0, dueDate = "", logToCaja = false, initialAcc = "usd" }) {
  const list = _ensureList();
  const total = Math.max(0.01, Number(totalUsd) || 0);
  const paid = Math.min(total, Math.max(0, Number(initialPaidUsd) || 0));
  const rec = {
    id: "rec_" + Date.now(),
    type: type === "pagar" ? "pagar" : "cobrar",
    person: sanitizeText(person) || "Cliente",
    phone: sanitizeText(phone),
    concept: sanitizeText(concept) || "Equipo / Producto",
    totalUsd: total,
    paidUsd: paid,
    dueDate: sanitizeText(dueDate),
    createdAt: new Date().toISOString().slice(0, 10),
    payments: []
  };
  const initAcc = _REC_ACCS.includes(initialAcc) ? initialAcc : "usd";
  const initMult = _recMult(initAcc);
  const canLog = !!(logToCaja && paid > 0 && initMult > 0);
  if (paid > 0) {
    rec.payments.push({
      date: new Date().toISOString().slice(0, 10),
      amountUsd: paid,
      acc: initAcc,
      logged: canLog,
      walletDelta: canLog ? Number((paid * initMult).toFixed(2)) : 0,
      note: "Abono inicial"
    });
  }
  list.unshift(rec);

  if (canLog) {
    const sign = rec.type === "cobrar" ? 1 : -1;
    if (state.wallet && initAcc in state.wallet) {
      state.wallet[initAcc] = Number(((Number(state.wallet[initAcc]) || 0) + sign * paid * initMult).toFixed(2));
    }
    const _iMv = window.NexoLedger.recordMove({
      type: rec.type === "cobrar" ? "ingreso" : "gasto",
      eventType: rec.type === "cobrar" ? "cobro_cxc" : "pago_cxp",
      cat: rec.type === "cobrar" ? "Cobro / Crédito" : "Proveedor / Compra",
      module: "receivables", refId: rec.id, acc: initAcc, amt: paid,
      nativeAmt: Number((sign * paid * initMult).toFixed(2)), usdEquiv: paid,
      desc: (rec.type === "cobrar" ? "Abono inicial crédito: " : "Pago inicial proveedor: ") + rec.person + " (" + rec.concept + ")"
    });
    if (rec.payments[0]) rec.payments[0].movId = _iMv.id;
  } else if (logToCaja && paid > 0 && initMult <= 0) {
    window.showToast?.(`Registro guardado, pero falta tasa para ${initAcc.toUpperCase()} en Ajustes`);
  }
  updateToolsBadge();
  await window.saveAll?.();
  window.renderWallet?.();
  renderReceivablesModal();
}

export async function registerReceivablePayment(id, amountUsd, logToCaja = true, acc = "usd") {
  const item = _ensureList().find((r) => r.id === id);
  if (!item) return;
  const pending = Math.max(0, _recNum(item.totalUsd) - _recNum(item.paidUsd));
  const pay = Math.min(pending, Math.max(0, _recNum(amountUsd)));
  if (pay <= 0) { window.showToast?.("Monto de abono inválido"); return; }
  const validAcc = String(acc || "usd").trim().toLowerCase();
  if (!_REC_ACCS.includes(validAcc)) {
    window.showToast?.("Cuenta inválida (usa usd, usdt, zinli, mercantil, bdv, bs_cash o cop)");
    return;
  }
  const mult = _recMult(validAcc);
  if (logToCaja && mult <= 0) {
    window.showToast?.(`Falta configurar tasa para ${validAcc.toUpperCase()} en Ajustes`);
    return;
  }
  const delta = Number((pay * mult).toFixed(2));
  item.paidUsd = Number((_recNum(item.paidUsd) + pay).toFixed(2));
  item.payments = Array.isArray(item.payments) ? item.payments : [];
  item.payments.push({
    date: new Date().toISOString().slice(0, 10),
    amountUsd: pay,
    acc: validAcc,
    logged: !!logToCaja,
    walletDelta: logToCaja ? delta : 0,
    note: "Abono"
  });
  if (logToCaja) {
    const sign = item.type === "cobrar" ? 1 : -1;
    if (state.wallet && validAcc in state.wallet) {
      state.wallet[validAcc] = Number(((Number(state.wallet[validAcc]) || 0) + sign * delta).toFixed(2));
    }
    const _pMv = window.NexoLedger.recordMove({
      type: item.type === "cobrar" ? "ingreso" : "gasto",
      eventType: item.type === "cobrar" ? "cobro_cxc" : "pago_cxp",
      cat: item.type === "cobrar" ? "Cobro / Crédito" : "Proveedor / Compra",
      module: "receivables", refId: item.id, acc: validAcc, amt: pay,
      nativeAmt: Number((sign * delta).toFixed(2)), usdEquiv: pay,
      desc: (item.type === "cobrar" ? "Cobro cuota: " : "Abono deuda: ") + item.person + " (" + item.concept + ")"
    });
    item.payments[item.payments.length - 1].movId = _pMv.id;
  }
  updateToolsBadge();
  window.showToast?.(`Abono de $${pay.toFixed(2)} (${validAcc.toUpperCase()}) registrado`);
  await window.saveAll?.();
  window.renderWallet?.();
  renderReceivablesModal();
}

let _recEsc = null;
let _recClosing = false;

export function closeReceivablesModal(immediate = false) {
  const wrap = document.getElementById("nexoReceivablesModal");
  if (!wrap) return;
  if (_recEsc) { document.removeEventListener("keydown", _recEsc); _recEsc = null; }
  if (immediate) { wrap.remove(); _recClosing = false; return; }
  if (_recClosing) return;
  _recClosing = true;
  wrap.classList.remove("open");
  wrap.style.opacity = "0";
  const sh = document.getElementById("nexoRecSheet");
  if (sh) { sh.style.transition = "transform .22s cubic-bezier(.4,0,1,1)"; sh.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { wrap.remove(); _recClosing = false; }, 230);
}

export function openReceivablesModal(defaultTab = "cobrar") {
  injectUnifiedUiCss();
  _recFilter = defaultTab;
  closeReceivablesModal(true);
  const wrap = document.createElement("div");
  wrap.id = "nexoReceivablesModal";
  wrap.className = "nexo-sheet-bg";
  wrap.setAttribute("role", "dialog");
  wrap.setAttribute("aria-modal", "true");
  wrap.onclick = (e) => { if (e.target === wrap) closeReceivablesModal(); };
  wrap.innerHTML = `
    <div id="nexoRecSheet" class="nexo-sheet-panel">
      <div id="nexoRecHandle" class="nexo-sheet-handle">
        <div class="nexo-sheet-pill"></div>
        <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
          <div style="display:flex;align-items:center;gap:10px">
            <button type="button" id="btnRecBack" class="nexo-sheet-icbtn" title="Volver a Herramientas">‹</button>
            <div>
              <div style="font-size:15.5px;font-weight:700;color:#f8fafc">Cuentas por Cobrar y Pagar</div>
              <div style="font-size:11px;color:#94a3b8">Desliza hacia abajo para cerrar</div>
            </div>
          </div>
          <button type="button" id="btnRecClose" class="nexo-sheet-icbtn">✕</button>
        </div>
      </div>
      <div id="nexoReceivablesBody" class="nexo-sheet-scroll"></div>
    </div>`;
  document.body.appendChild(wrap);
  requestAnimationFrame(() => wrap.classList.add("open"));
  attachSheetDrag({
    backdrop: wrap,
    sheet: document.getElementById("nexoRecSheet"),
    handle: document.getElementById("nexoRecHandle"),
    scrollEl: document.getElementById("nexoReceivablesBody"),
    onClose: closeReceivablesModal
  });
  document.getElementById("btnRecBack")?.addEventListener("click", (e) => { e.stopPropagation(); closeReceivablesModal(true); window.openToolsDrawer?.(); });
  document.getElementById("btnRecClose")?.addEventListener("click", (e) => { e.stopPropagation(); closeReceivablesModal(); });
  _recEsc = (e) => { if (e.key === "Escape") closeReceivablesModal(); };
  document.addEventListener("keydown", _recEsc);
  renderReceivablesModal();
}

if (typeof document !== "undefined" && !document.getElementById("nexoRecFixCss")) {
  const st = document.createElement("style"); st.id = "nexoRecFixCss";
  st.textContent = "#btnRecBack,#btnRecClose{flex:0 0 32px!important;width:32px!important;height:32px!important;border-radius:50%!important;padding:0!important;display:grid!important;place-items:center!important}#recNewForm input,#recNewForm select{color-scheme:dark!important;background:rgba(9,13,22,.85)!important;color:#f8fafc!important;border:1px solid rgba(255,255,255,.12)!important}#recNewForm input:-webkit-autofill{-webkit-box-shadow:0 0 0 40px #0b1120 inset!important;-webkit-text-fill-color:#f8fafc!important}";
  document.head.appendChild(st);
}
export function renderReceivablesModal() {
  const box = document.getElementById("nexoReceivablesBody");
  if (!box) return;
  const list = _ensureList();
  const today = new Date().toISOString().slice(0, 10);

  const sumPending = (t) => list.filter((r) => r.type === t).reduce((a, r) => a + Math.max(0, Number(r.totalUsd) - Number(r.paidUsd || 0)), 0);
  const totCobrar = sumPending("cobrar");
  const totPagar = sumPending("pagar");

  const filtered = list.filter((r) => {
    const pend = Number(r.totalUsd) - Number(r.paidUsd || 0);
    if (_recFilter === "saldados") return pend <= 0.01;
    return r.type === _recFilter && pend > 0.01;
  });

  box.innerHTML = `
    

    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px">
      <div class="card" style="padding:11px 13px;border-color:rgba(16,185,129,.25)">
        <div style="font-size:10px;font-weight:700;color:#34d399;text-transform:uppercase">Por Cobrar</div>
        <div style="font-size:18px;font-weight:800;color:#f8fafc;margin-top:2px">$${totCobrar.toFixed(2)}</div>
      </div>
      <div class="card" style="padding:11px 13px;border-color:rgba(245,158,11,.25)">
        <div style="font-size:10px;font-weight:700;color:#fbbf24;text-transform:uppercase">Por Pagar</div>
        <div style="font-size:18px;font-weight:800;color:#f8fafc;margin-top:2px">$${totPagar.toFixed(2)}</div>
      </div>
    </div>

    <div style="display:flex;gap:6px;margin-bottom:12px">
      ${[["cobrar", "Por Cobrar"], ["pagar", "Por Pagar"], ["saldados", "Saldados"]].map(([k, lbl]) => `
        <button type="button" onclick="window._setRecFilter('${k}')" class="btn sm ${_recFilter === k ? "primary" : "ghost"}" style="flex:1;justify-content:center">${lbl}</button>
      `).join("")}
    </div>

    <details class="card" style="padding:11px 13px;margin-bottom:14px;border-color:rgba(96,165,250,.25)">
      <summary style="font-size:12.5px;font-weight:700;color:#60a5fa;cursor:pointer">+ Registrar nueva cuenta / fiado</summary>
      <form id="recNewForm" style="display:grid;gap:8px;margin-top:10px">
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <select name="type" class="input sm"><option value="cobrar">Me deben (Por cobrar)</option><option value="pagar">Debo (Por pagar)</option></select>
          <input name="dueDate" type="date" class="input sm" title="Fecha límite" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <input name="person" class="input sm" placeholder="Cliente o proveedor *" required />
          <input name="phone" class="input sm" placeholder="WhatsApp (ej. 0424...)" />
        </div>
        <input name="concept" class="input sm" placeholder="Equipo / Concepto (ej. iPhone 13 128GB) *" required />
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
          <input name="totalUsd" type="number" step="0.01" class="input sm" placeholder="Monto Total USD *" required />
          <input name="initialPaidUsd" type="number" step="0.01" class="input sm" placeholder="Abono inicial USD (0)" />
        </div>
        <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center">
          <label style="display:flex;align-items:center;gap:7px;font-size:11.5px;color:#cbd5e1">
            <input type="checkbox" name="logToCaja" checked /> Registrar en Caja
          </label>
          <select name="initialAcc" class="input sm" title="Cuenta del abono inicial">
            <option value="usd">USD ($)</option>
            <option value="usdt">USDT</option>
            <option value="zinli">Zinli</option>
            <option value="mercantil">Mercantil (Bs)</option>
            <option value="bdv">BDV (Bs)</option>
            <option value="bs_cash">Bs Efectivo</option>
            <option value="cop">COP (Pesos)</option>
          </select>
        </div>
        <button type="submit" class="btn primary sm" style="justify-content:center">Guardar registro</button>
      </form>
    </details>

    <div style="display:grid;gap:10px">
      ${filtered.length ? filtered.map((r) => {
        const pend = Math.max(0, Number(r.totalUsd) - Number(r.paidUsd || 0));
        const pct = Math.min(100, Math.round(((Number(r.paidUsd || 0)) / Math.max(0.01, Number(r.totalUsd))) * 100));
        const overdue = pend > 0.01 && r.dueDate && r.dueDate < today;
        return `
          <div class="card" style="padding:12px 13px;border-color:${overdue ? "rgba(239,68,68,.4)" : "rgba(255,255,255,.08)"}">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:8px">
              <div>
                <div style="font-size:13.5px;font-weight:700;color:#f8fafc">${r.person} ${overdue ? `<span style="font-size:10px;padding:1px 6px;border-radius:99px;background:rgba(239,68,68,.2);color:#f87171">Vencido</span>` : pend <= 0.01 ? `<span style="font-size:10px;padding:1px 6px;border-radius:99px;background:rgba(16,185,129,.2);color:#34d399">Saldado</span>` : ""}</div>
                <div style="font-size:11.5px;color:#94a3b8">${r.concept}${r.dueDate ? ` · Vence: ${r.dueDate}` : ""}</div>
              </div>
              <div style="text-align:right">
                <div style="font-size:14px;font-weight:800;color:${pend > 0.01 ? "#fbbf24" : "#34d399"}">$${pend.toFixed(2)}</div>
                <div style="font-size:10px;color:#64748b">de $${Number(r.totalUsd).toFixed(2)}</div>
              </div>
            </div>
            <div style="height:5px;border-radius:99px;background:rgba(255,255,255,.07);margin:8px 0">
              <div style="height:100%;width:${pct}%;border-radius:99px;background:#10b981"></div>
            </div>
            <div style="display:flex;gap:6px;margin-top:8px;align-items:center">
              ${pend > 0.01 ? `<button type="button" onclick="window._promptRecPay('${r.id}', ${pend})" class="btn primary sm" style="flex:1;justify-content:center">+ Abonar</button>
                ${r.type === "cobrar" ? `<button type="button" onclick="window.sendReceivableWhatsApp('${r.id}')" class="btn ghost sm" style="color:#34d399;border-color:rgba(16,185,129,.3)">WhatsApp</button>` : ""}` : `<span style="flex:1;font-size:11px;font-weight:700;color:#34d399">✓ Cuenta saldada</span>`}
              <button type="button" onclick="window._delRec('${r.id}')" class="btn ghost sm" style="color:#f87171" title="Eliminar registro">✕</button>
            </div>
          </div>`;
      }).join("") : `<div style="text-align:center;padding:24px 12px;color:#64748b;font-size:12.5px">No hay cuentas en esta categoría.</div>`}
    </div>
  `;

  document.getElementById("recNewForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const fd = new FormData(e.target);
    await addReceivableRecord({
      type: fd.get("type"),
      person: fd.get("person"),
      phone: fd.get("phone"),
      concept: fd.get("concept"),
      totalUsd: _recNum(fd.get("totalUsd")),
      initialPaidUsd: _recNum(fd.get("initialPaidUsd")),
      dueDate: fd.get("dueDate"),
      logToCaja: !!fd.get("logToCaja"),
      initialAcc: fd.get("initialAcc") || "usd"
    });
  });
}

window._setRecFilter = (f) => { _recFilter = f; renderReceivablesModal(); };
window._promptRecPay = async (id, maxPend) => {
  const val = prompt(`Monto a abonar en USD (Pendiente: $${Number(maxPend).toFixed(2)}):`, Number(maxPend).toFixed(2));
  if (val === null) return;
  const amt = _recNum(val);
  if (!(amt > 0)) { window.showToast?.("Ingresa un monto válido mayor a 0"); return; }
  const rawAcc = prompt("Cuenta (usd, usdt, zinli, mercantil, bdv, bs_cash, cop):", "usd");
  if (rawAcc === null) return;
  const acc = rawAcc.trim().toLowerCase();
  if (!_REC_ACCS.includes(acc)) {
    window.showToast?.("Cuenta no válida: usa usd, usdt, zinli, mercantil, bdv, bs_cash o cop");
    return;
  }
  await registerReceivablePayment(id, amt, true, acc);
};
window._delRec = async (id) => {
  const rec = _ensureList().find((r) => r.id === id);
  if (!rec || !confirm("¿Eliminar este registro de cuenta?")) return;
  const loggedPays = Array.isArray(rec.payments)
    ? rec.payments.filter((p) => p.logged !== false && _recNum(p.amountUsd) > 0)
    : (_recNum(rec.paidUsd) > 0 ? [{ amountUsd: _recNum(rec.paidUsd), acc: "usd" }] : []);
  const loggedTot = loggedPays.reduce((t, p) => t + _recNum(p.amountUsd), 0);
  if (loggedTot > 0 && confirm(`¿Revertir también $${loggedTot.toFixed(2)} abonados en Caja?`)) {
    let skipped = 0;
    state.movs = Array.isArray(state.movs) ? state.movs : [];
    loggedPays.forEach((p) => {
      const amt = _recNum(p.amountUsd);
      const a = _REC_ACCS.includes(p.acc) ? p.acc : "usd";
      const revDesc = `Reversión al borrar cuenta: ${rec.person} (${rec.concept})`;
      let _oMv = p.movId ? state.movs.find((x) => String(x.id) === String(p.movId)) : null;
      if (_oMv && _oMv.reversed) return;
      if (!_oMv && !p.movId) {
        _oMv = state.movs.find((x) => {
          if (x.reversed || x.eventType === "reverso") return false;
          const isRec = x.module === "receivables" || x.cat === "Cobro / Crédito" || x.cat === "Proveedor / Compra" || /^abono inicial cr[eé]dito:/i.test(String(x.desc || ""));
          if (!isRec) return false;
          const sameRef = x.refId && String(x.refId) === String(rec.id);
          const sameTxt = rec.person && String(x.desc || "").includes(rec.person) && (!rec.concept || String(x.desc || "").includes(rec.concept));
          return (sameRef || sameTxt) && Math.abs((Number(x.amt) || 0) - amt) < 0.01 && (!x.acc || x.acc === a);
        }) || null;
      }
      if (_oMv) {
        const canWallet = !!(state.wallet && _oMv.acc && _oMv.acc in state.wallet);
        window.NexoLedger.recordReversal(_oMv, { applyWallet: canWallet, module: "receivables", desc: revDesc });
        return;
      }
      const delta = Number(p.walletDelta) > 0 ? Number(p.walletDelta) : Number((amt * _recMult(a)).toFixed(2));
      if (!(delta > 0)) { skipped++; return; }
      if (state.wallet && a in state.wallet) {
        const sign = rec.type === "cobrar" ? -1 : 1;
        state.wallet[a] = Number(((Number(state.wallet[a]) || 0) + sign * delta).toFixed(2));
      }
      window.NexoLedger.recordMove({
        type: rec.type === "cobrar" ? "gasto" : "ingreso", eventType: "reverso", cat: "Contra-asiento",
        module: "receivables", refId: rec.id, acc: a, amt, affectsPnL: false,
        nativeAmt: Number(((rec.type === "cobrar" ? -1 : 1) * delta).toFixed(2)),
        usdEquiv: amt, desc: revDesc
      });
    });
    if (skipped > 0) window.showToast?.("Algunos abonos en Bs/COP no se revirtieron por falta de tasa");
  }
  state.receivables = _ensureList().filter((r) => String(r.id) !== String(id));
  updateToolsBadge();
  await window.saveAll?.();
  window.renderWallet?.();
  renderReceivablesModal();
};
window.openReceivablesModal = openReceivablesModal;
window.closeReceivablesModal = closeReceivablesModal;
window.sendReceivableWhatsApp = sendReceivableWhatsApp;
