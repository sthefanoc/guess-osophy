import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';

const __dirname = dirname(fileURLToPath(import.meta.url));
const iconsDir = resolve(__dirname, '../public/icons');

// CRC32 lookup table for valid PNG chunks
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodeRgbaPng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // 8-bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0; // Filter type None
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }

  const idat = deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedRect(px, py, x, y, w, h, r) {
  const cx = x + w / 2;
  const cy = y + h / 2;
  const qx = Math.abs(px - cx) - (w / 2 - r);
  const qy = Math.abs(py - cy) - (h / 2 - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const denom = bax * bax + bay * bay;
  const h = denom === 0 ? 0 : Math.min(1, Math.max(0, (pax * bax + pay * bay) / denom));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

// 5x7 bitmap glyph for the "?" door
const QUESTION_GLYPH = ['01110', '10001', '00001', '00110', '00100', '00000', '00100'];

function isInQuestionMark(ux, uy) {
  // Centered at (32, 43) inside the house body
  const cell = 2.1;
  const width = 5 * cell;
  const height = 7 * cell;
  const startX = 32 - width / 2;
  const startY = 41.5 - height / 2;
  if (ux < startX || ux >= startX + width || uy < startY || uy >= startY + height) {
    return false;
  }
  const col = Math.floor((ux - startX) / cell);
  const row = Math.floor((uy - startY) / cell);
  return QUESTION_GLYPH[row]?.[col] === '1';
}

const COLORS = {
  sun: [255, 209, 102, 255], // #FFD166
  teal: [15, 76, 92, 255], // #0F4C5C
  tealDeep: [10, 58, 71, 255], // #0A3A47
  cream: [255, 253, 248, 255], // #FFFDF8
  coral: [231, 111, 81, 255], // #E76F51
  white: [255, 255, 255, 255],
  transparent: [0, 0, 0, 0],
};

function sampleArtwork(ux, uy, mode) {
  // Coordinate system matches the 64x64 viewBox of public/favicon.svg
  const scale = mode === 'maskable' ? 0.74 : mode === 'badge' ? 1 : 0.9;
  const ax = (ux - 32) / scale + 32;
  const ay = (uy - 32) / scale + 32;

  const inRoof =
    sdSegment(ax, ay, 12, 31, 32, 14) <= 2.6 || sdSegment(ax, ay, 32, 14, 52, 31) <= 2.6;
  const bodyDist = sdRoundedRect(ax, ay, 17, 29, 30, 23, 2);
  const inChimney = sdRoundedRect(ax, ay, 41, 15, 5, 9, 1) <= 0;
  const inQuestion = isInQuestionMark(ax, ay);

  if (mode === 'badge') {
    // Monochrome white silhouette on transparent background for Android status bar badge
    if (inRoof || inChimney || (bodyDist <= 0 && !inQuestion)) {
      return COLORS.white;
    }
    return COLORS.transparent;
  }

  let color = COLORS.transparent;

  if (mode === 'maskable' || mode === 'apple') {
    color = COLORS.sun;
  } else if (sdRoundedRect(ux, uy, 2, 2, 60, 60, 15) <= 0) {
    // Rounded app tile for the 'any' icon so desktop docks and launchers look crisp
    color = COLORS.sun;
  }

  if (inChimney) color = COLORS.coral;

  if (bodyDist <= 0) {
    color = bodyDist > -2.2 ? COLORS.tealDeep : COLORS.cream;
  }

  if (inRoof) color = COLORS.teal;

  if (inQuestion) color = COLORS.coral;

  return color;
}

function renderIcon(size, mode) {
  const samples = 4; // 4x4 supersampling
  const buf = Buffer.alloc(size * size * 4);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;

      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const ux = ((x + (sx + 0.5) / samples) / size) * 64;
          const uy = ((y + (sy + 0.5) / samples) / size) * 64;
          const [sr, sg, sb, sa] = sampleArtwork(ux, uy, mode);
          // Premultiplied accumulation prevents dark fringes on transparent edges
          const alphaNorm = sa / 255;
          r += sr * alphaNorm;
          g += sg * alphaNorm;
          b += sb * alphaNorm;
          a += sa;
        }
      }

      const totalSamples = samples * samples;
      const outA = Math.round(a / totalSamples);
      const idx = (y * size + x) * 4;
      if (outA === 0) {
        buf[idx] = 0;
        buf[idx + 1] = 0;
        buf[idx + 2] = 0;
        buf[idx + 3] = 0;
      } else {
        const alphaSum = a / 255;
        buf[idx] = Math.min(255, Math.round(r / alphaSum));
        buf[idx + 1] = Math.min(255, Math.round(g / alphaSum));
        buf[idx + 2] = Math.min(255, Math.round(b / alphaSum));
        buf[idx + 3] = outA;
      }
    }
  }

  return encodeRgbaPng(size, size, buf);
}

mkdirSync(iconsDir, { recursive: true });

const targets = [
  { file: 'icon-192.png', size: 192, mode: 'any' },
  { file: 'icon-512.png', size: 512, mode: 'any' },
  { file: 'icon-maskable-512.png', size: 512, mode: 'maskable' },
  { file: 'apple-touch-icon.png', size: 180, mode: 'apple' },
  { file: 'notification-badge-96.png', size: 96, mode: 'badge' },
];

for (const target of targets) {
  const outPath = resolve(iconsDir, target.file);
  writeFileSync(outPath, renderIcon(target.size, target.mode));
  console.log(`Generated ${target.file} (${target.size}x${target.size})`);
}
