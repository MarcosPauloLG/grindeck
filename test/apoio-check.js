'use strict';
// Apoiar: botão na barra lateral, aba nova, cartão só com link, links travados.
const fs = require('fs');
const path = require('path');
const { clipboard } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shot = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  try {
    await sleep(4000);
    await ui('setCollapsed(false); true'); await sleep(400); // a barra começa só com os ícones
    check('Botão Apoiar na barra lateral aberta', await ui(`!!document.getElementById('btn-apoiar') && document.getElementById('btn-apoiar').offsetHeight > 0`));
    check('Botão roxo Apoiar na barra de cima', await ui(`(() => { const b = document.getElementById('btn-apoiar-top'); return !!b && b.offsetHeight > 0 && /Apoiar/.test(b.title) && getComputedStyle(b).backgroundColor === 'rgb(124, 58, 237)'; })()`));
    await ui(`document.getElementById('btn-apoiar-top').click(); true`);
    await sleep(600);
    check('Abre as Configurações na aba Apoiar', await ui(`document.getElementById('dlg-settings').open && document.querySelector('#dlg-settings .cfg-sec.on').dataset.sec === 'apoiar'`));
    check('PIX com QR code', await ui(`document.querySelector('.apoio-card.pix .doar-qr').naturalWidth > 0`));
    check('Com o link, o cartão do Mercado Pago aparece', await ui(`!document.getElementById('apoio-cartao').hidden && getComputedStyle(document.getElementById('apoio-cartao')).display !== 'none'`));
    check('Link de fora não abre', await ui(`api.apoioAbrir('https://exemplo.invalid')`) === false && await ui(`api.apoioAbrir('__proto__')`) === false);
    check('Cartão e GitHub liberados', JSON.stringify(await ui(`api.apoioLinks()`)) === '["cartao","github"]');
    await shot('apoiar.png');
    await ui(`document.getElementById('dlg-settings').close(); true`); await sleep(300); await shot('apoiar-barra.png');
    await ui(`document.getElementById('btn-apoiar').click(); true`); await sleep(400);
    // O Chromium só copia com a página em foco; no teste a janela pode abrir atrás de outra.
    win.webContents.debugger.attach('1.3');
    await win.webContents.debugger.sendCommand('Emulation.setFocusEmulationEnabled', { enabled: true });
    await clipboard.writeText('');
    await ui(`document.querySelector('[data-apoio-copiar]').click(); true`);
    await sleep(500);
    const cb = await clipboard.readText();
    check('Contar para os amigos copia o link', cb === 'https://github.com/MarcosPauloLG/grindeck' && /copiado/.test(await ui(`document.getElementById('apoio-msg').textContent`)), cb);
    await ui(`document.querySelector('[data-apoio-ir="indique"]').click(); true`);
    await sleep(400);
    check('Criar conta pelo link vai para a aba Criar conta', await ui(`document.querySelector('#dlg-settings .cfg-sec.on').dataset.sec === 'indique'`));
    // Prévia de como fica com o link do cartão
    await ui(`cfgSecao('apoiar'); document.getElementById('apoio-cartao').hidden = false; true`);
    await sleep(400);
    await shot('apoiar-com-cartao.png');
    await ui(`(() => { const i = document.getElementById('cfg-busca'); i.value = 'mercado pago'; i.dispatchEvent(new Event('input')); return true; })()`);
    await sleep(300);
    check('Busca "mercado pago" acha o Apoiar', await ui(`document.querySelector('#dlg-settings .cfg-sec[data-sec="apoiar"]').classList.contains('achou')`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
