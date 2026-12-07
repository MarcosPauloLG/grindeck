'use strict';

// Kick logada: lista os botões com número perto do chat e o que abre cada um (sem resgatar).
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const out = process.env.MULTIIDLE_SHOTS || __dirname;

const MAP = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const desc = (el) => { const ds = [...el.attributes].filter(x => x.name.startsWith('data-') || x.name === 'aria-label' || x.name === 'title' || x.name === 'id').map(x => x.name + '=' + x.value).join(' '); return el.tagName.toLowerCase() + (ds ? ' [' + ds + ']' : '') + ' "' + (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60) + '"'; };
  const nums = [...document.querySelectorAll('button')].filter(b => /^[\\d.,]+\\s*(mil|k)?$/i.test((b.innerText || '').trim()) && b.getBoundingClientRect().width > 0);
  const r = { botoes: nums.map(b => { const anc = []; for (let e = b, i = 0; e && i < 3; e = e.parentElement, i++) anc.push(desc(e).slice(0, 140)); return { anc, svg: b.querySelector('svg') ? b.querySelector('svg').outerHTML.slice(0, 160) : null, img: b.querySelector('img') ? b.querySelector('img').src : null }; }) };
  // Abre cada um e vê o título do painel
  r.paineis = [];
  for (const b of nums) {
    const before = document.body.innerText.length;
    b.click(); await wait(2000);
    const heads = [...document.querySelectorAll('h1,h2,h3,h4,span,p,div')].filter(e => e.childElementCount === 0 && /pontos do canal|channel points|kicks|recompensa/i.test(e.textContent)).map(e => e.textContent.trim().slice(0, 50)).slice(0, 5);
    const cards = [...document.querySelectorAll('button')].filter(x => x.getBoundingClientRect().width > 0).map(x => (x.innerText || x.getAttribute('aria-label') || '').replace(/\\s+/g, ' ').trim()).filter(t => /pokeafk|xp|drop|captura/i.test(t)).slice(0, 8);
    r.paineis.push({ botao: b.innerText.trim(), heads, cards });
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    b.click(); await wait(1200);
  }
  return JSON.stringify(r, null, 1);
})()`;

const CARDS = `(async () => {
  const wait = (ms) => new Promise(r => setTimeout(r, ms));
  const desc = (el) => { const ds = [...el.attributes].filter(x => x.name.startsWith('data-') || x.name === 'aria-label' || x.name === 'title' || x.name === 'role').map(x => x.name + '=' + x.value).join(' '); return el.tagName.toLowerCase() + (ds ? ' [' + ds + ']' : '') + ' "' + (el.innerText || '').replace(/\\s+/g, ' ').trim().slice(0, 60) + '"'; };
  const head = [...document.querySelectorAll('*')].find(e => e.childElementCount === 0 && /^(pontos do canal|channel points)$/i.test(e.textContent.trim()));
  if (!head) return 'painel não aberto';
  const leaf = [...document.querySelectorAll('*')].find(e => e.childElementCount === 0 && /XP . 1h/i.test(e.textContent));
  const anc = []; for (let e = leaf, i = 0; e && i < 7; e = e.parentElement, i++) anc.push(desc(e).slice(0, 160));
  let box = head; for (let i = 0; i < 8 && box; i++) box = box.parentElement;
  return JSON.stringify({ headAnc: (() => { const a = []; for (let e = head, i = 0; e && i < 5; e = e.parentElement, i++) a.push(desc(e).slice(0, 120)); return a; })(), xpCard: anc }, null, 1);
})()`;

module.exports = async function probe({ win, quit }) {
  const log = [];
  const say = (s) => { console.log(s); log.push(s); fs.writeFileSync(path.join(out, 'kick-probe4.txt'), log.join('\n')); };
  const R = (code) => Promise.race([win.webContents.executeJavaScript(code, true), sleep(60000).then(() => 'SEM RESPOSTA')]);
  try {
    await sleep(2500);
    await R('maybeRedeem = async () => {}; save = () => {}; true');
    let key = null;
    for (let i = 0; i < 15 && !key; i++) {
      await sleep(8000);
      key = await R(`(() => { const l = [...liveViews.values()].find(x => x.site === 'kick' && x.loggedIn); return l ? l.key : null; })()`);
    }
    if (!key) { say('sem live da Kick logada'); return; }
    say('live: ' + key);
    say('MAPA: ' + await R(`runIn(liveViews.get(${JSON.stringify(key)}), ${JSON.stringify(MAP)}, 55000).catch(e => 'erro ' + e.message)`));
    // Abre o painel pelo botão que mostrou "pontos do canal" e mapeia o cartão de XP
    say('CARTÃO: ' + await R(`runIn(liveViews.get(${JSON.stringify(key)}), ${JSON.stringify(`(async () => {
      const btns = [...document.querySelectorAll('button')].filter(b => /^[\\d.,]+\\s*(mil|k)?$/i.test((b.innerText || '').trim()) && b.getBoundingClientRect().width > 0);
      for (const b of btns) { b.click(); await new Promise(r => setTimeout(r, 2000)); const ok = [...document.querySelectorAll('*')].some(e => e.childElementCount === 0 && /^(pontos do canal|channel points)$/i.test(e.textContent.trim())); if (ok) return 'abriu com ' + b.innerText.trim(); b.click(); await new Promise(r => setTimeout(r, 1000)); }
      return 'nenhum abriu';
    })()`)}, 30000).catch(e => 'erro ' + e.message)`));
    say(await R(`runIn(liveViews.get(${JSON.stringify(key)}), ${JSON.stringify(CARDS)}, 20000).catch(e => 'erro ' + e.message)`));
    const lw = await R(`liveViews.get(${JSON.stringify(key)}).wcId`);
    const wc = require('electron').webContents.fromId(lw);
    fs.writeFileSync(path.join(out, 'kick-probe4.png'), (await wc.capturePage()).toPNG());
    say('fim');
  } catch (e) {
    say('erro: ' + e.message);
  } finally {
    quit();
  }
};
