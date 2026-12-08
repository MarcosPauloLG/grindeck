'use strict';
// Abre com uma importação pronta: a pasta nova deve entrar no lugar. Confere os botões.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (name, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  try {
    await sleep(2500);
    const nomes = await ui(`cfg.panels.map((p) => p.name).join(',')`);
    check('Abriu com a pasta importada', nomes === 'Importada 1,Importada 2', nomes);
    await ui(`document.querySelector('#btn-settings, [data-act="settings"], .btn-settings') ? document.querySelector('#btn-settings, [data-act="settings"], .btn-settings').click() : openSettings(); true`);
    await sleep(600);
    await ui(`document.getElementById('btn-export-data').scrollIntoView(); true`);
    check('Botões Exportar e Importar', await ui(`!!document.getElementById('btn-export-data') && !!document.getElementById('btn-import-data') && document.getElementById('btn-data-restart').hidden`));
    await ui(`dataMsg('Pasta pronta (2 conta(s)). Clique em Reiniciar para o MultiIdle abrir com ela.'); document.getElementById('btn-data-restart').hidden = false; true`);
    await sleep(300);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'dados.png'), (await win.capturePage()).toPNG());
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
