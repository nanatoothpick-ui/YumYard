/* =========================================================
   YumYard by Betty — the page-turn ("book flip") effect

   How it works
   - Each <section class="page"> is a page. One scroll / swipe /
     key press turns exactly one page, with a 3D flip on the
     page's left edge.
   - Only CSS transform + opacity are animated (see style.css),
     so it runs on the GPU. This file never animates anything
     frame-by-frame; it just switches CSS classes.

   Staying smooth (60 fps) — the effect switches itself OFF and
   the page becomes a normal, still, scrolling page when:
     • the visitor prefers reduced motion
     • Data Saver is on, or the connection is 2G/3G
     • the phone reports low memory (<= 2 GB) or <= 2 CPU cores
     • a quick speed test at load shows the screen can't keep up
     • the screen is very short (e.g. phone held sideways)
     • two page-turns in a row run below ~40 fps
   Testing helpers: add ?book=off (never use the effect) or
   ?book=force (always use it) to the web address.
   ========================================================= */
(function () {
  "use strict";

  var root = document.documentElement;
  var book = document.getElementById("book");
  if (!book) return;
  var pages = Array.prototype.slice.call(book.querySelectorAll(".page"));
  if (pages.length < 2) return;

  var FLIP_MS = 850;                 // keep in sync with --flip in style.css
  var mode = new URLSearchParams(location.search).get("book"); // "off" | "force" | null

  var active = false, locked = false;
  var idx = 0, lastEnd = 0, wheelAcc = 0, wheelTimer = null, slowFlips = 0, touch = null;
  var nav = document.getElementById("book-nav");
  var live = document.getElementById("book-live");
  var prevBtn, nextBtn, folio, dots = [];

  /* ---------- Should we use the effect at all? ---------- */
  function lowEndHints() {
    var n = navigator;
    var c = n.connection || n.mozConnection || n.webkitConnection;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return true;
    if (c && (c.saveData || /^(slow-2g|2g|3g)$/.test(c.effectiveType || ""))) return true;
    if (n.deviceMemory && n.deviceMemory <= 2) return true;
    if (n.hardwareConcurrency && n.hardwareConcurrency <= 2) return true;
    return false;
  }
  function viewportOk() { return window.innerHeight >= 420 && window.innerWidth >= 300; }

  // Measures ~32 frames. If the typical frame takes longer than 22 ms (under ~45 fps) we skip the effect.
  function probeFps(done) {
    var prev = 0, count = 0, deltas = [];
    function frame(t) {
      if (prev) deltas.push(t - prev);
      prev = t;
      if (++count < 32) { requestAnimationFrame(frame); return; }
      deltas.sort(function (a, b) { return a - b; });
      done(deltas[deltas.length >> 1] <= 22);
    }
    requestAnimationFrame(frame);
  }

  // While a page turns, count frames. Two slow turns in a row = switch the effect off for good.
  function watchFrames() {
    if (mode === "force") return;
    var start = performance.now(), frames = 0, last = start;
    (function tick(t) {
      frames++; last = t;
      if (t - start < FLIP_MS) { requestAnimationFrame(tick); return; }
      if (document.hidden) return;
      var fps = frames / ((last - start) / 1000);
      if (fps < 40) { if (++slowFlips >= 2) disable(); } else { slowFlips = 0; }
    })(start);
  }

  /* ---------- Page state ---------- */
  function scroller(i) { return pages[i].querySelector(".page__scroll"); }

  function render() {
    pages.forEach(function (p, i) {
      p.classList.toggle("is-current", i === idx);
      p.classList.toggle("is-next", i === idx + 1);
      p.classList.toggle("is-past", i < idx);
      var hidden = i !== idx;
      p.setAttribute("aria-hidden", hidden ? "true" : "false");
      if ("inert" in p) p.inert = hidden;      // keeps keyboard focus out of pages you can't see
    });
    if (prevBtn) {
      prevBtn.disabled = idx === 0;
      nextBtn.disabled = idx === pages.length - 1;
      folio.textContent = (idx + 1) + " / " + pages.length;
      dots.forEach(function (d, i) { d.classList.toggle("is-active", i === idx); });
    }
    if (live) live.textContent = "Page " + (idx + 1) + " of " + pages.length + ": " + (pages[idx].getAttribute("data-title") || "");
  }

  function go(n) {
    if (!active || locked || n === idx || n < 0 || n >= pages.length) return;
    locked = true;
    idx = n;
    book.classList.add("is-flipping");
    render();
    scroller(idx).scrollTop = 0;
    watchFrames();
    setTimeout(function () {
      locked = false;
      lastEnd = Date.now();
      book.classList.remove("is-flipping");
      var a = document.activeElement;
      if (!a || a === document.body || !pages[idx].contains(a)) pages[idx].focus({ preventScroll: true });
    }, FLIP_MS + 30);
  }

  // Can the page's own content still scroll in this direction? (for pages taller than the screen)
  function canScrollInside(s, dir) {
    if (s.scrollHeight <= s.clientHeight + 2) return false;
    return dir > 0 ? s.scrollTop + s.clientHeight < s.scrollHeight - 2 : s.scrollTop > 0;
  }

  /* ---------- Input: wheel, touch, keys, buttons ---------- */
  function onWheel(e) {
    if (e.ctrlKey || Math.abs(e.deltaY) < Math.abs(e.deltaX)) return;     // pinch-zoom / sideways: ignore
    var dir = e.deltaY > 0 ? 1 : -1;
    if (canScrollInside(scroller(idx), dir)) return;                     // let tall pages scroll first
    e.preventDefault();
    if (locked || Date.now() - lastEnd < 220) { wheelAcc = 0; return; }  // ignore trackpad "momentum" after a turn
    wheelAcc += e.deltaY;
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(function () { wheelAcc = 0; }, 160);
    if (Math.abs(wheelAcc) >= 30) { wheelAcc = 0; go(idx + dir); }
  }

  function onTouchStart(e) {
    if (e.touches.length !== 1) { touch = null; return; }
    var t = e.touches[0];
    touch = { x: t.clientX, y: t.clientY, top: scroller(idx).scrollTop };
  }
  function onTouchEnd(e) {
    if (!touch) return;
    var t = e.changedTouches[0], start = touch, s = scroller(idx);
    touch = null;
    var dx = start.x - t.clientX, dy = start.y - t.clientY;
    if (Math.abs(dy) >= 50 && Math.abs(dy) > Math.abs(dx)) {
      var dir = dy > 0 ? 1 : -1;
      if (Math.abs(s.scrollTop - start.top) > 2 || canScrollInside(s, dir)) return; // they were scrolling the page's content
      go(idx + dir);
    } else if (Math.abs(dx) >= 60 && Math.abs(dx) > Math.abs(dy)) {
      go(idx + (dx > 0 ? 1 : -1));
    }
  }

  function onKey(e) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    var tag = (e.target.tagName || "").toLowerCase();
    if (tag === "input" || tag === "textarea" || tag === "select") return;
    var k = e.key, dir = 0;
    if (k === "ArrowDown" || k === "PageDown" || k === "ArrowRight") dir = 1;
    else if (k === "ArrowUp" || k === "PageUp" || k === "ArrowLeft") dir = -1;
    else if (k === " " && (tag === "body" || tag === "html" || tag === "section")) dir = e.shiftKey ? -1 : 1;
    else if (k === "Home") { e.preventDefault(); go(0); return; }
    else if (k === "End") { e.preventDefault(); go(pages.length - 1); return; }
    if (!dir) return;
    var s = scroller(idx);
    if (canScrollInside(s, dir) && k !== "ArrowLeft" && k !== "ArrowRight") {
      e.preventDefault(); s.scrollBy({ top: dir * 120 }); return;
    }
    e.preventDefault();
    go(idx + dir);
  }

  function onClick(e) {
    var link = e.target.closest ? e.target.closest("[data-goto]") : null;
    if (!link || !active) return;
    e.preventDefault();
    go(parseInt(link.getAttribute("data-goto"), 10));
  }

  function setPerspective() {
    // wider screens need a longer "camera distance" so the page never clips as it swings out
    book.style.perspective = Math.max(900, Math.round(window.innerWidth * 2.2)) + "px";
  }
  function onResize() {
    if (!active) return;
    setPerspective();
    if (mode !== "force" && !viewportOk()) disable();
  }

  /* ---------- Page controls (arrows, dots, "2 / 5") ---------- */
  function mkButton(cls, label, inner) {
    var b = document.createElement("button");
    b.type = "button"; b.className = cls; b.setAttribute("aria-label", label); b.innerHTML = inner;
    return b;
  }
  function buildNav() {
    if (!nav || prevBtn) return;
    var chev = '<svg class="icon" aria-hidden="true"><use href="#i-chev"/></svg>';
    prevBtn = mkButton("book-nav__arrow book-nav__arrow--prev", "Previous page", chev);
    nextBtn = mkButton("book-nav__arrow book-nav__arrow--next", "Next page", chev);
    folio = document.createElement("span"); folio.className = "book-nav__folio";
    var dotWrap = document.createElement("div"); dotWrap.className = "book-nav__dots";
    pages.forEach(function (p, i) {
      var d = mkButton("book-nav__dot", "Go to page " + (i + 1) + ": " + (p.getAttribute("data-title") || ""), "");
      d.addEventListener("click", function () { go(i); });
      dots.push(d); dotWrap.appendChild(d);
    });
    prevBtn.addEventListener("click", function () { go(idx - 1); });
    nextBtn.addEventListener("click", function () { go(idx + 1); });
    nav.appendChild(prevBtn); nav.appendChild(dotWrap); nav.appendChild(folio); nav.appendChild(nextBtn);
  }

  /* ---------- On / off ---------- */
  function enable() {
    if (active) return;
    buildNav();
    pages.forEach(function (p) { p.setAttribute("tabindex", "-1"); });
    idx = 0; active = true;
    setPerspective();
    render();
    root.classList.add("book-on");
    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("touchstart", onTouchStart, { passive: true });
    window.addEventListener("touchend", onTouchEnd, { passive: true });
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
  }

  function disable() {
    if (!active) return;
    active = false; locked = false;
    root.classList.remove("book-on");
    book.classList.remove("is-flipping");
    book.style.perspective = "";
    pages.forEach(function (p) {
      p.classList.remove("is-current", "is-next", "is-past");
      p.removeAttribute("aria-hidden"); p.removeAttribute("tabindex");
      if ("inert" in p) p.inert = false;
    });
    window.removeEventListener("wheel", onWheel);
    window.removeEventListener("touchstart", onTouchStart);
    window.removeEventListener("touchend", onTouchEnd);
    window.removeEventListener("keydown", onKey);
    window.removeEventListener("resize", onResize);
    // keep the visitor on the page they were reading
    window.scrollTo(0, pages[idx].getBoundingClientRect().top + window.pageYOffset);
  }

  document.addEventListener("click", onClick);

  /* ---------- Start ---------- */
  if (mode === "off") return;
  if (mode === "force") { enable(); return; }
  if (lowEndHints() || !viewportOk()) return;           // slow / reduced-motion: stay as a still, normal page
  probeFps(function (fastEnough) {
    if (fastEnough && window.pageYOffset < 10 && viewportOk()) enable();
  });
})();
