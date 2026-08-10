/* =========================================================
   YumYard Admin — logic
   Signs Betty in with her Google account, then reads and
   writes the menu directly to the Google Sheet using the
   Sheets API. No custom server or password system needed —
   Google's own login is the login, and the Sheet's own
   sharing settings decide who is allowed to save changes.
   ========================================================= */

(function () {
  var CFG = window.YUMYARD_CONFIG;
  var DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
  var DAY_LABELS = { mon: "Monday", tue: "Tuesday", wed: "Wednesday", thu: "Thursday", fri: "Friday", sat: "Saturday", sun: "Sunday" };

  var accessToken = null;
  var tokenClient = null;

  // In-memory copy of everything in the sheet, kept in sync as
  // Betty edits. Each row object carries its own `rowNumber` so
  // we know exactly which sheet row to write back to.
  var state = { days: [], items: [], specials: [], specialItems: [] };

  var els = {
    loginScreen: document.getElementById("login-screen"),
    dashboard: document.getElementById("dashboard"),
    signinBtn: document.getElementById("google-signin-btn"),
    signoutBtn: document.getElementById("signout-btn"),
    loginStatus: document.getElementById("login-status"),
    signedInAs: document.getElementById("signed-in-as"),
    toast: document.getElementById("toast"),
    weeklyCards: document.getElementById("weekly-cards"),
    specialsCards: document.getElementById("specials-cards"),
    newSpecialItems: document.getElementById("new-special-items"),
    addSpecialItemBtn: document.getElementById("add-special-item-btn"),
    saveNewSpecialBtn: document.getElementById("save-new-special-btn")
  };

  /* ---------------------------------------------------------
     Config sanity check
     --------------------------------------------------------- */
  if (!CFG || !CFG.SPREADSHEET_ID || CFG.SPREADSHEET_ID.indexOf("PASTE") === 0 ||
      !CFG.GOOGLE_CLIENT_ID || CFG.GOOGLE_CLIENT_ID.indexOf("PASTE") === 0) {
    els.loginStatus.textContent = "config.js hasn't been filled in yet — see SETUP.md.";
    els.signinBtn.disabled = true;
  }

  /* ---------------------------------------------------------
     Google Sign-In
     --------------------------------------------------------- */
  function initGoogle() {
    if (!window.google || !google.accounts || !google.accounts.oauth2) {
      // Google's script hasn't finished loading yet — try again shortly.
      setTimeout(initGoogle, 200);
      return;
    }
    tokenClient = google.accounts.oauth2.initTokenClient({
      client_id: CFG.GOOGLE_CLIENT_ID,
      scope: "https://www.googleapis.com/auth/spreadsheets https://www.googleapis.com/auth/userinfo.email",
      callback: handleTokenResponse
    });
  }
  window.addEventListener("load", initGoogle);

  els.signinBtn.addEventListener("click", function () {
    if (!tokenClient) return;
    els.loginStatus.textContent = "Opening Google sign-in\u2026";
    tokenClient.requestAccessToken({ prompt: "consent" });
  });

  function handleTokenResponse(resp) {
    if (resp.error) {
      els.loginStatus.textContent = "Sign-in was cancelled or failed. Please try again.";
      return;
    }
    accessToken = resp.access_token;
    fetchSignedInEmail();
    showDashboard();
    loadDashboard();
  }

  function fetchSignedInEmail() {
    fetch("https://www.googleapis.com/oauth2/v3/userinfo", {
      headers: { Authorization: "Bearer " + accessToken }
    }).then(function (r) { return r.json(); })
      .then(function (info) {
        els.signedInAs.textContent = info.email || "";
      }).catch(function () { /* not critical, ignore */ });
  }

  els.signoutBtn.addEventListener("click", function () {
    if (accessToken && window.google) {
      google.accounts.oauth2.revoke(accessToken, function () {});
    }
    accessToken = null;
    els.dashboard.hidden = true;
    els.loginScreen.hidden = false;
    els.loginStatus.textContent = "";
  });

  function showDashboard() {
    els.loginScreen.hidden = true;
    els.dashboard.hidden = false;
  }

  /* ---------------------------------------------------------
     Tabs
     --------------------------------------------------------- */
  document.querySelectorAll(".tab-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      document.querySelectorAll(".tab-btn").forEach(function (b) { b.classList.remove("is-active"); });
      document.querySelectorAll(".panel").forEach(function (p) { p.hidden = true; });
      btn.classList.add("is-active");
      document.getElementById(btn.dataset.tab).hidden = false;
    });
  });

  /* ---------------------------------------------------------
     Toast feedback
     --------------------------------------------------------- */
  var toastTimer = null;
  function showToast(msg, isError) {
    els.toast.textContent = msg;
    els.toast.className = "toast is-visible" + (isError ? " is-error" : "");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.className = "toast"; }, 3200);
  }

  /* ---------------------------------------------------------
     Low-level Sheets API helpers
     --------------------------------------------------------- */
  function sheetsGet(range) {
    var url = "https://sheets.googleapis.com/v4/spreadsheets/" + CFG.SPREADSHEET_ID +
      "/values/" + encodeURIComponent(range);
    return fetch(url, { headers: { Authorization: "Bearer " + accessToken } })
      .then(function (res) {
        if (!res.ok) throw new Error("Could not read " + range + " (" + res.status + ")");
        return res.json();
      }).then(function (data) { return data.values || []; });
  }

  function sheetsUpdate(range, rowValues) {
    var url = "https://sheets.googleapis.com/v4/spreadsheets/" + CFG.SPREADSHEET_ID +
      "/values/" + encodeURIComponent(range) + "?valueInputOption=USER_ENTERED";
    return fetch(url, {
      method: "PUT",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ range: range, majorDimension: "ROWS", values: [rowValues] })
    }).then(function (res) {
      if (!res.ok) throw new Error("Could not save to " + range + " (" + res.status + ")");
      return res.json();
    });
  }

  function sheetsAppend(rangeBase, rowValues) {
    var url = "https://sheets.googleapis.com/v4/spreadsheets/" + CFG.SPREADSHEET_ID +
      "/values/" + encodeURIComponent(rangeBase) + ":append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS";
    return fetch(url, {
      method: "POST",
      headers: { Authorization: "Bearer " + accessToken, "Content-Type": "application/json" },
      body: JSON.stringify({ values: [rowValues] })
    }).then(function (res) {
      if (!res.ok) throw new Error("Could not add a new row to " + rangeBase + " (" + res.status + ")");
      return res.json();
    });
  }

  function rowNumberFromRange(updatedRange) {
    // e.g. "'WeeklyItems'!A9:F9" -> 9
    var m = updatedRange.match(/A(\d+)/);
    return m ? parseInt(m[1], 10) : null;
  }

  function slugify(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "").slice(0, 40) || "special";
  }

  /* ---------------------------------------------------------
     Load everything from the sheet into `state`
     --------------------------------------------------------- */
  function loadDashboard() {
    Promise.all([
      sheetsGet(CFG.SHEETS.WEEKLY_MENU + "!A2:E1000"),
      sheetsGet(CFG.SHEETS.WEEKLY_ITEMS + "!A2:F1000"),
      sheetsGet(CFG.SHEETS.SPECIALS + "!A2:E1000"),
      sheetsGet(CFG.SHEETS.SPECIAL_ITEMS + "!A2:F1000")
    ]).then(function (results) {
      state.days = results[0].map(function (r, i) {
        return { rowNumber: i + 2, DayKey: r[0] || "", DayLabel: r[1] || "", Title: r[2] || "", Note: r[3] || "", Active: r[4] || "FALSE" };
      }).filter(function (d) { return d.DayKey; });

      state.items = results[1].map(function (r, i) {
        return { rowNumber: i + 2, DayKey: r[0] || "", ItemName: r[1] || "", ItemDescription: r[2] || "", Price: r[3] || "", SortOrder: r[4] || "0", Active: r[5] || "FALSE" };
      }).filter(function (it) { return it.DayKey; });

      state.specials = results[2].map(function (r, i) {
        return { rowNumber: i + 2, SpecialID: r[0] || "", Date: r[1] || "", Title: r[2] || "", Note: r[3] || "", Active: r[4] || "FALSE" };
      }).filter(function (s) { return s.SpecialID; });

      state.specialItems = results[3].map(function (r, i) {
        return { rowNumber: i + 2, SpecialID: r[0] || "", ItemName: r[1] || "", ItemDescription: r[2] || "", Price: r[3] || "", SortOrder: r[4] || "0", Active: r[5] || "FALSE" };
      }).filter(function (it) { return it.SpecialID; });

      renderWeeklyPanel();
      renderSpecialsPanel();
    }).catch(function (err) {
      showToast(err.message, true);
      els.weeklyCards.innerHTML = '<p class="loading-msg">Could not load the menu. Check SETUP.md — the sheet may not be shared with this account yet.</p>';
    });
  }

  /* ---------------------------------------------------------
     Weekly panel
     --------------------------------------------------------- */
  function renderWeeklyPanel() {
    els.weeklyCards.innerHTML = "";
    DAY_ORDER.forEach(function (dayKey) {
      var day = state.days.find(function (d) { return d.DayKey === dayKey; });
      if (!day) return; // sheet template is missing this day's row — see SETUP.md
      els.weeklyCards.appendChild(buildDayCard(day));
    });
  }

  function buildDayCard(day) {
    var card = document.createElement("div");
    card.className = "day-card";

    var dayItems = state.items.filter(function (it) { return it.DayKey === day.DayKey && it.Active !== "FALSE"; });

    card.innerHTML =
      '<div class="day-card__head">' +
        '<h3>' + (DAY_LABELS[day.DayKey] || day.DayKey) + '</h3>' +
        '<label class="switch"><input type="checkbox" class="day-active"' + (day.Active === "TRUE" ? " checked" : "") + '><span class="switch-track"></span></label>' +
      '</div>' +
      '<label>Shown as<input type="text" class="day-label" value="' + escapeAttr(day.DayLabel) + '"></label>' +
      '<label>Special title<input type="text" class="day-title" value="' + escapeAttr(day.Title) + '"></label>' +
      '<label>Note<textarea class="day-note">' + escapeHTML(day.Note) + '</textarea></label>' +
      '<div class="item-rows"></div>' +
      '<button type="button" class="btn-small add-item-btn">+ Add dish</button>' +
      '<button type="button" class="btn btn--primary day-card__save">Save ' + (DAY_LABELS[day.DayKey] || day.DayKey) + '</button>';

    var itemRowsEl = card.querySelector(".item-rows");
    dayItems.forEach(function (item) { itemRowsEl.appendChild(buildItemRow(item, function () { removeWeeklyItem(day.DayKey, item, itemRowsEl); })); });

    card.querySelector(".add-item-btn").addEventListener("click", function () {
      var blank = { rowNumber: null, DayKey: day.DayKey, ItemName: "", ItemDescription: "", Price: "", SortOrder: String(itemRowsEl.children.length), Active: "TRUE" };
      state.items.push(blank);
      itemRowsEl.appendChild(buildItemRow(blank, function () { removeWeeklyItem(day.DayKey, blank, itemRowsEl); }));
    });

    card.querySelector(".day-card__save").addEventListener("click", function () {
      saveDay(day, card, itemRowsEl);
    });

    return card;
  }

  function buildItemRow(item, onRemove) {
    var row = document.createElement("div");
    row.className = "item-row";
    row.innerHTML =
      '<input type="text" class="item-name" placeholder="Dish name" value="' + escapeAttr(item.ItemName) + '">' +
      '<input type="text" class="item-desc" placeholder="Short description" value="' + escapeAttr(item.ItemDescription) + '">' +
      '<input type="number" class="item-price" placeholder="GH₵" value="' + escapeAttr(item.Price) + '">' +
      '<button type="button" class="remove-item-btn" title="Remove this dish">&times;</button>';
    row.querySelector(".remove-item-btn").addEventListener("click", function () {
      row.remove();
      onRemove();
    });
    return row;
  }

  function removeWeeklyItem(dayKey, item, itemRowsEl) {
    state.items = state.items.filter(function (it) { return it !== item; });
    if (item.rowNumber) {
      sheetsUpdate(CFG.SHEETS.WEEKLY_ITEMS + "!F" + item.rowNumber, ["FALSE"])
        .then(function () { showToast("Dish removed"); })
        .catch(function (err) { showToast(err.message, true); });
    }
  }

  function saveDay(day, card, itemRowsEl) {
    day.DayLabel = card.querySelector(".day-label").value.trim();
    day.Title = card.querySelector(".day-title").value.trim();
    day.Note = card.querySelector(".day-note").value.trim();
    day.Active = card.querySelector(".day-active").checked ? "TRUE" : "FALSE";

    var rowsInDom = Array.prototype.slice.call(itemRowsEl.querySelectorAll(".item-row"));
    var dayItems = state.items.filter(function (it) { return it.DayKey === day.DayKey; });

    var chain = sheetsUpdate(CFG.SHEETS.WEEKLY_MENU + "!A" + day.rowNumber + ":E" + day.rowNumber,
      [day.DayKey, day.DayLabel, day.Title, day.Note, day.Active]);

    rowsInDom.forEach(function (rowEl, i) {
      var item = dayItems[i];
      if (!item) return;
      item.ItemName = rowEl.querySelector(".item-name").value.trim();
      item.ItemDescription = rowEl.querySelector(".item-desc").value.trim();
      item.Price = rowEl.querySelector(".item-price").value.trim();
      item.SortOrder = String(i);
      if (!item.ItemName) return; // skip empty rows

      chain = chain.then(function () {
        if (item.rowNumber) {
          return sheetsUpdate(CFG.SHEETS.WEEKLY_ITEMS + "!A" + item.rowNumber + ":F" + item.rowNumber,
            [item.DayKey, item.ItemName, item.ItemDescription, item.Price, item.SortOrder, "TRUE"]);
        }
        return sheetsAppend(CFG.SHEETS.WEEKLY_ITEMS + "!A:F",
          [item.DayKey, item.ItemName, item.ItemDescription, item.Price, item.SortOrder, "TRUE"])
          .then(function (resp) { item.rowNumber = rowNumberFromRange(resp.updates.updatedRange); });
      });
    });

    chain.then(function () {
      showToast((DAY_LABELS[day.DayKey] || day.DayKey) + " saved \u2713");
    }).catch(function (err) {
      showToast(err.message, true);
    });
  }

  /* ---------------------------------------------------------
     Specials panel
     --------------------------------------------------------- */
  function renderSpecialsPanel() {
    els.specialsCards.innerHTML = "";
    var active = state.specials.filter(function (s) { return s.Active !== "FALSE"; })
      .sort(function (a, b) { return (a.Date || "").localeCompare(b.Date || ""); });

    if (!active.length) {
      els.specialsCards.innerHTML = '<p class="loading-msg">No specials yet — add one on the left.</p>';
      return;
    }
    active.forEach(function (special) {
      els.specialsCards.appendChild(buildSpecialCard(special));
    });
  }

  function buildSpecialCard(special) {
    var card = document.createElement("div");
    card.className = "special-card";
    var items = state.specialItems.filter(function (it) { return it.SpecialID === special.SpecialID && it.Active !== "FALSE"; });

    card.innerHTML =
      '<span class="special-card__date">' + (special.Date || "No date set") + '</span>' +
      '<label>Title<input type="text" class="special-title" value="' + escapeAttr(special.Title) + '"></label>' +
      '<label>Date<input type="date" class="special-date" value="' + escapeAttr(special.Date) + '"></label>' +
      '<label>Note<textarea class="special-note">' + escapeHTML(special.Note) + '</textarea></label>' +
      '<div class="item-rows"></div>' +
      '<button type="button" class="btn-small add-item-btn">+ Add dish</button>' +
      '<button type="button" class="btn btn--primary special-card__save">Save</button>' +
      '<button type="button" class="delete-special-btn">Delete this special</button>';

    var itemRowsEl = card.querySelector(".item-rows");
    items.forEach(function (item) { itemRowsEl.appendChild(buildItemRow(item, function () { removeSpecialItem(item); })); });

    card.querySelector(".add-item-btn").addEventListener("click", function () {
      var blank = { rowNumber: null, SpecialID: special.SpecialID, ItemName: "", ItemDescription: "", Price: "", SortOrder: String(itemRowsEl.children.length), Active: "TRUE" };
      state.specialItems.push(blank);
      itemRowsEl.appendChild(buildItemRow(blank, function () { removeSpecialItem(blank); }));
    });

    card.querySelector(".special-card__save").addEventListener("click", function () {
      saveSpecial(special, card, itemRowsEl);
    });

    card.querySelector(".delete-special-btn").addEventListener("click", function () {
      if (!confirm("Remove this special from the live site?")) return;
      sheetsUpdate(CFG.SHEETS.SPECIALS + "!E" + special.rowNumber, ["FALSE"])
        .then(function () {
          special.Active = "FALSE";
          renderSpecialsPanel();
          showToast("Special removed");
        }).catch(function (err) { showToast(err.message, true); });
    });

    return card;
  }

  function removeSpecialItem(item) {
    state.specialItems = state.specialItems.filter(function (it) { return it !== item; });
    if (item.rowNumber) {
      sheetsUpdate(CFG.SHEETS.SPECIAL_ITEMS + "!F" + item.rowNumber, ["FALSE"])
        .then(function () { showToast("Dish removed"); })
        .catch(function (err) { showToast(err.message, true); });
    }
  }

  function saveSpecial(special, card, itemRowsEl) {
    special.Title = card.querySelector(".special-title").value.trim();
    special.Date = card.querySelector(".special-date").value.trim();
    special.Note = card.querySelector(".special-note").value.trim();

    var rowsInDom = Array.prototype.slice.call(itemRowsEl.querySelectorAll(".item-row"));
    var specItems = state.specialItems.filter(function (it) { return it.SpecialID === special.SpecialID; });

    var chain = sheetsUpdate(CFG.SHEETS.SPECIALS + "!A" + special.rowNumber + ":E" + special.rowNumber,
      [special.SpecialID, special.Date, special.Title, special.Note, special.Active]);

    rowsInDom.forEach(function (rowEl, i) {
      var item = specItems[i];
      if (!item) return;
      item.ItemName = rowEl.querySelector(".item-name").value.trim();
      item.ItemDescription = rowEl.querySelector(".item-desc").value.trim();
      item.Price = rowEl.querySelector(".item-price").value.trim();
      item.SortOrder = String(i);
      if (!item.ItemName) return;

      chain = chain.then(function () {
        if (item.rowNumber) {
          return sheetsUpdate(CFG.SHEETS.SPECIAL_ITEMS + "!A" + item.rowNumber + ":F" + item.rowNumber,
            [item.SpecialID, item.ItemName, item.ItemDescription, item.Price, item.SortOrder, "TRUE"]);
        }
        return sheetsAppend(CFG.SHEETS.SPECIAL_ITEMS + "!A:F",
          [item.SpecialID, item.ItemName, item.ItemDescription, item.Price, item.SortOrder, "TRUE"])
          .then(function (resp) { item.rowNumber = rowNumberFromRange(resp.updates.updatedRange); });
      });
    });

    chain.then(function () {
      renderSpecialsPanel();
      showToast("Special saved \u2713");
    }).catch(function (err) { showToast(err.message, true); });
  }

  /* ---- Add-new-special form (top of the Specials tab) ---- */
  els.addSpecialItemBtn.addEventListener("click", function () {
    els.newSpecialItems.appendChild(buildItemRow({ ItemName: "", ItemDescription: "", Price: "" }, function () {}));
  });
  // Start with one empty dish row so the form isn't confusing.
  els.addSpecialItemBtn.click();

  els.saveNewSpecialBtn.addEventListener("click", function () {
    var date = document.getElementById("new-special-date").value.trim();
    var title = document.getElementById("new-special-title").value.trim();
    var note = document.getElementById("new-special-note").value.trim();
    if (!title) { showToast("Give the special a title first", true); return; }

    var rowsInDom = Array.prototype.slice.call(els.newSpecialItems.querySelectorAll(".item-row"));
    var items = rowsInDom.map(function (rowEl, i) {
      return {
        ItemName: rowEl.querySelector(".item-name").value.trim(),
        ItemDescription: rowEl.querySelector(".item-desc").value.trim(),
        Price: rowEl.querySelector(".item-price").value.trim(),
        SortOrder: String(i)
      };
    }).filter(function (it) { return it.ItemName; });

    if (!items.length) { showToast("Add at least one dish", true); return; }

    var specialID = (date || "special") + "-" + slugify(title);

    sheetsAppend(CFG.SHEETS.SPECIALS + "!A:E", [specialID, date, title, note, "TRUE"])
      .then(function (resp) {
        var newSpecial = { rowNumber: rowNumberFromRange(resp.updates.updatedRange), SpecialID: specialID, Date: date, Title: title, Note: note, Active: "TRUE" };
        state.specials.push(newSpecial);

        var chain = Promise.resolve();
        items.forEach(function (it) {
          chain = chain.then(function () {
            return sheetsAppend(CFG.SHEETS.SPECIAL_ITEMS + "!A:F", [specialID, it.ItemName, it.ItemDescription, it.Price, it.SortOrder, "TRUE"])
              .then(function (r) {
                state.specialItems.push({ rowNumber: rowNumberFromRange(r.updates.updatedRange), SpecialID: specialID, ItemName: it.ItemName, ItemDescription: it.ItemDescription, Price: it.Price, SortOrder: it.SortOrder, Active: "TRUE" });
              });
          });
        });
        return chain;
      }).then(function () {
        document.getElementById("new-special-date").value = "";
        document.getElementById("new-special-title").value = "";
        document.getElementById("new-special-note").value = "";
        els.newSpecialItems.innerHTML = "";
        els.addSpecialItemBtn.click();
        renderSpecialsPanel();
        showToast("Special added \u2713");
      }).catch(function (err) { showToast(err.message, true); });
  });

  /* ---------------------------------------------------------
     Small helpers
     --------------------------------------------------------- */
  function escapeHTML(str) {
    return String(str || "").replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function escapeAttr(str) { return escapeHTML(str); }
})();
