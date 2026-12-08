'use strict';
// Prints do README: contas de teste novas (sem login), nada da pessoa.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const foto = async (n) => { fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG()); console.log('PASS  ' + n); };
  try {
    await sleep(15000);
    await ui(`document.getElementById('dlg-novidades').open && document.getElementById('dlg-novidades').close(); true`);
    await ui(`appHidden = false; pollMetrics(); selectGame('all'); true`); await sleep(4000);
    await foto('contas.png');
    await ui(`abrirInicio(); true`); await sleep(3000);
    await foto('inicio.png');
    await ui(`selectGame('all'); consumoMostrar(true); true`); await sleep(5000);
    await foto('consumo.png');
    await ui(`consumoMostrar(false); openSettings(); true`); await sleep(600);
    await ui(`document.querySelector('.cfg-tab[data-sec="indique"]').click(); true`); await sleep(500);
    await foto('criar-conta.png');
  } catch (e) { console.log('FAIL  ' + e.stack); } finally { console.log('RESULTADO: fim'); quit(); }
};
