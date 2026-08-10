# YumYard Admin — Setup Guide

This connects `admin.html` (Betty's editor) and `index.html` (the live menu)
to a Google Sheet. It's a one-time setup — about 15 minutes.

No server, no monthly cost. Google Sheets is the database, Google is the
login, and the live site just reads the sheet.

---

## Part 1 — Create the Google Sheet

1. Go to [sheets.google.com](https://sheets.google.com) and create a new
   blank spreadsheet. Name it **YumYard Menu**.
2. Rename **Sheet1** to `WeeklyMenu` (double-click the tab at the bottom).
3. Create three more tabs (right-click a tab → Duplicate, or the **+**
   button), named exactly: `WeeklyItems`, `Specials`, `SpecialItems`.
   Tab names are case-sensitive and must match exactly.
4. Copy the headers and starter rows below into each tab, starting at
   cell **A1**. Paste as values (not formulas).

### Tab: `WeeklyMenu`
One row per day of the week. `Active` controls whether that day shows on
the site at all — set Saturday/Sunday to `TRUE` whenever Betty wants to
cook those days too.

| DayKey | DayLabel | Title | Note | Active |
|---|---|---|---|---|
| mon | Monday | Palava Sauce Day | Rich spinach-based stew, your pick of protein and side. | TRUE |
| tue | Tuesday | Tuesday Mix-Up | | TRUE |
| wed | Wednesday | Local Favourites | | TRUE |
| thu | Thursday | Banku & Okro | | TRUE |
| fri | Friday | Fufu Friday | | TRUE |
| sat | Saturday | Saturday Special | | FALSE |
| sun | Sunday | Sunday Special | | FALSE |

### Tab: `WeeklyItems`
One row per dish. `Price` is just the number (no "GH₵").

| DayKey | ItemName | ItemDescription | Price | SortOrder | Active |
|---|---|---|---|---|---|
| mon | Palava Sauce + Plantain | Rich spinach stew, ripe fried plantain | 70 | 0 | TRUE |
| mon | Palava Sauce + Yam | Rich spinach stew, boiled yam | 70 | 1 | TRUE |
| mon | Palava Sauce + Rice | Rich spinach stew, steamed white rice | 70 | 2 | TRUE |
| tue | Jollof Rice + Turkey | Party-style jollof, tender turkey | 60 | 0 | TRUE |
| tue | Angwamo Loaded | Loaded with assorted toppings | 70 | 1 | TRUE |
| tue | Spaghetti Assorted | Seasoned spaghetti, assorted protein | | 2 | TRUE |
| wed | Jollof Rice & Chicken | Party-style jollof, fried chicken & coleslaw | 80 | 0 | TRUE |
| wed | Banku & Tilapia | Fermented corn & cassava dough, grilled tilapia | 95 | 1 | TRUE |
| thu | Banku + Okro Stew | Freshly made banku, rich okro stew | 70 | 0 | TRUE |
| fri | Fufu + Chicken Soup | Freshly pounded fufu, fragrant light soup | 80 | 0 | TRUE |
| fri | Fufu + Tilapia Soup | Freshly pounded fufu, whole tilapia, rich light soup | 80 | 1 | TRUE |

### Tab: `Specials`
Leave empty except the header row — Betty adds these herself from the
admin page.

| SpecialID | Date | Title | Note | Active |
|---|---|---|---|---|

### Tab: `SpecialItems`
Leave empty except the header row.

| SpecialID | ItemName | ItemDescription | Price | SortOrder | Active |
|---|---|---|---|---|---|

---

## Part 2 — Make the sheet readable by the public site

1. In the top-right, click **Share**.
2. Under "General access," change it to **Anyone with the link** →
   **Viewer**. This lets the live site display the menu to visitors —
   it does **not** let anyone edit it.
3. Still in the Share dialog, add Betty's own Google account email
   directly and set her role to **Editor**. This is what lets her save
   changes from `admin.html` — no one else's Google account will be
   able to write to the sheet, even if they sign in.
4. Copy the spreadsheet ID from the URL bar. It's the long string of
   letters/numbers between `/d/` and `/edit`:
   `https://docs.google.com/spreadsheets/d/`**`THIS_PART`**`/edit`

---

## Part 3 — Create a Google Cloud OAuth Client ID

This is what lets the admin page ask Google "is this really Betty?" —
it does not cost anything and doesn't require a credit card for this use.

1. Go to [console.cloud.google.com](https://console.cloud.google.com/)
   and create a new project (top-left project dropdown → New Project).
   Name it "YumYard Admin".
2. In the search bar, search **Google Sheets API** and click **Enable**.
3. Go to **APIs & Services → OAuth consent screen**.
   - User type: **External**.
   - Fill in the app name ("YumYard Admin"), your support email, and
     developer contact email.
   - On the "Scopes" step you can skip adding scopes here — leave it default.
   - On the "Test users" step, add Betty's Google account email address.
     This keeps the app private to her while it's unverified — no need
     to submit it to Google for review.
   - Save through to the end.
4. Go to **APIs & Services → Credentials → Create Credentials → OAuth
   client ID**.
   - Application type: **Web application**.
   - Name: "YumYard Admin Web".
   - Under **Authorized JavaScript origins**, add the URL(s) the site
     will be hosted at, for example:
     - `https://your-github-username.github.io`
     - `http://localhost:5500` (only if testing locally)
   - Click **Create**. Copy the **Client ID** shown (ends in
     `.apps.googleusercontent.com`).

---

## Part 4 — Fill in `config.js`

Open `config.js` and paste in the two values you copied:

```js
SPREADSHEET_ID: "the spreadsheet ID from Part 2",
GOOGLE_CLIENT_ID: "the client ID from Part 3",
```

Save, then push all files to GitHub Pages as usual.

---

## Using it

- **Betty edits the menu:** open `yoursite.com/admin.html`, sign in with
  her Google account, edit a day or add a special, hit Save. The link
  isn't shown anywhere on the public site — bookmark it separately.
- **Changes appear live** on `index.html` within a few seconds of
  loading the page (it re-reads the sheet on every visit).
- **If something looks wrong**, the site automatically falls back to the
  original hard-coded menu in `index.html` — it never shows a broken
  page to customers, even if the sheet is temporarily unreachable.
- The very first sign-in will show an "unverified app" warning from
  Google — that's expected since the app was never submitted for
  Google's review. Click **Advanced → Go to YumYard Admin (unsafe)** to
  continue. This only ever appears for the test users added in Part 3.
