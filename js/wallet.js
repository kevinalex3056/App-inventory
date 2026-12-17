import { state, hooks } from "./state.js";
import { $, $$, firebaseConfig, dataLoaded } from "./firebase-store.js";
import { renderSettings } from "./modals.js";
import { renderPhones } from "./phones.js";
import { renderAcc } from "./accessories.js";
import { calcTradeInBalance } from "./features/trade-in.js";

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

const renderHistory = (...a) => hooks.renderHistory?.(...a);
const bootUI = (...a) => hooks.bootUI?.(...a);

function itemCostForGap() { return 0; }
function calcGapVal() { return "0%"; }

function renderWallet() {
        const capital = calculateCapital();
        const recent = (window.NexoLedger ? window.NexoLedger.getSortedMovs().slice(0, 12) : state.movs.slice(-12).reverse());
        const gapInfo = typeof calcExchangeGap === "function" 
          ? calcExchangeGap(state.wallet.rateBcv, state.wallet.rateP2P)
          : { gapPct: 0 };
        const gapLabel = gapInfo.gapPct > 0 ? `+${gapInfo.gapPct.toFixed(1)}%` : "0%";
        // Calcular total de envíos pendientes en inventario
        const pendingShipTotal =
          state.phones
            .filter((p) => p.shipStatus === "pendiente")
            .reduce((sum, p) => sum + (+p.ship || 0), 0) +
          state.acc
            .filter((a) => a.shipStatus === "pendiente")
            .reduce((sum, a) => sum + (+a.ship || 0), 0);

        /* Dashboard del header — compacto de Caja */
        $("#dashGrid").style.display = "none";
        const viewWallet = $("#view-wallet");
        viewWallet.innerHTML = `
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:14px">
      <div class="card" onclick="toggleCapital()" style="margin:0;padding:14px;cursor:pointer;background:var(--bg-surface);border:1px solid ${state.capitalExpanded ? "var(--accent)" : "var(--border-color)"};transition:border-color .2s">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
          <div class="lbl" style="color:var(--accent);font-size:11px;display:flex;align-items:center;gap:4px;margin:0">${icon("briefcase", 11)} Capital Total</div>
          <span style="display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:600;color:var(--accent);background:rgba(59,130,246,.12);padding:2px 6px;border-radius:999px">
            Desglose <span style="display:inline-block;transition:transform .2s;transform:rotate(${state.capitalExpanded ? "180deg" : "0deg"})">▾</span>
          </span>
        </div>
        <div class="val" style="font-size:20px;margin-top:6px;font-variant-numeric:tabular-nums">${fMoney(capital.total)}</div>
      </div>

      <div class="card" onclick="togglePending()" style="margin:0;padding:14px;cursor:pointer;background:var(--bg-surface);border:1px solid ${state.pendingExpanded ? "#f59e0b" : "var(--border-color)"};transition:border-color .2s">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:6px">
          <div class="lbl" style="color:#f59e0b;font-size:11px;display:flex;align-items:center;gap:4px;margin:0">${icon("truck", 11)} Envíos Pendientes</div>
          <span style="display:inline-flex;align-items:center;gap:3px;font-size:10px;font-weight:600;color:#f59e0b;background:rgba(245,158,11,.12);padding:2px 6px;border-radius:999px">
            Detalle <span style="display:inline-block;transition:transform .2s;transform:rotate(${state.pendingExpanded ? "180deg" : "0deg"})">▾</span>
          </span>
        </div>
        <div class="val" style="font-size:20px;margin-top:6px;color:#f59e0b;font-variant-numeric:tabular-nums">${fMoney(pendingShipTotal)}</div>
      </div>
    </div>

    ${state.pendingExpanded ? `
      <div class="capital-breakdown" style="margin-bottom:14px;border:1px solid rgba(245,158,11,.35);border-radius:var(--radius);overflow:hidden">
        <div class="cap-row" style="background:rgba(245,158,11,.08);font-weight:600;font-size:11px;color:#f59e0b">
          <span>EQUIPOS / ACCESORIOS CON ENVÍO PENDIENTE</span>
          <span>COSTO ENVÍO</span>
        </div>
        ${[
          ...state.phones.filter((p) => p.shipStatus === "pendiente").map((p) => ({ kind: "Equipo", name: p.model || p.name || "Equipo", sub: p.imei ? "IMEI: " + p.imei : (p.spec || ""), ship: +p.ship || 0 })),
          ...state.acc.filter((a) => a.shipStatus === "pendiente").map((a) => ({ kind: "Accesorio", name: a.name || "Accesorio", sub: (a.qty || 0) + " uds", ship: +a.ship || 0 }))
        ].map((it) => `
          <div class="cap-row">
            <div style="display:flex;flex-direction:column;gap:2px">
              <span style="font-weight:700;font-size:13px;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(it.name)}</span><span style="display:inline-block;width:fit-content;padding:1px 6px;border-radius:999px;font-size:9.5px;font-weight:700;background:rgba(59,130,246,.14);color:#60a5fa;margin-top:2px">${it.kind}</span>
              ${it.sub ? `<span style="font-size:11px;color:var(--muted)">${esc(it.sub)}</span>` : ""}
            </div>
            <span style="font-weight:700;color:#f59e0b;font-variant-numeric:tabular-nums">${fMoney(it.ship)}</span>
          </div>
        `).join("") || `<div class="cap-row"><span style="color:var(--muted)">Sin envíos pendientes</span><span>$0</span></div>`}
      </div>
    ` : ""}

    ${state.capitalExpanded ? `
      <div class="capital-breakdown" style="margin-bottom:14px;border:1px solid var(--border);border-radius:var(--radius)">
        <div class="cap-row">
          <span class="cap-dot green"></span>
          <span class="cap-name">Disponible en caja</span>
            <span class="cap-val">${fMoney(capital.disponible)}</span>
          </div>
          <div class="cap-row">
            <span class="cap-dot blue"></span>
            <span class="cap-name">Equipos en stock</span>
            <span class="cap-val">${fMoney(capital.phonesCost)}</span>
          </div>
          <div class="cap-row">
            <span class="cap-dot purple"></span>
            <span class="cap-name">Accesorios</span>
            <span class="cap-val">${fMoney(capital.accCost)}</span>
          </div>
        </div>
      `
        : ""
    }

    <div class="rates-bar">
      <div class="rate-pill" onclick="updateBcvRate()">
        <div class="edit-mini">${icon("edit", 12)}</div>
        <div class="lbl" style="color:var(--accent)">${icon("refresh", 10)} Tasa BCV</div>
        <div class="val" style="color:var(--accent);font-size:15px">${fNum(state.wallet.rateBcv)} Bs</div>
        <div class="hint">Oficial BCV</div>
      </div>
      <div class="rate-pill p2p" onclick="updateP2PRate()">
        <div class="edit-mini">${icon("edit", 12)}</div>
        <div class="lbl" style="color:var(--green)">${icon("zap", 10)} Binance P2P</div>
        <div class="val" style="color:var(--green);font-size:15px">${fNum(state.wallet.rateP2P)} Bs</div>
        <div class="hint">Mercado</div>
      </div>
      <div class="rate-pill" onclick="updateRate()">
        <div class="edit-mini">${icon("edit", 12)}</div>
        <div class="lbl" style="color:var(--amber)">${icon("coins", 10)} Tasa COP</div>
        <div class="val" style="color:var(--amber);font-size:15px">${fMoney(state.wallet.rate, "$")}</div>
        <div class="hint">COP / USD</div>
      </div>
      <div class="rate-pill" onclick="typeof openExchangeGapModal === 'function' ? openExchangeGapModal() : null" style="border-color:var(--accent);background:var(--ambient-glow)">
        <div class="edit-mini">${icon("zap", 12)}</div>
        <div class="lbl" style="color:var(--purple)">${icon("percentage", 10)} Brecha</div>
        <div class="val" style="color:var(--purple);font-size:14px">${gapLabel}</div>
        <div class="hint">Protección</div>
      </div>
    </div>

    <div class="wallet-grid">
      <div class="wallet-card">
        <div class="cur">${icon("wallet", 11)} Efectivo USD</div>
        <div class="amt">${fMoney(state.wallet.usd)}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} USDT</div>
        <div class="amt">${fMoney(state.wallet.usdt)}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("wallet", 11)} Zinli</div>
        <div class="amt">${fMoney(state.wallet.zinli)}</div>
        <div class="hint" style="font-size:10px;color:var(--faint);margin-top:2px">≈ $${fNum(state.wallet.zinli / (state.wallet.usdtZinli || 1))}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} Mercantil Bs</div>
        <div class="amt" style="font-size:16px">${fNum(state.wallet.mercantil)} Bs</div>
        <div class="hint" style="font-size:10px;color:var(--green);margin-top:2px;font-variant-numeric:tabular-nums">≈ $${fNum(state.wallet.mercantil / (state.wallet.rateP2P || 1))}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} Bco. Venezuela</div>
        <div class="amt" style="font-size:16px">${fNum(state.wallet.bdv)} Bs</div>
        <div class="hint" style="font-size:10px;color:var(--green);margin-top:2px;font-variant-numeric:tabular-nums">≈ $${fNum(state.wallet.bdv / (state.wallet.rateP2P || 1))}</div>
      </div>
      <div class="wallet-card">
        <div class="cur">${icon("coins", 11)} Efectivo Bs</div>
        <div class="amt" style="font-size:16px">${fNum(state.wallet.bs_cash)} Bs</div>
        <div class="hint" style="font-size:10px;color:var(--green);margin-top:2px;font-variant-numeric:tabular-nums">≈ $${fNum(state.wallet.bs_cash / (state.wallet.rateP2P || 1))}</div>
      </div>
      <div class="wallet-card total" style="grid-column:1/-1">
        <div class="cur">${icon("coins", 11)} Equivalente COP</div>
        <div class="amt" style="font-size:22px;font-variant-numeric:tabular-nums">${fMoney(state.wallet.cop, "$")} COP</div>
      </div>
    </div>

    <div class="wallet-actions">
      <button class="btn primary" onclick="newWalletMove()">${icon("plus", 16)} Movimiento</button>
      <button class="btn ghost" onclick="newTransfer()" style="border-color:var(--accent);color:var(--accent)">${icon("swap", 16)} Transferir</button>
    </div>
    <div class="wallet-actions" style="grid-template-columns:1fr">
      <button class="btn ghost" onclick="newTransfer('usdt','zinli')" style="border-color:var(--purple);color:var(--purple)">
        ${icon("zap", 15)} P2P rápido: USDT ↔ Zinli
      </button>
    </div>

    <div class="section-title">Movimientos recientes</div>
    <div class="card" style="padding:6px 14px; margin-bottom: 8px;">
      ${
        recent.length
          ? recent.map((m) => renderMoveItem(m)).join("")
          : `<div style="padding:24px;text-align:center;color:var(--muted);font-size:13px">Sin movimientos aún</div>`
      }
    </div>
  `;
      }

      function renderMoveItem(m) {
        if (m.type === "transfer") {
          const from = ACCOUNTS[m.from]?.label || m.from;
          const to = ACCOUNTS[m.to]?.label || m.to;
          const isP2P =
            (m.from === "usdt" && m.to === "zinli") ||
            (m.from === "zinli" && m.to === "usdt");
          return `
      <div class="h-item">
        <div class="left">
          <div class="l1">
            <span class="${isP2P ? "tag-p2p" : "tag-swap"}">${isP2P ? icon("zap", 10, 2.6) : icon("swap", 10, 2.6)} ${isP2P ? "P2P" : "TRANSF"}</span>
            ${esc(from)} → ${esc(to)}
          </div>
          <div class="l2">${fmtDate(m.date)}</div>
        </div>
        <div class="right">
          <div class="amt">−${fMoney(m.amt)}</div>
          <div class="prof">+${fMoney(m.amtIn)}</div>
          ${m.reversed || m.eventType === "reverso" || (window.NexoLedger && window.NexoLedger.classifyMove(m) === "reverso") ? "" : `<button class="btn ghost sm" style="margin-top:4px" onclick="undoMove('${m.id}')">${icon("undo", 11)}</button>`}
        </div>
      </div>`;
        }
        return `
    <div class="h-item">
      <div class="left">
        <div class="l1">${m.reversed ? '<span style="font-size:9px;color:#fca5a5;margin-right:4px">[REV]</span>' : m.eventType === "reverso" ? '<span style="font-size:9px;color:#fde68a;margin-right:4px">[CONTRA]</span>' : ""}${esc(m.desc)}</div>
        <div class="l2">${fmtDate(m.date)}${m.acc ? ` · ${esc(m.acc.toUpperCase())}` : ""}</div>
      </div>
      <div class="right">
        <div class="amt ${m.reversed ? "" : m.type === "gasto" ? "neg" : "pos"}" style="${m.reversed ? "opacity:.5;text-decoration:line-through" : ""}">${m.type === "gasto" ? "−" : "+"}${fMoney(Number(m.amt) > 0 ? m.amt : (Number(m.amount) > 0 ? m.amount : (Number(m.usdEquiv) > 0 ? m.usdEquiv : 0)))}${m.bsAmt ? ` <small style="font-size:10px;opacity:.75">(Bs ${Number(m.bsAmt).toFixed(0)})</small>` : ""}</div>
        ${m.reversed || m.eventType === "reverso" || (window.NexoLedger && window.NexoLedger.classifyMove(m) === "reverso") ? "" : `<button class="btn ghost sm" style="margin-top:4px" onclick="undoMove('${m.id}')">${icon("undo", 11)}</button>`}
      </div>
    </div>`;
      }

export {
  renderHistory,
  bootUI,
  renderWallet,
  renderMoveItem
};

export function calculateCapital() {
  const w = state.wallet || {};
  const rates = state.settings?.rates || {};
  const bcv = Number(w.rateBcv || rates.bcv) || 1;
  const p2p = Number(w.rateP2P || w.rateParalelo || rates.p2p) || bcv;
  const copRate = Number(w.rate || rates.cop) || 1;

  const usdDirect = (Number(w.usd) || 0) + (Number(w.cashUsd) || 0) + (Number(w.zinli) || 0);
  const usdtAmt = Number(w.usdt) || 0;
  const bsTotal = (Number(w.mercantil) || 0) + (Number(w.mercantilBs) || 0)
    + (Number(w.bdv) || 0) + (Number(w.vzlaBs) || 0)
    + (Number(w.bs_cash) || 0) + (Number(w.cashBs) || 0);
  const bsInUsd = bsTotal / (p2p || bcv || 1);
  const copInUsd = (Number(w.cop) || 0) / copRate;

  const disponible = usdDirect + usdtAmt + bsInUsd + copInUsd;

  const phonesCost = (state.phones || []).reduce((sum, p) => {
    const cost = Number(p.cost) || 0;
    const ship = p.shipStatus === "pagado" ? (Number(p.ship) || 0) : 0;
    const extra = Number(p.extraCost || p.repairCost) || 0;
    return sum + cost + ship + extra;
  }, 0);

  const accCost = (state.acc || []).reduce((sum, a) => {
    const qty = Number(a.qty) || 0;
    const cost = Number(a.cost) || 0;
    const ship = a.shipStatus === "pagado" ? (Number(a.ship) || 0) : 0;
    return sum + (cost * qty) + ship;
  }, 0);

  const pending = [
    ...(state.phones || []).filter((p) => p.shipStatus === "pendiente").map((p) => Number(p.ship) || 0),
    ...(state.acc || []).filter((a) => a.shipStatus === "pendiente").map((a) => Number(a.ship) || 0),
  ].reduce((acc, v) => acc + v, 0);

  const total = disponible + phonesCost + accCost;
  return { total, disponible, phonesCost, accCost, usd: usdDirect + usdtAmt, bs: bsInUsd, cop: copInUsd, pending };
}
