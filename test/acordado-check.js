'use strict';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message);
  let ok = 0, n = 0; const check = (c, nome, d = '') => { n++; if (c) ok++; console.log((c ? 'PASS' : 'FAIL') + '  ' + nome + (d ? `  (${d})` : '')); };
  await sleep(6000);
  check(await ui(`api.acordadoEstado()`) === true, 'Com contas rodando, o PC não suspende');
  await ui(`for (const v of views.values()) setPanelCpu(v, 'frozen'); avisarAcordado(); true`); await sleep(500);
  check(await ui(`api.acordadoEstado()`) === false, 'Todas pausadas: o PC pode suspender');
  await ui(`for (const v of views.values()) setPanelCpu(v, 'eco'); avisarAcordado(); true`); await sleep(500);
  check(await ui(`api.acordadoEstado()`) === true, 'Em Eco também conta como farmando');
  await ui(`openSettings(); cfgSecao('janela'); const f = document.getElementById('form-settings'); f.semSuspender.checked = false; f.requestSubmit ? f.requestSubmit() : f.submit(); true`); await sleep(800);
  await ui(`avisarAcordado(); true`); await sleep(500);
  check(await ui(`cfg.settings.semSuspender === false`) && await ui(`api.acordadoEstado()`) === false, 'Desligado nas Configurações: o PC pode suspender');
  console.log(`RESULTADO: ${ok}/${n} passaram`); quit();
};
