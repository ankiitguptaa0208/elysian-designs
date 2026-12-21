# Elysian Designs: website

A one-page website for an interior design studio. It is plain HTML, CSS and JavaScript, so there is nothing to install or build. You can upload the files to any web host.

## What's in the folder

```
index.html        The whole page (all text lives here)
404.html          "Page not found" page
css/style.css     Colours, fonts and layout
js/main.js        Hero animation, smooth scroll, menu, before/after slider, contact form
assets/stages/    The 5 hero photos (stage-1 … stage-5) and their soft "diff masks"
assets/og-image.jpg  Picture shown when the link is shared
favicon.svg       Browser tab icon
robots.txt        Tells search engines they may index the site
sitemap.xml       List of pages for search engines
vercel.json       Settings for Vercel (clean URLs, image caching)
.htaccess         Settings for Hostinger (404 page, caching)
scripts/          One-time tools for making hero images (not part of the website)
```

The `.png` files in the main folder (`empty-room.png`, `stage-2-walls.png`, `stage-3-floor.png`, `stage-4-bed.png`, `finished-room.png`) are the original photos. The live site does not use them, and neither does the `scripts` folder. Don't upload them to Hostinger. Vercel skips them automatically.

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

### Hero: how the room "assembles"

The page opens on the bare room. The visitor's **first scroll** (mouse wheel, swipe, or the arrow or space key) plays the whole transformation once, in about 4 seconds. The page stays still while it plays, then normal scrolling continues. Visitors can press **Esc** to skip it. To make it faster or slower, change `HERO_PLAY_MS` at the top of `js/main.js` (4000 = 4 seconds).

The animation builds the room in four steps from five photos taken from the same spot:

| Stage | Photo | Label |
|---|---|---|
| 1 | `empty-room.png` | Bare shell |
| 2 | `stage-2-walls.png` | Walls and panelling |
| 3 | `stage-3-floor.png` | Flooring and drapes |
| 4 | `stage-4-bed.png` | The bed |
| 5 | `finished-room.png` | Styled and lit |

Each step only appears where the room actually changes. A script compares each pair of photos and saves a soft black-and-white **diff mask**: white where something changed, black where it stayed the same. The new stage then builds across just those areas, so there is never a see-through bed floating over the old floor.

**To use your own photos:**
1. The five photos must have **exactly the same camera position and framing**. They can be the same size or slightly different, because the script resizes them to match the first one.
2. Save them in the main folder with the names above, replacing the old ones.
3. Install [Node.js](https://nodejs.org), open a terminal in the `scripts` folder and run:
   ```
   npm install
   node build-stages.js
   ```
   This crops off the bottom-right watermark area (the right ~11% of the width), exports every stage to `assets/stages/` at 1920 px and 960 px wide (WebP and JPG), creates `mask-1-2.webp` … `mask-4-5.webp`, and refreshes `assets/og-image.jpg`. It prints how much of the frame changes at each step.
4. Delete the `scripts/node_modules` folder afterwards, then upload `assets/stages/` again.

If your photos have no watermark, set `CROP_W_RATIO = 1` near the top of `scripts/build-stages.js`. To change the stage names, edit the `STAGES` list in `js/main.js`.

**Moving pieces.** Some objects move on their own instead of just appearing:

| Step | What happens |
|---|---|
| 1 → 2 | The walls sweep in from right to left. Each wall light pops in with a small glint. |
| 2 → 3 | The floor rolls in from front to back. The curtain rod draws across and the drapes unfurl. |
| 3 → 4 | The rug unrolls and the nightstands rise. The bed drops in and settles, with a soft shadow under it. |
| 4 → 5 | The chandelier lowers and swings, then the ceiling plasters in. The chair, lamps and bedding arrive, and the lights flicker on. |

Each moving object has its own mask, `piece-<step>-<id>.webp`. A few objects also have a **clean plate**, `plate-<step>-<id>.webp`: a patch of the new wall without the object, so there is no old wall showing behind something that is still moving in. Both files come from the same `node build-stages.js` run.

- To change **which area counts as an object**, edit the `PIECES` list in `scripts/build-stages.js`. Positions are fractions of the picture: 0 is the left or top edge and 1 is the right or bottom edge. Then run the script again.
- To change **how and when an object moves**, edit the `STEPS` list in `js/main.js`. Its settings:
  - `fx` sets the kind of movement: `sweep`, `rise`, `unfurl`, `pop`, `grow`, `drop`, `lower` or `settle`.
  - `t` sets when the object moves, as `[start, end]` within its step, from 0 to 1.
  - `rest` controls everything in the step that is not a named object.

If you swap in completely different photos, the object positions will no longer line up. The simplest fix is to make every step a plain sweep:

1. Empty the `PIECES` list in `scripts/build-stages.js`.
2. Run the script again.
3. Empty each step's `pieces` and `plates` lists in `js/main.js`.

---

## 6. Play your own transformation video instead (optional)

If you have a real "before → after" transformation video, like the Instagram reels, the hero can play it instead of the photo animation. For example, you can make one with an AI video tool such as Kling, Runway or Veo, using `empty-room.png` as the first frame and `finished-room.png` as the last.

1. Keep the clip short: about 5–8 seconds, landscape, with no sound.
2. Name it `hero.mp4` and put it in the `assets` folder, so the file is `assets/hero.mp4`.
3. Upload it with the rest of the site.

That's all. The first scroll then plays your video once, and it stops on its last frame. If the file is missing, or the browser can't play it, the site uses the photo animation instead.

- **Size:** aim for under about 4 MB, so it starts quickly on phones. A width of 1600 px is plenty.
- **Labels and progress bar:** the five stage labels under the room follow the same timing as the photo animation. Each step takes about a fifth of the clip.
- **Turning the check off:** if you never plan to use a video, set `HERO_VIDEO = ""` at the top of `js/main.js`. This skips the check, which otherwise appears in the browser console as a harmless "404" line.

---

## Good to know

- **Smooth scrolling:** on computers, scrolling glides with [Lenis](https://github.com/darkroomengineering/lenis), a small library loaded from unpkg.com. On phones and tablets the normal touch scrolling is kept, because it already feels smooth. If Lenis can't load, the site still works with normal scrolling.
- **Reduced motion:** visitors who turn on "reduce motion" on their device get normal scrolling and see the finished room straight away, without the animation.
- **Mobile:** on phones the headline sits above the room, and the first swipe plays the same animation.
- **Search engines:** after going live, add your site in [Google Search Console](https://search.google.com/search-console) and submit `https://your-domain.com/sitemap.xml`.
