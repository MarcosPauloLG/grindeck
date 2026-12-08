'use strict';
// Configurações novas (seções) e barra flutuante de consumo.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const foto = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  try {
    await sleep(5000);
    await ui(`document.getElementById('dlg-novidades').open && document.getElementById('dlg-novidades').close(); true`);
    // Configurações
    await ui(`document.getElementById('btn-settings').click(); true`); await sleep(600);
    check('Abre as configurações', await ui(`document.getElementById('dlg-settings').open`));
    check('Começa em Aparência', await ui(`document.querySelector('.cfg-sec.on').dataset.sec`) === 'aparencia');
    await foto('cfg-aparencia.png');
    await ui(`document.querySelector('.cfg-tab[data-sec="desempenho"]').click(); true`); await sleep(400);
    check('Troca para Desempenho', await ui(`document.querySelector('.cfg-sec.on').dataset.sec === 'desempenho' && document.querySelector('[name=gameLite]').offsetParent !== null`));
    check('Só uma seção visível', await ui(`[...document.querySelectorAll('.cfg-sec')].filter((s) => getComputedStyle(s).display !== 'none').length`) === 1);
    check('Chave com o valor salvo', await ui(`document.querySelector('[name=gameLite]').checked === !!cfg.settings.gameLite`));
    await foto('cfg-desempenho.png');
    // Liga uma opção, salva e confere.
    const antes = await ui(`!!cfg.settings.ecoOffscreen`);
    await ui(`document.querySelector('[name=ecoOffscreen]').closest('label').click(); true`); await sleep(200);
    await ui(`document.querySelector('#form-settings [type=submit]').click(); true`); await sleep(800);
    check('Salvar grava a opção', await ui(`!!cfg.settings.ecoOffscreen`) === !antes);
    for (const sec of ['janela', 'atualizacoes', 'dados', 'extensoes', 'sobre']) {
      await ui(`document.getElementById('btn-settings').click(); true`); await sleep(400);
      await ui(`document.querySelector('.cfg-tab[data-sec="${sec}"]').click(); true`); await sleep(300);
      await foto(`cfg-${sec}.png`);
      await ui(`document.querySelector('#dlg-settings [data-close]').click(); true`); await sleep(200);
    }
    check('Dados mostra a pasta', (await ui(`document.getElementById('data-path').textContent`)).length > 3);
    // Consumo
    // A janela de teste fica fora da tela (o app a trata como escondida e para de medir).
    await ui(`appHidden = false; pollMetrics(); true`);
    check('Botão de consumo visível', await ui(`document.getElementById('btn-consumo').offsetParent !== null`));
    await ui(`document.getElementById('btn-consumo').click(); true`);
    let ok = false;
    for (let i = 0; i < 20 && !ok; i++) { await sleep(500); ok = await ui(`!!document.querySelector('#consumo-corpo .ini-gauge')`); }
    check('Barra desce com CPU e RAM', ok && await ui(`document.getElementById('consumo-flutuante').classList.contains('on')`));
    await sleep(3000);
    check('Lista as contas que mais gastam', await ui(`document.querySelectorAll('#consumo-corpo .consumo-conta').length`) >= 1);
    await ui(`selectGame('pokeafk'); true`); await sleep(1500);
    check('Continua aberta ao trocar de aba', await ui(`document.getElementById('consumo-flutuante').classList.contains('on')`));
    await foto('consumo.png');
    await ui(`document.getElementById('consumo-fechar').click(); true`); await sleep(400);
    check('Fecha no X', !(await ui(`document.getElementById('consumo-flutuante').classList.contains('on')`)));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
