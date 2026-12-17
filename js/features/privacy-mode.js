const PRIV_KEY = "nexo_privacy_mode";
const _origMap = new WeakMap();
const _pillEls = new Set();
const _hiddenEls = new Set();
const _stripEls = new Set();
const _sellEls = new Set();
let _applying = false, _pendingRaf = null, _obs = null;

const EYE_OPEN = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
const EYE_OFF = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`;

const PRIV_LABEL = /^(VALOR INVENTARIO.*|INVERSI[OÓ]N.*|%?\s*GANANCIA.*|COSTO.*|UTILIDAD.*|MARGEN.*|ROI.*|PATRIMONIO.*|CAPITAL.*|LIQUIDEZ.*|SALDO.*|TOTAL\s*(?:EN\s*)?CAJA.*|BALANCE.*|POR COBRAR.*|POR PAGAR.*|GASTOS.*|EGRESOS.*|COMPRAS.*|INGRESO[S]?.*|EFECTIVO(?:\s+(?:USD|COP|BS))?|BINANCE.*|USDT.*|ZINLI.*|MERCANTIL.*|BANESCO.*|BDV.*|PAYPAL.*|BOL[IÍ]VARES.*|PESOS.*)$/i;
const PUBLIC_LABEL = /(TASA|BCV|P2P|BRECHA|PROYECTADO|PVP|VENTA\s*TOTAL|COP\s*\/\s*USD)/i;
const WHOLE_VAL_RE = /([+-]?\s*(?:US\$|\$|Bs\.?\s*|COP\s*)[\d.,]+|[+-]?[\d.,]+%|\b[\d.,]+\s*USDT\b)/gi;

export function isPrivacyOn() {
  return sessionStorage.getItem(PRIV_KEY) === "1";
}

function _injectStyles() {
  if (document.getElementById("nexoPrivacyCss")) return;
  const st = document.createElement("style");
  st.id = "nexoPrivacyCss";
  st.textContent = `
    .nexo-priv-hide{display:none!important}
    .nexo-priv-pill{display:inline-flex!important;align-items:center;padding:1px 9px;border-radius:7px;background:rgba(148,163,184,.14);border:1px solid rgba(148,163,184,.16);color:#94a3b8!important;letter-spacing:2.4px;font-size:.82em!important;line-height:1.45;user-select:none}
    .nexo-priv-strip{display:flex!important;grid-template-columns:1fr!important}
    .nexo-priv-sell{flex:1 1 100%!important;width:100%!important;grid-column:1 / -1!important;display:flex!important;flex-direction:row!important;align-items:center!important;justify-content:space-between!important;padding:10px 14px!important;background:linear-gradient(90deg,rgba(16,185,129,.08),rgba(59,130,246,.07))!important;border-color:rgba(16,185,129,.22)!important;gap:10px}
    .nexo-priv-sell::after{content:"Precio final";font-size:10.5px;font-weight:700;padding:3px 9px;border-radius:99px;background:rgba(16,185,129,.14);color:#34d399;border:1px solid rgba(16,185,129,.26);letter-spacing:.2px;order:2}
    .nexo-priv-sell>*:first-child{order:0}
    .nexo-priv-sell>*:nth-child(2){order:1;font-size:19px!important;margin:0 auto 0 6px!important}
    .nexo-priv-sell>*:nth-child(3){display:none!important}
  `;
  document.head.appendChild(st);
}

function _walkText(el, fn) {
  const tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let n;
  while ((n = tw.nextNode())) {
    if (n.nodeValue && n.nodeValue.trim()) fn(n);
  }
}

function _setNodeText(tn, next) {
  if (!_origMap.has(tn)) _origMap.set(tn, tn.nodeValue);
  if (tn.nodeValue !== next) tn.nodeValue = next;
}

function _restoreAll(root) {
  _walkText(root, (tn) => {
    if (_origMap.has(tn)) { tn.nodeValue = _origMap.get(tn); _origMap.delete(tn); }
  });
  _pillEls.forEach((e) => e.classList.remove("nexo-priv-pill")); _pillEls.clear();
  _hiddenEls.forEach((e) => e.classList.remove("nexo-priv-hide")); _hiddenEls.clear();
  _stripEls.forEach((e) => e.classList.remove("nexo-priv-strip")); _stripEls.clear();
  _sellEls.forEach((e) => e.classList.remove("nexo-priv-sell")); _sellEls.clear();
}

function _applyShowcaseCards(root) {
  root.querySelectorAll("div, span").forEach((el) => {
    if (el.children.length > 0) return;
    const t = (el.textContent || "").trim();
    if (/^ROI\s+[+-]?[\d.,]+%$/i.test(t) || /^[+-]?[\d.,]+%\s*Margen$/i.test(t)) {
      el.classList.add("nexo-priv-hide"); _hiddenEls.add(el);
      return;
    }
    if (!/^COSTO$/i.test(t)) return;
    const costBox = el.parentElement;
    const strip = costBox?.parentElement;
    if (!costBox || !strip || strip.children.length !== 3) return;
    const kids = [...strip.children];
    const sellBox = kids.find((k) => /\bVENTA\b/i.test(k.textContent || ""));
    const profBox = kids.find((k) => /\bGANANCIA\b/i.test(k.textContent || ""));
    if (!sellBox || !profBox) return;
    strip.classList.add("nexo-priv-strip"); _stripEls.add(strip);
    costBox.classList.add("nexo-priv-hide"); _hiddenEls.add(costBox);
    profBox.classList.add("nexo-priv-hide"); _hiddenEls.add(profBox);
    sellBox.classList.add("nexo-priv-sell"); _sellEls.add(sellBox);
  });
}

export function applyPrivacyMask() {
  if (_applying) return;
  const root = document.getElementById("mainApp");
  if (!root) return;
  _applying = true;
  if (_obs) _obs.disconnect();
  try {
    const on = isPrivacyOn();
    if (!on) {
      _restoreAll(root);
    } else {
      _applyShowcaseCards(root);
      root.querySelectorAll(".nexo-sensitive").forEach((el) => {
        if (el.closest(".nexo-priv-hide")) return;
        _walkText(el, (tn) => {
          const base = _origMap.has(tn) ? _origMap.get(tn) : tn.nodeValue;
          if (WHOLE_VAL_RE.test(base)) {
            _setNodeText(tn, "••••");
            if (tn.parentElement) { tn.parentElement.classList.add("nexo-priv-pill"); _pillEls.add(tn.parentElement); }
          }
        });
      });
      root.querySelectorAll("div, span").forEach((el) => {
        if (el.closest(".nexo-priv-hide, .nexo-priv-sell")) return;
        if (![...el.children].every((c) => c.tagName.toLowerCase() === "svg")) return;
        const txt = (el.textContent || "").trim();
        if (!txt || !PRIV_LABEL.test(txt) || PUBLIC_LABEL.test(txt)) return;
        const parent = el.parentElement;
        if (!parent || parent.children.length > 6) return;
        [...parent.children].forEach((sib) => {
          if (sib === el) return;
          _walkText(sib, (tn) => {
            const base = _origMap.has(tn) ? _origMap.get(tn) : tn.nodeValue;
            if (!WHOLE_VAL_RE.test(base)) return;
            WHOLE_VAL_RE.lastIndex = 0;
            const cleaned = base.trim();
            if (cleaned.replace(WHOLE_VAL_RE, "").replace(/[·•\s\-+]/g, "").length === 0) {
              _setNodeText(tn, "••••");
              if (tn.parentElement) { tn.parentElement.classList.add("nexo-priv-pill"); _pillEls.add(tn.parentElement); }
            }
          });
        });
      });
      _walkText(root, (tn) => {
        if (tn.parentElement?.closest(".nexo-priv-hide, .nexo-priv-sell")) return;
        const base = _origMap.has(tn) ? _origMap.get(tn) : tn.nodeValue;
        const next = base
          .replace(/Costo\s*(?:US\$|\$)\s*[\d.,]+\s*[·•|\-–]\s*/gi, "")
          .replace(/(\bPagar\s+env[ií]o)\s*\(\$[\d.,]+\)/gi, "$1");
        if (next !== base) _setNodeText(tn, next);
      });
    }
    const btn = document.getElementById("btnPrivacyToggle");
    if (btn) {
      const s = on ? "1" : "0";
      if (btn.classList.contains("active") !== on) btn.classList.toggle("active", on);
      if (btn.dataset.privState !== s) {
        btn.dataset.privState = s;
        btn.title = on ? "Salir de Modo Cliente" : "Activar Modo Cliente (ocultar costos y balances)";
        btn.innerHTML = on ? EYE_OFF : EYE_OPEN;
      }
    }
  } finally {
    if (_obs) _obs.observe(root, { childList: true, subtree: true });
    _applying = false;
  }
}

export function togglePrivacyMode() {
  sessionStorage.setItem(PRIV_KEY, isPrivacyOn() ? "0" : "1");
  applyPrivacyMask();
  window.showToast?.(isPrivacyOn() ? "Modo Cliente activo · Costos ocultos" : "Modo Privacidad desactivado");
}

export function initPrivacyMode() {
  _injectStyles();
  const main = document.getElementById("mainApp");
  if (_obs) _obs.disconnect();
  if (main) {
    _obs = new MutationObserver(() => {
      if (_pendingRaf) return;
      _pendingRaf = requestAnimationFrame(() => { _pendingRaf = null; applyPrivacyMask(); });
    });
    _obs.observe(main, { childList: true, subtree: true });
  }
  applyPrivacyMask();
}
window.togglePrivacyMode = togglePrivacyMode;
