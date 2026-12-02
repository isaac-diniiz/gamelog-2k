'use strict';
/* Gera build/icon.png e src/assets/icon.png (256x256): bolha "aqua" com estrela dourada.
 * Sem dependências — rasterização simples com supersampling. */
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const S = 256;
const SS = 4; // supersampling por eixo
const px = new Float64Array(S * S * 4); // rgba premultiplicado, 0..1

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
const mix = (c1, c2, t) => c1.map((v, i) => lerp(v, c2[i], t));

function starPoly(cx, cy, ro, ri, n = 5, rot = -Math.PI / 2) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const r = i % 2 ? ri : ro;
    const a = rot + (i * Math.PI) / n;
    pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
  }
  return pts;
}
function inPoly(x, y, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
function distSeg(x, y, [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy));
  return Math.hypot(x - (ax + t * dx), y - (ay + t * dy));
}
function distPoly(x, y, pts) {
  let d = Infinity;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) d = Math.min(d, distSeg(x, y, pts[j], pts[i]));
  return d;
}

const star = starPoly(128, 140, 66, 27);
const sparkle = starPoly(198, 62, 26, 5, 4, 0);
const CX = 128, CY = 128, R = 120;

// cor (rgba não-premultiplicado) num ponto amostrado
function sample(x, y) {
  const layers = [];
  const d = Math.hypot(x - CX, y - CY);
  if (d <= R) {
    // corpo da bolha
    const t = clamp(Math.hypot(x - 100, y - 92) / 170);
    layers.push([...mix(hex('#c9f6ff'), hex('#0b47c9'), Math.pow(t, 0.9)), 1]);
    // aro
    if (d > R - 5) layers.push([...hex('#06307f'), 0.55]);
    // brilho inferior
    const bl = clamp(1 - Math.hypot((x - 128) / 80, (y - 222) / 26));
    if (bl > 0) layers.push([...hex('#9ff0ff'), bl * 0.7]);
    // estrela + contorno
    if (inPoly(x, y, star)) {
      const ty = clamp((y - 74) / 132);
      layers.push([...mix(hex('#fff7a6'), hex('#ff9f00'), ty), 1]);
    }
    const sd = distPoly(x, y, star);
    if (sd < 3.2) layers.push([...hex('#a64b00'), clamp(3.2 - sd)]);
    // reflexo (gloss) superior
    const gx = (x - 128) / 88, gy = (y - 70) / 50;
    if (gx * gx + gy * gy <= 1) layers.push([1, 1, 1, lerp(0.85, 0.05, clamp((y - 22) / 92))]);
  }
  // brilhinho
  if (inPoly(x, y, sparkle)) layers.push([1, 1, 1, 1]);
  // composição "over"
  let r = 0, g = 0, b = 0, a = 0;
  for (const [lr, lg, lb, la] of layers) {
    r = lr * la + r * (1 - la);
    g = lg * la + g * (1 - la);
    b = lb * la + b * (1 - la);
    a = la + a * (1 - la);
  }
  return [r, g, b, a]; // premultiplicado
}

for (let y = 0; y < S; y++) {
  for (let x = 0; x < S; x++) {
    let acc = [0, 0, 0, 0];
    for (let sy = 0; sy < SS; sy++) {
      for (let sx = 0; sx < SS; sx++) {
        const c = sample(x + (sx + 0.5) / SS, y + (sy + 0.5) / SS);
        acc = acc.map((v, i) => v + c[i]);
      }
    }
    const i = (y * S + x) * 4;
    for (let k = 0; k < 4; k++) px[i + k] = acc[k] / (SS * SS);
  }
}

// ---------- PNG ----------
const crcTable = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
const crc32 = (buf) => {
  let c = -1;
  for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
};
function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
const raw = Buffer.alloc(S * (S * 4 + 1));
for (let y = 0; y < S; y++) {
  raw[y * (S * 4 + 1)] = 0;
  for (let x = 0; x < S; x++) {
    const i = (y * S + x) * 4;
    const a = px[i + 3];
    const o = y * (S * 4 + 1) + 1 + x * 4;
    for (let k = 0; k < 3; k++) raw[o + k] = Math.round(clamp(a ? px[i + k] / a : 0) * 255);
    raw[o + 3] = Math.round(clamp(a) * 255);
  }
}
const ihdr = Buffer.alloc(13);
ihdr.writeUInt32BE(S, 0);
ihdr.writeUInt32BE(S, 4);
ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
  chunk('IEND', Buffer.alloc(0)),
]);

const root = path.join(__dirname, '..');
for (const out of ['build/icon.png', 'src/assets/icon.png']) {
  const f = path.join(root, out);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, png);
  console.log('ok', out, png.length, 'bytes');
}
