'use strict';
// Gera build/icon.ico (ícone do instalador e do .exe) com o mesmo desenho do
// ícone do app (makeIcon em src/main.js): quadrado roxo arredondado com 4
// quadradinhos brancos. Bordas suavizadas (várias amostras por pixel).
// Uso: node scripts/make-icon.js
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

const ROXO = [0x7c, 0x5b, 0xf2];
const AMOSTRAS = 4;

function cor(size, x, y) {
  const r = size * 0.22; const pad = size * 0.2; const gap = Math.max(1, size * 0.08);
  const cell = (size - pad * 2 - gap) / 2;
  const cx = Math.min(Math.max(x, r), size - r); const cy = Math.min(Math.max(y, r), size - r);
  if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) return null;
  for (const ox of [pad, pad + cell + gap]) {
    for (const oy of [pad, pad + cell + gap]) {
      if (x >= ox && x < ox + cell && y >= oy && y < oy + cell) return [255, 255, 255];
    }
  }
  return ROXO;
}

function rgba(size) {
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0; let g = 0; let b = 0; let a = 0;
      for (let sy = 0; sy < AMOSTRAS; sy++) {
        for (let sx = 0; sx < AMOSTRAS; sx++) {
          const c = cor(size, x + (sx + 0.5) / AMOSTRAS, y + (sy + 0.5) / AMOSTRAS);
          if (!c) continue;
          r += c[0]; g += c[1]; b += c[2]; a += 1;
        }
      }
      const i = (y * size + x) * 4;
      if (a) { px[i] = r / a; px[i + 1] = g / a; px[i + 2] = b / a; }
      px[i + 3] = Math.round((a / (AMOSTRAS * AMOSTRAS)) * 255);
    }
  }
  return px;
}

const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return (buf) => { let c = 0xffffffff; for (const b of buf) c = t[(c ^ b) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
})();

function png(size) {
  const px = rgba(size);
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) px.copy(raw, y * (size * 4 + 1) + 1, y * size * 4, (y + 1) * size * 4);
  const chunk = (tipo, dados) => {
    const len = Buffer.alloc(4); len.writeUInt32BE(dados.length);
    const td = Buffer.concat([Buffer.from(tipo, 'ascii'), dados]);
    const crc = Buffer.alloc(4); crc.writeUInt32BE(CRC(td));
    return Buffer.concat([len, td, crc]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4); ihdr[8] = 8; ihdr[9] = 6;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const TAMANHOS = [16, 24, 32, 48, 64, 128, 256];
const imgs = TAMANHOS.map(png);
const cab = Buffer.alloc(6); cab.writeUInt16LE(0, 0); cab.writeUInt16LE(1, 2); cab.writeUInt16LE(TAMANHOS.length, 4);
let offset = 6 + 16 * TAMANHOS.length;
const dir = TAMANHOS.map((s, i) => {
  const e = Buffer.alloc(16);
  e[0] = s >= 256 ? 0 : s; e[1] = s >= 256 ? 0 : s; e.writeUInt16LE(1, 4); e.writeUInt16LE(32, 6);
  e.writeUInt32LE(imgs[i].length, 8); e.writeUInt32LE(offset, 12); offset += imgs[i].length;
  return e;
});
const saida = path.join(__dirname, '..', 'build', 'icon.ico');
fs.writeFileSync(saida, Buffer.concat([cab, ...dir, ...imgs]));
console.log('ok', saida);
