'use strict';
// Guia inicial: aparece sozinho na instalação nova, passos, ações e "ver de novo".
const fs = require('fs');
const path = require('path');
const { BrowserWindow } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shot = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  const tit = () => ui(`document.getElementById('guia-tit').textContent`);
  const prox = () => ui(`document.getElementById('guia-prox').click(); true`);
  try {
    await sleep(5000);
    check('Abre sozinho na instalação nova', await ui(`document.getElementById('dlg-guia').open`));
    check('Começa nas boas-vindas', /Bem-vindo/.test(await tit()) && await ui(`document.getElementById('guia-voltar').hidden`));
    await shot('guia-1.png');
    await prox(); await sleep(200);
    check('Próximo vai para "Escolha os seus jogos"', /jogos/.test(await tit()) && /Passo 1 de 5/.test(await ui(`document.getElementById('guia-passo').textContent`)));
    await prox(); await sleep(200);
    check('Passo de contas tem o botão de adicionar', /contas/.test(await tit()) && await ui(`!document.getElementById('guia-acao').hidden`));
    await shot('guia-contas.png');
    await ui(`document.getElementById('guia-voltar').click(); true`); await sleep(200);
    check('Voltar funciona', /jogos/.test(await tit()));
    await ui(`document.querySelector('#guia-pontos [data-guia-ir="4"]').click(); true`); await sleep(200);
    check('Bolinhas levam ao passo', /Eco/.test(await tit()));
    await ui(`document.getElementById('guia-acao').click(); true`); await sleep(2000);
    const hud = BrowserWindow.getAllWindows().find((w) => w !== win && /Mini-HUD/.test(w.getTitle()));
    check('Botão do passo abre o Mini-HUD', !!hud);
    if (hud) hud.close();
    await prox(); await sleep(200);
    check('Último passo: celular e "Começar a usar"', /celular/i.test(await tit()) && await ui(`document.getElementById('guia-prox').textContent`) === 'Começar a usar' && await ui(`document.getElementById('guia-pular').hidden`));
    await prox(); await sleep(800);
    check('Fecha e vai para o Início', await ui(`!document.getElementById('dlg-guia').open && !!cfg.inicio`));
    await sleep(800);
    const cfgDisk = JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'config.json'), 'utf8'));
    check('Guarda que já viu (não abre de novo)', cfgDisk.settings && cfgDisk.settings.guiaVisto === true);
    await ui(`openSettings(); cfgSecao('sobre'); document.getElementById('btn-guia-rever').click(); true`); await sleep(400);
    check('Configurações → Sobre → Ver o guia de novo', await ui(`document.getElementById('dlg-guia').open && !document.getElementById('dlg-settings').open`) && /Bem-vindo/.test(await tit()));
    await ui(`document.getElementById('guia-pular').click(); true`); await sleep(300);
    check('Pular fecha', await ui(`!document.getElementById('dlg-guia').open`));
    await ui(`guiaAbrir(2); true`); await sleep(200);
    await ui(`document.getElementById('guia-acao').click(); true`); await sleep(500);
    check('Botão "Adicionar conta" abre a janela de nova conta', await ui(`!document.getElementById('dlg-guia').open && document.getElementById('dlg-panel').open`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
