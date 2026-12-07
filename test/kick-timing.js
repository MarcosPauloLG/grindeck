'use strict';

// Cronometra a Kick: quanto tempo depois de abrir a live aparece o botão de pontos,
// e quanto tempo depois do clique aparecem os cartões. Não resgata nada.
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;
const TRIALS = Number(process.env.TRIALS || 3);

module.exports = async function timing({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'kick-timing.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(30000).then(() => null)]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; true');
    let wcId = null;
    for (let i = 0; i < 30 && !wcId; i++) {
      await sleep(2000);
      wcId = await R(`(() => { const l = [...liveViews.values()].find(x => x.site === 'kick' && x.ready); return l ? l.wcId : null; })()`);
    }
    if (!wcId) { say('sem live da Kick'); return; }
    const wc = webContents.fromId(wcId);
    const page = (code, ms = 3000) => Promise.race([wc.mainFrame.executeJavaScript(code, true).catch(() => null), sleep(ms).then(() => 'lento')]);
    for (let t = 1; t <= TRIALS; t++) {
      const t0 = Date.now();
      wc.reload();
      await sleep(1500);
      let tBtn = null; let tCards = null; let tClick = null; let slow = 0;
      while (Date.now() - t0 < 180000 && tCards == null) {
        const s = await page(`(() => { const b = document.querySelector('[data-testid="channel-points-button"]'); return JSON.stringify({ b: !!b, open: b ? b.getAttribute('data-state') : null, cards: document.querySelectorAll('button p[title]').length }); })()`);
        if (s === 'lento' || s == null) { slow++; await sleep(1000); continue; }
        const st = JSON.parse(s);
        const now = (Date.now() - t0) / 1000;
        if (st.b && tBtn == null) tBtn = now;
        if (st.b && tClick == null) { await page(`document.querySelector('[data-testid="channel-points-button"]').click(); true`); tClick = now; }
        if (st.cards > 0 && tClick != null) tCards = now;
        // Se o painel não abriu em 8 s depois do clique, clica de novo (vê se ajuda)
        if (tClick != null && tCards == null && now - tClick > 8 && st.open !== 'open') { await page(`document.querySelector('[data-testid="channel-points-button"]').click(); true`); tClick = now; say(`  t${t}: reclicou em ${now.toFixed(1)}s`); }
        await sleep(1000);
      }
      say(`tentativa ${t}: botão de pontos em ${tBtn == null ? '-' : tBtn.toFixed(1) + 's'}, clique em ${tClick == null ? '-' : tClick.toFixed(1) + 's'}, cartões em ${tCards == null ? 'NUNCA (3 min)' : tCards.toFixed(1) + 's'} (página travou ${slow}x)`);
      await page(`(() => { const b = document.querySelector('[data-testid="channel-points-button"]'); if (b && b.getAttribute('data-state') === 'open') b.click(); return true; })()`);
      await sleep(3000);
    }
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
