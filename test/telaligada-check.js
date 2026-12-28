'use strict';
// Jogo que pede para manter a tela ligada (PokeHunt e Huntera fazem isso ao caçar): o pedido é
// recusado, senão os monitores não desligam de noite. "Jogo" falso em http://127.0.0.1:47931.
const http = require('http');
const { BrowserWindow, session } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const JOGO = 'http://127.0.0.1:47931';
const PAG = `<!doctype html><title>Jogo</title><canvas width=300 height=200></canvas><p>Ouro 10</p><script>
window.trava = null; window.erro = ''; window.pedidos = 0; window.voltas = 0;
const pedir = async () => { pedidos++; try { window.trava = await navigator.wakeLock.request('screen'); } catch (e) { erro = e.name; } };
pedir(); document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pedir(); });
setInterval(() => { voltas++; }, 100);</script>`;

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(q.url === '/b' ? '<title>Outro</title><p>Ouro 1</p>' : PAG); }).listen(47931, '127.0.0.1');
  const LER = `JSON.stringify({ presa: !!(trava && !trava.released), pedidos, erro, voltas })`;
  const ler = async () => JSON.parse(await ui(`views.get('a1').wv.executeJavaScript(${JSON.stringify(LER)})`));
  const solta = async (n) => { const e = await ler(); check(n, !e.presa && e.pedidos > 0, JSON.stringify(e)); return e; };
  try {
    await sleep(2500);
    await ui(`appHidden = false; if ('inicio' in cfg) cfg.inicio = false; selectGame('all'); for (const v of views.values()) v.wv.reload(); true`); await sleep(3000);
    const a = await solta('Jogo na tela: não segura a tela ligada');
    check('O jogo recebe um "não" comum e continua rodando', a.erro === 'NotAllowedError' && a.voltas > 5, a.erro);
    await ui(`setPanelCpu(views.get('a1'), 'eco'); selectGame('g2'); true`); await sleep(3500);
    await solta('Eco, com outro jogo na tela: não segura');
    win.hide(); await sleep(2500);
    const b = await solta('Eco, na bandeja: não segura');
    check('E o jogo segue contando', b.voltas > a.voltas, `${a.voltas} -> ${b.voltas}`);
    win.show(); await sleep(800);
    // Janela aberta pelo jogo usa a mesma sessão da conta.
    const w = new BrowserWindow({ show: true, width: 400, height: 300, webPreferences: { session: session.fromPartition('persist:painel-a1'), sandbox: true } });
    await w.loadURL(`${JOGO}/`); await sleep(1200);
    const j = JSON.parse(await w.webContents.executeJavaScript(LER));
    check('Janela aberta pelo jogo: também não segura', !j.presa && j.pedidos > 0, JSON.stringify(j));
    // Só esse pedido muda: os outros continuam aceitos como antes.
    const o = JSON.parse(await w.webContents.executeJavaScript(`(async () => JSON.stringify({ aviso: await Notification.requestPermission(), tela: await document.documentElement.requestFullscreen().then(() => !!document.fullscreenElement, (e) => e.name) }))()`, true));
    w.destroy();
    check('Avisos e tela cheia continuam funcionando', o.aviso === 'granted' && o.tela === true, JSON.stringify(o));
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
