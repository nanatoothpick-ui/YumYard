/* =========================================================
   YumYard Admin — logic
   The whole menu is ONE JSON document stored in a free
   jsonbin.io "bin": loading is one GET, saving is one PUT of
   the whole document. No rows, no IDs to track.

   The password is checked right here on the page (not by a
   server). It keeps casual visitors out — the page isn't linked
   from the public site — but anyone who reads these files could
   find the password and MASTER_KEY. That trade-off is what keeps
   this simple. See SETUP.md.
   ========================================================= */
(function () {
  var CFG = window.YUMYARD_CONFIG;
  var DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  var DAY_LABELS = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };
  var API_BASE = "https://api.jsonbin.io/v3/b/";

  var menu = null; // { days: {...}, specials: [...] }

  var els = {
    loginScreen: document.getElementById("login-screen"),
    loginForm: document.getElementById("login-form"),
    passwordInput: document.getElementById("password-input"),
    loginBtn: document.getElementById("login-btn"),
    loginStatus: document.getElementById("login-status"),
    dashboard: document.getElementById("dashboard"),
    logoutBtn: document.getElementById("logout-btn"),
    toast: document.getElementById("toast"),
    weeklyCards: document.getElementById("weekly-cards"),
    specialsCards: document.getElementById("specials-cards"),
    newSpecialItems: document.getElementById("new-special-items"),
    addSpecialItemBtn: document.getElementById("add-special-item-btn"),
    saveNewSpecialBtn: document.getElementById("save-new-special-btn")
  };

  /* ---- Config check ---- */
  function isSet(v) { return v && String(v).indexOf("PASTE") !== 0; }
  var configured = CFG && isSet(CFG.BIN_ID) && isSet(CFG.MASTER_KEY) && isSet(CFG.ADMIN_PASSWORD);
  if (!configured) {
    els.loginStatus.textContent = "Setup isn't finished yet — see SETUP.md.";
    els.loginBtn.disabled = true;
  }

  /* ---- Login ---- */
  els.loginForm.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!configured) return;
    if (els.passwordInput.value !== CFG.ADMIN_PASSWORD) {
      els.loginStatus.textContent = "Incorrect password";
      els.passwordInput.value = "";
      els.passwordInput.focus();
      return;
    }
    els.loginStatus.textContent = "";
    els.loginScreen.hidden = true;
    els.dashboard.hidden = false;
    loadMenu();
  });

  els.logoutBtn.addEventListener("click", function () {
    els.dashboard.hidden = true;
    els.loginScreen.hidden = false;
    els.passwordInput.value = "";
  });

  /* ---- Tabs ---- */
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tab-btn").forEach(function (b) { b.classList.remove("is-active"); });
      document.querySelectorAll(".panel").forEach(function (p) { p.hidden = true; });
      btn.classList.add("is-active");
      document.getElementById(btn.dataset.tab).hidden = false;
    });
  });

  /* ---- Toast ---- */
  var toastTimer = null;
  function showToast(msg, isError) {
    els.toast.textContent = msg;
    els.toast.className = "toast is-visible" + (isError ? " is-error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.className = "toast"; }, 3200);
  }

  /* ---- jsonbin: one GET, one PUT ---- */
  function loadMenu() {
    fetch(API_BASE + CFG.BIN_ID + "/latest", { headers: { "X-Master-Key": CFG.MASTER_KEY } })
      .then(function (res) {
        if (!res.ok) throw new Error("Could not load the menu (" + res.status + ")");
        return res.json();
      })
      .then(function (data) {
        menu = data.record;
        if (!menu.days) menu.days = {};
        if (!menu.specials) menu.specials = [];
        renderWeeklyPanel();
        renderSpecialsPanel();
      })
      .catch(function (err) {
        showToast(err.message, true);
        els.weeklyCards.innerHTML = '<p class="loading-msg">Could not load the menu. Double-check BIN_ID and MASTER_KEY in config.js.</p>';
      });
  }

  function saveMenu() {
    return fetch(API_BASE + CFG.BIN_ID, {
      method: "PUT",
      headers: { "Content-Type": "application/json", "X-Master-Key": CFG.MASTER_KEY },
      body: JSON.stringify(menu)
    }).then(function (res) {
      if (!res.ok) throw new Error("Save failed (" + res.status + ")");
      return res.json();
    });
  }

  function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }

  /* ---- Weekly panel ---- */
  function renderWeeklyPanel() {
    els.weeklyCards.innerHTML = "";
    DAY_ORDER.forEach(function (dayKey) {
      if (!menu.days[dayKey]) {
        menu.days[dayKey] = { label: DAY_LABELS[dayKey], title: "", note: "", active: false, items: [] };
      }
      if (!menu.days[dayKey].items) menu.days[dayKey].items = [];
      els.weeklyCards.appendChild(buildDayCard(dayKey, menu.days[dayKey]));
    });
  }

  function buildDayCard(dayKey, day) {
    var card = document.createElement("div");
    card.className = "day-card";
    card.innerHTML =
      '<div class="day-card__head">' +
        '<h3>' + DAY_LABELS[dayKey] + '</h3>' +
        '<label class="switch"><input type="checkbox" class="day-active"' + (day.active ? " checked" : "") + '><span class="switch-track"></span></label>' +
      '</div>' +
      '<label>Shown as<input type="text" class="day-label" value="' + escapeAttr(day.label) + '"></label>' +
      '<label>Special title<input type="text" class="day-title" value="' + escapeAttr(day.title) + '"></label>' +
      '<label>Note<textarea class="day-note">' + escapeHTML(day.note) + '</textarea></label>' +
      '<div class="item-rows"></div>' +
      '<button type="button" class="btn-small add-item-btn">+ Add dish</button>' +
      '<button type="button" class="btn btn--primary day-card__save">Save ' + DAY_LABELS[dayKey] + '</button>';

    var itemRowsEl = card.querySelector(".item-rows");
    day.items.forEach(function (item) { itemRowsEl.appendChild(buildItemRow(item)); });

    card.querySelector(".add-item-btn").addEventListener("click", function () {
      itemRowsEl.appendChild(buildItemRow({ id: genId(), name: "", description: "", price: "" }));
    });

    card.querySelector(".day-card__save").addEventListener("click", function () {
      day.label = card.querySelector(".day-label").value.trim();
      day.title = card.querySelector(".day-title").value.trim();
      day.note = card.querySelector(".day-note").value.trim();
      day.active = card.querySelector(".day-active").checked;
      day.items = readItemRows(itemRowsEl);
      saveMenu()
        .then(function () { showToast(DAY_LABELS[dayKey] + " saved \u2713"); })
        .catch(function (err) { showToast(err.message, true); });
    });
    return card;
  }

  function buildItemRow(item) {
    var row = document.createElement("div");
    row.className = "item-row";
    row.dataset.id = item.id || genId();
    row.innerHTML =
      '<input type="text" class="item-name" placeholder="Dish name" value="' + escapeAttr(item.name) + '">' +
      '<input type="text" class="item-desc" placeholder="Short description" value="' + escapeAttr(item.description) + '">' +
      '<input type="number" class="item-price" placeholder="GH\u20B5" value="' + escapeAttr(item.price) + '">' +
      '<button type="button" class="remove-item-btn" title="Remove this dish">&times;</button>';
    row.querySelector(".remove-item-btn").addEventListener("click", function () { row.remove(); });
    return row;
  }

  function readItemRows(container) {
    return Array.prototype.slice.call(container.querySelectorAll(".item-row"))
      .map(function (row) {
        return {
          id: row.dataset.id,
          name: row.querySelector(".item-name").value.trim(),
          description: row.querySelector(".item-desc").value.trim(),
          price: row.querySelector(".item-price").value.trim()
        };
      })
      .filter(function (it) { return it.name; });
  }

  /* ---- Specials panel ---- */
  function renderSpecialsPanel() {
    els.specialsCards.innerHTML = "";
    var sorted = menu.specials.slice().sort(function (a, b) { return (a.date || "").localeCompare(b.date || ""); });
    if (!sorted.length) {
      els.specialsCards.innerHTML = '<p class="loading-msg">No specials yet — add one above.</p>';
      return;
    }
    sorted.forEach(function (special) { els.specialsCards.appendChild(buildSpecialCard(special)); });
  }

  function buildSpecialCard(special) {
    var card = document.createElement("div");
    card.className = "special-card";
    card.innerHTML =
      '<span class="special-card__date">' + escapeHTML(special.date || "No date set") + '</span>' +
      '<label>Title<input type="text" class="special-title" value="' + escapeAttr(special.title) + '"></label>' +
      '<label>Date<input type="date" class="special-date" value="' + escapeAttr(special.date) + '"></label>' +
      '<label>Note<textarea class="special-note">' + escapeHTML(special.note) + '</textarea></label>' +
      '<div class="item-rows"></div>' +
      '<button type="button" class="btn-small add-item-btn">+ Add dish</button>' +
      '<button type="button" class="btn btn--primary special-card__save">Save</button>' +
      '<button type="button" class="delete-special-btn">Delete this special</button>';

    var itemRowsEl = card.querySelector(".item-rows");
    (special.items || []).forEach(function (item) { itemRowsEl.appendChild(buildItemRow(item)); });

    card.querySelector(".add-item-btn").addEventListener("click", function () {
      itemRowsEl.appendChild(buildItemRow({ id: genId(), name: "", description: "", price: "" }));
    });

    card.querySelector(".special-card__save").addEventListener("click", function () {
      special.title = card.querySelector(".special-title").value.trim();
      special.date = card.querySelector(".special-date").value.trim();
      special.note = card.querySelector(".special-note").value.trim();
      special.items = readItemRows(itemRowsEl);
      saveMenu()
        .then(function () { showToast("Special saved \u2713"); })
        .catch(function (err) { showToast(err.message, true); });
    });

    card.querySelector(".delete-special-btn").addEventListener("click", function () {
      if (!confirm("Remove this special from the live site?")) return;
      menu.specials = menu.specials.filter(function (s) { return s !== special; });
      saveMenu()
        .then(function () { renderSpecialsPanel(); showToast("Special removed"); })
        .catch(function (err) { showToast(err.message, true); });
    });
    return card;
  }

  /* ---- Add-new-special form ---- */
  els.addSpecialItemBtn.addEventListener("click", function () {
    els.newSpecialItems.appendChild(buildItemRow({ id: genId(), name: "", description: "", price: "" }));
  });
  els.addSpecialItemBtn.click(); // start with one empty dish row

  els.saveNewSpecialBtn.addEventListener("click", function () {
    var date = document.getElementById("new-special-date").value.trim();
    var title = document.getElementById("new-special-title").value.trim();
    var note = document.getElementById("new-special-note").value.trim();
    if (!menu) { showToast("Menu hasn't loaded yet", true); return; }
    if (!title) { showToast("Give the special a title first", true); return; }
    var items = readItemRows(els.newSpecialItems);
    if (!items.length) { showToast("Add at least one dish", true); return; }

    menu.specials.push({ id: genId(), date: date, title: title, note: note, items: items });
    saveMenu().then(function () {
      document.getElementById("new-special-date").value = "";
      document.getElementById("new-special-title").value = "";
      document.getElementById("new-special-note").value = "";
      els.newSpecialItems.innerHTML = "";
      els.addSpecialItemBtn.click();
      renderSpecialsPanel();
      showToast("Special added \u2713");
    }).catch(function (err) { showToast(err.message, true); });
  });

  /* ---- Helpers ---- */
  function escapeHTML(str) {
    return String(str || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escapeAttr(str) { return escapeHTML(str); }
})();
