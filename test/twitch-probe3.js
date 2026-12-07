'use strict';

// Diagnóstico 3: nome de cada recompensa e como o baú aparece (sem resgatar recompensa).
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

const CARDS = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const sum = document.querySelector('[data-test-selector="community-points-summary"]');
  sum.querySelector('button').click();
  await wait(2500);
  const tab = document.querySelector('[data-a-target="reward-filter-rewards"]');
  if (tab) { tab.click(); await wait(1500); }
  const box = tab.closest('div[class]').parentElement.parentElement.parentElement.parentElement;
  const costBtns = [...document.querySelectorAll('button')].filter(b => /^[\\d.]+$/.test((b.innerText || '').trim()) && !b.closest('[data-test-selector="community-points-summary"]'));
  const cards = costBtns.slice(0, 5).map(b => {
    const levels = [];
    for (let e = b, i = 0; e && i < 5; e = e.parentElement, i++) {
      const ds = [...e.attributes].filter(x => x.name.startsWith('data-') || x.name === 'aria-label' || x.name === 'title').map(x => x.name + '=' + x.value).join(' ');
      levels.push(i + ': ' + e.tagName + ' {' + ds + '} "' + (e.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 90) + '"');
    }
    const img = b.querySelector('img') || (b.parentElement && b.parentElement.querySelector('img'));
    return { levels, img: img ? img.alt : null };
  });
  const titles = [...document.querySelectorAll('[data-test-selector*="title"], [class*="title"], p, h3, h4')]
    .filter(e => e.closest('[data-a-target^="reward"]') || (tab && tab.closest('div').parentElement && false))
    .slice(0, 0);
  const close = [...document.querySelectorAll('button[aria-label="Fechar"]')][0];
  const res = JSON.stringify({ cards }, null, 1);
  if (close) close.click();
  return res;
})()`;

const SUMMARY = `(() => {
  const sum = document.querySelector('[data-test-selector="community-points-summary"]');
  if (!sum) return 'sem resumo';
  const btns = [...sum.querySelectorAll('button')].map(b => {
    const ds = [...b.attributes].filter(x => x.name.startsWith('data-') || x.name === 'aria-label').map(x => x.name + '=' + x.value).join(' ');
    return ds + ' cls=' + (b.className || '').toString().slice(0, 60);
  });
  const extra = [...sum.querySelectorAll('[class*="claimable"], [class*="bonus"]')].map(e => e.tagName + '.' + e.className.toString().slice(0, 60));
  return JSON.stringify({ btns, extra, saldo: (sum.querySelector('[data-test-selector="copo-balance-string"]') || {}).innerText });
})()`;

module.exports = async function probe({ quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'twitch-probe3.txt'), log.join('\n')); };
  const run = (g, code, ms = 15000) => Promise.race([g.mainFrame.executeJavaScript(code, true), sleep(ms).then(() => 'SEM RESPOSTA')]);
  try {
    let g = null;
    for (let i = 0; i < 40 && !g; i++) {
      await sleep(3000);
      g = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && /twitch\.tv\//.test(w.getURL()));
    }
    if (!g) { say('nenhuma live'); return; }
    await sleep(25000);
    say('CARTÕES: ' + await run(g, CARDS));
    let last = '';
    for (let i = 0; i < 26; i++) {
      await sleep(15000);
      const s = await run(g, SUMMARY);
      if (s !== last) { say(`t=${(i + 1) * 15}s ${s}`); last = s; }
    }
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
