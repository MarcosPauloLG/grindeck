'use strict';

// Modo leve dos jogos com contas reais: confere os modos de cada jogo, tira prints
// e deixa o app rodando SECS segundos para medir a CPU de fora.
// Resgates das lives em ensaio (sem confirmar).
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function check({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { const l = `${new Date().toLocaleTimeString('pt-BR')} ${s}`; console.log(l); log.push(l); fs.writeFileSync(path.join(out, 'gamelite-check.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  try {
    await sleep(3000);
    await R(`doRedeem = async (lv) => { lv.p.lives.lastRedeem[lv.site] = Date.now(); }; true`);
    if (process.env.GRID) await R(`(() => { cfg.layout = ${process.env.GRID}; applyLayout && applyLayout(); return true; })()`).catch(() => {});
    await sleep(90000);
    const st = await R(`Promise.all([...views.values()].map(async (v) => {
      const k = gameKind(v.p);
      const q = k === 'pokeafk' ? "(JSON.parse(localStorage.getItem('pokeafk.ui.settings')||'{}').perf)"
        : k === 'pokeidle' ? "(localStorage.getItem('cfg-ultra') + '/' + localStorage.getItem('cfg-economia') + ' ultraVisivel=' + !!document.querySelector('#ultra[aria-hidden=\\"false\\"]'))"
        : k === 'pokemoon' ? "(location.pathname + ' leve=' + localStorage.getItem('pmi_cfg_leve') + ' cobre=' + typeof window.IPM_COBRE)" : "''";
      const r = v.ready ? await v.wv.executeJavaScript(q).catch((e) => 'erro ' + e.message) : 'não pronto';
      const box = v.el.querySelector('.game-summary');
      return v.p.name + ' ' + v.p.gameId + ': ' + r + (box && !box.hidden ? ' | resumo: ' + box.innerText.replace(/\\s+/g, ' ').slice(0, 260) : '');
    }))`);
    for (const l of st || []) say(l);
    const img = await win.webContents.capturePage();
    fs.writeFileSync(path.join(out, 'gamelite-tela.png'), img.toPNG());
    say('print salvo');
    await sleep(Number(process.env.SECS || 120) * 1000);
    say('fim');
  } catch (e) {
    say('erro: ' + e.stack);
  } finally {
    quit();
  }
};
