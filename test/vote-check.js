'use strict';

// Menu de votar: votar no Brave com perfil por conta, e ainda dentro do app.
// Abre o Brave de verdade com um perfil de teste (na pasta de dados temporária).
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

module.exports = async function voteCheck({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const data = process.env.MULTIIDLE_DATA;
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  try {
    await sleep(4000);
    check('Achou o Brave', await ui(`api.voteBrowserName()`) === 'Brave');
    await ui(`selectGame('pokeafk'); true`);
    await sleep(300);
    await ui(`openVote(document.getElementById('btn-vote')); true`);
    await sleep(300);
    const labels = await ui(`[...document.querySelectorAll('#popover button')].map((b) => b.textContent)`);
    console.log('menu: ' + labels.join(' | '));
    check('Menu: votar com cada conta no Brave', labels[0] === 'Votar com Conta A (Brave)' && labels[1] === 'Votar com Conta B (Brave)');
    check('Menu: todas no Brave', labels.some((l) => /todas \(Brave/.test(l)));
    check('Menu: ainda vota dentro do app', labels.some((l) => /dentro do app/.test(l)));
    check('Menu: sem "Colar login"', !labels.some((l) => /Colar login/.test(l)));
    fs.writeFileSync(path.join(out, 'vote-menu.png'), (await win.capturePage()).toPNG());
    await ui(`closeMenu(); true`);

    check('Recusa link file:', (await ui(`api.voteOpenBrowser('file:///C:/Windows/notepad.exe', 'Conta A', 'a1')`)).ok === false);

    // Abre de verdade com a Conta A e confere o perfil criado
    const r = await ui(`api.voteOpenBrowser('https://topidle.com/jogo/pokeafk-445391', 'Conta A', 'a1')`);
    check('Abre o Brave com a Conta A', r.ok && r.browser === 'Brave', JSON.stringify(r));
    const prof = path.join(data, 'navegador', 'conta-a');
    let made = false;
    for (let i = 0; i < 20 && !made; i++) { await sleep(500); made = fs.existsSync(path.join(prof, 'Local State')) || fs.existsSync(path.join(prof, 'Default')); }
    check('Perfil da Conta A criado na pasta de dados', made, prof);
  } catch (e) {
    check('Erro inesperado', false, e.stack);
  } finally {
    console.log(`RESULTADO: ${results.filter(Boolean).length}/${results.length} passaram`);
    quit();
  }
};
