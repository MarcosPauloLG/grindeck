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
  let jogoSrv = null;
  try {
    // Servidor só das telas do celular (como o app instalado faz em http://localhost).
    srv = http.createServer((req, res) => {
      const nome = path.basename(decodeURIComponent((req.url || '/').split('?')[0])) || 'index.html';
      if (nome === 'nuvem-config.js') { res.writeHead(200, { 'Content-Type': 'text/javascript' }); res.end("window.GRINDECK_NUVEM = '';"); return; } // só rede de casa neste teste
      const f = path.join(WWW, nome);
      if (!f.startsWith(WWW) || !fs.existsSync(f)) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': TIPOS[path.extname(f)] || 'application/octet-stream' });
      res.end(fs.readFileSync(f));
    });
    await new Promise((r) => srv.listen(0, '127.0.0.1', r));
    jogoSrv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<!doctype html><body style="margin:0;background:linear-gradient(90deg,#246,#a52)"><h1 style="color:#fff;margin:40px">Jogo falso</h1><script>window.cliques=[];window.teclas=[];addEventListener("click",(e)=>cliques.push([e.clientX,e.clientY]));addEventListener("keydown",(e)=>teclas.push(e.key==="Backspace"?"BS":e.key));</script></body>'); });
    await new Promise((r) => jogoSrv.listen(47994, '127.0.0.1', r));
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
    const tPar = Date.now();
    for (let i = 0; i < 30; i++) { await sleep(500); if (await c(`document.querySelectorAll('#lista-jogos .jogo').length`)) break; }
    console.log(`(lista apareceu em ${Date.now() - tPar} ms)`);
    ok(await c(`!document.getElementById('tela-jogos').hidden`), 'PIN certo abre a lista de jogos');
    const jogos = await c(`[...document.querySelectorAll('#lista-jogos .jogo b')].map((b) => b.textContent)`);
    ok(jogos.length === 3, 'Lista mostra os jogos com contas', jogos.join(', ') + ' | ' + await c(`document.getElementById('aviso-rede-txt').textContent`));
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

    // Comandos novos: pausar e Eco da conta, e ações em todas.
    await c(`document.querySelector('#lista-contas [data-acao="pausar"]').click(); true`);
    await sleep(1500);
    ok(await ui(`cfg.panels.find((p) => p.id === 't-pokeafk').cpu`) === 'frozen', 'Pausar pelo celular pausa a conta no PC');
    await c(`document.querySelector('#lista-contas [data-acao="eco"]').click(); true`);
    await sleep(1500);
    ok(await ui(`cfg.panels.find((p) => p.id === 't-pokeafk').cpu`) === 'eco', 'Eco pelo celular põe a conta em Eco');
    await c(`document.querySelector('#lista-contas [data-acao="lives"]').click(); true`);
    await sleep(1500);
    ok(await ui(`!!(cfg.panels.find((p) => p.id === 't-pokeafk').lives || {}).on`), 'Ligar lives pelo celular liga as lives da conta');
    await foto('cel-6-comandos.png');
    await c(`document.getElementById('voltar').click(); true`);
    await sleep(800);
    await c(`window.confirm = () => true; document.querySelector('[data-tudo="pausar-tudo"]').click(); true`);
    await sleep(1800);
    const cpus = await ui(`cfg.panels.map((p) => p.cpu).join(',')`);
    ok(cpus.split(',').every((x) => x === 'frozen'), 'Pausar tudo pausa todas as contas', cpus);
    await c(`document.querySelector('[data-tudo="retomar-tudo"]').click(); true`);
    await sleep(1800);
    ok((await ui(`cfg.panels.map((p) => p.cpu).join(',')`)).split(',').every((x) => x === 'normal'), 'Retomar tudo volta todas ao normal');
    await c(`document.querySelector('[data-aba="resumo"]').click(); true`);
    await sleep(500);
    const res = await c(`[...document.querySelectorAll('#lista-resumo .conta')].map((li) => li.innerText.replace(/\\s+/g, ' '))`);
    ok(res.length >= 2 && res.some((t) => /Teste pokeafk/.test(t) && /lives? |live no ar/.test(t)), 'Aba Resumo lista todas as contas, com as lives', res.join(' | '));
    await foto('cel-7-resumo.png');

    // Tema do PC vai para o celular.
    await ui(`cfg.settings = { ...cfg.settings, tema: 'fogo' }; aplicarTema('fogo'); true`);
    await c(`atualizar(); true`);
    await sleep(1500);
    const acc = await c(`getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()`);
    ok(acc === '#ff8a1f', 'Celular usa as cores do tema do PC (Fogo)', acc);
    ok(await c(`/gradient/.test(document.body.style.backgroundImage)`), 'Celular usa o fundo do tema do PC');
    await foto('cel-8-tema-fogo.png');
    await ui(`cfg.settings = { ...cfg.settings, tema: 'grindeck' }; aplicarTema('grindeck'); true`);

    // Baixar o APK pelo QR.
    const ap = await ui(`api.celApkAbrir()`);
    ok(ap && ap.aberto && /^http:\/\/.+\/grindeck-celular-[0-9a-f]{12}\.apk$/.test(ap.url) && /^data:image/.test(ap.img), 'PC abre o endereço do APK com QR', ap && (ap.url || ap.erro));
    const baixar = (u) => new Promise((r) => { const q = http.get(u.replace(/\/\/[^:/]+:/, '//127.0.0.1:'), (res) => { let n = 0; res.on('data', (d) => { n += d.length; }); res.on('end', () => r({ st: res.statusCode, tipo: res.headers['content-type'], n })); }); q.on('error', (e) => r({ st: 0, e: e.message })); });
    const d1 = await baixar(ap.url);
    ok(d1.st === 200 && /android\.package-archive/.test(d1.tipo) && d1.n > 1e6, 'Celular baixa o APK pelo endereço', JSON.stringify(d1));
    const d2 = await baixar(ap.url.replace(/[0-9a-f]{12}\.apk$/, '000000000000.apk'));
    ok(d2.st === 404, 'Endereço sem o código certo não baixa nada', String(d2.st));
    const ap2 = await ui(`api.celApkFechar()`);
    const d3 = await baixar(ap.url);
    ok(!ap2.aberto && d3.st === 0, 'Fechar desliga o endereço do APK', String(d3.st));
    await c(`document.querySelector('[data-aba="jogos"]').click(); true`);
    await sleep(300); await c(`[...document.querySelectorAll('#lista-jogos .jogo')].find((li) => /PokeAFK/.test(li.textContent)).click(); true`); await sleep(800);
    await sleep(1200);
    ok(/Mutar|Desmutar/.test(await c(`document.querySelector('#lista-contas [data-acao="mutar"]').textContent`)), 'Botão de som atualiza');
    await c(`document.querySelector('#lista-contas [data-acao="recarregar"]').click(); true`);
    await sleep(900);
    ok(/Recarregando/.test(await c(`document.getElementById('toast').textContent`)), 'Recarregar responde no celular');

    // ---------------- Controle ao vivo (etapa 2)
    cel.setSize(860, 412); // celular deitado
    await sleep(500);
    await c(`document.querySelector('#lista-contas [data-acao="aovivo"]').click(); true`);
    await sleep(400);
    ok(await c(`!document.getElementById('av-auth').hidden`), 'Abrir ao vivo pede o PIN');
    await c(`document.getElementById('av-pin').value = '000000'; document.getElementById('av-pin-ok').click(); true`);
    await sleep(2500);
    ok(/PIN errado/.test(await c(`document.getElementById('av-auth-erro').textContent`)), 'PIN errado não abre', await c(`document.getElementById('av-auth-erro').textContent`));
    await c(`document.getElementById('av-pin').value = '135790'; document.getElementById('av-pin-ok').click(); true`);
    let vivo = false;
    for (let i = 0; i < 40 && !vivo; i++) { await sleep(500); vivo = await c(`!document.getElementById('aovivo').hidden && document.getElementById('av-video').videoWidth > 0`); }
    ok(vivo, 'PIN certo abre a tela ao vivo com o vídeo do PC', await c(`document.getElementById('av-auth-erro').textContent + ' | ' + document.getElementById('av-selo').textContent + ' ' + document.getElementById('av-video').videoWidth + 'x' + document.getElementById('av-video').videoHeight`));
    ok(await c(`document.getElementById('av-selo').textContent`) === 'Ao vivo', 'Conectou direto (WebRTC), sem modo reserva');
    ok(await ui(`views.get('t-pokeafk').overlay === 'celular'`), 'No PC o painel diz "Aberta no celular"');
    await sleep(1500);
    await foto('celular-aovivo.png');
    const jogo = () => require('electron').BrowserWindow.getAllWindows().find((w) => /127\.0\.0\.1:47994/.test(w.webContents.getURL()));
    // Toque: calcula onde na tela do celular fica o ponto (300,150) do jogo e toca lá.
    const tocar = (gx, gy) => c(`(() => {
      const p = document.getElementById('av-palco').getBoundingClientRect();
      const s = Math.min(p.width / av.W, p.height / av.H); const ox = (p.width - av.W * s) / 2; const oy = (p.height - av.H * s) / 2;
      const x = p.left + av.tx + (ox + ${gx} * s) * av.z; const y = p.top + av.ty + (oy + ${gy} * s) * av.z;
      const alvo = document.getElementById('av-palco');
      const t = new Touch({ identifier: 1, target: alvo, clientX: x, clientY: y });
      alvo.dispatchEvent(new TouchEvent('touchstart', { touches: [t], changedTouches: [t], cancelable: true, bubbles: true }));
      alvo.dispatchEvent(new TouchEvent('touchend', { touches: [], changedTouches: [t], cancelable: true, bubbles: true }));
      return [x, y];
    })()`);
    await tocar(300, 150);
    await sleep(700);
    const cl1 = await jogo().webContents.executeJavaScript('cliques');
    ok(cl1.length === 1 && Math.abs(cl1[0][0] - 300) <= 2 && Math.abs(cl1[0][1] - 150) <= 2, 'Toque no celular vira clique no lugar certo do jogo', JSON.stringify(cl1));
    // Pinça: dois dedos afastando = zoom só no celular (nenhum clique no jogo)
    await c(`(() => {
      const alvo = document.getElementById('av-palco');
      const T = (id, x, y) => new Touch({ identifier: id, target: alvo, clientX: x, clientY: y });
      const ev = (tipo, ts, ch) => alvo.dispatchEvent(new TouchEvent(tipo, { touches: ts, changedTouches: ch || ts, cancelable: true, bubbles: true }));
      const a = T(1, 400, 200); ev('touchstart', [a]);
      const b = T(2, 460, 200); ev('touchstart', [a, b]);
      ev('touchmove', [T(1, 300, 200), T(2, 560, 200)]);
      ev('touchend', [], [T(1, 300, 200), T(2, 560, 200)]);
      return av.z;
    })()`);
    await sleep(500);
    ok(await c('av.z') > 2 && await c(`!document.getElementById('av-zoom').hidden`), 'Dois dedos dão zoom na imagem do celular', String(await c('av.z')));
    ok((await jogo().webContents.executeJavaScript('cliques')).length === 1, 'O zoom não clica no jogo');
    await tocar(320, 160);
    await sleep(700);
    const cl2 = await jogo().webContents.executeJavaScript('cliques');
    ok(cl2.length === 2 && Math.abs(cl2[1][0] - 320) <= 2 && Math.abs(cl2[1][1] - 160) <= 2, 'Com zoom, o toque continua caindo no lugar certo', JSON.stringify(cl2));
    await foto('celular-aovivo-zoom.png');
    await c(`document.getElementById('av-zoom').click(); true`);
    // Teclado
    await c(`(() => { const i = document.getElementById('av-teclado'); i.focus(); for (const ch of 'oi') { i.value += ch; i.dispatchEvent(new InputEvent('input', { inputType: 'insertText', data: ch, bubbles: true })); } i.dispatchEvent(new InputEvent('input', { inputType: 'deleteContentBackward', bubbles: true })); return true; })()`);
    await sleep(600);
    ok((await jogo().webContents.executeJavaScript('teclas.join("")')) === 'oiBS', 'Teclado do celular chega no jogo', JSON.stringify(await jogo().webContents.executeJavaScript('teclas')));
    // Modo reserva
    await c(`avModoReserva(); true`);
    await sleep(2500);
    ok(await c(`document.getElementById('av-img').src.startsWith('data:image/jpeg') && !document.getElementById('av-img').hidden`), 'Modo reserva mostra a foto da tela');
    await tocar(100, 100);
    await sleep(1200);
    const cl3 = await jogo().webContents.executeJavaScript('cliques');
    ok(cl3.length === 3 && Math.abs(cl3[2][0] - 100) <= 2, 'No modo reserva o toque também chega', JSON.stringify(cl3));
    // Fechar (botão voltar do Android)
    await c(`history.back(); true`);
    await sleep(2000);
    ok(await c(`document.getElementById('aovivo').hidden && !document.getElementById('tela-contas').hidden`), 'Voltar fecha o ao vivo e volta para as contas');
    ok(await ui(`!views.get('t-pokeafk').noCelular`) && !jogo(), 'A conta voltou para o painel do PC');
    cel.setSize(412, 860);
    await sleep(400);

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
  try { if (jogoSrv) jogoSrv.close(); } catch { /* fechado */ }
  try { if (srv) srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
