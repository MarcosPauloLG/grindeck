'use strict';
const fs = require('fs'); const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message);
  let ok = 0, n = 0; const check = (c, nome) => { n++; if (c) ok++; console.log((c ? 'PASS' : 'FAIL') + '  ' + nome); };
  await sleep(5000);
  const r = await ui(`(async () => {
    const p1 = cfg.panels[0], p2 = cfg.panels[1];
    p1.lives = Object.assign({}, p1.lives, { on: true }); p2.lives = Object.assign({}, p2.lives, { on: true });
    const fake = (k, p, site, ch, bal, login) => liveViews.set(k, { key: k, p, site, channel: ch, balance: bal, loggedIn: login, el: document.createElement('div') });
    fake('t1', p1, 'twitch', 'canalTwitch', 12500, true); fake('k1', p1, 'kick', 'canalKick', 800, false);
    abrirInicio('inicio'); renderInicio(); await new Promise((r) => setTimeout(r, 600));
    const c1 = document.querySelector('.ini-conta[data-conta="' + p1.id + '"] .ini-lives-conta');
    const c2 = document.querySelector('.ini-conta[data-conta="' + p2.id + '"] .ini-lives-conta');
    const c3 = cfg.panels[2] && document.querySelector('.ini-conta[data-conta="' + cfg.panels[2].id + '"] .ini-lives-conta');
    const out = { t1: c1 && c1.textContent, n1: c1 && c1.querySelectorAll('.farm-live').length, warn: c1 && !!c1.querySelector('.farm-live.warn'), t2: c2 && c2.textContent, sem3: !c3 };
    c1 && c1.closest('.ini-conta').scrollIntoView({ block: 'center' });
    return out; })()`);
  console.log(JSON.stringify(r));
  check(r.n1 === 2, 'Conta com 2 lives mostra as 2 no card');
  check(/canalTwitch/.test(r.t1) && /12,5 mil|12\.5|12,5/.test(r.t1), 'Mostra canal e saldo');
  check(r.warn && /sem login/.test(r.t1), 'Live sem login fica marcada');
  check(/Nenhum canal/.test(r.t2 || ''), 'Lives ligadas sem ninguém ao vivo: avisa');
  check(r.sem3, 'Conta sem lives ligadas não mostra o bloco');
  await sleep(400); fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'lives-card.png'), (await win.capturePage()).toPNG());
  console.log(`RESULTADO: ${ok}/${n} passaram`); quit();
};
