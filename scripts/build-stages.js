/**
 * One-time asset build for the hero "room assembles" effect.
 *
 *   cd scripts
 *   npm install
 *   node build-stages.js
 *
 * Reads the 5 source stages from the project root, crops away the Gemini
 * watermark (identically for all), exports WebP + JPG at 1920w and 960w to
 * assets/stages/, and computes a soft DIFF MASK for every consecutive pair.
 * Mask: white (opaque) = changed area, black (transparent) = unchanged.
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
    // 2) threshold, despeckle, dilate, feather
    let m = threshold(diff, THRESHOLD);
    m = threshold(await blurGrey(m, width, height, DESPECKLE), 128);
    // closing = dilate then erode (blur + low / high threshold)
    m = threshold(await blurGrey(m, width, height, CLOSE), 20);
    m = threshold(await blurGrey(m, width, height, CLOSE), 235);
    m = fillHoles(m, width, height);
    m = threshold(await blurGrey(m, width, height, DILATE), 24);
    m = await blurGrey(m, width, height, FEATHER);

    let covered = 0;
    for (let p = 0; p < px; p++) if (m[p] > 127) covered++;

    // White = changed, black = unchanged; alpha carries the same value so the
    // file works directly as a CSS mask-image (alpha masking, all browsers).
    const rgba = Buffer.alloc(px * 4);
    for (let p = 0; p < px; p++) {
      const v = m[p];
      rgba[p * 4] = rgba[p * 4 + 1] = rgba[p * 4 + 2] = v;
      rgba[p * 4 + 3] = v;
    }
    const name = `mask-${i + 1}-${i + 2}.webp`;
    await sharp(rgba, { raw: { width, height, channels: 4 } })
      .resize({ width: MASK_OUT_W })
      .webp({ quality: 70, alphaQuality: 70, effort: 6 })
      .toFile(path.join(OUT, name));
    console.log(`${name}: ${(covered / px * 100).toFixed(1)}% of the frame changes`);
  }

  // Social preview image from the finished room
  const fin = await loadStage(SOURCES[4], ref);
  await sharp(fin.buffer).resize(1200, 630, { fit: "cover" }).jpeg({ quality: 82, mozjpeg: true }).toFile(path.join(ROOT, "assets", "og-image.jpg"));
  console.log("Done ->", path.relative(ROOT, OUT));
}

main().catch((e) => { console.error(e); process.exit(1); });
