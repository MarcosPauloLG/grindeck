'use strict';
// PROVA 2: a conta aberta numa janela invisível própria (mesma sessão do painel),
// com o app escondido na bandeja. Testa: (W1) janela escondida comum, (W2) janela
// "offscreen" (desenha sem tela). Para cada uma: a página desenha? a captura recebe
// quadros? o WebRTC passa? o clique chega sem mexer no mouse?
const path = require('path');
const http = require('http');
const { BrowserWindow, screen } = require('electron');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const PAGINA = `<!doctype html><body style="margin:0;background:#123">
<canvas id="c" width="400" height="300"></canvas>
<script>
window.n = 0; window.cliques = [];
const ctx = document.getElementById('c').getContext('2d');
(function q(){ n++; ctx.fillStyle = 'hsl(' + (n * 7 % 360) + ',80%,50%)'; ctx.fillRect(0,0,400,300); requestAnimationFrame(q); })();
addEventListener('click', (e) => cliques.push([e.clientX, e.clientY]));
</script></body>`;

module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const srv = http.createServer((q, r) => { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(PAGINA); });
  const abertas = [];
  try {
    await new Promise((r) => srv.listen(47992, '127.0.0.1', r));
    await sleep(2500);
    win.hide(); // app na bandeja
    await sleep(800);
    const tx = new BrowserWindow({ show: false, webPreferences: { backgroundThrottling: false, contextIsolation: true, sandbox: true } });
    abertas.push(tx);
    await tx.loadFile(path.join(__dirname, '..', 'src', 'aovivo.html'));
    const t = (js) => tx.webContents.executeJavaScript(js, true);

    for (const [nome, extra] of [['W1 janela escondida', {}], ['W2 offscreen', { offscreen: true }]]) {
      const w = new BrowserWindow({ show: false, width: 1280, height: 720, webPreferences: { partition: 'persist:painel-tpokeafk', backgroundThrottling: false, contextIsolation: true, sandbox: true, ...extra } });
      abertas.push(w);
      let pinturas = 0;
      if (extra.offscreen) { w.webContents.setFrameRate(30); w.webContents.on('paint', () => { pinturas++; }); }
      await w.loadURL('http://127.0.0.1:47992/');
      await sleep(1000);
      const a = await w.webContents.executeJavaScript('n');
      await sleep(3000);
      const b = await w.webContents.executeJavaScript('n');
      ok(b - a >= 60, `${nome}: a página desenha com o app na bandeja`, `+${b - a} desenhos em 3s${extra.offscreen ? `, ${pinturas} pinturas` : ''}`);
      const id = w.webContents.getMediaSourceId(tx.webContents);
      const r = await t(`(async () => {
        try {
          const s = await navigator.mediaDevices.getUserMedia({ audio: false, video: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: ${JSON.stringify(id)}, maxWidth: 1280, maxHeight: 720, maxFrameRate: 30 } } });
          const v = document.createElement('video'); v.muted = true; v.srcObject = s; document.body.appendChild(v); await v.play();
          let f = 0; const ini = performance.now();
          await Promise.race([new Promise((res) => { const cb = () => { f++; if (performance.now() - ini < 3000) v.requestVideoFrameCallback(cb); else res(); }; v.requestVideoFrameCallback(cb); }), new Promise((res) => setTimeout(res, 4500))]);
          const a1 = new RTCPeerConnection(), b1 = new RTCPeerConnection();
          a1.onicecandidate = (e) => e.candidate && b1.addIceCandidate(e.candidate);
          b1.onicecandidate = (e) => e.candidate && a1.addIceCandidate(e.candidate);
          for (const tr of s.getTracks()) a1.addTrack(tr, s);
          const chegou = new Promise((res) => { b1.ontrack = (e) => res(e.streams[0]); });
          const of = await a1.createOffer(); await a1.setLocalDescription(of); await b1.setRemoteDescription(of);
          const an = await b1.createAnswer(); await b1.setLocalDescription(an); await a1.setRemoteDescription(an);
          const s2 = await chegou; const v2 = document.createElement('video'); v2.muted = true; v2.srcObject = s2; document.body.appendChild(v2); await v2.play();
          await new Promise((rr) => setTimeout(rr, 3000));
          let dec = 0; (await b1.getStats()).forEach((x) => { if (x.type === 'inbound-rtp' && x.kind === 'video') dec = x.framesDecoded; });
          a1.close(); b1.close(); s.getTracks().forEach((x) => x.stop()); v.remove(); v2.remove();
          return { f, w: v.videoWidth, h: v.videoHeight, dec };
        } catch (e) { return { erro: e.name + ': ' + e.message }; }
      })()`);
      ok(r.f >= 30, `${nome}: a captura recebe quadros`, JSON.stringify(r));
      ok(r.dec >= 30, `${nome}: o vídeo passa pelo WebRTC`, `${r.dec} quadros decodificados`);
      const m0 = screen.getCursorScreenPoint();
      w.webContents.sendInputEvent({ type: 'mouseDown', x: 200, y: 100, button: 'left', clickCount: 1 });
      w.webContents.sendInputEvent({ type: 'mouseUp', x: 200, y: 100, button: 'left', clickCount: 1 });
      await sleep(400);
      const c = await w.webContents.executeJavaScript('cliques');
      const m1 = screen.getCursorScreenPoint();
      ok(c.length === 1 && c[0][0] === 200 && c[0][1] === 100 && m0.x === m1.x && m0.y === m1.y, `${nome}: clique no lugar certo, mouse parado`, JSON.stringify(c));
      w.destroy();
    }
    win.show();
  } catch (e) {
    ok(false, 'Erro na prova', e.stack);
  }
  for (const w of abertas) { try { if (!w.isDestroyed()) w.destroy(); } catch { /* fechada */ } }
  try { srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
