# YumYard by Betty — landing page

An 8-page landing page with a book page-turn effect: cover, five menu
sections (with photos and prices), "What's cooking today?" and "Find us".
On slow phones it becomes a normal, still, scrolling page. No menu editing
system is needed.

## Upload
Put EVERYTHING in this folder (including the `images` folder) in the root of
your GitHub Pages repo (Settings -> Pages -> deploy from `main`, `/ (root)`).

## Files
| File | What it does |
|---|---|
| `index.html` | All the pages, dishes and prices |
| `style.css` | Colours/fonts (top of file) + the page-turn look |
| `book.js` | The page-turn effect and its speed checks |
| `script.js` | Fills in phone, address, WhatsApp and social links |
| `config.js` | **Your details**: WhatsApp number, address, social links |
| `images/` | One photo per dish/drink (square WebP, ~560 x 560, 30-90 KB each) |

## Common edits
- **A price, name or description** -> `index.html`. Find the dish (search its name) and change the text.
  Prices look like `GH&#8373;85` — just change the number.
- **Add a dish** -> copy a whole `<li class="dish"> ... </li>` block, paste it in the same section, change the text, and put a new square photo in `images/`.
- **Remove a dish** -> delete its whole `<li class="dish"> ... </li>` block.
- **Change a photo** -> replace the file in `images/` with a new square photo (keep the same file name). Sharper photos look best; save as WebP or JPG at about 560 x 560.
- **Phone / address / Instagram / TikTok / Facebook** -> `config.js`
- **Colours / fonts** -> `:root` at the top of `style.css`
- **Each "Order" button** opens WhatsApp with a ready message asking if that dish is available today.

## The page-turn effect
Only transform + opacity are animated, so it runs on the GPU. It turns itself
OFF (page becomes still and normal) when: reduced-motion is on, Data Saver is
on, connection is 2G/3G, the phone has 2 GB memory or 2 CPU cores or fewer, a
quick speed test at load fails, the screen is very short (phone held sideways),
or two page-turns in a row run under ~40 fps.

Testing: add `?book=off` (never use the effect) or `?book=force` (always use it)
to the web address, e.g. `yoursite.com/?book=force`.
