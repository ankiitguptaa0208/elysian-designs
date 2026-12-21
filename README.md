# Elysian Designs: website

A one-page website for an interior design studio. It is plain HTML, CSS and JavaScript, so there is nothing to install or build. You can upload the files to any web host.

## What's in the folder

```
index.html        The whole page (all text lives here)
404.html          "Page not found" page
css/style.css     Colours, fonts and layout
js/main.js        Scroll effect, menu, before/after slider, contact form
assets/           Images (and an optional hero.mp4)
favicon.svg       Browser tab icon
robots.txt        Tells search engines they may index the site
sitemap.xml       List of pages for search engines
vercel.json       Settings for Vercel (clean URLs, image caching)
.htaccess         Settings for Hostinger (404 page, caching)
```

`empty-room.png.png` and `finished-room.png.png` are the original images. The site does not use them, so you don't need to upload them.

---

## 1. Preview on your computer

1. Install [Node.js](https://nodejs.org) (the "LTS" version) if you don't have it.
2. Open a terminal in this folder and run:
   ```
   npx serve .
   ```
3. Open the address it prints (usually http://localhost:3000) in Chrome.

Opening `index.html` by double-clicking also works, but the contact form and video check behave best through `npx serve`.

---

## 2. Put the site live on Vercel (free)

**Option A: through GitHub (recommended)**
1. Create a free account at [github.com](https://github.com) and make a new repository.
2. Upload every file in this folder to it (on the repository page: **Add file → Upload files**, then drag the files in).
3. Go to [vercel.com](https://vercel.com), sign in with GitHub, click **Add New → Project** and **Import** your repository.
4. Leave every setting as it is and click **Deploy**. Your site is live in about a minute.
5. To change the site later, edit the files on GitHub. Vercel updates the live site by itself.

**Option B: from the terminal**
```
npx vercel
```
Answer the questions (the defaults are fine). Then run `npx vercel --prod` to publish.

---

## 3. Put the site live on Hostinger

1. Log in to **hPanel** and open **Websites → Manage** for your domain.
2. Open **File Manager** and go into the **public_html** folder. Delete the default `default.php` or `index.php` if there is one.
3. Upload everything: `index.html`, `404.html`, `favicon.svg`, `robots.txt`, `sitemap.xml`, `.htaccess` and the folders `css`, `js` and `assets`.
   - **Quicker:** zip the folder contents on your computer, upload the `.zip` to `public_html`, right-click it and choose **Extract**, then delete the zip. Make sure `index.html` ends up directly inside `public_html`, not inside a sub-folder.
4. Visit your domain. (`vercel.json` is ignored on Hostinger, which is fine.)

> `.htaccess` starts with a dot, so some computers hide it. If you can't see it, it's okay to skip it. It only adds the custom 404 page and faster caching.

---

## 4. Make the contact form send you emails (free, about 2 minutes)

The form uses [Web3Forms](https://web3forms.com), which emails each enquiry to you. You don't need a server.

1. Go to https://web3forms.com and enter the email address where you want to receive enquiries. Click **Create Access Key**.
2. Check your inbox and copy the access key (it looks like `a1b2c3d4-....`).
3. Open `js/main.js`. On the first lines, replace `YOUR_KEY_HERE`:
   ```js
   const FORM_ACCESS_KEY = "a1b2c3d4-your-real-key";
   ```
4. Save and upload `js/main.js` again. Send a test enquiry from the live site.

Until you add the key, the form politely tells visitors it is "not configured yet" and shows the phone number and WhatsApp link. It does not pretend the message was sent.

---

## 5. Replace the dummy content

All the text is in **`index.html`**. Open it in any text editor (Notepad works; [VS Code](https://code.visualstudio.com) is nicer) and use **Find** (Ctrl+F) to jump to what you want to change.

| What | Search for | Notes |
|---|---|---|
| Phone number | `98765` | Appears in the contact card, WhatsApp link and SEO data. Also in `js/main.js`. |
| WhatsApp | `wa.me/919876543210` | Use 91 followed by your 10-digit number, with no `+` or spaces. The text after `?text=` is the pre-filled message. |
| Email | `hello@elysiandesigns.com` | Contact card and SEO data. |
| Address and hours | `Sea Breeze` and `Mon–Sat` | Contact card and the `"address"` block near the top. |
| Map | `maps.google.com` | Change the `q=` part to your address, or in Google Maps use **Share → Embed a map** and paste that iframe instead. |
| Stats | `PLACEHOLDER STATS` | The 120+ / 8 / 4 numbers. |
| Your domain | `your-domain.com` | Replace it everywhere in `index.html`, `robots.txt` and `sitemap.xml`. Social media link previews need this. |
| Social links | `Instagram` | Change `href="#"` to your profile URLs. |
| FAQ, services, steps | the heading text | Edit the words between the tags. |

**Colours and fonts:** the top of `css/style.css` has the palette (`--blush`, `--accent` and so on). Change a hex code there once and it updates everywhere.

### Portfolio photos

Each project card has a coloured placeholder. To use a real photo:

1. Save the photo in portrait shape (about 800 × 1000 px, `.webp` or `.jpg`), for example `assets/projects/juhu.webp`. Free tool: [squoosh.app](https://squoosh.app).
2. In `index.html`, find the card (search for the project name) and replace its line
   ```html
   <div class="project__media" style="--a:#EBC3B6; --b:#C46A55" role="img" aria-label="Placeholder image for Juhu Sea-View Residence"></div>
   ```
   with
   ```html
   <img class="project__media" src="assets/projects/juhu.webp" alt="Living room of the Juhu residence" width="800" height="1000" loading="lazy" decoding="async">
   ```
3. Change the project name, city and size in the lines below it.

> Images in `assets/` are cached by browsers for a long time. If you **replace** an image, give the new file a **new name** (e.g. `juhu-v2.webp`) so visitors see the new one straight away.

### Hero images (the scroll effect)

The hero uses `assets/empty-room-*` and `assets/finished-room-*`. To use your own pair, the two photos **must be taken from exactly the same spot with the same framing**. Export each one at 1920 px and 960 px wide as both `.webp` and `.jpg`, keeping the same file names. If your bed or focal point sits elsewhere in the frame, change `--mx` / `--my` (where the reveal starts) under `.hero` in `css/style.css`.

---

## 6. Use a video for the hero instead (optional)

If you have a "before → after" transformation video (like the Instagram reels):

1. Name it **`hero.mp4`** and put it in the `assets` folder.
2. Upload it. That's all.

The site checks for `assets/hero.mp4` when the page loads. If the file is there, the video replaces the image reveal and plays forwards and backwards as visitors scroll. It never autoplays and has no sound. If the file is missing, the image reveal is used.

Tips for a smooth video:
- Keep it short (5–10 seconds), 1920 px wide or smaller, and under about 8 MB.
- For the smoothest scrubbing, export it with a keyframe on every frame. With [ffmpeg](https://ffmpeg.org):
  ```
  ffmpeg -i input.mp4 -an -vf "scale=1920:-2" -c:v libx264 -crf 24 -g 1 -movflags +faststart assets/hero.mp4
  ```

If you never plan to use a video, set `HERO_VIDEO_AUTODETECT = false` at the top of `js/main.js`. This skips the check, which otherwise appears in the browser console as a harmless "404" line when there is no video.

---

## Good to know

- **Reduced motion:** visitors who turn on "reduce motion" on their device see the finished room straight away, without the scroll effect.
- **Mobile:** on phones the headline sits above the room and the same reveal plays as you scroll.
- **Search engines:** after going live, add your site in [Google Search Console](https://search.google.com/search-console) and submit `https://your-domain.com/sitemap.xml`.
