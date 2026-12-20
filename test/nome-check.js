'use strict';
// 0.7.0: MultiIdle virou Grindeck. Confere que quem já usava continua com os
// dados (pasta antiga) e que a pasta nova, quando já tem dados, é a que vale.
// Roda com Node puro (sem Electron): node test/nome-check.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const raiz = fs.mkdtempSync(path.join(os.tmpdir(), 'grindeck-nome-'));
try {
  const { pastaAntiga } = require('../src/portable');
  const programs = path.join(raiz, 'Programs');
  const appData = path.join(raiz, 'Roaming');
  const exeNovo = path.join(programs, 'Grindeck');
  const dadosNovo = path.join(exeNovo, 'dados');
  const dadosVelho = path.join(programs, 'MultiIdle', 'dados');
  const roamingVelho = path.join(appData, 'MultiIdle');
  for (const d of [dadosNovo, dadosVelho, roamingVelho]) fs.mkdirSync(d, { recursive: true });
  const app = (isPackaged) => ({ isPackaged, getPath: (k) => (k === 'appData' ? appData : null) });

  fs.writeFileSync(path.join(dadosVelho, 'config.json'), '{"panels":[1]}');
  check('Instalação nova ao lado da antiga: usa a pasta dados do MultiIdle', pastaAntiga(app(true), dadosNovo, exeNovo) === dadosVelho);

  fs.writeFileSync(path.join(dadosNovo, 'config.json'), '{"panels":[]}');
  check('Pasta nova já com dados: fica com ela', pastaAntiga(app(true), dadosNovo, exeNovo) === null);

  // Caso real (0.7.8): o instalador criou MultiIdle\Grindeck e havia uma config velha no Roaming.
  fs.writeFileSync(path.join(roamingVelho, 'config.json'), '{"panels":[]}');
  const exeDentro = path.join(programs, 'MultiIdle', 'Grindeck');
  const dadosDentro = path.join(exeDentro, 'dados');
  fs.mkdirSync(dadosDentro, { recursive: true });
  check('Instalado dentro de MultiIdle\\Grindeck: usa os dados de um nível acima', pastaAntiga(app(true), dadosDentro, exeDentro) === dadosVelho);
  fs.writeFileSync(path.join(dadosDentro, 'config.json'), '{"panels":[1]}');
  check('Dentro de MultiIdle\\Grindeck já com dados: fica com eles', pastaAntiga(app(true), dadosDentro, exeDentro) === null);

  const roamingNovo = path.join(appData, 'Grindeck');
  fs.writeFileSync(path.join(roamingVelho, 'config.json'), '{}');
  check('Sem modo portátil: usa a pasta antiga do Windows (Roaming\MultiIdle)', pastaAntiga(app(false), roamingNovo) === roamingVelho);

  fs.rmSync(path.join(roamingVelho, 'config.json'));
  check('Sem nada antigo: não troca de pasta', pastaAntiga(app(false), roamingNovo) === null);
} catch (e) { check('Erro', false, e.stack); } finally {
  fs.rmSync(raiz, { recursive: true, force: true });
  console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
}
