'use strict';

// Ferramentas de caçada com os dados reais dos jogos (sem login): Pokemoon e
// PokeAFK. Digita nível/Pokémon e confere rota, drop, tipagem e TMs. Tira prints.
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

module.exports = async function huntCheck({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shot = async (n) => fs.writeFileSync(path.join(out, n), (await win.capturePage()).toPNG());
  const set = (name, val) => ui(`(() => { const e = document.querySelector('#hunt-body [name="${name}"]'); e.value = ${JSON.stringify(val)}; e.dispatchEvent(new Event('${name === 'poke' ? 'change' : 'input'}', { bubbles: true })); return true; })()`);
  try {
    await sleep(3000);
    await ui(`selectGame('pokemoon'); true`);
    await sleep(300);
    check('Botão Caçadas aparece no Pokemoon', await ui(`!document.getElementById('btn-hunt').hidden`));
    await ui(`document.getElementById('btn-hunt').click(); true`);
    let base = '';
    for (let i = 0; i < 40 && !/áreas/.test(base); i++) { await sleep(500); base = await ui(`document.getElementById('hunt-base').textContent`); }
    // Desde 12/2026 o Pokemoon só manda as áreas para conta logada (a conta de teste não tem login).
    if (!/\d+ áreas/.test(base)) {
      const msg = await ui(`document.getElementById('hunt-body').textContent`);
      check('Sem login no Pokemoon: avisa para entrar com uma conta logada', /logada|entre no jogo/i.test(msg), msg.slice(0, 120));
      return;
    }
    check('Carrega as áreas do Pokemoon', /\d+ áreas/.test(base), base);
    await sleep(800);
    await set('poke', 'Tyranitar');
    await set('nivel', '823');
    await set('ate', '1000');
    await sleep(500);
    const tipos = await ui(`[...document.querySelectorAll('#hunt-body .hmeus input:checked')].map((i) => i.value).join(',')`);
    check('Tyranitar marca Pedra/Sombrio', tipos === 'rock,dark' || tipos === 'dark,rock', tipos);
    const agora = await ui(`document.querySelectorAll('#hunt-out .harea').length`);
    check('Mostra áreas e rota', agora >= 3, `${agora} cartões`);
    const ruins = await ui(`[...document.querySelectorAll('#hunt-out .harea.bad')].length`);
    check('Sem desvantagem por padrão', ruins === 0, `${ruins}`);
    const imgs = await ui(`[...document.querySelectorAll('#hunt-out img.hspr')].filter((i) => i.complete && i.naturalWidth > 0).length`);
    check('Mostra imagens dos Pokémon', imgs > 0, `${imgs}`);
    const passos = await ui(`[...document.querySelectorAll('#hunt-out .hstep')].map((e) => e.textContent).slice(0, 4).join(' | ')`);
    console.log('rota: ' + passos);
    await shot('hunt-moon-plano.png');
    await ui(`document.querySelector('#hunt-body').scrollIntoView(); document.querySelector('#dlg-hunt').scrollTop = 700; true`);
    await sleep(300);
    await shot('hunt-moon-plano2.png');

    await ui(`document.querySelector('#hunt-tabs [data-tab="drop"]').click(); true`);
    await sleep(300);
    await set('q', 'fire stone');
    await sleep(300);
    const drop = await ui(`document.querySelectorAll('#hunt-out .harea').length`);
    check('Buscar drop acha áreas', drop > 0, `${drop}`);
    await shot('hunt-moon-drop.png');

    await ui(`document.querySelector('#hunt-tabs [data-tab="tipo"]').click(); true`);
    await sleep(300);
    await ui(`(() => { for (const v of ['rock', 'dark']) { const i = document.querySelector('#hunt-body .hmeus input[value="' + v + '"]'); i.checked = true; } document.querySelector('#hunt-body .hmeus').dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(300);
    const tip = await ui(`[...document.querySelectorAll('#hunt-out .pkcard b')].map((b) => b.textContent).join(', ')`);
    check('Filtro Pedra+Sombrio acha Tyranitar', /Tyranitar/.test(tip), tip.slice(0, 120));
    await ui(`(() => { const i = document.querySelector('#hunt-body .hmeus input[value="dark"]'); i.checked = false; document.querySelector('#hunt-body .hmeus').dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(300);
    const so = await ui(`[...document.querySelectorAll('#hunt-out .pkcard')].map((c) => c.textContent).filter((t) => !/Pedra/.test(t)).length`);
    const tot = await ui(`document.querySelectorAll('#hunt-out .pkcard').length`);
    check('Só Pedra: todos com Pedra (1 ou 2 tipos)', tot > 0 && so === 0, tot + ' cartões');
    await shot('hunt-moon-tipo1.png');
    await shot('hunt-moon-tipo.png');

    await ui(`document.querySelector('#hunt-tabs [data-tab="tm"]').click(); true`);
    await sleep(300);
    await ui(`(() => { const i = document.querySelector('#hunt-body [name="tmt"][value="fire"]'); i.checked = true; i.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(300);
    check('TMs de Fogo em cartões', await ui(`document.querySelectorAll('#hunt-out .tmcard').length`) > 0);
    check('TMs sem "Onde conseguir"', !(await ui(`document.getElementById('hunt-body').innerText`)).includes('Onde conseguir'));
    await shot('hunt-moon-tm.png');
    await ui(`document.getElementById('dlg-hunt').close(); true`);

    // PokeAFK
    await ui(`selectGame('pokeafk'); true`);
    await sleep(300);
    await ui(`document.getElementById('btn-hunt').click(); true`);
    base = '';
    for (let i = 0; i < 60 && !/caçadas/.test(base); i++) { await sleep(500); base = await ui(`document.getElementById('hunt-base').textContent`); }
    check('Carrega as caçadas do PokeAFK', /\d+ caçadas/.test(base), base);
    await sleep(800);
    await set('poke', 'Golem');
    await set('nivel', '96');
    await set('ate', '130');
    await sleep(500);
    const t2 = await ui(`[...document.querySelectorAll('#hunt-body .hmeus input:checked')].map((i) => i.value).join(',')`);
    check('Golem marca Pedra/Terra', /rock/.test(t2) && /ground/.test(t2), t2);
    const lv = await ui(`[...document.querySelectorAll('#hunt-out .harea')].slice(0, 5).map((a) => a.querySelector('.hsub').textContent).join(' | ')`);
    console.log('afk: ' + lv.slice(0, 300));
    check('PokeAFK mostra caçadas', await ui(`document.querySelectorAll('#hunt-out .harea').length`) >= 3);
    await shot('hunt-afk.png');
  } catch (e) {
    check('Erro inesperado', false, e.stack);
  } finally {
    console.log(`RESULTADO: ${results.filter(Boolean).length}/${results.length} passaram`);
    quit();
  }
};
