# Setup — about 5 minutes, once

You only need this to make the **admin page** work. The public site already
works without it (it shows the built-in menu).

## 1. Create the menu store (free)

1. Sign up at **jsonbin.io** (free plan is fine).
2. Create a new **bin**. Paste in the full contents of **`menu-data.json`**
   (from this folder). Save it.
3. Make sure the bin is **Public** (not Private) so the website can read it.
   Check: open `https://api.jsonbin.io/v3/b/YOUR_BIN_ID/latest` in a browser.
   If you can see the menu, it's public. If you get a "Master Key required"
   error, it's still private.
4. Copy the **Bin ID**, and your **Master Key** (jsonbin → API Keys).

## 2. Fill in `config.js`

Open `config.js` and replace the three `PASTE_...` values:

- `BIN_ID` — from step 1
- `MASTER_KEY` — from step 1
- `ADMIN_PASSWORD` — any password you like

Also check the **BUSINESS** block at the top (WhatsApp number, address) and
paste in the Instagram / TikTok / Facebook links. Leave a link as `""` to
hide it.

## 3. Upload to GitHub Pages

Upload every file in this folder to the root of your repo
(Settings → Pages → deploy from `main`, `/ (root)`).

## 4. Use it

Go to `your-site/admin.html`, type the password, edit, **Save**. Refresh the
public site and the change is there. Bookmark the admin page — it isn't linked
anywhere on the public site.

## Be aware (the simple-setup trade-off)

The password check happens on the page itself, and `config.js` is a public
file. That keeps casual visitors out, but someone who goes digging in the
site's files could find the password and Master Key and edit the menu. For a
weekly menu that's a low risk — and if it ever happens, just generate a new
Master Key in jsonbin and update `config.js`.
