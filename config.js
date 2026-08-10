/* =========================================================
   YumYard by Betty — shared configuration
   Fill in the two values below after following SETUP.md.
   This file is loaded by both index.html (public, read-only)
   and admin.html (Betty's login, read + write).
   ========================================================= */
window.YUMYARD_CONFIG = {
  // The long ID from your Google Sheet's URL:
  // https://docs.google.com/spreadsheets/d/PASTE_THIS_PART/edit
  SPREADSHEET_ID: "PASTE_YOUR_SPREADSHEET_ID_HERE",

  // From Google Cloud Console → APIs & Services → Credentials.
  // This identifies the app to Google — it is not a secret and
  // is safe to leave visible in this public file.
  GOOGLE_CLIENT_ID: "PASTE_YOUR_OAUTH_CLIENT_ID_HERE.apps.googleusercontent.com",

  // Only change these if you rename the tabs inside the sheet.
  SHEETS: {
    WEEKLY_MENU: "WeeklyMenu",
    WEEKLY_ITEMS: "WeeklyItems",
    SPECIALS: "Specials",
    SPECIAL_ITEMS: "SpecialItems"
  }
};
