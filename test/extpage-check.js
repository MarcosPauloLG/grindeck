'use strict';
// Página Extensões (versão experimental): liga/desliga por conta e catálogo.
const fs = require('fs');
const path = require('path');
const { session } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const carregada = (part) => (session.fromPartition(part).extensions || session.fromPartition(part)).getAllExtensions().some((x) => x.name === 'Extensao Teste');
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  try {
    await sleep(5000);
    check('Extensão de teste carregada nas duas contas', carregada('persist:painel-a1') && carregada('persist:painel-a3'));
    await ui(`document.getElementById('game-ext').click(); true`);
    await sleep(1000);
    check('Página Extensões abre', await ui(`!!document.querySelector('.ext-hero') && document.getElementById('view-title').textContent.includes('Extensões')`).catch(() => false));
    check('Mostra a instalada com uma ficha por conta', await ui(`document.querySelectorAll('.ext-chip').length`) === 4);
    check('Catálogo só com Outra extensão', !/uBlock|Dark Reader/.test(await ui(`document.getElementById('inicio').textContent`)) && /Outra extensão/.test(await ui(`document.getElementById('inicio').textContent`)));
    await ui(`document.querySelector('.ext-chip[data-part="persist:painel-a3"]').click(); true`);
    await sleep(1200);
    check('Desligar numa conta tira só dela', carregada('persist:painel-a1') && !carregada('persist:painel-a3'));
    check('Ficha da conta fica apagada', await ui(`!document.querySelector('.ext-chip[data-part="persist:painel-a3"]').classList.contains('on')`));
    fs.writeFileSync(path.join(out, 'extensoes.png'), (await win.capturePage()).toPNG());
    await ui(`document.querySelector('.ext-chip[data-part="persist:painel-a3"]').click(); true`);
    await sleep(1200);
    check('Ligar de novo volta na conta', carregada('persist:painel-a3'));
    await ui(`(() => { const s = document.querySelector('[data-eon]'); s.checked = false; s.dispatchEvent(new Event('change', { bubbles: true })); return true; })()`);
    await sleep(1200);
    check('Chave geral desliga em todas', !carregada('persist:painel-a1') && !carregada('persist:painel-a3'));
    await ui(`document.getElementById('game-home').click(); true`);
    await sleep(600);
    check('Voltar ao Início', await ui(`!!document.querySelector('.ini-monitor') && document.getElementById('view-title').textContent.includes('Início')`).catch(() => false));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
