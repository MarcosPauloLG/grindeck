'use strict';
// Abas das contas: "Todas" mostra a grade; clicar numa conta deixa só ela, grande, e as outras seguem
// rodando sem recarregar. Barra só com ícones e tema Preto. "Jogo" falso em http://127.0.0.1:47935.
const fs = require('fs');
const path = require('path');
const http = require('http');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const PAG = '<!doctype html><title>Jogo</title><p>Ouro 10</p><script>window.voltas = 0; setInterval(() => { voltas++; }, 100);</script>';

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const erros = [];
  win.webContents.on('console-message', (e) => { if (e.level === 'error' && /SyntaxError|ReferenceError|TypeError|Uncaught/.test(e.message)) erros.push(e.message); });
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(PAG); }).listen(47935, '127.0.0.1');
  const ver = async () => JSON.parse(await ui(`JSON.stringify({
    abas: [...document.querySelectorAll('#abas .aba')].map((a) => a.querySelector('.aba-nome').textContent + (a.classList.contains('ativa') ? '*' : '')).join(),
    todas: document.getElementById('aba-todas').classList.contains('ativa'), naTela: [...document.querySelectorAll('.panel:not(.offscreen)')].map((p) => p.dataset.id).join(),
    icones: document.querySelectorAll('#abas .aba .game-icon').length, some: document.getElementById('abas').hidden })`));
  // Clique de verdade, no meio do elemento.
  const clicar = async (sel, button = 'left') => {
    const [x, y] = await ui(`(() => { const b = document.querySelector(${JSON.stringify(sel)}).getBoundingClientRect(); return [Math.round(b.x + b.width / 2), Math.round(b.y + b.height / 2)]; })()`);
    for (const type of ['mouseDown', 'mouseUp']) win.webContents.sendInputEvent({ type, x, y, button, clickCount: 1 });
    await sleep(500);
  };
  const aba = (id, parte = '.aba-b') => `#abas .aba[data-id="${id}"] ${parte}`;
  const voltas = (id) => ui(`views.get('${id}').wv.executeJavaScript('voltas')`);
  try {
    await sleep(3000);
    check('Barra abre só com os ícones (uma vez)', await ui(`document.body.classList.contains('collapsed') && cfg.settings.barraIcones === true && document.getElementById('sidebar').offsetWidth < 70`));
    check('As contas não ficam mais na barra', await ui(`!document.querySelector('#sidebar .aba') && !/Conta 1/.test(document.getElementById('sidebar').textContent)`));
    let v = await ver();
    check('"Todas": as contas do jogo juntas, como antes', v.todas && v.abas === 'Conta 1,Conta 2,Conta 3' && v.naTela === 'a1,a2,a3', JSON.stringify(v));
    const antes = [await voltas('a1'), await voltas('a2')];
    await clicar(aba('a2'));
    v = await ver();
    check('Clicar numa conta deixa só ela, grande', !v.todas && v.abas === 'Conta 1,Conta 2*,Conta 3' && v.naTela === 'a2', JSON.stringify(v));
    check('Ela ocupa toda a área dos jogos', await ui(`(() => { const p = views.get('a2').el.getBoundingClientRect(); const g = document.getElementById('grid').getBoundingClientRect(); return p.width > g.width * 0.95 && p.height > g.height * 0.93; })()`));
    await clicar(aba('a1'));
    v = await ver();
    check('Trocar de aba troca a conta', v.naTela === 'a1', JSON.stringify(v));
    const depois = [await voltas('a1'), await voltas('a2')];
    check('Ninguém recarregou: os jogos seguiram contando', depois[0] > antes[0] && depois[1] > antes[1], `${antes} -> ${depois}`);
    await clicar('#aba-todas');
    v = await ver();
    check('"Todas" volta para a grade', v.todas && v.naTela === 'a1,a2,a3', JSON.stringify(v));
    await clicar(aba('a1', '.aba-som'));
    check('Botão de som da aba liga o som só dela', await ui(`views.get('a1').p.muted === false && views.get('a2').p.muted === true && !document.querySelector('${aba('a1', '').trim()}').classList.contains('muda')`));
    await clicar(aba('a3'), 'right');
    check('Botão direito abre o menu da conta', await ui(`!document.getElementById('popover').hidden && /Remover conta/.test(document.getElementById('popover').textContent)`));
    await ui('closeMenu(); appHidden = false; pollMetrics()'); await sleep(900);
    const mem = await ui(`[...document.querySelectorAll('#abas .aba-mem')].map((e) => e.textContent).join()`);
    check('Mostra a memória de cada conta', /^\d+ MB,\d+ MB,\d+ MB$/.test(mem), mem);
    await ui(`setPanelCpu(views.get('a3'), 'frozen'); true`); await sleep(500);
    check('A bolinha segue o estado da conta', await ui(`document.querySelector('#abas .aba[data-id="a3"]').dataset.st`) === 'frozen');
    await ui(`cfg.layouts = { g1: { tipo: 'painel-jogo' } }; layout(); true`); await sleep(300);
    await clicar(aba('a2')); v = await ver();
    check('No layout Painel + Jogo, a aba escolhe o jogo da direita', v.naTela === 'a2' && v.abas === 'Conta 1,Conta 2*,Conta 3', JSON.stringify(v));
    await ui(`cfg.layouts = {}; selectGame('all'); true`); await sleep(400);
    v = await ver();
    check('Todas as contas: cada aba mostra o ícone do jogo', v.icones === 4 && v.naTela.split(',').length === 4, JSON.stringify(v));
    await ui(`document.getElementById('game-home').click(); true`); await sleep(500);
    check('No Início as abas somem', (await ver()).some);
    // Muitas contas: rola para os lados, sem quebrar a tela.
    await ui(`for (let i = 0; i < 20; i++) cfg.panels.push({ ...cfg.panels[0], id: 'x' + i, name: 'Conta ' + (i + 4) }); selectGame('g1'); true`); await sleep(500);
    const larg = JSON.parse(await ui(`(() => { const l = document.querySelector('.abas-lista'); const m = document.getElementById('aba-mais').getBoundingClientRect(); l.dispatchEvent(new WheelEvent('wheel', { deltaY: 300, cancelable: true })); return JSON.stringify({ sobra: l.scrollWidth > l.clientWidth, rolou: l.scrollLeft > 0, mais: m.right <= innerWidth, tela: document.documentElement.scrollWidth <= innerWidth }); })()`));
    check('23 contas: as abas rolam para os lados e o "+" continua à vista', larg.sobra && larg.rolou && larg.mais && larg.tela, JSON.stringify(larg));
    await ui(`cfg.panels = cfg.panels.filter((p) => !/^x/.test(p.id)); layout(); document.querySelector('#tema-opcoes input[value="preto"]').click(); true`); await sleep(900);
    const cor = await ui(`getComputedStyle(document.body).backgroundColor + ' ' + document.body.className`);
    check('Tema Preto: fundo preto neutro', /^rgb\(10, 10, 10\)/.test(cor) && /tema-preto/.test(cor), cor);
    await ui('setCollapsed(false); save(); true'); await sleep(1500);
    const g = JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'config.json'), 'utf8'));
    check('Tema e barra ficam salvos (quem abrir a barra fica com ela aberta)', g.settings.tema === 'preto' && g.settings.barraIcones === true && g.sidebarCollapsed === false);
    check('Sem erro de script', !erros.length, erros.slice(0, 3).join(' / '));
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
