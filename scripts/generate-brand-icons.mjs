import fs from "fs";
import path from "path";
import zlib from "zlib";

const SVG_SOURCE = `<svg width="64" height="64" viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
  <rect x="2" y="2" width="60" height="60" rx="14" fill="#09090B" stroke="#27272A" stroke-width="2.5"/>
  <rect x="14" y="14" width="10" height="36" rx="3" fill="#FAFAFA"/>
  <rect x="14" y="40" width="36" height="10" rx="3" fill="#FAFAFA"/>
  <rect x="30" y="14" width="20" height="7.5" rx="2.5" fill="#DFFF00"/>
  <rect x="42.5" y="14" width="7.5" height="20" rx="2.5" fill="#DFFF00"/>
  <rect x="29" y="26.5" width="8.5" height="8.5" rx="2.5" fill="#DFFF00"/>
</svg>
`;

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, "ascii");
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  const raw = Buffer.alloc((width * 4 + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (width * 4 + 1)] = 0;
    rgba.copy(raw, y * (width * 4 + 1) + 1, y * width * 4, (y + 1) * width * 4);
  }
  const idat = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([sig, makeChunk("IHDR", ihdr), makeChunk("IDAT", idat), makeChunk("IEND", Buffer.alloc(0))]);
}

function inRoundedRect(x, y, rx, ry, rw, rh, r) {
  if (x < rx || x > rx + rw || y < ry || y > ry + rh) return false;
  const cx = Math.max(rx + r, Math.min(x, rx + rw - r));
  const cy = Math.max(ry + r, Math.min(y, ry + rh - r));
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
}

function sampleColor(u, v, maskable) {
  const bg = [9, 9, 11, 255];
  const border = [39, 39, 42, 255];
  const volt = [223, 255, 0, 255];
  const white = [250, 250, 250, 255];

  if (!maskable && !inRoundedRect(u, v, 1, 1, 62, 62, 14.5)) return [0, 0, 0, 0];
  if (!maskable && !inRoundedRect(u, v, 3.2, 3.2, 57.6, 57.6, 12.2)) return border;

  // Volt lock-in corner bracket & precision core
  const inVolt =
    inRoundedRect(u, v, 30, 14, 20, 7.5, 2.5) ||
    inRoundedRect(u, v, 42.5, 14, 7.5, 20, 2.5) ||
    inRoundedRect(u, v, 29, 26.5, 8.5, 8.5, 2.5);
  if (inVolt) return volt;

  // Bold white L monogram
  const inWhiteL =
    inRoundedRect(u, v, 14, 14, 10, 36, 3) ||
    inRoundedRect(u, v, 14, 40, 36, 10, 3);
  if (inWhiteL) return white;

  return bg;
}

function renderIcon(size, maskable = false) {
  const rgba = Buffer.alloc(size * size * 4);
  const ss = 3;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0, g = 0, b = 0, a = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const u = ((x + (sx + 0.5) / ss) / size) * 64;
          const v = ((y + (sy + 0.5) / ss) / size) * 64;
          const [cr, cg, cb, ca] = sampleColor(u, v, maskable);
          r += cr; g += cg; b += cb; a += ca;
        }
      }
      const n = ss * ss;
      const idx = (y * size + x) * 4;
      rgba[idx] = Math.round(r / n);
      rgba[idx + 1] = Math.round(g / n);
      rgba[idx + 2] = Math.round(b / n);
      rgba[idx + 3] = Math.round(a / n);
    }
  }
  return encodePng(size, size, rgba);
}

fs.mkdirSync(path.join("public", "icons"), { recursive: true });
fs.writeFileSync(path.join("src", "app", "icon.svg"), SVG_SOURCE, "utf8");
fs.writeFileSync(path.join("public", "icons", "icon.svg"), SVG_SOURCE, "utf8");
fs.writeFileSync(path.join("public", "icons", "icon-192.png"), renderIcon(192, true));
fs.writeFileSync(path.join("public", "icons", "icon-512.png"), renderIcon(512, true));
fs.writeFileSync(path.join("public", "icons", "apple-touch-icon.png"), renderIcon(180, true));
console.log("Generated LOCKIN brand icons: src/app/icon.svg, public/icons/icon.svg, icon-192.png, icon-512.png, apple-touch-icon.png");
