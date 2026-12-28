'use strict';

// Votar no navegador de verdade (o navegador padrão da pessoa; se não der,
// Brave, Chrome ou Edge), com um perfil só para cada conta do Grindeck. O
// Google deixa entrar porque é o navegador mesmo, e o login fica guardado no
// perfil daquela conta, dentro da pasta de dados do Grindeck (separado do
// navegador normal do usuário).

const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

// Navegadores conhecidos. chromium: aceita --user-data-dir e --app (janela sem abas).
const KNOWN = {
  'brave.exe': { id: 'brave', name: 'Brave', chromium: true },
  'chrome.exe': { id: 'chrome', name: 'Chrome', chromium: true },
  'msedge.exe': { id: 'edge', name: 'Edge', chromium: true },
  'vivaldi.exe': { id: 'vivaldi', name: 'Vivaldi', chromium: true },
  'opera.exe': { id: 'opera', name: 'Opera', chromium: true },
  'chromium.exe': { id: 'chromium', name: 'Chromium', chromium: true },
  'firefox.exe': { id: 'firefox', name: 'Firefox', chromium: false },
};

// Se o padrão não for um desses: procura nesta ordem.
const FALLBACK = [
  { exe: 'brave.exe', dirs: ['BraveSoftware\\Brave-Browser\\Application'] },
  { exe: 'chrome.exe', dirs: ['Google\\Chrome\\Application'] },
  { exe: 'msedge.exe', dirs: ['Microsoft\\Edge\\Application'] },
];

function reg(args) {
  try { return execFileSync('reg.exe', ['query', ...args], { encoding: 'utf8', windowsHide: true, timeout: 3000 }); } catch { return ''; }
}

function appPath(exe) {
  // Onde o instalador do navegador se registrou no Windows.
  for (const hive of ['HKCU', 'HKLM']) {
    const m = /REG_SZ\s+(.+)/.exec(reg([`${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`, '/ve']));
    if (m) {
      const p = m[1].trim().replace(/^"|"$/g, '');
      if (fs.existsSync(p)) return p;
    }
  }
  return null;
}

const known = (p) => {
  const k = KNOWN[path.basename(p).toLowerCase()];
  return k ? { ...k, path: p } : null;
};

// Navegador padrão do Windows (o que abre links https).
function defaultBrowser() {
  const prog = /ProgId\s+REG_SZ\s+(\S+)/.exec(reg(['HKCU\\Software\\Microsoft\\Windows\\Shell\\Associations\\UrlAssociations\\https\\UserChoice', '/v', 'ProgId']));
  if (!prog) return null;
  for (const root of ['HKCU\\Software\\Classes', 'HKLM\\Software\\Classes']) {
    const m = /REG_SZ\s+(.+)/.exec(reg([`${root}\\${prog[1]}\\shell\\open\\command`, '/ve']));
    if (!m) continue;
    const cmd = m[1].trim();
    const exe = cmd.startsWith('"') ? cmd.slice(1, cmd.indexOf('"', 1)) : cmd.split(/\s+/)[0];
    if (exe && fs.existsSync(exe)) return known(exe);
  }
  return null;
}

function procurar() {
  const roots = [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
  for (const b of FALLBACK) {
    const p = appPath(b.exe) || roots.flatMap((r) => b.dirs.map((d) => path.join(r, d, b.exe))).find((x) => fs.existsSync(x));
    if (p) return known(p);
  }
  return null;
}

let found;
function findBrowser() {
  if (found === undefined) found = defaultBrowser() || procurar();
  return found;
}

// Entrar com o Google (loginfora.js) só funciona nos navegadores da família do Chrome. Se o
// padrão for o Firefox, usa o Brave, o Chrome ou o Edge do computador.
function findChromium() {
  const b = findBrowser();
  return b && b.chromium ? b : procurar();
}

// Perfil pelo NOME da conta: "Conta 1" de todos os jogos usa o mesmo login
// (o mesmo e-mail). "Conta 1" vira "conta-1".
function profileKey(name) {
  return String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

const validKey = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(k);

// O navegador lembra o tamanho da última janela e usaria ele no lugar do
// --window-size. Com ele fechado, apaga essa lembrança no perfil da conta.
function forgetPlacement(dir) {
  const f = path.join(dir, 'Default', 'Preferences');
  try {
    const prefs = JSON.parse(fs.readFileSync(f, 'utf8'));
    if (!prefs.browser || (!prefs.browser.app_window_placement && !prefs.browser.window_placement)) return;
    delete prefs.browser.app_window_placement;
    delete prefs.browser.window_placement;
    fs.writeFileSync(f, JSON.stringify(prefs));
  } catch { /* perfil novo ou navegador aberto: segue */ }
}

// O Brave reabre as abas da última vez: os links de ontem voltariam junto com o de hoje. Com o
// navegador da conta fechado, esquece essas abas (só delas; o login fica).
function esquecerAbas(dir) {
  if (fs.existsSync(path.join(dir, 'lockfile'))) return; // aberto: o link vira mais uma aba
  try { fs.rmSync(path.join(dir, 'Default', 'Sessions'), { recursive: true, force: true }); } catch { /* segue */ }
}

// Pasta do perfil da conta nesse navegador. "legacy" é o perfil antigo (um por
// conta de cada jogo): se o perfil pelo nome ainda não existe, aproveita o
// antigo para não perder o login já feito.
function perfilDaConta(userData, name, legacy, b) {
  const key = profileKey(name) || 'votacao';
  // Perfis do Brave ficam onde sempre ficaram; cada outro navegador tem os seus
  // (um navegador não consegue abrir o login guardado pelo outro).
  const base = b.id === 'brave' ? path.join(userData, 'navegador') : path.join(userData, 'navegador', `_${b.id}`);
  let dir = path.join(base, key);
  if (b.id === 'brave' && !fs.existsSync(dir) && validKey(legacy) && legacy !== key && fs.existsSync(path.join(base, legacy))) {
    try { fs.renameSync(path.join(base, legacy), dir); } catch { dir = path.join(base, legacy); } // em uso: usa o antigo desta vez
  }
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

// Abre o link numa janela do navegador com o perfil da conta.
// bounds: { x, y, width, height } da janela (metade da tela, centralizada).
// abas: janela comum do navegador, com abas e endereço (o tamanho é o que a pessoa deixou).
function open(userData, name, url, legacy, bounds, { abas = false } = {}) {
  let u;
  try { u = new URL(String(url)); } catch { return { ok: false, why: 'link inválido' }; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, why: 'link inválido' };
  const b = findBrowser();
  if (!b) return { ok: false, why: 'não achei o navegador padrão, o Brave, o Chrome nem o Edge neste computador' };
  const dir = perfilDaConta(userData, name, legacy, b);
  const r = bounds && [bounds.x, bounds.y, bounds.width, bounds.height].every(Number.isFinite) ? bounds : null;
  let args;
  if (b.chromium && abas) {
    esquecerAbas(dir);
    args = [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', '--disable-default-apps', u.href];
  } else if (b.chromium) {
    forgetPlacement(dir);
    args = [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check'];
    if (r) args.push(`--window-size=${r.width},${r.height}`, `--window-position=${r.x},${r.y}`);
    args.push(`--app=${u.href}`);
  } else {
    // Firefox: perfil próprio da conta, numa janela nova.
    args = ['-profile', dir, '-no-remote'];
    if (r) args.push('-width', String(r.width), '-height', String(r.height));
    args.push('-new-window', u.href);
  }
  try {
    const child = spawn(b.path, args, { detached: true, stdio: 'ignore', windowsHide: false });
    child.on('error', () => {});
    child.unref();
  } catch {
    return { ok: false, why: `não consegui abrir o ${b.name}` };
  }
  return { ok: true, browser: b.name };
}

module.exports = { findBrowser, findChromium, defaultBrowser, open, profileKey, perfilDaConta, forgetPlacement };
