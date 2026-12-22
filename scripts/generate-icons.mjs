import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// Minimal pure-Node PNG encoder (RGBA8)
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writePNG(filePath, size, drawPixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: None
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = drawPixel(x, y, size);
      const p = rowStart + 1 + x * 4;
      raw[p] = r;
      raw[p + 1] = g;
      raw[p + 2] = b;
      raw[p + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const idat = zlib.deflateSync(raw);
  const png = Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

// Editorial "FF" monogram rendered crisply on Antique Charcoal (#1A1816) with Ivory (#F7F3EC) & Oxblood rule (#7C2332)
function makeEditorialIcon(maskable) {
  const bg = [26, 24, 22, 255];      // #1A1816
  const ivory = [247, 243, 236, 255]; // #F7F3EC
  const accent = [124, 35, 50, 255];  // #7C2332
  const hairline = [87, 82, 74, 255]; // #57524A

  return (x, y, size) => {
    const nx = x / size;
    const ny = y / size;
    // Extra inner safe-zone scale for maskable icons (keeps mark in central 72%)
    const pad = maskable ? 0.22 : 0.12;
    const scale = 1 - pad * 2;
    const u = (nx - pad) / scale;
    const v = (ny - pad) / scale;

    if (u < 0 || u > 1 || v < 0 || v > 1) return bg;

    // Subtle hairline editorial frame
    const border = 0.018;
    const onFrame =
      (u >= 0 && u <= 1 && (v < border || v > 1 - border)) ||
      (v >= 0 && v <= 1 && (u < border || u > 1 - border));
    if (onFrame && !maskable) return hairline;

    // Oxblood top editorial bar
    if (v >= 0.14 && v <= 0.175 && u >= 0.16 && u <= 0.84) return accent;

    // First crisp serif-proportioned "F"
    const f1Stem = u >= 0.19 && u <= 0.27 && v >= 0.28 && v <= 0.78;
    const f1Top = u >= 0.19 && u <= 0.46 && v >= 0.28 && v <= 0.35;
    const f1Mid = u >= 0.19 && u <= 0.41 && v >= 0.50 && v <= 0.56;
    const f1Foot = u >= 0.16 && u <= 0.30 && v >= 0.74 && v <= 0.78;

    // Second crisp serif-proportioned "F"
    const f2Stem = u >= 0.55 && u <= 0.63 && v >= 0.28 && v <= 0.78;
    const f2Top = u >= 0.55 && u <= 0.82 && v >= 0.28 && v <= 0.35;
    const f2Mid = u >= 0.55 && u <= 0.77 && v >= 0.50 && v <= 0.56;
    const f2Foot = u >= 0.52 && u <= 0.66 && v >= 0.74 && v <= 0.78;

    if (f1Stem || f1Top || f1Mid || f1Foot || f2Stem || f2Top || f2Mid || f2Foot) {
      return ivory;
    }

    // Small editorial period accent bottom right
    const dx = u - 0.80;
    const dy = v - 0.74;
    if (dx * dx + dy * dy <= 0.036 * 0.036) return accent;

    return bg;
  };
}

writePNG(path.join(PUBLIC_DIR, 'pwa-192x192.png'), 192, makeEditorialIcon(false));
writePNG(path.join(PUBLIC_DIR, 'pwa-512x512.png'), 512, makeEditorialIcon(false));
writePNG(path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'), 512, makeEditorialIcon(true));
writePNG(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), 180, makeEditorialIcon(false));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="#1A1816"/>
  <rect x="44" y="44" width="424" height="424" fill="none" stroke="#57524A" stroke-width="4"/>
  <rect x="92" y="106" width="328" height="14" fill="#7C2332"/>
  <text x="256" y="346" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="220" letter-spacing="-6" fill="#F7F3EC">FF</text>
  <circle cx="400" cy="336" r="14" fill="#7C2332"/>
</svg>
`;
fs.writeFileSync(path.join(PUBLIC_DIR, 'icon.svg'), svg);
console.log('Generated PWA icons in public/');
