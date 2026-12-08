'use strict';
// Exportar/importar a pasta dados, com pastas falsas (node test/dataio-check.js).
const fs = require('fs');
const os = require('os');
const path = require('path');
const io = require('../src/dataio');
let ok = 0; let n = 0;
const check = (name, c, d = '') => { n++; if (c) ok++; console.log(`${c ? 'PASS' : 'FAIL'}  ${name}${d ? `  (${d})` : ''}`); };
(async () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'mi-dataio-'));
  const atual = path.join(root, 'app', 'dados');
  const w = (p, t) => { fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, t); };
  w(path.join(atual, 'config.json'), JSON.stringify({ panels: [{ id: 'a' }] }));
  w(path.join(atual, 'Partitions', 'painel-a', 'Network', 'Cookies'), 'c');
  w(path.join(atual, 'Partitions', 'painel-a', 'Cache', 'grande.bin'), 'x');
  w(path.join(atual, 'Partitions', 'painel-a', 'Code Cache', 'js', 'y'), 'y');
  w(path.join(atual, 'lockfile'), '');
  const destino = path.join(root, 'pendrive');
  fs.mkdirSync(destino);
  const r0 = await io.exportTo(atual, path.join(destino, 'MultiIdle dados'), { savedAt: 'x', partitions: { 'persist:painel-a': [{ name: 'k' }] } }, 'maq1');
  const r = { ...r0, dir: path.join(r0.dir, 'dados') };
  check('Exporta para "MultiIdle dados\dados"', r0.dir === path.join(destino, 'MultiIdle dados') && fs.existsSync(path.join(r.dir, 'config.json')), r.dir);
  check('Leva config e cookies', fs.existsSync(path.join(r.dir, 'config.json')) && fs.existsSync(path.join(r.dir, 'Partitions', 'painel-a', 'Network', 'Cookies')));
  check('Deixa caches e travas de fora', !fs.existsSync(path.join(r.dir, 'Partitions', 'painel-a', 'Cache')) && !fs.existsSync(path.join(r.dir, 'Partitions', 'painel-a', 'Code Cache')) && !fs.existsSync(path.join(r.dir, 'lockfile')));
  check('Grava logins.json e portatil.json', JSON.parse(fs.readFileSync(path.join(r.dir, 'portatil.json'))).machine === 'maq1' && fs.existsSync(path.join(r.dir, 'logins.json')));
  const r2 = await io.exportTo(atual, path.join(destino, 'MultiIdle dados'), null, 'maq1');
  check('Segunda exportação não apaga a primeira', r2.dir === path.join(destino, 'MultiIdle dados (2)'), r2.dir);

  const deFora = await io.stageImport(path.join(root, 'x', 'dados'), r0.dir);
  check('Importar aceita a pasta de fora (com "dados" dentro)', deFora.ok && deFora.panels === 1, JSON.stringify(deFora));
  // Importar outra pasta (com 2 contas), escolhendo a pasta de cima.
  const outra = path.join(root, 'outra');
  w(path.join(outra, 'dados', 'config.json'), JSON.stringify({ panels: [{ id: 'x' }, { id: 'y' }] }));
  const bad = await io.stageImport(atual, path.join(root, 'pendrive', 'nada'));
  check('Recusa pasta sem config.json', !bad.ok, bad.why);
  check('Recusa a própria pasta em uso', !(await io.stageImport(atual, atual)).ok);
  const s = await io.stageImport(atual, outra);
  check('Prepara a importação', s.ok && s.panels === 2, JSON.stringify(s));
  check('Ainda não trocou antes de reiniciar', JSON.parse(fs.readFileSync(path.join(atual, 'config.json'))).panels.length === 1);
  check('Troca ao abrir', io.applyPending(atual) === true);
  check('Pasta nova em uso', JSON.parse(fs.readFileSync(path.join(atual, 'config.json'))).panels.length === 2);
  check('Antiga guardada como backup', JSON.parse(fs.readFileSync(path.join(io.backupOf(atual), 'config.json'))).panels.length === 1);
  check('Sem pasta de preparo sobrando', !fs.existsSync(io.stagingOf(atual)) && !fs.existsSync(path.join(atual, '.importacao-pronta')));
  check('Não troca de novo na próxima abertura', io.applyPending(atual) === false);
  fs.rmSync(root, { recursive: true, force: true });
  console.log(`RESULTADO: ${ok}/${n} passaram`);
})();
