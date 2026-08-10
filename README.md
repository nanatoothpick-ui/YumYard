# YumYard by Betty — Website

A single-page site for YumYard by Betty, plus a private admin page that
lets Betty edit the weekly menu and add specials herself — no code
required after setup.

- **Live site:** `index.html` — what customers see
- **Admin page:** `admin.html` — where Betty edits the menu (not linked
  from the public site; bookmark it directly)
- **Backend:** a Google Sheet acts as the menu database. No server, no
  monthly hosting cost beyond GitHub Pages (which is free).

---

## 1. File overview

| File | Purpose |
|---|---|
| `index.html` | The public site — hero, about, weekly menu, how to order, contact |
| `style.css` | All styling for the public site (and shared brand colors/fonts) |
| `script.js` | Scroll animations + loads the live menu from Google Sheets |
| `admin.html` | Betty's login + menu editor |
| `admin.css` | Styling for the admin page |
| `admin.js` | Google sign-in + reads/writes the Google Sheet |
| `config.js` | The two IDs that connect everything to your Google Sheet |
| `SETUP.md` | Step-by-step guide to creating the Google Sheet and Google login (do this once) |
| `README.md` | This file |

---

## 2. Deploy the site (GitHub Pages)

1. Create a GitHub repository (or use an existing one), e.g. `yumyard-site`.
2. Upload every file in this folder to the root of that repository —
   keep them all in the same folder, don't put them in subfolders.
3. In the repo, go to **Settings → Pages**.
4. Under **Source**, choose **Deploy from a branch**, branch `main`,
   folder `/ (root)`. Save.
5. GitHub gives you a URL like `https://your-username.github.io/yumyard-site/`.
   That's the live site — share this with customers.

The site works immediately after this step, using the menu that's
already written into `index.html`. The next section connects it to the
Google Sheet so Betty can edit it without touching code.

---

## 3. Connect the menu to Google Sheets (one-time)

Follow **`SETUP.md`** for the full walkthrough. Short version of what
it covers:

1. Create a Google Sheet with 4 specific tabs (a copy-paste template is
   in `SETUP.md`).
2. Share the sheet: **view access for anyone with the link** (so the
   public site can read it) and **edit access for Betty's Google
   account only** (so only she can save changes).
3. Create a free Google Cloud OAuth Client ID — this is what powers
   the "Sign in with Google" button on `admin.html`.
4. Paste the spreadsheet ID and client ID into `config.js`.
5. Push the updated `config.js` to GitHub.

Until this is done, `admin.html` will show a message that setup isn't
finished yet, and `index.html` just keeps showing its built-in menu —
nothing breaks in the meantime.

---

## 4. Day-to-day: how Betty edits the menu

No coding, no GitHub, no re-deploying — just a browser.

1. Go to `admin.html` on the live site (bookmark it — it's not linked
   from the public pages on purpose).
2. Click **Sign in with Google** and choose her Google account.
   - First time only: Google shows an "unverified app" warning
     (expected, see the note at the bottom of `SETUP.md`) — click
     **Advanced → Go to YumYard Admin (unsafe)** to continue.
3. **Weekly Menu tab:** pick a day, edit the title/note/dishes/prices,
   flip the switch off if that day isn't running this week, click
   **Save**.
4. **Specials tab:** fill in the date, title, note and dishes at the
   top, click **Add special**. It appears on the live site automatically
   and disappears on its own the day after its date passes — no need to
   remember to remove it.
5. Changes show up on `index.html` within a few seconds — just refresh
   the page.

There's no username/password to remember beyond Betty's normal Google
login. Who's allowed to edit is controlled entirely by the Google
Sheet's sharing settings (see `SETUP.md` Part 2) — not by anything in
the code.

---

## 5. Editing things Betty can't edit from `admin.html`

The admin page only controls the **menu**. A few other details live
directly in `index.html` and need a small code edit (or ask Claude) to
change:

- **WhatsApp number** — search `index.html` for `233242587913` and
  replace every occurrence (also update the `tel:` link near the
  bottom).
- **Address** — inside the `#contact` section.
- **Social media links** — the `#` placeholders under `.socials` in
  the contact section; swap in the real Instagram/TikTok/Facebook URLs.
- **Colors/fonts/layout** — `style.css`, using the CSS variables at the
  top of the file (`--forest`, `--kraft`, `--sticky`, etc.).

---

## 6. Troubleshooting

| Problem | Likely cause |
|---|---|
| Admin page says "config.js hasn't been filled in yet" | `SPREADSHEET_ID` or `GOOGLE_CLIENT_ID` in `config.js` still says `PASTE_...` |
| Sign-in button does nothing | Google's script may still be loading — wait a couple seconds and try again; check the browser console for errors |
| "Could not load the menu" after signing in | The sheet isn't shared with Betty's account as **Editor** (SETUP.md Part 2) |
| Live site never shows sheet updates | The sheet's general access isn't set to **Anyone with the link → Viewer** (SETUP.md Part 2), or a tab was renamed/typo'd |
| Saving a day/special silently fails | Signed in with a different Google account than the one shared as Editor on the sheet |
| "Unverified app" screen blocks sign-in entirely | Betty's email wasn't added as a **Test user** on the OAuth consent screen (SETUP.md Part 3) |

If the sheet ever breaks entirely, the public site keeps working —
it just falls back to the menu hard-coded in `index.html`, so customers
are never shown a broken page.
