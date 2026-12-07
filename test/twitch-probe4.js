'use strict';

// Diagnóstico 4: ensaio do resgate (não clica) e se o saldo sobe, com ou sem eco.
// PROBE_ECO=0 desliga o eco das lives só nesta execução (não salva).
const { webContents, app } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;
const eco = process.env.PROBE_ECO !== '0';
const MINUTES = Number(process.env.PROBE_MIN || 7);

module.exports = async function probe({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, `twitch-probe4-${eco ? 'eco' : 'normal'}.txt`), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(45000).then(() => 'SEM RESPOSTA')]);
  try {
    await sleep(3000);
    await R(`cfg.settings.livesEco = ${eco}; true`);
    say(`eco das lives: ${eco}`);
    let lvKey = null;
    for (let i = 0; i < 40 && !lvKey; i++) {
      await sleep(3000);
      lvKey = await R(`(() => { const lv = [...liveViews.values()].find(l => l.site === 'twitch' && l.ready); return lv ? lv.key : null; })()`);
    }
    if (!lvKey) { say('nenhuma live'); return; }
    say('live: ' + lvKey);
    await sleep(30000);
    say('ENSAIO: ' + JSON.stringify(await R(`runIn(liveViews.get(${JSON.stringify(lvKey)}), TWITCH_REDEEM(['+10% Drop', '+10% XP'], true), 40000).catch(e => ({ erro: e.message }))`)));
    const t0 = Date.now();
    while (Date.now() - t0 < MINUTES * 60000) {
      await sleep(30000);
      const st = await R(`(() => { const lv = liveViews.get(${JSON.stringify(lvKey)}); return lv ? { saldo: lv.balanceText, nota: lv.note, tocando: lv.playing, wc: lv.wcId } : null; })()`);
      let cpu = '';
      if (st && st.wc) {
        const wc = webContents.fromId(st.wc);
        const m = wc && app.getAppMetrics().find((x) => x.pid === wc.getOSProcessId());
        if (m) cpu = ` cpu=${m.cpu.percentCPUUsage.toFixed(1)}%`;
      }
      say(`t=${Math.round((Date.now() - t0) / 1000)}s ${JSON.stringify(st)}${cpu}`);
    }
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
