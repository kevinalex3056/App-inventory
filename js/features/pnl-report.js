import { state } from "../state.js";
import { $, fMoney, fNum, esc, icon } from "../utils.js";

const MONTH_NAMES = {
  "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
  "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
  "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre"
};

/**
 * Extrae dinámicamente los meses (YYYY-MM) con actividad registrada.
 */
export function getAvailableMonths() {
  const dates = [];
  (state?.hist || []).forEach(h => { if (h?.date) dates.push(h.date.substring(0, 7)); });
  (state?.movs || []).forEach(m => { if (m?.date) dates.push(m.date.substring(0, 7)); });

  const unique = [...new Set(dates)].filter(m => /^\d{4}-\d{2}$/.test(m)).sort().reverse();
  const currentKey = new Date().toISOString().substring(0, 7);

  if (!unique.includes(currentKey)) {
    unique.unshift(currentKey);
  }

  return unique.map(m => {
    const [y, mm] = m.split("-");
    return { key: m, label: `${MONTH_NAMES[mm] || mm} ${y}` };
  });
}

/**
 * Calcula el Estado de Resultados (P&L) para el período seleccionado.
 */
export function calculateMonthlyPnL(monthKey = null) {
  const activeMonth = monthKey || window.pnlSelectedMonth || new Date().toISOString().substring(0, 7);
  const isAll = activeMonth === "all";

  // Filter sales
  const sales = (state?.hist || []).filter(h => {
    if (!h?.date) return false;
    return isAll || h.date.substring(0, 7) === activeMonth;
  });

  // Filter moves (gastos)
  const movs = (state?.movs || []).filter(m => {
    if (!m?.date) return false;
    return isAll || m.date.substring(0, 7) === activeMonth;
  });

  // Ingresos Brutos & Costo de Venta (COGS)
  let grossRevenue = 0;
  let cogs = 0;
  let phonesCount = 0;
  let accCount = 0;

  sales.forEach(h => {
    const sell = Number(h.sell) || 0;
    const cost = Number(h.cost) || 0;
    const ship = Number(h.ship) || 0;
    const extraCost = Number(h.extraCost || h.snapshot?.extraCost || 0);

    grossRevenue += sell;
    cogs += (cost + ship + extraCost);

    if (h.type === "phone") phonesCount++;
    else accCount += (Number(h.qtySold) || 1);
  });

  const grossProfit = grossRevenue - cogs;
  const grossMarginPct = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;

  // Gastos Operativos de Caja (excluyendo compras directas de inventario)
  let opex = 0;
  const opexByCat = {};
  const reversedIds = new Set();
  (state?.movs || []).forEach(x => { if (x?.reversesId) reversedIds.add(String(x.reversesId)); });
  movs.forEach(m => {
    if (m.reversed || reversedIds.has(String(m.id)) || m.eventType === "reverso" || m.affectsPnL === false || m.type !== "gasto" || m.isNewProduct) return;
    const L = window.NexoLedger;
    const ev = L ? L.classifyMove(m) : null;
    if (ev && L.NON_OPEX_EVENTS?.has(ev)) return;
    if (L?.LEGACY_NON_OPEX_CATS?.has(m.cat)) return;
    if (["Compra Equipo", "Compra Accesorio", "Ajuste Stock", "Envío", "Taller / Reparación", "Importación / Compra", "Contra-asiento", "Reintegro", "Saldo Inicial", "Ajuste Arqueo"].includes(m.cat)) return;
    if (/^(compra\s+(usa|equipo|accesorio|inventario)\b|flete\s+(ve|usa|lote)\b|pago env[ií]o pendiente:|reversi[oó]n al borrar cuenta:|reverso\b|anulaci[oó]n venta:)/i.test(String(m.desc || ""))) return;
    const amt = L ? L.moveUsdEquiv(m) : (Number(m.amt || m.amount) || 0);
    if (amt > 0) { opex += amt; const catName = m.cat || m.desc || "Gastos Varios"; opexByCat[catName] = (opexByCat[catName] || 0) + amt; }
  });

  const netProfit = grossProfit - opex;
  const netMarginPct = grossRevenue > 0 ? (netProfit / grossRevenue) * 100 : 0;

  return {
    monthKey: activeMonth,
    isAll,
    salesCount: sales.length,
    phonesCount,
    accCount,
    grossRevenue,
    cogs,
    grossProfit,
    grossMarginPct,
    opex,
    opexByCat,
    netProfit,
    netMarginPct
  };
}

/**
 * Renderiza el panel interactivo del Estado de Resultados P&L.
 */
export function renderPnLPanel(containerId = "#pnl-panel-wrap") {
  const container = typeof containerId === "string" ? $(containerId) : containerId;
  if (!container) return;

  const months = getAvailableMonths();
  const currentMonthKey = new Date().toISOString().substring(0, 7);
  if (!window.pnlSelectedMonth) {
    window.pnlSelectedMonth = months.some(m => m.key === currentMonthKey) ? currentMonthKey : (months[0]?.key || "all");
  }

  const pnl = calculateMonthlyPnL(window.pnlSelectedMonth);
  const isPos = pnl.netProfit >= 0;

  const monthOptionsHtml = `
    <option value="all" ${window.pnlSelectedMonth === "all" ? "selected" : ""}>Histórico Total</option>
    ${months.map(m => `<option value="${m.key}" ${window.pnlSelectedMonth === m.key ? "selected" : ""}>${esc(m.label)}</option>`).join("")}
  `;

  const opexCategoriesHtml = Object.keys(pnl.opexByCat).length > 0
    ? Object.entries(pnl.opexByCat)
        .sort((a, b) => b[1] - a[1])
        .map(([cat, amt]) => `
          <div style="display:flex;justify-content:space-between;align-items:center;padding:4px 0;font-size:11.5px;color:var(--muted);border-bottom:1px dashed var(--border)">
            <span>${esc(cat)}</span>
            <span style="font-weight:600;color:var(--red)">−${fMoney(amt)}</span>
          </div>
        `).join("")
    : `<div style="font-size:11px;color:var(--faint);font-style:italic">Sin gastos operativos registrados en este mes.</div>`;

  container.innerHTML = `
    <div class="card pnl-card" style="margin-bottom:14px;padding:14px;background:var(--bg-surface);border:1px solid var(--border);border-radius:12px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px;gap:8px;flex-wrap:wrap">
        <div style="display:flex;align-items:center;gap:6px;font-weight:700;font-size:14px;color:var(--text-primary)">
          ${icon("chart", 16)} <span>Estado de Resultados (P&L)</span>
        </div>
        <div style="display:flex;align-items:center;gap:6px">
          <select class="input sm" style="min-width:140px;font-size:12px" onchange="window.pnlSelectedMonth=this.value;renderPnLPanel('${typeof containerId === "string" ? containerId : "#pnl-panel-wrap"}')">
            ${monthOptionsHtml}
          </select>
          <button class="btn ghost sm" onclick="exportPnLSummaryWhatsApp('${pnl.monthKey}')" title="Compartir P&L" style="padding:4px 8px">
            ${icon("share", 13)} WA
          </button>
        </div>
      </div>

      <!-- Cascada Contable -->
      <div style="display:grid;grid-template-columns:repeat(auto-fit, minmax(130px, 1fr));gap:8px;margin-bottom:12px">
        <div style="background:var(--surface-2);padding:8px 10px;border-radius:8px">
          <div style="font-size:10px;color:var(--muted);font-weight:600;text-transform:uppercase">Ingresos Brutos</div>
          <div style="font-size:15px;font-weight:700;color:var(--text-primary);margin-top:2px">${fMoney(pnl.grossRevenue)}</div>
          <div style="font-size:10px;color:var(--faint)">${pnl.salesCount} venta(s) (${pnl.phonesCount} eq / ${pnl.accCount} acc)</div>
        </div>

        <div style="background:var(--surface-2);padding:8px 10px;border-radius:8px">
          <div style="font-size:10px;color:var(--muted);font-weight:600;text-transform:uppercase">Costo Venta (COGS)</div>
          <div style="font-size:15px;font-weight:700;color:var(--red);margin-top:2px">−${fMoney(pnl.cogs)}</div>
          <div style="font-size:10px;color:var(--faint)">Costo + envíos + repuestos</div>
        </div>

        <div style="background:var(--surface-2);padding:8px 10px;border-radius:8px">
          <div style="font-size:10px;color:var(--muted);font-weight:600;text-transform:uppercase">Utilidad Bruta</div>
          <div style="font-size:15px;font-weight:700;color:var(--accent);margin-top:2px">${pnl.grossProfit >= 0 ? "+" : ""}${fMoney(pnl.grossProfit)}</div>
          <div style="font-size:10px;color:var(--accent)">Margen: ${pnl.grossMarginPct.toFixed(1)}%</div>
        </div>

        <div style="background:var(--surface-2);padding:8px 10px;border-radius:8px">
          <div style="font-size:10px;color:var(--muted);font-weight:600;text-transform:uppercase">Gastos Operativos</div>
          <div style="font-size:15px;font-weight:700;color:var(--amber);margin-top:2px">−${fMoney(pnl.opex)}</div>
          <div style="font-size:10px;color:var(--faint)">Alquiler, publicidad, etc.</div>
        </div>
      </div>

      <!-- Resumen Neto Destacado -->
      <div style="background:${isPos ? "var(--green-bg)" : "var(--red-bg)"};border:1px solid ${isPos ? "var(--green)" : "var(--red)"};padding:10px 12px;border-radius:10px;display:flex;justify-content:space-between;align-items:center">
        <div>
          <div style="font-size:11px;font-weight:700;color:${isPos ? "var(--green)" : "var(--red)"};text-transform:uppercase">
            Utilidad Neta Real (${pnl.isAll ? "Histórico Total" : pnl.monthKey})
          </div>
          <div style="font-size:18px;font-weight:800;color:${isPos ? "var(--green)" : "var(--red)"}">
            ${isPos ? "+" : ""}${fMoney(pnl.netProfit)}
          </div>
        </div>
        <div style="text-align:right">
          <span style="display:inline-block;padding:3px 8px;border-radius:999px;font-size:12px;font-weight:700;background:${isPos ? "var(--green)" : "var(--red)"};color:#fff">
            ${pnl.netMarginPct.toFixed(1)}% Margen
          </span>
        </div>
      </div>

      <!-- Desglose de Gastos Operativos -->
      ${pnl.opex > 0 ? `
        <details style="margin-top:10px">
          <summary style="font-size:11.5px;color:var(--muted);cursor:pointer;font-weight:600;user-select:none">
            Ver desglose de gastos operativos (${Object.keys(pnl.opexByCat).length} categorías)
          </summary>
          <div style="margin-top:6px;padding:6px;background:var(--surface-2);border-radius:8px">
            ${opexCategoriesHtml}
          </div>
        </details>
      ` : ""}
    </div>
  `;
}

/**
 * Genera y envía por WhatsApp un resumen ejecutivo del P&L del mes.
 */
export function exportPnLSummaryWhatsApp(monthKey = null) {
  const pnl = calculateMonthlyPnL(monthKey || window.pnlSelectedMonth);
  const monthLabel = pnl.isAll
    ? "Histórico Total"
    : (() => {
        const [y, mm] = pnl.monthKey.split("-");
        return `${MONTH_NAMES[mm] || mm} ${y}`;
      })();

  let msg = `📊 *ESTADO DE RESULTADOS (P&L)*\n`;
  msg += `📅 *Período:* ${monthLabel}\n`;
  msg += `────────────────────────\n`;
  msg += `💰 *Ingresos Brutos:* ${fMoney(pnl.grossRevenue)} (${pnl.salesCount} ventas)\n`;
  msg += `📦 *Costo de Venta (COGS):* -${fMoney(pnl.cogs)}\n`;
  msg += `📈 *Utilidad Bruta:* +${fMoney(pnl.grossProfit)} (${pnl.grossMarginPct.toFixed(1)}%)\n`;
  msg += `💸 *Gastos Operativos:* -${fMoney(pnl.opex)}\n`;
  msg += `────────────────────────\n`;
  msg += `🏆 *UTILIDAD NETA REAL:* ${pnl.netProfit >= 0 ? "+" : ""}${fMoney(pnl.netProfit)} (${pnl.netMarginPct.toFixed(1)}%)\n`;

  if (Object.keys(pnl.opexByCat).length > 0) {
    msg += `\n*Desglose de Gastos:*\n`;
    Object.entries(pnl.opexByCat).forEach(([cat, amt]) => {
      msg += `• ${cat}: -${fMoney(amt)}\n`;
    });
  }

  const url = `https://wa.me/?text=${encodeURIComponent(msg)}`;
  window.open(url, "_blank");
}

if (typeof window !== "undefined") {
  window.getAvailableMonths = getAvailableMonths;
  window.calculateMonthlyPnL = calculateMonthlyPnL;
  window.renderPnLPanel = renderPnLPanel;
  window.exportPnLSummaryWhatsApp = exportPnLSummaryWhatsApp;
}
