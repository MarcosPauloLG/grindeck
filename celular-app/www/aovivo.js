'use strict';
/* global $, pedir, aviso, textoErro, viaNuvem, nuvemTurn */
// Controle ao vivo: tela cheia, deitado. Vídeo por WebRTC direto do PC (rede local);
// se não conectar, modo reserva com uma foto da tela a cada toque.
// Toque = clique; arrastar = arrastar; dois dedos = zoom só na imagem do celular.
const av = {
  conta: null, W: 1280, H: 720, rtc: null, dc: null, reserva: false,
  z: 1, tx: 0, ty: 0, ping: null, fotoT: null, empilhou: false, fila: Promise.resolve(),
};
function avAtivo() { return !!av.conta; }

function plugin(nome) {
  const cap = window.capacitorExports;
  if (!cap || !cap.Capacitor || !cap.Capacitor.isNativePlatform()) return null;
  try { return cap.registerPlugin(nome); } catch { return null; }
}
// Um pedido por vez (o PC confere a ordem das mensagens).
function avPedir(obj, ms) {
  const p = av.fila.then(() => pedir(obj, false, ms));
  av.fila = p.catch(() => {});
  return p;
}

// ------------------------------------------------------------ PIN / digital
let avContaPendente = null;
async function avAbrir(c) {
  avContaPendente = c;
  $('av-auth-txt').textContent = `${c.nome}: confirme que é você.`;
  $('av-pin').value = '';
  $('av-auth-erro').textContent = '';
  $('av-bio').hidden = true;
  $('av-auth').hidden = false;
  const bio = plugin('NativeBiometric');
  if (bio) {
    try { const r = await bio.isAvailable(); $('av-bio').hidden = !(r && r.isAvailable); } catch { /* sem digital */ }
  }
  setTimeout(() => $('av-pin').focus(), 50);
}
function avAuthFechar() { $('av-auth').hidden = true; avContaPendente = null; }
$('av-cancelar').addEventListener('click', avAuthFechar);
$('av-pin-ok').addEventListener('click', () => {
  const pin = $('av-pin').value.trim();
  if (!/^\d{6,12}$/.test(pin)) { $('av-auth-erro').textContent = 'O PIN tem de 6 a 12 números.'; return; }
  avEntrar({ pin });
});
$('av-pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('av-pin-ok').click(); });
$('av-bio').addEventListener('click', async () => {
  const bio = plugin('NativeBiometric');
  try {
    await bio.verifyIdentity({ reason: 'Abrir a conta ao vivo', title: 'Grindeck', subtitle: 'Abrir ao vivo', negativeButtonText: 'Cancelar' });
    avEntrar({ bio: true });
  } catch { $('av-auth-erro').textContent = 'Digital não confirmada. Use o PIN.'; }
});

// ------------------------------------------------------------ abrir
async function avEntrar(prova) {
  const c = avContaPendente;
  if (!c) return;
  $('av-pin-ok').disabled = true;
  $('av-auth-erro').textContent = 'Abrindo…';
  // Deita a tela e esconde a barra antes de medir o tamanho.
  const giro = plugin('ScreenOrientation');
  const barra = plugin('StatusBar');
  try { if (giro) await giro.lock({ orientation: 'landscape' }); } catch { /* segue */ }
  try { if (barra) await barra.hide(); } catch { /* segue */ }
  await new Promise((r) => setTimeout(r, 450));
  const lado = Math.max(innerWidth, innerHeight);
  const alto = Math.min(innerWidth, innerHeight);
  const W = 1280;
  const H = Math.max(540, Math.min(1080, Math.round((W * alto) / lado / 2) * 2));
  let r;
  try { r = await avPedir({ t: 'aovivo-abrir', conta: c.id, largura: W, altura: H, ...prova }, 25000); } catch (e) { r = { erro: e.codigo || 'rede' }; }
  $('av-pin-ok').disabled = false;
  if (!r.ok) {
    try { if (giro) await giro.unlock(); } catch { /* segue */ }
    try { if (barra) await barra.show(); } catch { /* segue */ }
    $('av-auth-erro').textContent = r.erro === 'pin' ? `PIN errado.${r.restantes != null ? ` Restam ${r.restantes} tentativas.` : ''}`
      : r.erro === 'calma' ? 'Muitos erros. Espere alguns minutos.'
        : r.erro === 'ocupada' ? 'Essa conta já está aberta em outro celular.'
          : r.erro === 'muitas' ? 'Já tem 2 contas abertas ao vivo. Feche uma.'
            : r.erro === 'captura' ? 'O PC não conseguiu pegar a imagem da conta.'
              : textoErro({ codigo: r.erro });
    return;
  }
  $('av-auth').hidden = true;
  avContaPendente = null;
  av.conta = c.id; av.W = r.largura; av.H = r.altura; av.z = 1; av.tx = 0; av.ty = 0; av.reserva = false;
  $('aovivo').hidden = false;
  $('av-img').hidden = true;
  $('av-video').hidden = false;
  avSelo('Conectando…');
  avZoomPintar();
  if (!av.empilhou) { history.pushState({ aovivo: 1 }, ''); av.empilhou = true; }
  av.ping = setInterval(avPing, 10000);
  avConectarVideo();
}

function avSelo(txt, tipo) {
  const s = $('av-selo');
  s.textContent = txt;
  s.className = `av-selo ${tipo || ''}`;
}

async function avConectarVideo() {
  const conta = av.conta;
  const nuvem = viaNuvem();
  try {
    // Em casa: rede local direta. Pela internet: STUN + repasse grátis da ponte (se der).
    let ice = [];
    if (nuvem) { try { const t = await nuvemTurn(); if (t && Array.isArray(t.iceServers)) ice = t.iceServers; } catch { /* tenta só direto */ } }
    if (av.conta !== conta) return;
    const rtc = new RTCPeerConnection({ iceServers: ice });
    av.rtc = rtc;
    rtc.addTransceiver('video', { direction: 'recvonly' });
    av.dc = rtc.createDataChannel('toques', { ordered: true });
    rtc.ontrack = (e) => {
      const v = $('av-video');
      v.srcObject = e.streams[0] || new MediaStream([e.track]);
      v.play().catch(() => {});
    };
    rtc.onconnectionstatechange = () => {
      if (av.conta !== conta) return;
      if (rtc.connectionState === 'connected') { av.reserva = false; $('av-img').hidden = true; $('av-video').hidden = false; avSelo('Ao vivo', 'ok'); }
      if (rtc.connectionState === 'failed' || rtc.connectionState === 'disconnected') avModoReserva();
    };
    await rtc.setLocalDescription(await rtc.createOffer());
    await new Promise((res) => {
      if (rtc.iceGatheringState === 'complete') { res(); return; }
      rtc.onicegatheringstatechange = () => { if (rtc.iceGatheringState === 'complete') res(); };
      setTimeout(res, nuvem ? 4000 : 2500);
    });
    const r = await avPedir({ t: 'aovivo-oferta', conta, sdp: rtc.localDescription.sdp, ice, nuvem }, 25000);
    if (av.conta !== conta) return;
    if (!r.sdp) { avModoReserva(); return; }
    await rtc.setRemoteDescription({ type: 'answer', sdp: r.sdp });
    setTimeout(() => { if (av.conta === conta && rtc.connectionState !== 'connected') avModoReserva(); }, nuvem ? 15000 : 9000);
  } catch { if (av.conta === conta) avModoReserva(); }
}

// ------------------------------------------------------------ modo reserva (foto por toque)
function avModoReserva() {
  if (!av.conta || av.reserva) return;
  av.reserva = true;
  avSelo('Modo reserva: imagem a cada toque', 'reserva');
  $('av-video').hidden = true;
  $('av-img').hidden = false;
  avFoto();
}
async function avFoto() {
  clearTimeout(av.fotoT);
  if (!av.conta || !av.reserva) return;
  try {
    const r = await avPedir({ t: 'aovivo-quadro', conta: av.conta }, 8000);
    if (r.img && av.reserva) $('av-img').src = r.img;
    if (r.erro === 'fechada') { avFechar('A conta voltou para o PC.'); return; }
  } catch { /* tenta de novo */ }
  av.fotoT = setTimeout(avFoto, 4000);
}

// ------------------------------------------------------------ toques
function avMandar(ev) {
  if (!av.conta) return;
  if (!av.reserva && av.dc && av.dc.readyState === 'open') { av.dc.send(JSON.stringify(ev)); return; }
  if (ev.k === 'm') return; // no modo reserva, só o essencial
  avPedir({ t: 'aovivo-toque', conta: av.conta, ev }).catch(() => {});
  if (ev.k === 'u' || ev.k === 'c' || ev.k === 't' || ev.k === 'w') { clearTimeout(av.fotoT); av.fotoT = setTimeout(avFoto, 350); }
}
// Ponto da tela do celular -> ponto na tela do jogo (considera o zoom e as bordas pretas).
function avPonto(px, py) {
  const palco = $('av-palco').getBoundingClientRect();
  const lx = (px - palco.left - av.tx) / av.z;
  const ly = (py - palco.top - av.ty) / av.z;
  const s = Math.min(palco.width / av.W, palco.height / av.H);
  const ox = (palco.width - av.W * s) / 2;
  const oy = (palco.height - av.H * s) / 2;
  return { x: Math.round((lx - ox) / s), y: Math.round((ly - oy) / s), fora: lx < ox || ly < oy || lx > ox + av.W * s || ly > oy + av.H * s };
}
function avZoomPintar() {
  const t = `translate(${av.tx}px, ${av.ty}px) scale(${av.z})`;
  $('av-video').style.transform = t;
  $('av-img').style.transform = t;
  $('av-zoom').hidden = av.z <= 1.01;
}
function avLimitarZoom() {
  const p = $('av-palco').getBoundingClientRect();
  av.z = Math.max(1, Math.min(5, av.z));
  av.tx = Math.min(0, Math.max(p.width - p.width * av.z, av.tx));
  av.ty = Math.min(0, Math.max(p.height - p.height * av.z, av.ty));
  avZoomPintar();
}
$('av-zoom').addEventListener('click', () => { av.z = 1; av.tx = 0; av.ty = 0; avZoomPintar(); });

const toque = { modo: '', ini: 0, x: 0, y: 0, ultMov: 0, pinca: null, espera: null };
function avComecarArrasto() {
  toque.modo = 'arrasto';
  const p = avPonto(toque.x, toque.y);
  avMandar({ k: 'd', x: p.x, y: p.y });
}
const palco = $('av-palco');
palco.addEventListener('touchstart', (e) => {
  e.preventDefault();
  if (e.touches.length >= 2) {
    // Dois dedos: zoom/arrastar a imagem só no celular. Se já estava arrastando no jogo, solta.
    clearTimeout(toque.espera);
    if (toque.modo === 'arrasto') { const p = avPonto(toque.x, toque.y); avMandar({ k: 'u', x: p.x, y: p.y }); }
    const [a, b] = [e.touches[0], e.touches[1]];
    toque.modo = 'pinca';
    toque.pinca = { d: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2, z: av.z, tx: av.tx, ty: av.ty };
    return;
  }
  if (toque.modo === 'pinca') return;
  const t = e.touches[0];
  toque.modo = 'talvez';
  toque.ini = Date.now();
  toque.x = t.clientX; toque.y = t.clientY;
  // Espera um instante para saber se é um toque, um arrasto ou o começo de um zoom.
  toque.espera = setTimeout(() => { if (toque.modo === 'talvez') avComecarArrasto(); }, 140);
}, { passive: false });
palco.addEventListener('touchmove', (e) => {
  e.preventDefault();
  if (toque.modo === 'pinca' && e.touches.length >= 2) {
    const [a, b] = [e.touches[0], e.touches[1]];
    const d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
    const cx = (a.clientX + b.clientX) / 2;
    const cy = (a.clientY + b.clientY) / 2;
    const pc0 = toque.pinca;
    const z = Math.max(1, Math.min(5, pc0.z * (d / pc0.d)));
    // mantém o ponto entre os dedos parado enquanto aproxima
    av.tx = cx - ((pc0.cx - pc0.tx) * z) / pc0.z;
    av.ty = cy - ((pc0.cy - pc0.ty) * z) / pc0.z;
    av.z = z;
    avLimitarZoom();
    return;
  }
  if (toque.modo === 'pinca') return;
  const t = e.touches[0];
  if (toque.modo === 'talvez' && Math.hypot(t.clientX - toque.x, t.clientY - toque.y) > 8) { clearTimeout(toque.espera); avComecarArrasto(); }
  if (toque.modo !== 'arrasto') return;
  toque.x = t.clientX; toque.y = t.clientY;
  const agora = Date.now();
  if (agora - toque.ultMov < 30) return;
  toque.ultMov = agora;
  const p = avPonto(t.clientX, t.clientY);
  avMandar({ k: 'm', x: p.x, y: p.y });
}, { passive: false });
function avSoltar(e) {
  e.preventDefault();
  if (toque.modo === 'pinca') { if (e.touches.length === 0) toque.modo = ''; return; }
  clearTimeout(toque.espera);
  const t = e.changedTouches[0];
  if (toque.modo === 'talvez') {
    const p = avPonto(toque.x, toque.y);
    if (!p.fora) { avMandar({ k: 'd', x: p.x, y: p.y }); avMandar({ k: 'u', x: p.x, y: p.y }); }
  } else if (toque.modo === 'arrasto') {
    const p = avPonto(t ? t.clientX : toque.x, t ? t.clientY : toque.y);
    avMandar({ k: 'u', x: p.x, y: p.y });
  }
  toque.modo = '';
}
palco.addEventListener('touchend', avSoltar, { passive: false });
palco.addEventListener('touchcancel', avSoltar, { passive: false });

// ------------------------------------------------------------ teclado
// Campo escondido com um caractere invisível, para o apagar sempre ter o que apagar.
const SENT = '\u200b';
const campo = $('av-teclado');
let compondo = false;
function avCampoLimpo() { campo.value = SENT; try { campo.setSelectionRange(1, 1); } catch { /* segue */ } }
$('av-tecla').addEventListener('click', () => { avCampoLimpo(); campo.focus(); });
campo.addEventListener('compositionstart', () => { compondo = true; });
campo.addEventListener('compositionend', (e) => {
  compondo = false;
  for (const ch of e.data || '') avMandar({ k: 'c', ch: ch === ' ' ? ' ' : ch });
  avCampoLimpo();
});
campo.addEventListener('input', (e) => {
  if (compondo || e.isComposing) return;
  if (e.inputType === 'deleteContentBackward') avMandar({ k: 't', tecla: 'Backspace' });
  else if (e.inputType === 'insertLineBreak') avMandar({ k: 't', tecla: 'Enter' });
  else if (e.data) for (const ch of e.data) avMandar(ch === ' ' ? { k: 't', tecla: 'Space' } : { k: 'c', ch });
  avCampoLimpo();
});
campo.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') { e.preventDefault(); avMandar({ k: 't', tecla: 'Enter' }); }
});

// ------------------------------------------------------------ manter / fechar
async function avPing() {
  if (!av.conta) return;
  try {
    const r = await avPedir({ t: 'aovivo-ping', conta: av.conta });
    if (r.erro === 'fechada') avFechar('A conta voltou para o PC.');
  } catch { avSelo('Sem conexão com o PC…', 'reserva'); }
}
async function avFechar(msg) {
  if (!av.conta) return;
  const conta = av.conta;
  av.conta = null;
  clearInterval(av.ping); clearTimeout(av.fotoT);
  try { if (av.rtc) av.rtc.close(); } catch { /* segue */ }
  av.rtc = null; av.dc = null;
  $('av-video').srcObject = null;
  $('aovivo').hidden = true;
  campo.blur();
  const giro = plugin('ScreenOrientation');
  const barra = plugin('StatusBar');
  try { if (giro) await giro.unlock(); } catch { /* segue */ }
  try { if (barra) await barra.show(); } catch { /* segue */ }
  if (av.empilhou) { av.empilhou = false; if (history.state && history.state.aovivo) history.back(); }
  if (msg) aviso(msg);
  else avPedir({ t: 'aovivo-fechar', conta }).catch(() => {});
}
$('av-fechar').addEventListener('click', () => avFechar());
// Saiu do app (tela apagada, outro app): devolve a conta para o PC.
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden' && av.conta) avFechar(); });
