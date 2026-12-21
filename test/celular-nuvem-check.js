'use strict';
// Fora de casa: o celular não acha o PC na rede de casa (porta errada de propósito) e usa
// a ponte da nuvem, rodando neste computador (wrangler dev em 127.0.0.1:47996).
// Pareia, lista, manda comando e abre ao vivo, tudo pela ponte. Contas falsas.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { BrowserWindow, session } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const WWW = path.join(__dirname, '..', 'celular-app', 'www');
const TIPOS = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };

module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shots = process.env.MULTIIDLE_SHOTS;
  let cel = null;
  const errosCel = [];
  let srv = null;
  let jogoSrv = null;
  try {
    srv = http.createServer((req, res) => {
      const nome = path.basename(decodeURIComponent((req.url || '/').split('?')[0])) || 'index.html';
      if (nome === 'nuvem-config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end(`window.GRINDECK_NUVEM = ${JSON.stringify(process.env.GRINDECK_NUVEM)};`); return; }
      const f = path.join(WWW, nome);
      if (!f.startsWith(WWW) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      res.end(fs.readFileSync(f));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    jogoSrv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<!doctype html><body style="margin:0;background:linear-gradient(90deg,#246,#a52)"><script>window.cliques=[];addEventListener("click",(e)=>cliques.push([e.clientX,e.clientY]));</script></body>'); });
    await new Promise((r) => jogoSrv.listen(47994, '127.0.0.1', r));
    const site = `http://127.0.0.1:${srv.address().port}/index.html`;

    await sleep(3000);
    await ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
    await ui(`api.celPin('135790')`);
    await ui(`api.celConectar()`);
    const original = fs.readFileSync(path.join(shots, 'celular-qr.txt'), 'utf8');
    ok(/^GD1:.*:[A-Za-z0-9_-]{22}$/.test(original) && original.split(':').length === 7, 'QR leva a sala da nuvem', original.replace(/:[^:]+$/, ':<sala>'));
    // Endereço de casa inútil (porta fechada): só a nuvem funciona.
    const qTxt = original.replace(/^GD1:[^:]+:\d+:/, 'GD1:127.0.0.1:47999:');
    let dono = false;
    for (let i = 0; i < 20 && !dono; i++) { await sleep(300); dono = (await ui('api.celEstado()')).nuvem === 'on'; }
    ok(dono, 'PC entrou na sala da ponte');

    cel = new BrowserWindow({ width: 412, height: 860, x: 40, y: 40, show: true, webPreferences: { session: session.fromPartition('teste-celular-nuvem'), contextIsolation: true, sandbox: true } });
    cel.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) errosCel.push(e.message); });
    await cel.loadURL(site);
    const c = (js) => cel.webContents.executeJavaScript(js, true);
    const foto = async (n) => { try { fs.writeFileSync(path.join(shots, n), (await cel.capturePage()).toPNG()); } catch { /* sem foto */ } };
    await sleep(600);
    await c(`document.getElementById('codigo').value = ${JSON.stringify(qTxt)}; document.getElementById('btn-colar').click(); true`);
    await sleep(400);
    await c(`document.getElementById('pin').value = '135790'; document.getElementById('nome-cel').value = 'Celular no 4G'; document.getElementById('btn-parear').click(); true`);
    let jogos = 0;
    for (let i = 0; i < 30 && !jogos; i++) { await sleep(500); jogos = await c(`document.querySelectorAll('#lista-jogos .jogo').length`); }
    ok(jogos === 3, 'Pareou e listou os jogos pela nuvem', await c(`document.getElementById('erro-pin').textContent + ' ' + document.getElementById('aviso-rede-txt').textContent`));
    ok(await c(`document.getElementById('ponto').classList.contains('nuvem')`), 'Bolinha azul: conectado pela internet');
    await foto('nuvem-1-jogos.png');

    await c(`document.querySelector('#lista-jogos .jogo').click(); true`);
    await sleep(1200);
    const antes = await ui(`views.get('t-pokeafk').p.muted`);
    await c(`document.querySelector('#lista-contas [data-acao="mutar"]').click(); true`);
    await sleep(1500);
    ok(antes !== await ui(`views.get('t-pokeafk').p.muted`), 'Comando (mutar) pela nuvem funciona');

    // Ao vivo pela nuvem
    cel.setSize(860, 412);
    await sleep(500);
    await c(`document.querySelector('#lista-contas [data-acao="aovivo"]').click(); true`);
    await sleep(400);
    await c(`document.getElementById('av-pin').value = '135790'; document.getElementById('av-pin-ok').click(); true`);
    let vivo = false;
    for (let i = 0; i < 50 && !vivo; i++) { await sleep(500); vivo = await c(`!document.getElementById('aovivo').hidden && document.getElementById('av-video').videoWidth > 0`); }
    ok(vivo, 'Ao vivo pela nuvem: vídeo chega', await c(`document.getElementById('av-auth-erro').textContent + ' | ' + document.getElementById('av-selo').textContent`));
    ok(await ui(`views.get('t-pokeafk').overlay === 'celular'`), 'No PC o painel diz "Aberta no celular"');
    await sleep(1200);
    await foto('nuvem-2-aovivo.png');
    const jogo = () => require('electron').BrowserWindow.getAllWindows().find((w) => /127\.0\.0\.1:47994/.test(w.webContents.getURL()));
    const tocar = (gx, gy) => c(`(() => {
      const p = document.getElementById('av-palco').getBoundingClientRect();
      const s = Math.min(p.width / av.W, p.height / av.H); const ox = (p.width - av.W * s) / 2; const oy = (p.height - av.H * s) / 2;
      const x = p.left + av.tx + (ox + ${gx} * s) * av.z; const y = p.top + av.ty + (oy + ${gy} * s) * av.z;
      const alvo = document.getElementById('av-palco');
      const t = new Touch({ identifier: 1, target: alvo, clientX: x, clientY: y });
      alvo.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], cancelable: true, bubbles: true }));
      alvo.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], cancelable: true, bubbles: true }));
      return true;
    })()`);
    await tocar(250, 120);
    await sleep(800);
    const cl = jogo() ? await jogo().webContents.executeJavaScript('cliques') : [];
    ok(cl.length === 1 && Math.abs(cl[0][0] - 250) <= 2, 'Toque pela nuvem cai no lugar certo', JSON.stringify(cl));
    await c(`avModoReserva(); true`);
    await sleep(3000);
    ok(await c(`document.getElementById('av-img').src.startsWith('data:image/jpeg')`), 'Modo reserva (foto) pela nuvem');
    await c(`history.back(); true`);
    await sleep(2500);
    ok(await ui(`!views.get('t-pokeafk').noCelular`), 'Fechou e a conta voltou para o PC');
    // Push: o celular manda o token ao PC; o PC pede à ponte (Firebase falso) para avisar.
    const pt = await c(`pedir({ t: 'push-token', token: 'token-falso-do-celular-0123456789' })`);
    ok(pt && pt.ok, 'Celular registra o token de aviso no PC', JSON.stringify(pt));
    ok(await ui(`api.celEstado().then((e) => e.pushPronto)`), 'PC sabe que pode avisar no celular');
    const ps = await ui(`api.celPush('Grindeck · Contas', 'Conta 2 travou')`);
    ok(ps && ps.ok && ps.falso && ps.enviados === 1, 'PC manda o aviso pela ponte', JSON.stringify(ps));
    await c(`pedir({ t: 'push-token', token: 'invalido-token-velho-0123456789' })`);
    const pi = await ui(`api.celPush('Grindeck · Contas', 'teste')`);
    ok(pi && pi.invalidos && pi.invalidos.length === 1 && !(await ui(`api.celEstado().then((e) => e.pushPronto)`)), 'Token recusado pelo Google é esquecido', JSON.stringify(pi));
    await c(`pedir({ t: 'push-token', token: 'token-falso-do-celular-0123456789' })`);
    ok(await ui(`(async () => { const c = alertaCfg(); c.cat.conta.cel = true; alertaSalvar(c); alertaHist.length = 0; aviso('conta', 'Conta 1 travou', true); return alertaHist[0] && alertaHist[0].cel; })()`), 'Alerta com Celular ligado vai para o celular');
    ok(!errosCel.length, 'Sem erro de script no celular', errosCel.slice(0, 3).join(' / '));
  } catch (e) {
    ok(false, 'Erro no teste', e.stack);
  }
  try { if (cel) cel.destroy(); } catch { /* fechada */ }
  try { if (jogoSrv) jogoSrv.close(); } catch { /* fechado */ }
  try { if (srv) srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
