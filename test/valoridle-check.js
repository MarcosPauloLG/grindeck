'use strict';
// Valor Idle no catálogo: cartão do Eco com os números, desenho a 1 quadro a cada 2 s,
// tela de entrada à mostra, limite de contas, link de indicação e a troca do jogo que a
// pessoa já tinha adicionado à mão. As páginas são locais e imitam só o que o app lê.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { webContents } = require('electron');
const navtrava = require('../src/navtrava');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };

// Como no jogo: as variáveis ficam fechadas, a luta anda num relógio à parte e a medição
// de quadros ignora intervalos acima de 1,5 s (abaixo disso, poucos quadros = qualidade menor).
const MOTOR = `window.q = 0; window.lutas = 0; window.lentos = 0; let u = performance.now();
  setInterval(() => { lutas++; }, 250);
  (function f() { const t = performance.now(); if (t - u > 23.5 && t - u <= 1500) lentos++; u = t; q++; requestAnimationFrame(f); })();`;
const jogo = ({ extra = '', soneca = false, vazio = false } = {}) => `<title>VALOR IDLE</title><nav><button>Jogar</button></nav>
  <div id="wallet">${vazio ? '' : '<span class="cur gold"><svg></svg>45,6M</span><span class="cur dia">1.230</span>'}</div>
  <button id="sleepBtn" class="gear${soneca ? ' on' : ''}"></button>
  <div id="hudStageWrap" role="img" aria-label="MUNDO 3 Pântano Sombrio · Normal · Fase 4/10"></div>
  <div id="hudLive"><span>DPS <b>78,9K</b></span><span class="xpm">EXP/min <b>1,25M</b><em class="bst">+50%</em></span></div>
  <div id="hudTray"><button title="Baú de Madeira: 12 para abrir. Clique para abrir o próximo"></button><button title="Baú Dourado: 3 para abrir. Clique"></button></div>
  <b id="pbPow">12,3K</b>${extra}<script>${MOTOR}</script>`;
const PAGS = {
  '/jogando': jogo(),
  '/entrada': jogo({ extra: '<div id="title"><button>JOGAR</button></div>', vazio: true }),
  '/outro-lugar': jogo({ extra: '<div id="sessOut">Conta aberta em outro lugar</div>' }),
  '/soneca': jogo({ soneca: true }),
};

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(`<!doctype html>${PAGS[q.url] || ''}`); }).listen(47814, '127.0.0.1');
  const pag = (id, js) => ui(`views.get('${id}').wv.executeJavaScript(${JSON.stringify(js)})`);
  const cobre = (id) => ui(`views.get('${id}').el.classList.contains('gs-on') && !views.get('${id}').el.querySelector('.game-summary').hidden`);
  const cartao = (id) => ui(`(views.get('${id}').el.querySelector('.eco-cartao') || document.createElement('i')).textContent.replace(/\\s+/g, ' ')`);
  const LER = '({ q, lutas, lentos })';
  try {
    await sleep(3000);
    // O jogo que a pessoa tinha adicionado à mão virou o do catálogo.
    const cat = JSON.parse(await ui(`JSON.stringify({ g: cfg.games.filter((g) => /valoridle/.test(g.url)).map((g) => [g.id, g.name]), p: cfg.panels.map((p) => p.gameId), r: cfg.removedPanels.map((p) => p.gameId), l: Object.keys(cfg.layouts), s: cfg.selectedGame, seed: cfg.gamesSeeded })`));
    check('Jogo adicionado à mão vira o do catálogo, sem repetir', JSON.stringify(cat.g) === '[["valoridle","Valor Idle"]]', JSON.stringify(cat.g));
    check('Contas, contas removidas, layout e jogo aberto acompanham', cat.p.every((x) => x === 'valoridle') && cat.r.join() === 'valoridle' && cat.l.includes('valoridle') && !cat.l.includes('meuvalor') && cat.s === 'valoridle' && cat.seed.includes('valoridle'), JSON.stringify(cat));
    check('Limite de 4 contas do jogo', await ui(`limiteDoJogo('valoridle')`) === false);
    check('Link de indicação no Criar conta', await ui(`(REF_LINKS.find((r) => r.gameId === 'valoridle') || {}).url`) === 'https://valoridle.com.br/?ref=QVQLGEY');

    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); for (const v of views.values()) v.wv.reload(); true`);
    await sleep(5000);
    const wc = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && /jogando/.test(w.getURL()));
    check('Login com Google do jogo liberado; outro site do Firebase não', navtrava.podeAbrir(wc, 'https://valor-idle.firebaseapp.com/__/auth/handler') === true && navtrava.podeAbrir(wc, 'https://outro.firebaseapp.com/') !== true);

    await ui(`for (const v of views.values()) setPanelCpu(v, 'eco'); true`);
    await sleep(6500);
    let c = await cartao('v1');
    check('Cartão com os números', await cobre('v1') && /XP\/h ?75 mi.*DPS ?78,9 mil.*Pântano Sombrio.*Dificuldade ?Normal.*Fase ?M3-F4.*Poder ?12,3 mil.*Ouro ?45,6 mi.*Diamantes ?1\.230.*Baús ?15/.test(c), c.slice(0, 260));
    const m = JSON.parse(await ui(`JSON.stringify(medidasDoJogo(views.get('v1')))`));
    check('XP/h e DPS vêm do jogo; ouro/h ainda medindo', m.xp === 75e6 && m.terc === 78900 && m.tercRot === 'DPS' && m.gold == null, JSON.stringify(m));
    // Ouro arredondado (45,6M anda de 100 mil em 100 mil): um pulo só ainda não conta; cinco, sim.
    const o = JSON.parse(await ui(`(() => { const g = (soma, min) => { ganhos.set('v1:ouro', [{ t: Date.now() - min * 60000, soma: 0, total: 1 }, { t: Date.now(), soma, total: 1 + soma }]); return medidasDoJogo(views.get('v1')).gold; }; return JSON.stringify([g(100000, 3), g(500000, 5), g(100000, 20), views.get('v1').resumo.d.passo]); })()`));
    check('Ouro/h medido pelo app sem chutar', o[0] === null && Math.round(o[1] / 1e4) === 600 && Math.round(o[2] / 1e4) === 30 && o[3] === 100000, JSON.stringify(o));
    check('Tela de entrada: não cobre', !(await cobre('v2')));
    check('Conta aberta em outro lugar: não cobre', !(await cobre('v3')));
    c = await cartao('v4');
    check('Modo soneca: avisa e não inventa ganho', await cobre('v4') && /Modo soneca/.test(c) && await ui(`(() => { const x = medidasDoJogo(views.get('v4')); return x.xp == null && x.gold == null && x.terc == null; })()`), c.slice(0, 160));
    const corte = await ui(`['v1','v4'].flatMap((id) => [...views.get(id).el.querySelectorAll('.eco-cartao .ini-num b')]).filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent).join()`);
    check('Números inteiros no cartão', corte === '', corte);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'valoridle.png'), (await win.capturePage()).toPNG());

    const a = await pag('v1', LER); const e2a = await pag('v2', LER); await sleep(8000); const b = await pag('v1', LER); const e2b = await pag('v2', LER);
    check('Eco: 1 quadro a cada 2 s, luta na velocidade normal', b.q - a.q >= 3 && b.q - a.q <= 5 && b.lutas - a.lutas >= 28, `${b.q - a.q} quadros e ${b.lutas - a.lutas} passos em 8 s`);
    check('Eco: o jogo não vê "poucos quadros" (não baixa a qualidade)', b.lentos === a.lentos, `${b.lentos - a.lentos}`);
    check('Tela de entrada: velocidade normal', e2b.q - e2a.q > 100);
    check('Mini-HUD e celular recebem os números', /XP\/h 75 mi.*DPS 78,9 mil/.test(await ui(`hudDados().contas.find((x) => x.id === 'v1').nums.map((n) => n.join(' ')).join(' | ')`)));
    await ui(`views.get('v1').el.querySelector('[data-eco-ver]').click(); true`);
    await sleep(500);
    const n1 = await pag('v1', LER); await sleep(1500); const n2 = await pag('v1', LER);
    check('Ver jogo: desenho volta ao normal', !(await cobre('v1')) && n2.q - n1.q > 25, n2.q - n1.q);
    // Numa masmorra o jogo não mostra EXP/min nem mundo: o cartão segue com o resto.
    await pag('v4', `document.getElementById('sleepBtn').classList.remove('on'); document.querySelector('.xpm').remove(); document.getElementById('hudStageWrap').setAttribute('aria-label', 'Cripta Congelada · Nível 3'); 1`);
    await sleep(6000);
    const s = JSON.parse(await ui(`JSON.stringify([views.get('v4').resumo.d, medidasDoJogo(views.get('v4'))])`));
    check('Masmorra: segue com o que a tela mostra', s[0].ok && s[0].ouro === 45600000 && s[0].lugar === 'Cripta Congelada · Nível 3' && s[1].xp == null && s[1].terc === 78900, JSON.stringify(s));
    await ui(`i18nAplicar('en'); true`); await sleep(5500);
    c = await cartao('v4');
    check('Cartão em inglês', /Gold\/h.*Difficulty.*Stage.*Power.*Diamonds.*Chests/.test(c) && !/Fase ?M|Poder|Baús/.test(c), c.slice(0, 200));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); srv.close(); quit(); }
};
