// ==UserScript==
// @name         YouTube Auto-Reload on Error / Black Screen
// @namespace    ytar
// @version      1.3
// @description  Reloads the page when YouTube shows a playback error OR the player stalls (no playback progress) for too long
// @match        https://www.youtube.com/*
// @grant        none
// @run-at       document-start
// ==/UserScript==

(function () {
  // ---- tune these to taste ----
  const STALL_TIMEOUT_MS = 4000;  // how long with no playback progress before reloading
  const RELOAD_DELAY_MS  = 1000;  // countdown before the actual reload
  const CHECK_INTERVAL_MS = 1000; // how often to check
  // -----------------------------

  const ERROR_SELECTOR = '.ytp-error-content-wrap-reason';

  let reloadScheduled = false;
  let lastTime = -1;
  let lastProgressAt = Date.now();

  function makeToast(text, bg) {
    const existing = document.getElementById('ytar-toast');
    if (existing) existing.remove();
    const toast = document.createElement('div');
    toast.id = 'ytar-toast';
    toast.textContent = text;
    Object.assign(toast.style, {
      position: 'fixed',
      bottom: '32px',
      left: '50%',
      transform: 'translateX(-50%)',
      background: bg,
      color: '#fff',
      padding: '12px 24px',
      borderRadius: '8px',
      fontSize: '15px',
      fontFamily: 'Roboto, Arial, sans-serif',
      zIndex: '999999',
      boxShadow: '0 4px 16px rgba(0,0,0,0.4)',
      pointerEvents: 'none',
      transition: 'opacity 0.3s ease',
      opacity: '1',
    });
    document.body.appendChild(toast);
    return toast;
  }

  function scheduleReload(reason) {
    if (reloadScheduled) return;
    reloadScheduled = true;
    console.log('[ytar] reloading:', reason);
    makeToast(`${reason} Reloading...`, 'rgba(180, 20, 20, 0.92)');
    setTimeout(() => window.location.reload(), RELOAD_DELAY_MS);
  }

  // Detector 1: YouTube's own error UI
  function watchForErrorUI() {
    const observer = new MutationObserver(() => {
      if (document.querySelector(ERROR_SELECTOR)) {
        scheduleReload('YouTube playback error detected.');
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  // Detector 2: continuous stall watchdog
  function watchForStall() {
    setInterval(() => {
      if (reloadScheduled) return;
      if (!location.pathname.startsWith('/watch')) {
        lastProgressAt = Date.now();
        return;
      }
      const video = document.querySelector('video.html5-main-video');
      if (!video) { lastProgressAt = Date.now(); return; }

      // user paused it themselves, or it finished — not a stall
      if ((video.paused && video.readyState > 0) || video.ended) {
        lastProgressAt = Date.now();
        return;
      }

      if (video.currentTime !== lastTime) {
        lastTime = video.currentTime;
        lastProgressAt = Date.now();
        return;
      }

      if (Date.now() - lastProgressAt >= STALL_TIMEOUT_MS) {
        scheduleReload('Stalled player detected.');
      }
    }, CHECK_INTERVAL_MS);
  }

  // reset the timer whenever YouTube navigates to a new video
  function watchNavigation() {
    window.addEventListener('yt-navigate-finish', () => {
      lastTime = -1;
      lastProgressAt = Date.now();
    });
  }

  function start() {
    console.log('[ytar] auto-reload script v1.3 running');
    watchForErrorUI();
    watchForStall();
    watchNavigation();
  }

  if (document.body) {
    start();
  } else {
    document.addEventListener('DOMContentLoaded', start);
  }
})();
