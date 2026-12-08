'use strict';

// ---------------------------------------------------------------------------
// Modo portátil
//
// Se existir a pasta "dados" ao lado do MultiIdle.exe, tudo fica nela:
// configuração, contas, dados dos jogos e logins. É só copiar a pasta inteira
// do MultiIdle para outro PC e abrir.
//
// Os cookies (logins) o Windows criptografa com uma chave que só vale no PC
// e no usuário onde foram criados. Por isso, no modo portátil, o app guarda
// também uma cópia dos logins em dados/logins.json. Ao abrir num PC diferente,
// descarta os cookies que não dá para ler e restaura os logins dessa cópia.
//
// ATENÇÃO: logins.json dá acesso às contas. Trate a pasta como uma senha.
// ---------------------------------------------------------------------------

const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const dataio = require('./dataio');

const STATE_FILE = 'portatil.json';
const LOGINS_FILE = 'logins.json';
const EXTRA_PARTITIONS = ['persist:votacao'];

const st = { justImported: false, portable: false, dir: null, newMachine: false, machine: null, imported: 0, exportTimer: null };

function readJson(file) {
  try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch { return null; }
}

function writeJsonAtomic(file, data) {
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(data));
  fs.renameSync(tmp, file);
}

// Identidade deste PC/usuário do Windows: um número guardado fora da pasta portátil.
function machineId(app) {
  if (process.env.MULTIIDLE_MACHINE) return process.env.MULTIIDLE_MACHINE; // testes
  const file = path.join(app.getPath('appData'), 'MultiIdle-maquina.id');
  try {
    const id = fs.readFileSync(file, 'utf8').trim();
    if (id) return id;
  } catch { /* cria abaixo */ }
  const id = crypto.randomUUID();
  try { fs.writeFileSync(file, id); } catch { /* sem como gravar: vale só nesta execução */ }
  return id;
}

// Instalado numa pasta sem permissão de escrita (ex.: Arquivos de Programas): usa a pasta padrão.
function writable(dir) {
  const t = path.join(dir, '.teste-escrita');
  try { fs.writeFileSync(t, ''); fs.rmSync(t, { force: true }); return true; } catch { return false; }
}

function removeIfExists(file) {
  try { fs.rmSync(file, { force: true }); } catch { /* ignora */ }
}

// Antes do app ficar pronto: escolhe a pasta de dados e, se mudou de PC,
// tira os cookies que este Windows não consegue ler.
function setup(app) {
  if (process.env.MULTIIDLE_DATA) {
    app.setPath('userData', process.env.MULTIIDLE_DATA);
  } else if (app.isPackaged) {
    const dir = path.join(path.dirname(process.execPath), 'dados');
    if (fs.existsSync(dir) && writable(dir)) app.setPath('userData', dir);
  }
  const dir = app.getPath('userData');
  st.dir = dir;
  // Pasta importada nas Configurações: entra no lugar da atual agora, antes de qualquer uso.
  st.justImported = dataio.applyPending(dir);
  st.portable = !!process.env.MULTIIDLE_PORTABLE || (app.isPackaged && dir === path.join(path.dirname(process.execPath), 'dados'));
  if (!st.portable && !st.justImported) return st;

  st.machine = machineId(app);
  const saved = readJson(path.join(dir, STATE_FILE));
  st.newMachine = !!(saved && saved.machine && saved.machine !== st.machine);
  // Pasta recém-importada: o arquivo de cookies fica preso pelo Windows ao exportar
  // e não vai junto; os logins vêm do logins.json (no mesmo PC ou em outro).
  if (st.justImported && fs.existsSync(path.join(dir, LOGINS_FILE))) st.newMachine = true;
  if (st.newMachine) {
    // Chave e cookies criptografados do outro PC: sem uso aqui.
    removeIfExists(path.join(dir, 'Local State'));
    const dbs = [path.join(dir, 'Network')];
    try {
      for (const p of fs.readdirSync(path.join(dir, 'Partitions'))) dbs.push(path.join(dir, 'Partitions', p, 'Network'));
    } catch { /* sem partições */ }
    for (const d of dbs) for (const f of ['Cookies', 'Cookies-journal']) removeIfExists(path.join(d, f));
  }
  return st;
}

function cookieUrl(c) {
  const host = String(c.domain || '').replace(/^\./, '');
  return `${c.secure ? 'https' : 'http'}://${host}${c.path || '/'}`;
}

async function importLogins(session) {
  const data = readJson(path.join(st.dir, LOGINS_FILE));
  if (!data || !data.partitions) return 0;
  let n = 0;
  for (const [part, cookies] of Object.entries(data.partitions)) {
    const ses = session.fromPartition(part);
    for (const c of cookies) {
      const d = { url: cookieUrl(c), name: c.name, value: c.value, path: c.path, secure: c.secure, httpOnly: c.httpOnly };
      if (!c.hostOnly && c.domain) d.domain = c.domain;
      if (c.expirationDate) d.expirationDate = c.expirationDate;
      if (c.sameSite && c.sameSite !== 'unspecified') d.sameSite = c.sameSite;
      try { await ses.cookies.set(d); n++; } catch { /* cookie recusado: segue */ }
    }
    await ses.cookies.flushStore().catch(() => {});
  }
  return n;
}

async function collectLogins(session, partitions) {
  const out = { savedAt: new Date().toISOString(), partitions: {} };
  for (const part of [...new Set([...partitions, ...EXTRA_PARTITIONS])]) {
    try {
      const ses = session.fromPartition(part);
      await ses.cookies.flushStore().catch(() => {});
      const cookies = await ses.cookies.get({});
      if (cookies.length) out.partitions[part] = cookies;
    } catch { /* partição sem sessão */ }
  }
  return out;
}

async function exportLogins(session, partitions) {
  if (!st.portable) return;
  const out = await collectLogins(session, partitions);
  // Proteção: uma cópia vazia nunca substitui uma cópia com logins.
  const total = Object.values(out.partitions).reduce((n, a) => n + a.length, 0);
  const old = readJson(path.join(st.dir, LOGINS_FILE));
  const oldTotal = old && old.partitions ? Object.values(old.partitions).reduce((n, a) => n + a.length, 0) : 0;
  if (total === 0 && oldTotal > 0) return;
  writeJsonAtomic(path.join(st.dir, LOGINS_FILE), out);
  writeJsonAtomic(path.join(st.dir, STATE_FILE), { machine: st.machine, savedAt: out.savedAt });
}

// Depois do app pronto e antes de abrir os painéis: restaura os logins se
// mudou de PC e passa a guardar a cópia dos logins de tempos em tempos.
async function afterReady(session, getPartitions) {
  if (!st.portable) {
    if (st.newMachine) st.imported = await importLogins(session);
    return st;
  }
  if (st.newMachine) st.imported = await importLogins(session);
  await exportLogins(session, getPartitions()).catch(() => {});
  st.exportTimer = setInterval(() => exportLogins(session, getPartitions()).catch(() => {}), 2 * 60 * 1000);
  return st;
}

module.exports = { setup, afterReady, exportLogins, collectLogins, machineId, state: st };
