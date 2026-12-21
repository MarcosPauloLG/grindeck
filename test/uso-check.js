'use strict';
const fs = require('fs'); const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const URL_P = process.env.GRINDECK_NUVEM;
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message);
  let ok = 0, n = 0; const check = (c, nome, d = '') => { n++; if (c) ok++; console.log((c ? 'PASS' : 'FAIL') + '  ' + nome + (d ? `  (${d})` : '')); };
  const ver = (senha) => fetch(`${URL_P}/v1/uso/resumo`, { method: 'POST', headers: { Authorization: `Bearer ${encodeURIComponent(senha)}` } });
  const resumo = async () => (await ver('senha-de-teste-ção')).json();
  const mandar = (o) => fetch(`${URL_P}/v1/uso`, { method: 'POST', body: JSON.stringify(o) });
  const foto = async (nome) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, nome), (await win.webContents.capturePage()).toPNG());
  try {
    await sleep(5000);
    check((await ver('errada')).status === 401, 'Senha errada não abre');
    check(await ui(`!!document.getElementById('uso-aviso')`) === true, 'Pergunta aparece');
    await foto('aviso.png');
    await sleep(17000); // passa do envio automático (20 s)
    check((await resumo()).hoje === 0, 'Nada é enviado antes de responder');
    await ui(`document.querySelector('[data-uso="sim"]').click(); true`); await sleep(2000);
    let r = await resumo();
    check(r.hoje === 1 && r.semana === 1 && r.mes === 1 && r.versoes.length === 1, 'Aceitou: conta 1 pessoa', JSON.stringify(r));
    check(await ui(`!document.getElementById('uso-aviso') && cfg.settings.contarUso === true && document.getElementById('uso-cfg').checked`) === true, 'Resposta fica guardada');
    await ui(`api.usoMudar(true)`);
    check((await resumo()).hoje === 1, 'Mesma pessoa não conta duas vezes no dia');
    check((await mandar({ id: 'a'.repeat(32), v: '0.9.0' })).status === 200 && (await resumo()).hoje === 2, 'Outra pessoa soma');
    check((await mandar({ id: 'x', v: '1' })).status === 400 && (await mandar({ id: 'b'.repeat(32), v: '<b>' })).status === 400, 'Dado estranho é recusado');
    await ui(`document.getElementById('uso-cfg').click(); true`); await sleep(500);
    check(await ui(`cfg.settings.contarUso === false`) === true && !fs.existsSync(path.join(process.env.MULTIIDLE_DATA, 'uso.json')), 'Desligar apaga o código do PC');
    await win.loadURL(`${URL_P}/uso`);
    await ui(`document.getElementById('s').value = 'senha-de-teste-ção'; document.getElementById('f').requestSubmit(); true`); await sleep(1500);
    check(await ui(`document.getElementById('h').textContent`) === '2', 'Página com senha mostra o número');
    await foto('pagina.png');
  } catch (e) { check(false, 'Erro', e.stack); }
  console.log(`RESULTADO: ${ok}/${n} passaram`); quit();
};
