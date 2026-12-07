'use strict';

// Pior caso: recarrega a live da Kick e já pede o resgate (ensaio, sem gastar pontos).
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

module.exports = async function test({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'kick-dry.txt'), log.join('\n')); };
  const R = (code, ms = 160000) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(ms).then(() => 'SEM RESPOSTA')]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; true');
    let key = null;
    for (let i = 0; i < 30 && !key; i++) { await sleep(2000); key = await R(`(() => { const l = [...liveViews.values()].find(x => x.site === 'kick' && x.ready); return l ? l.key : null; })()`); }
    if (!key) { say('sem live da Kick'); return; }
    const K = JSON.stringify(key);
    let ok = 0;
    for (let t = 1; t <= 5; t++) {
      const wc = webContents.fromId(await R(`liveViews.get(${K}).wcId`));
      wc.reload();
      await sleep(3000);
      const t0 = Date.now();
      const r = await R(`(() => { const lv = liveViews.get(${K}); return runIn(lv, KICK_REDEEM(titlesOf(lv.p.lives.rewardKick), true), 150000).catch(e => ({ erro: e.message })); })()`);
      const good = r && (r.dry || /insuficientes/.test(r.reason || ''));
      if (good) ok++;
      say(`tentativa ${t}: ${good ? 'OK' : 'FALHOU'} em ${((Date.now() - t0) / 1000).toFixed(1)}s ${JSON.stringify(r)}`);
      await sleep(3000);
    }
    say(`RESULTADO: ${ok}/5`);
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};