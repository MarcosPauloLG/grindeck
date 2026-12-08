'use strict';
// Precificar: botão só no PokeIdle; "Precificar o que copiei" abre o precificador com a ficha.
const fs = require('fs');
const path = require('path');
const { clipboard } = require('electron');
const prazo = (p) => Promise.race([Promise.resolve(p), new Promise((r) => setTimeout(() => r('PRAZO'), 3000))]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const FICHA = `# Tyranitar — ficha do PokeIdle

- Espécie: Tyranitar (#248) — ROCK / DARK
- Shiny: não
- Nível: 2,432
- Potência: P3 (+10% em todos os stats)
- Qualidade: 1.776 (melhor que 100% dos nascimentos)
- Nota da Calculadora: 3.958 de 10 (Razoável)

| Stat | Base da espécie | Refino | IV (1–32) | Stat atual (nível 2,432) |
|---|---|---|---|---|
| HP | 100 | 0 | 12 | 5,725 |
| ATK | 134 | +1 | 21 | 7,497 |
| DEF | 110 | 0 | 20 | 6,353 |
| SP.ATK | 95 | 0 | 27 | 6,311 |
| SP.DEF | 100 | 0 | 30 | 6,777 |
| SPD | 61 | 0 | 25 | 5,124 |

- Z-Move: nenhum (sem TM elemental)
- TM AoE: não`;
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  let antes = null;
  try {
    await sleep(4000);
    win.focus();
    antes = await prazo(clipboard.readText());
    await ui(`selectGame('pokeafk'); true`); await sleep(500);
    check('Sem botão no PokeAFK', await ui(`document.getElementById('btn-preco').hidden`));
    await ui(`selectGame('pokeidle'); true`); await sleep(500);
    check('Botão aparece no PokeIdle', await ui(`!document.getElementById('btn-preco').hidden`));
    await ui(`document.getElementById('btn-preco').click(); true`); await sleep(500);
    check('Abre a aba', await ui(`document.getElementById('dlg-preco').open && !!precoWv`));
    await prazo(clipboard.writeText('qualquer coisa'));
    await ui(`precoColar(); true`); await sleep(1500);
    check('Avisa quando não há ficha copiada', /Não achei/.test(await ui(`document.getElementById('preco-status').textContent`)));
    await prazo(clipboard.writeText(FICHA));
    await ui(`precoColar()`);
    let texto = '';
    for (let i = 0; i < 40 && !/Preço justo\s*\d/.test(texto); i++) { await sleep(500); texto = await ui(`precoWv.executeJavaScript('document.body.innerText')`).catch(() => ''); }
    const url = await ui(`precoWv.getURL()`);
    check('Abre com a ficha', /nome=Tyranitar/.test(url) && /nv=2432/.test(url), url + ' / ' + await ui(`document.getElementById('preco-status').textContent`) + ' / ' + await ui(`precoWv.executeJavaScript('typeof PokeIdleFicha')`));
    const preco = (texto.match(/Preço justo\s*([\d.]+)/) || [])[1];
    check('Mostra o preço justo', !!preco, `preço ${preco}`);
    // Mesma ficha de novo (o "#" não muda) ainda funciona.
    await ui(`precoColar()`); await sleep(1500);
    check('Repetir a mesma ficha', /Pronto/.test(await ui(`document.getElementById('preco-status').textContent`)));
    check('Sessão separada das contas', await ui(`precoWv.getAttribute('partition')`) === 'persist:precificador');
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'preco.png'), (await win.capturePage()).toPNG());
  } catch (e) { check('Erro', false, e.stack); } finally { if (typeof antes === 'string' && antes !== 'PRAZO') await prazo(clipboard.writeText(antes)).catch(() => {}); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
