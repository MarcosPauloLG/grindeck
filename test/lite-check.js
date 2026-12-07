'use strict';

// Lives leves com contas reais: mede memória/CPU e confere saldo, baú e resgate.
// Os resgates rodam em ensaio (acha o prêmio e confere o preço, sem confirmar).
// MINUTES (padrão 8) define quanto tempo observar.
const { app } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

module.exports = async function check({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const log = [];
  const say = (s) => { const l = `${new Date().toLocaleTimeString('pt-BR')} ${s}`; console.log(l); log.push(l); fs.writeFileSync(path.join(out, 'lite-check.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  try {
    await sleep(3000);
    // Resgate em ensaio: mesma página, mesmo script, sem o clique final.
    await R(`doRedeem = async (lv) => {
      const L = lv.p.lives;
      const titles = titlesOf(lv.site === 'twitch' ? L.rewardTwitch : L.rewardKick);
      const r = await runIn(lv, (lv.site === 'twitch' ? TWITCH_REDEEM : KICK_REDEEM)(titles, true), lv.site === 'kick' ? 150000 : 40000).catch((e) => ({ ok: false, reason: e.message }));
      if (r && r.cost) lv.cost = r.cost;
      window.__ensaios = window.__ensaios || [];
      window.__ensaios.push(lv.key + ' => ' + JSON.stringify(r));
      L.lastRedeem[lv.site] = Date.now();
    }; true`);
    const minutes = Number(process.env.MINUTES || 8);
    for (let i = 1; i <= minutes * 2; i++) {
      await sleep(30000);
      const m = app.getAppMetrics();
      const ram = Math.round(m.reduce((a, x) => a + x.memory.workingSetSize, 0) / 1024);
      const cpu = m.reduce((a, x) => a + x.cpu.percentCPUUsage, 0).toFixed(1);
      const st = await R(`({ lives: [...liveViews.values()].map(l => l.p.name + '/' + l.p.gameId + ' ' + l.site + ':' + l.channel + ' login=' + l.loggedIn + ' saldo=' + l.balanceText + ' bau=' + !!l.claimId + (l.wv ? ' [PÁGINA ABERTA]' : '') + (l.lastRedeemMsg ? ' | ' + l.lastRedeemMsg : '') + (l.note ? ' | ' + l.note : '')), paginas: pagesOpen, fila: pageQueue.length, ensaios: (window.__ensaios || []).splice(0), log: recentLog.slice(0, 40) })`);
      say(`--- ${i / 2} min: RAM ${ram} MB, CPU ${cpu}% (${m.length} processos), páginas abertas ${st && st.paginas}, na fila ${st && st.fila}`);
      if (st && (i % 4 === 0 || i === 1)) for (const l of st.lives) say('  ' + l);
      if (st) for (const e of st.ensaios) say('  ENSAIO ' + e);
    }
    const st = await R('recentLog.slice(0, 80)');
    say('--- registro:');
    for (const l of (st || []).reverse()) say('  ' + l);
  } catch (e) {
    say('erro: ' + e.stack);
  } finally {
    quit();
  }
};
