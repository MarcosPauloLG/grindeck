'use strict';

// Entrar com o Google pelo navegador da pessoa (o padrão do Windows), em vez da janela do
// Grindeck. O jogo entrega o login para a janela que pediu; por isso, abrir só o navegador
// não bastaria. O que acontece aqui:
//   1) o clique em "entrar com o Google" no painel abre o jogo no navegador, com o perfil
//      daquela conta (o mesmo da votação). É uma janela comum: o app não controla nada nela;
//   2) quando o login do jogo aparece no perfil, a janela é fechada;
//   3) com ela fechada, o app lê SÓ a ficha de login daquele jogo, põe no painel e apaga a
//      do navegador (o jogo costuma aceitar a conta em um lugar por vez).
// Nada do Google (senha, e-mail, cookies) é lido. A ficha passa só pela memória: não vai
// para arquivo, registro nem rede.

const fs = require('fs');
const path = require('path');
const { spawn, execFile } = require('child_process');
const { app, BrowserWindow, ipcMain, session } = require('electron');
const votelogin = require('./votelogin');

// Jogos em que isso já foi conferido. "parada" é um endereço do próprio jogo que não roda o
// jogo: dali dá para ler e gravar a ficha sem abrir a conta em dois lugares.
const RECEITAS = {
  valoridle: { parada: '/favicon.png' }, // Firebase (login do Google do próprio Firebase)
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const andando = new Map(); // id da conta -> { cancelado, filho }
const porAqui = new Map(); // id da conta -> até quando a janela do Grindeck vale
const esconder = new Set(); // id do webContents cuja próxima janela do Google é descartada
let opc = { painelDe: () => null, janela: () => null, ehJanela: () => false, tamanho: () => null };
let achar = () => votelogin.findChromium();

// A janela que o jogo quer abrir é a do login com o Google?
function ehGoogle(url, origem) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (u.hostname === 'accounts.google.com') return true;
  return u.pathname === '/__/auth/handler' && u.searchParams.get('providerId') === 'google.com'
    && (u.origin === origem || u.hostname.endsWith('.firebaseapp.com'));
}

function quer(contents, url) {
  const p = opc.painelDe(contents);
  if (!p || !RECEITAS[p.gameId]) return false;
  let origem;
  try { origem = new URL(p.url).origin; } catch { return false; }
  if (!ehGoogle(url, origem)) return false;
  if ((porAqui.get(p.id) || 0) > Date.now()) return false;
  if (andando.has(p.id)) { esconder.add(contents.id); return true; }
  const b = achar();
  if (!b) return false; // sem navegador que sirva: segue pela janela do Grindeck
  esconder.add(contents.id);
  entrar(p, b, origem).catch(() => {});
  return true;
}

// A janela do Google que o jogo abriu some na hora: para o jogo, a pessoa fechou.
function vigiar(contents) {
  contents.on('did-create-window', (w) => {
    if (!esconder.delete(contents.id)) return;
    setImmediate(() => { if (!w.isDestroyed()) w.destroy(); });
  });
}

function avisar(p, estado, extra = {}) {
  const w = opc.janela();
  if (w && !w.isDestroyed()) w.webContents.send('loginfora:estado', { painel: p.id, estado, ...extra });
}

// ---------------------------------------------------------------------------
// Perceber que o login terminou: o navegador grava a ficha no arquivo do jogo.
// ---------------------------------------------------------------------------

function pastaDoJogo(dir, origem) {
  const u = new URL(origem);
  return path.join(dir, 'Default', 'IndexedDB', `${u.protocol.slice(0, -1)}_${u.hostname}_${u.port || 0}.indexeddb.leveldb`);
}
function registros(pasta) {
  try { return fs.readdirSync(pasta).filter((f) => f.endsWith('.log')).map((f) => path.join(pasta, f)); } catch { return []; }
}
const tamanhoDe = (f) => { try { return fs.statSync(f).size; } catch { return 0; } };
function temFichaNova(pasta, antes) {
  return registros(pasta).some((f) => {
    try {
      const b = fs.readFileSync(f);
      return b.indexOf('stsTokenManager', Math.min(antes.get(f) || 0, b.length), 'latin1') >= 0;
    } catch { return false; }
  });
}

// Fecha como a pessoa fecharia (o navegador salva tudo antes de sair). Nunca força.
function fecharJanela(filho) {
  if (filho && filho.exitCode === null) execFile('taskkill.exe', ['/PID', String(filho.pid)], { windowsHide: true }, () => {});
}

// ---------------------------------------------------------------------------
// Ler e apagar a ficha, com a janela já fechada
// ---------------------------------------------------------------------------

const ABRIR = `const db = await new Promise((ok, no) => { const r = indexedDB.open('firebaseLocalStorageDb', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('firebaseLocalStorage', { keyPath: 'fbase_key' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
  const fazer = (modo, f) => new Promise((ok, no) => { const t = db.transaction('firebaseLocalStorage', modo); let r; const q = f(t.objectStore('firebaseLocalStorage')); if (q) q.onsuccess = () => { r = q.result; }; t.oncomplete = () => ok(r); t.onerror = () => no(t.error); });`;
const LER = `(async () => { ${ABRIR}
  const l = await fazer('readonly', (s) => s.getAll()); db.close();
  return JSON.stringify({ origem: location.origin, itens: l.filter((x) => String(x.fbase_key).startsWith('firebase:authUser:')) }); })()`;
const APAGAR = `(async () => { ${ABRIR}
  const l = await fazer('readonly', (s) => s.getAllKeys());
  await fazer('readwrite', (s) => { for (const k of l) if (String(k).startsWith('firebase:authUser:')) s.delete(k); }); db.close(); return true; })()`;
const GRAVAR = (itens) => `(async () => { const itens = ${JSON.stringify(itens)}; ${ABRIR}
  await fazer('readwrite', (s) => { for (const i of itens) s.put(i); }); db.close(); return itens.length; })()`;

// Abre o perfil escondido numa página parada do jogo e entrega um "avaliar(js)".
async function comPagina(exe, dir, url, usar) {
  const c = spawn(exe, [`--user-data-dir=${dir}`, '--headless=new', '--remote-debugging-pipe', '--no-first-run', '--no-default-browser-check', '--disable-background-mode', 'about:blank'],
    { stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe'], windowsHide: true });
  const saiu = new Promise((r) => { c.on('exit', r); c.on('error', r); });
  const espera = new Map();
  let seq = 0;
  let resto = Buffer.alloc(0);
  c.stdio[3].on('error', () => {});
  c.stdio[4].on('error', () => {});
  c.stdio[4].on('data', (d) => {
    resto = Buffer.concat([resto, d]);
    let i;
    while ((i = resto.indexOf(0)) >= 0) {
      let m = null;
      try { m = JSON.parse(resto.subarray(0, i).toString('utf8')); } catch { /* segue */ }
      resto = resto.subarray(i + 1);
      const e = m && espera.get(m.id);
      if (!e) continue;
      espera.delete(m.id);
      if (m.error) e.no(new Error(m.error.message)); else e.ok(m.result);
    }
  });
  const cmd = (method, params = {}, sessionId) => new Promise((ok, no) => {
    const id = ++seq;
    const t = setTimeout(() => { espera.delete(id); no(new Error('o navegador não respondeu')); }, 20000);
    espera.set(id, { ok: (r) => { clearTimeout(t); ok(r); }, no: (x) => { clearTimeout(t); no(x); } });
    c.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
  });
  try {
    const { targetId } = await cmd('Target.createTarget', { url });
    const { sessionId } = await cmd('Target.attachToTarget', { targetId, flatten: true });
    const avaliar = async (expression) => {
      const r = await cmd('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true }, sessionId);
      if (r.exceptionDetails) throw new Error('a página do jogo não deixou ler o login');
      return r.result.value;
    };
    const origem = new URL(url).origin;
    for (let i = 0; i < 40 && (await avaliar('location.origin + document.readyState')) !== `${origem}complete`; i++) await sleep(250);
    return await usar(avaliar);
  } finally {
    await Promise.race([cmd('Browser.close').catch(() => {}), saiu]);
    await Promise.race([saiu, sleep(8000)]);
    if (c.exitCode === null) c.kill(); // só este processo escondido, que o app abriu
  }
}

async function gravarNoPainel(partition, parada, itens) {
  const w = new BrowserWindow({ show: false, webPreferences: { session: session.fromPartition(partition) } });
  try {
    await w.loadURL(parada);
    if (new URL(w.webContents.getURL()).origin !== new URL(parada).origin) throw new Error('endereço diferente');
    return await w.webContents.executeJavaScript(GRAVAR(itens));
  } finally { if (!w.isDestroyed()) w.destroy(); }
}

// ---------------------------------------------------------------------------

async function entrar(p, b, origem) {
  const vez = { cancelado: false, filho: null };
  andando.set(p.id, vez);
  const nome = b.name;
  const parada = origem + RECEITAS[p.gameId].parada;
  try {
    const dir = votelogin.perfilDaConta(app.getPath('userData'), p.name, p.id, b);
    // O perfil já está aberto (ex.: janela da votação): uma segunda não abriria direito.
    if (fs.existsSync(path.join(dir, 'lockfile'))) { avisar(p, 'ocupado', { navegador: nome }); return; }
    const pasta = pastaDoJogo(dir, origem);
    const antes = new Map(registros(pasta).map((f) => [f, tamanhoDe(f)]));
    const t = opc.tamanho();
    const args = [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-background-mode'];
    if (t) args.push(`--window-size=${t.width},${t.height}`, `--window-position=${t.x},${t.y}`);
    votelogin.forgetPlacement(dir);
    const filho = spawn(b.path, [...args, `--app=${p.url}`], { detached: true, stdio: 'ignore', windowsHide: false });
    filho.unref();
    vez.filho = filho;
    let fechou = false;
    let falhou = false;
    const fim = new Promise((r) => { filho.on('exit', () => { fechou = true; r(); }); filho.on('error', () => { falhou = true; fechou = true; r(); }); });
    avisar(p, 'abriu', { navegador: nome });
    let entrou = false;
    while (!fechou && !vez.cancelado) {
      await Promise.race([fim, sleep(700)]);
      if (!entrou && temFichaNova(pasta, antes)) {
        entrou = true;
        avisar(p, 'trazendo', { navegador: nome });
        await sleep(1500); // o navegador termina de gravar
        fecharJanela(filho);
        await Promise.race([fim, sleep(10000)]);
        if (!fechou) avisar(p, 'feche', { navegador: nome });
      }
    }
    if (falhou) throw new Error('o navegador não abriu');
    if (vez.cancelado) { fecharJanela(filho); return; }
    avisar(p, 'trazendo', { navegador: nome });
    await sleep(700);
    const ok = await comPagina(b.path, dir, parada, async (avaliar) => {
      const f = JSON.parse(await avaliar(LER));
      if (f.origem !== origem || !f.itens.length) return false;
      if (vez.cancelado) return false;
      await gravarNoPainel(p.partition, parada, f.itens);
      await avaliar(APAGAR).catch(() => {});
      return true;
    });
    if (!vez.cancelado) avisar(p, ok ? 'pronto' : 'sem-login', { navegador: nome });
  } catch (err) {
    porAqui.set(p.id, Date.now() + 5 * 60000);
    avisar(p, 'falhou', { navegador: nome, porque: err.message });
  } finally { andando.delete(p.id); }
}

function iniciar(opcoes) {
  opc = { ...opc, ...opcoes };
  // "Entrar por aqui mesmo": fecha a janela do navegador e, nos próximos minutos, o clique
  // no Google abre a janela do Grindeck, como antes.
  ipcMain.handle('loginfora:cancelar', (e, id) => {
    if (!opc.ehJanela(e) || typeof id !== 'string') return false;
    porAqui.set(id, Date.now() + 5 * 60000);
    const vez = andando.get(id);
    if (vez) { vez.cancelado = true; fecharJanela(vez.filho); }
    return true;
  });
}

module.exports = { iniciar, quer, vigiar, RECEITAS, _teste: { ehGoogle, navegador: (b) => { achar = () => b; }, andando, ler: (exe, dir, url) => comPagina(exe, dir, url, async (av) => JSON.parse(await av(LER))) } };
