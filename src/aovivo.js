'use strict';
// Controle ao vivo pelo celular (etapa 2).
// A conta sai do painel e abre numa janela invisível própria (mesma sessão de login),
// que desenha mesmo com o Grindeck escondido. Uma janela de transmissão (aovivo.html)
// captura essa janela e manda o vídeo por WebRTC; os toques voltam pelo canal de dados
// do WebRTC (ou pelo canal cifrado do celular no modo reserva) e viram eventos com
// sendInputEvent, sem mexer no mouse do PC. Só a lista fechada de eventos é aceita.
const os = require('os');
const path = require('path');
const { BrowserWindow, ipcMain } = require('electron');

const OCIOSO = 35 * 1000; // sem notícia do celular por 35s: fecha e devolve a conta
const TECLAS = new Set(['Backspace', 'Enter', 'Tab', 'Escape', 'Delete', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'PageUp', 'PageDown', 'Space']);

let opcoes = null; // { pedirTela, getConfig, navtrava }
let tx = null; // janela de transmissão
let txPronta = null;
const vivas = new Map(); // conta -> { w, dev, largura, altura, visto, conectado }
const esperas = new Map(); // id -> resolve
let seq = 0;

function ipsDoPc() {
  const l = [];
  for (const ifs of Object.values(os.networkInterfaces())) for (const i of ifs || []) if (i.family === 'IPv4' && !i.internal && !/^169\.254\./.test(i.address)) l.push(i.address);
  return l.slice(0, 6);
}

function garantirTx() {
  if (tx && !tx.isDestroyed()) return txPronta;
  tx = new BrowserWindow({
    show: false, width: 320, height: 240,
    webPreferences: { preload: path.join(__dirname, 'aovivo-preload.js'), contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false },
  });
  tx.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  tx.webContents.on('will-navigate', (e) => e.preventDefault());
  txPronta = tx.loadFile(path.join(__dirname, 'aovivo.html'));
  tx.on('closed', () => { tx = null; txPronta = null; });
  return txPronta;
}

function pedirTx(canal, dados, ms) {
  const id = ++seq;
  return new Promise((resolve) => {
    const t = setTimeout(() => { esperas.delete(id); resolve({ erro: 'tempo' }); }, ms || 15000);
    esperas.set(id, (r) => { clearTimeout(t); resolve(r || { erro: 'vazio' }); });
    tx.webContents.send(canal, { id, ...dados });
  });
}

const deTx = (e) => tx && !tx.isDestroyed() && e.sender === tx.webContents;

// ------------------------------------------------------------------ abrir / fechar
async function abrir(dev, conta, largura, altura) {
  const atual = vivas.get(conta);
  if (atual && atual.dev !== dev) return { erro: 'ocupada' };
  if (atual) { atual.visto = Date.now(); return { ok: true, largura: atual.largura, altura: atual.altura }; }
  if (vivas.size >= 2) return { erro: 'muitas' };
  const W = Math.max(480, Math.min(1920, Math.round(Number(largura) || 1280)));
  const H = Math.max(270, Math.min(1080, Math.round(Number(altura) || 720)));
  const cfg = opcoes.getConfig();
  const p = (cfg.panels || []).find((x) => x.id === conta);
  if (!p) return { erro: 'conta' };
  const r = await opcoes.pedirTela('aovivo-sair', { conta });
  if (!r || r.erro) return { erro: (r && r.erro) || 'tela' };
  const url = typeof r.url === 'string' && /^https?:\/\//i.test(r.url) ? r.url : p.url;

  const w = new BrowserWindow({
    show: false, width: W, height: H, useContentSize: true,
    webPreferences: {
      partition: p.partition, preload: path.join(__dirname, 'game-preload.js'),
      contextIsolation: true, sandbox: true, nodeIntegration: false, backgroundThrottling: false,
    },
  });
  w.setContentSize(W, H);
  w.webContents.setAudioMuted(true);
  w.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  if (opcoes.navtrava) opcoes.navtrava.vigiar(w.webContents, p);
  vivas.set(conta, { w, dev, largura: W, altura: H, visto: Date.now(), conectado: false });
  w.on('closed', () => { if (vivas.get(conta) && vivas.get(conta).w === w) fechar(conta, 'janela'); });
  w.webContents.on('did-finish-load', () => { try { w.webContents.setZoomFactor(Number(r.zoom) || 1); } catch { /* segue */ } });
  // A captura só começa depois que a página desenhou algo: espera carregar (até 12s).
  const carregou = w.loadURL(url).catch(() => {});
  await Promise.race([carregou, new Promise((r) => setTimeout(r, 12000))]);
  await garantirTx();
  let c = null;
  for (let tentativa = 0; tentativa < 3; tentativa++) {
    if (w.isDestroyed() || !vivas.has(conta)) return { erro: 'captura' };
    if (tentativa) w.webContents.invalidate();
    const id = w.webContents.getMediaSourceId(tx.webContents);
    c = await pedirTx('tx:capturar', { conta, fonte: id, largura: W, altura: H }, 12000);
    if (c.ok) break;
    await new Promise((r) => setTimeout(r, 800));
  }
  if (!c || !c.ok) { console.warn('[aovivo] captura falhou:', c && c.erro); fechar(conta, 'captura'); return { erro: 'captura' }; }
  return { ok: true, largura: W, altura: H };
}

// Servidores de conexão que o celular pegou na ponte da nuvem (STUN/TURN). Só o formato esperado.
function iceValido(lista) {
  if (!Array.isArray(lista) || lista.length > 6) return [];
  const ok = [];
  for (const s of lista) {
    if (!s || typeof s !== 'object') continue;
    const urls = (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => typeof u === 'string' && u.length < 200 && /^(stun|turns?):[\w.-]+(:\d+)?(\?transport=(udp|tcp))?$/i.test(u)).slice(0, 8);
    if (!urls.length) continue;
    const item = { urls };
    if (typeof s.username === 'string' && s.username.length < 600) item.username = s.username;
    if (typeof s.credential === 'string' && s.credential.length < 600) item.credential = s.credential;
    ok.push(item);
  }
  return ok;
}

async function oferta(dev, conta, sdp, extra = {}) {
  const v = vivas.get(conta);
  if (!v || v.dev !== dev) return { erro: 'fechada' };
  if (typeof sdp !== 'string' || sdp.length > 16000) return { erro: 'sdp' };
  v.visto = Date.now();
  const r = await pedirTx('tx:oferta', { conta, sdp, ips: ipsDoPc(), ice: iceValido(extra.ice), nuvem: !!extra.nuvem }, 20000);
  return r.sdp ? { sdp: r.sdp } : { erro: r.erro || 'webrtc' };
}

async function quadro(dev, conta) {
  const v = vivas.get(conta);
  if (!v || v.dev !== dev) return { erro: 'fechada' };
  v.visto = Date.now();
  const r = await pedirTx('tx:quadro', { conta }, 5000);
  return r.img ? { img: r.img, largura: v.largura, altura: v.altura } : { erro: r.erro || 'quadro' };
}

function ping(dev, conta) {
  const v = vivas.get(conta);
  if (!v || v.dev !== dev) return { erro: 'fechada' };
  v.visto = Date.now();
  return { ok: true, conectado: v.conectado };
}

function fechar(conta, motivo) {
  const v = vivas.get(conta);
  if (!v) return { ok: true };
  vivas.delete(conta);
  try { if (tx && !tx.isDestroyed()) tx.webContents.send('tx:parar', { conta }); } catch { /* segue */ }
  try { if (!v.w.isDestroyed()) v.w.destroy(); } catch { /* segue */ }
  opcoes.pedirTela('aovivo-voltar', { conta, motivo }).catch(() => {});
  if (!vivas.size && tx && !tx.isDestroyed()) { tx.destroy(); tx = null; txPronta = null; }
  return { ok: true };
}
function fecharDoCelular(dev, conta) {
  const v = vivas.get(conta);
  if (!v || v.dev !== dev) return { ok: true };
  return fechar(conta, 'celular');
}
function fecharDoDispositivo(dev) { for (const [conta, v] of [...vivas]) if (v.dev === dev) fechar(conta, 'removido'); }
function fecharPeloPc(conta) { return fechar(conta, 'pc'); }
function fecharTodas() { for (const conta of [...vivas.keys()]) fechar(conta, 'saindo'); }

// ------------------------------------------------------------------ toques (lista fechada)
function numero(x, max) { const n = Number(x); return Number.isFinite(n) ? Math.max(0, Math.min(max, Math.round(n))) : null; }
function entrada(conta, ev) {
  const v = vivas.get(conta);
  if (!v || v.w.isDestroyed() || !ev || typeof ev !== 'object') return false;
  v.visto = Date.now();
  const wc = v.w.webContents;
  const x = numero(ev.x, v.largura);
  const y = numero(ev.y, v.altura);
  switch (ev.k) {
    case 'd': case 'u': case 'm':
      if (x === null || y === null) return false;
      if (ev.k === 'd') v.apertado = true;
      if (ev.k === 'u') v.apertado = false;
      // Arrastar: o movimento avisa que o botão continua apertado.
      wc.sendInputEvent({ type: ev.k === 'd' ? 'mouseDown' : ev.k === 'u' ? 'mouseUp' : 'mouseMove', x, y, button: 'left', clickCount: 1, modifiers: ev.k === 'm' && v.apertado ? ['leftButtonDown'] : [] });
      return true;
    case 'w': {
      const dy = Math.max(-2000, Math.min(2000, Number(ev.dy) || 0));
      if (x === null || y === null || !dy) return false;
      wc.sendInputEvent({ type: 'mouseWheel', x, y, deltaX: 0, deltaY: -dy, canScroll: true });
      return true;
    }
    case 'c':
      if (typeof ev.ch !== 'string' || !ev.ch.length || [...ev.ch].length !== 1 || /[\u0000-\u001f\u007f]/.test(ev.ch)) return false;
      wc.sendInputEvent({ type: 'keyDown', keyCode: ev.ch });
      wc.sendInputEvent({ type: 'char', keyCode: ev.ch });
      wc.sendInputEvent({ type: 'keyUp', keyCode: ev.ch });
      return true;
    case 't':
      if (!TECLAS.has(ev.tecla)) return false;
      wc.sendInputEvent({ type: 'keyDown', keyCode: ev.tecla });
      if (ev.tecla === 'Enter' || ev.tecla === 'Tab' || ev.tecla === 'Space') wc.sendInputEvent({ type: 'char', keyCode: ev.tecla === 'Enter' ? '\r' : ev.tecla === 'Tab' ? '\t' : ' ' });
      wc.sendInputEvent({ type: 'keyUp', keyCode: ev.tecla });
      return true;
    default: return false;
  }
}
function entradaDoCelular(dev, conta, ev) {
  const v = vivas.get(conta);
  if (!v || v.dev !== dev) return { erro: 'fechada' };
  return entrada(conta, ev) ? { ok: true } : { erro: 'evento' };
}

function aoVivo() { return [...vivas.keys()]; }

function iniciar(o) {
  opcoes = o;
  ipcMain.on('tx:resposta', (e, { id, dados } = {}) => {
    if (!deTx(e)) return;
    const f = esperas.get(id);
    if (f) { esperas.delete(id); f(dados && typeof dados === 'object' ? dados : null); }
  });
  ipcMain.on('tx:uso', (e, { bytes } = {}) => { if (deTx(e) && Number.isFinite(bytes) && bytes > 0 && bytes < 20e9) require('./nuvem').uso(bytes); });
  ipcMain.on('tx:entrada', (e, { conta, ev } = {}) => { if (deTx(e)) entrada(conta, ev); });
  ipcMain.on('tx:estado', (e, { conta, estado } = {}) => {
    if (!deTx(e)) return;
    const v = vivas.get(conta);
    if (v) v.conectado = estado === 'connected';
  });
  setInterval(() => {
    const agora = Date.now();
    for (const [conta, v] of [...vivas]) if (agora - v.visto > OCIOSO) fechar(conta, 'sem-sinal');
  }, 5000).unref();
}

module.exports = { iniciar, abrir, oferta, quadro, ping, entradaDoCelular, fecharDoCelular, fecharDoDispositivo, fecharPeloPc, fecharTodas, aoVivo };
