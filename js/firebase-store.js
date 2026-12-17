import { syncEurBcvRate, loadCachedEurBcv } from "./features/rate-calculator.js";
import { initSecurityGuard, runDailyCloudBackup, sanitizeStatePayload, resetSecuritySession } from "./features/security.js";
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-app.js";
import { getAuth, signInWithEmailAndPassword, sendPasswordResetEmail, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-auth.js";
import { initializeFirestore, doc, getDoc, setDoc } from "https://www.gstatic.com/firebasejs/10.13.0/firebase-firestore.js";
import { state, hooks } from "./state.js";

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

const calcConvert = (amount, fromAcc, toAcc) => {
  if (typeof _w._calcConvertImpl === "function") return _w._calcConvertImpl(amount, fromAcc, toAcc);
  if (typeof _w.calcConvert === "function" && _w.calcConvert !== calcConvert) return _w.calcConvert(amount, fromAcc, toAcc);
  const amt = Number(amount) || 0;
  if (!amt || fromAcc === toAcc) return amt;
  const w = (typeof state !== "undefined" && state?.wallet) || {};
  const rates = (typeof state !== "undefined" && state?.settings?.rates) || {};
  const bcv = Number(w.rateBcv || rates.bcv) || 1;
  const p2p = Number(w.rateP2P || w.rateParalelo || rates.p2p) || bcv;
  const cop = Number(w.rate || rates.cop) || 1;
  const curOf = acc => {
    const k = String(acc || "").toLowerCase();
    if (k.includes("cop")) return "COP";
    if (k.includes("bs") || k.includes("mercantil") || k.includes("vzla") || k.includes("pago")) return "BS";
    return "USD";
  };
  const toUsd = (v, acc) => {
    const c = curOf(acc);
    if (c === "USD") return v;
    if (c === "COP") return v / cop;
    const rate = String(acc || "").toLowerCase().includes("p2p") || String(acc || "").toLowerCase().includes("usdt") ? p2p : bcv;
    return v / rate;
  };
  const fromUsd = (usd, acc) => {
    const c = curOf(acc);
    if (c === "USD") return usd;
    if (c === "COP") return usd * cop;
    const rate = String(acc || "").toLowerCase().includes("p2p") || String(acc || "").toLowerCase().includes("usdt") ? p2p : bcv;
    return usd * rate;
  };
  return fromUsd(toUsd(amt, fromAcc), toAcc);
};
if (typeof _w.calcConvert !== "function") _w.calcConvert = calcConvert;

const renderSettings = (...a) => hooks.renderSettings?.(...a);
const renderPhones = (...a) => hooks.renderPhones?.(...a);
const renderAcc = (...a) => hooks.renderAcc?.(...a);
const renderWallet = (...a) => hooks.renderWallet?.(...a);
const renderHistory = (...a) => hooks.renderHistory?.(...a);
const bootUI = (...a) => hooks.bootUI?.(...a);

const $ = (s, p = document) => p.querySelector(s);
const $$ = (s, p = document) => [...p.querySelectorAll(s)];

const firebaseConfig = {
        apiKey: "AIzaSyB_t1uM7Pflwp10YdQ5lZY4O4kHpyOzoxk",
        authDomain: "app-inventario-36014.firebaseapp.com",
        projectId: "app-inventario-36014",
        storageBucket: "app-inventario-36014.firebasestorage.app",
        messagingSenderId: "705898134060",
        appId: "1:705898134060:web:47ad5efe885c24dc33af89",
      };
      const app = initializeApp(firebaseConfig);
      const auth = getAuth(app);
      const db = initializeFirestore(app, { experimentalForceLongPolling: true });

      
// state
// state
onAuthStateChanged(auth, async (user) => {
        state.userUID = user ? user.uid : null;
        if (user) {
          state.currentUser = user;
          document.getElementById("loginScreen")?.classList.add("hidden"); const _el_mainApp=document.getElementById("mainApp"); if(_el_mainApp){_el_mainApp.classList.remove("hidden"); if(_el_mainApp.style.display==="none") _el_mainApp.style.display="";} const _el_brandMark=document.getElementById("brandMark"); if(_el_brandMark){_el_brandMark.classList.remove("hidden"); if(_el_brandMark.style.display==="none") _el_brandMark.style.display="";} const _el_settingsBtn=document.getElementById("settingsBtn"); if(_el_settingsBtn){_el_settingsBtn.classList.remove("hidden"); if(_el_settingsBtn.style.display==="none") _el_settingsBtn.style.display="";} const _el_logoutBtn=document.getElementById("logoutBtn"); if(_el_logoutBtn){_el_logoutBtn.classList.remove("hidden"); if(_el_logoutBtn.style.display==="none") _el_logoutBtn.style.display="";}
          document.getElementById("mainApp")?.classList.remove("hidden");
          document.getElementById("fabBtn")?.classList.remove("hidden");
          const bottomNav = document.querySelector(".bottom-nav");
          if (bottomNav) bottomNav.classList.remove("hidden");
          try {
            if (typeof loadData === "function") await loadData(); if (typeof bootUI === "function") bootUI(); if (typeof switchTab === "function") switchTab("phones"); if (typeof setPhoneStatusFilter === "function") setPhoneStatusFilter("todos"); initSecurityGuard();
          } catch (e) {
            console.error("Error en cargarDatos:", e);
          }
          try {
            if (typeof syncExchangeRates === "function") await syncExchangeRates({ force: false });
          } catch (e) {
            console.error("Error en sincronizarTasasEnVivo:", e);
          }
          bootUI();
          switchTab("phones");
          if (typeof setPhoneStatusFilter === "function") setPhoneStatusFilter("todos"); initSecurityGuard();
        } else {
          document.getElementById("mainApp")?.classList.add("hidden");
          document.getElementById("fabBtn")?.classList.add("hidden");
          const bottomNav = document.querySelector(".bottom-nav");
          if (bottomNav) bottomNav.classList.add("hidden");
          document.getElementById("loginScreen")?.classList.remove("hidden");
        }
      });
      window.login = async (e) => {
        if (e) e.preventDefault();
        const btn = $("#loginBtn");
        const errorEl = $("#loginError");
        errorEl.classList.remove("show");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Entrando...";
        }
        try {
          const userCredential = await signInWithEmailAndPassword(
            auth,
            $("#emailInput").value.trim(),
            $("#passwordInput").value,
          );
          state.userUID = userCredential.user.uid;
          document.getElementById("loginScreen")?.classList.add("hidden"); const _el_mainApp=document.getElementById("mainApp"); if(_el_mainApp){_el_mainApp.classList.remove("hidden"); if(_el_mainApp.style.display==="none") _el_mainApp.style.display="";} const _el_brandMark=document.getElementById("brandMark"); if(_el_brandMark){_el_brandMark.classList.remove("hidden"); if(_el_brandMark.style.display==="none") _el_brandMark.style.display="";} const _el_settingsBtn=document.getElementById("settingsBtn"); if(_el_settingsBtn){_el_settingsBtn.classList.remove("hidden"); if(_el_settingsBtn.style.display==="none") _el_settingsBtn.style.display="";} const _el_logoutBtn=document.getElementById("logoutBtn"); if(_el_logoutBtn){_el_logoutBtn.classList.remove("hidden"); if(_el_logoutBtn.style.display==="none") _el_logoutBtn.style.display="";}
          document.getElementById("mainApp")?.classList.remove("hidden");
        } catch (err) {
          errorEl.classList.add("show");
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Entrar";
          }
        }
      };
      const logout = () => signOut(auth);
window.logout = logout;
      window.resetPassword = () => {
        const e = prompt("Ingresa tu correo para recuperar contraseña:");
        if (!e) return;
        sendPasswordResetEmail(auth, e)
          .then(() => alert("Correo enviado."))
          .catch(() => alert("Error al enviar."));
      };

      const ICONS = {
        file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
        box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
        phone:
          '<rect x="5" y="2" width="14" height="20" rx="3"/><line x1="10" y1="18" x2="14" y2="18"/>',
        plug: '<path d="M12 22v-5"/><path d="M9 7V2"/><path d="M15 7V2"/><path d="M6 13V8h12v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z"/>',
        wallet:
          '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
        coins:
          '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
        chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
        settings:
          '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
        logout:
          '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
        plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
        search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
        x: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
        undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
        trash:
          '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
        edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
        alert:
          '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
        sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
        moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
        download:
          '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
        upload:
          '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
        message:
          '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
        tag: '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83Z"/><circle cx="7" cy="7" r="1"/>',
        percentage:
          '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
        refresh:
          '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
        smartphone:
          '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
        swap: '<path d="M7 4v16"/><path d="M3 8l4-4 4 4"/><path d="M17 20V4"/><path d="M21 16l-4 4-4-4"/>',
        swapH:
          '<path d="M4 7h16"/><path d="M8 3 4 7l4 4"/><path d="M20 17H4"/><path d="M16 21l4-4-4-4"/>',
        zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
        copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
        check: '<polyline points="20 6 9 17 4 12"/>',
        chevronDown: '<polyline points="6 9 12 15 18 9"/>',
        briefcase:
          '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
      };
      function icon(name, size = 20, sw = 1.9) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
      }
      function logoN(size = 20, sw = 2.6) {
        return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19V5l10 14V5"/></svg>`;
      }

      window.liquidateApartado = (id) => {
        const p = state.phones.find((x) => x.id === id);
        if (!p) return;
        const restante = Math.max(
          0,
          parseNum(p.price) - parseNum(p.apartadoAbono || 0),
        );

        openModal(`${modalHeader("Liquidar apartado - " + p.model)}
    <form id="fLiquidar" class="form-grid">
      <div class="field full"><label>Saldo restante a cobrar: <b>$${restante.toFixed(2)} USD</b></label></div>
      <div class="field full"><label>Cuenta donde entra el saldo restante</label>
        <select class="input" name="account">
          <option value="usd">Efectivo USD</option>
          <option value="usdt">USDT</option>
          <option value="zinli">Zinli</option>
          <option value="cop">Efectivo COP</option>
          <option value="mercantil">Mercantil Bs</option>
          <option value="bdv">Bco Venezuela Bs</option>
          <option value="bs_cash">Efectivo Bs</option>
        </select>
      </div>
      <div class="field full" id="liqBsRateWrap" style="display:none">
        <label>Tasa de cobro en Bs</label>
        <select class="input" name="bsRateType">
          <option value="bcv">Tasa BCV (${fNum(state.wallet.rateBcv || 0)} Bs)</option>
          <option value="p2p" selected>Tasa Binance P2P (${fNum(state.wallet.rateP2P || 0)} Bs)</option>
        </select>
      </div>
      <div class="modal-foot full">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn green">${icon("tag", 15)} Liquidar y Vender</button>
      </div>
    </form>`);

        const accSelect = $('#fLiquidar [name="account"]');
        const bsWrap = $("#liqBsRateWrap");
        accSelect.onchange = () => {
          bsWrap.style.display = ["mercantil", "bdv", "bs_cash"].includes(
            accSelect.value,
          )
            ? "block"
            : "none";
        };
        accSelect.onchange();

        $("#fLiquidar").onsubmit = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.target);
          const account = fd.get("account");
          const bsRateType = fd.get("bsRateType");

          pushUndo("Liquidar apartado · " + p.model);

          const processCredit = (accKey, usdAmount, rateChoice) => {
            const isBs = ["mercantil", "bdv", "bs_cash"].includes(accKey);
            if (isBs) {
              const rate =
                rateChoice === "p2p"
                  ? state.wallet.rateP2P || 1
                  : state.wallet.rateBcv || 1;
              const bsAmt = Number((usdAmount * rate).toFixed(2));
              state.wallet[accKey] = Number(((Number(state.wallet[accKey]) || 0) + bsAmt).toFixed(2));
              p._liqBs = bsAmt; p._liqRate = rate;
            } else if (accKey === "cop") {
              state.wallet.cop += usdAmount * (state.wallet.rate || 1);
            } else if (state.wallet[accKey] !== undefined) {
              state.wallet[accKey] += usdAmount;
            }
          };
          processCredit(account, restante, bsRateType);

          state.hist.push({
            id: uid(),
            type: "phone",
            name: p.model,
            imei: p.imei,
            cost:
              parseNum(p.cost) + parseNum(p.ship) + parseNum(p.extraCost || 0),
            sell: parseNum(p.price),
            client: p.apartadoClient || "Cliente Apartado",
            clientPhone: p.apartadoPhone || "",
            account: account,
            bsRateType: bsRateType,
            rate: account === "cop" ? state.wallet.rate : 1,
            snapshot: JSON.parse(JSON.stringify(p)),
            date: new Date().toISOString(),
          });

          window.NexoLedger.recordMove({
            type: "ingreso", eventType: "venta", cat: "Venta", module: "apartado",
            desc: `Liquidación Apartado: ${p.model} (${account.toUpperCase()})`,
            amt: restante, acc: account, bsRateType,
            nativeAmt: p._liqBs ?? window.NexoLedger.usdToNative(restante, account, undefined, bsRateType),
            saleId: state.hist[state.hist.length - 1]?.id || null, itemId: p.id, itemType: "phone", imei: p.imei || ""
          });

          state.phones = state.phones.filter((x) => x.id !== id);

          closeModal();
          await saveAll();
          showToast("¡Apartado liquidado y venta registrada!", true);
        };
      };

      window.prepApartado = (id) => {
            const p = state.phones.find((x) => x.id === id);
            if (!p) return;

            openModal(`${modalHeader("Registrar Apartado - " + p.model)}
    <form id="fApartado" class="form-grid">
      <div class="field full"><label>Nombre del cliente</label><input class="input" name="client" required placeholder="María Gómez" autofocus></div>
      <div class="field full"><label>WhatsApp del cliente</label><input class="input" name="phone" required placeholder="+584121234567"></div>
      <div class="field full"><label>Fecha límite de reserva</label><input class="input" name="deadline" type="date" required></div>
      <div class="field"><label>Abono / Seña inicial (USD)</label><input class="input" name="abono" type="text" inputmode="decimal" value="0.00" required></div>
      <div class="field"><label>Cuenta de abono</label>
        <select class="input" name="account">
          <option value="usd">Efectivo USD</option>
          <option value="usdt">USDT</option>
          <option value="zinli">Zinli</option>
          <option value="cop">Efectivo COP</option>
          <option value="mercantil">Mercantil Bs</option>
          <option value="bdv">Bco Venezuela Bs</option>
          <option value="bs_cash">Efectivo Bs</option>
        </select>
      </div>
      <div class="field full" id="apBsRateWrap" style="display:none">
        <label>Tasa de abono en Bs</label>
        <select class="input" name="bsRateType">
          <option value="bcv">Tasa BCV (${fNum(state.wallet.rateBcv || 0)} Bs)</option>
          <option value="p2p" selected>Tasa Binance P2P (${fNum(state.wallet.rateP2P || 0)} Bs)</option>
        </select>
      </div>
      <div class="modal-foot full">
        <button type="button" class="btn ghost" onclick="closeModals()">Cancelar</button>
        <button type="submit" class="btn primary">Confirmar Apartado</button>
      </div>
    </form>`);

            const accSelect = $('#fApartado [name="account"]');
            const bsWrap = $("#apBsRateWrap");
            accSelect.onchange = () => {
              bsWrap.style.display = ["mercantil", "bdv", "bs_cash"].includes(
                accSelect.value,
              )
                ? "block"
                : "none";
            };
            accSelect.onchange();

            $("#fApartado").onsubmit = async (e) => {
              e.preventDefault();
              const fd = new FormData(e.target);
              const abono = parseNum(fd.get("abono"));
              const account = fd.get("account");
              const bsRateType = fd.get("bsRateType");

              pushUndo("Apartar equipo · " + p.model);

              if (abono > 0) {
                const isBs = ["mercantil", "bdv", "bs_cash"].includes(account);
                if (isBs) {
                  const rate =
                    bsRateType === "p2p"
                      ? state.wallet.rateP2P || 1
                      : state.wallet.rateBcv || 1;
                  const bsAb = Number((abono * rate).toFixed(2));
                  state.wallet[account] = Number(((Number(state.wallet[account]) || 0) + bsAb).toFixed(2));
                  p.apartadoBsAmt = bsAb; p.apartadoRate = rate; p.apartadoBsRateType = bsRateType;
                } else if (account === "cop") {
                  state.wallet.cop += abono * (state.wallet.rate || 1);
                } else if (state.wallet[account] !== undefined) {
                  state.wallet[account] += abono;
                }

                const abMv = window.NexoLedger.recordMove({
                  type: "ingreso", eventType: "apartado", cat: "Apartado", module: "apartado",
                  desc: `Abono Apartado ${p.model} (${fd.get("client")})`,
                  amt: abono, acc: account, bsRateType,
                  nativeAmt: p.apartadoBsAmt ?? window.NexoLedger.usdToNative(abono, account, undefined, bsRateType),
                  itemId: p.id, itemType: "phone", imei: p.imei || ""
                });
                p.apartadoMovId = abMv.id;
              }

              p.status = "Apartado";
              p.apartadoClient = fd.get("client");
              p.apartadoPhone = fd.get("phone");
              p.apartadoDeadline = fd.get("deadline");
              p.apartadoAbono = abono;
              p.apartadoAccount = account;

              closeModal();
              await saveAll();
              showToast("Equipo marcado como Apartado", true);
            };
          };

      window.cancelApartado = async (id) => {
        const p = state.phones.find((x) => x.id === id);
        if (!p) return;
        const abono = parseNum(p.apartadoAbono);
        const accKey = p.apartadoAccount || "usd";
        const limpiar = () => {
          p.status = "Disponible";
          delete p.apartadoClient; delete p.apartadoPhone;
          delete p.apartadoDeadline; delete p.apartadoAbono; delete p.apartadoAccount;
          delete p.apartadoBsAmt; delete p.apartadoRate; delete p.apartadoBsRateType; delete p.apartadoMovId;
        };
        if (abono <= 0) {
          pushUndo("Cancelar apartado · " + p.model);
          limpiar(); await saveAll();
          showToast("Apartado cancelado · Equipo disponible", true);
          return;
        }
        openModal(`${modalHeader("Cancelar Apartado - " + p.model)}<div class="form-grid"><div class="field full"><p style="color:var(--muted);line-height:1.5">Cliente: <b style="color:var(--text)">${esc(p.apartadoClient || "Sin nombre")}</b><br>Abono: <b style="color:var(--text)">${abono.toFixed(2)} USD</b> (${accKey.toUpperCase()})</p></div><div class="modal-foot full" style="gap:8px;flex-wrap:wrap"><button type="button" class="btn ghost" onclick="closeModals()">Volver</button><button type="button" class="btn ghost" id="btnKeepAb">Liberar sin devolver</button><button type="button" class="btn danger" id="btnRefAb">Devolver abono</button></div></div>`);
        $("#btnKeepAb").onclick = async () => {
          pushUndo("Cancelar apartado · " + p.model);
          window.NexoLedger.recordMove({ type: "ingreso", eventType: "apartado_cancelado", cat: "Apartado cancelado", module: "apartado", desc: `Apartado liberado (abono retenido): ${p.model}`, amt: abono, acc: "inventario", nativeAmt: 0, usdEquiv: abono, itemId: p.id, itemType: "phone", imei: p.imei || "" });
          limpiar(); closeModal(); await saveAll();
          showToast("Apartado cancelado · Equipo disponible", true);
        };
        $("#btnRefAb").onclick = async () => {
          pushUndo("Devolver apartado · " + p.model);
          const origAb = p.apartadoMovId ? state.movs.find((x) => x.id === p.apartadoMovId) : null;
          if (origAb && !origAb.reversed) {
            window.NexoLedger.recordReversal(origAb, { desc: `Devolución apartado: ${p.model}`, module: "apartado" });
          } else {
            const natRev = (["mercantil", "bdv", "bs_cash"].includes(accKey) && p.apartadoBsAmt > 0) ? -p.apartadoBsAmt : -window.NexoLedger.usdToNative(abono, accKey);
            window.NexoLedger.applyNativeDelta(accKey, natRev, { allowNegative: true });
            window.NexoLedger.recordMove({ type: "gasto", eventType: "reverso", cat: "Devolución Apartado", module: "apartado", desc: `Devolución apartado: ${p.model}`, amt: abono, acc: accKey, nativeAmt: natRev, itemId: p.id, itemType: "phone", imei: p.imei || "" });
          }
          limpiar(); closeModal(); await saveAll();
          showToast("Abono devuelto y equipo disponible", true);
        };
      };

// state
// state
      window.historyMonthFilter = "all";
      window.historySearchQ = "";
// state

      function getStatusBadge(st) {
        const s = st || "Disponible";
        if (s === "Disponible")
          return `<span class="badge" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green)">Disponible</span>`;
        if (s === "En tránsito")
          return `<span class="badge" style="background:color-mix(in srgb, var(--amber) 12%, transparent);color:var(--amber)">En tránsito</span>`;
        if (s === "En revisión")
          return `<span class="badge" style="background:color-mix(in srgb, var(--purple) 12%, transparent);color:var(--purple)">En revisión</span>`;
        if (s === "Apartado")
          return `<span class="badge" style="background:color-mix(in srgb, var(--amber) 12%, transparent);color:var(--amber)">Apartado</span>`;
        if (s === "Vendido")
          return `<span class="badge" style="background:color-mix(in srgb, var(--green) 12%, transparent);color:var(--green)">Vendido</span>`;
        return `<span class="badge" style="background:color-mix(in srgb, var(--muted) 12%, transparent);color:var(--text)">${esc(s)}</span>`;
      }

      window.setPhoneStatusFilter = (st) => {
        state.phoneStatusFilter = st;
        renderPhones();
      };

      window.toggleCatalogSelect = (id) => {
        state.catalogSelectedIds[id] = !state.catalogSelectedIds[id];
        renderPhones();
      };

      window.copyCatalogWhatsApp = (mode) => {
        let list = state.phones.filter(
          (p) => (p.status || "Disponible") === "Disponible",
        );
        if (mode === "selected") {
          list = state.phones.filter((p) => state.catalogSelectedIds[p.id]);
        }
        if (!list.length) {
          showToast("No hay equipos para copiar");
          return;
        }
        let text = `📦 *CATÁLOGO DE EQUIPOS DISPONIBLES* 📱\n\n`;
        list.forEach((p, idx) => {
          const cap = p.capacity ? ` (${p.capacity})` : "";
          const col = p.color ? ` - Color: ${p.color}` : "";
          const grade = p.grade ? ` [${p.grade}]` : "";
          const bat = p.bat ? ` | 🔋 ${p.bat}%` : "";
          const check = (p.checklist || []).length ? `\n   ✅ ${p.checklist.join(" · ")}` : "";
          text += `${idx + 1}. *${p.model}${cap}*${col}${grade}${bat}${check}\n   💰 Precio: *$${(+p.price || 0).toFixed(2)} USD*\n\n`;
        });
        text += `✨ ¡Escríbenos para apartar el tuyo!`;
        navigator.clipboard
          .writeText(text)
          .then(() => {
            showToast("¡Catálogo copiado al portapapeles!", true);
          })
          .catch(() => {
            prompt("Copia tu catálogo:", text);
          });
      };

// state
// state

// state
// state
// state
// state
// state
// state
window.togglePending = () => { state.pendingExpanded = !state.pendingExpanded; renderWallet(); }; /* ⭐ Estado del desglose de capital */

//       const $ = (s) => document.querySelector(s);
//       const $$ = (s) => document.querySelectorAll(s);
      const uid = () => Date.now() + Math.random().toString(36).slice(2, 7);
      const parseNum = (val) => {
        if (val === null || val === undefined || val === "") return 0;
        if (typeof val === "number") return isNaN(val) ? 0 : val;
        const cleanStr = String(val).replace(",", ".").trim();
        const num = parseFloat(cleanStr);
        return isNaN(num) ? 0 : num;
      };
      const fMoney = (n, sym = "$") =>
        sym + parseNum(n).toLocaleString("en-US", { maximumFractionDigits: 2 });
      const fNum = (n) =>
        parseNum(n).toLocaleString("en-US", { maximumFractionDigits: 4 });
      const escapeHTML = (s) =>
        String(s ?? "").replace(
          /[&<>"']/g,
          (c) =>
            ({
              "&": "&amp;",
              "<": "&lt;",
              ">": "&gt;",
              '"': "&quot;",
              "'": "&#39;",
            })[c],
        );
      const esc = escapeHTML;
      const fmtDate = (d) =>
        new Date(d).toLocaleDateString("es", {
          day: "2-digit",
          month: "short",
          year: "numeric",
        });

      const getInventoryAge = (dateStr) => {
        const d = new Date(dateStr);
        if (isNaN(d.getTime())) return null;
        const diff = Date.now() - d.getTime();
        return Math.floor(diff / (1000 * 60 * 60 * 24));
      };

      function fmtPhone(p) {
        if (!p) return "";
        const digits = String(p).replace(/\D/g, "");
        if (!digits) return "";
        if (digits.length === 11 && digits.startsWith("0")) {
          return digits.slice(0, 4) + "-" + digits.slice(4);
        }
        if (digits.length === 12 && digits.startsWith("58")) {
          return "+58 " + digits.slice(2, 5) + "-" + digits.slice(5);
        }
        if (digits.length === 10 && digits.startsWith("4")) {
          return digits.slice(0, 3) + "-" + digits.slice(3);
        }
        if (digits.startsWith("0") && digits.length >= 10) {
          return digits.slice(0, 4) + "-" + digits.slice(4);
        }
        if (digits.length === 10)
          return (
            digits.slice(0, 3) +
            "-" +
            digits.slice(3, 6) +
            "-" +
            digits.slice(6)
          );
        return digits;
      }

      function normalizePhoneForWA(p) {
        if (!p) return "";
        let digits = String(p).replace(/\D/g, "");
        if (!digits) return "";
        if (digits.startsWith("58") && digits.length >= 12) return digits;
        if (digits.startsWith("0") && digits.length === 11) {
          return "58" + digits.slice(1);
        }
        if (digits.length === 10 && digits.startsWith("4")) {
          return "58" + digits;
        }
        return digits;
      }

      export async function syncExchangeRates() {
  try {
    const [resVe, resEr] = await Promise.all([
      fetch("https://ve.dolarapi.com/v1/dolares", { signal: AbortSignal.timeout(5000) }),
      fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(5000) })
    ]);
    const dataVe = await resVe.json();
    const dataEr = await resEr.json();

    if (Array.isArray(dataVe)) {
      const bcv = dataVe.find(d => d.fuente === "oficial" || d.entidad === "BCV" || d.fuente === "bcv");
      const p2p = dataVe.find(d => d.fuente === "paralelo" || d.entidad === "Paralelo" || d.fuente === "enparalelovzla");
      if (bcv && Number(bcv.promedio) > 0) {
        state.wallet.rateBcv = Number(bcv.promedio);
        localStorage.setItem("rateBcv", String(state.wallet.rateBcv));
        syncEurBcvRate(true);
      }
      if (p2p && Number(p2p.promedio) > 0) {
        state.wallet.rateP2P = Number(p2p.promedio);
        state.wallet.rateParalelo = Number(p2p.promedio);
        localStorage.setItem("rateP2P", String(state.wallet.rateP2P));
      }
    }

    if (dataEr && dataEr.rates && Number(dataEr.rates.COP) > 0) {
      state.wallet.rate = Number(dataEr.rates.COP);
      localStorage.setItem("rateCop", String(state.wallet.rate));
    }

    state.wallet.lastRateUpdate = new Date().toISOString();
    localStorage.setItem("lastRateUpdate", state.wallet.lastRateUpdate);

    console.log("Tasas sincronizadas:", {
      bcv: state.wallet.rateBcv,
      p2p: state.wallet.rateP2P,
      cop: state.wallet.rate,
      date: state.wallet.lastRateUpdate
    });

    if (typeof saveAll === "function") await saveAll();
    else if (typeof saveData === "function") await saveData();
    if (typeof hooks?.render === "function") hooks.render();
  } catch (e) {
    console.warn("Sin conexión o timeout. Usando respaldo de localStorage.", e);
    const cachedBcv = localStorage.getItem("rateBcv");
    const cachedP2P = localStorage.getItem("rateP2P");
    const cachedCop = localStorage.getItem("rateCop");
    const cachedDate = localStorage.getItem("lastRateUpdate");
    if (cachedBcv) state.wallet.rateBcv = parseNum(cachedBcv);
    const cachedEur = localStorage.getItem("rateEurBcv");
    if (cachedEur) state.wallet.rateEurBcv = parseNum(cachedEur);
    else loadCachedEurBcv();
    if (cachedP2P) state.wallet.rateP2P = parseNum(cachedP2P);
    if (cachedCop) state.wallet.rate = parseNum(cachedCop);
    if (cachedDate) state.wallet.lastRateUpdate = cachedDate;
  }
}
window.syncExchangeRates = syncExchangeRates;

const ACCOUNTS = {
        usd: { label: "Efectivo USD", sym: "$", cur: "USD" },
        cop: { label: "Efectivo COP", sym: "$", cur: "COP" },
        usdt: { label: "USDT", sym: "$", cur: "USDT" },
        zinli: { label: "Zinli", sym: "$", cur: "Zinli" },
        mercantil: { label: "Mercantil Bs", sym: "Bs", cur: "VES" },
        bdv: { label: "Bco Venezuela", sym: "Bs", cur: "VES" },
        bs_cash: { label: "Efectivo Bs", sym: "Bs", cur: "VES" },
      };

      function usdValueOf(key) {
        const zinliPerUsdt = state.wallet.usdtZinli || 1;
        const copPerUsd = state.wallet.rate || 1;
        const p2pRate = state.wallet.rateP2P || 1;
        switch (key) {
          case "usd":
            return 1;
          case "usdt":
            return 1;
          case "zinli":
            return 1 / zinliPerUsdt;
          case "cop":
            return 1 / copPerUsd;
          case "mercantil":
          case "bdv":
          case "bs_cash":
            return 1 / p2pRate;
        }
        return 1;
      }
      function _calcConvertImpl(from, to, amount) {
        if (!amount || amount <= 0)
          return { out: 0, rateLabel: "—", isP2P: false };
        if (from === to)
          return {
            out: amount,
            rateLabel: "Mismo tipo de cuenta",
            isP2P: false,
          };
        const pairRate = usdValueOf(from) / usdValueOf(to);
        const out = amount * pairRate;
        const isP2P =
          (from === "usdt" && to === "zinli") ||
          (from === "zinli" && to === "usdt");
        let rateLabel = "";
        if (isP2P) {
          rateLabel =
            from === "usdt"
              ? `1 USDT = ${fNum(pairRate)} Zinli`
              : `1 Zinli = ${fNum(pairRate)} USDT`;
        } else if (from !== "cop" && to === "cop") {
          rateLabel = `× ${fMoney(state.wallet.rate, "$")} COP/USD`;
        } else if (from === "cop" && to !== "cop") {
          rateLabel = `÷ ${fMoney(state.wallet.rate, "$")} COP/USD`;
        } else {
          rateLabel = `1 ${ACCOUNTS[from].cur} = ${fNum(pairRate)} ${ACCOUNTS[to].cur}`;
        }
        return { out, rateLabel, isP2P };
      }

      /* ============================================================
   CAPITAL DEL NEGOCIO
   - Disponible: suma de todas las cuentas convertidas a USD
   - Accesorios: costo unitario × stock (lo invertido)
   - Equipos: suma de costos de cada teléfono en stock
============================================================ */
      function calculateCapital() {
        const p2pRate = state.wallet.rateP2P > 0 ? state.wallet.rateP2P : 1;
        const copRate = state.wallet.rate > 0 ? state.wallet.rate : 1;
        const zinliUsdt = state.wallet.usdtZinli > 0 ? state.wallet.usdtZinli : 1;

        const usdDisp = parseNum(state.wallet.usd);
        const usdtDisp = parseNum(state.wallet.usdt);
        const zinliDisp = parseNum(state.wallet.zinli) / zinliUsdt;
        const copDisp = parseNum(state.wallet.cop) / copRate;

        const mercantilUsd = parseNum(state.wallet.mercantil) / p2pRate;
        const bdvUsd = parseNum(state.wallet.bdv) / p2pRate;
        const bsCashUsd = parseNum(state.wallet.bs_cash) / p2pRate;

        const disponible =
          usdDisp +
          usdtDisp +
          zinliDisp +
          copDisp +
          mercantilUsd +
          bdvUsd +
          bsCashUsd;

        const accUnits = state.acc.reduce((s, a) => s + parseNum(a.qty), 0);
        const accCost = state.acc.reduce(
          (s, a) => s + parseNum(a.cost) * parseNum(a.qty) + parseNum(a.ship),
          0,
        );

        const phoneCount = state.phones.length;
        const phonesCost = state.phones.reduce(
          (s, p) =>
            s +
            parseNum(p.cost) +
            parseNum(p.ship) +
            parseNum(p.extraCost || 0),
          0,
        );

        return {
          disponible,
          accCost,
          accUnits,
          accTypes: state.acc.length,
          phonesCost,
          phoneCount,
          total: disponible + accCost + phonesCost,
        };
      }

      window.toggleCapital = () => {
        state.capitalExpanded = !state.capitalExpanded;
        renderWallet();
      };

      function applyTheme() {
        document.documentElement.dataset.theme = state.settings.theme;
        document
          .querySelector('meta[name="theme-color"]')
          ?.setAttribute(
            "content",
            state.settings.theme === "dark" ? "#000000" : "#F5F5F7",
          );
      }

      function snapshot() {
        return JSON.parse(JSON.stringify({ phones: state.phones, acc: state.acc, hist: state.hist, movs: state.movs, receivables: state.receivables || [], voidedSales: state.voidedSales || [], wallet: state.wallet }));
      }
      export function _pushUndoImpl(label) {
        state.undoStack.push({
          label,
          snapshot: snapshot(),
          at: new Date().toISOString(),
        });
        if (state.undoStack.length > 30) state.undoStack.shift();
      }
      if (typeof window !== "undefined") window._pushUndoImpl = _pushUndoImpl;
      async function undoLast() {
        state.undoStack = Array.isArray(state.undoStack) ? state.undoStack : [];
        const entry = state.undoStack.pop();
        if (!entry) {
          showToast("No hay cambios que deshacer");
          return;
        }
        const s = entry.snapshot;
        if (!s || !Array.isArray(s.phones)) {
          showToast("No se pudo restaurar este cambio");
          return;
        }
        state.phones = s.phones;
        state.acc = s.acc;
        state.hist = s.hist;
        state.movs = s.movs;
        if (Array.isArray(s.receivables)) state.receivables = s.receivables;
        if (Array.isArray(s.voidedSales)) state.voidedSales = s.voidedSales;
        state.wallet = s.wallet;

        await saveAll();

        // Re-renderizar pantallas
        if (typeof window.render === "function") window.render(); else if (typeof renderAll === "function") renderAll();
        else {
          if (typeof renderPhones === "function") renderPhones();
          if (typeof renderAcc === "function") renderAcc();
          if (typeof renderWallet === "function") renderWallet();
        }

        if (document.getElementById("nexoStmtModal")) window.renderLedgerStatement?.();
        if (document.getElementById("nexoReceivablesModal")) window.renderReceivablesModal?.();
        if (document.getElementById("nexoImeiModal")) window.renderImeiPassport?.();
        window.updateToolsBadge?.();
        showToast("Deshecho: " + entry.label);
      }

      let toastTimers = new WeakMap();
      function _showToastImpl(msg, undoable = false) {
        const wrap = $("#toasts");
        const el = document.createElement("div");
        el.className = "toast";
        el.innerHTML =
          `<span class="msg">${esc(msg)}</span>` +
          (undoable
            ? `<button class="undo">${icon("undo", 14, 2.1)} Deshacer</button>`
            : "");
        wrap.appendChild(el);
        requestAnimationFrame(() => el.classList.add("show"));
        if (undoable)
          el.querySelector(".undo").onclick = async () => {
            closeToast(el);
            await undoLast();
          };
        const t = setTimeout(() => closeToast(el), 6500);
        toastTimers.set(el, t);
      }
      function closeToast(el) {
        clearTimeout(toastTimers.get(el));
        el.classList.remove("show");
        setTimeout(() => el.remove(), 250);
      }

      onAuthStateChanged(auth, async (user) => {
        state.userUID = user ? user.uid : null;
        if (user) {
          state.currentUser = user;
          document.getElementById("loginScreen")?.classList.add("hidden"); const _el_mainApp=document.getElementById("mainApp"); if(_el_mainApp){_el_mainApp.classList.remove("hidden"); if(_el_mainApp.style.display==="none") _el_mainApp.style.display="";} const _el_brandMark=document.getElementById("brandMark"); if(_el_brandMark){_el_brandMark.classList.remove("hidden"); if(_el_brandMark.style.display==="none") _el_brandMark.style.display="";} const _el_settingsBtn=document.getElementById("settingsBtn"); if(_el_settingsBtn){_el_settingsBtn.classList.remove("hidden"); if(_el_settingsBtn.style.display==="none") _el_settingsBtn.style.display="";} const _el_logoutBtn=document.getElementById("logoutBtn"); if(_el_logoutBtn){_el_logoutBtn.classList.remove("hidden"); if(_el_logoutBtn.style.display==="none") _el_logoutBtn.style.display="";}
          document.getElementById("mainApp")?.classList.remove("hidden");
          document.getElementById("fabBtn")?.classList.remove("hidden");
          const bottomNav = document.querySelector(".bottom-nav");
          if (bottomNav) bottomNav.classList.remove("hidden");
          try {
            if (typeof loadData === "function") await loadData(); if (typeof bootUI === "function") bootUI(); if (typeof switchTab === "function") switchTab("phones"); if (typeof setPhoneStatusFilter === "function") setPhoneStatusFilter("todos"); initSecurityGuard();
          } catch (e) {
            console.error("Error en cargarDatos:", e);
          }
          try {
            if (typeof syncExchangeRates === "function") await syncExchangeRates({ force: false });
          } catch (e) {
            console.error("Error en sincronizarTasasEnVivo:", e);
          }
          bootUI();
          switchTab("phones");
          if (typeof setPhoneStatusFilter === "function") setPhoneStatusFilter("todos"); initSecurityGuard();
        } else {
          document.getElementById("mainApp")?.classList.add("hidden");
          document.getElementById("fabBtn")?.classList.add("hidden");
          const bottomNav = document.querySelector(".bottom-nav");
          if (bottomNav) bottomNav.classList.add("hidden");
          document.getElementById("loginScreen")?.classList.remove("hidden");
        }
      });
      window.login = async (e) => {
        if (e) e.preventDefault();
        const btn = $("#loginBtn");
        const errorEl = $("#loginError");
        errorEl.classList.remove("show");
        if (btn) {
          btn.disabled = true;
          btn.textContent = "Entrando...";
        }
        try {
          const userCredential = await signInWithEmailAndPassword(
            auth,
            $("#emailInput").value.trim(),
            $("#passwordInput").value,
          );
          state.userUID = userCredential.user.uid;
          document.getElementById("loginScreen")?.classList.add("hidden"); const _el_mainApp=document.getElementById("mainApp"); if(_el_mainApp){_el_mainApp.classList.remove("hidden"); if(_el_mainApp.style.display==="none") _el_mainApp.style.display="";} const _el_brandMark=document.getElementById("brandMark"); if(_el_brandMark){_el_brandMark.classList.remove("hidden"); if(_el_brandMark.style.display==="none") _el_brandMark.style.display="";} const _el_settingsBtn=document.getElementById("settingsBtn"); if(_el_settingsBtn){_el_settingsBtn.classList.remove("hidden"); if(_el_settingsBtn.style.display==="none") _el_settingsBtn.style.display="";} const _el_logoutBtn=document.getElementById("logoutBtn"); if(_el_logoutBtn){_el_logoutBtn.classList.remove("hidden"); if(_el_logoutBtn.style.display==="none") _el_logoutBtn.style.display="";}
          document.getElementById("mainApp")?.classList.remove("hidden");
        } catch (err) {
          errorEl.classList.add("show");
        } finally {
          if (btn) {
            btn.disabled = false;
            btn.textContent = "Entrar";
          }
        }
      };
      window.logout = () => { resetSecuritySession(); return signOut(auth); };
      window.resetPassword = () => {
        const e = prompt("Ingresa tu correo para recuperar contraseña:");
        if (!e) return;
        sendPasswordResetEmail(auth, e)
          .then(() => alert("Correo enviado."))
          .catch(() => alert("Error al enviar."));
      };


      
let dataLoaded = false;
const _cacheKey = (uid) => "nexo_cache_" + uid;
const _dirtyKey = (uid) => "nexo_dirty_" + uid;

function _applySnapshot(d) {
  const c = sanitizeStatePayload(d);
  state.phones = c.phones;
  state.acc = c.acc;
  state.hist = c.hist;
  state.movs = c.movs;
  state.receivables = c.receivables || [];
  state.wallet = { ...state.wallet, ...c.wallet };
  state.settings = { ...state.settings, ...c.settings };
}

function _buildCleanPayload() {
  return sanitizeStatePayload({
    phones: state.phones, acc: state.acc, hist: state.hist, movs: state.movs,
    wallet: state.wallet, settings: state.settings, updatedAt: Date.now()
  });
}

function _updateOfflineBadge() {
  let badge = document.getElementById("offlineSyncBadge");
  if (!badge) {
    badge = document.createElement("div");
    badge.id = "offlineSyncBadge";
    badge.style.cssText = "position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:9999;padding:4px 11px;border-radius:999px;font-size:11px;font-weight:700;backdrop-filter:blur(8px);pointer-events:none;";
    document.body.appendChild(badge);
  }
  const uid = state.userUID || localStorage.getItem("nexo_last_uid");
  const isDirty = uid && localStorage.getItem(_dirtyKey(uid)) === "1";
  if (!navigator.onLine) {
    badge.style.display = "block";
    badge.style.background = "rgba(245,158,11,.22)";
    badge.style.border = "1px solid rgba(245,158,11,.45)";
    badge.style.color = "#fbbf24";
    badge.textContent = isDirty ? "Sin conexión · Cambios guardados en dispositivo" : "Modo sin conexión (Offline)";
  } else if (isDirty) {
    badge.style.display = "block";
    badge.style.background = "rgba(59,130,246,.22)";
    badge.style.border = "1px solid rgba(59,130,246,.45)";
    badge.style.color = "#60a5fa";
    badge.textContent = "Sincronizando cambios pendientes...";
  } else {
    badge.style.display = "none";
  }
}

window.syncOfflineQueue = async () => {
  const uid = state.userUID || localStorage.getItem("nexo_last_uid");
  if (!uid || !navigator.onLine) { _updateOfflineBadge(); return false; }
  if (localStorage.getItem(_dirtyKey(uid)) !== "1") { _updateOfflineBadge(); return true; }
  const raw = localStorage.getItem(_cacheKey(uid));
  if (!raw) return false;
  try {
    await Promise.race([
      setDoc(doc(db, "business_data", uid), JSON.parse(raw)),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))
    ]);
    localStorage.removeItem(_dirtyKey(uid)); runDailyCloudBackup(db, doc, setDoc, cleanData);
    _updateOfflineBadge();
    if (typeof showToast === "function") showToast("Cambios offline sincronizados en la nube");
    return true;
  } catch (e) {
    _updateOfflineBadge();
    return false;
  }
};

window.loadData = async () => {
  const uid = state.userUID || localStorage.getItem("nexo_last_uid");
  if (!uid) return;
  localStorage.setItem("nexo_last_uid", uid);
  const loader = document.getElementById("loader");
  const cachedRaw = localStorage.getItem(_cacheKey(uid));
  const isDirty = localStorage.getItem(_dirtyKey(uid)) === "1";

  if (cachedRaw) {
    try { _applySnapshot(JSON.parse(cachedRaw)); } catch (_) {}
    dataLoaded = true;
    if (typeof hooks?.render === "function") hooks.render();
  } else if (loader) loader.style.display = "grid";

  if (!navigator.onLine) {
    if (loader) loader.style.display = "none";
    _updateOfflineBadge();
    return;
  }

  if (isDirty) {
    if (loader) loader.style.display = "none";
    _updateOfflineBadge();
    await window.syncOfflineQueue();
    return;
  }

  try {
    const snap = await Promise.race([
      getDoc(doc(db, "business_data", uid)),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))
    ]);
    if (snap.exists() && localStorage.getItem(_dirtyKey(uid)) !== "1") {
      const d = snap.data();
      _applySnapshot(d);
      localStorage.setItem(_cacheKey(uid), JSON.stringify(d));
    }
    dataLoaded = true;
    if (typeof hooks?.render === "function") hooks.render();
  } catch (e) {}
  if (loader) loader.style.display = "none";
  _updateOfflineBadge();
};

window.saveData = async () => {
  const uid = state.userUID || localStorage.getItem("nexo_last_uid");
  if (!uid) return;
  const cleanData = _buildCleanPayload();
  localStorage.setItem(_cacheKey(uid), JSON.stringify(cleanData));
  localStorage.setItem(_dirtyKey(uid), "1");
  if (typeof render === "function") render();
  else if (typeof hooks?.render === "function") hooks.render();
  _updateOfflineBadge();

  if (!navigator.onLine) {
    return;
  }

  try {
    await Promise.race([
      setDoc(doc(db, "business_data", uid), cleanData),
      new Promise((_, rej) => setTimeout(() => rej(new Error("timeout")), 8000))
    ]);
    localStorage.removeItem(_dirtyKey(uid));
  } catch (e) {}
  _updateOfflineBadge();
};

window.addEventListener("offline", () => { _updateOfflineBadge(); });
window.addEventListener("online", () => { (() => { _updateOfflineBadge(); window.syncOfflineQueue(); })(); });
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "visible" && navigator.onLine) window.syncOfflineQueue();
});


export {
  renderSettings,
  renderPhones,
  renderAcc,
  renderWallet,
  renderHistory,
  bootUI,
  $,
  $$,
  firebaseConfig,
  dataLoaded,
  logout,
  auth
};

window.syncExchangeRates = syncExchangeRates;
