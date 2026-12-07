'use strict';

// Com a config real: ensaio do resgate na Kick (sem clicar) e teste do login emprestado
// (conta do PokeIdle usando o login da conta 1 do PokeAFK). Nada é salvo nem resgatado.
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

module.exports = async function probe({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'kick-probe3.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(50000).then(() => 'SEM RESPOSTA')]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; save = () => {}; true');
    // Login emprestado (só na memória)
    say(await R(`(() => {
      const src = cfg.panels.find(x => x.gameId === 'pokeafk' && x.lives && x.lives.on);
      const p = cfg.panels.find(x => x.gameId === 'pokeidle');
      p.lives.loginFrom = src.id;
      openLive(p, 'twitch', 'kennzy');
      return 'PokeIdle usando login de ' + accountLabel(src) + ' -> ' + livesPartition(p);
    })()`));
    let st = [];
    for (let i = 0; i < 12; i++) {
      await sleep(10000);
      st = await R(`[...liveViews.values()].map(l => ({ key: l.key, part: l.wv.getAttribute('partition'), ready: l.ready, logado: l.loggedIn, pontos: l.points, saldo: l.balanceText, nota: l.note, tocando: l.playing }))`);
      if (st.length && st.every((l) => l.logado != null)) break;
    }
    say('lives: ' + JSON.stringify(st, null, 1));
    for (const l of st) {
      const site = l.key.split('|')[1];
      const fn = site === 'twitch' ? 'TWITCH_REDEEM' : 'KICK_REDEEM';
      const field = site === 'twitch' ? 'rewardTwitch' : 'rewardKick';
      const r = await R(`(() => { const lv = liveViews.get(${JSON.stringify(l.key)}); return runIn(lv, ${fn}(titlesOf(lv.p.lives.${field}), true), 45000).catch(e => ({ erro: e.message })); })()`);
      say(`ENSAIO ${l.key}: ${JSON.stringify(r)}`);
    }
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
