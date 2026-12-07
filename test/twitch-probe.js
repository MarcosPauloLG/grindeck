'use strict';

// Diagnóstico com a conta logada: olha a página da live da Twitch (sem resgatar nada).
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

const PROBE = `(() => {
  const q = (s) => document.querySelector(s);
  const txt = (el) => (el ? el.textContent.trim().slice(0, 80) : null);
  const sum = q('[data-test-selector="community-points-summary"]');
  const btns = sum ? [...sum.querySelectorAll('button')].map(b => (b.getAttribute('aria-label') || b.textContent || '').trim().slice(0, 60)) : [];
  return JSON.stringify({
    url: location.href,
    login: !!q('[data-a-target="login-button"]'),
    userMenu: !!q('[data-a-target="user-menu-toggle"]'),
    summary: !!sum,
    summaryText: txt(sum),
    summaryBtns: btns,
    chest: !!q('.claimable-bonus__icon'),
    chestAlt: [...document.querySelectorAll('button[aria-label]')].map(b => b.getAttribute('aria-label')).filter(a => /bônus|bonus|resgatar|claim/i.test(a)).slice(0, 5),
    balance: txt(q('[data-test-selector="balance-string"]')),
    video: (() => { const v = q('video'); return v ? { paused: v.paused, muted: v.muted, t: Math.round(v.currentTime) } : null; })(),
  });
})()`;

const OPEN_REWARDS = `(async () => {
  const sum = document.querySelector('[data-test-selector="community-points-summary"]');
  if (!sum) return JSON.stringify({ erro: 'sem resumo de pontos' });
  const b = sum.querySelector('button');
  b.click();
  await new Promise(r => setTimeout(r, 2500));
  const body = document.querySelector('.reward-center-body') || document.querySelector('[data-test-selector="reward-center"]');
  const cards = [...document.querySelectorAll('.reward-center-body button, [class*="reward-list"] button')]
    .map(x => (x.getAttribute('aria-label') || x.textContent || '').replace(/\\s+/g, ' ').trim().slice(0, 70)).filter(Boolean);
  const classes = body ? [...new Set([...body.querySelectorAll('*')].map(e => e.className).filter(c => typeof c === 'string' && /reward/i.test(c)))].slice(0, 20) : [];
  const res = JSON.stringify({ aberto: !!body, cards: cards.slice(0, 30), classes });
  b.click();
  return res;
})()`;

module.exports = async function twitchProbe({ win, quit }) {
  const run = (g, code) => Promise.race([g.mainFrame.executeJavaScript(code, true), sleep(8000).then(() => '"SEM RESPOSTA"')]);
  const log = [];
  const say = (s) => { console.log(s); log.push(s); };
  try {
    let g = null;
    for (let i = 0; i < 40 && !g; i++) {
      await sleep(3000);
      g = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && /twitch\.tv\//.test(w.getURL()));
    }
    if (!g) { say('nenhuma live da Twitch abriu'); return; }
    say('live: ' + g.getURL());
    for (let i = 0; i < 8; i++) {
      await sleep(10000);
      say(`t=${(i + 1) * 10}s ${await run(g, PROBE)}`);
    }
    say('recompensas: ' + await run(g, OPEN_REWARDS));
    const img = await g.capturePage();
    fs.writeFileSync(path.join(out, 'twitch-probe.png'), img.toPNG());
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(out, 'twitch-probe.txt'), log.join('\n'));
    quit();
  }
};
