'use strict';
// RMT: botão, quadro das contas do Pokemoon, conta (saldo/h × taxa) e taxa salva.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') { results.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`); }
module.exports = async function rmtCheck({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  try {
    await sleep(3000);
    await ui(`selectGame('pokemoon'); true`);
    await sleep(300);
    check('Botão RMT aparece no Pokemoon', await ui(`!document.getElementById('btn-rmt').hidden`));
    check('Conta padrão: 1.000 ouro/h × 0,05 = R$ 50', await ui(`rmtHora(1000)`) === 50);
    await ui(`document.getElementById('btn-rmt').click(); true`);
    await sleep(1500);
    const linhas = await ui(`document.querySelectorAll('#rmt-body tbody tr').length`);
    check('Lista só as 2 contas do Pokemoon', linhas === 2, String(linhas));
    check('Taxa aparece 0,05', await ui(`document.getElementById('rmt-rate').value`) === '0,05');
    await ui(`(() => { const s = document.getElementById('rmt-per'); s.value = '1000'; s.dispatchEvent(new Event('change')); return true; })()`);
    await sleep(300);
    check('Por 1 mil de ouro: 1.000 ouro/h = R$ 0,05', Math.abs(await ui(`rmtHora(1000)`) - 0.05) < 1e-9);
    check('Taxa salva na config', await ui(`cfg.settings.rmtPer === 1000 && cfg.settings.rmtRate === 0.05`));
    await ui(`(() => { const s = document.getElementById('rmt-per'); s.value = '1'; s.dispatchEvent(new Event('change')); const r = document.getElementById('rmt-rate'); r.value = '0.05'; r.dispatchEvent(new Event('change')); return true; })()`);
    await sleep(300);
    check('Aceita 0.05 com ponto', await ui(`cfg.settings.rmtRate`) === 0.05);
    check('Formata em reais', /R\$\s?50,00/.test(await ui(`brl(rmtHora(1000))`)));
    fs.writeFileSync(path.join(out, 'rmt.png'), (await win.capturePage()).toPNG());
    await ui(`selectGame('all'); true`); await sleep(300);
    check('RMT some fora do Pokemoon', await ui(`getComputedStyle(document.getElementById('btn-rmt')).display === 'none'`));
    await ui(`selectGame('pokemoon'); true`); await sleep(300);
    check('RMT visível no Pokemoon', await ui(`getComputedStyle(document.getElementById('btn-rmt')).display !== 'none'`));
    await ui(`selectGame('pokeafk'); true`); await sleep(300);
    check('RMT some no PokeAFK', await ui(`getComputedStyle(document.getElementById('btn-rmt')).display === 'none'`));
    check('Caçadas continua no PokeAFK', await ui(`getComputedStyle(document.getElementById('btn-hunt')).display !== 'none'`));
    await ui(`selectGame('pokemoon'); true`); await sleep(300);
    check('Item no menu da conta', await ui(`(() => { openPanelMenu([...views.values()][0], document.body); const t = document.body.innerText.includes('Dinheiro real (RMT)'); closeMenu(); return t; })()`));
  } catch (e) { check('Erro inesperado', false, e.stack); } finally {
    console.log(`RESULTADO: ${results.filter(Boolean).length}/${results.length} passaram`);
    quit();
  }
};
