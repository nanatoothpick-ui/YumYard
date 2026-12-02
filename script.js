/* =========================================================
   YumYard by Betty — page script
   What this does:
   1. Fills in phone/address/WhatsApp/social links from config.js
   2. Shows "Today" (using Accra time) + the day tabs
   3. Gives every dish its own pre-written WhatsApp order link
   4. Shows upcoming specials (they disappear after their date)
   5. Loads the live menu from jsonbin. If that isn't set up
      or can't be reached, the built-in menu in default-menu.js
      is shown instead, so the page never looks broken.
   ========================================================= */
(function () {
  "use strict";

  var CFG = window.YUMYARD_CONFIG || {};
  var BIZ = CFG.BUSINESS || {};
  var DAY_KEYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  var DAY_NAMES = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
  var SHORT = { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" };

  var menu = normalise(window.YUMYARD_DEFAULT_MENU);
  var selectedDay = null;
  var userPicked = false;

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function isSet(v) { return v && String(v).indexOf("PASTE") !== 0; }

  // Makes sure the menu always has the shape the page expects
  function normalise(m) {
    m = m || {};
    m.days = m.days || {};
    m.specials = Array.isArray(m.specials) ? m.specials : [];
    DAY_KEYS.forEach(function (k) {
      var d = m.days[k] = m.days[k] || {};
      d.label = d.label || DAY_NAMES[k];
      d.title = d.title || "";
      d.note = d.note || "";
      d.items = Array.isArray(d.items) ? d.items : [];
      d.active = d.active === true || d.active === "TRUE";
    });
    return m;
  }

  // Today's weekday and date in Accra, whatever the visitor's own timezone
  function accraToday() {
    var now = new Date();
    var long = new Intl.DateTimeFormat("en-US", { weekday: "long", timeZone: "Africa/Accra" }).format(now).toLowerCase();
    var iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Accra" }).format(now); // YYYY-MM-DD
    return { key: long.slice(0, 3), iso: iso };
  }

  function waLink(message) {
    return "https://wa.me/" + (BIZ.WHATSAPP || "") + "?text=" + encodeURIComponent(message);
  }
  function priceText(p) { return p ? "GH\u20B5" + p : "Ask"; }
  function isOpenDay(d) { return d && d.active && d.items.length > 0; }

  function prettyDate(iso) {
    if (!iso) return "Special";
    var p = iso.split("-");
    var d = new Date(+p[0], +p[1] - 1, +p[2]);
    if (isNaN(d)) return iso;
    return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" });
  }

  /* ---------- 1. business details ---------- */
  function applyBusiness() {
    document.querySelectorAll("[data-wa]").forEach(function (a) {
      a.href = waLink(a.dataset.wa || "Hi YumYard! I'd like to place an order.");
      a.target = "_blank"; a.rel = "noopener";
    });
    document.querySelectorAll("[data-phone]").forEach(function (a) {
      a.textContent = BIZ.PHONE_DISPLAY || "";
      a.href = "tel:+" + (BIZ.WHATSAPP || "");
    });
    document.querySelectorAll("[data-address]").forEach(function (n) {
      if (BIZ.ADDRESS) n.textContent = BIZ.ADDRESS;
    });
    document.querySelectorAll("[data-social]").forEach(function (a) {
      var url = BIZ[a.dataset.social.toUpperCase()];
      var li = a.closest("li");
      if (url) { a.href = url; } else if (li) { li.hidden = true; }
    });
  }

  /* ---------- dishes ---------- */
  function dishRow(item, forLabel) {
    var li = el("li", "dish");
    var info = el("div", "dish__info");
    info.appendChild(el("h4", "dish__name", item.name));
    if (item.description) info.appendChild(el("p", "dish__desc", item.description));

    var side = el("div", "dish__side");
    side.appendChild(el("span", "dish__price" + (item.price ? "" : " dish__price--ask"), priceText(item.price)));

    var order = el("a", "dish__order", "Order");
    order.href = waLink("Hi YumYard! I'd like to order " + item.name + (item.price ? " (GH\u20B5" + item.price + ")" : "") + " for " + forLabel + ".");
    order.target = "_blank"; order.rel = "noopener";
    order.setAttribute("aria-label", "Order " + item.name + " on WhatsApp");
    side.appendChild(order);

    li.appendChild(info);
    li.appendChild(side);
    return li;
  }
  function fillDishes(ul, items, forLabel) {
    ul.innerHTML = "";
    items.forEach(function (it) { ul.appendChild(dishRow(it, forLabel)); });
  }

  /* ---------- 2a. Today card ---------- */
  function renderToday() {
    var t = accraToday();
    var start = DAY_KEYS.indexOf(t.key);
    var pick = null, offset = 0;
    for (var i = 0; i < 7; i++) {
      var k = DAY_KEYS[(start + i) % 7];
      if (isOpenDay(menu.days[k])) { pick = k; offset = i; break; }
    }
    var eyebrow = document.getElementById("today-eyebrow");
    var title = document.getElementById("today-title");
    var note = document.getElementById("today-note");
    var list = document.getElementById("today-dishes");

    if (!pick) {
      eyebrow.textContent = "Menu";
      title.textContent = "Coming soon";
      note.textContent = "Message us on WhatsApp to ask what\u2019s cooking.";
      list.innerHTML = "";
      return;
    }
    var d = menu.days[pick];
    eyebrow.textContent = offset === 0 ? "Today \u00B7 " + d.label : "Next up \u00B7 " + d.label;
    title.textContent = d.title || d.label;
    note.textContent = d.note;
    fillDishes(list, d.items, offset === 0 ? "today" : d.label);
  }

  /* ---------- 2b. Day tabs + panel ---------- */
  function renderTabs() {
    var t = accraToday();
    var wrap = document.getElementById("day-tabs");
    wrap.innerHTML = "";
    DAY_KEYS.forEach(function (k) {
      var b = el("button", "day-tab", SHORT[k]);
      b.type = "button"; b.id = "tab-" + k; b.dataset.day = k;
      b.setAttribute("role", "tab");
      if (!isOpenDay(menu.days[k])) b.classList.add("is-off");
      if (k === t.key) b.classList.add("is-today");
      b.addEventListener("click", function () { userPicked = true; selectDay(k); });
      b.addEventListener("keydown", function (e) {
        var i = DAY_KEYS.indexOf(k);
        if (e.key === "ArrowRight") { e.preventDefault(); focusTab(DAY_KEYS[(i + 1) % 7]); }
        if (e.key === "ArrowLeft") { e.preventDefault(); focusTab(DAY_KEYS[(i + 6) % 7]); }
      });
      wrap.appendChild(b);
    });
    if (!userPicked || !selectedDay) {
      var start = DAY_KEYS.indexOf(t.key), first = t.key;
      for (var i = 0; i < 7; i++) {
        var k = DAY_KEYS[(start + i) % 7];
        if (isOpenDay(menu.days[k])) { first = k; break; }
      }
      selectedDay = first;
    }
    selectDay(selectedDay);
  }
  function focusTab(k) { userPicked = true; selectDay(k); document.getElementById("tab-" + k).focus(); }

  function selectDay(k) {
    selectedDay = k;
    DAY_KEYS.forEach(function (key) {
      var b = document.getElementById("tab-" + key);
      var on = key === k;
      b.setAttribute("aria-selected", on ? "true" : "false");
      b.tabIndex = on ? 0 : -1;
    });
    var panel = document.getElementById("day-panel");
    panel.setAttribute("aria-labelledby", "tab-" + k);
    panel.innerHTML = "";
    var d = menu.days[k];

    var intro = el("div", "day-panel__intro");
    intro.appendChild(el("p", "day-panel__day", DAY_NAMES[k]));
    intro.appendChild(el("h3", "day-panel__title", isOpenDay(d) ? (d.title || d.label) : "Resting day"));
    if (isOpenDay(d) && d.note) intro.appendChild(el("p", "day-panel__note", d.note));
    panel.appendChild(intro);

    var box = el("div", "day-panel__list");
    if (isOpenDay(d)) {
      var ul = el("ul", "dishes");
      fillDishes(ul, d.items, d.label);
      box.appendChild(ul);
    } else {
      box.appendChild(el("p", "empty-note", "We\u2019re not cooking on " + DAY_NAMES[k] + ". Pick another day, or message us on WhatsApp to ask about special orders."));
    }
    panel.appendChild(box);
  }

  /* ---------- 4. Specials ---------- */
  function upcomingSpecials() {
    var today = accraToday().iso;
    return menu.specials
      .filter(function (s) { return s.items && s.items.length && (!s.date || s.date >= today); })
      .sort(function (a, b) { return (a.date || "9999").localeCompare(b.date || "9999"); });
  }

  function renderSpecials() {
    var list = upcomingSpecials();
    var section = document.getElementById("specials");
    var grid = document.getElementById("special-grid");
    var banner = document.getElementById("special-banner");
    var link = document.querySelector("[data-specials-link]");

    section.hidden = !list.length;
    if (link) link.hidden = !list.length;
    banner.hidden = !list.length;
    grid.innerHTML = "";
    if (!list.length) return;

    banner.textContent = "\u2605 Special \u00B7 " + prettyDate(list[0].date) + " \u2014 " + list[0].title;

    list.forEach(function (s) {
      var card = el("article", "special-card");
      card.appendChild(el("span", "special-card__badge", "Special"));
      card.appendChild(el("p", "special-card__date", prettyDate(s.date)));
      card.appendChild(el("h3", "special-card__title", s.title));
      if (s.note) card.appendChild(el("p", "special-card__note", s.note));
      var ul = el("ul", "dishes");
      fillDishes(ul, s.items, s.date ? prettyDate(s.date) : s.title);
      card.appendChild(ul);
      grid.appendChild(card);
    });
  }

  /* ---------- Ticker ---------- */
  function renderTicker() {
    var names = [], seen = {};
    function add(items) { items.forEach(function (it) { if (it.name && !seen[it.name]) { seen[it.name] = 1; names.push(it.name); } }); }
    DAY_KEYS.forEach(function (k) { if (isOpenDay(menu.days[k])) add(menu.days[k].items); });
    upcomingSpecials().forEach(function (s) { add(s.items); });

    var ticker = document.getElementById("ticker");
    var track = document.getElementById("ticker-track");
    track.innerHTML = "";
    if (names.length < 3) { ticker.hidden = true; return; }
    ticker.hidden = false;
    // The list is written twice so the loop animation is seamless
    for (var r = 0; r < 2; r++) names.forEach(function (n) { track.appendChild(el("span", "ticker__item", n)); });
  }

  function renderAll() {
    renderToday();
    renderTabs();
    renderSpecials();
    renderTicker();
  }

  /* ---------- 5. live menu ---------- */
  function loadLiveMenu() {
    if (!isSet(CFG.BIN_ID)) return;
    fetch("https://api.jsonbin.io/v3/b/" + CFG.BIN_ID + "/latest", { headers: { "X-Bin-Meta": "false" } })
      .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.json(); })
      .then(function (data) {
        var rec = data.record || data;
        if (!rec || !rec.days) throw new Error("Unexpected menu format");
        menu = normalise(rec);
        renderAll();
      })
      .catch(function (err) {
        console.warn("YumYard: showing the built-in menu (live menu unavailable).", err);
      });
  }

  /* ---------- page niceties ---------- */
  function setupPage() {
    var year = document.getElementById("year");
    if (year) year.textContent = new Date().getFullYear();

    var header = document.getElementById("site-header");
    function onScroll() { header.classList.toggle("is-scrolled", window.scrollY > 10); }
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();

    var targets = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) {
      targets.forEach(function (t) { t.classList.add("is-visible"); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("is-visible"); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: "0px 0px -30px 0px" });
    targets.forEach(function (t) { io.observe(t); });
  }

  applyBusiness();
  renderAll();
  setupPage();
  loadLiveMenu();
})();
