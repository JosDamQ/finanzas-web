// Genera los íconos PNG de la PWA (sin dependencias): fondo cobalto con 3 barras blancas.
import { writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const crcTable = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
const crc = (buf) => {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};
const chunk = (type, data) => {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const c = Buffer.alloc(4); c.writeUInt32BE(crc(td));
  return Buffer.concat([len, td, c]);
};

function icon(size, padRatio) {
  const bg = [0x2b, 0x4e, 0xe6], fg = [255, 255, 255];
  const raw = Buffer.alloc((size * 3 + 1) * size);
  const s = size * (1 - padRatio * 2); const o = size * padRatio;
  // barras en coordenadas 0..1 del área segura
  const bars = [[0.22, 0.55, 0.36, 0.78], [0.43, 0.3, 0.57, 0.78], [0.64, 0.45, 0.78, 0.78]];
  const r = 0.035;
  const inBar = (x, y) => bars.some(([x0, y0, x1, y1]) => {
    if (x < x0 || x > x1 || y < y0 || y > y1) return false;
    const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
    return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
  }) || (x >= 0.18 && x <= 0.82 && y >= 0.81 && y <= 0.84);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const u = (x + 0.5 - o) / s, v = (y + 0.5 - o) / s;
      const px = inBar(u, v) ? fg : bg;
      raw.set(px, y * (size * 3 + 1) + 1 + x * 3);
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}

writeFileSync('public/icon-192.png', icon(192, 0));
writeFileSync('public/icon-512.png', icon(512, 0));
writeFileSync('public/icon-maskable-512.png', icon(512, 0.1));
writeFileSync('public/apple-touch-icon.png', icon(180, 0));
console.log('íconos listos');
