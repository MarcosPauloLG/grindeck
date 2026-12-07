'use strict';

// Diagnóstico 2: mapeia o resumo de pontos e a janela de recompensas (sem resgatar).
const { webContents } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

const MAP = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const desc = (el) => {
    const a = el.getAttribute('aria-label');
    const ds = [...el.attributes].filter(x => x.name.startsWith('data-')).map(x => x.name + '=' + x.value).join(' ');
    return (el.tagName.toLowerCase() + (ds ? ' [' + ds + ']' : '') + (a ? ' aria="' + a + '"' : '') + ' "' + (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60) + '"');
  };
  const r = {};
  const sum = document.querySelector('[data-test-selector="community-points-summary"]');
  r.summaryHtml = sum ? sum.outerHTML.replace(/<svg[\\s\\S]*?<\\/svg>/g, '<svg/>').replace(/ class="[^"]*"/g, '').slice(0, 1500) : null;
  sum.querySelector('button').click();
  await wait(2500);
  const head = [...document.querySelectorAll('*')].find(e => e.childElementCount === 0 && /Power-ups e recompensas/.test(e.textContent));
  let box = head;
  for (let i = 0; i < 12 && box && box.querySelectorAll('button').length < 6; i++) box = box.parentElement;
  r.boxAttrs = box ? desc(box) : null;
  r.boxAncestors = [];
  for (let e = box, i = 0; e && i < 6; e = e.parentElement, i++) r.boxAncestors.push(desc(e).slice(0, 140));
  r.buttonsTodos = box ? [...box.querySelectorAll('button')].map(desc) : [];
  const tab = box && [...box.querySelectorAll('button')].find(b => /^Recompensas$/.test(b.innerText.trim()));
  if (tab) { tab.click(); await wait(1500); r.buttonsRecompensas = [...box.querySelectorAll('button')].map(desc); }
  r.balanceCandidates = [...document.querySelectorAll('[data-test-selector*="balance"], [class*="balance"]')].map(desc).slice(0, 8);
  const close = box && [...box.querySelectorAll('button')].find(b => /fechar|close/i.test(b.getAttribute('aria-label') || ''));
  if (close) close.click();
  return JSON.stringify(r, null, 1);
})()`;

module.exports = async function probe({ quit }) {
  const log = [];
  try {
    let g = null;
    for (let i = 0; i < 40 && !g; i++) {
      await sleep(3000);
      g = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && /twitch\.tv\//.test(w.getURL()));
    }
    if (!g) { log.push('nenhuma live'); return; }
    await sleep(25000);
    log.push(await Promise.race([g.mainFrame.executeJavaScript(MAP, true), sleep(15000).then(() => 'SEM RESPOSTA')]));
  } catch (e) {
    log.push('erro: ' + e.message);
  } finally {
    fs.writeFileSync(path.join(out, 'twitch-probe2.txt'), log.join('\n'));
    quit();
  }
};
