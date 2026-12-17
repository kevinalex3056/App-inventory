import { state, hooks } from "./state.js";
import { logout } from "./firebase-store.js";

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


export const $$ = (s, p = document) => [...p.querySelectorAll(s)];
export const $ = (s, p = document) => p.querySelector(s);
// ============================================================
// NEXO STORE PRO - UTILS & HELPERS (js/utils.js)
// ============================================================


export const ICONS = {
  file: '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/>',
  box: '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.29 7 12 12 20.71 7"/><line x1="12" y1="22" x2="12" y2="12"/>',
  phone: '<rect x="5" y="2" width="14" height="20" rx="3"/><line x1="10" y1="18" x2="14" y2="18"/>',
  plug: '<path d="M12 22v-5"/><path d="M9 7V2"/><path d="M15 7V2"/><path d="M6 13V8h12v5a4 4 0 0 1-4 4h-4a4 4 0 0 1-4-4z"/>',
  wallet: '<path d="M21 12V7H5a2 2 0 0 1 0-4h14v4"/><path d="M3 5v14a2 2 0 0 0 2 2h16v-5"/><path d="M18 12a2 2 0 0 0 0 4h4v-4Z"/>',
  coins: '<circle cx="8" cy="8" r="6"/><path d="M18.09 10.37A6 6 0 1 1 10.34 18"/><path d="M7 6h1v4"/><path d="m16.71 13.88.7.71-2.82 2.82"/>',
  chart: '<path d="M3 3v18h18"/><path d="m19 9-5 5-4-4-3 3"/>',
  settings: '<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>',
  _el_logoutBtn: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
  x: '<line x1="6" y1="6" x2="18" y2="18"/><line x1="18" y1="6" x2="6" y2="18"/>',
  undo: '<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>',
  trash: '<path d="M3 6h18"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6"/><path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  edit: '<path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.12 2.12 0 0 1 3 3L12 15l-4 1 1-4Z"/>',
  alert: '<circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2"/><path d="M12 20v2"/><path d="m4.93 4.93 1.41 1.41"/><path d="m17.66 17.66 1.41 1.41"/><path d="M2 12h2"/><path d="M20 12h2"/><path d="m6.34 17.66-1.41 1.41"/><path d="m19.07 4.93-1.41 1.41"/>',
  moon: '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/>',
  download: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  message: '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>',
  tag: '<path d="M20.59 13.41 13.42 20.58a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.83Z"/><circle cx="7" cy="7" r="1"/>',
  percentage: '<line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/>',
  refresh: '<path d="M3 12a9 9 0 0 1 15-6.7L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-15 6.7L3 16"/><path d="M3 21v-5h5"/>',
  smartphone: '<rect x="5" y="2" width="14" height="20" rx="2"/><line x1="12" y1="18" x2="12.01" y2="18"/>',
  swap: '<path d="M7 4v16"/><path d="M3 8l4-4 4 4"/><path d="M17 20V4"/><path d="M21 16l-4 4-4-4"/>',
  swapH: '<path d="M4 7h16"/><path d="M8 3 4 7l4 4"/><path d="M20 17H4"/><path d="M16 21l4-4-4-4"/>',
  zap: '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  check: '<polyline points="20 6 9 17 4 12"/>',
  chevronDown: '<polyline points="6 9 12 15 18 9"/>',
  briefcase: '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/>',
  share: '<path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/>',
  truck: '<rect x="1" y="3" width="15" height="13" rx="1"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
};

export function icon(name, size = 20, sw = 1.9) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${ICONS[name] || ""}</svg>`;
}

export function logoN(size = 20, sw = 2.6) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"><path d="M7 19V5l10 14V5"/></svg>`;
}

export const uid = () => Date.now() + Math.random().toString(36).slice(2, 7);

export const parseNum = (val) => {
  if (val === null || val === undefined || val === "") return 0;
  if (typeof val === "number") return isNaN(val) ? 0 : val;
const cleanStr = String(val).replace(",", ".").trim();
const num = parseFloat(cleanStr);
  return isNaN(num) ? 0 : num;
};

export const fMoney = (n, sym = "$") =>
  sym + parseNum(n).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export const fNum = (n) =>
  parseNum(n).toLocaleString("en-US", { maximumFractionDigits: 4 });

export const escapeHTML = (s) =>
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

export const esc = escapeHTML;

export const fmtDate = (d) =>
  new Date(d).toLocaleDateString("es", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });

export const getInventoryAge = (dateStr) => {
const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
const diff = Date.now() - d.getTime();
  return Math.floor(diff / (1000 * 60 * 60 * 24));
};

export function fmtPhone(p) {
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

export function normalizePhoneForWA(p) {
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

export const ACCOUNTS = {
  usd: { label: "Efectivo USD", sym: "$", cur: "USD" },
  cop: { label: "Efectivo COP", sym: "$", cur: "COP" },
  usdt: { label: "USDT", sym: "$", cur: "USDT" },
  zinli: { label: "Zinli", sym: "$", cur: "Zinli" },
  mercantil: { label: "Mercantil Bs", sym: "Bs", cur: "VES" },
  bdv: { label: "Bco Venezuela", sym: "Bs", cur: "VES" },
  bs_cash: { label: "Efectivo Bs", sym: "Bs", cur: "VES" },
};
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

export { getStatusBadge };
