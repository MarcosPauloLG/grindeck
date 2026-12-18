'use strict';
/* global tx */
// Janela de transmissão: captura a janela invisível da conta e manda por WebRTC.
// Sem servidor TURN/STUN: só a rede local (candidatos "host").
const fontes = new Map(); // conta -> { stream, video, pc, canvas }

function esperarIce(pc, ms) {
  if (pc.iceGatheringState === 'complete') return Promise.resolve();
  return new Promise((res) => {
    const t = setTimeout(res, ms);
    pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); res(); } });
  });
}

// O Chromium esconde o IP local trocando por um nome "xxxx.local", que o celular nem sempre
// consegue achar. Troca pelos IPs de verdade do PC (o celular só fala com quem está no QR).
function trocarMdns(sdp, ips) {
  if (!ips || !ips.length) return sdp;
  return sdp.split(/\r\n/).flatMap((l) => {
    const m = /^(a=candidate:\S+ \d+ udp \d+ )([0-9a-f-]+\.local)( \d+ typ host.*)$/i.exec(l);
    if (!m) return [l];
    return ips.map((ip, i) => `${m[1].replace(/^a=candidate:(\S+)/, `a=candidate:$1${i}`)}${ip}${m[3]}`);
  }).join('\r\n');
}

tx.onCapturar(async ({ id, conta, fonte, largura, altura }) => {
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: false,
      video: { mandatory: { chromeMediaSource: 'tab', chromeMediaSourceId: fonte, minWidth: largura, maxWidth: largura, minHeight: altura, maxHeight: altura, maxFrameRate: 30 } },
    });
    const video = document.createElement('video');
    video.muted = true;
    video.srcObject = stream;
    document.body.appendChild(video);
    await video.play();
    const velho = fontes.get(conta);
    if (velho) parar(conta);
    fontes.set(conta, { stream, video, pc: null, canvas: document.createElement('canvas') });
    tx.responder(id, { ok: true });
  } catch (e) {
    tx.responder(id, { erro: `${e.name}: ${e.message}` });
  }
});

tx.onOferta(async ({ id, conta, sdp, ips }) => {
  const f = fontes.get(conta);
  if (!f) { tx.responder(id, { erro: 'sem-captura' }); return; }
  try {
    if (f.pc) { try { f.pc.close(); } catch { /* segue */ } }
    const pc = new RTCPeerConnection({ iceServers: [] });
    f.pc = pc;
    for (const t of f.stream.getVideoTracks()) {
      t.contentHint = 'detail'; // jogo: texto nítido vale mais que movimento suave
      const s = pc.addTrack(t, f.stream);
      try { const p = s.getParameters(); p.encodings = [{ maxBitrate: 4000000, maxFramerate: 30 }]; p.degradationPreference = 'maintain-resolution'; await s.setParameters(p); } catch { /* segue */ }
    }
    pc.ondatachannel = (ev) => {
      const dc = ev.channel;
      if (dc.label !== 'toques') return;
      dc.onmessage = (m) => {
        if (typeof m.data !== 'string' || m.data.length > 500) return;
        try { tx.entrada(conta, JSON.parse(m.data)); } catch { /* ignora */ }
      };
    };
    pc.onconnectionstatechange = () => tx.estado(conta, pc.connectionState);
    await pc.setRemoteDescription({ type: 'offer', sdp });
    const resp = await pc.createAnswer();
    await pc.setLocalDescription(resp);
    await esperarIce(pc, 2500);
    tx.responder(id, { sdp: trocarMdns(pc.localDescription.sdp, ips) });
  } catch (e) {
    tx.responder(id, { erro: `${e.name}: ${e.message}` });
  }
});

// Modo reserva: uma foto (JPEG) do que está na tela agora.
tx.onQuadro(({ id, conta }) => {
  const f = fontes.get(conta);
  if (!f || !f.video.videoWidth) { tx.responder(id, { erro: 'sem-imagem' }); return; }
  const esc = Math.min(1, 1100 / f.video.videoWidth);
  f.canvas.width = Math.round(f.video.videoWidth * esc);
  f.canvas.height = Math.round(f.video.videoHeight * esc);
  f.canvas.getContext('2d').drawImage(f.video, 0, 0, f.canvas.width, f.canvas.height);
  tx.responder(id, { img: f.canvas.toDataURL('image/jpeg', 0.7) });
});

function parar(conta) {
  const f = fontes.get(conta);
  if (!f) return;
  fontes.delete(conta);
  try { if (f.pc) f.pc.close(); } catch { /* segue */ }
  for (const t of f.stream.getTracks()) t.stop();
  f.video.remove();
}
tx.onParar(({ conta }) => parar(conta));
