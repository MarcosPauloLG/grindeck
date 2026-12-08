'use strict';

// Votar no navegador de verdade (Brave; se não tiver, Chrome ou Edge), com um
// perfil só para cada conta do MultiIdle. O Google deixa entrar porque é o
// navegador mesmo, e o login fica guardado no perfil daquela conta, dentro da
// pasta de dados do MultiIdle (separado do navegador normal do usuário).

const fs = require('fs');
const path = require('path');
const { spawn, execFileSync } = require('child_process');

const BROWSERS = [
  { name: 'Brave', exe: 'brave.exe', dirs: ['BraveSoftware\\Brave-Browser\\Application'] },
  { name: 'Chrome', exe: 'chrome.exe', dirs: ['Google\\Chrome\\Application'] },
  { name: 'Edge', exe: 'msedge.exe', dirs: ['Microsoft\\Edge\\Application'] },
];

function appPath(exe) {
  // Onde o instalador do navegador se registrou no Windows.
  for (const hive of ['HKCU', 'HKLM']) {
    try {
      const out = execFileSync('reg.exe', ['query', `${hive}\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\${exe}`, '/ve'], { encoding: 'utf8', windowsHide: true, timeout: 3000 });
      const m = /REG_SZ\s+(.+)/.exec(out);
      if (m) {
        const p = m[1].trim().replace(/^"|"$/g, '');
        if (fs.existsSync(p)) return p;
      }
    } catch { /* não registrado */ }
  }
  return null;
}

let found;
function findBrowser() {
  if (found !== undefined) return found;
  const roots = [process.env.LOCALAPPDATA, process.env.ProgramFiles, process.env['ProgramFiles(x86)']].filter(Boolean);
  for (const b of BROWSERS) {
    const reg = appPath(b.exe);
    if (reg) return (found = { name: b.name, path: reg });
    for (const r of roots) {
      for (const d of b.dirs) {
        const p = path.join(r, d, b.exe);
        if (fs.existsSync(p)) return (found = { name: b.name, path: p });
      }
    }
  }
  return (found = null);
}

// Perfil pelo NOME da conta: "Conta 1" de todos os jogos usa o mesmo login
// (o mesmo e-mail). "Conta 1" vira "conta-1".
function profileKey(name) {
  return String(name || '').normalize('NFD').replace(/[̀-ͯ]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48);
}

const validKey = (k) => typeof k === 'string' && /^[A-Za-z0-9_-]{1,64}$/.test(k);

// Abre o link numa janela do navegador com o perfil da conta. "legacy" é o
// perfil antigo (um por conta de cada jogo): se o perfil pelo nome ainda não
// existe, aproveita o antigo para não perder o login já feito.
function open(userData, name, url, legacy) {
  let u;
  try { u = new URL(String(url)); } catch { return { ok: false, why: 'link inválido' }; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return { ok: false, why: 'link inválido' };
  const key = profileKey(name) || 'votacao';
  const b = findBrowser();
  if (!b) return { ok: false, why: 'não achei o Brave, o Chrome nem o Edge neste computador' };
  const base = path.join(userData, 'navegador');
  let dir = path.join(base, key);
  if (!fs.existsSync(dir) && validKey(legacy) && legacy !== key && fs.existsSync(path.join(base, legacy))) {
    try { fs.renameSync(path.join(base, legacy), dir); } catch { dir = path.join(base, legacy); } // em uso: usa o antigo desta vez
  }
  fs.mkdirSync(dir, { recursive: true });
  try {
    const child = spawn(b.path, [`--user-data-dir=${dir}`, '--no-first-run', '--no-default-browser-check', `--app=${u.href}`], { detached: true, stdio: 'ignore', windowsHide: false });
    child.on('error', () => {});
    child.unref();
  } catch {
    return { ok: false, why: `não consegui abrir o ${b.name}` };
  }
  return { ok: true, browser: b.name };
}

module.exports = { findBrowser, open, profileKey };
