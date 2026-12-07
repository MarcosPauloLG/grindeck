'use strict';

// Ensaio do resgate (sem clicar) com o bônus escolhido em cada conta, e foto da tela de Lives.
// O resgate automático fica desligado durante o teste.
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

module.exports = async function probe({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'twitch-probe5.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(45000).then(() => 'SEM RESPOSTA')]);
  try {
    win.show();
    await sleep(2500);
    await R('maybeRedeem = async () => {}; true');
    await sleep(8000);
    // PokeIdle: abre o kennzy direto na conta do PokeIdle (sem ligar nada na config)
    say(await R(`(() => { const p = cfg.panels.find(x => x.gameId === 'pokeidle'); if (!p) return 'sem conta pokeidle'; openLive(p, 'twitch', 'kennzy'); return 'abrindo kennzy em ' + p.name; })()`));
    await sleep(50000);
    const lives = await R(`[...liveViews.values()].map(l => ({ key: l.key, ready: l.ready, reward: l.p.lives.rewardTwitch, saldo: l.balanceText, nota: l.note }))`);
    say('lives: ' + JSON.stringify(lives));
    for (const l of lives) {
      if (!l.key.includes('|twitch|')) continue;
      const r = await R(`runIn(liveViews.get(${JSON.stringify(l.key)}), TWITCH_REDEEM(titlesOf(liveViews.get(${JSON.stringify(l.key)}).p.lives.rewardTwitch), true), 40000).catch(e => ({ erro: e.message }))`);
      say(`ENSAIO ${l.key}: ${JSON.stringify(r)}`);
    }
    await R(`openLivesConfig('pokeafk'); true`);
    await sleep(800);
    await R(`(() => { const s = document.querySelector('#lives-accounts select[data-f="rewardTwitch"]'); s.size = 5; return true; })()`);
    await sleep(400);
    fs.writeFileSync(path.join(out, 'lives-dialog.png'), (await win.capturePage()).toPNG());
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
