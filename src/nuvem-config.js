'use strict';
// Endereço da ponte do Grindeck na Cloudflare (pasta nuvem/). Vazio = só rede de casa.
// Os testes usam GRINDECK_NUVEM para apontar para a ponte rodando neste computador.
module.exports = { url: (process.env.GRINDECK_NUVEM || (process.env.MULTIIDLE_SELFTEST ? '' : 'https://grindeck-ponte.grindeck.workers.dev')).replace(/\/+$/, '') };
