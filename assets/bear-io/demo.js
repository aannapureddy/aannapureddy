/* bear-io embed cards (see _includes/bear-io-demo.html). No dependencies.
   A click swaps the poster for an iframe of assets/bear-io/embed.html; only one game runs
   at a time, so starting a second card returns the first to its poster. */
(function () {
  "use strict";
  if (window.__bearplayInit) return;
  window.__bearplayInit = true;

  var live = null; // the figure whose game is running

  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function canFullscreen(el) { return !!(el.requestFullscreen || el.webkitRequestFullscreen); }

  function focusGame(fig) {
    var frame = fig.querySelector("iframe");
    if (!frame) return;
    try { frame.focus({ preventScroll: true }); } catch (e) { frame.focus(); }
    try {
      frame.contentWindow.focus();
      var c = frame.contentDocument && frame.contentDocument.getElementById("glcanvas");
      if (c) c.focus({ preventScroll: true });
    } catch (e) {}
  }

  function stop(fig) {
    var stage = fig.querySelector(".bearplay__stage");
    var frame = stage.querySelector("iframe");
    if (frame) frame.remove();
    var start = fig.querySelector("[data-bp-start]");
    if (start) start.hidden = false;
    fig.querySelector("[data-bp-reload]").hidden = true;
    fig.classList.remove("is-live");
    fig.removeAttribute("data-phase");
    if (live === fig) live = null;
  }

  function start(fig) {
    if (fig.querySelector("iframe")) { focusGame(fig); return; }
    if (live && live !== fig) stop(live);
    var stage = fig.querySelector(".bearplay__stage");
    var frame = document.createElement("iframe");
    frame.className = "bearplay__frame";
    frame.src = fig.getAttribute("data-src");
    frame.title = fig.querySelector(".bearplay__title").textContent;
    frame.setAttribute("allow", "autoplay; fullscreen; gamepad");
    frame.addEventListener("load", function () { focusGame(fig); });
    stage.appendChild(frame);
    fig.querySelector("[data-bp-start]").hidden = true;
    fig.querySelector("[data-bp-reload]").hidden = false;
    fig.classList.add("is-live");
    fig.setAttribute("data-phase", "booting");
    live = fig;
    focusGame(fig);
  }

  function toggleFullscreen(fig) {
    var stage = fig.querySelector(".bearplay__stage");
    if (fsElement() === stage) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    if (!canFullscreen(stage)) {
      // iPhone Safari has no element fullscreen: give the game a whole tab instead.
      window.open(fig.getAttribute("data-src"), "_blank", "noopener");
      return;
    }
    start(fig);
    var req = stage.requestFullscreen || stage.webkitRequestFullscreen;
    var p = req.call(stage);
    if (p && p.then) p.then(function () { focusGame(fig); }, function () {});
  }

  function setup(fig) {
    if (fig.__bearplay) return;
    fig.__bearplay = true;
    fig.querySelector("[data-bp-start]").addEventListener("click", function () { start(fig); });
    fig.querySelector("[data-bp-full]").addEventListener("click", function () { toggleFullscreen(fig); });
    fig.querySelector("[data-bp-reload]").addEventListener("click", function () {
      var frame = fig.querySelector("iframe");
      if (!frame) return start(fig);
      fig.setAttribute("data-phase", "booting");
      try { frame.contentWindow.location.reload(); } catch (e) { frame.src = frame.src; }
      focusGame(fig);
    });
  }

  document.addEventListener("fullscreenchange", onFsChange);
  document.addEventListener("webkitfullscreenchange", onFsChange);
  function onFsChange() {
    var el = fsElement();
    document.querySelectorAll("[data-bearplay]").forEach(function (fig) {
      var on = el === fig.querySelector(".bearplay__stage");
      var b = fig.querySelector("[data-bp-full]");
      b.textContent = on ? "Exit full screen" : "Full screen";
      b.setAttribute("aria-label", on ? "Exit full screen" : "Play full screen");
      if (on || fig === live) focusGame(fig);
    });
  }

  // Phases reported by the embed page (booting, running, starting, watching, watch-failed, error).
  window.addEventListener("message", function (e) {
    if (e.origin !== location.origin || !e.data || e.data.source !== "bear-io-embed") return;
    document.querySelectorAll("[data-bearplay] iframe").forEach(function (frame) {
      if (frame.contentWindow === e.source) frame.closest("[data-bearplay]").setAttribute("data-phase", e.data.phase);
    });
  });

  // The game draws a 320x180 view at the largest whole-number scale that fits (in device
  // pixels) and fills the rest with black. Shrinking the card a little to the nearest whole
  // multiple removes those bars; skip it when it would cost more than 15% of the width.
  function snap(fig) {
    if (fig.classList.contains("full")) return;
    fig.style.maxWidth = "";
    var dpr = window.devicePixelRatio || 1;
    var avail = fig.getBoundingClientRect().width - 2; // minus the 1px borders
    var n = Math.floor((avail * dpr - 1) / 320);
    var w = (n * 320 + 1) / dpr; // one spare device pixel so rounding never drops a scale step
    if (n >= 1 && w <= avail && w >= 0.85 * avail) fig.style.maxWidth = (w + 2) + "px";
  }
  function snapAll() { document.querySelectorAll("[data-bearplay]").forEach(snap); }
  var snapQueued = false;
  window.addEventListener("resize", function () {
    if (snapQueued || fsElement()) return;
    snapQueued = true;
    requestAnimationFrame(function () { snapQueued = false; snapAll(); });
  });

  function init() { document.querySelectorAll("[data-bearplay]").forEach(setup); snapAll(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
