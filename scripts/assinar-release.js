'use strict';

// Assinatura das atualizações do Grindeck (Ed25519).
//
//   node scripts/assinar-release.js chave          cria a chave (uma vez só) e mostra a pública
//   node scripts/assinar-release.js                assina o instalador em dist/ (gera dist/assinatura.json)
//   node scripts/assinar-release.js --enviar       assina e envia assinatura.json para a release vX.Y.Z no GitHub
//
// A chave PRIVADA fica fora do repositório (GRINDECK_CHAVE ou a pasta padrão abaixo).
// Nunca copie, envie ou publique esse arquivo. Sem ele não dá para lançar atualização.

const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
const { execFileSync } = require('child_process');
const { declaracao } = require('../src/assinatura');

const CHAVE = process.env.GRINDECK_CHAVE
  || path.join(os.homedir(), 'dev-grindeck', 'assinatura', 'grindeck-atualizacao.key');
const DIST = path.join(__dirname, '..', 'dist');

function criarChave() {
  if (fs.existsSync(CHAVE)) {
    console.error(`Já existe uma chave em ${CHAVE}. Não vou sobrescrever.`);
    process.exit(1);
  }
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.mkdirSync(path.dirname(CHAVE), { recursive: true });
  fs.writeFileSync(CHAVE, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 });
  const pub = publicKey.export({ type: 'spki', format: 'der' }).toString('base64');
  console.log(`Chave privada salva em: ${CHAVE}`);
  console.log(`Chave pública (vai em src/assinatura.js): ${pub}`);
}

// Lê versão e nome do instalador do latest.yml que o electron-builder gera.
function lerLatest() {
  const txt = fs.readFileSync(path.join(DIST, 'latest.yml'), 'utf8');
  const versao = (txt.match(/^version:\s*(\S+)/m) || [])[1];
  const arquivo = (txt.match(/^path:\s*(.+)$/m) || [])[1];
  if (!versao || !arquivo) throw new Error('latest.yml sem version/path');
  return { versao, arquivo: arquivo.trim() };
}

function assinar(enviar) {
  if (!fs.existsSync(CHAVE)) {
    console.error(`Não achei a chave privada em ${CHAVE}.`);
    process.exit(1);
  }
  const { versao, arquivo } = lerLatest();
  const exe = path.join(DIST, arquivo);
  // O hash vem do arquivo de verdade, não do latest.yml.
  const sha512 = crypto.createHash('sha512').update(fs.readFileSync(exe)).digest('base64');
  const chave = crypto.createPrivateKey(fs.readFileSync(CHAVE));
  const assinatura = crypto.sign(null, Buffer.from(declaracao(versao, sha512)), chave).toString('base64');
  const saida = path.join(DIST, 'assinatura.json');
  fs.writeFileSync(saida, JSON.stringify({ versao, arquivo, sha512, assinatura }, null, 2));
  console.log(`Assinado: ${arquivo} (v${versao}) → ${saida}`);
  if (enviar) {
    execFileSync('gh', ['release', 'upload', `v${versao}`, saida, '--clobber', '-R', 'MarcosPauloLG/grindeck'], { stdio: 'inherit' });
    console.log(`Enviado para a release v${versao}.`);
  }
}

if (process.argv[2] === 'chave') criarChave();
else assinar(process.argv.includes('--enviar'));
