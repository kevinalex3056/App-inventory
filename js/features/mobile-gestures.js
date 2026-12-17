function _isScrollableX(el) {
  let node = el;
  while (node && node !== document.body) {
    if (node.scrollWidth > node.clientWidth + 6) {
      const ovX = window.getComputedStyle(node).overflowX;
      if (ovX === "auto" || ovX === "scroll") return true;
    }
    node = node.parentElement;
  }
  return false;
}

function _hasBlockingOverlay() {
  if (document.getElementById("nexoBioLockOverlay")) return true;
  const openModal = document.querySelector(".modal.show, .modal.open, .modal-backdrop.show, [role='dialog']:not(.hidden)");
  return !!(openModal && openModal.offsetParent !== null);
}

function _getNavItems() {
  const nav = document.querySelector(".bottom-nav");
  if (!nav || nav.classList.contains("hidden")) return [];
  return [...nav.querySelectorAll("button, .nav-item, [data-tab]")].filter((el) => el.offsetParent !== null);
}

function _getAnimTargets() {
  const main = document.getElementById("mainApp");
  if (!main) return [];
  const targets = [...main.children].filter((el) => {
    if (el.classList.contains("hidden") || el.classList.contains("bottom-nav") || el.id === "fabBtn") return false;
    const pos = window.getComputedStyle(el).position;
    return pos !== "fixed" && pos !== "sticky";
  });
  return targets.length ? targets : [main];
}

function _getHintPill() {
  let pill = document.getElementById("nexoSwipeHint");
  if (!pill) {
    pill = document.createElement("div");
    pill.id = "nexoSwipeHint";
    pill.style.cssText = "position:fixed;top:50%;z-index:9990;padding:7px 13px;border-radius:999px;background:rgba(15,23,42,.86);border:1px solid rgba(96,165,250,.35);color:#f8fafc;font-size:12px;font-weight:700;backdrop-filter:blur(10px);pointer-events:none;opacity:0;transition:opacity .12s ease;box-shadow:0 8px 24px rgba(0,0,0,.45);";
    document.body.appendChild(pill);
  }
  return pill;
}

function _hideHintPill() {
  const pill = document.getElementById("nexoSwipeHint");
  if (pill) pill.style.opacity = "0";
}

function _resetTargets(targets, animateBack = true) {
  targets.forEach((el) => {
    el.style.transition = animateBack ? "transform .2s cubic-bezier(.22,1,.36,1), opacity .2s ease" : "none";
    el.style.transform = "translate3d(0,0,0)";
    el.style.opacity = "1";
  });
  setTimeout(() => {
    targets.forEach((el) => {
      el.style.transition = "";
      el.style.transform = "";
      el.style.opacity = "";
      el.style.willChange = "";
    });
  }, animateBack ? 210 : 0);
}

function _animateSwitch(items, activeIdx, dir, targets) {
  const nextIdx = activeIdx + dir;
  if (nextIdx < 0 || nextIdx >= items.length) {
    _resetTargets(targets, true);
    return;
  }
  targets.forEach((el) => {
    el.style.transition = "transform .12s ease-in, opacity .12s ease-in";
    el.style.transform = `translate3d(${dir > 0 ? "-36px" : "36px"},0,0)`;
    el.style.opacity = "0.35";
  });
  setTimeout(() => {
    items[nextIdx].click();
    if (navigator.vibrate) { try { navigator.vibrate(10); } catch (_) {} }
    const freshTargets = _getAnimTargets();
    freshTargets.forEach((el) => {
      el.style.transition = "none";
      el.style.transform = `translate3d(${dir > 0 ? "36px" : "-36px"},0,0)`;
      el.style.opacity = "0.4";
    });
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        freshTargets.forEach((el) => {
          el.style.transition = "transform .22s cubic-bezier(.22,1,.36,1), opacity .22s ease-out";
          el.style.transform = "translate3d(0,0,0)";
          el.style.opacity = "1";
        });
        setTimeout(() => {
          freshTargets.forEach((el) => {
            el.style.transition = ""; el.style.transform = ""; el.style.opacity = ""; el.style.willChange = "";
          });
        }, 230);
      });
    });
  }, 115);
}

export function initMobileSwipeNav() {
  if (window._nexoSwipeReady) return;
  window._nexoSwipeReady = true;

  let startX = 0, startY = 0, lastDx = 0, startTime = 0;
  let stateMode = "idle", rafId = null, cachedItems = [], activeIdx = -1, cachedTargets = [];

  const cleanup = (animateBack = true) => {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    _hideHintPill();
    if (stateMode === "dragging") _resetTargets(cachedTargets, animateBack);
    stateMode = "idle";
    lastDx = 0;
  };

  document.addEventListener("touchstart", (e) => {
    if (e.touches.length !== 1 || _hasBlockingOverlay()) { stateMode = "idle"; return; }
    const target = e.target;
    if (target.closest("input, textarea, select, [data-no-swipe], .bottom-nav") || _isScrollableX(target)) {
      stateMode = "idle";
      return;
    }
    cachedItems = _getNavItems();
    activeIdx = cachedItems.findIndex((el) => el.classList.contains("active") || el.getAttribute("aria-selected") === "true");
    if (cachedItems.length < 2 || activeIdx === -1) { stateMode = "idle"; return; }
    startX = e.touches[0].clientX;
    startY = e.touches[0].clientY;
    lastDx = 0;
    startTime = Date.now();
    stateMode = "pending";
  }, { passive: true });

  document.addEventListener("touchmove", (e) => {
    if (stateMode === "idle" || e.touches.length !== 1) return;
    const dx = e.touches[0].clientX - startX;
    const dy = e.touches[0].clientY - startY;

    if (stateMode === "pending") {
      if (Math.abs(dy) > 14 && Math.abs(dy) > Math.abs(dx)) { stateMode = "idle"; return; }
      if (Math.abs(dx) > 14 && Math.abs(dx) > Math.abs(dy) * 1.4) {
        stateMode = "dragging";
        cachedTargets = _getAnimTargets();
        cachedTargets.forEach((el) => { el.style.willChange = "transform, opacity"; el.style.transition = "none"; });
      } else { return; }
    }

    lastDx = dx;
    if (rafId) return;
    rafId = requestAnimationFrame(() => {
      rafId = null;
      const dir = lastDx < 0 ? 1 : -1;
      const targetIdx = activeIdx + dir;
      const hasNext = targetIdx >= 0 && targetIdx < cachedItems.length;
      const damped = hasNext ? Math.max(-72, Math.min(72, lastDx * 0.42)) : Math.max(-22, Math.min(22, lastDx * 0.16));

      cachedTargets.forEach((el) => {
        el.style.transform = `translate3d(${damped}px,0,0)`;
        el.style.opacity = hasNext ? String(Math.max(0.72, 1 - Math.abs(damped) / 260)) : "0.94";
      });

      const pill = _getHintPill();
      if (hasNext && Math.abs(lastDx) > 26) {
        const label = (cachedItems[targetIdx].innerText || "").trim().split("\n")[0] || "Siguiente";
        pill.textContent = dir > 0 ? `${label} →` : `← ${label}`;
        pill.style.left = dir > 0 ? "auto" : "14px";
        pill.style.right = dir > 0 ? "14px" : "auto";
        pill.style.transform = "translateY(-50%)";
        pill.style.opacity = String(Math.min(1, (Math.abs(lastDx) - 24) / 45));
      } else { pill.style.opacity = "0"; }
    });
  }, { passive: true });

  document.addEventListener("touchend", (e) => {
    if (stateMode !== "dragging") { stateMode = "idle"; return; }
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
    _hideHintPill();
    const dx = e.changedTouches?.[0] ? e.changedTouches[0].clientX - startX : lastDx;
    const velocity = Math.abs(dx) / Math.max(1, Date.now() - startTime);
    const dir = dx < 0 ? 1 : -1;
    const passed = Math.abs(dx) >= 62 || (Math.abs(dx) >= 38 && velocity > 0.38);
    stateMode = "idle";
    if (passed && activeIdx + dir >= 0 && activeIdx + dir < cachedItems.length) {
      _animateSwitch(cachedItems, activeIdx, dir, cachedTargets);
    } else { _resetTargets(cachedTargets, true); }
  }, { passive: true });

  document.addEventListener("touchcancel", () => cleanup(true), { passive: true });
}
