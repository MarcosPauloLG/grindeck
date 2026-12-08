'use strict';
// Eco: clique e digitação numa conta se repetem na outra conta do mesmo jogo.
// Usa uma página de teste local (anota cliques e o texto do campo).
const http = require('http');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const PAGINA = `<!doctype html><meta charset="utf-8"><body style="margin:0;height:100vh">
<input id="campo" style="position:absolute;left:10px;top:10px;width:200px">
<script>window.cliques=[];addEventListener('click',(e)=>{cliques.push([e.clientX/innerWidth,e.clientY/innerHeight].map(n=>Math.round(n*100)/100).join(','))});</script></body>`;
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('content-type', 'text/html; charset=utf-8'); r.end(PAGINA); }).listen(0, '127.0.0.1');
  await new Promise((r) => srv.once('listening', r));
  const url = `http://127.0.0.1:${srv.address().port}/`;
  const pag = (id, js) => ui(`views.get('${id}').wv.executeJavaScript(${JSON.stringify(js)})`);
  const clicar = (id, x, y) => ui(`(() => { const wv = views.get('${id}').wv; wv.focus(); for (const type of ['mouseDown','mouseUp']) wv.sendInputEvent({ type, x: ${x}, y: ${y}, button: 'left', clickCount: 1 }); return true; })()`);
  try {
    await sleep(4000);
    await ui(`selectGame('pokeafk'); true`); await sleep(800);
    await ui(`for (const id of ['a1','a2']) views.get(id).wv.loadURL(${JSON.stringify(url)}); true`);
    await sleep(2500);
    console.log('DEBUG', await pag('a1', 'location.href + " " + typeof window.cliques'), await ui(`views.get('a1').el.className`));
    check('Botão Eco aparece no jogo', await ui(`!document.getElementById('btn-eco').hidden`));
    await ui(`document.getElementById('btn-eco').click(); true`); await sleep(500);
    check('Liga o Eco', await ui(`ecoJogo === 'pokeafk' && document.getElementById('btn-eco').classList.contains('on')`));
    const tam = await ui(`['a1','a2'].map((id) => views.get(id).wv.clientWidth + 'x' + views.get(id).wv.clientHeight).join(' / ')`);
    await clicar('a1', 200, 150); await sleep(800);
    const c1 = await pag('a1', 'cliques.join(" ")'); const c2 = await pag('a2', 'cliques.join(" ")');
    check('Clique na Conta 1 acontece na Conta 2', c2 && c2 === c1, `${c1} → ${c2} (${tam})`);
    check('Sem eco de volta (1 clique só)', c1.split(' ').length === 1, c1);
    // Digitar: clica no campo e escreve.
    await clicar('a1', 60, 20); await sleep(400);
    for (const k of ['o', 'i']) { await ui(`(() => { const wv = views.get('a1').wv; wv.sendInputEvent({ type: 'keyDown', keyCode: '${k}' }); wv.sendInputEvent({ type: 'char', keyCode: '${k}' }); wv.sendInputEvent({ type: 'keyUp', keyCode: '${k}' }); return true; })()`); await sleep(250); }
    await sleep(600);
    const t1 = await pag('a1', 'document.getElementById("campo").value'); const t2 = await pag('a2', 'document.getElementById("campo").value');
    check('Texto digitado aparece igual', t1 === 'oi' && t2 === 'oi', `${t1} / ${t2}`);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'eco.png'), (await win.capturePage()).toPNG());
    await ui(`document.getElementById('btn-eco').click(); true`); await sleep(400);
    await clicar('a1', 300, 200); await sleep(800);
    const d2 = await pag('a2', 'cliques.length');
    check('Desligado não repete', !(await ui(`ecoJogo`)) && d2 === 2, `cliques na Conta 2: ${d2}`);
  } catch (e) { check('Erro', false, e.stack); } finally { srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
