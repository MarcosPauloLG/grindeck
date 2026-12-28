'use strict';
// Conta fora da tela devolve a memória parada: a RAM dela cai, o jogo continua contando e nada se
// perde; a conta que está na tela não é tocada. "Jogo" falso em http://127.0.0.1:47933.
const http = require('http');
const { app, webContents, session } = require('electron');
const ramauto = require('../src/ramauto');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
// 200 MB que o jogo guarda e quase não usa, mais um contador.
const PAG = `<!doctype html><title>Jogo</title><p>Ouro 10</p><script>
window.guardado = []; for (let i = 0; i < 25; i++) { const a = new Float64Array(1 << 20); for (let j = 0; j < a.length; j++) a[j] = j + i; guardado.push(a); }
window.voltas = 0; setInterval(() => { voltas++; }, 100);</script>`;

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(PAG); }).listen(47933, '127.0.0.1');
  const guest = (id) => webContents.getAllWebContents().find((w) => !w.isDestroyed() && w.getType() === 'webview' && w.session === session.fromPartition(`persist:painel-${id}`));
  const mb = (id) => { const pid = guest(id).getOSProcessId(); const m = app.getAppMetrics().find((x) => x.pid === pid); return Math.round(ramauto.memKB(m) / 1024); };
  const { T, escolher, fichas } = ramauto._teste;
  try {
    // A regra, com o relógio na mão.
    const M = 60000;
    const vez = (min, mem, fora = true) => escolher([{ pid: 1, mb: mem, fora }], min * M).length === 1;
    const recolheu = (min) => Object.assign(fichas.get(1), { vez: min * M, base: 0, voltou: false });
    check('Na tela: nunca', !vez(0, 500, false) && !vez(10, 500, false));
    check('Fora da tela: espera 2 minutos', !vez(11, 500) && !vez(12, 500) && vez(13, 500)); recolheu(13);
    check('Depois não repete se a memória não cresceu', !vez(19, 250) && !vez(80, 260) && !vez(300, 300));
    check('Repete depois de 1 hora se cresceu bastante', vez(301, 400)); recolheu(301);
    check('Cresceu antes de 1 hora: espera', !vez(307, 250) && !vez(340, 500));
    check('Voltou para a tela e saiu: repete depois de 15 minutos', !vez(341, 500, false) && !vez(342, 500) && vez(345, 500));
    check('Processo pequeno fica de fora', (fichas.clear(), !vez(0, 20) && !vez(5, 20)));
    check('Processo que fechou é esquecido', (escolher([], 0), fichas.size === 0));

    await sleep(2500);
    await ui(`appHidden = false; if ('inicio' in cfg) cfg.inicio = false; selectGame('g2'); true`); await sleep(3000);
    Object.assign(T, { fora: 1500, sobra: 1 });
    const antes = { a: mb('a1'), b: mb('b1') };
    const v0 = await guest('a1').executeJavaScript('voltas');
    await ui('avisarNaTela(); true'); await sleep(2000); await ui('avisarNaTela(); true');
    for (let i = 0; i < 40 && mb('a1') > antes.a * 0.6; i++) await sleep(300);
    const depois = { a: mb('a1'), b: mb('b1') };
    check('Conta fora da tela: a RAM cai', depois.a < antes.a * 0.6, `${antes.a} -> ${depois.a} MB`);
    check('Conta na tela: não é tocada', depois.b > antes.b * 0.85, `${antes.b} -> ${depois.b} MB`);
    await sleep(1500);
    const v1 = await guest('a1').executeJavaScript('voltas');
    check('O jogo continuou contando', v1 > v0, `${v0} -> ${v1}`);
    check('Sem ser usada, a memória não volta', mb('a1') < antes.a * 0.6, `${mb('a1')} MB`);
    const t0 = Date.now();
    const soma = await guest('a1').executeJavaScript('guardado.every((a, i) => a[0] === i && a[a.length - 1] === a.length - 1 + i && a[4096] === 4096 + i)');
    check('Nada se perdeu e volta na hora', soma && Date.now() - t0 < 2000, `${Date.now() - t0} ms`);
    await ui(`cfg.settings.ramAuto`).then((x) => check('Vem ligado', x === true, x));
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
