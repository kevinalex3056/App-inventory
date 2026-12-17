
function _localApplyTheme(theme) {
  const mode = theme || (typeof state !== "undefined" && state?.settings?.theme) || "dark";
  if (typeof state !== "undefined" && state?.settings) state.settings.theme = mode;
  if (typeof document !== "undefined") {
    document.documentElement.setAttribute("data-theme", mode);
    document.body?.classList.toggle("light-theme", mode === "light");
    document.body?.classList.toggle("dark-theme", mode !== "light");
  }
  try { localStorage.setItem("theme", mode); } catch (_) {}
  if (typeof window !== "undefined") {
    if (typeof window.applyTheme === "function" && window.applyTheme !== _localApplyTheme) {
      window.applyTheme(mode);
    } else {
      window.applyTheme = _localApplyTheme;
    }
  }
  if (typeof hooks?.applyTheme === "function") hooks.applyTheme(mode);
}
const applyTheme = (typeof window !== "undefined" && typeof window.applyTheme === "function")
  ? window.applyTheme
  : _localApplyTheme;
if (typeof window !== "undefined" && typeof window.applyTheme !== "function") {
  window.applyTheme = applyTheme;
}

import { state, hooks } from "./state.js";
import { $, $$, firebaseConfig, dataLoaded } from "./firebase-store.js";
import { auth } from "./firebase-store.js";
import { renderTradeInFormSection, initTradeInListeners, processTradeInTransaction } from "./features/trade-in.js";
import { openRepairModal } from "./features/repair-flow.js";
import { renderComboSelector, initComboListeners, commitComboSale } from "./features/auto-combos.js";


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

const calcConvert = (fromK, toK, amt) => {
  if (typeof _w._calcConvertImpl === "function") return _w._calcConvertImpl(fromK, toK, amt);
  const amount = Number(amt) || 0;
  if (!amount || fromK === toK) return { out: amount, rateLabel: "—", isP2P: false };
  const w = (typeof state !== "undefined" && state?.wallet) || {};
  const rates = (typeof state !== "undefined" && state?.settings?.rates) || {};
  const bcv = Number(w.rateBcv || rates.bcv) || 1;
  const p2p = Number(w.rateP2P || w.rateParalelo || rates.p2p) || bcv;
  const cop = Number(w.rate || rates.cop) || 1;
  const bsAccs = ["mercantil", "bdv", "bs_cash"];
  const isBsFrom = bsAccs.includes(fromK) || String(fromK).includes("bs");
  const isBsTo = bsAccs.includes(toK) || String(toK).includes("bs");
  const isP2P = fromK === "usdt" || toK === "usdt" || isBsFrom || isBsTo;
  const bsRate = isP2P ? p2p : bcv;

  const toUsd = (v, acc) => {
    if (acc === "cop") return v / cop;
    if (bsAccs.includes(acc) || String(acc).includes("bs")) return v / bsRate;
    return v;
  };
  const fromUsd = (usd, acc) => {
    if (acc === "cop") return usd * cop;
    if (bsAccs.includes(acc) || String(acc).includes("bs")) return usd * bsRate;
    return usd;
  };

  const out = fromUsd(toUsd(amount, fromK), toK);
  let rateLabel = "1 : 1";
  if (fromK === "cop" || toK === "cop") rateLabel = `1 USD ≈ ${fNum(cop)} COP`;
  else if (isBsFrom || isBsTo) rateLabel = `1 USD ≈ ${fNum(bsRate)} Bs (${isP2P ? "P2P" : "BCV"})`;
  else if (fromK === "usdt" || toK === "usdt") rateLabel = "1 USD = 1 USDT";

  return { out, rateLabel, isP2P };
};
if (typeof _w.calcConvert !== "function") _w.calcConvert = calcConvert;
_w.openRepairModal = openRepairModal;


const renderPhones = (...a) => hooks.renderPhones?.(...a);
const renderAcc = (...a) => hooks.renderAcc?.(...a);
const renderWallet = (...a) => hooks.renderWallet?.(...a);
const renderHistory = (...a) => hooks.renderHistory?.(...a);
const bootUI = (...a) => hooks.bootUI?.(...a);

function renderSettings() {
        $("#dashGrid").innerHTML = "";
        const isDark = state.settings.theme === "dark";
        $("#view-settings").innerHTML = `
    <div class="section-title">Negocio</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="editBusinessName()">
        <div class="setting-icon">${icon("box", 16)}</div>
        <div class="setting-info"><div class="st">Nombre del negocio</div><div class="ss">${esc(state.settings.businessName)}</div></div>
      </div>
      <div class="setting-item" onclick="editWaTemplate()">
        <div class="setting-icon">${icon("message", 16)}</div>
        <div class="setting-info"><div class="st">Plantilla de WhatsApp</div><div class="ss">Personaliza el mensaje de recibo</div></div>
      </div>
    </div>

    <div class="section-title"><span>Tasas de cambio</span>${(+state.wallet.rateBcv>0 && +state.wallet.rateP2P>0) ? `<span style="padding:2px 8px;border-radius:999px;font-size:10px;background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(16,185,129,.28)">Brecha +${(((state.wallet.rateP2P-state.wallet.rateBcv)/state.wallet.rateBcv)*100).toFixed(1)}%</span>` : ""}</div>
    <div class="card" style="padding:12px 14px">
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px">
        <div>
          <label style="font-size:10px;color:#60a5fa;text-transform:uppercase;font-weight:700">Tasa BCV (Bs)</label>
          <input type="number" class="input sm" value="${(state.wallet.rateBcv) ?? ''}" onchange="window.updateSettingRate('bcv', this.value)" step="0.01" style="margin-top:4px">
        </div>
        <div>
          <label style="font-size:10px;color:#34d399;text-transform:uppercase;font-weight:700">Tasa P2P (Bs)</label>
          <input type="number" class="input sm" value="${(state.wallet.rateP2P) ?? ''}" onchange="window.updateSettingRate('p2p', this.value)" step="0.01" style="margin-top:4px">
        </div>
      </div>
      <div>
        <label style="font-size:10px;color:#fbbf24;text-transform:uppercase;font-weight:700">Tasa COP / USD</label>
        <input type="number" class="input sm" value="${(state.wallet.rate) ?? ''}" onchange="window.updateSettingRate('cop', this.value)" step="1" style="margin-top:4px;width:100%">
      </div>
      <button class="btn primary sm" onclick="window.handleManualRateSync(this)" style="width:100%;margin-top:12px">
        ${icon("refresh", 14)} Actualizar ahora
      </button>
      ${state.wallet.lastRateUpdate ? `<div style="font-size:10px;color:var(--faint);text-align:center;margin-top:8px">Sincronizado: ${new Date(state.wallet.lastRateUpdate).toLocaleString()} · Auto cada 4h</div>` : ""}
    </div>

    
    <div class="section-title">Seguridad y Acceso</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="window.toggleDeviceBiometric()">
        <div class="setting-icon" style="color:#60a5fa"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg></div>
        <div class="setting-info" style="flex:1">
          <div class="st">Biometría / PIN del dispositivo</div>
          <div class="ss">${localStorage.getItem("nexo_bio_on_" + (state.userUID || localStorage.getItem("nexo_last_uid"))) === "1" ? "Pide huella, rostro o PIN al entrar" : "Toca para vincular huella o PIN del equipo"}</div>
        </div>
        <span style="padding:2px 8px;border-radius:999px;font-size:10px;font-weight:700;${localStorage.getItem("nexo_bio_on_" + (state.userUID || localStorage.getItem("nexo_last_uid"))) === "1" ? "background:rgba(16,185,129,.15);color:#34d399;border:1px solid rgba(16,185,129,.28)" : "background:rgba(148,163,184,.12);color:#94a3b8;border:1px solid rgba(148,163,184,.25)"}">${localStorage.getItem("nexo_bio_on_" + (state.userUID || localStorage.getItem("nexo_last_uid"))) === "1" ? "Activo" : "Inactivo"}</span>
      </div>
      ${localStorage.getItem("nexo_bio_on_" + (state.userUID || localStorage.getItem("nexo_last_uid"))) === "1" ? `
      <div class="setting-item" onclick="window.lockAppNow()">
        <div class="setting-icon" style="color:#fbbf24"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg></div>
        <div class="setting-info" style="flex:1">
          <div class="st">Bloquear pantalla ahora</div>
          <div class="ss">Bloqueo automático tras 5 min de inactividad</div>
        </div>
      </div>` : ""}
    </div>

    
  
    <div class="section-title">Inventario</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="editLowStock()">
        <div class="setting-icon">${icon("alert", 16)}</div>
        <div class="setting-info"><div class="st">Alerta de stock bajo</div><div class="ss">Notificar cuando queden ${state.settings.lowStock} o menos</div></div>
      </div>
    </div>

    <div class="section-title">Apariencia</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="toggleTheme()">
        <div class="setting-icon">${icon(isDark ? "moon" : "sun", 16)}</div>
        <div class="setting-info"><div class="st">Tema ${isDark ? "oscuro" : "claro"}</div><div class="ss">Cambia el aspecto de la aplicación</div></div>
        <div class="switch ${isDark ? "on" : ""}"></div>
      </div>
    </div>

    <div class="section-title">Nota de Entrega y Comprobantes</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="window.openReceiptConfigModal?.()">
        <div class="setting-icon">${icon("file", 16)}</div>
        <div class="setting-info"><div class="st">Personalizar Nota de Entrega</div><div class="ss">${esc(window.getReceiptConfigSummary?.() || "Logo, RIF, Instagram, dirección y garantía")}</div></div>
      </div>
    </div>

    <div class="section-title">Datos y respaldo</div>
    <div class="card" style="padding:4px 14px">
      <div class="setting-item" onclick="exportBackup()">
        <div class="setting-icon">${icon("download", 16)}</div>
        <div class="setting-info"><div class="st">Descargar respaldo JSON</div><div class="ss">Guarda todos tus datos en un archivo</div></div>
      </div>
      <div class="setting-item" onclick="importBackup()">
        <div class="setting-icon">${icon("upload", 16)}</div>
        <div class="setting-info"><div class="st">Restaurar respaldo</div><div class="ss">Carga datos desde un archivo JSON</div></div>
      </div>
      <div class="setting-item" onclick="clearAllData()">
        <div class="setting-icon" style="color:var(--red);background:var(--red-bg);border-color:transparent">${icon("trash", 16)}</div>
        <div class="setting-info"><div class="st" style="color:var(--red)">Borrar todos los datos</div><div class="ss">Esta acción no se puede deshacer</div></div>
      </div>
    </div>

    <div class="section-title">Acerca de</div>
    <div class="card" style="padding:14px">
      <div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0">
        <span style="color:var(--muted)">Versión</span><span><span style="padding:2px 9px;border-radius:999px;font-size:11px;font-weight:700;background:rgba(59,130,246,.15);color:#60a5fa;border:1px solid rgba(59,130,246,.28)">v4.0 · Pro Edition</span></span>
      </div>
      <div style="display:flex;justify-content:space-between;font-size:13px;padding:4px 0">
        <span style="color:var(--muted)">Cuenta</span><span>${esc(auth.currentUser?.email || "")}</span>
      </div>
    </div><button class="btn block" onclick="logout()" style="margin-top:14px;height:42px;border-radius:12px;background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.3);color:#f87171;font-weight:700">Cerrar sesión</button>`;
      }

      function emptyState(ic, title, text) {
        return `<div class="empty"><div class="empty-ic">${icon(ic, 24, 1.7)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
      }

      function openModal(html) {
        const root = $("#modalRoot");
        root.innerHTML = `<div class="modal-content"><div class="handle"></div>${html}</div>`;
        root.classList.add("show");
        document.body.style.overflow = "hidden";
        root.onclick = (e) => {
          if (e.target === root) closeModal();
        };
      }
      function closeModal() {
        const root = $("#modalRoot");
        root.classList.add("closing");
        setTimeout(() => {
          root.classList.remove("show", "closing");
          root.innerHTML = "";
          document.body.style.overflow = "";
        }, 200);
      }
      window.closeModals = closeModal;
      if ($("#view-settings") && !$("#view-settings button[onclick='logout()']")) {
        $("#view-settings").insertAdjacentHTML("beforeend", `<button class="btn block" onclick="logout()" style="margin-top:14px;height:42px;border-radius:12px;background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.3);color:#f87171;font-weight:700">Cerrar sesión</button>`);
      }
      function modalHeader(title) {
        return `<div class="modal-head"><h2>${esc(title)}</h2><button class="iconbtn" onclick="closeModals()">${icon("x", 18)}</button></div>`;
      }
      function confirmDialog({
        title, text, confirmLabel = "Eliminar", cancelLabel = "Cancelar", danger = true, onConfirm, onCancel
      }) {
        document.getElementById("nexoConfirmOverlay")?.remove();
        const ov = document.createElement("div");
        ov.id = "nexoConfirmOverlay";
        ov.setAttribute("role", "alertdialog");
        ov.setAttribute("aria-modal", "true");
        ov.style.cssText = "position:fixed;inset:0;z-index:10050;background:rgba(4,7,14,.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);display:flex;align-items:center;justify-content:center;padding:16px";
        ov.innerHTML = `<div style="width:100%;max-width:400px;background:var(--surface,#131b2c);border:1px solid var(--border,rgba(255,255,255,.14));border-radius:18px;padding:18px;box-shadow:0 24px 70px rgba(0,0,0,.8);color:var(--text,#f8fafc)">
          <div class="confirm-box" style="padding:4px 0 12px"><div class="confirm-ic">${icon("alert", 24, 2)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>
          <div class="modal-foot" style="display:flex;gap:8px;justify-content:flex-end;margin-top:8px">
            <button type="button" class="btn ghost" id="nexoConfirmCancel">${esc(cancelLabel)}</button>
            <button type="button" class="btn ${danger ? "danger" : "primary"}" id="nexoConfirmOk">${esc(confirmLabel)}</button>
          </div>
        </div>`;
        const close = (cb) => { document.removeEventListener("keydown", onKey, true); ov.remove(); if (typeof cb === "function") cb(); };
        const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); close(onCancel); } };
        ov.addEventListener("click", (e) => { if (e.target === ov) close(onCancel); });
        document.addEventListener("keydown", onKey, true);
        document.body.appendChild(ov);
        ov.querySelector("#nexoConfirmCancel").onclick = () => close(onCancel);
        ov.querySelector("#nexoConfirmOk").onclick = () => close(onConfirm);
        ov.querySelector("#nexoConfirmOk")?.focus?.();
      }
      window.confirmDialog = confirmDialog;

      window.updateRate = () => {
        const cur = Number(state.wallet?.rate) || 0;
        openModal(`${modalHeader("Actualizar Tasa COP")}
          <form id="fUpdateCopRate">
            <div class="field"><label>Pesos colombianos (COP) por 1 USD</label>
              <input name="rate" type="number" step="any" min="0.01" required value="${cur > 0 ? cur : ""}" placeholder="Ej: 4200" inputmode="decimal" />
            </div>
            <div class="modal-foot">
              <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
              <button type="submit" class="btn primary">Guardar tasa</button>
            </div>
          </form>`);
        setTimeout(() => document.querySelector("#fUpdateCopRate input[name='rate']")?.focus?.(), 60);
        document.getElementById("fUpdateCopRate").onsubmit = async (e) => {
          e.preventDefault();
          const val = parseNum(new FormData(e.target).get("rate"));
          if (!(val > 0)) return showToast("Ingresa una tasa COP válida mayor a 0", false);
          pushUndo("Actualizar tasa COP");
          state.wallet.rate = val;
          try { localStorage.setItem("rate", String(val)); } catch {}
          const feePctVal = Math.min(95, Math.max(0, Number(fd.get("feePct")) || 0));
          const feeFixVal = Math.max(0, Number(fd.get("feeFixed")) || 0);
          const feeUsd = (feePctVal > 0 || feeFixVal > 0) ? Number((price * (feePctVal / 100) + feeFixVal).toFixed(2)) : 0;
          if (feeUsd > 0) {
            const feeAcc = isMixed ? (fd.get("acc1") || "usd") : (fd.get("account") || "usd");
            const feeBsT = !isMixed ? (fd.get("bsRateType") || "p2p") : "p2p";
            const feeNat = -window.NexoLedger.usdToNative(feeUsd, feeAcc, undefined, feeBsT);
            window.NexoLedger.applyNativeDelta(feeAcc, feeNat);
            const feePreset = fd.get("feePreset") || "pasarela";
            window.NexoLedger.recordMove({
              type: "gasto", eventType: "gasto_op", cat: "Comisión pasarela", module: "sales", saleId,
              desc: `Comisión ${feePreset} · ${item.model || item.name}`,
              amt: feeUsd, acc: feeAcc, nativeAmt: feeNat, usdEquiv: feeUsd, affectsPnL: true,
              bsRateType: window.NexoLedger.isBsAcc(feeAcc) ? feeBsT : null,
              itemId: item.id, itemType: item.model ? "phone" : "acc", imei: item.imei || ""
            });
          }
          closeModal();
          await saveAll();
          window.render?.();
          if (document.getElementById("nexoStmtModal")) window.renderLedgerStatement?.();
          showToast("Tasa COP actualizada · " + val + " COP/USD", true);
        };
      };

      window.editPhone = (id) => {
        const p = state.phones.find((x) => x.id === id);
        if (!p) return;

        openModal(`${modalHeader("Editar equipo")}
    <form id="fPhone" class="form-grid">
      <div class="field full"><label>Modelo y capacidad</label><input class="input" name="model" required value="${(esc(p.model)) ?? ''}"></div>
      <div class="field"><label>Capacidad (ej. 128GB)</label><input class="input" name="capacity" value="${(esc(p.capacity || "")) ?? ''}" placeholder="128GB"></div>
      <div class="field"><label>Color</label><input class="input" name="color" value="${(esc(p.color || "")) ?? ''}" placeholder="Negro"></div>
      <div class="field"><label>Condición estética</label>
        <select class="input" name="grade">
          <option value="Grado A+" ${p.grade === "Grado A+" ? "selected" : ""}>Grado A+</option>
          <option value="Grado A" ${p.grade === "Grado A" || !p.grade ? "selected" : ""}>Grado A</option>
          <option value="Grado B" ${p.grade === "Grado B" ? "selected" : ""}>Grado B</option>
        </select>
      </div>
      <div class="field"><label>Estado del equipo</label>
        <select class="input" name="status">
          <option value="Disponible" ${p.status === "Disponible" || !p.status ? "selected" : ""}>Disponible</option>
          <option value="En tránsito" ${p.status === "En tránsito" ? "selected" : ""}>En tránsito</option>
          <option value="En revisión" ${p.status === "En revisión" ? "selected" : ""}>En revisión</option>
          <option value="Apartado" ${p.status === "Apartado" ? "selected" : ""}>Apartado</option>
        </select>
      </div>
      <div class="field full"><label>IMEI / Serial</label><input class="input" name="imei" required value="${(esc(p.imei)) ?? ''}"></div>
      <div class="field full">
        <label>Checklist Técnico</label>
        <div class="chips-wrap" style="display:flex;gap:6px;flex-wrap:wrap;margin-top:6px">
          ${["Face ID OK", "True Tone OK", "Grado A / Impecable", "Con cable/caja", "Batería Original"].map(c => {
            const active = (p.checklist || []).includes(c);
            return `<div class="chip ${active ? "active" : ""}" onclick="this.classList.toggle('active')" data-val="${esc(c)}" style="padding:6px 12px;border-radius:20px;border:1px solid var(--border);font-size:12px;cursor:pointer;background:${active ? "var(--accent)" : "transparent"};color:${active ? "white" : "var(--text)"}">${esc(c)}</div>`;
          }).join("")}
        </div>
      </div>
      <div class="field"><label>Batería %</label><input class="input" name="bat" type="text" inputmode="numeric" required value="${(esc(p.bat)) ?? ''}"></div>
      <div class="field"><label>Notas</label><input class="input" name="notes" value="${(esc(p.notes || "")) ?? ''}"></div>
      <div class="field"><label>Costo equipo (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required value="${(esc(p.cost)) ?? ''}"></div>
      <div class="field"><label>Costo envío (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="${(esc(p.ship || 0)) ?? ''}"></div>
      <div class="field full"><label>Costo extra repuestos/taller (USD)</label><input class="input" name="extraCost" type="text" inputmode="decimal" value="${(esc(p.extraCost || 0)) ?? ''}" placeholder="0.00"></div>
      <div class="field">
        <label>Estado del Envío</label>
        <select class="input" name="shipStatus">
          <option value="pagado" ${p.shipStatus === "pendiente" ? "" : "selected"}>Pagado</option>
          <option value="pendiente" ${p.shipStatus === "pendiente" ? "selected" : ""}>Por cancelar</option>
        </select>
      </div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance" ${p.payMethod === "Binance" ? "selected" : ""}>Tarjeta Binance</option>
          <option value="Zinli" ${p.payMethod === "Zinli" ? "selected" : ""}>Tarjeta Zinli</option>
          <option value="Efectivo" ${p.payMethod === "Efectivo" ? "selected" : ""}>Efectivo Físico</option>
        <option value="Pago Móvil" ${p.payMethod === "Pago Móvil" ? "selected" : ""}>Pago Móvil (Bs)</option><option value="Transferencia Bs" ${p.payMethod === "Transferencia Bs" ? "selected" : ""}>Transferencia (Bs)</option><option value="Bs Efectivo" ${p.payMethod === "Bs Efectivo" ? "selected" : ""}>Bs Efectivo</option></select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt" ${p.payCurrency === "usdt" ? "selected" : ""}>USDT</option>
          <option value="usd" ${p.payCurrency === "usd" ? "selected" : ""}>USD ($)</option>
          <option value="zinli" ${p.payCurrency === "zinli" ? "selected" : ""}>Zinli</option>
          <option value="cop" ${p.payCurrency === "cop" ? "selected" : ""}>COP (Pesos)</option>
          <option value="mercantil" ${p.payCurrency === "mercantil" ? "selected" : ""}>Mercantil (Bs)</option>
          <option value="bdv" ${p.payCurrency === "bdv" ? "selected" : ""}>BDV (Bs)</option>
          <option value="bs_cash" ${p.payCurrency === "bs_cash" ? "selected" : ""}>Bs Efectivo</option>
        </select>
      </div>
      <div class="field full"><label>Precio venta (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required value="${(esc(p.price)) ?? ''}"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar cambios</button></div>
    </form>`);

        $("#fPhone").onsubmit = async (e) => {
          e.preventDefault();
          pushUndo("Editar equipo " + p.model);
          const fd = new FormData(e.target);

          const envioAnteriorPagado =
            p.shipStatus === "pendiente" ? 0 : parseNum(p.ship);
          const costoAnteriorTotal =
            parseNum(p.cost) + envioAnteriorPagado + parseNum(p.extraCost);

          const nuevoCostoBase = parseNum(fd.get("cost"));
          const nuevoEnvio = parseNum(fd.get("ship"));
          const nuevoExtra = parseNum(fd.get("extraCost"));
          const nuevoShipStatus = fd.get("shipStatus") || "pagado";

          const nuevoEnvioPagado =
            nuevoShipStatus === "pendiente" ? 0 : nuevoEnvio;
          const nuevoCostoTotal =
            nuevoCostoBase + nuevoEnvioPagado + nuevoExtra;

          const diferencia = nuevoCostoTotal - costoAnteriorTotal;
          const moneda = fd.get("payCurrency");

          if (
            diferencia !== 0 &&
            typeof state.wallet !== "undefined" &&
            state.wallet &&
            state.wallet[moneda] !== undefined
          ) {
            let deducted = false;
            if (moneda === "cop") {
              const tasa = Number(state.wallet.rate) || 0;
              if (tasa > 0) {
                state.wallet.cop = Number((state.wallet.cop - diferencia * tasa).toFixed(2));
                deducted = true;
              } else window.showToast?.("Falta tasa COP en Ajustes: saldo no ajustado");
            } else if (["mercantil", "bdv", "bs_cash"].includes(moneda)) {
              const tasaBs = Number(state.wallet.rateP2P || state.wallet.rateBcv) || 0;
              if (tasaBs > 0) {
                state.wallet[moneda] = Number((state.wallet[moneda] - diferencia * tasaBs).toFixed(2));
                deducted = true;
              } else window.showToast?.("Falta tasa BCV/P2P en Ajustes: saldo no ajustado");
            } else {
              state.wallet[moneda] = Number((state.wallet[moneda] - diferencia).toFixed(2));
              deducted = true;
            }
            if (deducted) {
              state.movs = Array.isArray(state.movs) ? state.movs : [];
              const absDif = Number(Math.abs(diferencia).toFixed(2));
              window.NexoLedger.recordMove({ type: diferencia > 0 ? "gasto" : "ingreso", eventType: "ajuste_costo", cat: "Ajuste Equipo", module: "phones", amt: Math.abs(diferencia), acc: moneda, itemId: p.id, itemType: "phone", imei: p.imei || "", desc: "Ajuste costo " + (p.model || "equipo") + " (" + (diferencia > 0 ? "+" : "-") + "$" + Math.abs(diferencia).toFixed(2) + ")" });
            }
          }

          const checklist = Array.from(e.target.querySelectorAll(".chip.active")).map(el => el.dataset.val);
          Object.assign(p, {
            model: fd.get("model"),
            capacity: fd.get("capacity"),
            color: fd.get("color"),
            grade: fd.get("grade"),
            status: fd.get("status"),
            imei: fd.get("imei"),
            checklist,
            bat: fd.get("bat"),
            notes: fd.get("notes"),
            cost: nuevoCostoBase,
            ship: nuevoEnvio,
            extraCost: nuevoExtra,
            shipStatus: nuevoShipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
          });

          closeModal();
          await saveAll();
          showToast("Equipo actualizado y saldo ajustado", true);
        };
      };

      window.newPhone = () => {
        openModal(`${modalHeader("Nuevo equipo")}
    <form id="fPhone" class="form-grid">
      <div class="field full"><label>Modelo</label><input class="input" name="model" required placeholder="iPhone 13" autofocus></div>
      <div class="field"><label>Capacidad (ej. 128GB)</label><input class="input" name="capacity" placeholder="128GB"></div>
      <div class="field"><label>Color</label><input class="input" name="color" placeholder="Negro"></div>
      <div class="field"><label>Condición estética</label><select class="input" name="grade"><option value="Grado A+">Grado A+</option><option value="Grado A" selected>Grado A</option><option value="Grado B">Grado B</option></select></div>
      <div class="field"><label>Estado del equipo</label><select class="input" name="status"><option value="Disponible" selected>Disponible</option><option value="En tránsito">En tránsito</option><option value="En revisión">En revisión</option><option value="Apartado">Apartado</option></select></div>
      <div class="field full"><label>IMEI / Serial</label><input class="input" name="imei" required></div>
      <div class="field"><label>Batería %</label><input class="input" name="bat" type="text" inputmode="numeric" required placeholder="100"></div>
      <div class="field"><label>Notas</label><input class="input" name="notes" placeholder="Opcional"></div>
      <div class="field"><label>Costo equipo (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="field"><label>Costo envío (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="0.00" placeholder="0.00"></div>
      <div class="field full"><label>Costo extra repuestos/taller (USD)</label><input class="input" name="extraCost" type="text" inputmode="decimal" value="0.00" placeholder="0.00"></div>
      <div class="field">
  <label>Estado del Envío</label>
  <select class="input" name="shipStatus">
    <option value="pagado">Pagado</option>
    <option value="pendiente">Por cancelar</option>
  </select>
</div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance">Tarjeta Binance</option>
          <option value="Zinli">Tarjeta Zinli</option>
          <option value="Efectivo">Efectivo Físico</option>
        <option value="Pago Móvil">Pago Móvil (Bs)</option><option value="Transferencia Bs">Transferencia (Bs)</option><option value="Bs Efectivo">Bs Efectivo</option></select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt">USDT</option>
          <option value="usd">USD ($)</option>
          <option value="zinli">Zinli</option>
          <option value="cop">COP (Pesos)</option>
        <option value="mercantil">Mercantil (Bs)</option><option value="bdv">BDV (Bs)</option><option value="bs_cash">Bs Efectivo</option></select>
      </div>
      <div class="field full"><label>Precio venta (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar equipo</button></div>
    </form>`);

        $("#fPhone").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const cost = parseNum(fd.get("cost"));
          const ship = parseNum(fd.get("ship"));
          const shipStatus = fd.get("shipStatus") || "pagado";
          // Si el envío está pendiente, no sale ese dinero de la caja
          const extraCost = parseNum(fd.get("extraCost"));
          const totalGasto = cost + (shipStatus === "pagado" ? ship : 0) + extraCost;
          const moneda = fd.get("payCurrency");

          pushUndo("Agregar equipo " + fd.get("model"));

          if (
            typeof state.wallet !== "undefined" &&
            state.wallet &&
            state.wallet[moneda] !== undefined
          ) {
            const natDelta = -window.NexoLedger.usdToNative(totalGasto, moneda);
            window.NexoLedger.applyNativeDelta(moneda, natDelta);
          }

          const item = {
            id: typeof uid === "function" ? uid() : Date.now().toString(),
            model: fd.get("model"),
            imei: fd.get("imei"),
            bat: fd.get("bat"),
            notes: fd.get("notes"),
            capacity: fd.get("capacity") || "",
            color: fd.get("color") || "",
            grade: fd.get("grade") || "Grado A",
            status: fd.get("status") || "Disponible",
            cost: cost,
            ship: ship,
            extraCost: extraCost,
            shipStatus: shipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
            date: new Date().toISOString(),
          };

          // REGISTRAR COMPRA EN MOVIMIENTOS RECIENTES (CAJA)
          if (typeof state.movs !== "undefined") {
            const gAmt = totalGasto > 0 ? totalGasto : cost;
            window.NexoLedger.recordMove({ type: "gasto", eventType: "compra_inv", cat: "Compra Equipo", module: "phones", desc: "Compra equipo: " + item.model, amt: gAmt, acc: moneda, itemId: item.id, itemType: "phone", imei: item.imei || "", isNewProduct: true });
          }

          state.phones.push(item);
          closeModal();
          await saveAll();
          showToast("Equipo registrado y dinero descontado de caja", true);
        };
      };

      window.editAcc = (id) => {
        const a = state.acc.find((x) => x.id === id);
        if (!a) return;

        openModal(`${modalHeader("Editar accesorio")}
    <form id="fAcc" class="form-grid">
      <div class="field full"><label>Nombre</label><input class="input" name="name" required value="${(esc(a.name)) ?? ''}"></div>
     <div class="field full"><label>Cantidad en stock</label><input class="input" name="qty" type="text" inputmode="numeric" required value="${(esc(a.qty)) ?? ''}"></div>
      <div class="field"><label>Costo unitario (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required value="${(esc(a.cost)) ?? ''}"></div>
     <div class="field"><label>Costo envío total (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="${(esc(a.ship || 0)) ?? ''}"></div>
      <div class="field">
  <label>Estado del Envío</label>
  <select class="input" name="shipStatus">
    <option value="pagado" ${a.shipStatus === "pendiente" ? "" : "selected"}>Pagado</option>
    <option value="pendiente" ${a.shipStatus === "pendiente" ? "selected" : ""}>Por cancelar</option>
  </select>
</div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance" ${a.payMethod === "Binance" ? "selected" : ""}>Tarjeta Binance</option>
          <option value="Zinli" ${a.payMethod === "Zinli" ? "selected" : ""}>Tarjeta Zinli</option>
          <option value="Efectivo" ${a.payMethod === "Efectivo" ? "selected" : ""}>Efectivo Físico</option>
        <option value="Pago Móvil" ${a.payMethod === "Pago Móvil" ? "selected" : ""}>Pago Móvil (Bs)</option><option value="Transferencia Bs" ${a.payMethod === "Transferencia Bs" ? "selected" : ""}>Transferencia (Bs)</option><option value="Bs Efectivo" ${a.payMethod === "Bs Efectivo" ? "selected" : ""}>Bs Efectivo</option></select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt" ${a.payCurrency === "usdt" ? "selected" : ""}>USDT</option>
          <option value="usd" ${a.payCurrency === "usd" ? "selected" : ""}>USD ($)</option>
          <option value="zinli" ${a.payCurrency === "zinli" ? "selected" : ""}>Zinli</option>
          <option value="cop" ${a.payCurrency === "cop" ? "selected" : ""}>COP (Pesos)</option>
        <option value="mercantil" ${a.payCurrency === "mercantil" ? "selected" : ""}>Mercantil (Bs)</option><option value="bdv" ${a.payCurrency === "bdv" ? "selected" : ""}>BDV (Bs)</option><option value="bs_cash" ${a.payCurrency === "bs_cash" ? "selected" : ""}>Bs Efectivo</option></select>
      </div>
      <div class="field full"><label>Precio venta unitario (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required value="${(esc(a.price)) ?? ''}"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar cambios</button></div>
    </form>`);

        $("#fAcc").onsubmit = async (e) => {
          e.preventDefault();
          pushUndo("Editar accesorio " + a.name);
          const fd = new FormData(e.target);

          // Calcular diferencias para devolver o quitar saldo si cambian costos/cantidades
          // Evaluar el dinero que realmente salió de la caja anteriormente
          const qtyAnterior = parseNum(a.qty);
          const costoAnterior = parseNum(a.cost);
          const envioAnteriorPagado =
            a.shipStatus === "pendiente" ? 0 : parseNum(a.ship);
          const costoAnteriorTotal =
            costoAnterior * qtyAnterior + envioAnteriorPagado;

          const nuevaQty = parseNum(fd.get("qty"));
          const nuevoCostoUnitario = parseNum(fd.get("cost"));
          const nuevoEnvio = parseNum(fd.get("ship"));
          const nuevoShipStatus = fd.get("shipStatus") || "pagado";

          // Evaluar el dinero que debe salir de la caja con los nuevos datos
          const nuevoEnvioPagado =
            nuevoShipStatus === "pendiente" ? 0 : nuevoEnvio;
          const nuevoCostoTotal =
            nuevoCostoUnitario * nuevaQty + nuevoEnvioPagado;

          const diferencia = nuevoCostoTotal - costoAnteriorTotal;
          const moneda = fd.get("payCurrency");

          if (
            diferencia !== 0 &&
            typeof state.wallet !== "undefined" &&
            state.wallet &&
            state.wallet[moneda] !== undefined
          ) {
            const natDif = -window.NexoLedger.usdToNative(diferencia, moneda);
            window.NexoLedger.applyNativeDelta(moneda, natDif);
            window.NexoLedger.recordMove({ type: diferencia > 0 ? "gasto" : "ingreso", eventType: "ajuste_costo", cat: "Ajuste Accesorio", module: "acc", desc: "Ajuste costo accesorio: " + a.name, amt: Math.abs(diferencia), nativeAmt: natDif, acc: moneda, itemId: a.id, itemType: "acc" });
          }

          Object.assign(a, {
            name: fd.get("name"),
            qty: nuevaQty,
            cost: nuevoCostoUnitario,
            ship: nuevoEnvio,
            shipStatus: nuevoShipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
          });

          closeModal();
          await saveAll();
          showToast("Accesorio actualizado y saldo ajustado", true);
        };
      };
      window.newAcc = () => {
        openModal(`${modalHeader("Nuevo accesorio")}
    <form id="fAcc" class="form-grid">
      <div class="field full"><label>Nombre</label><input class="input" name="name" required placeholder="Funda iPhone 13" autofocus></div>
      <div class="field full"><label>Cantidad en stock</label><input class="input" name="qty" type="text" inputmode="numeric" required placeholder="10"></div>
      <div class="field"><label>Costo unitario (USD)</label><input class="input" name="cost" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="field"><label>Costo envío total (USD)</label><input class="input" name="ship" type="text" inputmode="decimal" value="0.00"></div>
      <div class="field">
  <label>Estado del Envío</label>
  <select class="input" name="shipStatus">
    <option value="pagado">Pagado</option>
    <option value="pendiente">Por cancelar</option>
  </select>
</div>
      <div class="field"><label>Método de pago</label>
        <select class="input" name="payMethod">
          <option value="Binance">Tarjeta Binance</option>
          <option value="Zinli">Tarjeta Zinli</option>
          <option value="Efectivo">Efectivo Físico</option>
        <option value="Pago Móvil">Pago Móvil (Bs)</option><option value="Transferencia Bs">Transferencia (Bs)</option><option value="Bs Efectivo">Bs Efectivo</option></select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt">USDT</option>
          <option value="usd">USD ($)</option>
          <option value="zinli">Zinli</option>
          <option value="cop">COP (Pesos)</option>
        <option value="mercantil">Mercantil (Bs)</option><option value="bdv">BDV (Bs)</option><option value="bs_cash">Bs Efectivo</option></select>
      </div>
      <div class="field full"><label>Precio venta unitario (USD)</label><input class="input" name="price" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Guardar accesorio</button></div>
    </form>`);

        $("#fAcc").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const qty = parseNum(fd.get("qty"));
          const cost = parseNum(fd.get("cost"));
          const ship = parseNum(fd.get("ship"));
          const shipStatus = fd.get("shipStatus") || "pagado";

          // Si el envío está pendiente, no sale ese dinero de la caja
          const envioPagado = shipStatus === "pendiente" ? 0 : ship;
          const totalGasto = cost * qty + envioPagado;
          const moneda = fd.get("payCurrency");

          pushUndo("Agregar accesorio " + fd.get("name"));

          if (
            typeof state.wallet !== "undefined" &&
            state.wallet &&
            state.wallet[moneda] !== undefined
          ) {
            window.NexoLedger.applyNativeDelta(moneda, -window.NexoLedger.usdToNative(totalGasto, moneda));
          }

          const item = {
            id: typeof uid === "function" ? uid() : Date.now().toString(),
            name: fd.get("name"),
            qty: qty,
            cost: cost,
            ship: ship,
            shipStatus: shipStatus,
            payMethod: fd.get("payMethod"),
            payCurrency: moneda,
            price: parseNum(fd.get("price")),
            date: new Date().toISOString(),
          };

          // REGISTRAR COMPRA EN MOVIMIENTOS RECIENTES (CAJA)
          if (typeof state.movs !== "undefined") {
            window.NexoLedger.recordMove({ type: "gasto", eventType: "compra_inv", cat: "Compra Accesorio", module: "acc", desc: "Compra accesorio: " + item.name + " (x" + item.qty + ")", amt: totalGasto > 0 ? totalGasto : cost * qty, acc: moneda, itemId: item.id, itemType: "acc", isNewProduct: true });
          }

          state.acc.push(item);
          closeModal();
          await saveAll();
          showToast("Accesorio registrado y dinero descontado", true);
        };
      };

      window.prepSell = (type, id) => {
        const item =
          type === "phone"
            ? state.phones.find((x) => x.id === id)
            : state.acc.find((x) => x.id === id);
        if (!item) return;
        if (type === "acc" && item.qty <= 0) {
          showToast("Sin stock disponible");
          return;
        }
        state.pendingSale = { type, id };

        const isAcc = type === "acc";
        const maxQty = isAcc ? item.qty : 1;

        openModal(`${modalHeader("Confirmar venta")}
    <div style="padding:12px;background:var(--surface-2);border-radius:10px;margin-bottom:16px">
      <div style="font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.04em;font-weight:600">Producto</div>
      <div style="font-size:15px;font-weight:600;margin-top:2px">${esc(item.model || item.name)}</div>
      ${type === "phone" ? `<div style="font-size:12px;color:var(--muted);margin-top:2px">IMEI: ${esc(item.imei)}</div>` : ""}
    </div>
    <form id="fSell" class="form-grid">
      <div class="field full"><label>Nombre del cliente</label><input class="input" name="client" required placeholder="Juan Pérez" autofocus></div>
      <div class="field full">
        <label>WhatsApp del cliente</label>
        <input class="input" name="phone" type="tel" required placeholder="0412-1234567">
        <small style="font-size:11px;color:var(--faint);margin-top:4px;display:block">
          Puedes escribirlo como 0412-1234567, 4121234567 o +58412…
        </small>
      </div>
      ${
        isAcc
          ? `
      <div class="field">
        <label>Cantidad (Stock: ${maxQty})</label>
        <input class="input" name="qty" id="sellQty" type="number" min="1" max="${maxQty}" value="1" required>
      </div>
      <div class="field"><label>Precio unitario / final (USD)</label><input class="input" name="price" id="sellPrice" type="text" inputmode="decimal" required value="${(esc(item.price)) ?? ''}"></div>
      `
          : `
      <div class="field full"><label>Precio final (USD)</label><input class="input" name="price" id="sellPrice" type="text" inputmode="decimal" required value="${(esc(item.price)) ?? ''}"></div>
      `
      }

      <div class="field full">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
          <label style="margin-bottom:0">Método de pago / Cuenta</label>
          <label style="display:flex;align-items:center;gap:6px;font-size:12px;cursor:pointer;font-weight:600;color:var(--accent)">
            <input type="checkbox" id="mixedToggle" style="width:16px;height:16px;accent-color:var(--accent)"> Dividir pago en 2 cuentas
          </label>
        </div>
        
        <div id="singleAccountWrap">
          <select class="input" name="account" id="sellAccount" onchange="handleSellAccountChange()">
            <option value="usd">Efectivo USD</option>
            <option value="usdt">USDT</option>
            <option value="zinli">Zinli</option>
            <option value="cop">Efectivo COP</option>
            <option value="mercantil">Mercantil Bs</option>
            <option value="bdv">Bco Venezuela Bs</option>
            <option value="bs_cash">Efectivo Bs</option>
          </select>
        </div>

        <div id="mixedAccountsWrap" style="display:none;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:12px;margin-top:8px">
          <div style="font-size:12px;font-weight:600;color:var(--muted);margin-bottom:8px">Divide el cobro total en dos cuentas:</div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
            <div>
              <label style="font-size:10.5px">Cuenta 1</label>
              <select class="input" name="acc1" id="mixAcc1" style="height:38px" onchange="calcMixedTotals()">
                <option value="usd">Efectivo USD</option>
                <option value="usdt">USDT</option>
                <option value="zinli">Zinli</option>
                <option value="cop">Efectivo COP</option>
                <option value="mercantil">Mercantil Bs</option>
                <option value="bdv">Bco Venezuela Bs</option>
                <option value="bs_cash">Efectivo Bs</option>
              </select>
            </div>
            <div>
              <label style="font-size:10.5px">Monto Parte 1 (USD)</label>
              <input class="input" name="amt1" id="mixAmt1" type="text" inputmode="decimal" value="0.00" style="height:38px" oninput="calcMixedTotals()">
            </div>
          </div>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px">
            <div>
              <label style="font-size:10.5px">Cuenta 2</label>
              <select class="input" name="acc2" id="mixAcc2" style="height:38px" onchange="calcMixedTotals()">
                <option value="mercantil" selected>Mercantil Bs</option>
                <option value="usd">Efectivo USD</option>
                <option value="usdt">USDT</option>
                <option value="zinli">Zinli</option>
                <option value="cop">Efectivo COP</option>
                <option value="bdv">Bco Venezuela Bs</option>
                <option value="bs_cash">Efectivo Bs</option>
              </select>
            </div>
            <div>
              <label style="font-size:10.5px">Monto Parte 2 (USD)</label>
              <input class="input" name="amt2" id="mixAmt2" type="text" inputmode="decimal" value="0.00" style="height:38px" oninput="calcMixedTotals()">
            </div>
          </div>
          <div id="mixedRatesInfo" style="font-size:11px;color:var(--muted);margin-top:8px;line-height:1.4"></div>
        </div>

        <div id="bsRateWrap" style="display:none;margin-top:8px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px">
          <label style="font-size:11px;color:var(--muted);text-transform:uppercase;font-weight:600">Liquidar Bolívares a:</label>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:6px">
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;cursor:pointer">
              <input type="radio" name="bsRateType" value="bcv" checked onchange="updateBsCalculations()"> Tasa BCV (${fNum(state.wallet.rateBcv || 0)} Bs)
            </label>
            <label style="display:flex;align-items:center;gap:6px;font-size:13px;font-weight:500;cursor:pointer">
              <input type="radio" name="bsRateType" value="p2p" onchange="updateBsCalculations()"> Tasa Binance P2P (${fNum(state.wallet.rateP2P || 0)} Bs)
            </label>
          </div>
          <div id="bsExactOutput" style="font-size:13.5px;font-weight:700;color:var(--green);margin-top:6px"></div>
        </div>
        ${type === "phone" ? renderTradeInFormSection() + renderComboSelector(item) : ""}
        <div id="sellFeeWrap" style="margin-top:8px;background:var(--surface-2);border:1px solid var(--border);border-radius:var(--radius-sm);padding:10px">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px">
            <label style="font-size:11px;color:var(--muted);text-transform:uppercase;font-weight:600;margin:0">Comisión de pasarela (opcional)</label>
            <span id="sellFeePreview" style="font-size:11px;font-weight:700;color:var(--amber)"></span>
          </div>
          <div style="display:grid;grid-template-columns:1.4fr .8fr .8fr;gap:6px">
            <select class="input" name="feePreset" id="sellFeePreset" style="height:34px;font-size:12px" onchange="applySellFeePreset()">
              <option value="none">Sin comisión</option>
              <option value="zinli">Zinli</option>
              <option value="binance">Binance P2P / Pay</option>
              <option value="paypal">PayPal</option>
              <option value="custom">Otra pasarela</option>
            </select>
            <input class="input" name="feePct" id="sellFeePct" type="number" step="0.01" min="0" max="95" value="0" placeholder="%" style="height:34px;font-size:12px" oninput="updateSellFeePreview()">
            <input class="input" name="feeFixed" id="sellFeeFixed" type="number" step="0.01" min="0" value="0" placeholder="Fija $" style="height:34px;font-size:12px" oninput="updateSellFeePreview()">
          </div>
        </div>
        <div id="sellGapBadgeWrap"></div>
      </div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn green">${icon("message", 15)} Vender y enviar recibo</button></div>
    </form>`);
        window.applySellFeePreset = () => {
          const k = $("#sellFeePreset")?.value || "none";
          const fees = window.getGatewayFees ? window.getGatewayFees() : {};
          const p = k === "none" ? { pct: 0, fixed: 0 } : (fees[k] || { pct: 0, fixed: 0 });
          if ($("#sellFeePct")) $("#sellFeePct").value = p.pct;
          if ($("#sellFeeFixed")) $("#sellFeeFixed").value = p.fixed;
          updateSellFeePreview();
        };
        window.updateSellFeePreview = () => {
          const el = $("#sellFeePreview"); if (!el) return;
          const tiActive = $("#tradeInToggle")?.checked;
          const tiVal = tiActive ? parseNum($('input[name="tiValue"]')?.value) : 0;
          const base = Math.max(0, parseNum($("#sellPrice")?.value || item.price) - tiVal);
          const pct = Math.min(95, Math.max(0, Number($("#sellFeePct")?.value) || 0));
          const fix = Math.max(0, Number($("#sellFeeFixed")?.value) || 0);
          const fee = (pct > 0 || fix > 0) ? Number((base * (pct / 100) + fix).toFixed(2)) : 0;
          el.textContent = fee > 0 ? `−${fMoney(fee)} · Neto ${fMoney(Math.max(0, base - fee))}` : "";
        };
        window.handleSellAccountChange = () => {
          const accVal = $("#sellAccount").value;
          const isBs = ["mercantil", "bdv", "bs_cash"].includes(accVal);
          const bsWrap = $("#bsRateWrap");
          bsWrap.style.display = isBs ? "block" : "none";
          const presetEl = $("#sellFeePreset");
          if (presetEl && presetEl.value === "none") {
            if (accVal === "zinli") { presetEl.value = "zinli"; applySellFeePreset(); }
          } else updateSellFeePreview();
          updateBsCalculations();
        };

        window.updateBsCalculations = () => {
          const tiActive = $("#tradeInToggle")?.checked;
          const tiValue = tiActive ? parseNum($('input[name="tiValue"]')?.value) : 0;
          const priceVal = parseNum($("#sellPrice")?.value || item.price) - tiValue;
          const accVal = $("#sellAccount")?.value || "usd";
          const rateType =
            document.querySelector('input[name="bsRateType"]:checked')?.value ||
            "bcv";
          const rateVal =
            rateType === "bcv" ? state.wallet.rateBcv || 0 : state.wallet.rateP2P || 0;
          const totalBs = priceVal * rateVal;
          const outEl = $("#bsExactOutput");
          if (outEl) {
            outEl.textContent = `Monto exacto a transferir: ${fNum(totalBs)} Bs (Tasa: ${fNum(rateVal)})`;
          }
          const badgeWrap = $("#sellGapBadgeWrap");
          if (badgeWrap) {
            const itemCost = Number(item.cost) || 0;
            badgeWrap.innerHTML = typeof renderSellGapAlert === "function"
              ? renderSellGapAlert(priceVal, itemCost, accVal, rateType)
              : "";
          }
        };

        window.calcMixedTotals = () => {
          const total = parseNum($("#sellPrice")?.value || item.price);
          const a1 = parseNum($("#mixAmt1")?.value || 0);
          const rem = Math.max(0, total - a1);
          if ($("#mixAmt2") && document.activeElement !== $("#mixAmt2")) {
            $("#mixAmt2").value = rem.toFixed(2);
          }

          const acc1 = $("#mixAcc1").value;
          const acc2 = $("#mixAcc2").value;
          const a2 = rem;

          let infoText = "";
          const p2pRate = state.wallet.rateP2P || 1;
          const copRate = state.wallet.rate || 1;

          const getAmtInfo = (acc, amt) => {
        if (["mercantil", "bdv", "bs_cash"].includes(state.acc)) {
          return `<br>• Parte ${state.acc.toUpperCase()}: <b>${fNum(amt * p2pRate)} Bs</b> (P2P)`;
        } else if (state.acc === "cop") {
          return `<br>• Parte COP: <b>${fNum(amt * copRate)} COP</b>`;
        }
        return "";
      };

          infoText = getAmtInfo(acc1, a1) + getAmtInfo(acc2, a2);
          const infoEl = $("#mixedRatesInfo");
          if (infoEl) infoEl.innerHTML = infoText ? "<b>Conversión aproximada:</b>" + infoText : "";
        };

        $("#sellPrice")?.addEventListener("input", () => {
          updateBsCalculations();
          if ($("#mixedToggle").checked) calcMixedTotals();
        });

        $("#mixedToggle")?.addEventListener("change", (e) => {
          const isMixed = e.target.checked;
          $("#singleAccountWrap").style.display = isMixed ? "none" : "block";
          $("#mixedAccountsWrap").style.display = isMixed ? "block" : "none";
          $("#bsRateWrap").style.display = "none";
          if (isMixed) {
            const total = parseNum($("#sellPrice")?.value || item.price);
            $("#mixAmt1").value = (total / 2).toFixed(2);
            $("#mixAmt2").value = (total / 2).toFixed(2);
          } else {
            handleSellAccountChange();
          }
        });

        handleSellAccountChange();
        if (type === "phone") {
          initTradeInListeners(
            () => $("#sellPrice").value,
            (newNet) => {
              // Update BS calculations with new net if needed
              updateBsCalculations();
            }
          );
          initComboListeners(
            () => $("#sellPrice").value,
            (extra) => {
              updateBsCalculations();
            }
          );
        }
        $("#fSell").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const client = fd.get("client");
          const phone = fd.get("phone");
          const rawPrice = parseNum(fd.get("price"));
          const isMixed = $("#mixedToggle")?.checked;
          const isTiActive = fd.get("tradeInActive") === "on";
          const tiValue = isTiActive ? parseNum(fd.get("tiValue")) : 0;
          const price = isTiActive ? Math.max(0, rawPrice - tiValue) : rawPrice;

          

          if (isMixed) {
            const acc1 = fd.get("acc1");
            const amt1 = parseNum(fd.get("amt1"));
            const acc2 = fd.get("acc2");
            const amt2 = parseNum(fd.get("amt2"));
            if (Math.abs(amt1 + amt2 - price) > 0.05) {
              showToast("La suma de las partes debe ser igual al precio final");
              return;
            }
            if (acc1 === acc2) {
              showToast("Elige dos cuentas distintas para pago mixto");
              return;
            }
          }

          let qtySold = 1;
          if (isAcc) {
            qtySold = parseInt(fd.get("qty") || 1);
            if (qtySold > item.qty) {
              showToast("La cantidad no puede superar el stock disponible");
              return;
            }
          }

          pushUndo("Venta · " + (item.model || item.name));
          const saleId = uid(); let saleItemStr = "";
          const tiData = await processTradeInTransaction({ soldItem: item, fd, netPaidUsd: price });
          const comboAccs = type === "phone" ? await commitComboSale({ soldPhoneItem: item, fd, saleId }) : [];
          const comboTotalSell = comboAccs.reduce((s, a) => s + (Number(a.sell) || 0), 0);
          const comboStr = comboAccs.length > 0 ? comboAccs.map(a => a.isGift ? `\n🎁 Incluye de regalo: *${a.name}*` : `\n➕ Incluye: *${a.name}* (${Number(a.sell).toFixed(2)})`).join("") : "";
          const comboMovTag = comboAccs.length > 0 ? " + " + comboAccs.map(a => a.isGift ? `${a.name} (Regalo)` : `${a.name} (${Number(a.sell).toFixed(2)})`).join(" + ") : "";

          if (type === "phone") {
            state.hist.push({ id: saleId,
              type: "phone",
              name: item.model,
              imei: item.imei,
              client,
              clientPhone: phone,
              cost: item.cost,
              ship: item.ship,
              shipStatus: item.shipStatus,
              sell: type === "phone" ? Math.max(0, price - comboTotalSell) : price,
              isMixed,
              account: isMixed ? "mixed" : fd.get("account"),
              account1: isMixed ? fd.get("acc1") : null,
              amount1: isMixed ? parseNum(fd.get("amt1")) : null,
              account2: isMixed ? fd.get("acc2") : null,
              amount2: isMixed ? parseNum(fd.get("amt2")) : null,
              bsRateType: !isMixed ? fd.get("bsRateType") : null,
              rate: !isMixed && fd.get("account") === "cop" ? state.wallet.rate : 1,
              date: new Date().toISOString(),
              snapshot: JSON.parse(JSON.stringify(item)),
              origIndex: state.phones.findIndex((x) => String(x.id) === String(item.id)),
              comboAccs,
              ...tiData
            });
            saleItemStr = `📱 *${item.model}* ${tiData ? `\n♻️ Recibe: *${tiData.tradeInModel}* ($${tiData.tradeInCredit})` : ""}${comboStr}`;
            state.phones = state.phones.filter((x) => x.id !== item.id);
          } else {
            state.hist.push({ id: saleId,
              type: "acc",
              name: item.name,
              imei: "N/A",
              client,
              clientPhone: phone,
              cost: item.cost,
              ship: item.ship,
              shipStatus: item.shipStatus,
              qtySold,
              sell: price,
              isMixed,
              account: isMixed ? "mixed" : fd.get("account"),
              account1: isMixed ? fd.get("acc1") : null,
              amount1: isMixed ? parseNum(fd.get("amt1")) : null,
              account2: isMixed ? fd.get("acc2") : null,
              amount2: isMixed ? parseNum(fd.get("amt2")) : null,
              bsRateType: !isMixed ? fd.get("bsRateType") : null,
              rate: !isMixed && fd.get("account") === "cop" ? state.wallet.rate : 1,
              date: new Date().toISOString(),
              snapshot: JSON.parse(JSON.stringify(item)),
            });
            saleItemStr = `🔌 *${item.name}* (x${qtySold})`;
            item.qty -= qtySold;
          }

          const processCredit = (accKey, usdAmount, bsRateChoice) => {
            const nat = window.NexoLedger.usdToNative(usdAmount, accKey, undefined, bsRateChoice || "p2p");
            window.NexoLedger.applyNativeDelta(accKey, nat);
            const rTag = window.NexoLedger.isBsAcc(accKey) ? ` @ ${(bsRateChoice || "p2p").toUpperCase()}` : "";
            window.NexoLedger.recordMove({
              type: "ingreso", eventType: "venta", cat: "Venta", module: "sales", saleId,
              desc: `Venta ${item.model || item.name}${comboMovTag} (${accKey.toUpperCase()}${rTag})`,
              amt: usdAmount, acc: accKey, nativeAmt: nat, bsRateType: window.NexoLedger.isBsAcc(accKey) ? (bsRateChoice || "p2p") : null,
              itemId: item.id, itemType: item.model ? "phone" : "acc", imei: item.imei || ""
            });
          };

          if (isMixed) {
            const acc1 = fd.get("acc1");
            const amt1 = parseNum(fd.get("amt1"));
            const acc2 = fd.get("acc2");
            const amt2 = parseNum(fd.get("amt2"));
            if (amt1 > 0) processCredit(acc1, amt1, "bcv");
            if (amt2 > 0) processCredit(acc2, amt2, "bcv");
          } else {
            const account = fd.get("account");
            const bsRateType = fd.get("bsRateType");
            processCredit(account, price, bsRateType);
          }

          closeModal();
          await saveAll();
          showToast("Venta registrada · " + (item.model || item.name), true);

          const waNumber = normalizePhoneForWA(phone);
          const msg = (state.settings.waTemplate || "")
            .replace(/{cliente}/g, client)
            .replace(/{producto}/g, saleItemStr)
            .replace(/{precio}/g, price.toFixed(2))
            .replace(/{fecha}/g, fmtDate(new Date()));
          window.open(
            `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`,
            "_blank",
          );
        };
      };

      window.newWalletMove = () => {
        const opts = [["usd","Efectivo USD ($)"],["usdt","USDT (Binance)"],["zinli","Zinli ($)"],["mercantil","Mercantil (Bs)"],["bdv","Bco. Venezuela (Bs)"],["bs_cash","Bs Efectivo"],["cop","Efectivo COP"]];
        openModal(modalHeader("Movimiento de caja") + '<form id="fWallet" class="form-grid">'
          + '<div class="field full"><label>Tipo de movimiento</label><select class="input" name="type"><option value="add">Ingreso extra</option><option value="sub">Gasto operativo</option></select></div>'
          + '<div class="field full"><label>Descripción</label><input class="input" name="desc" required placeholder="Pasajes, publicidad, etc."></div>'
          + '<div class="field"><label>Cuenta</label><select class="input" id="wmA" name="account">' + opts.map(([k,l]) => '<option value="'+k+'">'+l+'</option>').join("") + '</select></div>'
          + '<div class="field"><label id="wmL">Monto (USD)</label><input class="input" id="wmM" name="amount" type="text" inputmode="decimal" required placeholder="0.00"><div id="wmH" style="font-size:11px;color:var(--muted);margin-top:4px"></div></div>'
          + '<div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Registrar</button></div></form>');
        const ae = $("#wmA"), me = $("#wmM"), le = $("#wmL"), he = $("#wmH");
        const u = { usd:"USD", usdt:"USDT", zinli:"USD", mercantil:"Bs", bdv:"Bs", bs_cash:"Bs", cop:"COP" };
        const upd = () => {
          const acc = ae.value, v = parseNum(me.value), un = u[acc] || acc, eq = Math.abs(window.NexoLedger.nativeToUsd(v, acc));
          le.textContent = "Monto (" + un + ")";
          he.textContent = "Disp: " + (Number(state.wallet?.[acc]) || 0).toFixed(acc==="cop"?0:2) + " " + un + (v>0 && acc!=="usd" && acc!=="usdt" ? " · ≈ $" + eq.toFixed(2) + " USDT" : "");
        };
        ae.onchange = upd; me.oninput = upd; upd();
        $("#fWallet").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target), t = fd.get("type"), desc = String(fd.get("desc")||"").trim(), acc = fd.get("account"), amt = parseNum(fd.get("amount"));
          if (!(amt > 0)) return showToast("Monto inválido", false);
          if ((window.NexoLedger.isBsAcc(acc) || acc === "cop") && !(window.NexoLedger.rateForAcc(acc) > 0)) return showToast("Falta tasa de " + acc.toUpperCase(), false);
          pushUndo((t === "sub" ? "Gasto · " : "Ingreso · ") + desc);
          const nat = t === "sub" ? -amt : amt, eq = Math.abs(window.NexoLedger.nativeToUsd(amt, acc));
          window.NexoLedger.applyNativeDelta(acc, nat);
          window.NexoLedger.recordMove({ type: t==="sub"?"gasto":"ingreso", eventType: t==="sub"?"gasto_op":"ingreso_manual", cat: t==="sub"?"Gasto Operativo":"Ingreso Manual", module:"wallet", desc, amt:eq, nativeAmt:nat, usdEquiv:eq, acc });
          closeModal(); await saveAll(); window.render?.();
          if (document.getElementById("nexoStmtModal")) window.renderLedgerStatement?.();
          showToast("Movimiento registrado", true);
        };
      };
      function accountOptions(selected, exclude) {
        return Object.entries(ACCOUNTS)
          .map(
            ([k, v]) =>
              `<option value="${(k) ?? ''}" ${k === selected ? "selected" : ""} ${k === exclude ? "disabled" : ""}>${v.label}</option>`,
          )
          .join("");
      }
      window.newTransfer = (fromPreset, toPreset) => {
        const from = fromPreset || "usd";
        const to = toPreset || "usdt";

        openModal(`${modalHeader("Transferir entre cuentas")}
    <form id="fTransfer">
      <div class="swap-wrap">
        <div class="field" style="margin-bottom:0">
          <label>Desde</label>
          <select class="input" name="from" id="fromAcc">${accountOptions(from)}</select>
        </div>
        <button type="button" class="swap-mid" id="swapBtn" title="Intercambiar">${icon("swapH", 16, 2.2)}</button>
        <div class="field" style="margin-bottom:0">
          <label>Hacia</label>
          <select class="input" name="to" id="toAcc">${accountOptions(to)}</select>
        </div>
      </div>

      <div class="field" style="margin-top:14px">
        <label>Monto a transferir</label>
        <input class="input" name="amount" id="tAmount" type="number" step="0.01" min="0" required placeholder="0.00" autofocus>
        <div id="availInfo" style="font-size:11.5px;color:var(--muted);margin-top:6px"></div>
      </div>

      <div class="convert-box" id="convertBox">
        <div class="lbl">Recibirás</div>
        <div class="out" id="convOut">$0.00</div>
        <div class="rate" id="convRate">—</div>
      </div>

      <div class="modal-foot">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn primary" id="transferSubmit">${icon("swap", 15)} Transferir</button>
      </div>
    </form>`);

        const refresh = () => {
          const fromK = $("#fromAcc").value;
          const toK = $("#toAcc").value;
          const amt = +$("#tAmount").value || 0;
          const r = calcConvert(fromK, toK, amt);
          const outTxt =
            toK === "cop" ? fMoney(r.out, "$") + " COP" : fMoney(r.out);
          $("#convOut").textContent = outTxt;
          $("#convRate").textContent = r.rateLabel || "—";
          const box = $("#convertBox");
          const btn = $("#transferSubmit");
          if (r.isP2P) {
            box.classList.add("p2p");
            btn.className = "btn";
            btn.style.background = "var(--purple)";
            btn.style.color = "#fff";
            btn.innerHTML = `${icon("zap", 15)} Transferir P2P`;
          } else {
            box.classList.remove("p2p");
            btn.className = "btn primary";
            btn.style.background = "";
            btn.style.color = "";
            btn.innerHTML = `${icon("swap", 15)} Transferir`;
          }
          const avail = state.wallet[fromK] || 0;
          const suf = fromK === "cop" ? " COP" : " USD";
          $("#availInfo").innerHTML =
            `Disponible: <b style="color:var(--text)">${fMoney(avail, "$")}${suf}</b>` +
            (amt > avail
              ? ` · <span style="color:var(--red)">Saldo insuficiente</span>`
              : "");
        };

        $("#fromAcc").onchange = refresh;
        $("#toAcc").onchange = refresh;
        $("#tAmount").oninput = refresh;
        $("#swapBtn").onclick = () => {
          const a = $("#fromAcc").value,
            b = $("#toAcc").value;
          $("#fromAcc").value = b;
          $("#toAcc").value = a;
          refresh();
        };
        refresh();

        $("#fTransfer").onsubmit = async (e) => {
          e.preventDefault();
          const fromK = $("#fromAcc").value;
          const toK = $("#toAcc").value;
          const amt = +$("#tAmount").value;
          if (fromK === toK) {
            showToast("Elige cuentas diferentes");
            return;
          }
          if (!amt || amt <= 0) {
            showToast("Monto inválido");
            return;
          }
          if (amt > (state.wallet[fromK] || 0)) {
            showToast("Saldo insuficiente en " + ACCOUNTS[fromK].label);
            return;
          }
          const r = calcConvert(fromK, toK, amt);
          const isP2P = r.isP2P;
          pushUndo(
            `Transferir ${ACCOUNTS[fromK].label} → ${ACCOUNTS[toK].label}`,
          );
          window.NexoLedger.applyNativeDelta(fromK, -amt);
          const balTo = window.NexoLedger.applyNativeDelta(toK, r.out);
          window.NexoLedger.recordMove({ type: "transfer", eventType: fromK === toK ? "transferencia" : "cambio_divisa", from: fromK, to: toK, amt, amtIn: r.out, acc: fromK, balanceAfterTo: balTo, module: "wallet", desc: `${ACCOUNTS[fromK].label} → ${ACCOUNTS[toK].label}` });
          closeModal();
          await saveAll();
          const outTxt =
            toK === "cop" ? fMoney(r.out, "$") + " COP" : fMoney(r.out);
          showToast(`${isP2P ? "P2P · " : ""}${fMoney(amt)} → ${outTxt}`, true);
        };
      };

      window.modStock = async (id, delta) => {
        const a = state.acc.find((x) => x.id === id);
        if (!a) return;
        if (a.qty + delta < 0) return;

        pushUndo("Stock · " + a.name);

        // 1. Aplicar el cambio a la cantidad del inventario
        a.qty += delta;

        // 2. Ajuste de dinero en caja según la moneda seleccionada
        const moneda = a.payCurrency || "usd";
        const costoUnidad = parseNum(a.cost);

        if (
          costoUnidad > 0 &&
          typeof state.wallet !== "undefined" &&
          state.wallet &&
          state.wallet[moneda] !== undefined
        ) {
          const natSt = (delta > 0 ? -1 : 1) * window.NexoLedger.usdToNative(costoUnidad * Math.abs(delta), moneda);
          window.NexoLedger.applyNativeDelta(moneda, natSt);
        }

        // 3. Registrar en Movimientos Recientes guardando la cantidad modificada (qtyChange)
        if (costoUnidad > 0 && typeof state.movs !== "undefined") {
          window.NexoLedger.recordMove({
            type: delta > 0 ? "gasto" : "ingreso",
            eventType: "ajuste_stock",
            cat: "Ajuste Stock",
            module: "acc",
            desc: "Ajuste stock " + (delta > 0 ? "+" : "") + delta + ": " + a.name,
            amt: costoUnidad * Math.abs(delta),
            acc: moneda,
            itemId: a.id,
            itemType: "acc",
            qtyChange: delta
          });
        }

        await saveAll();
        if (typeof renderAll === "function") renderAll();
        else {
          if (typeof renderAcc === "function") renderAcc();
          if (typeof renderWallet === "function") renderWallet();
        }

        showToast(
          delta > 0
            ? "Stock aumentado y costo descontado"
            : "Stock reducido y dinero devuelto a caja",
          true,
        );
      };
      window.payShip = (type, id) => {
        const isPhone = type === "phone";
        const item = isPhone
          ? state.phones.find((x) => x.id === id)
          : state.acc.find((x) => x.id === id);
        if (!item || item.shipStatus !== "pendiente") return;

        const name = item.model || item.name;
        const shipCost = parseNum(item.ship);
        if (shipCost <= 0) return showToast("El costo de envío es $0", false);
        const moneda = item.payCurrency || "usd";

        confirmDialog({
          title: "¿Pagar envío de " + name + "?",
          text:
            "Se descontarán " +
            fMoney(shipCost) +
            " (" +
            moneda.toUpperCase() +
            ") de tu caja.",
          confirmLabel: "Sí, pagar envío",
          onConfirm: async () => {
            pushUndo("Pagar envío · " + name);

            window.NexoLedger.applyNativeDelta(moneda, -window.NexoLedger.usdToNative(shipCost, moneda));

            item.shipStatus = "pagado";

            if (typeof state.movs !== "undefined") {
              window.NexoLedger.recordMove({
                type: "gasto",
                eventType: "flete",
                cat: "Envío",
                module: isPhone ? "phones" : "acc",
                desc: "Pago envío pendiente: " + name,
                amt: shipCost,
                acc: moneda,
                itemId: item.id,
                itemType: isPhone ? "phone" : "acc",
                imei: item.imei || ""
              });
            }

            await saveAll();
            if (typeof renderAll === "function") renderAll();
            else {
              if (typeof renderPhones === "function") renderPhones();
              if (typeof renderAcc === "function") renderAcc();
              if (typeof renderWallet === "function") renderWallet();
            }
            showToast("Envío de " + name + " pagado", true);
          },
        });
      };

      window.confirmDelete = (type, id) => {
        const isPhone = type === "phone";
        const item = isPhone
          ? state.phones.find((x) => x.id === id)
          : state.acc.find((x) => x.id === id);
        if (!item) return;
        const name = item.model || item.name;

        confirmDialog({
          title: "¿Eliminar " + name + "?",
          text: "Se eliminará del inventario y el costo se reembolsará a la caja.",
          confirmLabel: "Sí, eliminar",
          onConfirm: async () => {
            pushUndo("Eliminar " + name);

            const moneda = item.payCurrency || "usd";
            let costRefunded = false, shipRefunded = false;
            const linkedMovs = (state.movs || []).filter((mv) => !mv.reversed && mv.eventType !== "reverso" && mv.type === "gasto" && mv.itemId && String(mv.itemId) === String(item.id));
            for (const mv of linkedMovs) {
              const evMv = window.NexoLedger.classifyMove(mv);
              const hasVal = Math.abs(Number(mv.nativeAmt ?? mv.amt ?? 0)) >= 0.005 && mv.acc && mv.acc !== "inventario" && mv.acc !== "none";
              if (evMv === "compra_inv") {
                window.NexoLedger.recordReversal(mv, { applyWallet: hasVal, module: isPhone ? "phones" : "acc", desc: "Reintegro por eliminación: " + name });
                if (hasVal) costRefunded = true;
              } else if (evMv === "flete" && item.shipStatus !== "pendiente") {
                window.NexoLedger.recordReversal(mv, { applyWallet: hasVal, module: isPhone ? "phones" : "acc", desc: "Reintegro envío por eliminación: " + name });
                if (hasVal) shipRefunded = true;
              }
            }
            let totalDevolver = 0;
            if (state.wallet && state.wallet[moneda] !== undefined) {
              const fbCost = costRefunded ? 0 : (isPhone ? parseNum(item.cost) : parseNum(item.cost) * parseNum(item.qty));
              const fbShip = (shipRefunded || item.shipStatus === "pendiente") ? 0 : parseNum(item.ship);
              totalDevolver = Number((fbCost + fbShip).toFixed(2));
              if (totalDevolver > 0) window.NexoLedger.applyNativeDelta(moneda, window.NexoLedger.usdToNative(totalDevolver, moneda));
            }
            if (isPhone) state.phones = state.phones.filter((x) => x.id !== id);
            else state.acc = state.acc.filter((x) => x.id !== id);
            if (totalDevolver > 0) window.NexoLedger.recordMove({ type: "ingreso", eventType: "reintegro", cat: "Reintegro", module: isPhone ? "phones" : "acc", desc: "Reintegro por eliminación: " + name, amt: totalDevolver, acc: moneda, itemId: item.id, itemType: isPhone ? "phone" : "acc", imei: item.imei || "" });

            await saveAll();
            if (typeof renderAll === "function") renderAll();
            else {
              if (typeof renderPhones === "function") renderPhones();
              if (typeof renderAcc === "function") renderAcc();
              if (typeof renderWallet === "function") renderWallet();
            }
            showToast("Eliminado y dinero devuelto a caja", true);
          },
        });
      };
      function revertSaleRecord(sale) {
  if (!sale) return;
  const childCombos = state.hist.filter(h => h.comboParentId === sale.id);
  const matchedMovs = (state.movs || []).filter(mv => !mv.reversed && mv.eventType !== "reverso" && ((mv.saleId && String(mv.saleId) === String(sale.id)) || (!mv.saleId && mv.cat === "Venta" && sale.name && String(mv.desc || "").includes(sale.name) && Math.abs(new Date(mv.date || 0) - new Date(sale.date || 0)) < 15000)));
  state.voidedSales = Array.isArray(state.voidedSales) ? state.voidedSales : [];
  state.voidedSales.push({ ...JSON.parse(JSON.stringify(sale)), voidedAt: new Date().toISOString(), childCombos });
  state.hist = state.hist.filter(h => h.id !== sale.id && h.comboParentId !== sale.id);
  if (sale.tradeInId) state.phones = state.phones.filter(x => String(x.id) !== String(sale.tradeInId));
  if (sale.type === "phone") {
    if (sale.snapshot) { if (!state.phones.some(x => String(x.id) === String(sale.snapshot.id))) { if (typeof sale.origIndex === "number" && sale.origIndex >= 0) state.phones.splice(Math.min(sale.origIndex, state.phones.length), 0, sale.snapshot); else state.phones.push(sale.snapshot); } }
    else state.phones.push({ id: uid(), model: sale.name, imei: sale.imei, bat: 100, notes: "Restaurado", cost: sale.cost, price: sale.sell, date: new Date().toISOString() });
  } else {
    const qty = sale.qtySold || 1, a = sale.snapshot?.id ? state.acc.find(x => x.id === sale.snapshot.id) : state.acc.find(x => x.name === sale.name);
    if (a) a.qty += qty; else if (sale.snapshot) state.acc.push({ ...JSON.parse(JSON.stringify(sale.snapshot)), qty });
  }
  const comboList = Array.isArray(sale.comboAccs) && sale.comboAccs.length ? sale.comboAccs : childCombos.map(c => ({ id: c.snapshot?.id || String(c.id).split("-acc-")[1], qty: c.qtySold || 1, sell: c.sell || 0 }));
  if (matchedMovs.length) {
    matchedMovs.forEach(mv => window.NexoLedger.recordReversal(mv, { desc: `Anulación venta: ${sale.name}`, module: "sales", meta: { voidedSaleId: sale.id } }));
  } else {
    const revFb = (acc, usd, bsT) => {
      if (!acc) return;
      const nat = -window.NexoLedger.usdToNative(usd, acc, undefined, bsT || "p2p");
      window.NexoLedger.applyNativeDelta(acc, nat);
      window.NexoLedger.recordMove({ type: "gasto", eventType: "reverso", cat: "Contra-asiento", module: "sales", saleId: sale.id, acc, amt: usd, nativeAmt: nat, imei: sale.imei || "", desc: `Anulación venta: ${sale.name}` });
    };
    const comboUsd = comboList.reduce((sum, ca) => sum + (Number(ca.sell) || 0), 0);
    if (sale.isMixed) { if (sale.account1 && sale.amount1) revFb(sale.account1, sale.amount1, sale.bsRateType); if (sale.account2 && sale.amount2) revFb(sale.account2, sale.amount2, sale.bsRateType); }
    else revFb(sale.account, (Number(sale.sell) || 0) + comboUsd, sale.bsRateType);
  }
  comboList.forEach(ca => { const accIt = state.acc.find(x => String(x.id) === String(ca.id)); if (accIt) accIt.qty = (Number(accIt.qty) || 0) + (Number(ca.qty) || 1); });
}
window.undoSale = (id) => {
  const sale = state.hist.find(h => h.id === id); if (!sale) return;
  confirmDialog({ title: "¿Anular esta venta?", text: "Se registrará un contra-asiento (sin borrar el historial), volverá el equipo y se descontará el dinero exacto.", confirmLabel: "Anular venta", onConfirm: async () => { pushUndo("Anular venta · " + sale.name); revertSaleRecord(sale); await saveAll(); window.render?.(); window.renderLedgerStatement?.(); showToast("Venta anulada con contra-asiento · " + sale.name, true); } });
};
window.undoMove = (id) => {
  const m = state.movs.find(x => String(x.id) === String(id)); if (!m) return;
  if (m.reversed || m.eventType === "reverso") { showToast("Este movimiento ya está revertido"); return; }
  const ev = window.NexoLedger.classifyMove(m);
  const linked = m.saleId ? state.hist.find(h => String(h.id) === String(m.saleId)) : (m.cat === "Venta" ? state.hist.find(h => String(m.desc || "").includes(h.name) && Math.abs(new Date(m.date || 0) - new Date(h.date || 0)) < 15000) : null);
  if (linked) {
    confirmDialog({ title: "¿Revertir venta completa?", text: "Se registrará un contra-asiento, regresará el equipo vendido y se actualizará el saldo.", confirmLabel: "Sí, revertir", onConfirm: async () => {
      pushUndo("Revertir venta · " + linked.name); revertSaleRecord(linked); await saveAll();
      window.render?.();
      if (document.getElementById("nexoStmtModal")) window.renderLedgerStatement?.();
      window.updateToolsBadge?.();
      showToast("Venta revertida · " + linked.name, true);
    } });
    return;
  }
  const extraTxt =
    (m.module === "receivables" || ev === "cobro_cxc" || ev === "pago_cxp") ? " Además se descontará ese abono en Cuentas por Cobrar / Pagar." :
    (ev === "apartado" || m.cat === "Apartado") ? " Además el equipo apartado volverá a Disponible." :
    (m.cat === "Envío" && m.itemId) ? " Además el envío del producto volverá a pendiente." :
    (ev === "apertura") ? " No moverá tu saldo en Billetera; solo anulará la línea base de conciliación." :
    (ev === "trade_in") ? " Además se retirará del inventario el equipo recibido en permuta." :
    (m.module === "import") ? " Solo revertirá el dinero en caja (si el equipo ya ingresó, elimínalo desde Inventario)." : "";
  confirmDialog({ title: "¿Revertir con contra-asiento?", text: "El movimiento quedará marcado como REVERTIDO y se creará el asiento inverso exacto." + extraTxt, confirmLabel: "Sí, revertir", onConfirm: async () => {
    pushUndo("Revertir movimiento");
    if (ev === "apertura") {
      window.NexoLedger.recordReversal(m, { applyWallet: false, module: "reconciliation" });
    } else if (ev === "arqueo" && m.meta && typeof m.meta.walletDeltaApplied === "number") {
      window.NexoLedger.recordReversal(m, { applyWallet: false, module: "reconciliation" });
      if (Math.abs(m.meta.walletDeltaApplied) >= 0.005) window.NexoLedger.applyNativeDelta(m.acc, -m.meta.walletDeltaApplied);
    } else {
      window.NexoLedger.recordReversal(m, { module: m.module || "wallet" });
    }
    if (m.module === "receivables" || ev === "cobro_cxc" || ev === "pago_cxp") {
      const list = Array.isArray(state.receivables) ? state.receivables : [];
      let rec = m.refId ? list.find(r => String(r.id) === String(m.refId)) : null;
      if (!rec) rec = list.find(r => Array.isArray(r.payments) && r.payments.some(p => p.movId && String(p.movId) === String(m.id)));
      if (!rec) rec = list.find(r => r.person && String(m.desc || "").includes(r.person) && (!r.concept || String(m.desc || "").includes(r.concept)));
      if (rec && Array.isArray(rec.payments)) {
        let pIdx = rec.payments.findIndex(p => p.movId && String(p.movId) === String(m.id));
        if (pIdx === -1) {
          for (let i = rec.payments.length - 1; i >= 0; i--) {
            const p = rec.payments[i];
            if (Math.abs((Number(p.amountUsd) || 0) - (Number(m.amt) || 0)) < 0.01 && (!p.acc || p.acc === m.acc)) { pIdx = i; break; }
          }
        }
        if (pIdx !== -1) {
          const [rem] = rec.payments.splice(pIdx, 1);
          rec.reversedPayments = Array.isArray(rec.reversedPayments) ? rec.reversedPayments : [];
          rec.reversedPayments.push({ ...rem, reversedAt: new Date().toISOString(), reversedByMovId: m.reversedById || null });
          rec.paidUsd = Math.max(0, Number(((Number(rec.paidUsd) || 0) - (Number(rem.amountUsd) || 0)).toFixed(2)));
        }
      }
    } else if (ev === "apartado" || m.cat === "Apartado") {
      const ph = state.phones.find(x => (x.apartadoMovId && x.apartadoMovId === m.id) || (m.itemId && String(x.id) === String(m.itemId)));
      if (ph && ph.status === "Apartado") {
        ph.status = "Disponible";
        delete ph.apartadoClient; delete ph.apartadoPhone; delete ph.apartadoDeadline;
        delete ph.apartadoAbono; delete ph.apartadoAccount; delete ph.apartadoBsAmt;
        delete ph.apartadoRate; delete ph.apartadoBsRateType; delete ph.apartadoMovId;
      }
    } else if (m.cat === "Envío" && m.itemId) {
      const it = (m.itemType === "acc" ? state.acc : state.phones).find(x => String(x.id) === String(m.itemId));
      if (it && it.shipStatus === "pagado") it.shipStatus = "pendiente";
    } else if (ev === "trade_in" && m.itemId) {
      state.phones = state.phones.filter(p => String(p.id) !== String(m.itemId));
    } else if (m.module !== "import" && (m.isNewProduct || (m.itemId && (m.cat === "Compra Equipo" || m.cat === "Compra Accesorio")))) {
      if (m.itemType === "phone" || m.cat === "Compra Equipo") {
        if (m.itemId) state.phones = state.phones.filter(p => String(p.id) !== String(m.itemId));
        else { const matches = state.phones.filter(p => p.model && p.model.length >= 3 && String(m.desc || "").includes(p.model)); if (matches.length === 1) state.phones = state.phones.filter(p => p !== matches[0]); }
      } else {
        if (m.itemId) state.acc = state.acc.filter(a => String(a.id) !== String(m.itemId));
        else { const matches = state.acc.filter(a => a.name && a.name.length >= 3 && String(m.desc || "").includes(a.name)); if (matches.length === 1) state.acc = state.acc.filter(a => a !== matches[0]); }
      }
    } else if (m.cat === "Taller / Reparación" && m.itemId) {
      const phItem = state.phones.find(x => String(x.id) === String(m.itemId));
      if (phItem) { phItem.extraCost = Math.max(0, (Number(phItem.extraCost) || 0) - (Number(m.amt) || 0)); if (Array.isArray(phItem.repairs)) phItem.repairs = m.repairId ? phItem.repairs.filter(r => r.id !== m.repairId) : phItem.repairs.slice(0, -1); if (m.prevStatus) phItem.status = m.prevStatus; }
    } else if (m.itemId && m.cat === "Ajuste Stock") {
      const it = state.acc.find(x => String(x.id) === String(m.itemId));
      if (it) { const c = Math.abs(m.qtyChange || 1); it.qty = m.type === "gasto" ? Math.max(0, (it.qty || 0) - c) : (it.qty || 0) + c; }
    }
    await saveAll();
    window.render?.();
    if (document.getElementById("nexoStmtModal")) window.renderLedgerStatement?.();
    if (document.getElementById("nexoReceivablesModal")) window.renderReceivablesModal?.();
    window.updateToolsBadge?.();
    showToast("Movimiento revertido (contra-asiento registrado)", true);
  } });
};
      window.resendReceipt = (id) => {
        const h = state.hist.find((x) => x.id === id);
        if (!h) return;
        let rawPhone = h.clientPhone || "";
        if (!rawPhone) {
          const input = prompt("Número de WhatsApp (con código de país):", "");
          if (!input) return;
          rawPhone = input;
        }
        const waNumber = normalizePhoneForWA(rawPhone);
        const itemStr =
          h.type === "phone"
            ? `📱 *${h.name}*\nIMEI: ${h.imei}`
            : `🔌 *${h.name}*`;
        const msg = (state.settings.waTemplate || "")
          .replace(/{cliente}/g, h.client || "")
          .replace(/{producto}/g, itemStr)
          .replace(/{precio}/g, (+h.sell).toFixed(2))
          .replace(/{fecha}/g, fmtDate(h.date));
        window.open(
          `https://wa.me/${waNumber}?text=${encodeURIComponent(msg)}`,
          "_blank",
        );
      };

      window.handleFab = () => {
        if (state.currentTab === "phones") newPhone();
        else if (state.currentTab === "acc") newAcc();
        else if (state.currentTab === "wallet") newWalletMove();
      };

      window.openSettings = () => switchTab("settings");
      window.toggleTheme = async () => {
  state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
  _localApplyTheme(state.settings.theme);
  document.querySelector("meta[name=theme-color]")?.setAttribute("content", state.settings.theme === "dark" ? "#0B0D10" : "#F5F5F7");
  if (typeof hooks?.render === "function") hooks.render();
  await saveAll();
};
      window.editBusinessName = async () => {
        const name = prompt("Nombre del negocio:", state.settings.businessName);
        if (name && name.trim()) {
          state.settings.businessName = name.trim();
          await saveAll();
          showToast("Nombre actualizado");
        }
      };
      window.editLowStock = async () => {
        const n = prompt(
          "Avisar cuando el stock sea menor o igual a:",
          state.settings.lowStock,
        );
        if (n && !isNaN(+n)) {
          state.settings.lowStock = Math.max(1, parseInt(n));
          await saveAll();
          showToast("Alerta ajustada a " + state.settings.lowStock);
        }
      };
      window.editWaTemplate = async () => {
        const t = prompt(
          "Plantilla WhatsApp. Variables: {cliente} {producto} {precio} {fecha}",
          state.settings.waTemplate,
        );
        if (t && t.trim()) {
          state.settings.waTemplate = t;
          await saveAll();
          showToast("Plantilla actualizada");
        }
      };
      window.updateSettingRate = async (kind, rawVal) => {
        const v = Number(rawVal);
        if (!v || v <= 0) return;
        if (kind === "bcv") {
          state.wallet.rateBcv = v;
          localStorage.setItem("rateBcv", String(v));
          await saveAll();
          if (typeof renderWallet === "function") renderWallet();
          showToast("Tasa BCV actualizada a " + v + " Bs");
        } else if (kind === "p2p") {
          state.wallet.rateP2P = v;
          state.wallet.rateParalelo = v;
          localStorage.setItem("rateP2P", String(v));
          await saveAll();
          if (typeof renderWallet === "function") renderWallet();
          showToast("Tasa P2P actualizada a " + v + " Bs");
        } else if (kind === "cop") {
          state.wallet.rate = v;
          localStorage.setItem("rateCop", String(v));
          await saveAll();
          if (typeof renderWallet === "function") renderWallet();
          showToast("Tasa COP actualizada a " + v);
        }
      };
      window.updateBcvRate = async () => {
        const r = prompt("Tasa BCV (Bs por 1 USD):", state.wallet.rateBcv || "");
        if (r && +r > 0) {
          state.wallet.rateBcv = +r;
          await saveAll();
          showToast("Tasa BCV actualizada a " + r + " Bs");
        }
      };
      window.updateP2PRate = async () => {
        const r = prompt(
          "Tasa Binance P2P (Bs por 1 USD):",
          state.wallet.rateP2P || "",
        );
        if (r && +r > 0) {
          state.wallet.rateP2P = +r;
          await saveAll();
          showToast("Tasa Binance P2P actualizada a " + r + " Bs");
        }
      };

      window.exportBackup = () => {
        const data = { phones: state.phones, acc: state.acc, hist: state.hist, movs: state.movs, receivables: state.receivables || [], voidedSales: state.voidedSales || [], wallet: state.wallet, settings: state.settings };
        const blob = new Blob([JSON.stringify(data, null, 2)], {
          type: "application/json",
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `respaldo-${new Date().toISOString().slice(0, 10)}.json`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Respaldo descargado");
      };
      window.importBackup = () => {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json,application/json";
        input.onchange = async (e) => {
          const file = e.target.files[0];
          if (!file) return;
          try {
            const data = JSON.parse(await file.text());
            pushUndo("Restaurar respaldo");
            if (Array.isArray(data.phones)) state.phones = data.phones;
            if (Array.isArray(data.acc)) state.acc = data.acc;
            if (Array.isArray(data.hist)) state.hist = data.hist;
            if (Array.isArray(data.movs)) state.movs = data.movs;
            if (Array.isArray(data.receivables)) state.receivables = data.receivables;
            if (Array.isArray(data.voidedSales)) state.voidedSales = data.voidedSales;
            if (data.wallet) state.wallet = Object.assign(state.wallet, data.wallet);
            if (data.settings)
              state.settings = Object.assign(state.settings, data.settings);
            applyTheme();
            await saveAll();
            showToast("Respaldo restaurado correctamente", true);
          } catch (err) {
            alert("El archivo no es un respaldo válido.");
          }
        };
        input.click();
      };
      window.clearAllData = () => {
        confirmDialog({
          title: "¿Borrar TODOS los datos?",
          text: "Se eliminarán equipos, accesorios, ventas, movimientos y saldos. Esta acción no se puede deshacer.",
          confirmLabel: "Borrar todo",
          onConfirm: async () => {
            pushUndo("Borrar todos los datos");
            state.phones = [];
            state.acc = [];
            state.hist = [];
            state.movs = [];
            state.receivables = [];
            state.voidedSales = [];
            state.wallet = {
              usd: 0, cop: 0, usdt: 0, zinli: 0, mercantil: 0, bdv: 0, bs_cash: 0,
              rate: state.wallet.rate, rateBcv: state.wallet.rateBcv, rateP2P: state.wallet.rateP2P, rateParalelo: state.wallet.rateParalelo, rateEurBcv: state.wallet.rateEurBcv,
              usdtZinli: state.wallet.usdtZinli,
            };
            await saveAll();
            showToast("Datos eliminados", true);
          },
        });
      };

      window.exportToCSV = () => {
        let csv =
          "Cliente,WhatsApp,Producto,IMEI,Costo (USD),Venta (USD),Ganancia (USD),Cuenta,Fecha\n";
        state.hist.forEach((h) => {
          const g = (+h.sell || 0) - ((+h.cost || 0) + (+h.ship || 0));
          const phone = h.clientPhone ? normalizePhoneForWA(h.clientPhone) : "";
          csv += `"${(h.client || "").replace(/"/g, '""')}","${phone}","${(h.name || "").replace(/"/g, '""')}","${h.imei || ""}",${h.cost},${h.sell},${g},${h.account || ""},"${fmtDate(h.date)}"\n`;
        });
        const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `ventas-${new Date().toISOString().slice(0, 10)}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        showToast("Reporte CSV descargado");
      };

      document.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeModal();
        if (
          (e.ctrlKey || e.metaKey) &&
          e.key.toLowerCase() === "z" &&
          !e.shiftKey
        ) {
          e.preventDefault();
          undoLast();
        }
        if (
          e.key === "/" &&
          !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
        ) {
          e.preventDefault();
          if (state.currentTab === "phones" || state.currentTab === "acc")
            $("#searchInput")?.focus();
        }
      });

if ("serviceWorker" in navigator) { window.addEventListener("load", () => navigator.serviceWorker.register("./sw.js").catch(() => {})); }

window.renderHistory = renderHistory;
window.renderWallet = renderWallet;
window.renderAcc = renderAcc;
window.renderPhones = renderPhones;

export {
  renderPhones,
  renderAcc,
  renderWallet,
  renderHistory,
  bootUI,
  renderSettings,
  emptyState,
  openModal,
  closeModal,
  modalHeader,
  confirmDialog,
  accountOptions
};

window.handleManualRateSync = async (btn) => {
  if (btn) { btn.disabled = true; btn.textContent = "Actualizando tasas..."; }
  try {
    const res = await window.syncExchangeRates({ force: true });
    if (typeof renderSettings === "function") renderSettings();
    if (typeof window.renderWallet === "function") window.renderWallet();
    if (res?.ok) showToast("Tasas guardadas: " + res.updated.join(", "));
    else showToast("Sin respuesta de API; se mantienen tus tasas guardadas");
  } catch (e) {
    if (btn) { btn.disabled = false; btn.textContent = "Actualizar ahora"; }
    showToast("Error al consultar tasas");
  }
};
if (!window._rate4hTimer) {
  window._rate4hTimer = setInterval(() => {
    if (state?.currentUser && typeof window.syncExchangeRates === "function") {
      window.syncExchangeRates({ force: false });
    }
  }, 15 * 60 * 1000);
}
