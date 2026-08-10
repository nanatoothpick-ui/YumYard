/* =========================================================
   YumYard by Betty — small progressive-enhancement script
   Everything on the page works fine without this file; it
   just adds a gentle scroll-reveal to the menu cards and
   dish cards, and a subtle "scrolled" state on the nav.
   ========================================================= */

(function () {
  var prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)"
  ).matches;

  /* ---- Nav: add a slightly stronger shadow once scrolled ---- */
  var nav = document.getElementById("nav");
  if (nav) {
    var onScroll = function () {
      if (window.scrollY > 12) {
        nav.classList.add("nav--scrolled");
      } else {
        nav.classList.remove("nav--scrolled");
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }

  /* ---- Scroll reveal for menu notes, dishes, and the bag ---- */
  var revealTargets = document.querySelectorAll(
    ".note, .dish, .packaging__bag-shape, .story__quote"
  );

  if (!revealTargets.length) return;

  if (prefersReducedMotion || !("IntersectionObserver" in window)) {
    // No animation needed — just make sure everything is visible.
    revealTargets.forEach(function (el) {
      el.classList.add("is-visible");
    });
    return;
  }

  revealTargets.forEach(function (el) {
    el.classList.add("reveal");
  });

  var observer = new IntersectionObserver(
    function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.15, rootMargin: "0px 0px -40px 0px" }
  );

  revealTargets.forEach(function (el) {
    observer.observe(el);
  });
})();

/* =========================================================
   Live menu loader
   Reads the published Google Sheet (set up via SETUP.md) and
   swaps it in for the hard-coded menu below. If the sheet
   isn't configured yet, or the fetch fails for any reason,
   this quietly does nothing and the hard-coded menu already
   in index.html stays exactly as it is — the site never
   breaks because of a spreadsheet problem.
   ========================================================= */
(function () {
  var DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  var DAY_TILT = {
    mon: "-2deg", tue: "1.5deg", wed: "-1deg",
    thu: "1deg", fri: "-1.5deg", sat: "2deg", sun: "-1deg"
  };

  /* ---- Minimal CSV parser (handles quoted fields with commas) ---- */
  function parseCSV(text) {
    var rows = [], row = [], field = "", inQuotes = false;
    for (var i = 0; i < text.length; i++) {
      var c = text[i];
      if (inQuotes) {
        if (c === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else { inQuotes = false; }
        } else {
          field += c;
        }
      } else if (c === '"') {
        inQuotes = true;
      } else if (c === ",") {
        row.push(field); field = "";
      } else if (c === "\n") {
        row.push(field); rows.push(row); row = []; field = "";
      } else if (c !== "\r") {
        field += c;
      }
    }
    if (field.length || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function rowsToObjects(rows) {
    if (!rows.length) return [];
    var headers = rows[0].map(function (h) { return h.trim(); });
    return rows.slice(1)
      .filter(function (r) { return r.some(function (c) { return c && c.trim() !== ""; }); })
      .map(function (r) {
        var obj = {};
        headers.forEach(function (h, i) { obj[h] = (r[i] || "").trim(); });
        return obj;
      });
  }

  function fetchSheetCSV(sheetName) {
    var id = window.YUMYARD_CONFIG.SPREADSHEET_ID;
    var url = "https://docs.google.com/spreadsheets/d/" + id +
      "/gviz/tq?tqx=out:csv&sheet=" + encodeURIComponent(sheetName);
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error("Failed to fetch " + sheetName);
      return res.text();
    }).then(function (text) {
      return rowsToObjects(parseCSV(text));
    });
  }

  function escapeHTML(str) {
    return String(str).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function formatDate(iso) {
    var d = new Date(iso + "T00:00:00");
    if (isNaN(d)) return iso;
    return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "short" });
  }

  function buildNoteCard(data) {
    var el = document.createElement("article");
    el.className = "note" + (data.special ? " note--special" : "") + " is-visible";
    el.style.setProperty("--tilt", data.tilt);
    var itemsHTML = data.items
      .slice()
      .sort(function (a, b) { return (parseInt(a.SortOrder, 10) || 0) - (parseInt(b.SortOrder, 10) || 0); })
      .map(function (it) {
        var label = escapeHTML(it.ItemName) + (it.ItemDescription ? " — " + escapeHTML(it.ItemDescription) : "");
        var price = it.Price ? "GH₵" + escapeHTML(it.Price) : "Ask price";
        return "<li><span>" + label + "</span><b>" + price + "</b></li>";
      }).join("");
    el.innerHTML =
      '<span class="note__tape"></span>' +
      '<h3 class="note__day">' + escapeHTML(data.dayLabel) + "</h3>" +
      '<p class="note__label">' + escapeHTML(data.title || "") + "</p>" +
      '<ul class="note__list">' + itemsHTML + "</ul>" +
      (data.note ? '<p class="note__desc">' + escapeHTML(data.note) + "</p>" : "");
    return el;
  }

  function renderMenu(days, items, specials, specialItems) {
    var container = document.querySelector(".notes");
    if (!container) return;
    var frag = document.createDocumentFragment();

    DAY_ORDER.forEach(function (dayKey) {
      var day = days.find(function (d) { return d.DayKey === dayKey; });
      if (!day || day.Active !== "TRUE") return;
      var dayItems = items.filter(function (it) { return it.DayKey === dayKey && it.Active === "TRUE"; });
      if (!dayItems.length) return;
      frag.appendChild(buildNoteCard({
        dayLabel: day.DayLabel, title: day.Title, note: day.Note,
        tilt: DAY_TILT[dayKey] || "0deg", items: dayItems
      }));
    });

    var today = new Date(); today.setHours(0, 0, 0, 0);
    specials
      .filter(function (sp) {
        if (sp.Active !== "TRUE") return false;
        if (!sp.Date) return true;
        var d = new Date(sp.Date + "T00:00:00");
        return d >= today;
      })
      .sort(function (a, b) { return (a.Date || "").localeCompare(b.Date || ""); })
      .forEach(function (sp) {
        var spItems = specialItems.filter(function (it) { return it.SpecialID === sp.SpecialID && it.Active === "TRUE"; });
        if (!spItems.length) return;
        frag.appendChild(buildNoteCard({
          dayLabel: sp.Date ? formatDate(sp.Date) : "Special",
          title: sp.Title, note: sp.Note, tilt: "-1.5deg",
          items: spItems, special: true
        }));
      });

    // Only replace the hard-coded menu once we actually have live cards to show.
    if (frag.childNodes.length) {
      container.innerHTML = "";
      container.appendChild(frag);
    }
  }

  function loadMenuFromSheet() {
    var cfg = window.YUMYARD_CONFIG;
    if (!cfg || !cfg.SPREADSHEET_ID || cfg.SPREADSHEET_ID.indexOf("PASTE") === 0) {
      return; // Not configured yet — keep showing the hard-coded menu.
    }
    Promise.all([
      fetchSheetCSV(cfg.SHEETS.WEEKLY_MENU),
      fetchSheetCSV(cfg.SHEETS.WEEKLY_ITEMS),
      fetchSheetCSV(cfg.SHEETS.SPECIALS),
      fetchSheetCSV(cfg.SHEETS.SPECIAL_ITEMS)
    ]).then(function (results) {
      renderMenu(results[0], results[1], results[2], results[3]);
    }).catch(function (err) {
      // Sheet unreachable, not shared publicly yet, or a typo in config.js —
      // fall back silently to the hard-coded menu already in the page.
      console.warn("YumYard: could not load live menu, showing default menu.", err);
    });
  }

  document.addEventListener("DOMContentLoaded", loadMenuFromSheet);
})();
