/**
 * Generates a minimal valid 32x32 ICO file with a teal background
 * and a white "E" letter. Run once before building if icon.ico is missing.
 *
 *   node scripts/gen-icon.js
 */

const { writeFileSync, mkdirSync } = require('fs');
const { join } = require('path');

const RESOURCES = join(__dirname, '..', 'resources');
mkdirSync(RESOURCES, { recursive: true });

const OUT = join(RESOURCES, 'icon.ico');

const W = 32;
const H = 32;

// BGRA pixel buffer — BMP in ICO is stored bottom-to-top
const pixels = Buffer.alloc(W * H * 4);

// Teal #00897B
const TEAL = { r: 0x00, g: 0x89, b: 0x7B };
const WHITE = { r: 0xFF, g: 0xFF, b: 0xFF };

function put(x, y, c) {
  if (x < 0 || x >= W || y < 0 || y >= H) return;
  const row = H - 1 - y; // bottom-to-top
  const off = (row * W + x) * 4;
  pixels[off + 0] = c.b;
  pixels[off + 1] = c.g;
  pixels[off + 2] = c.r;
  pixels[off + 3] = 0xFF;
}

// Fill teal background
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    put(x, y, TEAL);
  }
}

// Draw bold "E" centred — bounding box: x=9..22, y=6..25 (14w x 20h, stroke=3)
const EX = 9, EY = 6, EW = 14, EH = 20, S = 3;

for (let s = 0; s < S; s++) {
  // Top bar
  for (let x = EX; x < EX + EW; x++) put(x, EY + s, WHITE);
  // Middle bar (slightly shorter)
  for (let x = EX; x < EX + EW - 2; x++) put(x, EY + Math.floor(EH / 2) + s, WHITE);
  // Bottom bar
  for (let x = EX; x < EX + EW; x++) put(x, EY + EH - S + s, WHITE);
  // Left spine
  for (let y = EY; y < EY + EH; y++) put(EX + s, y, WHITE);
}

// --- Build ICO file ---

// BITMAPINFOHEADER (40 bytes)
const bih = Buffer.alloc(40);
bih.writeUInt32LE(40, 0);         // biSize
bih.writeInt32LE(W, 4);           // biWidth
bih.writeInt32LE(H * 2, 8);       // biHeight (x2 for XOR+AND masks)
bih.writeUInt16LE(1, 12);         // biPlanes
bih.writeUInt16LE(32, 14);        // biBitCount
bih.writeUInt32LE(0, 16);         // biCompression
bih.writeUInt32LE(pixels.length, 20); // biSizeImage
// remaining fields = 0

// AND mask — all zeros = fully opaque
const andMask = Buffer.alloc(H * Math.ceil(W / 8));

const imageData = Buffer.concat([bih, pixels, andMask]);

// ICONDIR header (6 bytes)
const iconDir = Buffer.alloc(6);
iconDir.writeUInt16LE(0, 0);  // reserved
iconDir.writeUInt16LE(1, 2);  // type = 1 (ICO)
iconDir.writeUInt16LE(1, 4);  // count

// ICONDIRENTRY (16 bytes)
const entry = Buffer.alloc(16);
entry.writeUInt8(W, 0);           // width (0 = 256, but 32 = 32)
entry.writeUInt8(H, 1);           // height
entry.writeUInt8(0, 2);           // color count (0 = more than 256)
entry.writeUInt8(0, 3);           // reserved
entry.writeUInt16LE(1, 4);        // planes
entry.writeUInt16LE(32, 6);       // bit count
entry.writeUInt32LE(imageData.length, 8); // size of image data
entry.writeUInt32LE(6 + 16, 12);  // offset = after header + entry

const ico = Buffer.concat([iconDir, entry, imageData]);
writeFileSync(OUT, ico);

console.log(`Icon written to ${OUT} (${ico.length} bytes)`);
