'use strict';
// PROVA da etapa 2 (antes de mexer no app): a imagem de um painel continua chegando
// com o painel escondido (outra página do app) e com o app minimizado na bandeja;
// passa por WebRTC; e um clique enviado com sendInputEvent cai no lugar certo,
// sem mexer no mouse do PC. Página falsa local, sem acessar os jogos.
const http = require('http');
const { webContents, BrowserWindow, session, screen } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGINA = `<!doctype html><body style="margin:0;background:#123">
<canvas id="c" width="400" height="300"></canvas>
<script>
window.n = 0; window.cliques = []; window.teclas = '';
const ctx = document.getElementById('c').getContext('2d');
(function q(){ n++; ctx.fillStyle = 'hsl(' + (n * 7 % 360) + ',80%,50%)'; ctx.fillRect(0,0,400,300); ctx.fillStyle='#fff'; ctx.font='60px sans-serif'; ctx.fillText(n, 40, 160); requestAnimationFrame(q); })();
addEventListener('click', (e) => cliques.push([e.clientX, e.clientY]));
addEventListener('keydown', (e) => { teclas += e.key; });
</script></body>`;

module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGINA); });
  let tx = null;
  try {
    await new Promise((r) => srv.listen(47991, '127.0.0.1', r));
    await sleep(2500);
    await ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
    const part = session.fromPartition('persist:painel-tpokeafk');
    const g = webContents.getAllWebContents().find((w) => w.getType() === 'webview' && w.session === part);
    await g.loadURL('http://127.0.0.1:47991/').catch(() => {});
    await sleep(800);

    // Esconde o painel: vai para a página Início (a grade some).
    await ui(`document.getElementById('game-home').click(); true`);
    await sleep(1500);
    ok(await ui(`(() => { const r = document.querySelector('.panel')?.getBoundingClientRect(); return !r || r.width === 0 || getComputedStyle(document.getElementById('grid') || document.body).display === 'none' || !!cfg.inicio; })()`), 'Painel escondido (página Início aberta)');

    // Caminho B: o próprio Electron entrega os quadros do painel escondido.
    let quadros = 0; let tam = '';
    g.beginFrameSubscription(false, (img) => { quadros++; const s = img.getSize(); tam = s.width + 'x' + s.height; });
    const b0 = await g.executeJavaScript('n');
    await sleep(3000);
    const b1 = await g.executeJavaScript('n');
    g.endFrameSubscription();
    ok(quadros >= 30, 'Caminho B (quadros do Electron) com o painel escondido', quadros + ' quadros em 3s, ' + tam + ', +' + (b1 - b0) + ' desenhos');
    // Caminho A precisa começar com o painel visível: volta para a grade.
    await ui(`selectGame('all'); true`);
    await sleep(1500);
    // Janela de transmissão (escondida), como o app vai usar.
    tx = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true } });
    await tx.loadFile(require('path').join(__dirname, '..', 'src', 'aovivo.html'));
    const t = (js) => tx.webContents.executeJavaScript(js, true);
    const id = g.getMediaSourceId(tx.webContents);
    ok(!!id, 'Pegou a "fonte de vídeo" do painel');
    const contar = `(async () => {
      const v = window.vid; let f = 0; const ini = performance.now();
      await new Promise((res) => { const cb = () => { f++; if (performance.now() - ini < 3000) v.requestVideoFrameCallback(cb); else res(); }; v.requestVideoFrameCallback(cb); });
      return { f, w: v.videoWidth, h: v.videoHeight };
    })()`;
    const r1 = await t(`(async () => {
      const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: ${JSON.stringify(id)}, maxWidth: 1280, maxHeight: 800, maxFrameRate: 30 } } });
      window.fonte = s;
      const v = document.createElement('video'); v.muted = true; v.srcObject = s; document.body.appendChild(v); await v.play(); window.vid = v;
      return 'ok';
    })().catch((e) => e.name + ': ' + e.message)`).catch((e) => (e && (e.name || '') + ': ' + (e.message || JSON.stringify(e))) || String(e));
    ok(r1 === 'ok', 'Captura do painel começou', r1);
    await ui(`document.getElementById('game-home').click(); true`);
    await sleep(1500);
    const n0 = await g.executeJavaScript('n');
    const q1 = await t(contar);
    const n1 = await g.executeJavaScript('n');
    ok(q1.f >= 30, 'Painel escondido: chegam quadros de vídeo', `${q1.f} quadros em 3s, ${q1.w}x${q1.h}`);
    ok(n1 - n0 >= 60, 'Painel escondido: a página continua desenhando', `+${n1 - n0} desenhos`);

    // App minimizado na bandeja.
    win.hide();
    await sleep(1500);
    const m0 = await g.executeJavaScript('n');
    const q2 = await t(contar);
    const m1 = await g.executeJavaScript('n');
    ok(q2.f >= 30 && m1 - m0 >= 60, 'App escondido na bandeja: o vídeo continua', `${q2.f} quadros, +${m1 - m0} desenhos`);

    // WebRTC: manda o vídeo de uma conexão para outra (como PC -> celular) e conta o que chegou.
    const rtc = await t(`(async () => {
      const a = new RTCPeerConnection(), b = new RTCPeerConnection();
      a.onicecandidate = (e) => e.candidate && b.addIceCandidate(e.candidate);
      b.onicecandidate = (e) => e.candidate && a.addIceCandidate(e.candidate);
      for (const tr of window.fonte.getTracks()) a.addTrack(tr, window.fonte);
      const chegou = new Promise((res) => { b.ontrack = (e) => res(e.streams[0]); });
      const of = await a.createOffer(); await a.setLocalDescription(of); await b.setRemoteDescription(of);
      const an = await b.createAnswer(); await b.setLocalDescription(an); await a.setRemoteDescription(an);
      const s = await chegou; const v = document.createElement('video'); v.muted = true; v.srcObject = s; document.body.appendChild(v); await v.play();
      await new Promise((r) => setTimeout(r, 3000));
      const st = await b.getStats(); let dec = 0, fps = 0, codec = '';
      st.forEach((x) => { if (x.type === 'inbound-rtp' && x.kind === 'video') { dec = x.framesDecoded; fps = x.framesPerSecond || 0; } if (x.type === 'codec' && /video/.test(x.mimeType)) codec = x.mimeType; });
      a.close(); b.close();
      return { dec, fps, codec };
    })()`).catch((e) => ({ erro: String(e) }));
    ok(rtc.dec >= 30, 'WebRTC: o vídeo chega do outro lado', JSON.stringify(rtc));

    // Clique e tecla sem mexer no mouse do PC.
    const mouseAntes = screen.getCursorScreenPoint();
    g.sendInputEvent({ type: 'mouseDown', x: 123, y: 77, button: 'left', clickCount: 1 });
    g.sendInputEvent({ type: 'mouseUp', x: 123, y: 77, button: 'left', clickCount: 1 });
    for (const k of ['o', 'i']) { g.sendInputEvent({ type: 'keyDown', keyCode: k }); g.sendInputEvent({ type: 'char', keyCode: k }); g.sendInputEvent({ type: 'keyUp', keyCode: k }); }
    await sleep(500);
    const cliques = await g.executeJavaScript('cliques');
    const teclas = await g.executeJavaScript('teclas');
    const mouseDepois = screen.getCursorScreenPoint();
    ok(cliques.length === 1 && cliques[0][0] === 123 && cliques[0][1] === 77, 'Clique cai no lugar certo do painel escondido', JSON.stringify(cliques));
    ok(teclas === 'oi', 'Teclas chegam no painel', teclas);
    ok(mouseAntes.x === mouseDepois.x && mouseAntes.y === mouseDepois.y, 'O mouse do PC não se mexeu', `${mouseAntes.x},${mouseAntes.y}`);
    win.show();
  } catch (e) {
    ok(false, 'Erro na prova', e.stack);
  }
  try { if (tx) tx.destroy(); } catch { /* fechada */ }
  try { srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
