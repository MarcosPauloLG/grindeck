'use strict';

// ---------------------------------------------------------------------------
// Ícone do Grindeck: engrenagem laranja ("grind") com as 4 contas no meio,
// num quadrado escuro arredondado. Desenho único usado no ícone da janela, na
// bandeja (src/main.js) e no build/icon.ico (scripts/make-icon.js). O mesmo
// desenho em SVG está em src/renderer/logo.svg (logo dentro do app).
// Medidas numa grade de 256 × 256, com o centro em (128, 128).
// ---------------------------------------------------------------------------

const FUNDO = [0x1f, 0x1b, 0x2e];
const LARANJA = [0xff, 0xb0, 0x20];
const BRANCO = [0xff, 0xff, 0xff];

const CANTO = 56; // raio do canto do quadrado
const ANEL_FORA = 74;
const ANEL_DENTRO = 56;
const DENTE = { meiaLargura: 15, de: 66, ate: 100 }; // 8 dentes, a cada 45°
// As 4 contas: [x, y] do canto de cima à esquerda (em relação ao centro), lado 32.
const CONTAS = [[-36, -36, BRANCO], [4, -36, BRANCO], [-36, 4, BRANCO], [4, 4, LARANJA]];
const LADO = 32;

// Cor do ponto (x, y) num ícone de `size` pixels, ou null se for transparente.
function cor(size, x, y) {
  const u = 256 / size;
  const X = x * u; const Y = y * u;
  // Quadrado arredondado.
  const cx = Math.min(Math.max(X, CANTO), 256 - CANTO);
  const cy = Math.min(Math.max(Y, CANTO), 256 - CANTO);
  if ((X - cx) ** 2 + (Y - cy) ** 2 > CANTO * CANTO) return null;
  const dx = X - 128; const dy = Y - 128;
  for (const [ox, oy, c] of CONTAS) {
    if (dx >= ox && dx < ox + LADO && dy >= oy && dy < oy + LADO) {
      // Cantos arredondados (raio 6).
      const qx = Math.min(Math.max(dx, ox + 6), ox + LADO - 6);
      const qy = Math.min(Math.max(dy, oy + 6), oy + LADO - 6);
      if ((dx - qx) ** 2 + (dy - qy) ** 2 <= 36) return c;
    }
  }
  const d = Math.hypot(dx, dy);
  if (d <= ANEL_DENTRO) return FUNDO;
  if (d <= ANEL_FORA) return LARANJA;
  // Dente mais perto: gira o ponto para o dente ficar em cima.
  const ang = Math.atan2(dx, -dy);
  const k = Math.round(ang / (Math.PI / 4));
  const a = -k * (Math.PI / 4);
  const rx = dx * Math.cos(a) - dy * Math.sin(a);
  const ry = dx * Math.sin(a) + dy * Math.cos(a);
  if (Math.abs(rx) <= DENTE.meiaLargura && -ry >= DENTE.de && -ry <= DENTE.ate) return LARANJA;
  return FUNDO;
}

// Pixels RGBA (ou BGRA) com as bordas suavizadas (várias amostras por pixel).
function pixels(size, { bgra = false, amostras = 4 } = {}) {
  const px = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      let r = 0; let g = 0; let b = 0; let n = 0;
      for (let sy = 0; sy < amostras; sy++) {
        for (let sx = 0; sx < amostras; sx++) {
          const c = cor(size, x + (sx + 0.5) / amostras, y + (sy + 0.5) / amostras);
          if (!c) continue;
          r += c[0]; g += c[1]; b += c[2]; n += 1;
        }
      }
      const i = (y * size + x) * 4;
      if (n) {
        px[i] = Math.round((bgra ? b : r) / n);
        px[i + 1] = Math.round(g / n);
        px[i + 2] = Math.round((bgra ? r : b) / n);
      }
      px[i + 3] = Math.round((n / (amostras * amostras)) * 255);
    }
  }
  return px;
}

module.exports = { cor, pixels };
