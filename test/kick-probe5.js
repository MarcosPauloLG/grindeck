'use strict';

// Kick logada: ensaio e depois UM resgate real do bônus escolhido na conta (config real).
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

module.exports = async function probe({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'kick-probe5.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(60000).then(() => 'SEM RESPOSTA')]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; true');
    let key = null;
    for (let i = 0; i < 15 && !key; i++) {
      await sleep(8000);
      key = await R(`(() => { const l = [...liveViews.values()].find(x => x.site === 'kick' && x.loggedIn && x.points); return l ? l.key : null; })()`);
    }
    if (!key) { say('sem live da Kick logada'); return; }
    const K = JSON.stringify(key);
    say('live: ' + key + ' saldo=' + await R(`liveViews.get(${K}).balanceText`));
    const dry = await R(`(() => { const lv = liveViews.get(${K}); return runIn(lv, KICK_REDEEM(titlesOf(lv.p.lives.rewardKick), true), 45000).catch(e => ({ erro: e.message })); })()`);
    say('ENSAIO: ' + JSON.stringify(dry));
    if (dry && dry.dry && process.env.PROBE_REAL === '1') {
      await sleep(3000);
      const real = await R(`(() => { const lv = liveViews.get(${K}); return runIn(lv, KICK_REDEEM(titlesOf(lv.p.lives.rewardKick)), 45000).catch(e => ({ erro: e.message })); })()`);
      say('REAL: ' + JSON.stringify(real));
      if (real && real.ok) {
        const msg = JSON.stringify(`: RESGATOU "${real.name}" (${real.cost} pontos) em teste na Kick`);
        await R(`(() => { const lv = liveViews.get(${K}); lv.p.lives.lastRedeem.kick = Date.now(); save(); log(lv.p.name + ${msg}); return true; })()`);
      }
      await sleep(4000);
      say('saldo depois: ' + await R(`runIn(liveViews.get(${K}), KICK_STATE(), 20000).then(s => s.balanceText).catch(e => e.message)`));
    }
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
