'use strict';
// Confere a assinatura das atualizações (Ed25519) com uma chave de teste.
// Roda com Node puro: node test/assinatura-check.js
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { conferir, declaracao, sha512Arquivo, CHAVE_PUBLICA } = require('../src/assinatura');

const res = [];
const check = (n, ok) => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}`); };

(async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'grindeck-assin-'));
  const exe = path.join(dir, 'Instalar.exe');
  fs.writeFileSync(exe, crypto.randomBytes(4096));
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  const sha512 = await sha512Arquivo(exe);
  const assinar = (v, h, k = privateKey) => crypto.sign(null, Buffer.from(declaracao(v, h)), k).toString('base64');
  const dados = { versao: '1.0.0', sha512, assinatura: assinar('1.0.0', sha512) };

  check('Chave pública do Grindeck está no app', /^MCow/.test(CHAVE_PUBLICA));
  check('Assinatura certa: aceita', await conferir({ arquivo: exe, versao: '1.0.0', dados, chavePublica: pub }));
  check('Sem assinatura: recusa', !(await conferir({ arquivo: exe, versao: '1.0.0', dados: null, chavePublica: pub })));
  check('Assinada por outra chave: recusa', !(await conferir({ arquivo: exe, versao: '1.0.0', dados: { ...dados, assinatura: assinar('1.0.0', sha512, crypto.generateKeyPairSync('ed25519').privateKey) }, chavePublica: pub })));
  check('Assinatura de outra versão: recusa', !(await conferir({ arquivo: exe, versao: '1.0.1', dados: { ...dados, versao: '1.0.1' }, chavePublica: pub })));
  fs.appendFileSync(exe, 'x');
  check('Instalador mexido depois de assinar: recusa', !(await conferir({ arquivo: exe, versao: '1.0.0', dados, chavePublica: pub })));
  check('Com a chave real do Grindeck, assinatura de teste: recusa', !(await conferir({ arquivo: exe, versao: '1.0.0', dados })));
  fs.rmSync(dir, { recursive: true, force: true });
  console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
  process.exit(res.every(Boolean) ? 0 : 1);
})();
