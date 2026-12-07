'use strict';

// Monta a versão portátil: a pasta do app (dist/win-unpacked) + uma pasta "dados".
// Uso:
//   node scripts/portatil.js <destino>                 pasta vazia (começa do zero)
//   node scripts/portatil.js <destino> --com-meus-dados  leva a configuração e os logins
//                                                        do MultiIdle instalado neste PC
// Feche o MultiIdle antes de usar --com-meus-dados.

const fs = require('fs');
const path = require('path');

const SKIP = new Set(['Cache', 'Code Cache', 'GPUCache', 'DawnGraphiteCache', 'DawnWebGPUCache', 'GrShaderCache', 'ShaderCache', 'GraphiteDawnCache', 'lockfile', 'blob_storage', 'Crashpad']);

const LEIA = `MultiIdle portátil
==================

Tudo fica nesta pasta: contas, configuração, dados dos jogos e logins da
Twitch/Kick. Para usar em outro PC, copie a pasta inteira (pendrive, nuvem...)
e abra o MultiIdle.exe. Não precisa instalar nem entrar em nada.

Para não perder nada, feche o MultiIdle (botão direito na bandeja > Sair)
antes de copiar a pasta.

ATENÇÃO: a pasta "dados" (principalmente dados\\logins.json) dá acesso às suas
contas. Trate-a como uma senha: não compartilhe nem deixe em lugar público.
`;

function copyDir(src, dst, skip) {
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip && skip.has(e.name)) continue;
    const s = path.join(src, e.name);
    const d = path.join(dst, e.name);
    if (e.isDirectory()) copyDir(s, d, skip);
    else fs.copyFileSync(s, d);
  }
}

const dest = process.argv[2];
if (!dest) { console.error('informe a pasta de destino'); process.exit(1); }
const app = path.join(__dirname, '..', 'dist', 'win-unpacked');
if (!fs.existsSync(path.join(app, 'MultiIdle.exe'))) { console.error('rode "npm run dist" antes'); process.exit(1); }

const dados = path.join(dest, 'dados');
if (fs.existsSync(path.join(dados, 'config.json'))) { console.error('o destino já tem dados; escolha outra pasta'); process.exit(1); }
copyDir(app, dest);
fs.mkdirSync(dados, { recursive: true });
if (process.argv.includes('--com-meus-dados')) {
  const mine = path.join(process.env.APPDATA, 'MultiIdle');
  copyDir(mine, dados, SKIP);
  console.log('dados copiados de', mine);
}
fs.writeFileSync(path.join(dest, 'LEIA-ME.txt'), LEIA);
console.log('pronto:', dest);
