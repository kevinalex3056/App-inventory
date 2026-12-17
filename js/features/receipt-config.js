import { state } from "../state.js";
import { injectUnifiedUiCss, attachSheetDrag } from "./sheet-drag.js";

export const DEFAULT_RC_TERMS = "No cubre golpes, humedad, pantalla rota ni daños de software.";
const DEFAULT_RC = {
  logoDataUrl: "",
  rif: "",
  instagram: "",
  phone: "",
  address: "",
  defaultWarrantyDays: 30,
  warrantyTerms: DEFAULT_RC_TERMS,
  footerNote: "Gracias por su compra"
};

let _rcfEsc = null, _rcfClosing = false, _rcfDraftLogo = "", _rcfOnSaved = null;
const _esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export function getReceiptConfig() {
  let saved = {};
  try { saved = JSON.parse(localStorage.getItem("nexoReceiptConfig") || "{}") || {}; } catch {}
  const src = { ...saved, ...(state.settings?.receiptConfig || {}) };
  const days = Number(src.defaultWarrantyDays);
  return {
    logoDataUrl: typeof src.logoDataUrl === "string" ? src.logoDataUrl : "",
    rif: String(src.rif || "").trim(),
    instagram: String(src.instagram || "").trim(),
    phone: String(src.phone || "").trim(),
    address: String(src.address || "").trim(),
    defaultWarrantyDays: Number.isFinite(days) && days >= 0 ? Math.round(days) : 30,
    warrantyTerms: String(src.warrantyTerms ?? DEFAULT_RC_TERMS).trim() || DEFAULT_RC_TERMS,
    footerNote: String(src.footerNote ?? DEFAULT_RC.footerNote).trim() || DEFAULT_RC.footerNote
  };
}

export function saveReceiptConfig(cfg) {
  const days = Number(cfg?.defaultWarrantyDays);
  const clean = {
    logoDataUrl: typeof cfg?.logoDataUrl === "string" ? cfg.logoDataUrl : "",
    rif: String(cfg?.rif || "").trim(),
    instagram: String(cfg?.instagram || "").trim(),
    phone: String(cfg?.phone || "").trim(),
    address: String(cfg?.address || "").trim(),
    defaultWarrantyDays: Number.isFinite(days) && days >= 0 ? Math.round(days) : 30,
    warrantyTerms: String(cfg?.warrantyTerms || DEFAULT_RC_TERMS).trim(),
    footerNote: String(cfg?.footerNote || DEFAULT_RC.footerNote).trim()
  };
  state.settings = state.settings || {};
  state.settings.receiptConfig = clean;
  try { localStorage.setItem("nexoReceiptConfig", JSON.stringify(clean)); } catch {}
  return clean;
}

export function getReceiptConfigSummary() {
  const c = getReceiptConfig(), parts = [];
  if (c.logoDataUrl) parts.push("Logo");
  if (c.rif) parts.push(c.rif);
  if (c.instagram) parts.push(c.instagram.startsWith("@") ? c.instagram : "@" + c.instagram);
  parts.push(c.defaultWarrantyDays > 0 ? `${c.defaultWarrantyDays}d garantía` : "Sin garantía");
  return parts.length > 1 || c.logoDataUrl ? parts.join(" · ") : "Logo, RIF, Instagram, dirección y garantía";
}

function _compressLogo(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("No se pudo leer la imagen"));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error("Formato de imagen inválido"));
      img.onload = () => {
        const max = 160, scale = Math.min(1, max / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale)), h = Math.max(1, Math.round(img.height * scale));
        const cv = document.createElement("canvas"); cv.width = w; cv.height = h;
        cv.getContext("2d").drawImage(img, 0, 0, w, h);
        let out = cv.toDataURL("image/png");
        if (out.length > 36000) out = cv.toDataURL("image/webp", 0.85);
        if (out.length > 36000) out = cv.toDataURL("image/jpeg", 0.85);
        resolve(out);
      };
      img.src = String(reader.result || "");
    };
    reader.readAsDataURL(file);
  });
}

function _injectRcfCss() {
  if (document.getElementById("nexoRcfCss")) return;
  const st = document.createElement("style"); st.id = "nexoRcfCss";
  st.textContent = `
    #nexoRcfModal{z-index:10035!important}
    #nexoRcfSheet{max-width:460px!important;width:100%!important;box-sizing:border-box!important}
    #nexoRcfSheet *{box-sizing:border-box}
    #nexoRcfBody{display:flex!important;flex-direction:column!important;gap:10px;overflow-y:auto}
    .rcf-card{background:rgba(19,27,44,.9);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}
    .rcf-in{color-scheme:dark;width:100%;min-height:34px;background:rgba(9,13,22,.85);border:1px solid rgba(255,255,255,.12);border-radius:9px;color:#f8fafc;font-size:12px;padding:6px 10px;font-family:inherit}
    .rcf-lbl{font-size:10.5px;color:#cbd5e1;display:block;margin-bottom:3px;font-weight:600}
    .rcf-row2{display:grid;grid-template-columns:1fr 1fr;gap:8px}
    .rcf-logo{width:54px;height:54px;border-radius:10px;background:#0f172a;border:1px solid rgba(255,255,255,.14);display:grid;place-items:center;overflow:hidden;flex:0 0 54px;font-size:10px;color:#64748b}
    .rcf-logo img{width:100%;height:100%;object-fit:contain}
    .rcf-btn{height:34px;border:1px solid rgba(255,255,255,.14);background:rgba(255,255,255,.06);color:#f8fafc;border-radius:9px;font-size:11.5px;font-weight:700;cursor:pointer;padding:0 12px}
    .rcf-btn.pri{background:#2563eb;border-color:transparent;height:38px;width:100%}
  `;
  document.head.appendChild(st);
}

export function closeReceiptConfigModal(immediate = false) {
  const w = document.getElementById("nexoRcfModal"); if (!w) return;
  if (_rcfEsc) { document.removeEventListener("keydown", _rcfEsc, true); _rcfEsc = null; }
  if (immediate) { w.remove(); _rcfClosing = false; return; }
  if (_rcfClosing) return; _rcfClosing = true; w.classList.remove("open"); w.style.opacity = "0";
  const sh = document.getElementById("nexoRcfSheet"); if (sh) { sh.style.transition = "transform .22s ease-in"; sh.style.transform = "translate3d(0,100%,0)"; }
  setTimeout(() => { w.remove(); _rcfClosing = false; }, 230);
}

export function openReceiptConfigModal(onSaved = null) {
  injectUnifiedUiCss(); _injectRcfCss(); closeReceiptConfigModal(true);
  const c = getReceiptConfig(); _rcfDraftLogo = c.logoDataUrl; _rcfOnSaved = onSaved;
  const wOpts = [[0, "Sin garantía"], [7, "7 días"], [15, "15 días"], [30, "30 días"], [60, "60 días"], [90, "90 días"], [180, "180 días"], [365, "1 año"]];
  const optHtml = wOpts.map(([d, l]) => `<option value="${d}" ${d === c.defaultWarrantyDays ? "selected" : ""}>${l}</option>`).join("");
  const w = document.createElement("div"); w.id = "nexoRcfModal"; w.className = "nexo-sheet-bg";
  w.setAttribute("role", "dialog"); w.setAttribute("aria-modal", "true");
  w.onclick = (e) => { if (e.target === w) closeReceiptConfigModal(); };
  w.innerHTML = `<div id="nexoRcfSheet" class="nexo-sheet-panel">
    <div id="nexoRcfHandle" class="nexo-sheet-handle"><div class="nexo-sheet-pill"></div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:10px">
        <div><div style="font-size:15.5px;font-weight:700;color:#f8fafc">Personalizar Nota de Entrega</div><div style="font-size:11px;color:#94a3b8">Logo, datos fiscales y garantía por defecto</div></div>
        <button type="button" id="btnRcfClose" class="nexo-sheet-icbtn">✕</button>
      </div>
    </div>
    <div id="nexoRcfBody" class="nexo-sheet-scroll">
      <div class="rcf-card">
        <div style="display:flex;align-items:center;gap:10px">
          <div class="rcf-logo" id="rcfLogoPrev">${c.logoDataUrl ? `<img src="${c.logoDataUrl}" alt="Logo">` : "Sin logo"}</div>
          <div style="display:flex;flex-wrap:wrap;gap:6px">
            <label class="rcf-btn" style="display:inline-flex;align-items:center">Subir logo<input id="rcfLogoIn" type="file" accept="image/png,image/jpeg,image/webp" hidden></label>
            <button type="button" id="rcfLogoDel" class="rcf-btn" style="display:${c.logoDataUrl ? "inline-flex" : "none"};align-items:center;color:#fca5a5">Quitar</button>
          </div>
        </div>
        <div class="rcf-row2">
          <div><label class="rcf-lbl">RIF / ID fiscal</label><input id="rcfRif" class="rcf-in" placeholder="Ej: J-12345678-9" value="${_esc(c.rif)}"></div>
          <div><label class="rcf-lbl">Instagram</label><input id="rcfIg" class="rcf-in" placeholder="@tutienda" value="${_esc(c.instagram)}"></div>
        </div>
        <div class="rcf-row2">
          <div><label class="rcf-lbl">Teléfono / WhatsApp</label><input id="rcfPh" class="rcf-in" placeholder="0424-0000000" value="${_esc(c.phone)}"></div>
          <div><label class="rcf-lbl">Garantía por defecto</label><select id="rcfDefW" class="rcf-in">${optHtml}</select></div>
        </div>
        <div><label class="rcf-lbl">Dirección o ciudad</label><input id="rcfAddr" class="rcf-in" placeholder="Ej: San Cristóbal, Táchira" value="${_esc(c.address)}"></div>
        <div><label class="rcf-lbl">Condiciones de garantía</label><textarea id="rcfTerms" class="rcf-in" rows="2" style="resize:vertical">${_esc(c.warrantyTerms)}</textarea></div>
        <div><label class="rcf-lbl">Mensaje de pie de página</label><input id="rcfFoot" class="rcf-in" value="${_esc(c.footerNote)}"></div>
      </div>
      <button type="button" id="rcfSave" class="rcf-btn pri">Guardar plantilla</button>
    </div>
  </div>`;
  document.body.appendChild(w); requestAnimationFrame(() => w.classList.add("open"));
  attachSheetDrag({ backdrop: w, sheet: document.getElementById("nexoRcfSheet"), handle: document.getElementById("nexoRcfHandle"), scrollEl: document.getElementById("nexoRcfBody"), onClose: closeReceiptConfigModal });
  w.querySelector("#btnRcfClose").onclick = (e) => { e.stopPropagation(); closeReceiptConfigModal(); };
  w.querySelector("#rcfLogoIn").onchange = async (e) => {
    const f = e.target.files?.[0]; if (!f) return;
    try {
      _rcfDraftLogo = await _compressLogo(f);
      w.querySelector("#rcfLogoPrev").innerHTML = `<img src="${_rcfDraftLogo}" alt="Logo">`;
      w.querySelector("#rcfLogoDel").style.display = "inline-flex";
    } catch (err) { window.showToast?.(err.message || "Error al procesar logo"); }
  };
  w.querySelector("#rcfLogoDel").onclick = () => {
    _rcfDraftLogo = ""; w.querySelector("#rcfLogoPrev").textContent = "Sin logo";
    w.querySelector("#rcfLogoDel").style.display = "none";
  };
  w.querySelector("#rcfSave").onclick = async () => {
    saveReceiptConfig({
      logoDataUrl: _rcfDraftLogo,
      rif: w.querySelector("#rcfRif").value,
      instagram: w.querySelector("#rcfIg").value,
      phone: w.querySelector("#rcfPh").value,
      defaultWarrantyDays: Number(w.querySelector("#rcfDefW").value),
      address: w.querySelector("#rcfAddr").value,
      warrantyTerms: w.querySelector("#rcfTerms").value,
      footerNote: w.querySelector("#rcfFoot").value
    });
    await window.saveAll?.();
    window.renderSettings?.();
    window.renderHistory?.();
    window.showToast?.("Plantilla de Nota de Entrega guardada", true);
    const cb = _rcfOnSaved; closeReceiptConfigModal(); if (typeof cb === "function") cb();
  };
  _rcfEsc = (e) => { if (e.key === "Escape") { e.stopImmediatePropagation(); closeReceiptConfigModal(); } };
  document.addEventListener("keydown", _rcfEsc, true);
}
Object.assign(window, { getReceiptConfig, saveReceiptConfig, getReceiptConfigSummary, openReceiptConfigModal, closeReceiptConfigModal });
