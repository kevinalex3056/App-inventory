const _w = typeof window !== "undefined" ? window : globalThis;
function _ensureFallbacks() {
  if (typeof _w.saveAll !== "function") _w.saveAll = async (...a) => _w.saveData ? _w.saveData(...a) : _w.hooks?.saveAll?.(...a);
  if (typeof _w.pushUndo !== "function") _w.pushUndo = (l, s) => { if (typeof _w._pushUndoImpl === "function") return _w._pushUndoImpl(l, s); if (_w.state) { _w.state.undoStack = _w.state.undoStack || []; _w.state.undoStack.push({ l, s, at: Date.now() }); } };
  if (typeof _w.showToast !== "function") _w.showToast = (m) => _w.hooks?.toast?.(m) || (m && console.log("[Aviso]", m));
  if (typeof _w.applyTheme !== "function") _w.applyTheme = (t) => { const m = t || _w.state?.settings?.theme || "dark"; if (_w.state?.settings) _w.state.settings.theme = m; document.documentElement.setAttribute("data-theme", m); document.body?.classList.toggle("light-theme", m === "light"); try { localStorage.setItem("theme", m); } catch (_) {} _w.hooks?.applyTheme?.(m); };
  if (typeof _w.calcConvert !== "function") _w.calcConvert = (f, t, a) => { const n = Number(a) || 0; if (!n || f === t) return { out: n, rateLabel: "—", isP2P: false }; const w = _w.state?.wallet || {}, r = _w.state?.settings?.rates || {}, bcv = Number(w.rateBcv || r.bcv) || 1, p2p = Number(w.rateP2P || r.p2p) || bcv, cop = Number(w.rate || r.cop) || 1, bs = ["mercantil", "bdv", "bs_cash"], isP2P = f === "usdt" || t === "usdt" || bs.includes(f) || bs.includes(t), rate = isP2P ? p2p : bcv; const toUsd = (v, x) => x === "cop" ? v / cop : bs.includes(x) ? v / rate : v, fromUsd = (u, x) => x === "cop" ? u * cop : bs.includes(x) ? u * rate : u; return { out: fromUsd(toUsd(n, f), t), rateLabel: t === "cop" || f === "cop" ? `1 USD ≈ ${cop} COP` : (bs.includes(t) || bs.includes(f)) ? `1 USD ≈ ${rate} Bs` : "1 : 1", isP2P }; };
}
_ensureFallbacks();
if (!_w.__nexoGuard) { _w.__nexoGuard = true; _w.addEventListener("error", (e) => { _ensureFallbacks(); if (e?.message) console.error("[Guard]", e.message); }); _w.addEventListener("unhandledrejection", (e) => { _ensureFallbacks(); if (e?.reason) console.error("[GuardPromise]", e.reason); }); }
export { _ensureFallbacks };
