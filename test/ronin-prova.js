'use strict';
// Prova manual com a extensão oficial da Ronin (pasta em RONIN_DIR), sem carteira nenhuma:
// instala, liga numa conta só, abre a carteira e clica em "Entrar com Ronin Wallet" num jogo de verdade.
const fs = require('fs');
const path = require('path');
const { session, webContents, BrowserWindow } = require('electron');
const extensions = require('../src/extensions');
const ronin = require('../src/ronin');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const tem = (part) => session.fromPartition(part).extensions.getAllExtensions().some((x) => x.id === ronin.ID);
const janelas = () => BrowserWindow.getAllWindows().filter((w) => !w.isDestroyed() && w.webContents.getURL().startsWith('chrome-extension://'));
const texto = (w) => w.webContents.executeJavaScript('document.body.innerText.replace(/\\s+/g, " ").slice(0, 260)').catch((e) => e.message);
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const foto = async (w, n) => fs.writeFileSync(path.join(out, n), (await w.webContents.capturePage()).toPNG());
  const erros = [];
  try {
    await sleep(3500);
    const p1 = 'persist:painel-r1'; const p2 = 'persist:painel-r2';
    const add = extensions.addFolder(process.env.RONIN_DIR);
    check('Instalada com o id oficial', add.key === ronin.ID);
    await extensions.loadAll([p1, p2]);
    check('Começa desligada nas duas contas', !tem(p1) && !tem(p2));
    await ui('extAtualizar().then(() => { document.getElementById("game-ext").click(); return true; })');
    await sleep(900);
    await ui(`document.querySelector('.ext-chip[data-part="${p1}"]').click(); true`);
    await sleep(2500);
    check('Ligada só na conta escolhida', tem(p1) && !tem(p2));
    check('Não abre janela sozinha ao ligar', janelas().length === 0, String(janelas().length));
    await foto(win, 'pagina.png');
    await ui(`document.querySelector('[data-ronin-abrir="${p1}"]').click(); true`);
    await sleep(5000);
    for (const w of janelas()) { console.log('janela:', w.getTitle(), '|', w.webContents.getURL().slice(52, 150), '|', await texto(w)); await foto(w, `carteira-${w.id}.png`); }
    check('Abrir carteira mostra a janela da Ronin', janelas().length >= 1);
    for (const w of janelas()) w.close();
    await sleep(600);
    // O jogo
    await ui(`document.getElementById('game-home').click(); true`);
    await ui(`(() => { const b = [...document.querySelectorAll('[data-game], .game')].find((x) => /Ricochet/.test(x.textContent)); if (b) b.click(); return !!b; })()`);
    await sleep(1000);
    await sleep(6000);
    const jogo = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && w.session === session.fromPartition(p1));
    jogo.on('console-message', (e) => { if (e.level === 'error') erros.push(String(e.message).slice(0, 160)); });
    check('O jogo enxerga a Ronin', await jogo.executeJavaScript('typeof window.ronin?.provider?.request === "function"'));
    const clicar = () => jogo.executeJavaScript(`(() => { const b = [...document.querySelectorAll('button')].find((x) => /Ronin Wallet/.test(x.textContent)); if (!b) return false; b.click(); return true; })()`, true);
    check('Botão "Entrar com Ronin Wallet" clicado', await clicar());
    await sleep(6000);
    console.log('jogo:', (await jogo.executeJavaScript('document.body.innerText.replace(/\\s+/g, " ")')).slice(80, 460));
    for (const w of janelas()) { console.log('janela:', w.getTitle(), '|', w.webContents.getURL().slice(52, 150), '|', await texto(w)); await foto(w, `pedido-${w.id}.png`); }
    check('O jogo abre a janela da carteira', janelas().length >= 1);
    await foto(win, 'jogo.png');
    console.log('erros do jogo:', JSON.stringify(erros));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
