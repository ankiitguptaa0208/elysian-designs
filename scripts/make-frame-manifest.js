/**
 * Writes assets/frames/manifest.json for the optional hero frame-sequence mode.
 *
 *   node scripts/make-frame-manifest.js
 *
 * Lists every frame-*.webp (or .jpg) in assets/frames in order, and records the
 * frame size so the hero keeps the right shape. No packages needed.
 */
const fs = require("fs");
const path = require("path");

const DIR = path.resolve(__dirname, "..", "assets", "frames");
if (!fs.existsSync(DIR)) {
  console.error("No assets/frames folder found. Make the frames first (see README).");
  process.exit(1);
}

const frames = fs.readdirSync(DIR)
  .filter((f) => /^frame-\d+\.(webp|jpe?g)$/i.test(f))
  .sort((a, b) => parseInt(a.match(/\d+/)[0], 10) - parseInt(b.match(/\d+/)[0], 10));

if (!frames.length) {
  console.error("No frame-0001.webp style files in assets/frames.");
  process.exit(1);
}

// Read width/height from the first frame's header (WebP VP8/VP8L/VP8X or JPEG).
function imageSize(file) {
  const b = fs.readFileSync(file);
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") {
    const chunk = b.toString("ascii", 12, 16);
    if (chunk === "VP8X") return { width: 1 + b.readUIntLE(24, 3), height: 1 + b.readUIntLE(27, 3) };
    if (chunk === "VP8L") {
      const bits = b.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (chunk === "VP8 ") return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const marker = b[i + 1];
      const len = b.readUInt16BE(i + 2);
      if (marker >= 0xc0 && marker <= 0xc3) return { height: b.readUInt16BE(i + 5), width: b.readUInt16BE(i + 7) };
      i += 2 + len;
    }
  }
  return {};
}

const size = imageSize(path.join(DIR, frames[0]));
const manifest = { frames, width: size.width || null, height: size.height || null };
fs.writeFileSync(path.join(DIR, "manifest.json"), JSON.stringify(manifest, null, 2));
console.log(`manifest.json written: ${frames.length} frames, ${size.width}x${size.height}`);
