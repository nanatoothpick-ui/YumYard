# YumYard by Betty — website

Mobile-first site for YumYard by Betty (Accra), with a password-protected
page to edit the weekly menu and add special days.

## What's on the site
- **Today at YumYard** card — shows the current day's menu (Accra time)
- Day tabs Mon–Sun, one-tap **WhatsApp order button on every dish**
  (the message is pre-written with the dish and price)
- **Special days** section — appears only when one is scheduled, and removes
  itself after its date
- How to order, about, contact, sticky "Order on WhatsApp" bar on phones
- If the live menu can't load, a built-in menu is shown — never a broken page

## Files
| File | What it is |
|---|---|
| `index.html` / `style.css` / `script.js` | The public site |
| `admin.html` / `admin.css` / `admin.js` | The menu editor (password page) |
| `config.js` | **All settings**: phone, address, social links, jsonbin keys, password |
| `default-menu.js` | Built-in menu shown until the live one loads |
| `menu-data.json` | Starter menu to paste into jsonbin (see SETUP.md) |
| `SETUP.md` | 5-minute setup |

## Common edits
- **Phone / WhatsApp / address / social links** → `config.js`, `BUSINESS` block
- **Colours & fonts** → top of `style.css` (`:root`)
- **Weekly menu & specials** → `admin.html` (not by editing code)
- **Admin password** → `ADMIN_PASSWORD` in `config.js`

Tip: before the setup is done, the admin page will say "Setup isn't finished
yet" — that's expected.
