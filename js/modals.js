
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
    $("#view-settings").insertAdjacentHTML("beforeend", `<button class="btn block" onclick="logout()" style="margin-top:14px;height:42px;border-radius:12px;background:rgba(239,68,68,.14);border:1px solid rgba(239,68,68,.3);color:#f87171;font-weight:700">Cerrar sesión</button>`);
      }
      window.closeModals = closeModal;
      function modalHeader(title) {
        return `<div class="modal-head"><h2>${esc(title)}</h2><button class="iconbtn" onclick="closeModals()">${icon("x", 18)}</button></div>`;
      }
      function confirmDialog({
        title,
        text,
        confirmLabel = "Eliminar",
        onConfirm,
      }) {
        openModal(`<div class="confirm-box"><div class="confirm-ic">${icon("alert", 24, 2)}</div><h3>${esc(title)}</h3><p>${esc(text)}</p></div>
    <div class="modal-foot"><button class="btn ghost" onclick="closeModals()">Cancelar</button><button class="btn danger" id="confirmOk">${esc(confirmLabel)}</button></div>`);
        $("#confirmOk").onclick = () => {
          closeModal();
          onConfirm();
        };
      }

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
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt" ${p.payCurrency === "usdt" ? "selected" : ""}>USDT</option>
          <option value="usd" ${p.payCurrency === "usd" ? "selected" : ""}>USD ($)</option>
          <option value="zinli" ${p.payCurrency === "zinli" ? "selected" : ""}>Zinli</option>
          <option value="cop" ${p.payCurrency === "cop" ? "selected" : ""}>COP (Pesos)</option>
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
            if (moneda === "cop") {
              const tasa = state.wallet.rate || 1;
              state.wallet.cop -= diferencia * tasa;
            } else {
              state.wallet[moneda] -= diferencia;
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
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt">USDT</option>
          <option value="usd">USD ($)</option>
          <option value="zinli">Zinli</option>
          <option value="cop">COP (Pesos)</option>
        </select>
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
            if (moneda === "cop") {
              const tasa = state.wallet.rate || 1;
              state.wallet.cop -= totalGasto * tasa;
            } else {
              state.wallet[moneda] -= totalGasto;
            }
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
            state.movs.push({
              id: typeof uid === "function" ? uid() : Date.now().toString(),
              type: "gasto",
              cat: "Compra Equipo",
              desc: "Compra equipo: " + item.model,
              amt: totalGasto > 0 ? totalGasto : cost,
              amount: totalGasto > 0 ? totalGasto : cost,
              acc: moneda,
              currency: moneda,
              rate: moneda === "cop" ? state.wallet.rate : 1, // Tasa del momento
              itemId: item.id,
              itemType: "phone",
              isNewProduct: true,
              date: new Date().toISOString(),
            });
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
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt" ${a.payCurrency === "usdt" ? "selected" : ""}>USDT</option>
          <option value="usd" ${a.payCurrency === "usd" ? "selected" : ""}>USD ($)</option>
          <option value="zinli" ${a.payCurrency === "zinli" ? "selected" : ""}>Zinli</option>
          <option value="cop" ${a.payCurrency === "cop" ? "selected" : ""}>COP (Pesos)</option>
        </select>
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
            if (moneda === "cop") {
              const tasa = state.wallet.rate || 1;
              state.wallet.cop -= diferencia * tasa;
            } else {
              state.wallet[moneda] -= diferencia;
            }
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
        </select>
      </div>
      <div class="field"><label>Descontar de</label>
        <select class="input" name="payCurrency">
          <option value="usdt">USDT</option>
          <option value="usd">USD ($)</option>
          <option value="zinli">Zinli</option>
          <option value="cop">COP (Pesos)</option>
        </select>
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
            if (moneda === "cop") {
              const tasa = state.wallet.rate || 1;
              state.wallet.cop -= totalGasto * tasa;
            } else {
              state.wallet[moneda] -= totalGasto;
            }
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
            state.movs.push({
              id: typeof uid === "function" ? uid() : Date.now().toString(),
              type: "gasto",
              cat: "Compra Accesorio",
              desc: "Compra accesorio: " + item.name + " (x" + item.qty + ")",
              amt: totalGasto > 0 ? totalGasto : cost * qty,
              amount: totalGasto > 0 ? totalGasto : cost * qty,
              acc: moneda,
              currency: moneda,
              rate: moneda === "cop" ? state.wallet.rate : 1, // Tasa del momento
              itemId: item.id,
              itemType: "acc",
              isNewProduct: true,
              date: new Date().toISOString(),
            });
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
        <div id="sellGapBadgeWrap"></div>
      </div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn green">${icon("message", 15)} Vender y enviar recibo</button></div>
    </form>`);
        window.handleSellAccountChange = () => {
          const accVal = $("#sellAccount").value;
          const isBs = ["mercantil", "bdv", "bs_cash"].includes(accVal);
          const bsWrap = $("#bsRateWrap");
          bsWrap.style.display = isBs ? "block" : "none";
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
            const isBs = ["mercantil", "bdv", "bs_cash"].includes(accKey);
            if (isBs) {
              const rate =
                bsRateChoice === "p2p"
                  ? state.wallet.rateP2P || 1
                  : state.wallet.rateBcv || 1;
              const bsAmt = usdAmount * rate;
              state.wallet[accKey] += bsAmt;
              state.movs.push({
                id: uid(),
                type: "ingreso",
                cat: "Venta", saleId,
                desc: `Venta ${item.model || item.name}${comboMovTag} (${accKey.toUpperCase()} @ ${bsRateChoice.toUpperCase()})`,
                amt: usdAmount,
                amount: usdAmount,
                bsAmt,
                acc: accKey,
                currency: accKey,
                date: new Date().toISOString(),
              });
            } else if (accKey === "cop") {
              state.wallet.cop += usdAmount * (state.wallet.rate || 1);
              state.movs.push({
                id: uid(),
                type: "ingreso",
                cat: "Venta", saleId,
                desc: `Venta ${item.model || item.name}${comboMovTag} (COP)`,
                amt: usdAmount,
                amount: usdAmount,
                acc: "cop",
                currency: "cop",
                date: new Date().toISOString(),
              });
            } else {
              state.wallet[accKey] += usdAmount;
              state.movs.push({
                id: uid(),
                type: "ingreso",
                cat: "Venta", saleId,
                desc: `Venta ${item.model || item.name}${comboMovTag} (${accKey.toUpperCase()})`,
                amt: usdAmount,
                amount: usdAmount,
                acc: accKey,
                currency: accKey,
                date: new Date().toISOString(),
              });
            }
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
        openModal(`${modalHeader("Movimiento de caja")}
    <form id="fWallet" class="form-grid">
      <div class="field full"><label>Tipo de movimiento</label>
        <select class="input" name="type"><option value="add">Ingreso extra</option><option value="sub">Gasto operativo</option></select>
      </div>
      <div class="field full"><label>Descripción</label><input class="input" name="desc" required placeholder="Pasajes, publicidad, etc." autofocus></div>
      <div class="field"><label>Cuenta</label>
        <select class="input" name="account"><option value="usd">Efectivo USD</option><option value="cop">Efectivo COP</option><option value="usdt">USDT</option><option value="zinli">Zinli</option></select>
      </div>
      <div class="field"><label>Monto</label><input class="input" name="amount" type="text" inputmode="decimal" required placeholder="0.00"></div>
      <div class="modal-foot full"><button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button><button type="submit" class="btn primary">Registrar</button></div>
    </form>`);
        $("#fWallet").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const type = fd.get("type"),
            desc = fd.get("desc"),
            account = fd.get("account"),
            amount = parseNum(fd.get("amount"));
          pushUndo((type === "sub" ? "Gasto · " : "Ingreso · ") + desc);
          if (type === "sub") state.wallet[account] -= amount;
          else state.wallet[account] += amount;
          state.movs.push({
            id: uid(),
            type: type === "sub" ? "gasto" : "ingreso",
            desc,
            amt: amount,
            acc: account,
            date: new Date().toISOString(),
          });
          closeModal();
          await saveAll();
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
          state.wallet[fromK] -= amt;
          state.wallet[toK] += r.out;
          state.movs.push({
            id: uid(),
            type: "transfer",
            from: fromK,
            to: toK,
            amt: amt,
            amtIn: r.out,
            desc: `${ACCOUNTS[fromK].label} → ${ACCOUNTS[toK].label}`,
            acc: fromK,
            date: new Date().toISOString(),
          });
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
          if (delta > 0) {
            // Si aumentas stock (+1), descuenta el costo de la caja
            if (moneda === "cop")
              state.wallet.cop -= costoUnidad * (state.wallet.rate || 1);
            else state.wallet[moneda] -= costoUnidad;
          } else if (delta < 0) {
            // Si reduces stock (-1), devuelve el costo a la caja
            if (moneda === "cop")
              state.wallet.cop += costoUnidad * (state.wallet.rate || 1);
            else state.wallet[moneda] += costoUnidad;
          }
        }

        // 3. Registrar en Movimientos Recientes guardando la cantidad modificada (qtyChange)
        if (costoUnidad > 0 && typeof state.movs !== "undefined") {
          state.movs.push({
            id: typeof uid === "function" ? uid() : Date.now().toString(),
            type: delta > 0 ? "gasto" : "ingreso",
            cat: "Ajuste Stock",
            desc:
              "Ajuste stock " + (delta > 0 ? "+" : "") + delta + ": " + a.name,
            amt: costoUnidad * Math.abs(delta),
            amount: costoUnidad * Math.abs(delta),
            acc: moneda,
            currency: moneda,
            itemId: a.id, // ID del producto vinculado
            itemType: "acc", // Tipo de producto
            qtyChange: delta, // <--- Guarda las unidades sumadas/restadas (+1 o -1)
            date: new Date().toISOString(),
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

            if (state.wallet && state.wallet[moneda] !== undefined) {
              if (moneda === "cop") state.wallet.cop -= shipCost * (state.wallet.rate || 1);
              else state.wallet[moneda] -= shipCost;
            }

            item.shipStatus = "pagado";

            if (typeof state.movs !== "undefined") {
              state.movs.push({
                id: typeof uid === "function" ? uid() : Date.now().toString(),
                type: "gasto",
                cat: "Envío",
                desc: "Pago envío pendiente: " + name,
                amt: shipCost,
                amount: shipCost,
                acc: moneda,
                currency: moneda,
                itemId: item.id, // <--- Guarda ID del producto
                itemType: type, // <--- Guarda 'phone' o 'acc'
                date: new Date().toISOString(),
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
            let totalDevolver = 0;

            if (state.wallet && state.wallet[moneda] !== undefined) {
              const envioPagado =
                item.shipStatus === "pendiente" ? 0 : parseNum(item.ship);
              totalDevolver = isPhone
                ? parseNum(item.cost) + envioPagado
                : parseNum(item.cost) * parseNum(item.qty) + envioPagado;

              if (moneda === "cop")
                state.wallet.cop += totalDevolver * (state.wallet.rate || 1);
              else state.wallet[moneda] += totalDevolver;
            }

            if (isPhone) state.phones = state.phones.filter((x) => x.id !== id);
            else state.acc = state.acc.filter((x) => x.id !== id);

            // Registrar movimiento de reintegro en Caja
            if (totalDevolver > 0 && typeof state.movs !== "undefined") {
              state.movs.push({
                id: typeof uid === "function" ? uid() : Date.now().toString(),
                type: "ingreso",
                cat: "Reintegro",
                desc: "Reintegro por eliminación: " + name,
                amt: totalDevolver,
                amount: totalDevolver,
                acc: moneda,
                currency: moneda,
                date: new Date().toISOString(),
              });
            }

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
  state.hist = state.hist.filter(h => h.id !== sale.id && h.comboParentId !== sale.id);
  state.movs = state.movs.filter(mv => !(mv.saleId && mv.saleId === sale.id) && !(!mv.saleId && mv.cat === "Venta" && sale.name && String(mv.desc || "").includes(sale.name) && Math.abs(new Date(mv.date || 0) - new Date(sale.date || 0)) < 15000));
  if (sale.tradeInId) state.phones = state.phones.filter(x => String(x.id) !== String(sale.tradeInId));
  if (sale.type === "phone") {
    if (sale.snapshot) { if (!state.phones.some(x => String(x.id) === String(sale.snapshot.id))) { if (typeof sale.origIndex === "number" && sale.origIndex >= 0) state.phones.splice(Math.min(sale.origIndex, state.phones.length), 0, sale.snapshot); else state.phones.push(sale.snapshot); } }
    else state.phones.push({ id: uid(), model: sale.name, imei: sale.imei, bat: 100, notes: "Restaurado", cost: sale.cost, price: sale.sell, date: new Date().toISOString() });
  } else {
    const qty = sale.qtySold || 1, a = sale.snapshot?.id ? state.acc.find(x => x.id === sale.snapshot.id) : state.acc.find(x => x.name === sale.name);
    if (a) a.qty += qty; else if (sale.snapshot) state.acc.push({ ...JSON.parse(JSON.stringify(sale.snapshot)), qty });
  }
  const rev = (acc, usd, bsT) => {
    if (["mercantil", "bdv", "bs_cash"].includes(acc)) state.wallet[acc] -= usd * (bsT === "p2p" ? state.wallet.rateP2P || 1 : state.wallet.rateBcv || 1);
    else if (acc === "cop") state.wallet.cop -= usd * (sale.rate || state.wallet.rate || 1);
    else if (acc && state.wallet[acc] !== undefined) state.wallet[acc] -= usd;
  };
  const childCombos = state.hist.filter(h => h.comboParentId === sale.id);
  const comboList = Array.isArray(sale.comboAccs) && sale.comboAccs.length ? sale.comboAccs : childCombos.map(c => ({ id: c.snapshot?.id || String(c.id).split("-acc-")[1], qty: c.qtySold || 1, sell: c.sell || 0 }));
  const comboUsd = comboList.reduce((s, ca) => s + (Number(ca.sell) || 0), 0);
  if (sale.isMixed) { if (sale.account1 && sale.amount1) rev(sale.account1, sale.amount1, sale.bsRateType || "bcv"); if (sale.account2 && sale.amount2) rev(sale.account2, sale.amount2, sale.bsRateType || "bcv"); }
  else rev(sale.account, (Number(sale.sell) || 0) + comboUsd, sale.bsRateType || "bcv");
  if (comboList.length) {
    comboList.forEach(ca => {
      const accIt = state.acc.find(x => String(x.id) === String(ca.id));
      if (accIt) accIt.qty = (Number(accIt.qty) || 0) + (Number(ca.qty) || 1);
    });
    state.hist = state.hist.filter(h => h.comboParentId !== sale.id);
  }
}
window.undoSale = (id) => {
  const sale = state.hist.find(h => h.id === id);
  if (!sale) return;
  confirmDialog({ title: "¿Anular esta venta?", text: "Volverá el equipo vendido, se borrará el de permuta (si hubo) y se descontará el dinero.", confirmLabel: "Anular venta", onConfirm: async () => { pushUndo("Anular venta · " + sale.name); revertSaleRecord(sale); await saveAll(); if (typeof window.render === "function") window.render(); showToast("Venta anulada · " + sale.name, true); } });
};

      window.undoMove = (id) => {
  const m = state.movs.find(x => x.id === id);
  if (!m) return;
  const linked = m.saleId ? state.hist.find(h => h.id === m.saleId) : (m.cat === "Venta" ? state.hist.find(h => String(m.desc || "").includes(h.name) && Math.abs(new Date(m.date || 0) - new Date(h.date || 0)) < 15000) : null);
  if (linked) {
    confirmDialog({ title: "¿Revertir venta completa?", text: "Regresará el equipo vendido, se borrará el de permuta, se anulará la venta y se descontará el dinero.", confirmLabel: "Sí, revertir todo", onConfirm: async () => { pushUndo("Revertir venta · " + linked.name); revertSaleRecord(linked); await saveAll(); if (typeof window.render === "function") window.render(); showToast("Venta revertida · " + linked.name, true); } });
    return;
  }
  const isTr = m.type === "transfer";
  confirmDialog({ title: isTr ? "¿Revertir transferencia?" : "¿Eliminar movimiento?", text: isTr ? "Se devolverá el dinero a la cuenta origen." : "Se revertirá el cambio en la caja y el inventario.", confirmLabel: "Sí, revertir", onConfirm: async () => {
    pushUndo("Revertir movimiento");
    if (isTr) { state.wallet[m.from] += m.amt; state.wallet[m.to] -= m.amtIn; }
    else if (m.acc && state.wallet[m.acc] !== undefined) { let amt = m.amt; if (m.acc === "cop" && amt < 100000) amt *= (m.rate || 1); if (m.type === "gasto") state.wallet[m.acc] += amt; else state.wallet[m.acc] -= amt; }
    if (m.isNewProduct || m.cat === "Compra Equipo" || m.cat === "Compra Accesorio") {
      if (m.itemType === "phone" || m.cat === "Compra Equipo") state.phones = m.itemId ? state.phones.filter(p => String(p.id) !== String(m.itemId)) : state.phones.filter(p => !m.desc.includes(p.model));
      else state.acc = m.itemId ? state.acc.filter(a => String(a.id) !== String(m.itemId)) : state.acc.filter(a => !m.desc.includes(a.name));
    } else if (m.cat === "Taller / Reparación" && m.itemId) {
      const phItem = state.phones.find(x => String(x.id) === String(m.itemId));
      if (phItem) {
        phItem.extraCost = Math.max(0, (Number(phItem.extraCost) || 0) - (Number(m.amt) || 0));
        if (Array.isArray(phItem.repairs)) {
          phItem.repairs = m.repairId ? phItem.repairs.filter(r => r.id !== m.repairId) : phItem.repairs.slice(0, -1);
        }
        if (m.prevStatus) phItem.status = m.prevStatus;
      }
    } else if (m.itemId) {
      const it = (m.itemType === "phone" ? state.phones : state.acc).find(x => String(x.id) === String(m.itemId));
      if (it) { const c = m.qtyChange || 1; if (m.type === "gasto") it.qty = Math.max(0, (it.qty || 0) - c); else if (m.type === "ingreso" && m.cat === "Ajuste Stock") it.qty = (it.qty || 0) + c; }
    }
    state.movs = state.movs.filter(x => x.id !== id);
    await saveAll(); if (typeof window.render === "function") window.render(); showToast("Movimiento revertido", true);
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
        const data = { phones: state.phones, acc: state.acc, hist: state.hist, movs: state.movs, wallet: state.wallet, settings: state.settings };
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
            state.wallet = {
              usd: 0,
              cop: 0,
              usdt: 0,
              zinli: 0,
              rate: state.wallet.rate,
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
