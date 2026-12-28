'use strict';

// ---------------------------------------------------------------------------
// Extensões do Chrome nos painéis
//
// A extensão fica guardada em <pasta de dados>/extensions/<id>_<versão> (vai
// junto quando a pasta "dados" é levada a outro PC) e é carregada em todas as
// contas. Dá para instalar pelo link da Chrome Web Store (o app baixa o
// pacote oficial da Google) ou escolhendo a pasta de uma extensão descompactada.
// Funcionam as extensões que mexem nas páginas (content scripts), como a
// "/hunt for PokeIdle". Janelinhas de botão da barra (popup) não aparecem.
// ---------------------------------------------------------------------------

const { app, net } = require('electron');
const fs = require('fs');
const path = require('path');
const { execFile } = require('child_process');
const ronin = require('./ronin');

let cfg = () => ({});
let saveSoon = () => {};
let sessionFor = () => null;
// partição -> Map(chave da extensão -> id que o Electron deu ao carregar)
const loaded = new Map();

const root = () => path.join(app.getPath('userData'), 'extensions');
const list = () => (Array.isArray(cfg().extensions) ? cfg().extensions : []);
const dirOf = (x) => path.join(root(), x.folder);
const extApi = (ses) => ses.extensions || ses;
// Normal: ligada em todas as contas, menos as de "off". Com "so" (carteira): só nas contas dessa lista.
const ligadaEm = (x, partition) => (Array.isArray(x.so) ? x.so.includes(partition) : !(x.off || []).includes(partition));

function init({ getConfig, save, fromPartition }) {
  cfg = getConfig;
  saveSoon = save;
  sessionFor = fromPartition;
}

// Nome da extensão (pode vir traduzido: "__MSG_nome__").
function readManifest(dir) {
  const m = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8'));
  let name = String(m.name || 'Extensão');
  const msg = name.match(/^__MSG_(.+)__$/);
  if (msg) {
    for (const loc of ['pt_BR', 'pt', m.default_locale, 'en'].filter(Boolean)) {
      try {
        const t = JSON.parse(fs.readFileSync(path.join(dir, '_locales', loc, 'messages.json'), 'utf8'));
        const hit = Object.entries(t).find(([k]) => k.toLowerCase() === msg[1].toLowerCase());
        if (hit) { name = hit[1].message; break; }
      } catch { /* próxima língua */ }
    }
  }
  return { name, version: String(m.version || ''), mv: m.manifest_version };
}

async function loadInto(partition) {
  const ses = sessionFor(partition);
  if (!ses) return;
  const done = loaded.get(partition) || new Map();
  loaded.set(partition, done);
  for (const x of list()) {
    if (!x.on || done.has(x.key) || !ligadaEm(x, partition)) continue;
    try {
      if (x.key === ronin.ID) ronin.preparar(ses, partition);
      const e = await extApi(ses).loadExtension(dirOf(x), { allowFileAccess: false });
      if (x.key === ronin.ID && e.id !== ronin.ID) { extApi(ses).removeExtension(e.id); throw new Error('não é a Ronin Wallet oficial'); }
      if (x.key === ronin.ID) await ronin.esperarPronta(ses);
      done.set(x.key, e.id);
      delete x.error;
    } catch (err) {
      x.error = String(err.message || err).slice(0, 200);
    }
  }
}

async function loadAll(partitions) {
  for (const p of partitions) await loadInto(p);
}

function unloadEverywhere(key) {
  for (const [partition, done] of loaded) {
    const id = done.get(key);
    if (!id) continue;
    if (key === ronin.ID) ronin.soltar(sessionFor(partition));
    try { extApi(sessionFor(partition)).removeExtension(id); } catch { /* já saiu */ }
    done.delete(key);
  }
}

// Guarda a extensão (já descompactada em "src") na pasta do app e registra.
function register(src, key, from) {
  const info = readManifest(src);
  const folder = `${key}_${info.version || 'x'}`.replace(/[^\w.-]/g, '_');
  const dest = path.join(root(), folder);
  const old = list().find((x) => x.key === key);
  if (old) {
    unloadEverywhere(key);
    if (old.folder !== folder) fs.rmSync(dirOf(old), { recursive: true, force: true });
  }
  if (path.resolve(src) !== path.resolve(dest)) {
    fs.rmSync(dest, { recursive: true, force: true });
    fs.mkdirSync(root(), { recursive: true });
    fs.cpSync(src, dest, { recursive: true });
  }
  const entry = { key, name: info.name, version: info.version, folder, on: true, from };
  if (key === ronin.ID) {
    // Com a chave no manifesto o id é sempre o oficial, e a carteira continua lá ao atualizar ou mudar a pasta de lugar.
    const arq = path.join(dest, 'manifest.json');
    const m = JSON.parse(fs.readFileSync(arq, 'utf8'));
    if (m.key !== ronin.CHAVE) fs.writeFileSync(arq, JSON.stringify({ ...m, key: ronin.CHAVE }, null, 2));
    entry.so = old && Array.isArray(old.so) ? old.so : []; // carteira: começa desligada, a pessoa escolhe a conta
  }
  const all = list().filter((x) => x.key !== key);
  all.push(entry);
  cfg().extensions = all;
  saveSoon();
  return entry;
}

// Extensão de uma pasta escolhida pelo usuário (com manifest.json).
function addFolder(dir) {
  if (!fs.existsSync(path.join(dir, 'manifest.json'))) throw new Error('Essa pasta não tem manifest.json (escolha a pasta da extensão descompactada).');
  const daRonin = JSON.parse(fs.readFileSync(path.join(dir, 'manifest.json'), 'utf8')).key === ronin.CHAVE;
  const key = daRonin ? ronin.ID : `pasta-${path.basename(dir).replace(/_[\d.]+$/, '')}`.toLowerCase();
  return register(dir, key, 'pasta');
}

function unzip(zip, dest) {
  const q = (s) => `'${String(s).replace(/'/g, "''")}'`;
  return new Promise((resolve, reject) => {
    execFile('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', `Expand-Archive -LiteralPath ${q(zip)} -DestinationPath ${q(dest)} -Force`],
      { windowsHide: true, timeout: 120000 }, (err) => (err ? reject(err) : resolve()));
  });
}

// Pacote .crx -> zip (tira o cabeçalho de assinatura).
function crxToZip(buf) {
  if (buf.slice(0, 2).toString() === 'PK') return buf;
  if (buf.slice(0, 4).toString() !== 'Cr24') throw new Error('o arquivo baixado não é uma extensão');
  const ver = buf.readUInt32LE(4);
  if (ver === 3) return buf.slice(12 + buf.readUInt32LE(8));
  if (ver === 2) return buf.slice(16 + buf.readUInt32LE(8) + buf.readUInt32LE(12));
  throw new Error(`formato de extensão desconhecido (${ver})`);
}

// Link da Chrome Web Store (ou só o id de 32 letras).
async function addFromStore(input) {
  const m = String(input || '').match(/\b([a-p]{32})\b/);
  if (!m) throw new Error('Cole o link da extensão na Chrome Web Store (chromewebstore.google.com/detail/...).');
  const id = m[1];
  const url = `https://clients2.google.com/service/update2/crx?response=redirect&prodversion=${process.versions.chrome}&acceptformat=crx2,crx3&x=id%3D${id}%26uc`;
  const res = await net.fetch(url);
  if (!res.ok) throw new Error(`a Chrome Web Store respondeu ${res.status}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length < 100) throw new Error('a Chrome Web Store não entregou a extensão (confira o link)');
  if (id === ronin.ID) ronin.conferirPacote(buf);
  const tmp = path.join(app.getPath('temp'), `multiidle-ext-${id}-${Date.now()}`);
  fs.mkdirSync(tmp, { recursive: true });
  try {
    const zip = path.join(tmp, 'ext.zip');
    fs.writeFileSync(zip, crxToZip(buf));
    const out = path.join(tmp, 'ext');
    await unzip(zip, out);
    return register(out, id, 'loja');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}

function remove(key) {
  const x = list().find((e) => e.key === key);
  if (!x) return;
  unloadEverywhere(key);
  fs.rmSync(dirOf(x), { recursive: true, force: true });
  cfg().extensions = list().filter((e) => e.key !== key);
  saveSoon();
}

async function setOn(key, on, partitions) {
  const x = list().find((e) => e.key === key);
  if (!x) return;
  x.on = !!on;
  saveSoon();
  if (!x.on) unloadEverywhere(key);
  else await loadAll(partitions);
}

// Liga/desliga numa conta só (as outras continuam como estão).
async function setOnFor(key, partition, on) {
  const x = list().find((e) => e.key === key);
  if (!x) return;
  if (Array.isArray(x.so)) {
    x.so = x.so.filter((p) => p !== partition);
    if (on) x.so.push(partition);
  } else {
    const off = new Set(x.off || []);
    if (on) off.delete(partition); else off.add(partition);
    x.off = [...off];
  }
  saveSoon();
  if (on) { await loadInto(partition); return; }
  const done = loaded.get(partition);
  const id = done && done.get(key);
  if (id) {
    if (key === ronin.ID) ronin.soltar(sessionFor(partition));
    try { extApi(sessionFor(partition)).removeExtension(id); } catch { /* já saiu */ }
    done.delete(key);
  }
}

const view = () => list().map(({ key, name, version, on, from, error, off, so }) => ({ key, name, version, on, from, error: error || '', off: off || [], so: Array.isArray(so) ? so : null }));

// Botão "Abrir carteira" (Ronin) de uma conta.
function abrirCarteira(partition) {
  const x = list().find((e) => e.key === ronin.ID);
  if (!x || !x.on || !ligadaEm(x, partition)) throw new Error('ligue a Ronin Wallet nessa conta primeiro');
  if (!ronin.abrirCarteira(sessionFor(partition))) throw new Error('a carteira não abriu');
}

module.exports = { init, loadInto, loadAll, addFolder, addFromStore, remove, setOn, setOnFor, view, abrirCarteira };
