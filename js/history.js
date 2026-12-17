import { state, hooks } from "./state.js";
import { $, $$, firebaseConfig, dataLoaded } from "./firebase-store.js";
import { renderSettings } from "./modals.js";
import { renderPhones } from "./phones.js";
import { renderAcc } from "./accessories.js";
import { renderWallet } from "./wallet.js";
import { getWarrantyStatus, renderWarrantyBadge } from "./features/warranty-radar.js";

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

const bootUI = (...a) => hooks.bootUI?.(...a);

function renderHistory() {
  const _prevHistInput = document.querySelector("#view-history input");
  const _keepHistFocus = document.activeElement === _prevHistInput;
  const _selStart = _keepHistFocus ? _prevHistInput.selectionStart : null;
  const _selEnd = _keepHistFocus ? _prevHistInput.selectionEnd : null;
        const months = [...new Set(state.hist.map(h => h.date.substring(0, 7)))].sort().reverse();
        const q = (state.historySearchQ || "").toLowerCase().trim();

        const items = state.hist.filter((h) => {
          const m = h.date.substring(0, 7);
          const monthMatch = window.historyMonthFilter === "all" || m === window.historyMonthFilter;
          if (!monthMatch) return false;

          const wf = window.warrantyFilter || "all";
          const warrantyStatus = getWarrantyStatus(h);
          const warrantyMatch = wf === "all" || warrantyStatus.status === wf;
          if (!warrantyMatch) return false;

          if (!q) return true;
          return (
            (h.name || "").toLowerCase().includes(q) ||
            (h.client || "").toLowerCase().includes(q) ||
            (h.imei || "").toLowerCase().includes(q)
          );
        });

        /* Calcular métricas ÚNICAMENTE con los ítems filtrados */
        let rev = 0, prof = 0;
        items.forEach((h) => {
          rev += +h.sell || 0;
          prof += (+h.sell || 0) - ((+h.cost || 0) + (+h.ship || 0));
        });
        const histRoi = rev > 0 ? ((prof / rev) * 100).toFixed(1) : 0;
        $("#dashGrid").style.display = "grid";
        $("#dashGrid").innerHTML = `
    <div class="dash-card"><div class="lbl">${icon("chart", 11)} Ingresos</div><div class="val">${fMoney(rev)}</div></div>
    <div class="dash-card" style="grid-column:span 2"><div class="lbl">${icon("percentage", 11)} Ganancia total</div><div class="val pos">+${fMoney(prof)} · ${histRoi}%</div></div>`;

        const renderList = items.slice().reverse();

        const monthNames = {
          "01": "Enero", "02": "Febrero", "03": "Marzo", "04": "Abril",
          "05": "Mayo", "06": "Junio", "07": "Julio", "08": "Agosto",
          "09": "Septiembre", "10": "Octubre", "11": "Noviembre", "12": "Diciembre"
        };

        const monthOptions = months.map(m => {
          const [y, mm] = m.split("-");
          return `<option value="${m}" ${window.historyMonthFilter === m ? "selected" : ""}>${monthNames[mm]} ${y}</option>`;
        }).join("");

        $("#view-history").innerHTML = `
    <div id="pnl-panel-wrap"></div>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:8px">
    <select class="input sm" style="width:100%;min-width:0;height:38px" onchange="window.historyMonthFilter=this.value;renderHistory()"><option value="all" ${window.historyMonthFilter==="all"?"selected":""}>Todos los meses</option>${monthOptions}</select>
    <select class="input sm" style="width:100%;min-width:0;height:38px" onchange="window.warrantyFilter=this.value;renderHistory()"><option value="all" ${window.warrantyFilter==="all"?"selected":""}>Todas las garantías</option><option value="active" ${window.warrantyFilter==="active"?"selected":""}>En garantía</option><option value="expiring" ${window.warrantyFilter==="expiring"?"selected":""}>Por vencer</option><option value="expired" ${window.warrantyFilter==="expired"?"selected":""}>Vencida</option></select>
  </div>
  <div style="display:flex;gap:8px;margin-bottom:14px;align-items:center">
    <input class="input sm" style="flex:1;min-width:0;height:38px" placeholder="Buscar modelo, cliente o IMEI..." value="${esc(state.historySearchQ)}" oninput="state.historySearchQ=this.value;renderHistory()">
    <button class="btn ghost sm" onclick="exportToCSV()" style="flex-shrink:0;height:38px;padding:0 12px;border:1px solid var(--border)">${icon("download",14)} CSV</button>
  </div>
    ${
      renderList.length
        ? renderList
            .map((h) => {
              const g = (+h.sell || 0) - ((+h.cost || 0) + (+h.ship || 0));
              const hRoi = (+h.sell || 0) > 0 ? ((g / (+h.sell || 0)) * 100).toFixed(1) : 0;
              const hasPhone = !!(
                h.clientPhone && String(h.clientPhone).replace(/\D/g, "")
              );
              return `
        <div class="card">
          <div class="row">
            <div class="thumb">${icon(h.type === "phone" ? "phone" : "plug", 20)}</div>
            <div class="info">
              <div class="title">${esc(h.name)} ${renderWarrantyBadge(h)}</div>
              <div class="sub">Cliente: ${esc(h.client || "—")}${h.imei && h.imei !== "N/A" ? " · IMEI: " + esc(h.imei) : ""}</div>

              ${
                hasPhone
                  ? `
                <div class="client-phone wa" onclick="event.stopPropagation();openWhatsAppForSale('${h.id}')" title="Abrir WhatsApp">
                  ${icon("message", 12, 2.2)} ${esc(fmtPhone(h.clientPhone))}
                </div>
                <div class="client-phone" onclick="event.stopPropagation();copyPhone('${h.id}')" title="Copiar número" style="margin-left:6px">
                  ${icon("copy", 12, 2.2)} Copiar
                </div>
              `
                  : `
                <div class="client-phone" style="cursor:default;opacity:.6">
                  ${icon("phone", 12, 2.2)} Sin número registrado
                </div>
              `
              }

              </div></div><div class="meta-row" style="margin-top:12px"><span>Ingreso<b>${fMoney(h.sell)}</b></span><span>Ganancia<b class="pos">+${fMoney(g)}</b><small style="display:block;font-size:9.5px;color:#34d399;font-weight:700;margin-top:2px">${hRoi}% margen</small></span><span>Fecha<b>${fmtDate(h.date)}</b></span></div>
          <div class="actions">${h.type !== "acc" ? `<button class="btn ghost sm" onclick="event.stopPropagation();window.openImeiPassportModal?.('${h.id}')" title="Hoja de Vida IMEI" style="height:30px;padding:0 9px;font-size:11px;border-radius:8px;color:#38bdf8;border-color:rgba(56,189,248,.35)">IMEI</button>` : ""}
            <button class="btn primary sm" onclick="window.openReceiptModal ? window.openReceiptModal('${h.id}') : generateSaleReceipt('${h.id}')" title="Generar comprobante">${icon("file", 14)} Comprobante</button>
            <button class="btn ghost sm" onclick="openWhatsAppForSale('${h.id}')" title="WhatsApp">${icon("message", 14)} WA</button>
            <button class="btn ghost sm danger-ghost" onclick="undoSale('${h.id}')" title="Anular venta">${icon("undo", 14)} Anular</button>
          </div>
        </div>`;
            })
            .join("")
        : emptyState(
            "chart",
            "Sin ventas",
            "Aquí aparecerá el historial de todas tus ventas.",
          )
    }`;
  if (typeof window.renderPnLPanel === "function") {
    window.renderPnLPanel("#pnl-panel-wrap");
  }
  if (_keepHistFocus) {
    const _nextHistInput = document.querySelector("#view-history input");
    if (_nextHistInput) {
      _nextHistInput.focus();
      if (_selStart !== null) _nextHistInput.setSelectionRange(_selStart, _selEnd);
    }
  }
      }

      window.generateSaleReceipt = async (id) => {
        const h = state.hist.find((x) => x.id === id);
        if (!h) return;
        const canvas = document.createElement("canvas");
        const scale = 2;
        canvas.width = 600 * scale;
        canvas.height = 850 * scale;
        const ctx = canvas.getContext("2d");
        ctx.scale(scale, scale);

        // Background
        ctx.fillStyle = "#F8FAFC";
        ctx.fillRect(0, 0, 600, 850);

        // Card container
        ctx.fillStyle = "#FFFFFF";
        ctx.shadowColor = "rgba(15, 23, 42, 0.08)";
        ctx.shadowBlur = 24;
        ctx.shadowOffsetY = 8;
        ctx.beginPath();
        ctx.roundRect(32, 32, 536, 786, 20);
        ctx.fill();
        ctx.shadowBlur = 0;
        ctx.shadowOffsetY = 0;

        // Header accent bar
        ctx.fillStyle = "#0F172A";
        ctx.beginPath();
        ctx.roundRect(32, 32, 536, 110, [20, 20, 0, 0]);
        ctx.fill();

        // Header Text
        ctx.fillStyle = "#FFFFFF";
        ctx.font = "bold 20px Inter, sans-serif";
        ctx.fillText(state.settings.businessName || "NEXUS STORE", 56, 76);

        ctx.fillStyle = "#94A3B8";
        ctx.font = "12px Inter, sans-serif";
        ctx.fillText("COMPROBANTE DE VENTA & GARANTÍA OFICIAL", 56, 102);

        // Status badge / receipt ID
        ctx.fillStyle = "rgba(34, 197, 94, 0.15)";
        ctx.beginPath();
        ctx.roundRect(430, 64, 114, 28, 14);
        ctx.fill();
        ctx.fillStyle = "#22C55E";
        ctx.font = "bold 11px Inter, sans-serif";
        ctx.fillText("VERIFICADO", 450, 82);

        // Content details
        let y = 180;
        const drawRow = (label, val, isBold = false, color = "#0F172A") => {
          ctx.fillStyle = "#64748B";
          ctx.font = "12px Inter, sans-serif";
          ctx.fillText(label.toUpperCase(), 56, y);

          ctx.fillStyle = color;
          ctx.font = `${isBold ? "bold" : "600"} 15px Inter, sans-serif`;
          ctx.textAlign = "right";
          ctx.fillText(val, 544, y);
          ctx.textAlign = "left";

          ctx.strokeStyle = "#E2E8F0";
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(56, y + 16);
          ctx.lineTo(544, y + 16);
          ctx.stroke();
          y += 54;
        };

        const itemModel = h.name || "Equipo / Accesorio";
        const snap = h.snapshot || {};
        const capacity = snap.capacity ? ` (${snap.capacity})` : "";
        const battery = snap.bat ? `${snap.bat}%` : (h.bat ? `${h.bat}%` : "100%");
        const imei = h.imei && h.imei !== "N/A" ? h.imei : (snap.imei || "N/A");
        const clientName = h.client || "Cliente General";
        const amountPaid = fMoney(h.sell);
        const dateStr = fmtDate(h.date);
        const checks = (snap.checklist || []).length ? snap.checklist.join(" · ") : "";

        drawRow("Cliente", clientName);
        drawRow("Modelo", itemModel + capacity, true);
        if (checks) drawRow("Detalles", checks);
        drawRow("IMEI / S/N", imei);
        drawRow("Salud de Batería", battery);
        drawRow("Fecha de Venta", dateStr);
        drawRow("Monto Pagado", amountPaid, true, "#16A34A");

        // Warranty Box
        ctx.fillStyle = "#F1F5F9";
        ctx.beginPath();
        ctx.roundRect(56, y + 10, 488, 76, 12);
        ctx.fill();

        ctx.fillStyle = "#0F172A";
        ctx.font = "bold 13px Inter, sans-serif";
        ctx.fillText("🛡️ Garantía de 30 Días por Defectos de Fábrica", 76, y + 36);

        ctx.fillStyle = "#475569";
        ctx.font = "11.5px Inter, sans-serif";
        ctx.fillText("Válida presentando este comprobante. No cubre golpes, humedad ni daños lógicos.", 76, y + 58);

        // Footer note
        ctx.fillStyle = "#94A3B8";
        ctx.font = "11px Inter, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("Gracias por su preferencia · Comprobante generado digitalmente", 300, 800);
        ctx.textAlign = "left";

        canvas.toBlob(async (blob) => {
          if (!blob) return;
          const file = new File([blob], `comprobante-${h.id}.png`, { type: "image/png" });
          const shareData = {
            title: `Comprobante ${itemModel}`,
            text: `🧾 *RECIBO DE VENTA*\nCliente: ${clientName}\nProducto: ${itemModel}\nMonto: ${amountPaid}\nFecha: ${dateStr}\n✅ Garantía 30 días.`,
            files: [file],
          };

          let shared = false;
          if (navigator.canShare && navigator.canShare(shareData)) {
            try {
              await navigator.share(shareData);
              shared = true;
              showToast("¡Comprobante compartido exitosamente!");
            } catch (err) {
              if (err.name !== "AbortError") {
                console.log("Share skipped", err);
              }
            }
          }

          if (!shared) {
            // Fallback download & WhatsApp
            const url = URL.createObjectURL(blob);
            const a = document.createElement("a");
            a.href = url;
            a.download = `comprobante-${h.id}.png`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            showToast("Imagen de comprobante descargada");

            if (h.clientPhone) {
              setTimeout(() => {
                openWhatsAppForSale(h.id);
              }, 600);
            }
          }
        }, "image/png");
      };

      window.openWhatsAppForSale = (id) => {
        const h = state.hist.find((x) => x.id === id);
        if (!h || !h.clientPhone) return;
        const waNumber = normalizePhoneForWA(h.clientPhone);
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

      window.copyPhone = async (id) => {
        const h = state.hist.find((x) => x.id === id);
        if (!h || !h.clientPhone) return;
        const digits = String(h.clientPhone).replace(/\D/g, "");
        try {
          await navigator.clipboard.writeText(digits);
          showToast("Número copiado · " + fmtPhone(h.clientPhone));
        } catch (e) {
          const ta = document.createElement("textarea");
          ta.value = digits;
          document.body.appendChild(ta);
          ta.select();
          document.execCommand("copy");
          ta.remove();
          showToast("Número copiado · " + fmtPhone(h.clientPhone));
        }
      };

export {
  bootUI,
  renderHistory
};
