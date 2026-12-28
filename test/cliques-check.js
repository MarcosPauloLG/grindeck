'use strict';
// Cliques que se perdiam: com muitas contas, os títulos das páginas mudam o tempo todo e a
// barra lateral era refeita no meio do clique. Aqui o mouse é de verdade (aperta, espera,
// solta) enquanto as contas mudam de título. E a imagem de jogo que o site não deixa mostrar.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { nativeImage, session, BrowserWindow } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(`<!doctype html><title>0</title><script>let n = 0; setInterval(() => { document.title = 'Batalha ' + (++n); }, ${/lento/.test(q.url) ? 1e9 : 400}); let c = 0; addEventListener('click', () => { c++; });</script><body style="height:100vh">jogo`); }).listen(47818, '127.0.0.1');
  const centro = (sel) => ui(`(() => { const r = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [Math.round(r.x + Math.min(r.width / 2, 40)), Math.round(r.y + r.height / 2)]; })()`);
  // Pelo depurador o clique passa pelo mesmo caminho do mouse de verdade, também para dentro do jogo.
  const clicarFundo = async (sel) => { const [x, y] = await centro(sel); const d = win.webContents.debugger; if (!d.isAttached()) d.attach('1.3'); const m = (type) => d.sendCommand('Input.dispatchMouseEvent', { type, x, y, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1 }); await m('mousePressed'); await sleep(110); await m('mouseReleased'); await sleep(120); };
  const clicar = async (sel) => { const [x, y] = await centro(sel); const m = (type) => win.webContents.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 }); win.webContents.sendInputEvent({ type: 'mouseMove', x, y }); await sleep(30); m('mouseDown'); await sleep(110); m('mouseUp'); await sleep(140); };
  // O site recusa a imagem para a tela do app (como o Farm Ricochet) e entrega para o app.
  const foto = nativeImage.createFromBitmap(Buffer.alloc(300 * 200 * 4, 200), { width: 300, height: 200 }).toPNG(); let pedidos = 0;
  session.defaultSession.protocol.handle('https', (q) => { if (new URL(q.url).host !== 'icone.teste') return new Response('', { status: 404 }); pedidos++; return pedidos === 1 ? new Response('', { status: 403 }) : new Response(foto, { headers: { 'content-type': 'image/png' } }); });
  try {
    await sleep(4500);
    await ui(`document.querySelectorAll('dialog[open]').forEach((d) => d.close()); appHidden = false; cfg.inicio = false; setCollapsed(false); selectGame('all'); window.refeitas = 0; new MutationObserver((l) => { if (l.some((m) => m.addedNodes.length)) refeitas++; }).observe(document.getElementById('open-games'), { childList: true }); true`);
    await sleep(3000);
    check('Contas mudando de título não refazem a barra lateral', await ui('refeitas') <= 1, `${await ui('refeitas')} vezes em 3 s`);
    let ok = 0; const N = 24;
    for (let i = 0; i < N; i++) { const alvo = i % 2 ? 'ja' : 'jb'; await clicar(`#open-games .game-row[data-game="${alvo}"]`); if (await ui('cfg.selectedGame') === alvo) ok++; }
    check('Todo clique no jogo da barra lateral pega', ok === N, `${ok} de ${N}`);
    await ui(`selectGame('ja'); true`); await sleep(600); ok = 0;
    for (let i = 0; i < 8; i++) { await clicarFundo('.panel[data-id="a1"] webview'); const alvo = i % 2 ? 'ja' : 'jb'; await clicar(`#open-games .game-row[data-game="${alvo}"]`); if (await ui('cfg.selectedGame') === alvo) ok++; if (alvo === 'jb') { await ui(`selectGame('ja'); true`); await sleep(300); } }
    check('Clicou dentro do jogo e depois na barra lateral: pega', ok === 8, `${ok} de 8`);
    await ui(`selectGame('ja'); true`); await sleep(400); ok = 0;
    for (let i = 0; i < 12; i++) { const antes = await ui(`views.get('a1').p.muted`); await clicar('.panel[data-id="a1"] [data-act="mute"]'); if (await ui(`views.get('a1').p.muted`) !== antes) ok++; }
    check('Todo clique no botão de som do painel pega', ok === 12, `${ok} de 12`);
    const c0 = await ui(`views.get('a1').wv.executeJavaScript('c')`);
    for (let i = 0; i < 12; i++) await clicarFundo('.panel[data-id="a1"] webview');
    const c1 = await ui(`views.get('a1').wv.executeJavaScript('c')`);
    check('Todo clique dentro do jogo chega nele', c1 - c0 === 12, `${c1 - c0} de 12`);
    // Cartão do Eco, refeito sem parar enquanto a pessoa clica.
    await ui(`setPanelCpu(views.get('a2'), 'eco'); true`);
    for (let i = 0; i < 40 && !(await ui(`views.get('a2').el.classList.contains('gs-on') && !!views.get('a2').el.querySelector('[data-eco-ver]')`)); i++) await sleep(300);
    check('Cartão do Eco apareceu', await ui(`views.get('a2').el.classList.contains('gs-on')`));
    await ui(`window.rep = setInterval(() => { const v = views.get('a2'); if (v.el.classList.contains('gs-on')) pintarCartao(v, v.el.querySelector('.game-summary')); }, 60); true`); ok = 0;
    for (let i = 0; i < 8; i++) { // "Ver jogo" tira a conta do Eco. Antes, um clique dentro do jogo, como no dia a dia.
      await clicarFundo('.panel[data-id="a1"] webview');
      await clicar('.panel[data-id="a2"] [data-eco-ver]'); if (await ui(`views.get('a2').p.cpu`) === 'normal') ok++;
      await ui(`views.get('a2').p.cpu === 'eco' || setPanelCpu(views.get('a2'), 'eco'); true`);
      for (let k = 0; k < 20 && !(await ui(`views.get('a2').el.classList.contains('gs-on')`)); k++) await sleep(150);
    }
    check('Todo clique em "Ver jogo" no cartão do Eco pega', ok === 8, `${ok} de 8`);
    await ui('clearInterval(rep); true');
    const ic = JSON.parse(await ui(`(() => { const i = document.querySelector('#open-games .game-row[data-game="jb"] .game-icon img'); return JSON.stringify(i ? [i.src.slice(0, 22), i.complete, i.naturalWidth, i.naturalHeight] : null); })()`));
    const guardada = fs.readdirSync(path.join(process.env.MULTIIDLE_DATA, 'icones')).length;
    check('Imagem que o site bloqueia: o app busca, reduz e guarda', !!ic && ic[0] === 'data:image/png;base64,' && ic[2] === 64 && ic[3] <= 64 && guardada === 1 && pedidos === 2, JSON.stringify([ic, guardada, pedidos]));
    // Mini-HUD: os números chegam o tempo todo.
    await ui('api.hudAlternar()'); await sleep(2500);
    const hud = BrowserWindow.getAllWindows().find((w) => /hud\.html/.test(w.webContents.getURL())); ok = 0;
    const rep = setInterval(() => { if (!hud.isDestroyed()) hud.webContents.send('hud:dados', { titulo: 'x', contas: [{ id: 'a1', nome: 'Conta 1', jogo: 'Jogo A', st: 'normal', stTxt: 'Rodando', nums: [['XP/h', String(Date.now())]] }] }); }, 50);
    await sleep(300); await hud.webContents.executeJavaScript(`window.n = 0; document.getElementById('lista').addEventListener('click', (e) => { if (e.target.closest('[data-id]')) { n++; e.stopImmediatePropagation(); } }, true); true`);
    const [hx, hy] = await hud.webContents.executeJavaScript(`(() => { const r = document.querySelector('.conta .nums b').getBoundingClientRect(); return [Math.round(r.x + 4), Math.round(r.y + r.height / 2)]; })()`);
    for (let i = 0; i < 10; i++) { const m = (type) => hud.webContents.sendInputEvent({ type, x: hx, y: hy, button: 'left', clickCount: 1 }); m('mouseDown'); await sleep(110); m('mouseUp'); await sleep(80); }
    clearInterval(rep); ok = await hud.webContents.executeJavaScript('n');
    check('Todo clique na conta do Mini-HUD pega', ok === 10, `${ok} de 10`);
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
