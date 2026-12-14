/* =========================================================
   YumYard by Betty — page details
   Fills in the phone number, address, WhatsApp links and social
   links from config.js, so you only ever change them in one place.
   ========================================================= */
(function () {
  "use strict";
  var BIZ = (window.YUMYARD_CONFIG || {}).BUSINESS || {};

  function waLink(message) {
    return "https://wa.me/" + (BIZ.WHATSAPP || "") + "?text=" + encodeURIComponent(message);
  }

  // Every element with data-wa="message" becomes a WhatsApp link with that message pre-written
  document.querySelectorAll("[data-wa]").forEach(function (a) {
    a.href = waLink(a.getAttribute("data-wa") || "Hi Betty! I'd like to place an order.");
    a.target = "_blank";
    a.rel = "noopener";
  });

  document.querySelectorAll("[data-phone]").forEach(function (a) {
    a.textContent = BIZ.PHONE_DISPLAY || "";
    a.href = "tel:+" + (BIZ.WHATSAPP || "");
  });

  document.querySelectorAll("[data-address]").forEach(function (n) {
    if (BIZ.ADDRESS) n.textContent = BIZ.ADDRESS;
  });

  // Social links: hide any that haven't been filled in
  document.querySelectorAll("[data-social]").forEach(function (a) {
    var url = BIZ[a.getAttribute("data-social").toUpperCase()];
    if (url) { a.href = url; } else if (a.closest("li")) { a.closest("li").hidden = true; }
  });
  document.querySelectorAll("[data-social-link]").forEach(function (a) {
    var url = BIZ[a.getAttribute("data-social-link").toUpperCase()];
    if (url) a.href = url;
  });
  // Anything marked data-requires="tiktok" is hidden unless that link exists
  document.querySelectorAll("[data-requires]").forEach(function (n) {
    if (!BIZ[n.getAttribute("data-requires").toUpperCase()]) n.hidden = true;
  });

  var year = document.getElementById("year");
  if (year) year.textContent = new Date().getFullYear();
})();
