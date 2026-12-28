'use strict';

// Imagem de jogo que o site não deixa aparecer fora dele (ou grande demais para um ícone):
// o app baixa uma vez, reduz para 64 px e guarda na pasta de dados. Só imagem, sem cookies.

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, ipcMain, nativeImage, net } = require('electron');

const LADO = 64;
const MAXIMO = 6 * 1024 * 1024;
const pedidos = new Map(); // url -> Promise (não baixar a mesma duas vezes)

async function baixar(url) {
  const f = path.join(app.getPath('userData'), 'icones', `${crypto.createHash('sha1').update(url).digest('hex')}.png`);
  try { return `data:image/png;base64,${fs.readFileSync(f).toString('base64')}`; } catch { /* ainda não tem */ }
  const r = await net.fetch(url, { credentials: 'omit', signal: AbortSignal.timeout(20000) });
  if (!r.ok || !/^image\//i.test(r.headers.get('content-type') || '') || Number(r.headers.get('content-length')) > MAXIMO) return null;
  const buf = Buffer.from(await r.arrayBuffer());
  if (buf.length > MAXIMO) return null;
  let img = nativeImage.createFromBuffer(buf);
  if (img.isEmpty()) return null;
  const { width, height } = img.getSize();
  if (Math.max(width, height) > LADO) img = img.resize(width >= height ? { width: LADO, quality: 'best' } : { height: LADO, quality: 'best' });
  const png = img.toPNG();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(f, png);
  return `data:image/png;base64,${png.toString('base64')}`;
}

function iniciar({ ehJanela }) {
  ipcMain.handle('icone:buscar', (e, url) => {
    if (!ehJanela(e) || typeof url !== 'string' || url.length > 500 || !/^https:\/\//i.test(url)) return null;
    if (!pedidos.has(url)) pedidos.set(url, baixar(url).catch(() => { pedidos.delete(url); return null; }));
    return pedidos.get(url);
  });
}

module.exports = { iniciar };
