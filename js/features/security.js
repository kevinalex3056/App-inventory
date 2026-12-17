import { state } from "../state.js";

const BIO_KEY = (uid) => `nexo_bio_cred_${uid || "default"}`;
const BIO_ENABLED = (uid) => `nexo_bio_on_${uid || "default"}`;
const BKP_DAY_KEY = (uid) => `nexo_bkp_day_${uid || "default"}`;

let _unlockedThisSession = false;
let _idleTimer = null;

const _bufToB64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const _b64ToBuf = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;

export function isBiometricSupported() {
  return typeof window !== "undefined" && !!window.PublicKeyCredential && !!navigator.credentials;
}

export function isBiometricEnabled() {
  const uid = state.userUID || localStorage.getItem("nexo_last_uid");
  return !!(uid && localStorage.getItem(BIO_ENABLED(uid)) === "1" && localStorage.getItem(BIO_KEY(uid)));
}

export async function registerDeviceBiometric() {
  if (!isBiometricSupported()) {
    window.showToast?.("Este navegador no soporta biometría/PIN nativo");
    return false;
  }
  const uid = state.userUID || localStorage.getItem("nexo_last_uid") || "owner";
  const email = state.currentUser?.email || "admin@nexostore.pro";
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userId = new TextEncoder().encode(uid);
    const cred = await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: { name: "Nexo Store Pro" },
        user: { id: userId, name: email, displayName: "Propietario Nexo Store" },
        pubKeyCredParams: [
          { type: "public-key", alg: -7 },
          { type: "public-key", alg: -257 }
        ],
        authenticatorSelection: {
          authenticatorAttachment: "platform",
          userVerification: "required",
          residentKey: "preferred"
        },
        timeout: 60000
      }
    });
    if (!cred) return false;
    localStorage.setItem(BIO_KEY(uid), _bufToB64(cred.rawId));
    localStorage.setItem(BIO_ENABLED(uid), "1");
    _unlockedThisSession = true;
    window.showToast?.("Llave biométrica / PIN del dispositivo activada");
    return true;
  } catch (e) {
    console.warn("WebAuthn register cancelled/failed:", e);
    window.showToast?.("No se pudo activar la biometría (cancelado o sin PIN configurado)");
    return false;
  }
}

export function disableDeviceBiometric() {
  const uid = state.userUID || localStorage.getItem("nexo_last_uid") || "owner";
  localStorage.removeItem(BIO_KEY(uid));
  localStorage.removeItem(BIO_ENABLED(uid));
  _unlockedThisSession = true;
  document.getElementById("nexoBioLockOverlay")?.remove();
  window.showToast?.("Bloqueo biométrico desactivado en este dispositivo");
}

export async function verifyDeviceBiometric() {
  const uid = state.userUID || localStorage.getItem("nexo_last_uid");
  const rawB64 = uid ? localStorage.getItem(BIO_KEY(uid)) : null;
  if (!rawB64) {
    _unlockedThisSession = true;
    return true;
  }
  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const assertion = await navigator.credentials.get({
      publicKey: {
        challenge,
        allowCredentials: [{ type: "public-key", id: _b64ToBuf(rawB64), transports: ["internal"] }],
        userVerification: "required",
        timeout: 60000
      }
    });
    if (assertion) {
      _unlockedThisSession = true;
      document.getElementById("nexoBioLockOverlay")?.remove();
      _resetIdleTimer();
      return true;
    }
  } catch (e) {
    console.warn("WebAuthn verify error:", e);
  }
  return false;
}

export function lockAppNow(autoPrompt = false) {
  if (!isBiometricEnabled()) return;
  _unlockedThisSession = false;
  if (document.getElementById("nexoBioLockOverlay")) return;

  const ov = document.createElement("div");
  ov.id = "nexoBioLockOverlay";
  ov.style.cssText = "position:fixed;inset:0;z-index:99999;background:rgba(9,13,22,.94);backdrop-filter:blur(18px);display:flex;align-items:center;justify-content:center;padding:20px;";
  ov.innerHTML = `
    <div style="max-width:340px;width:100%;background:rgba(22,28,42,.92);border:1px solid rgba(255,255,255,.1);border-radius:20px;padding:26px 22px;text-align:center;box-shadow:0 24px 60px rgba(0,0,0,.6)">
      <div style="width:54px;height:54px;border-radius:16px;background:rgba(59,130,246,.16);border:1px solid rgba(59,130,246,.35);display:grid;place-items:center;margin:0 auto 14px;color:#60a5fa;font-size:24px">🔒</div>
      <div style="font-size:17px;font-weight:700;color:#f8fafc">Nexo Store Bloqueado</div>
      <div style="font-size:12.5px;color:#94a3b8;margin-top:6px;line-height:1.45">Usa tu huella, rostro o PIN del dispositivo para ver inventario y caja.</div>
      <button id="btnUnlockBio" class="btn primary" style="width:100%;margin-top:18px;justify-content:center">Desbloquear con dispositivo</button>
      <button id="btnBioLogout" class="btn ghost sm" style="width:100%;margin-top:8px;justify-content:center;color:#94a3b8">Cerrar sesión completa</button>
    </div>
  `;
  document.body.appendChild(ov);

  const btn = document.getElementById("btnUnlockBio");
  const runAuth = async () => {
    if (btn) { btn.disabled = true; btn.textContent = "Verificando..."; }
    const ok = await verifyDeviceBiometric();
    if (!ok && btn) {
      btn.disabled = false;
      btn.textContent = "Reintentar desbloqueo";
    }
  };
  btn?.addEventListener("click", runAuth);
  document.getElementById("btnBioLogout")?.addEventListener("click", () => {
    ov.remove();
    window.logout?.();
  });

  if (autoPrompt) setTimeout(runAuth, 250);
}

function _resetIdleTimer() {
  clearTimeout(_idleTimer);
  if (!isBiometricEnabled()) return;
  _idleTimer = setTimeout(() => {
    if (state.currentUser) lockAppNow(false);
  }, 5 * 60 * 1000);
}

export function initSecurityGuard() {
  ["pointerdown", "keydown", "touchstart"].forEach((ev) =>
    window.addEventListener(ev, _resetIdleTimer, { passive: true })
  );
  if (isBiometricEnabled() && !_unlockedThisSession) {
    lockAppNow(true);
  }
}

export async function runDailyCloudBackup(db, doc, setDoc, payload) {
  const uid = state.userUID;
  if (!uid || !navigator.onLine) return;
  const today = new Date().toISOString().slice(0, 10);
  if (localStorage.getItem(BKP_DAY_KEY(uid)) === today) return;
  try {
    await setDoc(doc(db, "business_data", uid, "backups", today), {
      ...payload,
      backupDate: today
    });
    localStorage.setItem(BKP_DAY_KEY(uid), today);
  } catch (e) {
    console.warn("Backup diario omitido:", e);
  }
}

window.toggleDeviceBiometric = async () => {
  if (isBiometricEnabled()) {
    disableDeviceBiometric();
  } else {
    await registerDeviceBiometric();
  }
  window.renderSettings?.();
};
window.lockAppNow = () => lockAppNow(true);

export function sanitizeText(val) {
  return String(val ?? "")
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, "")
    .replace(/<[^>]*>/g, "")
    .trim();
}

export function sanitizeStatePayload(raw) {
  const src = raw && typeof raw === "object" ? raw : {};
  const cleanNum = (v, fallback = 0) => {
    const n = Number(v);
    return Number.isFinite(n) ? n : fallback;
  };
  const walletSrc = src.wallet && typeof src.wallet === "object" ? src.wallet : {};
  const settingsSrc = src.settings && typeof src.settings === "object" ? src.settings : {};

  return {
    phones: Array.isArray(src.phones) ? src.phones : [],
    acc: Array.isArray(src.acc) ? src.acc : [],
    hist: Array.isArray(src.hist) ? src.hist : [],
    movs: Array.isArray(src.movs) ? src.movs : [],
    receivables: Array.isArray(src.receivables) ? src.receivables : [],
    wallet: {
      ...walletSrc,
      rateBcv: Math.max(0, cleanNum(walletSrc.rateBcv, 0)),
      rateEurBcv: Math.max(0, cleanNum(walletSrc.rateEurBcv, 0)),
      rateP2P: Math.max(0, cleanNum(walletSrc.rateP2P, 0)),
      rateParalelo: Math.max(0, cleanNum(walletSrc.rateParalelo ?? walletSrc.rateP2P, 0)),
      rate: Math.max(0, cleanNum(walletSrc.rate, 4000))
    },
    settings: {
      ...settingsSrc,
      businessName: sanitizeText(settingsSrc.businessName || "Mi Negocio") || "Mi Negocio",
      lowStock: Math.max(0, Math.floor(cleanNum(settingsSrc.lowStock, 2)))
    },
    updatedAt: cleanNum(src.updatedAt, Date.now())
  };
}

export function resetSecuritySession() {
  _unlockedThisSession = false;
  clearTimeout(_idleTimer);
  document.getElementById("nexoBioLockOverlay")?.remove();
}
