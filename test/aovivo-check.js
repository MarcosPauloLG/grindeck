'use strict';
// Etapa 2 no PC: um "celular falso" pareia, abre uma conta ao vivo (PIN), recebe o
// vídeo por WebRTC (numa janela escondida que faz o papel do celular), manda toques
// e confere que chegam no lugar certo. Página falsa local, sem acessar os jogos.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { BrowserWindow } = require('electron');
const P = require('../src/celular-proto');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGINA = `<!doctype html><body style="margin:0;background:#123;height:100vh">
<canvas id="c" width="600" height="300"></canvas><input id="campo" style="position:absolute;left:20px;top:320px;width:300px;font-size:20px">
<script>
window.n = 0; window.cliques = []; window.arrastos = 0; window.rolagem = 0;
const ctx = document.getElementById('c').getContext('2d');
(function q(){ n++; ctx.fillStyle = 'hsl(' + (n * 7 % 360) + ',80%,50%)'; ctx.fillRect(0,0,600,300); requestAnimationFrame(q); })();
addEventListener('click', (e) => cliques.push([e.clientX, e.clientY]));
window.movs = []; addEventListener('mousemove', (e) => { movs.push(e.buttons + ':' + e.clientX); if (e.buttons & 1) arrastos++; });
addEventListener('wheel', (e) => { rolagem += e.deltaY; });
</script></body>`;

module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const erros = [];
  win.webContents.on('console-message', (e) => {
    if ((e.level === 'error' || e.level === 3) && /SyntaxError|ReferenceError|TypeError|Uncaught|already been declared|is not defined/.test(e.message)) erros.push(`${e.message} @${path.basename(e.sourceId || '')}:${e.lineNumber}`);
  });
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGINA); });
  let cel = null;
  let base = '';
  const post = async (rota, corpo) => {
    try { const r = await fetch(base + rota, { method: 'POST', body: JSON.stringify(corpo) }); return { status: r.status, corpo: JSON.parse(await r.text()) }; } catch (e) { return { status: 0, corpo: {} }; }
  };
  async function sessao(par, extra, pcPub, segredo) {
    const np = P.aleatorio(16);
    const r = await post('/v1/ola', { pub: P.paraB64(par.pub), np: P.paraB64(np), ...extra });
    if (r.status !== 200) return null;
    if (!pcPub) pcPub = r.corpo.pub;
    const chave = await P.chaveSessao(par.priv, P.deB64(pcPub), np, P.deB64(r.corpo.nc), segredo || '');
    const s = { n: 0, pub: pcPub };
    s.pedir = async (obj) => {
      s.n += 1;
      const rr = await post('/v1/msg', { sid: r.corpo.sid, n: s.n, ct: await P.cifrar(chave, 0, s.n, r.corpo.sid, obj) });
      return rr.status === 200 ? P.decifrar(chave, 1, s.n, r.corpo.sid, rr.corpo.ct) : { http: rr.status };
    };
    return s;
  }
  const janelaConta = () => BrowserWindow.getAllWindows().find((w) => /127\.0\.0\.1:47993/.test(w.webContents.getURL()));

  try {
    await new Promise((r) => srv.listen(47993, '127.0.0.1', r));
    await sleep(3000);
    await ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
    await ui(`api.celPin('112233')`);
    await ui(`api.celConectar()`);
    const q = P.lerQr(fs.readFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'celular-qr.txt'), 'utf8'));
    base = `http://127.0.0.1:${q.porta}`;
    const par = await P.gerarPar(false);
    const s0 = await sessao(par, { qr: q.qr }, null, q.s);
    const pr = await s0.pedir({ t: 'parear', pin: '112233', nome: 'Celular ao vivo' });
    ok(pr.ok, 'Celular falso pareado');
    const s = await sessao(par, { dev: pr.dev }, s0.pub, '');

    // PIN de novo para abrir ao vivo
    const semPin = await s.pedir({ t: 'aovivo-abrir', conta: 't-pokeafk', largura: 1280, altura: 720 });
    ok(semPin.erro === 'pin', 'Abrir ao vivo sem PIN é recusado', JSON.stringify(semPin));
    const errado = await s.pedir({ t: 'aovivo-abrir', conta: 't-pokeafk', largura: 1280, altura: 720, pin: '000000' });
    ok(errado.erro === 'pin', 'PIN errado também é recusado (e conta como erro)', JSON.stringify(errado));
    const ab = await s.pedir({ t: 'aovivo-abrir', conta: 't-pokeafk', largura: 1280, altura: 720, pin: '112233' });
    ok(ab.ok && ab.largura === 1280 && ab.altura === 720, 'Com o PIN certo, a conta abre ao vivo', JSON.stringify(ab));
    await sleep(1500);
    ok(await ui(`views.get('t-pokeafk').overlay === 'celular' && views.get('t-pokeafk').unloaded`), 'No PC, o painel mostra "Aberta no celular" (conta fechada lá)');
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'aovivo-painel.png'), (await win.capturePage()).toPNG());
    const lista = await s.pedir({ t: 'lista' });
    ok(lista.contas.find((c) => c.id === 't-pokeafk').status === 'celular', 'Lista mostra "No celular"');
    const jc = janelaConta();
    ok(!!jc && !jc.isVisible(), 'A conta abriu numa janela invisível', jc ? jc.webContents.getURL() : 'nenhuma');
    ok(jc && jc.webContents.isAudioMuted(), 'Sem som no PC');

    // O app vai para a bandeja: tem que continuar.
    win.hide();
    await sleep(800);

    // Modo reserva: foto da tela
    const qd = await s.pedir({ t: 'aovivo-quadro', conta: 't-pokeafk' });
    ok(typeof qd.img === 'string' && qd.img.startsWith('data:image/jpeg') && qd.img.length > 3000, 'Modo reserva: foto da tela chega', `${qd.img ? Math.round(qd.img.length / 1024) : 0} KB`);

    // WebRTC: o "celular" é uma janela escondida (o mesmo Chromium que o Android usa).
    cel = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true } });
    await cel.loadFile(path.join(__dirname, '..', 'src', 'aovivo.html'));
    const c = (js) => cel.webContents.executeJavaScript(js, true);
    const oferta = await c(`(async () => {
      const pc = new RTCPeerConnection({ iceServers: [] }); window.pc = pc;
      pc.addTransceiver('video', { direction: 'recvonly' });
      window.dc = pc.createDataChannel('toques', { ordered: true });
      window.chegou = new Promise((r) => { pc.ontrack = (e) => r(e.streams[0] || new MediaStream([e.track])); });
      await pc.setLocalDescription(await pc.createOffer());
      await new Promise((r) => { if (pc.iceGatheringState === 'complete') r(); pc.onicegatheringstatechange = () => pc.iceGatheringState === 'complete' && r(); setTimeout(r, 2500); });
      return pc.localDescription.sdp;
    })()`);
    const resp = await s.pedir({ t: 'aovivo-oferta', conta: 't-pokeafk', sdp: oferta });
    ok(typeof resp.sdp === 'string' && /a=candidate/.test(resp.sdp), 'PC responde a oferta WebRTC', resp.erro || '');
    ok(!/\.local /.test(resp.sdp || ''), 'Resposta usa o IP do PC (não o nome .local)');
    const rtc = await c(`(async () => {
      await pc.setRemoteDescription({ type: 'answer', sdp: ${JSON.stringify(resp.sdp || '')} });
      const s = await Promise.race([chegou, new Promise((r) => setTimeout(() => r(null), 8000))]);
      if (!s) return { erro: 'sem-video', estado: pc.connectionState };
      const v = document.createElement('video'); v.muted = true; v.srcObject = s; document.body.appendChild(v); await v.play();
      await new Promise((r) => { if (dc.readyState === 'open') r(); dc.onopen = r; setTimeout(r, 5000); });
      await new Promise((r) => setTimeout(r, 3000));
      let dec = 0; (await pc.getStats()).forEach((x) => { if (x.type === 'inbound-rtp' && x.kind === 'video') dec = x.framesDecoded; });
      return { dec, w: v.videoWidth, h: v.videoHeight, estado: pc.connectionState, dc: dc.readyState };
    })()`);
    ok(rtc.dec >= 30 && rtc.estado === 'connected', 'Vídeo chega no "celular" por WebRTC (app na bandeja)', JSON.stringify(rtc));
    ok(rtc.w === 1280 && rtc.h === 720, 'Vídeo no tamanho pedido (deitado)', `${rtc.w}x${rtc.h}`);

    // Toques pelo canal do WebRTC
    await c(`for (const ev of [{k:'d',x:150,y:80},{k:'u',x:150,y:80}]) dc.send(JSON.stringify(ev)); true`);
    await c(`(async () => { dc.send(JSON.stringify({k:'d',x:100,y:100})); for (let i = 1; i <= 5; i++) { await new Promise((r) => setTimeout(r, 40)); dc.send(JSON.stringify({k:'m',x:100 + i * 20,y:100})); } await new Promise((r) => setTimeout(r, 40)); dc.send(JSON.stringify({k:'u',x:200,y:100})); return true; })()`); // como o dedo: um movimento a cada 40 ms
    await c(`dc.send(JSON.stringify({k:'w',x:300,y:150,dy:240})); true`);
    await sleep(800);
    const jw = janelaConta().webContents;
    const cl = await jw.executeJavaScript('cliques');
    ok(cl.length >= 1 && cl[0][0] === 150 && cl[0][1] === 80, 'Toque do celular vira clique no lugar certo', JSON.stringify(cl));
    ok(await jw.executeJavaScript('arrastos') >= 3, 'Arrastar funciona', JSON.stringify(await jw.executeJavaScript('movs')).slice(0, 120));
    ok(Math.abs(await jw.executeJavaScript('rolagem')) > 0, 'Rolar funciona');
    // Teclado: clica no campo e digita
    await c(`dc.send(JSON.stringify({k:'d',x:60,y:335})); dc.send(JSON.stringify({k:'u',x:60,y:335})); for (const ch of 'Olá 1') dc.send(JSON.stringify({k:'c',ch})); dc.send(JSON.stringify({k:'t',tecla:'Backspace'})); true`);
    await sleep(600);
    ok(await jw.executeJavaScript(`document.getElementById('campo').value`) === 'Olá ', 'Teclado do celular digita (com acento e apagar)', await jw.executeJavaScript(`document.getElementById('campo').value`));

    // Lista fechada: eventos estranhos são ignorados
    const n0 = (await jw.executeJavaScript('cliques')).length;
    for (const ev of [{ k: 'abrir', url: 'https://exemplo.invalid' }, { k: 'd', x: 'a', y: 1 }, { k: 'c', ch: '\u0003' }, { k: 't', tecla: 'F12' }, { k: 'c', ch: 'abc' }]) {
      ok((await s.pedir({ t: 'aovivo-toque', conta: 't-pokeafk', ev })).erro === 'evento', `Evento fora da lista é recusado: ${JSON.stringify(ev).slice(0, 40)}`);
    }
    ok((await s.pedir({ t: 'aovivo-toque', conta: 't-pokeafk', ev: { k: 'd', x: 99999, y: -50 } })).ok, 'Coordenada fora da tela é limitada à borda');
    await s.pedir({ t: 'aovivo-toque', conta: 't-pokeafk', ev: { k: 'u', x: 99999, y: -50 } });
    ok((await s.pedir({ t: 'aovivo-toque', conta: 't-pokeafk', ev: { k: 'd', x: 10, y: 10 } })).ok, 'Modo reserva: toque pelo canal cifrado funciona');
    await s.pedir({ t: 'aovivo-toque', conta: 't-pokeafk', ev: { k: 'u', x: 10, y: 10 } });
    await sleep(300);
    ok((await jw.executeJavaScript('cliques')).length === n0 + 2, 'Só os toques válidos chegaram');

    // Outro celular não mexe nessa conta
    const par2 = await P.gerarPar(false);
    await ui(`api.celConectar()`);
    const q2 = P.lerQr(fs.readFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'celular-qr.txt'), 'utf8'));
    const t0 = await sessao(par2, { qr: q2.qr }, null, q2.s);
    const pr2 = await t0.pedir({ t: 'parear', pin: '112233', nome: 'Outro celular' });
    const s2 = await sessao(par2, { dev: pr2.dev }, t0.pub, '');
    ok((await s2.pedir({ t: 'aovivo-toque', conta: 't-pokeafk', ev: { k: 'd', x: 5, y: 5 } })).erro === 'fechada', 'Outro celular não manda toques na conta');
    ok((await s2.pedir({ t: 'aovivo-abrir', conta: 't-pokeafk', largura: 1280, altura: 720, pin: '112233' })).erro === 'ocupada', 'Outro celular não abre a mesma conta');
    ok((await s2.pedir({ t: 'cmd', conta: 't-pokeafk', acao: 'recarregar' })).erro === 'no-celular', 'Recarregar pela lista não mexe na conta que está ao vivo');

    // Fechar no celular: a conta volta para o painel
    win.show();
    ok((await s.pedir({ t: 'aovivo-fechar', conta: 't-pokeafk' })).ok, 'Fechar no celular');
    await sleep(1500);
    ok(!janelaConta(), 'Janela invisível fechada');
    ok(await ui(`(() => { const v = views.get('t-pokeafk'); return !v.noCelular && !v.unloaded && v.overlay !== 'celular'; })()`), 'A conta voltou para o painel do PC');

    // "Trazer de volta" pelo PC
    await s.pedir({ t: 'aovivo-abrir', conta: 't-pokeidle', largura: 1000, altura: 600, pin: '112233' });
    await sleep(1200);
    await ui(`document.querySelector('.panel[data-id="t-pokeidle"] [data-act="overlay"], #panel-t-pokeidle [data-act="overlay"]') ? document.querySelector('.panel[data-id="t-pokeidle"] [data-act="overlay"], #panel-t-pokeidle [data-act="overlay"]').click() : celTrazerDeVolta(views.get('t-pokeidle')); true`);
    await sleep(1500);
    ok(await ui(`!views.get('t-pokeidle').noCelular`) && (await s.pedir({ t: 'aovivo-ping', conta: 't-pokeidle' })).erro === 'fechada', '"Trazer de volta" no PC fecha no celular');

    // Remover o celular fecha o que ele tinha aberto
    await s.pedir({ t: 'aovivo-abrir', conta: 't-pokemoon', largura: 1280, altura: 720, pin: '112233' });
    await sleep(1000);
    const id = await ui(`api.celEstado().then((e) => e.dispositivos.find((d) => d.nome === 'Celular ao vivo').id)`);
    await ui(`api.celRemover(${JSON.stringify(id)})`);
    await sleep(1500);
    ok(await ui(`!views.get('t-pokemoon').noCelular`), 'Celular removido: a conta volta para o PC');

    ok(!erros.length, 'Sem erro de script', erros.slice(0, 3).join(' / '));
  } catch (e) {
    ok(false, 'Erro no teste', e.stack);
  }
  try { if (cel) cel.destroy(); } catch { /* fechada */ }
  try { srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
