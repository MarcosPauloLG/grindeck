'use strict';
// Abre depois de importar a pasta exportada: contas e login têm que estar lá.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (name, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  try {
    await sleep(3000);
    check('Abriu com as contas importadas', await ui(`cfg.panels.map((p) => p.name).join(', ')`) === 'Conta 1, Conta AFK');
    const c = await require('electron').session.fromPartition('persist:painel-e1').cookies.get({ name: 'sessao_teste' });
    check('Login da conta veio junto', c.length === 1 && c[0].value === 'abc123', JSON.stringify(c.map((x) => x.value)));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
