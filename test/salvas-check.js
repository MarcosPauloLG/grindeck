'use strict';
// Contas salvas: remover guarda a conta, a janela de nova conta mostra, "Colocar de volta"
// traz com a mesma pasta de login, e uma conta antiga achada na pasta de dados aparece.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shot = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  try {
    await sleep(5000);
    const antiga = await ui(`(cfg.removedPanels || []).map((x) => x.gameId + ':' + x.partition).join(',')`);
    check('Conta antiga achada na pasta entra nas salvas', antiga === 'pokeafk:persist:painel-antiga1', antiga);
    check('Pasta de teste sem login não entra', !/semlogin/.test(antiga));
    // Remover a conta 1 sem apagar.
    await ui(`removePanel(views.get('a1')); true`);
    await sleep(400);
    check('Por padrão não apaga o login', await ui(`!document.getElementById('confirm-check').checked`));
    await ui(`document.getElementById('confirm-ok').click(); true`);
    await sleep(600);
    check('Conta saiu e foi guardada', await ui(`!cfg.panels.some((p) => p.id === 'a1') && cfg.removedPanels.some((p) => p.id === 'a1' && p.partition === 'persist:painel-a1')`));
    await ui(`openPanelDialog(null, 'pokeafk'); true`);
    await sleep(400);
    const lista = await ui(`[...document.querySelectorAll('#salvas .salva .nm')].map((e) => e.textContent).join(' | ')`);
    check('Janela de nova conta mostra as salvas do jogo', !document_hidden_dummy() && /Conta 1/.test(lista) && /Conta salva/.test(lista), lista);
    await shot('salvas.png');
    await ui(`openPanelDialog(null, 'pokemoon'); true`); await sleep(300);
    check('Outro jogo não mostra as do PokeAFK', await ui(`document.getElementById('salvas').hidden`));
    await ui(`document.getElementById('dlg-panel').close(); openPanelDialog(null, 'pokeafk'); true`); await sleep(300);
    await ui(`[...document.querySelectorAll('#salvas .salva')].find((r) => /Conta 1/.test(r.textContent)).querySelector('[data-voltar]').click(); true`);
    await sleep(800);
    check('Colocar de volta: mesma conta e mesmo login', await ui(`cfg.panels.some((p) => p.id === 'a1' && p.partition === 'persist:painel-a1' && p.name === 'Conta 1') && views.has('a1') && !cfg.removedPanels.some((p) => p.id === 'a1')`));
    // Conta achada na pasta volta com as lives das outras contas e o botão Lives funciona.
    await ui(`openPanelDialog(null, 'pokeafk'); true`); await sleep(300);
    await ui(`document.querySelector('#salvas .salva [data-voltar]').click(); true`); await sleep(800);
    const lv = await ui(`(() => { const p = cfg.panels.find((x) => x.partition === 'persist:painel-antiga1'); return p ? [p.name, p.lives.on, p.lives.rewardKick].join(' | ') : 'nao voltou'; })()`);
    check('Conta achada volta com nome livre e lives ligadas', /^Conta d+ | true | pokeAFK/.test(lv), lv);
    const dlg = await ui(`(() => { try { openLivesConfig('pokeafk'); const n = document.querySelectorAll('#form-lives tr[data-id]').length; document.querySelector('#form-lives').closest('dialog').close(); return n; } catch (e) { return String(e); } })()`);
    check('Botão Lives abre com todas as contas', dlg === 3, String(dlg));
    // Apagar de vez: remove a antiga de novo e apaga da lista.
    await ui(`removePanel(views.get(cfg.panels.find((x) => x.partition === 'persist:painel-antiga1').id)); true`); await sleep(300);
    await ui(`document.getElementById('confirm-ok').click(); true`); await sleep(1500);
    await ui(`openPanelDialog(null, 'pokeafk'); true`); await sleep(1000);
    await ui(`document.querySelector('#salvas .salva [data-apagar]').click(); true`); await sleep(1000);
    await ui(`document.getElementById('confirm-ok').click(); true`); await sleep(1500);
    check('Apagar tira da lista e não volta mais', await ui(`cfg.removedPanels.length === 0 && cfg.apagadas.includes('persist:painel-antiga1') && document.getElementById('salvas').hidden`));
    await ui(`document.getElementById('dlg-panel').close(); true`);
    // Remover marcando "apagar de vez": não guarda.
    await ui(`removePanel(views.get('a2')); true`); await sleep(300);
    await ui(`document.getElementById('confirm-check').checked = true; document.getElementById('confirm-ok').click(); true`); await sleep(600);
    check('Remover apagando de vez não guarda', await ui(`!cfg.removedPanels.some((p) => p.id === 'a2')`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
function document_hidden_dummy() { return false; }
