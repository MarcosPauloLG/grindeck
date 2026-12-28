'use strict';
// Configurações → Criar conta: links de indicação.
// O link do PokeIdle é trocado por um de teste para não abrir o site de verdade.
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
    const links = await ui(`REF_LINKS.map((r) => r.gameId + ' ' + r.url).join(' | ')`);
    check('Sete links, cada um no seu jogo', /pokeidle https:\/\/pokeidle\.io\/\?ref=U82MTFW/.test(links) && /pokeafk https:\/\/pokeafk\.io\/r\/25c859b85c/.test(links) && /pokemoon https:\/\/idlepokemoon\.com\.br\/login\?ref=HSBRPXC/.test(links) && /grandline https:\/\/grandline\.idleverse\.online\/play\?ref=CXRX-PTAQ/.test(links) && /valoridle https:\/\/valoridle\.com\.br\/\?ref=QVQLGEY/.test(links) && /pokehunt https:\/\/pokehunt\.com\.br\/\?r=LoboMarz/.test(links) && /narutoidle https:\/\/narutoidleonline\.com\/\?ref=lobomarz/.test(links) && !/farmricochet/.test(links), links);
    await ui(`REF_LINKS[0].url = 'https://example.com/?ref=teste'; true`);
    await ui(`document.getElementById('btn-settings').click(); true`); await sleep(500);
    await ui(`document.querySelector('.cfg-tab[data-sec="indique"]').click(); true`); await sleep(400);
    check('Aba Criar conta mostra os 7 jogos', await ui(`document.querySelectorAll('#ref-lista .ref-item').length`) === 7);
    check('Só uma seção visível', await ui(`[...document.querySelectorAll('.cfg-sec')].filter((s) => getComputedStyle(s).display !== 'none').length`) === 1);
    await foto('ref.png');
    // PIX: saiu da barra lateral e fica em Configurações → Apoiar.
    check('PIX não fica mais na barra lateral', await ui(`!document.querySelector('#sidebar .doar')`));
    await ui(`document.querySelector('.cfg-tab[data-sec="apoiar"]').click(); true`); await sleep(600);
    check('Aba Apoiar mostra o QR code', await ui(`(() => { const i = document.querySelector('.cfg-sec[data-sec="apoiar"] .doar-qr'); return !!i && i.complete && i.naturalWidth > 100 && i.offsetWidth > 100; })()`));
    await foto('apoiar.png');
    await ui(`document.querySelector('.cfg-tab[data-sec="indique"]').click(); true`); await sleep(300);
    const antes = await ui(`cfg.panels.filter((p) => p.gameId === 'pokeidle').length`);
    await ui(`document.querySelector('#ref-lista .ref-item .btn.primary').click(); true`); await sleep(1500);
    const nova = await ui(`(() => { const p = cfg.panels.filter((x) => x.gameId === 'pokeidle').pop(); const v = views.get(p.id); return { n: cfg.panels.filter((x) => x.gameId === 'pokeidle').length, src: v.wv.getAttribute('src'), url: p.url, sel: cfg.selectedGame, dlg: document.getElementById('dlg-settings').open }; })()`);
    check('Criar conta abre uma conta nova no link', nova.n === antes + 1 && nova.src === 'https://example.com/?ref=teste' && nova.sel === 'pokeidle' && !nova.dlg, JSON.stringify(nova));
    check('O início da conta continua sendo o jogo', nova.url === 'https://pokeidle.io/app', nova.url);
    await sleep(1000);
    await foto('ref-conta.png');
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
