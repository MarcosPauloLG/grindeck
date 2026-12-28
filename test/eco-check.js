'use strict';
// Espelhar: clique e digitação numa conta se repetem nas outras contas do mesmo
// jogo, mesmo com os painéis de tamanhos diferentes (conta maximizada, contas
// fora da vista) e em "Todas as contas". Também confere o layout por jogo.
// Usa uma página de teste local: botões que mudam de lugar com a largura.
const http = require('http');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const PAGINA = `<!doctype html><meta charset="utf-8"><body style="margin:0;font:14px sans-serif">
<input id="campo" style="width:160px;margin:8px">
<div id="lista" style="display:flex;flex-wrap:wrap;gap:8px;padding:8px">
${Array.from({ length: 24 }, (_, i) => `<button id="b${i}" style="width:110px;height:40px">Item ${i}</button>`).join('')}
</div>
<script>window.cliques=[];window.downs=0;addEventListener('mousedown',()=>downs++,true);addEventListener('click',(e)=>{cliques.push(e.target.id||e.target.tagName)});</script></body>`;
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(PAGINA); }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const ids = ['a1', 'a2', 'a3'];
  const pag = (id, js) => ui(`views.get('${id}').wv.executeJavaScript(${JSON.stringify(js)})`);
  // Clica no centro de um botão da Conta 1 (posição real na tela dela).
  const clicarBotao = async (id, bid) => {
    const [x, y] = await pag(id, `(() => { const e = document.getElementById('${bid}'); e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; })()`);
    const z = await ui(`views.get('${id}').wv.getZoomFactor()`);
    await ui(`(() => { const wv = views.get('${id}').wv; wv.focus(); for (const type of ['mouseDown','mouseUp']) wv.sendInputEvent({ type, x: ${Math.round(x * z)}, y: ${Math.round(y * z)}, button: 'left', clickCount: 1 }); return true; })()`);
  };
  const todos = async () => (await Promise.all(ids.map((id) => pag(id, 'cliques.join(" ")')))).join(' | ');
  try {
    await sleep(4000);
    await ui(`document.getElementById('dlg-novidades').open && document.getElementById('dlg-novidades').close(); true`);
    await ui(`selectGame('pokeafk'); true`); await sleep(800);
    await ui(`for (const id of ${JSON.stringify(ids)}) views.get(id).wv.loadURL(${JSON.stringify(url)}); true`);
    await sleep(3000);
    const b = await ui(`document.getElementById('btn-eco').textContent`);
    check('Botão se chama Espelhar', /Espelhar/.test(b) && !/\bEco\b/.test(b), b);
    await ui(`document.getElementById('btn-eco').click(); true`); await sleep(500);
    check('Liga o Espelhar', await ui(`ecoJogo === 'pokeafk' && document.getElementById('btn-eco').classList.contains('on')`));

    // Cada conta com um zoom: a página fica de tamanho diferente e os botões mudam de lugar.
    await ui(`views.get('a2').wv.setZoomFactor(1.5); views.get('a3').wv.setZoomFactor(0.67); true`); await sleep(1200);
    const tam = (await Promise.all(ids.map((id) => pag(id, 'innerWidth + "x" + innerHeight + " b13@" + Math.round(document.getElementById("b13").getBoundingClientRect().left)')))).join(' / ');
    await clicarBotao('a1', 'b13'); await sleep(1500);
    const c = await todos();
    check('Clique acerta o mesmo botão com tamanhos diferentes', c === 'b13 | b13 | b13', `${c} (${tam})`);
    await ui(`for (const id of ['a2','a3']) views.get(id).wv.setZoomFactor(1); true`); await sleep(800);

    // Digitar: clica no campo e escreve.
    await clicarBotao('a1', 'campo'); await sleep(600);
    for (const k of ['o', 'i']) { await ui(`(() => { const wv = views.get('a1').wv; wv.sendInputEvent({ type: 'keyDown', keyCode: '${k}' }); wv.sendInputEvent({ type: 'char', keyCode: '${k}' }); wv.sendInputEvent({ type: 'keyUp', keyCode: '${k}' }); return true; })()`); await sleep(250); }
    await sleep(800);
    const t = await Promise.all(ids.map((id) => pag(id, 'document.getElementById("campo").value')));
    check('Texto digitado aparece igual em todas', t.every((x) => x === 'oi'), t.join(' / '));

    // Em "Todas as contas" também funciona (cada jogo com as suas contas).
    await ui(`document.getElementById('btn-eco').click(); true`); await sleep(300);
    await ui(`selectGame('all'); true`); await sleep(800);
    check('Botão aparece em Todas as contas', await ui(`!document.getElementById('btn-eco').hidden`));
    await ui(`document.getElementById('btn-eco').click(); true`); await sleep(400);
    for (const id of ids) await pag(id, 'cliques = []; true');
    await clicarBotao('a2', 'b5'); await sleep(1500);
    const c2 = await todos();
    check('Em Todas: espelha nas contas do mesmo jogo', c2 === 'b5 | b5 | b5', c2);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'espelhar.png'), (await win.capturePage()).toPNG());

    // Escolher as telas: deixa a Conta 1 de fora (botão 🪞 da tela dela).
    check('Botão 🪞 aparece em cada tela', await ui(`[...document.querySelectorAll('.panel .espelho-btn')].every((b) => !b.hidden)`));
    await ui(`views.get('a1').el.querySelector('.espelho-btn').click(); true`); await sleep(500);
    check('Tela de fora fica marcada', await ui(`views.get('a1').el.classList.contains('eco-fora') && !views.get('a1').el.classList.contains('eco-conta') && views.get('a2').el.classList.contains('eco-conta')`));
    for (const id of ids) await pag(id, 'cliques = []; true');
    await clicarBotao('a2', 'b7'); await sleep(1500);
    const c4 = await todos();
    check('Clique na 2 vai só para a 3 (a 1 está de fora)', c4 === ' | b7 | b7', c4);
    for (const id of ids) await pag(id, 'cliques = []; true');
    await clicarBotao('a1', 'b8'); await sleep(1500);
    const c5 = await todos();
    check('Clique na tela de fora não se repete', c5 === 'b8 |  | ', c5);
    check('Escolha fica guardada', await ui(`localStorage.getItem('multiidle-espelho-fora')`) === '["a1"]');
    await ui(`views.get('a1').el.querySelector('.espelho-btn').click(); true`); await sleep(500);
    for (const id of ids) await pag(id, 'cliques = []; true');
    await clicarBotao('a1', 'b9'); await sleep(1500);
    const c6 = await todos();
    check('Volta para o espelho', c6 === 'b9 | b9 | b9', c6);
    for (const id of ids) await pag(id, 'cliques = []; true');
    await pag('a1', 'cliques = ["b5"]; true'); await pag('a2', 'cliques = ["b5"]; true'); await pag('a3', 'cliques = ["b5"]; true');
    await ui(`document.getElementById('btn-eco').click(); true`); await sleep(400);
    await clicarBotao('a1', 'b2'); await sleep(1000);
    const c3 = await todos();
    check('Desligado não repete', !(await ui(`ecoJogo`)) && c3 === 'b5 b2 | b5 | b5', c3);

    // Layout por jogo: mudar em PokeAFK não muda em Todas as contas.
    const lay = (v) => ui(`(() => { const s = document.getElementById('layout-select'); s.value = '${v}'; s.dispatchEvent(new Event('change')); return true; })()`);
    await ui(`selectGame('pokeafk'); true`); await sleep(500); await lay('3x1'); await sleep(400);
    await ui(`selectGame('all'); true`); await sleep(500); await lay('1x1'); await sleep(400);
    const emTodas = await ui(`document.getElementById('layout-select').value`);
    await ui(`selectGame('pokeafk'); true`); await sleep(500);
    const emPoke = await ui(`document.getElementById('layout-select').value + ' ' + document.getElementById('grid').style.gridTemplateColumns`);
    check('Layout separado por jogo', emTodas === '1x1' && /^3x1 repeat\(3/.test(emPoke), `${emTodas} / ${emPoke}`);
    await sleep(1000);
    const salvo = JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'config.json'), 'utf8')).layouts || {};
    check('Layout de cada jogo fica salvo', salvo.pokeafk && salvo.pokeafk.cols === 3 && salvo.all && salvo.all.cols === 1, JSON.stringify(salvo));
  } catch (e) { check('Erro', false, e.stack); } finally { srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
