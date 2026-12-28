'use strict';

// ---------------------------------------------------------------------------
// Ronin Wallet (extensão oficial) nos painéis
//
// Jogos com "Entrar com Ronin Wallet" procuram a extensão da Ronin na página. O Electron carrega a
// extensão, mas não tem algumas funções do Chrome que ela usa para abrir as próprias janelas. Aqui o
// Grindeck abre essas janelas (aprovar conexão, assinar, criar ou importar a carteira).
// O Grindeck não lê, não guarda e não aprova nada: senha, palavras e assinaturas ficam só entre a
// pessoa e a extensão. Só vale para a extensão oficial (o id sai da chave pública dela) e nas contas
// que a pessoa escolher.
// ---------------------------------------------------------------------------

const crypto = require('crypto');
const path = require('path');
const { BrowserWindow, shell, screen } = require('electron');

const ID = 'fnjhmkhhmkbjkkabndcnnogagogbneec';
const ORIGEM = `chrome-extension://${ID}`;
const LOJA = `https://chromewebstore.google.com/detail/${ID}`;
const CHAVE = 'MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEAg50rr88Yv0XryIMv3BDPLIZxCSDPB8EPx4AauKNkFCrxuznmDSp5jJyfC/S1GXQK63ZO9PQXKC26y/OOvua7BsYqNch9ZZ82GTPfV7QLOGdOJAsIHOwQN9oadnlXtheCbmZxrYp8DxP1HBi+/JF4dqE2rJUkT2KU/NqH7ay3grQheFLWDwduvs/lldssYomD3/Aj8uGfZoFDmX4xOqhIFwJ0q01f8weYX4uN59PyOUo/lzu8DdX0bRx3qu7y2rmgsnP9bMMQAxZaSFLT2uSzfIJOp/56EtVRLorgD3dBld23aVdz4qTBXkSoBNXg2sx1JxzJKjnA0pKQ6zGkcIKoTwIDAQAB';
const POPUP = `${ORIGEM}/src/pages/popup/popup.html`;
const PRELOAD = path.join(__dirname, 'ronin-preload.js');

let janela = () => null; // janela principal do Grindeck
let icone = () => undefined;
let nomeDaConta = () => '';
const sessoes = new Map(); // session -> { partition, janelas: Set<BrowserWindow>, carregou }

function iniciar(o) {
  janela = o.janela;
  icone = o.icone || icone;
  nomeDaConta = o.nomeDaConta || nomeDaConta;
}

// Id do Chrome: os 16 primeiros bytes do SHA-256 da chave pública, com as letras de a até p.
const idDaChave = (der) => [...crypto.createHash('sha256').update(der).digest('hex').slice(0, 32)].map((c) => 'abcdefghijklmnop'[parseInt(c, 16)]).join('');

// --- Pacote da loja (.crx v3): confere a assinatura da Ronin antes de instalar -------------------

function varint(b, i) {
  let v = 0; let m = 1; let x;
  do { if (i >= b.length) throw new Error('pacote cortado'); x = b[i++]; v += (x & 127) * m; m *= 128; } while (x & 128);
  return [v, i];
}
// Campos de bytes de uma mensagem protobuf: [[número, Buffer], ...]
function campos(b) {
  const out = [];
  for (let i = 0; i < b.length;) {
    let tag; let n;
    [tag, i] = varint(b, i);
    if ((tag & 7) !== 2) throw new Error('cabeçalho do pacote desconhecido');
    [n, i] = varint(b, i);
    if (i + n > b.length) throw new Error('pacote cortado');
    out.push([Math.floor(tag / 8), b.subarray(i, i + n)]);
    i += n;
  }
  return out;
}

// Devolve true se o pacote foi assinado pela chave dona do id. Qualquer dúvida vira erro.
function conferirPacote(buf, id = ID) {
  if (buf.length < 12 || buf.subarray(0, 4).toString('latin1') !== 'Cr24' || buf.readUInt32LE(4) !== 3) throw new Error('o pacote da Ronin veio num formato inesperado');
  const fim = 12 + buf.readUInt32LE(8);
  if (fim > buf.length) throw new Error('pacote cortado');
  const cab = campos(buf.subarray(12, fim));
  const assinado = (cab.find(([n]) => n === 10000) || [])[1];
  if (!assinado) throw new Error('o pacote da Ronin veio sem assinatura');
  const crxId = (campos(assinado).find(([n]) => n === 1) || [])[1];
  if (!crxId || [...crxId.toString('hex')].map((c) => 'abcdefghijklmnop'[parseInt(c, 16)]).join('') !== id) throw new Error('o pacote baixado não é o da Ronin Wallet');
  const tam = Buffer.alloc(4);
  tam.writeUInt32LE(assinado.length);
  const dados = Buffer.concat([Buffer.from('CRX3 SignedData\0', 'latin1'), tam, assinado, buf.subarray(fim)]);
  for (const [n, prova] of cab) {
    if (n !== 2) continue; // provas RSA
    const p = campos(prova);
    const chave = (p.find(([k]) => k === 1) || [])[1];
    const ass = (p.find(([k]) => k === 2) || [])[1];
    if (!chave || !ass || idDaChave(chave) !== id) continue;
    if (crypto.verify('sha256', dados, crypto.createPublicKey({ key: chave, format: 'der', type: 'spki' }), ass)) return true;
  }
  throw new Error('a assinatura do pacote da Ronin não confere');
}

// --- Janelas da carteira -------------------------------------------------------------------------

const daRonin = (url) => String(url || '').startsWith(`${ORIGEM}/`);
const info = (w, tipo) => {
  const b = w.getBounds();
  return { id: w.id, focused: w.isFocused(), left: b.x, top: b.y, width: b.width, height: b.height, type: tipo, state: 'normal', incognito: false, alwaysOnTop: false };
};
const abaDe = (w) => ({ id: w.webContents.id, windowId: w.id, index: 0, active: true, highlighted: true, pinned: false, incognito: false, url: w.webContents.getURL(), title: w.getTitle() });

function abrirFora(url) { if (/^https:\/\//i.test(String(url || ''))) shell.openExternal(String(url)); }

function abrir(ses, url, { width, height, grande } = {}) {
  const st = sessoes.get(ses);
  if (!st || !daRonin(url)) return null;
  const pai = janela();
  const vivo = pai && !pai.isDestroyed();
  const area = screen.getDisplayMatching(vivo ? pai.getBounds() : { x: 0, y: 0, width: 1, height: 1 }).workArea;
  const lim = (v, min, max, padrao) => Math.round(Math.min(max, Math.max(min, Number(v) || padrao)));
  const w = new BrowserWindow({
    width: lim(width, 320, area.width, grande ? 1100 : 400),
    height: lim(height, 320, area.height, grande ? 800 : 600),
    useContentSize: true,
    parent: vivo && !grande ? pai : undefined,
    title: 'Ronin Wallet',
    icon: icone(),
    autoHideMenuBar: true,
    fullscreenable: false,
    backgroundColor: '#ffffff',
    webPreferences: { session: ses, preload: PRELOAD, sandbox: true, contextIsolation: true, nodeIntegration: false, webviewTag: false, spellcheck: false },
  });
  // O título diz de qual conta é a carteira (a página não troca).
  const nome = nomeDaConta(st.partition);
  w.setTitle(nome ? `Ronin Wallet · ${nome}` : 'Ronin Wallet');
  w.on('page-title-updated', (e) => e.preventDefault());
  st.janelas.add(w);
  w.on('closed', () => st.janelas.delete(w));
  const wc = w.webContents;
  wc.ipc.handle('ronin:api', (e, op, args) => {
    if (!e.senderFrame || !daRonin(e.senderFrame.url)) throw new Error('negado');
    return api(ses, w, op, args);
  });
  // Só páginas da própria carteira ficam aqui dentro; site de fora abre no navegador da pessoa.
  wc.setWindowOpenHandler(({ url: u }) => { if (daRonin(u)) abrir(ses, u, { grande: true }); else abrirFora(u); return { action: 'deny' }; });
  wc.on('will-navigate', (e) => { if (!daRonin(e.url)) { e.preventDefault(); abrirFora(e.url); } });
  wc.on('will-attach-webview', (e) => e.preventDefault());
  w.loadURL(url).catch(() => {});
  return w;
}

// Pedidos da extensão. "origem" é a janela da carteira que pediu, ou null se foi o processo de fundo.
function api(ses, origem, op, args) {
  const st = sessoes.get(ses);
  const [a, b] = Array.isArray(args) ? args : [];
  if (!st) return null;
  const minhas = () => [...st.janelas].filter((w) => !w.isDestroyed());
  const minha = (id) => minhas().find((w) => w.id === id);
  const atual = () => {
    if (origem && !origem.isDestroyed()) return info(origem, 'popup');
    const p = janela();
    return p && !p.isDestroyed() ? info(p, 'normal') : { id: -1, focused: false, left: 0, top: 0, width: 1200, height: 800, type: 'normal' };
  };
  switch (op) {
    case 'janela.atual': return atual();
    case 'janela.todas': return minhas().map((w) => info(w, 'popup'));
    case 'janela.ver': { const w = minha(a); return w ? info(w, 'popup') : atual(); }
    case 'janela.criar': {
      const o = a || {};
      const url = new URL(String(Array.isArray(o.url) ? o.url[0] : o.url || ''), `${ORIGEM}/`).href;
      if (!daRonin(url)) { abrirFora(url); return null; }
      const w = abrir(ses, url, { width: o.width, height: o.height });
      return w ? { ...info(w, 'popup'), tabs: [abaDe(w)] } : null;
    }
    case 'janela.mudar': {
      const w = minha(a);
      if (!w) return atual();
      if (b && b.focused) { if (w.isMinimized()) w.restore(); w.show(); w.focus(); }
      return info(w, 'popup');
    }
    case 'janela.fechar': { const w = minha(a); if (w) w.close(); return null; }
    case 'aba.criar': {
      const u = a && a.url ? String(a.url) : '';
      if (!u) return null;
      const url = new URL(u, `${ORIGEM}/`).href;
      if (!daRonin(url)) { abrirFora(url); return null; }
      // Ao carregar, a extensão abre sozinha a tela de boas-vindas: sem alguém pedir, não aparece.
      if (!origem && Date.now() - st.carregou < 15000) return null;
      const w = abrir(ses, url, { grande: true });
      return w ? abaDe(w) : null;
    }
    case 'aba.fechar': { const ids = [].concat(a); for (const w of minhas()) if (ids.includes(w.webContents.id)) w.close(); return null; }
    case 'aba.atual': return origem && !origem.isDestroyed() ? abaDe(origem) : null;
    case 'aba.janelas': {
      const p = janela();
      const geral = p && !p.isDestroyed() ? p.id : -1;
      return [].concat(a || []).slice(0, 500).map((id) => { const w = minhas().find((x) => x.webContents.id === id); return w ? w.id : geral; });
    }
    case 'lateral.modo': return { openPanelOnActionClick: false };
    case 'lateral.nada': return null;
    case 'pronta': if (!origem) st.avisar(); return null;
    default: throw new Error('não disponível no Grindeck');
  }
}

// --- Ligação com a sessão da conta ---------------------------------------------------------------

// Antes de carregar a extensão numa conta: deixa as funções que faltam prontas para ela.
function preparar(ses, partition) {
  let st = sessoes.get(ses);
  const nova = !st;
  if (nova) { st = { partition, janelas: new Set() }; sessoes.set(ses, st); }
  st.carregou = Date.now();
  st.pronta = new Promise((ok) => { st.avisar = ok; });
  if (!nova) return;
  ses.registerPreloadScript({ type: 'service-worker', id: 'grindeck-ronin', filePath: PRELOAD });
  ses.serviceWorkers.on('running-status-changed', ({ versionId, runningStatus }) => {
    if (runningStatus !== 'starting') return;
    const sw = ses.serviceWorkers.getWorkerFromVersionID(versionId);
    if (!sw || !daRonin(sw.scope)) return; // os jogos também têm service worker: esses não ganham nada
    try { sw.ipc.removeHandler('ronin:api'); } catch { /* ainda não tinha */ }
    sw.ipc.handle('ronin:api', (_e, op, args) => api(ses, null, op, args));
  });
}

// Depois de carregar: espera a extensão registrar o script dela (senão o jogo abre antes e diz que não
// achou a carteira). Se demorar demais, segue assim mesmo.
function esperarPronta(ses, limite = 6000) {
  const st = sessoes.get(ses);
  return st ? Promise.race([st.pronta, new Promise((r) => setTimeout(r, limite))]) : Promise.resolve();
}

// Desligou da conta: fecha as janelas da carteira dela.
function soltar(ses) {
  const st = sessoes.get(ses);
  if (st) for (const w of [...st.janelas]) if (!w.isDestroyed()) w.destroy();
}

// Botão "Abrir carteira".
function abrirCarteira(ses) {
  const st = sessoes.get(ses);
  if (!st) return false;
  const ja = [...st.janelas].find((w) => !w.isDestroyed());
  if (ja) { ja.show(); ja.focus(); return true; }
  return !!abrir(ses, POPUP);
}

module.exports = { ID, CHAVE, LOJA, iniciar, idDaChave, conferirPacote, preparar, esperarPronta, soltar, abrirCarteira, _teste: { sessoes, abrir, api } };
