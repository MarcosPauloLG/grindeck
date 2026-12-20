'use strict';

// Confere se uma atualização foi assinada pela chave do Grindeck (Ed25519).
// A assinatura cobre a versão e o SHA-512 do instalador: um pacote assinado
// não serve para outra versão (impede "atualizar" para uma versão antiga).
// Aqui só existe a chave PÚBLICA; a privada fica fora do repositório.

const crypto = require('crypto');
const fs = require('fs');

const CHAVE_PUBLICA = 'MCowBQYDK2VwAyEA56V8DQ4G0vWP0ye2/oKIxS5bw0K2r17T3KVPjO5ew2o=';

const declaracao = (versao, sha512) => `grindeck-atualizacao/v1\n${versao}\n${sha512}`;

function sha512Arquivo(arquivo) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha512');
    fs.createReadStream(arquivo).on('data', (d) => h.update(d)).on('end', () => resolve(h.digest('base64'))).on('error', reject);
  });
}

// true só se: a assinatura é desta versão, do hash deste arquivo e da nossa chave.
async function conferir({ arquivo, versao, dados, chavePublica = CHAVE_PUBLICA }) {
  if (!dados || typeof dados.assinatura !== 'string' || dados.versao !== versao) return false;
  const sha512 = await sha512Arquivo(arquivo);
  if (dados.sha512 !== sha512) return false;
  try {
    const chave = crypto.createPublicKey({ key: Buffer.from(chavePublica, 'base64'), format: 'der', type: 'spki' });
    return crypto.verify(null, Buffer.from(declaracao(versao, sha512)), chave, Buffer.from(dados.assinatura, 'base64'));
  } catch {
    return false;
  }
}

module.exports = { declaracao, conferir, sha512Arquivo, CHAVE_PUBLICA };
