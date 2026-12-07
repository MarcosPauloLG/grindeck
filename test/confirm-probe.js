'use strict';

// Abre o bônus escolhido (Twitch e Kick) e mapeia a tela de confirmação, SEM confirmar.
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

const DUMP = `
  const vis = (e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0; };
  const desc = (el) => { const ds = [...el.attributes].filter(x => x.name.startsWith('data-') || x.name === 'aria-label' || x.name === 'role' || x.name === 'title').map(x => x.name + '=' + x.value).join(' '); const r = el.getBoundingClientRect(); return el.tagName.toLowerCase() + (ds ? ' [' + ds + ']' : '') + ' @' + Math.round(r.x) + ',' + Math.round(r.y) + ' "' + (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 50) + '"'; };
  const dump = () => ({
    titulos: [...document.querySelectorAll('h1,h2,h3,h4,[role=heading]')].filter(vis).map(desc).slice(0, 12),
    dialogs: [...document.querySelectorAll('[role=dialog],[data-state=open],[aria-modal]')].filter(vis).map(e => desc(e).slice(0, 150)).slice(0, 8),
    botoes: [...document.querySelectorAll('button')].filter(vis).map(desc).filter(t => !/sidebar|seguir|follow|compart/i.test(t)).slice(-30),
  });`;

const TW = (title) => `(async () => { ${DUMP}
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const sum = document.querySelector('[data-test-selector="community-points-summary"]');
  sum.querySelector('button').click(); await sleep(2500);
  document.querySelector('[data-a-target="reward-filter-rewards"]').click(); await sleep(1500);
  const card = [...document.querySelectorAll('img')].find(i => i.alt === ${JSON.stringify(title)});
  if (!card) return 'cartão não achado';
  const btn = card.closest('button') || card.parentElement.querySelector('button') || card.closest('div').querySelector('button');
  const info = { clicou: desc(btn) };
  btn.click(); await sleep(2500);
  return JSON.stringify({ ...info, ...dump() }, null, 1);
})()`;

const KK = (title) => `(async () => { ${DUMP}
  const sleep = (ms) => new Promise(r => setTimeout(r, ms));
  const op = document.querySelector('[data-testid="channel-points-button"]');
  op.click(); await sleep(2500);
  const p = [...document.querySelectorAll('button p[title]')].find(x => x.getAttribute('title') === ${JSON.stringify(title)});
  if (!p) return 'cartão não achado';
  const btn = p.closest('button');
  const info = { clicou: desc(btn) };
  btn.click(); await sleep(2500);
  return JSON.stringify({ ...info, ...dump() }, null, 1);
})()`;

module.exports = async function probe({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'confirm-probe.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(60000).then(() => 'SEM RESPOSTA')]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; true');
    for (let i = 0; i < 12; i++) {
      await sleep(8000);
      const n = await R(`[...liveViews.values()].filter(l => l.loggedIn && l.points).length`);
      if (n >= 2) break;
    }
    const lives = await R(`[...liveViews.values()].filter(l => l.loggedIn && l.points).map(l => ({ key: l.key, site: l.site, wc: l.wcId, tw: l.p.lives.rewardTwitch, kk: l.p.lives.rewardKick }))`);
    say('lives: ' + JSON.stringify(lives));
    const done = new Set();
    for (const l of lives) {
      if (done.has(l.site)) continue;
      done.add(l.site);
      const code = l.site === 'twitch' ? TW(l.tw) : KK(l.kk);
      say(`== ${l.key}\n` + await R(`runIn(liveViews.get(${JSON.stringify(l.key)}), ${JSON.stringify(code)}, 45000).catch(e => 'erro ' + e.message)`));
      const wc = webContents.fromId(l.wc);
      fs.writeFileSync(path.join(out, `confirm-${l.site}.png`), (await wc.capturePage()).toPNG());
      await R(`(() => { const lv = liveViews.get(${JSON.stringify(l.key)}); lv.wv.reload(); return true; })()`); // fecha tudo sem confirmar
    }
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
