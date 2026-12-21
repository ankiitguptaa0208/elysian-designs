/**
 * One-time asset build for the hero "room assembles" effect.
 *
 *   cd scripts
 *   npm install
 *   node build-stages.js
 *
 * Reads the 5 source stages from the project root, crops away the Gemini
 * watermark (identically for all), exports WebP + JPG at 1920w and 960w to
 * assets/stages/, and computes soft DIFF MASKS for every consecutive pair:
 * one per moving piece (piece-k-k+1-<id>.webp) and one for the rest of the
 * change (mask-k-k+1.webp). White (opaque) = changed, black = unchanged.
 *
 * Delete scripts/node_modules afterwards; only assets/stages/ ships.
 */
const path = require("path");
const fs = require("fs");
const sharp = require("sharp");

const ROOT = path.resolve(__dirname, "..");
const OUT = path.join(ROOT, "assets", "stages");

const SOURCES = [
  "empty-room.png",     // 1 Bare shell
  "stage-2-walls.png",  // 2 Walls and panelling
  "stage-3-floor.png",  // 3 Flooring and drapes
  "stage-4-bed.png",    // 4 The bed
  "finished-room.png",  // 5 Styled and lit
];

// Moving "pieces" for each step (k -> k+1). Each piece is cut out of the next
// stage photo: its region (fractions of the cropped frame: x0, y0, x1, y1, or an
// ellipse cx, cy, rx, ry) intersected with the areas that really changed.
// "isolate" pieces sit on a background that changed in the same step (a sconce
// on freshly panelled wall), so they are cut out by local contrast instead.
// Order matters: earlier pieces claim overlapping pixels first. Whatever changed
// but is not in a piece goes into the step's "rest" mask (mask-k-k+1.webp).
// js/main.js animates the pieces by these ids.
const PIECES = [
  [ // 1 -> 2: walls and panelling
    { id: "sconce-l", rects: [[0.551, 0.345, 0.575, 0.47]], isolate: true },
    { id: "sconce-r", rects: [[0.9, 0.33, 0.933, 0.46]], isolate: true },
  ],
  [ // 2 -> 3: flooring and drapes
    { id: "rod", rects: [[0.06, 0.03, 0.335, 0.165]], full: true },
    { id: "drape-l", rects: [[0.06, 0.08, 0.165, 0.86]], full: true },
    { id: "drape-r", rects: [[0.21, 0.12, 0.33, 0.8]], full: true },
  ],
  [ // 3 -> 4: the bed
    { id: "ns-l", rects: [[0.49, 0.635, 0.58, 0.70]] },
    { id: "bed", poly: [[0.60, 0.475], [0.872, 0.475], [0.878, 0.75], [0.848, 0.862], [0.742, 0.952], [0.448, 0.905], [0.443, 0.72], [0.47, 0.69], [0.60, 0.65]] },
    { id: "ns-r", rects: [[0.874, 0.668, 0.974, 0.845]] },
    { id: "rug", ellipse: [0.61, 0.925, 0.305, 0.1] },
  ],
  [ // 4 -> 5: styled and lit
    { id: "chandelier", rects: [[0.475, 0, 0.655, 0.228]], isolate: true, plate: false }, // lowers before the ceiling changes, so no plate
    { id: "lamp-l", rects: [[0.505, 0.53, 0.58, 0.67]] },
    { id: "lamp-r", rects: [[0.89, 0.54, 0.97, 0.70]] },
    { id: "chair", rects: [[0.21, 0.6, 0.38, 0.84], [0.16, 0.69, 0.24, 0.86]] },
    { id: "bedding", rects: [[0.42, 0.54, 0.86, 0.93]] },
    { id: "ceiling", rects: [[0, 0, 1, 0.21]] },
  ],
];
const PIECE_DILATE = 3;     // sigma: small grow for cut-out pieces
const PIECE_FEATHER = 3;    // sigma: tight soft edge, so moving pieces carry no halo

// Crop: keep x 0–1190 of the 1344px width (removes the bottom-right sparkle).
const CROP_W_RATIO = 1190 / 1344;

// Diff-mask tuning (values are for the 1920px working size)
const DIFF_PRESMOOTH = 1.5; // sigma: kills regeneration / compression noise
const THRESHOLD = 25;       // 0–255 per-channel difference that counts as "changed"
const DESPECKLE = 3;        // sigma: removes isolated noise specks
const CLOSE = 14;          // sigma: closes gaps between nearby changed areas (~35px)
const DILATE = 8;           // sigma: grows changed areas (~15–20px)
const FEATHER = 15;         // sigma: heavy soft edge (~30–45px)
const MASK_OUT_W = 960;     // masks are very soft, so 960w is plenty

const WORK_W = 1920;

async function loadStage(file, ref) {
  const src = path.join(ROOT, file);
  if (!fs.existsSync(src)) throw new Error("Missing source image: " + file);
  let img = sharp(src).removeAlpha();
  const meta = await sharp(src).metadata();
  // Match empty-room's dimensions if a stage came out slightly different.
  if (ref && (meta.width !== ref.width || meta.height !== ref.height)) {
    console.warn(`  ${file}: ${meta.width}x${meta.height} -> resized to ${ref.width}x${ref.height}`);
    img = sharp(await img.resize(ref.width, ref.height, { fit: "fill" }).toBuffer());
  }
  const w = ref ? ref.width : meta.width;
  const h = ref ? ref.height : meta.height;
  const crop = { left: 0, top: 0, width: Math.round(w * CROP_W_RATIO), height: h };
  return { buffer: await img.extract(crop).png().toBuffer(), width: w, height: h, crop };
}

const blurGrey = (buf, width, height, sigma) =>
  sharp(buf, { raw: { width, height, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();

// Fill enclosed holes: any unchanged region that does not touch the frame edge
// becomes "changed". Over-covering is harmless (those pixels match anyway);
// holes would show the old stage as blotches mid-transition.
function fillHoles(buf, width, height) {
  const seen = new Uint8Array(buf.length);
  const stack = [];
  const push = (i) => { if (!seen[i] && buf[i] === 0) { seen[i] = 1; stack.push(i); } };
  for (let x = 0; x < width; x++) { push(x); push((height - 1) * width + x); }
  for (let y = 0; y < height; y++) { push(y * width); push(y * width + width - 1); }
  while (stack.length) {
    const i = stack.pop(), x = i % width;
    if (x > 0) push(i - 1);
    if (x < width - 1) push(i + 1);
    if (i >= width) push(i - width);
    if (i < buf.length - width) push(i + width);
  }
  const out = Buffer.alloc(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = seen[i] ? 0 : 255;
  return out;
}

// White = changed, black = unchanged; alpha carries the same value so the file
// works directly as a CSS mask-image (alpha masking, all browsers).
async function saveMask(grey, width, height, name) {
  const px = width * height;
  const rgba = Buffer.alloc(px * 4);
  for (let p = 0; p < px; p++) {
    const v = grey[p];
    rgba[p * 4] = rgba[p * 4 + 1] = rgba[p * 4 + 2] = v;
    rgba[p * 4 + 3] = v;
  }
  await sharp(rgba, { raw: { width, height, channels: 4 } })
    .resize({ width: MASK_OUT_W })
    .webp({ quality: 75, alphaQuality: 80, effort: 6 })
    .toFile(path.join(OUT, name));
}

// Pixels that stand out from their own blurred surroundings (object outlines).
async function localContrast(rgb, width, height) {
  const px = width * height;
  const lum = Buffer.alloc(px);
  for (let p = 0, j = 0; p < px; p++, j += 3) lum[p] = Math.round(0.299 * rgb[j] + 0.587 * rgb[j + 1] + 0.114 * rgb[j + 2]);
  const bg = await blurGrey(lum, width, height, 10);
  const out = Buffer.alloc(px);
  for (let p = 0; p < px; p++) out[p] = Math.min(255, Math.abs(lum[p] - bg[p]) * 6);
  return out;
}

// Flood-fill holes inside a box only (for isolated objects)
function fillHolesInBox(buf, width, x0, y0, x1, y1) {
  const w = x1 - x0 + 1, h = y1 - y0 + 1;
  const sub = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) sub[y * w + x] = buf[(y + y0) * width + x + x0];
  const filled = fillHoles(sub, w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (filled[y * w + x]) buf[(y + y0) * width + x + x0] = 255;
}

// Clean plate for an isolated piece: the new stage with the object painted out
// (normalised multi-scale blur fill), so the spot it lands on shows wall or
// ceiling while it is still moving in. Saved as a small cropped patch with alpha.
async function savePlate(rgb, width, height, hole, alpha, name) {
  let x0 = width, y0 = height, x1 = 0, y1 = 0;
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    if (alpha[y * width + x] > 8) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  }
  if (x1 < x0) return null;
  const pad = 140;
  const cx0 = Math.max(0, x0 - pad), cy0 = Math.max(0, y0 - pad);
  const cx1 = Math.min(width - 1, x1 + pad), cy1 = Math.min(height - 1, y1 + pad);
  const w = cx1 - cx0 + 1, h = cy1 - cy0 + 1, n = w * h;
  const img = new Float32Array(n * 3), known = Buffer.alloc(n), premul = Buffer.alloc(n * 3);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x, q = (y + cy0) * width + x + cx0;
    const k = hole[q] ? 0 : 255;
    known[p] = k;
    for (let c = 0; c < 3; c++) { img[p * 3 + c] = rgb[q * 3 + c]; premul[p * 3 + c] = k ? rgb[q * 3 + c] : 0; }
  }
  const filled = Uint8Array.from(known, (v) => (v ? 1 : 0));
  for (const sigma of [3, 6, 12, 24, 48, 96]) {
    const num = await sharp(premul, { raw: { width: w, height: h, channels: 3 } }).blur(sigma).raw().toBuffer();
    const den = await sharp(known, { raw: { width: w, height: h, channels: 1 } }).blur(sigma).extractChannel(0).raw().toBuffer();
    for (let p = 0; p < n; p++) {
      if (filled[p] || den[p] < (sigma === 96 ? 1 : 40)) continue;
      for (let c = 0; c < 3; c++) img[p * 3 + c] = Math.min(255, (num[p * 3 + c] * 255) / den[p]);
      filled[p] = 1;
    }
  }
  const out = Buffer.alloc(n * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    for (let c = 0; c < 3; c++) out[p * 4 + c] = Math.round(img[p * 3 + c]);
    out[p * 4 + 3] = alpha[(y + cy0) * width + x + cx0];
  }
  await sharp(out, { raw: { width: w, height: h, channels: 4 } })
    .resize({ width: Math.max(1, Math.round(w / 2)) })
    .webp({ quality: 80, alphaQuality: 80, effort: 6 })
    .toFile(path.join(OUT, name));
  const f = (v, d) => +(v / d).toFixed(4);
  return [f(cx0, width), f(cy0, height), f(cx1 + 1, width), f(cy1 + 1, height)];
}

function inPoly(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

function threshold(buf, t) {
  const out = Buffer.alloc(buf.length);
  for (let i = 0; i < buf.length; i++) out[i] = buf[i] >= t ? 255 : 0;
  return out;
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true });
  const refMeta = await sharp(path.join(ROOT, SOURCES[0])).metadata();
  const ref = { width: refMeta.width, height: refMeta.height };

  const raws = [];
  for (let i = 0; i < SOURCES.length; i++) {
    const n = i + 1;
    const { buffer } = await loadStage(SOURCES[i], ref);
    for (const w of [1920, 960]) {
      const base = sharp(buffer).resize({ width: w, kernel: "lanczos3" });
      await base.clone().webp({ quality: 80, effort: 6 }).toFile(path.join(OUT, `stage-${n}-${w}.webp`));
      await base.clone().jpeg({ quality: 80, mozjpeg: true, progressive: true }).toFile(path.join(OUT, `stage-${n}-${w}.jpg`));
    }
    const { data, info } = await sharp(buffer).resize({ width: WORK_W, kernel: "lanczos3" }).raw().toBuffer({ resolveWithObject: true });
    raws.push({ data, width: info.width, height: info.height });
    console.log(`stage-${n}: ${SOURCES[i]} -> ${info.width}x${info.height}`);
  }

  for (let i = 0; i < raws.length - 1; i++) {
    const a = raws[i], b = raws[i + 1];
    const { width, height } = a;
    const px = width * height;
    // 1) per-pixel absolute difference (max over RGB) -> greyscale
    let diff = Buffer.alloc(px);
    for (let p = 0, j = 0; p < px; p++, j += 3) {
      const dr = Math.abs(a.data[j] - b.data[j]);
      const dg = Math.abs(a.data[j + 1] - b.data[j + 1]);
      const db = Math.abs(a.data[j + 2] - b.data[j + 2]);
      diff[p] = Math.max(dr, dg, db);
    }
    diff = await blurGrey(diff, width, height, DIFF_PRESMOOTH);
    // 2) threshold, despeckle -> "changed" map; a tight version for cut-out pieces
    //    and a gap-closed, hole-filled version for the rest of the change
    let base = threshold(diff, THRESHOLD);
    base = threshold(await blurGrey(base, width, height, DESPECKLE), 128);
    let fine = threshold(await blurGrey(base, width, height, 5), 20);
    fine = fillHoles(threshold(await blurGrey(fine, width, height, 5), 235), width, height);
    let m = threshold(await blurGrey(base, width, height, CLOSE), 20);   // closing = dilate…
    m = threshold(await blurGrey(m, width, height, CLOSE), 235);         // …then erode
    m = fillHoles(m, width, height);

    // 3) split into pieces (region ∩ changed), the remainder is the "rest"
    const owned = new Uint8Array(px);
    const pieces = PIECES[i] || [];
    let contrast = null;
    for (const piece of pieces) {
      let src = piece.full ? null : fine;
      if (piece.isolate) {
        if (!contrast) {
          let c = threshold(await localContrast(b.data, width, height), 90);
          c = threshold(await blurGrey(c, width, height, 2.5), 25);    // join thin parts (chains, rims)
          contrast = threshold(await blurGrey(c, width, height, 2.5), 200);
        }
        src = contrast;
      }
      const bin = Buffer.alloc(px);
      let count = 0, bx0 = width, by0 = height, bx1 = 0, by1 = 0;
      for (let y = 0; y < height; y++) {
        const fy = y / height;
        for (let x = 0; x < width; x++) {
          const p = y * width + x;
          if (owned[p] || (src && !src[p])) continue;
          const fx = x / width;
          let inside;
          if (piece.ellipse) {
            const [cx, cy, rx, ry] = piece.ellipse;
            inside = ((fx - cx) / rx) ** 2 + ((fy - cy) / ry) ** 2 <= 1;
          } else if (piece.poly) {
            inside = inPoly(fx, fy, piece.poly);
          } else {
            inside = piece.rects.some(([x0, y0, x1, y1]) => fx >= x0 && fx <= x1 && fy >= y0 && fy <= y1);
          }
          if (!inside) continue;
          bin[p] = 255; owned[p] = 1; count++;
          if (x < bx0) bx0 = x; if (x > bx1) bx1 = x; if (y < by0) by0 = y; if (y > by1) by1 = y;
        }
      }
      if (piece.isolate && count) {
        fillHolesInBox(bin, width, bx0, by0, bx1, by1);
        for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) if (bin[y * width + x]) owned[y * width + x] = 1;
      }
      let pm = threshold(await blurGrey(bin, width, height, PIECE_DILATE), 40);
      const hole = pm;
      pm = await blurGrey(pm, width, height, PIECE_FEATHER);
      await saveMask(pm, width, height, `piece-${i + 1}-${i + 2}-${piece.id}.webp`);
      const f = (v) => +v.toFixed(3);
      let info = `bbox [${f(bx0 / width)}, ${f(by0 / height)}, ${f((bx1 + 1) / width)}, ${f((by1 + 1) / height)}]`;
      if (piece.isolate && piece.plate !== false) {
        // fill from well outside the object (glass and glow must not bleed in),
        // but only show the plate a little beyond the object's own footprint
        const fillHole = threshold(await blurGrey(hole, width, height, 9), 6);
        const footprint = threshold(await blurGrey(hole, width, height, 4), 20);
        const box = await savePlate(b.data, width, height, fillHole, await blurGrey(footprint, width, height, 3), `plate-${i + 1}-${i + 2}-${piece.id}.webp`);
        info += ` plate [${box.join(", ")}]`;
      }
      console.log(`  piece ${piece.id}: ${(count / px * 100).toFixed(1)}% of the frame, ${info}`);
    }
    const rest = Buffer.alloc(px);
    let covered = 0;
    for (let p = 0; p < px; p++) if (m[p] && !owned[p]) { rest[p] = 255; covered++; }
    let rm = threshold(await blurGrey(rest, width, height, DILATE), 24);
    rm = await blurGrey(rm, width, height, FEATHER);
    const name = `mask-${i + 1}-${i + 2}.webp`;
    await saveMask(rm, width, height, name);
    console.log(`${name} (rest): ${(covered / px * 100).toFixed(1)}% of the frame`);
  }

  // Social preview image from the finished room
  const fin = await loadStage(SOURCES[4], ref);
  await sharp(fin.buffer).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(ROOT, "assets", "og-image.jpg"));
  console.log("Done ->", path.relative(ROOT, OUT));
}

main().catch((e) => { console.error(e); process.exit(1); });
