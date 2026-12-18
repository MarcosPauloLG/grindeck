'use strict';
// Telas do app do celular (celular-app/www) contra o Grindeck de verdade.
// Abre as telas do celular numa janela à parte (tamanho de celular), servidas em
// 127.0.0.1, e usa como uma pessoa: cola o código do QR, digita o PIN, abre um jogo
// e aperta os botões. Contas falsas, sem acessar os jogos.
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
  try {
    // Servidor só das telas do celular (como o app instalado faz em http://localhost).
    srv = http.createServer((req, res) => {
      const nome = path.basename(decodeURIComponent((req.url || '/').split('?')[0])) || 'index.html';
      const f = path.join(WWW, nome);
      if (!f.startsWith(WWW) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      res.end(fs.readFileSync(f));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    const site = `http://127.0.0.1:${srv.address().port}/index.html`;

    await sleep(3000);
    await ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
    await ui(`api.celPin('135790')`);
    const est = await ui(`api.celConectar()`);
    ok(est && est.qr, 'PC gerou o QR');
    const qTxt = fs.readFileSync(path.join(shots, 'celular-qr.txt'), 'utf8').replace(/^GD1:[^:]+:/, 'GD1:127.0.0.1:'); // no teste a porta do PC fica só neste computador

    const ses = session.fromPartition('teste-celular-app');
    cel = new BrowserWindow({ width: 412, height: 860, x: 40, y: 40, show: true, webPreferences: { session: ses, contextIsolation: true, sandbox: true } });
    cel.webContents.on('console-message', (e) => { if (e.level === 'error' || e.level === 3) errosCel.push(e.message); });
    await cel.loadURL(site);
    const c = (js) => cel.webContents.executeJavaScript(js, true);
    const foto = async (n) => { try { fs.writeFileSync(path.join(shots, n), (await cel.capturePage()).toPNG()); } catch (e) { console.log(`(foto ${n} não saiu: ${e.message})`); } };
    await sleep(600);
    ok(await c(`!document.getElementById('tela-inicio').hidden`), 'Celular sem pareamento abre na tela de conectar');
    await foto('cel-1-inicio.png');

    await c(`document.querySelector('.colar').open = true; document.getElementById('codigo').value = 'qualquer coisa'; document.getElementById('btn-colar').click(); true`);
    ok(/não é um QR/.test(await c(`document.getElementById('erro-inicio').textContent`)), 'Código que não é do Grindeck é recusado');

    await c(`document.getElementById('codigo').value = ${JSON.stringify(qTxt)}; document.getElementById('btn-colar').click(); true`);
    await sleep(300);
    ok(await c(`!document.getElementById('tela-pin').hidden`), 'Código certo leva para o PIN');
    await c(`document.getElementById('pin').value = '111111'; document.getElementById('nome-cel').value = 'Celular do teste'; document.getElementById('btn-parear').click(); true`);
    await sleep(2500);
    const e1 = await c(`document.getElementById('erro-pin').textContent`);
    ok(/PIN errado.*Restam 4/.test(e1), 'PIN errado mostra quantas tentativas restam', e1);
    await foto('cel-2-pin-errado.png');

    await c(`document.getElementById('pin').value = '135790'; document.getElementById('btn-parear').click(); true`);
    await sleep(3500);
    ok(await c(`!document.getElementById('tela-jogos').hidden`), 'PIN certo abre a lista de jogos');
    const jogos = await c(`[...document.querySelectorAll('#lista-jogos .jogo b')].map((b) => b.textContent)`);
    ok(jogos.length === 3, 'Lista mostra os jogos com contas', jogos.join(', '));
    ok(await c(`document.getElementById('ponto').classList.contains('on')`), 'Bolinha verde de conectado');
    ok(/Celular do teste/.test(await ui(`api.celEstado().then((e) => e.dispositivos.map((d) => d.nome).join(','))`)), 'PC lista o celular com o nome dado');
    await foto('cel-3-jogos.png');

    await c(`[...document.querySelectorAll('#lista-jogos .jogo')].find((li) => /PokeAFK/.test(li.textContent)).click(); true`);
    await sleep(800);
    ok(await c(`!document.getElementById('tela-contas').hidden && document.getElementById('titulo').textContent === 'PokeAFK'`), 'Tocar no jogo abre as contas dele');
    const contas = await c(`[...document.querySelectorAll('#lista-contas .conta')].map((li) => li.innerText.replace(/\\s+/g, ' '))`);
    ok(contas.length === 1 && /Teste pokeafk/.test(contas[0]), 'Só a conta desse jogo aparece', contas.join(' | '));
    await foto('cel-4-contas.png');

    const antes = await ui(`cfg.panels.find((p) => p.id === 't-pokeafk').muted`);
    await c(`document.querySelector('#lista-contas [data-acao="mutar"]').click(); true`);
    await sleep(1500);
    const depois = await ui(`cfg.panels.find((p) => p.id === 't-pokeafk').muted`);
    ok(antes !== depois, 'Botão Mutar do celular muda o painel no PC', `${antes} -> ${depois}`);
    await sleep(1200);
    ok(/Mutar|Desmutar/.test(await c(`document.querySelector('#lista-contas [data-acao="mutar"]').textContent`)), 'Botão de som atualiza');
    await c(`document.querySelector('#lista-contas [data-acao="recarregar"]').click(); true`);
    await sleep(900);
    ok(/Recarregando/.test(await c(`document.getElementById('toast').textContent`)), 'Recarregar responde no celular');

    await c(`history.back(); true`); await sleep(700);
    ok(await c(`!document.getElementById('tela-jogos').hidden`), 'Voltar (botão do Android) volta para os jogos');

    // Fechar e abrir o app: continua pareado (sem QR).
    await cel.loadURL(site); await sleep(2500);
    ok(await c(`!document.getElementById('tela-jogos').hidden && document.querySelectorAll('#lista-jogos .jogo').length === 3`), 'Abrir o app de novo continua conectado (sem QR)');

    // PC remove o celular: o app volta para a tela de conectar.
    const id = await ui(`api.celEstado().then((e) => e.dispositivos[0].id)`);
    await ui(`api.celConectar()`); // deixa a porta aberta para o celular ouvir a recusa
    await ui(`api.celRemover(${JSON.stringify(id)})`);
    await sleep(4500);
    ok(await c(`!document.getElementById('tela-inicio').hidden`), 'Removido no PC, o celular volta para "Conectar"', await c(`document.getElementById('erro-inicio').textContent`));
    await foto('cel-5-removido.png');

    ok(!errosCel.length, 'Sem erro de script no celular', errosCel.slice(0, 3).join(' / '));
  } catch (e) {
    ok(false, 'Erro no teste', e.stack);
  }
  try { if (cel) cel.destroy(); } catch { /* fechado */ }
  try { if (srv) srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
