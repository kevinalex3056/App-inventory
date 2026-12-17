export function injectUnifiedUiCss() {
  if (document.getElementById("nexoUnifiedUiCss")) return;
  const st = document.createElement("style");
  st.id = "nexoUnifiedUiCss";
  st.textContent = `
    .nexo-hdr-pill{display:inline-flex;align-items:center;gap:2px;padding:3px;background:rgba(15,23,42,.74);border:1px solid rgba(255,255,255,.09);border-radius:13px;backdrop-filter:blur(10px);box-shadow:0 4px 16px rgba(0,0,0,.28);flex-shrink:0}
    .nexo-hdr-pill>button,.nexo-hdr-pill>#settingsBtn{width:32px!important;height:32px!important;min-width:32px!important;padding:0!important;margin:0!important;border-radius:9px!important;border:none!important;background:transparent!important;color:#94a3b8!important;display:inline-grid!important;place-items:center!important;cursor:pointer;position:relative;box-shadow:none!important;transition:background .15s,color .15s}
    .nexo-hdr-pill>button:hover,.nexo-hdr-pill>#settingsBtn:hover{background:rgba(255,255,255,.08)!important;color:#f8fafc!important}
    .nexo-hdr-pill>#btnPrivacyToggle.active{background:rgba(59,130,246,.22)!important;color:#60a5fa!important}
    .nexo-hdr-sep{width:1px;height:16px;background:rgba(255,255,255,.1);margin:0 1px;flex-shrink:0}
    .nexo-sheet-bg{position:fixed;inset:0;z-index:9950;background:rgba(4,7,14,.74);backdrop-filter:blur(8px);display:flex;align-items:flex-end;justify-content:center;opacity:0;transition:opacity .22s ease}
    .nexo-sheet-bg.open{opacity:1}
    .nexo-sheet-panel{width:100%;max-width:520px;max-height:90vh;display:flex;flex-direction:column;background:linear-gradient(180deg,rgba(20,27,43,.98) 0%,rgba(11,15,25,.99) 100%);border:1px solid rgba(255,255,255,.11);border-bottom:none;border-radius:24px 24px 0 0;box-shadow:0 -24px 60px rgba(0,0,0,.7),inset 0 1px 0 rgba(255,255,255,.08);transform:translate3d(0,100%,0);transition:transform .28s cubic-bezier(.22,1,.36,1);overflow:hidden}
    .nexo-sheet-bg.open .nexo-sheet-panel{transform:translate3d(0,0,0)}
    .nexo-sheet-handle{padding:11px 16px 12px;touch-action:none;cursor:grab;user-select:none;flex-shrink:0;border-bottom:1px solid rgba(255,255,255,.06)}
    .nexo-sheet-handle:active{cursor:grabbing}
    .nexo-sheet-pill{width:42px;height:4.5px;border-radius:99px;background:rgba(255,255,255,.24);margin:0 auto 12px}
    .nexo-sheet-scroll{overflow-y:auto;padding:14px 16px calc(24px + env(safe-area-inset-bottom));flex:1}
    .nexo-sheet-icbtn{width:32px;height:32px;border-radius:10px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.09);color:#cbd5e1;display:grid;place-items:center;cursor:pointer;flex-shrink:0}
    .nexo-sheet-icbtn:hover{background:rgba(255,255,255,.12);color:#fff}
    @media (min-width:640px){
      .nexo-sheet-bg{align-items:center;padding:24px}
      .nexo-sheet-panel{border-bottom:1px solid rgba(255,255,255,.11);border-radius:24px;box-shadow:0 28px 70px rgba(0,0,0,.72),inset 0 1px 0 rgba(255,255,255,.09);transform:translate3d(0,32px,0) scale(.98)}
      .nexo-sheet-bg.open .nexo-sheet-panel{transform:translate3d(0,0,0) scale(1)}
      .nexo-sheet-scroll{padding-bottom:20px}
    }
  `;
  document.head.appendChild(st);
}

export function attachSheetDrag({ backdrop, sheet, handle, scrollEl, onClose }) {
  if (!backdrop || !sheet || sheet.dataset.dragBound === "1") return;
  sheet.dataset.dragBound = "1";
  let dragging = false, pendingBody = false, startY = 0, lastDy = 0, startTime = 0;

  const isCtrl = (t) => !!t.closest("button, a, input, select, textarea, summary, label");

  const start = (e, fromHandle) => {
    if (isCtrl(e.target)) return;
    if (!fromHandle && scrollEl && scrollEl.scrollTop > 2) return;
    startY = e.clientY;
    lastDy = 0;
    startTime = Date.now();
    if (fromHandle) {
      dragging = true;
      sheet.style.transition = "none";
      backdrop.style.transition = "none";
      try { handle.setPointerCapture(e.pointerId); } catch (_) {}
    } else {
      pendingBody = true;
    }
  };

  const move = (e) => {
    if (!dragging && !pendingBody) return;
    const rawDy = e.clientY - startY;
    if (pendingBody) {
      if (rawDy < -6) { pendingBody = false; return; }
      if (rawDy > 12 && (!scrollEl || scrollEl.scrollTop <= 2)) {
        pendingBody = false;
        dragging = true;
        sheet.style.transition = "none";
        backdrop.style.transition = "none";
      } else { return; }
    }
    lastDy = rawDy > 0 ? rawDy : rawDy * 0.14;
    sheet.style.transform = `translate3d(0,${lastDy}px,0)`;
    if (rawDy > 0) backdrop.style.opacity = String(Math.max(0.22, 1 - rawDy / 320));
  };

  const end = () => {
    pendingBody = false;
    if (!dragging) return;
    dragging = false;
    const vel = lastDy / Math.max(1, Date.now() - startTime);
    sheet.style.transition = "";
    backdrop.style.transition = "";
    if (lastDy > 82 || (lastDy > 36 && vel > 0.42)) {
      onClose?.();
    } else {
      sheet.style.transform = "";
      backdrop.style.opacity = "";
    }
  };

  if (handle) handle.addEventListener("pointerdown", (e) => start(e, true));
  sheet.addEventListener("pointerdown", (e) => { if (!handle || !handle.contains(e.target)) start(e, false); });
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", end);
  window.addEventListener("pointercancel", end);

  const cleanObs = new MutationObserver(() => {
    if (!document.body.contains(backdrop)) {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", end);
      window.removeEventListener("pointercancel", end);
      cleanObs.disconnect();
    }
  });
  cleanObs.observe(document.body, { childList: true });
}

export function upgradeModalToSheet({ title, subtitle = "Desliza hacia abajo para cerrar", showBack = true, onClose } = {}) {
  injectUnifiedUiCss();
  const dlg = document.querySelector(".modal.show .modal-content, .modal.open .modal-content, .modal.show > div, .modal.open > div, #modalContainer > div");
  const bg = dlg?.parentElement;
  if (!dlg || !bg || dlg.dataset.sheetUpgraded === "1") return;
  dlg.dataset.sheetUpgraded = "1";

  const closeFn = () => {
    bg.classList.remove("open");
    if (onClose) onClose();
    else window.closeModals?.();
  };

  bg.classList.add("nexo-sheet-bg");
  dlg.classList.add("nexo-sheet-panel");
  dlg.style.cssText = "";

  const oldHead = dlg.querySelector(".modal-head, .modal-header");
  const detectedTitle = title || oldHead?.querySelector("h2, h3, .modal-title")?.textContent?.trim() || "Herramienta";
  if (oldHead) oldHead.style.display = "none";

  const handle = document.createElement("div");
  handle.className = "nexo-sheet-handle";
  handle.innerHTML = `
    <div class="nexo-sheet-pill"></div>
    <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
      <div style="display:flex;align-items:center;gap:10px">
        ${showBack ? `<button type="button" data-sheet-back class="nexo-sheet-icbtn" title="Volver a Herramientas">‹</button>` : ""}
        <div>
          <div style="font-size:15.5px;font-weight:700;color:#f8fafc">${detectedTitle}</div>
          <div style="font-size:11px;color:#94a3b8">${subtitle}</div>
        </div>
      </div>
      <button type="button" data-sheet-close class="nexo-sheet-icbtn">✕</button>
    </div>`;

  const scroll = document.createElement("div");
  scroll.className = "nexo-sheet-scroll";
  while (dlg.firstChild) scroll.appendChild(dlg.firstChild);
  dlg.append(handle, scroll);

  requestAnimationFrame(() => bg.classList.add("open"));
  handle.querySelector("[data-sheet-back]")?.addEventListener("click", (e) => {
    e.stopPropagation();
    closeFn();
    setTimeout(() => window.openToolsDrawer?.(), 40);
  });
  handle.querySelector("[data-sheet-close]")?.addEventListener("click", (e) => {
    e.stopPropagation();
    closeFn();
  });
  attachSheetDrag({ backdrop: bg, sheet: dlg, handle, scrollEl: scroll, onClose: closeFn });
}
