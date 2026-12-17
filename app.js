import "./js/features/crm.js";
import "./js/features/imei-passport.js";
import "./js/features/ledger.js";
import "./js/features/ledger-statement.js";
import "./js/features/import-batches.js";
import "./js/features/rate-calculator.js";
import { initPrivacyMode } from "./js/features/privacy-mode.js";
import { injectHeaderActions } from "./js/features/tools-drawer.js";
import "./js/features/receivables.js";
import { initMobileSwipeNav } from "./js/features/mobile-gestures.js";
import "./js/core-bridge.js";
import { syncExchangeRates } from "./js/firebase-store.js";
import { getStatusBadge } from "./js/utils.js";
import * as Utils from "./js/utils.js";
import { state, hooks } from "./js/state.js";
import * as Core from "./js/firebase-store.js";
import * as Modals from "./js/modals.js";
import * as Phones from "./js/phones.js";
import * as Acc from "./js/accessories.js";
import * as Wallet from "./js/wallet.js";
import * as History from "./js/history.js";
import * as ExchangeGap from "./js/features/exchange-gap.js";
import * as PnLReport from "./js/features/pnl-report.js";
import { $, $$, firebaseConfig, dataLoaded } from "./js/firebase-store.js";
import { renderSettings } from "./js/modals.js";
import { renderPhones } from "./js/phones.js";
import { renderAcc } from "./js/accessories.js";
import { renderWallet } from "./js/wallet.js";
import { renderHistory } from "./js/history.js";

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


Object.assign(hooks, Modals, Phones, Acc, Wallet, History, ExchangeGap, PnLReport, { bootUI: (...a) => bootUI(...a) });

function bootUI() {
        $("#loginLogo").innerHTML = logoN(30, 2.4);
        $("#brandMark").innerHTML = logoN(20, 2.7);
        $("#settingsBtn").innerHTML = icon("settings", 18);
        $("#logoutBtn").innerHTML = icon("logout", 18);
        $("#searchIcon").innerHTML = icon("search", 16, 2);
        $("#fabBtn").innerHTML = icon("plus", 22, 2.4);
        ["phones", "acc", "wallet", "history", "settings"].forEach((t) => {
          const el = document.getElementById("navIcons-" + t);
          const ic = {
            phones: "phone",
            acc: "plug",
            wallet: "wallet",
            history: "chart",
            settings: "settings",
          }[t];
          if (el) el.innerHTML = icon(ic, 20, 1.9);
        });
        render();
      }

      window.switchTab = (tab, ev) => {
        state.currentTab = tab;
        state.searchQ = "";
        const si = $("#searchInput");
        if (si) si.value = "";
        $$(".nav-item").forEach((el) =>
          el.classList.toggle("active", el.dataset.tab === tab),
        );
        $$(".view").forEach((el) => {
          el.classList.toggle("active", el.id === "view-" + tab);
          if (el.id === "view-" + tab) {
            el.style.animation = 'none';
            el.offsetHeight; 
            el.style.animation = null;
          }
        });
        const showSearch = tab === "phones" || tab === "acc";
        $("#searchWrap").style.display = showSearch ? "flex" : "none";
        const fab = $("#fabBtn");
        fab.classList.toggle("hide", tab === "history" || tab === "settings");
        render();
      };

      window.render = render;
      function render() {
        state.searchQ = ($("#searchInput")?.value || "").toLowerCase().trim();
        $("#brandName").textContent = state.settings.businessName || "Mi Negocio";
        try {
          if (state.currentTab === "phones") renderPhones();
          if (state.currentTab === "acc") renderAcc();
          if (state.currentTab === "wallet") renderWallet();
          if (state.currentTab === "history") renderHistory();
          if (state.currentTab === "settings") renderSettings();
          updateHeaderSub();
        } catch (e) {
          console.error("Render error in tab " + state.currentTab, e);
        }
      }
      function updateHeaderSub() {
        const map = {
          phones: `${state.phones.length} equipos en inventario`,
          acc: `${state.acc.length} tipos de accesorios`,
          wallet: `Capital: ${fMoney(calculateCapital().total)}`,
          history: `${state.hist.length} ventas registradas`,
          settings: "Preferencias de la aplicación",
        };
        $("#headerSub").textContent = map[state.currentTab] || "";
      }

      window.setPhoneStatusFilter = (st) => {
        state.phoneStatusFilter = st;
        renderPhones();
      };

      window.toggleCatalogSelect = (id) => {
        state.catalogSelectedIds[id] = !state.catalogSelectedIds[id];
        renderPhones();
      };

hooks.bootUI = bootUI;
hooks.render = render;
hooks.updateHeaderSub = updateHeaderSub;
Object.assign(window, Utils, Core, Phones, Acc, Wallet, History, Modals, { bootUI, render, updateHeaderSub });

initMobileSwipeNav();

setTimeout(() => { injectHeaderActions(); initPrivacyMode(); }, 300);

import "./js/features/receipt-generator.js";

import "./js/features/receipt-config.js";
window.renderSettings = renderSettings;
