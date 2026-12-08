'use strict';

// Exportar e importar a pasta "dados" (contas, logins e configuração).
//
// Exportar: copia a pasta (sem os caches) para onde a pessoa escolher, junto com
// uma cópia dos logins (logins.json), para funcionar também em outro PC.
// Importar: copia a pasta escolhida para "<dados>-importar" e marca como pronta.
// Ao reiniciar, antes de abrir qualquer coisa, a pasta atual vira um backup
// ("<dados>-antes-importar") e a importada passa a ser a pasta "dados".
//
// ATENÇÃO: a pasta exportada dá acesso às contas. Trate-a como uma senha.

const path = require('path');
const fs = require('fs');

const READY = '.importacao-pronta';
// Caches e travas do Chromium: não precisam ir junto (o jogo baixa de novo).
const SKIP_DIRS = new Set(['cache', 'code cache', 'gpucache', 'dawngraphitecache', 'dawnwebgpucache', 'shadercache', 'grshadercache',
  'crashpad', 'cachestorage', 'scriptcache', 'component_crx_cache', 'blob_storage']);
const SKIP_FILES = new Set(['lockfile', 'lock', 'singletonlock', 'singletoncookie', 'singletonsocket', READY]);

const stagingOf = (dir) => `${dir}-importar`;
const backupOf = (dir) => `${dir}-antes-importar`;

// Copia arquivo por arquivo; um arquivo preso pelo Windows não estraga o resto.
async function copyTree(src, dst, stats = { files: 0, failed: [] }) {
  await fs.promises.mkdir(dst, { recursive: true });
  for (const ent of await fs.promises.readdir(src, { withFileTypes: true })) {
    const name = ent.name.toLowerCase();
    const from = path.join(src, ent.name);
    const to = path.join(dst, ent.name);
    if (ent.isSymbolicLink()) continue;
    if (ent.isDirectory()) {
      if (SKIP_DIRS.has(name)) continue;
      await copyTree(from, to, stats);
    } else if (ent.isFile()) {
      if (SKIP_FILES.has(name)) continue;
      try { await fs.promises.copyFile(from, to); stats.files++; } catch { stats.failed.push(path.relative(dst, to) || ent.name); }
    }
  }
  return stats;
}

// Uma pasta "dados" de verdade tem config.json com a lista de contas.
function looksLikeData(dir) {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'));
    return c && Array.isArray(c.panels) ? c : null;
  } catch { return null; }
}

// Aceita a própria pasta "dados" ou a pasta que tem "dados" dentro.
function findData(dir) {
  if (looksLikeData(dir)) return dir;
  const inner = path.join(dir, 'dados');
  return looksLikeData(inner) ? inner : null;
}

// Nome livre: "nome", "nome (2)", ... (nunca escreve por cima de outra pasta)
function freeName(target) {
  let p = target;
  for (let i = 2; fs.existsSync(p); i++) p = `${target} (${i})`;
  return p;
}

// target: caminho da pasta a criar (nome escolhido no "Salvar como").
async function exportTo(dataDir, target, logins, machine) {
  const top = freeName(target);
  const dst = path.join(top, 'dados'); // "MultiIdle dados <dia>dados..."
  const stats = await copyTree(dataDir, dst);
  if (logins) {
    fs.writeFileSync(path.join(dst, 'logins.json'), JSON.stringify(logins));
    fs.writeFileSync(path.join(dst, 'portatil.json'), JSON.stringify({ machine, savedAt: logins.savedAt }));
  }
  return { dir: top, files: stats.files, failed: stats.failed };
}

async function stageImport(dataDir, picked) {
  const src = findData(picked);
  if (!src) return { ok: false, why: 'essa pasta não é uma pasta "dados" do MultiIdle (não tem config.json)' };
  const same = (a, b) => path.resolve(a).toLowerCase() === path.resolve(b).toLowerCase();
  if (same(src, dataDir)) return { ok: false, why: 'essa já é a pasta de dados que o MultiIdle está usando' };
  const stage = stagingOf(dataDir);
  if (same(src, stage)) return { ok: false, why: 'escolha a pasta original, não a cópia em preparo' };
  await fs.promises.rm(stage, { recursive: true, force: true });
  const stats = await copyTree(src, stage);
  fs.writeFileSync(path.join(stage, READY), new Date().toISOString());
  const c = looksLikeData(stage);
  return { ok: true, panels: c ? c.panels.length : 0, files: stats.files, failed: stats.failed };
}

const sleepSync = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function renameRetry(a, b) {
  for (let i = 0; ; i++) {
    try { fs.renameSync(a, b); return; } catch (err) {
      if (i >= 20) throw err;
      sleepSync(250); // o MultiIdle anterior ainda pode estar fechando
    }
  }
}

// Na abertura, antes de usar a pasta: troca pela importada, se houver uma pronta.
function applyPending(dataDir) {
  const stage = stagingOf(dataDir);
  if (!fs.existsSync(path.join(stage, READY))) return false;
  const backup = backupOf(dataDir);
  try {
    fs.rmSync(backup, { recursive: true, force: true });
    if (fs.existsSync(dataDir)) renameRetry(dataDir, backup);
    renameRetry(stage, dataDir);
    fs.rmSync(path.join(dataDir, READY), { force: true });
    return true;
  } catch (err) {
    console.warn('[importar] não deu para trocar a pasta:', err.message);
    if (!fs.existsSync(dataDir) && fs.existsSync(backup)) { try { fs.renameSync(backup, dataDir); } catch { /* deixa como está */ } }
    return false;
  }
}

module.exports = { exportTo, stageImport, applyPending, findData, copyTree, stagingOf, backupOf };
