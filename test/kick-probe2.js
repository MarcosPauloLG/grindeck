'use strict';

// Diagnóstico da Kick logada: onde ficam o saldo e o painel "Pontos do canal" (sem resgatar).
const { BrowserWindow, session } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;
const PART = process.env.PROBE_PART;

const DESC = `const desc = (el) => {
  const ds = [...el.attributes].filter(x => x.name.startsWith('data-') || x.name === 'aria-label' || x.name === 'title' || x.name === 'id').map(x => x.name + '=' + x.value).join(' ');
  return el.tagName.toLowerCase() + (ds ? ' [' + ds + ']' : '') + ' "' + (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 50) + '"';
};`;

const STATE = `(() => { ${DESC}
  const v = document.querySelector('video');
  const btns = [...document.querySelectorAll('button')];
  const pts = btns.filter(b => /^[\\d.,]+$/.test((b.innerText || '').trim()) || /pontos|points/i.test(b.getAttribute('aria-label') || ''));
  return JSON.stringify({
    url: location.href, title: document.title.slice(0, 60),
    login: btns.filter(b => /entrar|log in|login|cadastr|sign up/i.test(b.innerText || '')).map(desc).slice(0, 4),
    video: v ? { paused: v.paused, muted: v.muted, t: Math.round(v.currentTime) } : null,
    pontos: pts.map(desc).slice(0, 10),
  }, null, 1);
})()`;

const PANEL = `(async () => { ${DESC}
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const btns = [...document.querySelectorAll('button')];
  const opener = btns.filter(b => /^[\\d.,]+$/.test((b.innerText || '').trim())).pop();
  if (!opener) return 'sem botão de saldo';
  const anc = []; for (let e = opener, i = 0; e && i < 5; e = e.parentElement, i++) anc.push(desc(e).slice(0, 120));
  opener.click();
  await wait(2500);
  const head = [...document.querySelectorAll('*')].find(e => e.childElementCount === 0 && /Pontos do canal|Channel points/i.test(e.textContent));
  let box = head; for (let i = 0; i < 10 && box && box.querySelectorAll('button').length < 4; i++) box = box.parentElement;
  const cards = box ? [...box.querySelectorAll('button')].map(b => {
    const lv = []; for (let e = b, i = 0; e && i < 3; e = e.parentElement, i++) lv.push(desc(e).slice(0, 110));
    return lv.join(' <- ');
  }).slice(0, 8) : [];
  return JSON.stringify({ opener: anc, painel: !!box, painelAttrs: box ? desc(box).slice(0, 120) : null, cards }, null, 1);
})()`;

module.exports = async function probe({ quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'kick-probe2.txt'), log.join('\n')); };
  try {
    const ks = session.fromPartition('persist:lives-check');
    const kj = await (await ks.fetch('https://kick.com/stream/livestreams/pt?page=1&limit=5&sort=desc', { headers: { Accept: 'application/json' } })).json();
    const slug = process.env.PROBE_SLUG || (kj.data || kj).map((s) => s.channel && s.channel.slug).filter(Boolean)[0];
    const w = new BrowserWindow({ width: 1280, height: 800, show: true, x: -2000, y: 0, webPreferences: { partition: PART, backgroundThrottling: false } });
    w.webContents.setAudioMuted(true);
    w.loadURL(`https://kick.com/${slug}`).catch(() => {});
    say('canal: ' + slug);
    const run = (code) => Promise.race([w.webContents.mainFrame.executeJavaScript(code, true), sleep(15000).then(() => 'SEM RESPOSTA')]);
    for (let i = 0; i < 3; i++) { await sleep(12000); say(`t=${(i + 1) * 12}s ` + await run(STATE)); }
    say('PAINEL: ' + await run(PANEL));
    fs.writeFileSync(path.join(out, 'kick-probe2.png'), (await w.capturePage()).toPNG());
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
