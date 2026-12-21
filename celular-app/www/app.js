'use strict';
// Grindeck Celular — etapa 1: parear com o PC (QR + PIN), ver jogos e contas, status e comandos.
const P = window.GrindeckProto;
const $ = (id) => document.getElementById(id);

// ------------------------------------------------------------ guardado no celular (IndexedDB)
// A chave privada fica como CryptoKey não exportável: nem o próprio app consegue lê-la.
function banco() {
  return new Promise((ok, falha) => {
    const r = indexedDB.open('grindeck', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => ok(r.result);
    r.onerror = () => falha(r.error);
  });
}
async function guardado(modo, fn) {
  const db = await banco();
  return new Promise((ok, falha) => {
    const t = db.transaction('kv', modo);
    const req = fn(t.objectStore('kv'));
    t.oncomplete = () => ok(req && req.result);
    t.onerror = () => falha(t.error);
  });
}
const ler = (k) => guardado('readonly', (s) => s.get(k));
const gravar = (k, v) => guardado('readwrite', (s) => s.put(v, k));
const apagar = (k) => guardado('readwrite', (s) => s.delete(k));

// ------------------------------------------------------------ estado
let pc = null; // { id, nome, pub, ips, porta, dev, sala }
let chaves = null; // { priv: CryptoKey, pub: Uint8Array }
let sessao = null; // { base, sid, chave, n }
let lista = null;
let tela = '';
let jogoAtual = null;
let qrLido = null;
let timer = null;
let ocupado = false;

// ------------------------------------------------------------ rede
// ------------------------------------------------------------ ponte da nuvem (fora de casa)
// Quando o PC não responde na rede de casa, os mesmos recados (já criptografados) vão pela
// "sala" do PC na ponte da Cloudflare. A ponte só repassa: não consegue ler nada.
const NUVEM = String(window.GRINDECK_NUVEM || '').replace(/\/+$/, '');
const nv = { ws: null, sala: null, abrindo: null, pend: new Map(), seq: 0, ping: null };
function nuvemFechar() {
  if (nv.ws) { try { nv.ws.close(); } catch { /* fechado */ } }
  nv.ws = null; nv.abrindo = null; clearInterval(nv.ping);
}
function nuvemAbrir(sala) {
  if (nv.ws && nv.sala === sala && nv.ws.readyState === 1) return Promise.resolve(nv.ws);
  if (nv.abrindo && nv.sala === sala) return nv.abrindo;
  nuvemFechar();
  nv.sala = sala;
  nv.abrindo = new Promise((res, rej) => {
    let w;
    try { w = new WebSocket(`${NUVEM.replace(/^http/i, 'ws')}/v1/sala/${sala}?papel=cel`); } catch { rej(Object.assign(new Error('rede'), { codigo: 'rede' })); return; }
    const t = setTimeout(() => { try { w.close(); } catch { /* fechado */ } }, 7000);
    w.onopen = () => {
      clearTimeout(t); nv.ws = w; nv.abrindo = null;
      clearInterval(nv.ping);
      nv.ping = setInterval(() => { try { if (w.readyState === 1) w.send('ping'); } catch { /* fecha sozinho */ } }, 25000);
      res(w);
    };
    w.onmessage = (e) => {
      if (typeof e.data !== 'string' || e.data === 'pong') return;
      let m;
      try { m = JSON.parse(e.data); } catch { return; }
      const p = m && nv.pend.get(m.id);
      if (p) { nv.pend.delete(m.id); p({ status: m.status, dados: m.corpo || {} }); }
    };
    w.onclose = () => {
      clearTimeout(t);
      if (nv.ws === w) nv.ws = null;
      if (nv.sala === sala) nv.abrindo = null;
      clearInterval(nv.ping);
      for (const p of nv.pend.values()) p(null);
      nv.pend.clear();
      rej(Object.assign(new Error('rede'), { codigo: 'rede' }));
    };
    w.onerror = () => { /* onclose cuida */ };
  });
  return nv.abrindo;
}
async function nuvemPedir(sala, rota, corpo, ms) {
  const w = await nuvemAbrir(sala);
  const id = ++nv.seq;
  return new Promise((res, rej) => {
    const t = setTimeout(() => { nv.pend.delete(id); rej(new Error('rede')); }, ms || 8000);
    nv.pend.set(id, (r) => { clearTimeout(t); if (r) res(r); else rej(new Error('rede')); });
    w.send(JSON.stringify({ id, rota, corpo }));
  });
}
const viaNuvem = () => !!sessao && String(sessao.base).startsWith('nuvem:');
// Servidores para o vídeo passar pela internet (STUN e, se der, o repasse grátis da ponte).
async function nuvemTurn() {
  if (!viaNuvem()) return null;
  const r = await nuvemPedir(sessao.base.slice(6), 'turn', {}, 8000);
  return r && r.dados;
}

async function enviar(url, corpo, ms) {
  const mn = /^nuvem:([A-Za-z0-9_-]{22})\/v1\/(ola|msg)$/.exec(url);
  if (mn) return nuvemPedir(mn[1], mn[2], corpo, ms || 8000);
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 6000);
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(corpo), signal: ctl.signal, cache: 'no-store' });
    let dados = {};
    try { dados = JSON.parse(await r.text()); } catch { /* vazio */ }
    return { status: r.status, dados };
  } finally { clearTimeout(t); }
}

// pcPub = chave do PC já guardada; sem ela (pareamento), confere a que o PC manda com a
// impressão digital do QR (h). Se não bater, não é o PC do QR: não continua.
async function abrirSessao(base, extra, pcPub, segredo, h) {
  const np = P.aleatorio(16);
  const r = await enviar(`${base}/v1/ola`, { pub: P.paraB64(chaves.pub), np: P.paraB64(np), ...extra }, 3500);
  if (r.status !== 200) { const e = new Error(r.dados.erro || `http-${r.status}`); e.codigo = r.dados.erro; e.status = r.status; throw e; }
  if (!pcPub) {
    if (typeof r.dados.pub !== 'string' || (await P.resumoPub(P.deB64(r.dados.pub))) !== h) { const e = new Error('impressao'); e.codigo = 'impressao'; throw e; }
    pcPub = r.dados.pub;
  }
  const chave = await P.chaveSessao(chaves.priv, P.deB64(pcPub), np, P.deB64(r.dados.nc), segredo || '');
  return { base, sid: r.dados.sid, chave, n: 0, pub: pcPub };
}

// Tenta todos os endereços do PC ao mesmo tempo e fica com o primeiro que responder.
// Se a rede de casa não responder logo, tenta também pela ponte da nuvem.
async function conectar(ips, porta, extra, pcPub, segredo, h, sala) {
  const casa = ips.map((ip) => abrirSessao(`http://${ip}:${porta}`, extra, pcPub, segredo, h));
  const tentativas = [...casa];
  if (sala && NUVEM) {
    tentativas.push(Promise.race([new Promise((r) => setTimeout(r, 1500)), Promise.allSettled(casa)])
      .then(() => abrirSessao(`nuvem:${sala}`, extra, pcPub, segredo, h)));
  }
  try { return await Promise.any(tentativas); } catch (agg) {
    const recusado = (agg.errors || []).find((e) => e.status === 403 || e.status === 429 || e.codigo === 'impressao');
    if (recusado) throw recusado;
    if ((agg.errors || []).some((e) => e.codigo === 'pc-fora')) { const e = new Error('pc-fora'); e.codigo = 'pc-fora'; throw e; }
    const e = new Error('rede'); e.codigo = 'rede'; throw e;
  }
}

async function pedir(obj, deNovo, ms) {
  if (!sessao) sessao = await conectar(pc.ips, pc.porta, { dev: pc.dev }, pc.pub, '', undefined, pc.sala);
  sessao.n += 1;
  const n = sessao.n;
  const ct = await P.cifrar(sessao.chave, 0, n, sessao.sid, obj);
  let r;
  try { r = await enviar(`${sessao.base}/v1/msg`, { sid: sessao.sid, n, ct }, ms); } catch { sessao = null; const e = new Error('rede'); e.codigo = 'rede'; throw e; }
  if (r.status === 401 && !deNovo) { sessao = null; return pedir(obj, true, ms); }
  if (r.status !== 200) { sessao = null; const e = new Error(r.dados.erro || 'falhou'); e.codigo = r.dados.erro; throw e; }
  return P.decifrar(sessao.chave, 1, n, sessao.sid, r.dados.ct);
}

// ------------------------------------------------------------ telas
const TITULOS = { inicio: 'Grindeck', pin: 'Parear', jogos: 'Seus jogos', contas: '', menu: 'Opções' };
function mostrar(qual, empilhar) {
  tela = qual;
  for (const s of document.querySelectorAll('.tela')) s.hidden = s.id !== `tela-${qual}`;
  $('voltar').hidden = !['contas', 'menu'].includes(qual);
  $('btn-menu').hidden = qual !== 'jogos';
  $('titulo').textContent = qual === 'contas' && jogoAtual ? jogoAtual.nome : TITULOS[qual];
  $('subtitulo').textContent = pc && ['jogos', 'contas', 'menu'].includes(qual) ? `PC: ${pc.nome}` : '';
  if (empilhar) history.pushState({ tela: qual }, '');
  clearInterval(timer);
  if (qual === 'jogos' || qual === 'contas') { atualizar(); timer = setInterval(atualizar, 3000); }
  if (qual === 'menu') { $('menu-pc').textContent = pc ? pc.nome : ''; $('menu-end').textContent = pc ? pc.ips.map((ip) => `${ip}:${pc.porta}`).join(' · ') : ''; }
}
window.addEventListener('popstate', () => {
  if (typeof avAtivo === 'function' && avAtivo()) { avFechar(); return; } // eslint-disable-line no-undef
  if (tela === 'contas' || tela === 'menu') mostrar('jogos');
});
$('voltar').addEventListener('click', () => history.back());
$('btn-menu').addEventListener('click', () => mostrar('menu', true));

let toastT = null;
function aviso(txt) {
  const t = $('toast');
  t.textContent = txt;
  t.hidden = false;
  clearTimeout(toastT);
  toastT = setTimeout(() => { t.hidden = true; }, 2800);
}
function ponto(estado) { $('ponto').className = `ponto ${estado || ''}`; }

function textoErro(e) {
  switch (e && e.codigo) {
    case 'rede': return 'Não achei o PC. Confira: o Grindeck está aberto no PC; o celular está no mesmo Wi-Fi da casa (não use dados móveis nem Wi-Fi de visitante); o app tem a permissão "Rede local" / "Dispositivos por perto" (Configurações do Android › Apps › Grindeck Celular › Permissões); o Windows liberou o Grindeck no firewall.';
    case 'pc-fora': return 'O PC não está na internet agora: confira se ele está ligado e com o Grindeck aberto.';
    case 'qr-vencido': return 'Esse QR venceu ou já foi usado. No PC, toque em "Conectar celular" de novo.';
    case 'desconhecido': case 'removido': return 'Este celular foi removido no PC. Conecte de novo com o QR.';
    case 'calma': return 'Muitas tentativas. Espere um minuto.';
    case 'impressao': return 'O PC que respondeu não é o do QR. Por segurança, não conectei. Gere outro QR no PC.';
    default: return 'Não deu certo. Tente de novo.';
  }
}

// ------------------------------------------------------------ parear
function lerCodigo(txt) { return P.lerQr(txt); }

function usarCodigo(txt) {
  const q = lerCodigo(txt);
  if (!q) { $('erro-inicio').textContent = 'Esse não é um QR do Grindeck.'; return; }
  qrLido = q;
  $('erro-inicio').textContent = '';
  $('erro-pin').textContent = '';
  $('pin').value = '';
  if (!$('nome-cel').value) $('nome-cel').value = nomePadrao();
  mostrar('pin');
  setTimeout(() => $('pin').focus(), 200);
}

function nomePadrao() {
  const m = /Android [\d.]+; ([^;)]+)/.exec(navigator.userAgent);
  const modelo = m && m[1] && m[1] !== 'K' ? m[1].trim() : '';
  return modelo ? `Celular ${modelo}`.slice(0, 40) : 'Celular Android';
}

$('btn-escanear').addEventListener('click', async () => {
  $('erro-inicio').textContent = '';
  const cap = window.capacitorExports;
  if (!cap || !cap.Capacitor || !cap.Capacitor.isNativePlatform()) { $('erro-inicio').textContent = 'A câmera só funciona no app instalado. Use "colar o código".'; return; }
  try {
    const leitor = cap.registerPlugin('CapacitorBarcodeScanner');
    // hint 0 = QR code; cameraDirection 1 = traseira; scanOrientation 3 = acompanha o celular
    const r = await leitor.scanBarcode({ hint: 0, scanInstructions: 'Aponte para o QR do Grindeck', scanButton: false, scanText: ' ', cameraDirection: 1, scanOrientation: 3, android: { scanningLibrary: 'mlkit' } });
    if (r && r.ScanResult) usarCodigo(r.ScanResult);
  } catch (e) {
    const m = String(e && e.message || e);
    if (!/cancel/i.test(m)) $('erro-inicio').textContent = `Não consegui ler pela câmera (${m.slice(0, 120)}). Permita o uso da câmera ou cole o código.`;
  }
});
$('btn-colar').addEventListener('click', () => usarCodigo($('codigo').value));
$('btn-cancelar-pin').addEventListener('click', () => { qrLido = null; mostrar('inicio'); });
$('pin').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('btn-parear').click(); });

$('btn-parear').addEventListener('click', async () => {
  const pin = $('pin').value.trim();
  if (!/^\d{6,12}$/.test(pin)) { $('erro-pin').textContent = 'O PIN tem de 6 a 12 números.'; return; }
  if (!qrLido || ocupado) return;
  ocupado = true;
  $('btn-parear').disabled = true;
  $('erro-pin').textContent = 'Conectando…';
  try {
    chaves = await P.gerarPar(false);
    const s = await conectar(qrLido.ips, qrLido.porta, { qr: qrLido.qr }, null, qrLido.s, qrLido.h, qrLido.sala);
    sessao = s;
    const r = await pedirNaSessao({ t: 'parear', pin, nome: $('nome-cel').value.trim() || nomePadrao() });
    if (r.ok) {
      pc = { id: r.pc.id, nome: r.pc.nome || 'PC', pub: s.pub, ips: qrLido.ips, porta: qrLido.porta, dev: r.dev, sala: r.sala || qrLido.sala || null };
      await gravar('chaves', chaves);
      await gravar('pc', pc);
      qrLido = null;
      $('pin').value = '';
      aviso('Conectado!');
      history.replaceState({ tela: 'jogos' }, '');
      mostrar('jogos');
    } else if (r.erro === 'pin') {
      $('erro-pin').textContent = `PIN errado. Restam ${r.restantes} tentativa${r.restantes === 1 ? '' : 's'}.`;
      sessao = null;
    } else if (r.erro === 'bloqueado') {
      $('erro-pin').textContent = `Muitos PINs errados. Bloqueado por ${Math.ceil(r.segundos / 60)} minutos.`;
      sessao = null;
    } else {
      $('erro-pin').textContent = textoErro({ codigo: r.erro });
      sessao = null;
    }
  } catch (e) {
    sessao = null;
    $('erro-pin').textContent = textoErro(e);
  } finally {
    ocupado = false;
    $('btn-parear').disabled = false;
  }
});

// O pareamento usa a sessão aberta com o QR (ainda não tem pc salvo).
async function pedirNaSessao(obj) {
  sessao.n += 1;
  const n = sessao.n;
  const ct = await P.cifrar(sessao.chave, 0, n, sessao.sid, obj);
  const r = await enviar(`${sessao.base}/v1/msg`, { sid: sessao.sid, n, ct });
  if (r.status !== 200) { const e = new Error('falhou'); e.codigo = r.dados.erro; throw e; }
  return P.decifrar(sessao.chave, 1, n, sessao.sid, r.dados.ct);
}

// ------------------------------------------------------------ jogos e contas
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

async function atualizar() {
  if (document.visibilityState !== 'visible' || !pc || (typeof avAtivo === 'function' && avAtivo())) return; // eslint-disable-line no-undef
  try {
    const r = await pedir({ t: 'lista' });
    if (r.erro === 'removido') throw Object.assign(new Error('removido'), { codigo: 'removido' });
    if (r.erro) throw Object.assign(new Error(r.erro), { codigo: r.erro });
    lista = r;
    aplicarTema(r.tema);
    ativarPush();
    // O PC conta a sala da nuvem (celulares pareados antes dela também passam a ter).
    if (typeof r.sala === 'string' && /^[A-Za-z0-9_-]{22}$/.test(r.sala) && pc.sala !== r.sala) { pc.sala = r.sala; gravar('pc', pc).catch(() => {}); }
    $('aviso-rede').hidden = true;
    ponto(viaNuvem() ? 'nuvem' : 'on');
    $('ponto').title = viaNuvem() ? 'Conectado pela internet' : 'Conectado na rede de casa';
    pintar();
  } catch (e) {
    ponto('off');
    if (e.codigo === 'removido' || e.codigo === 'desconhecido') { await esquecer(); $('erro-inicio').textContent = textoErro(e); return; }
    $('aviso-rede-txt').textContent = e.codigo === 'tela' ? 'O Grindeck está abrindo. Tente em alguns segundos.' : textoErro(e);
    $('aviso-rede').hidden = tela !== 'jogos';
    if (tela === 'contas') aviso('Sem conexão com o PC.');
  }
}

// Tema do PC: só cores e degradês (nada de imagem ou endereço).
const TEMA_VARS = ['bg', 'surface', 'surface-2', 'line', 'text', 'muted', 'accent', 'accent-2', 'danger', 'acc-txt'];
const corOk = (v) => typeof v === 'string' && v.length < 60 && /^(#[0-9a-f]{3,8}|rgba?\([\d\s.,%]+\))$/i.test(v.trim());
const fundoOk = (v) => typeof v === 'string' && v.length < 600 && /^[a-z\-(),.%#\d\s]+$/i.test(v) && !/url|expression|image-set|var\(/i.test(v);
let temaAtual = '';
function aplicarTema(t) {
  if (!t || typeof t !== 'object') return;
  const chave = JSON.stringify(t);
  if (chave === temaAtual) return;
  temaAtual = chave;
  const r = document.documentElement.style;
  for (const k of TEMA_VARS) { if (corOk(t[k])) r.setProperty(`--${k}`, t[k].trim()); else r.removeProperty(`--${k}`); }
  document.body.style.backgroundImage = fundoOk(t.fundo) ? t.fundo : '';
  document.body.style.backgroundAttachment = 'fixed';
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta && corOk(t.bg)) meta.setAttribute('content', t.bg.trim());
  try { localStorage.setItem('grindeck-tema', chave); } catch { /* sem espaço */ }
}
try { const t = JSON.parse(localStorage.getItem('grindeck-tema') || 'null'); if (t) aplicarTema(t); } catch { /* sem tema guardado */ }

// Avisos fora de casa: pede permissão de notificação e manda ao PC o token do Firebase
// deste celular. O PC repassa os alertas pela ponte, e o Android mostra mesmo com o app fechado.
let pushFeito = false;
async function ativarPush() {
  if (pushFeito) return;
  pushFeito = true;
  const cap = window.capacitorExports;
  if (!cap || !cap.Capacitor || !cap.Capacitor.isNativePlatform()) return;
  try {
    const push = cap.registerPlugin('PushNotifications');
    let p = await push.checkPermissions();
    if (p.receive === 'prompt' || p.receive === 'prompt-with-rationale') p = await push.requestPermissions();
    if (p.receive !== 'granted') { pedir({ t: 'push-token', token: null }).catch(() => {}); return; }
    await push.createChannel({ id: 'alertas', name: 'Alertas do Grindeck', description: 'Conta travada, internet, bônus resgatado', importance: 4, visibility: 1 }).catch(() => {});
    await push.addListener('registration', (t) => { if (t && t.value) pedir({ t: 'push-token', token: t.value }).catch(() => {}); });
    await push.addListener('registrationError', () => { /* sem Firebase neste APK: segue sem avisos */ });
    await push.register();
  } catch { /* plugin ausente: segue sem avisos */ }
}

let abaJogos = 'jogos';
const CPU_TXT = { normal: 'Normal', eco: 'Eco', frozen: 'Pausada' };
function contaNums(c) {
  const nums = (c.nums || []).map(([r, v]) => `<span class="num"><small>${esc(r)}</small><b>${esc(v)}</b></span>`).join('');
  return nums ? `<div class="nums">${nums}</div>` : (c.msg ? `<div class="mudo">${esc(c.msg)}</div>` : '');
}
function contaLives(c) {
  const l = c.lives;
  if (!l || !l.on) return '';
  const pts = l.pts ? ` · ${l.pts.toLocaleString('pt-BR')} pts` : '';
  return `<div class="lives-linha${l.semLogin ? ' perigo' : ''}">📺 ${l.n ? `${l.n} live${l.n === 1 ? '' : 's'} assistindo${pts}` : 'nenhuma live no ar'}${l.semLogin ? ' · sem login' : ''}</div>`;
}

function pintar() {
  if (!lista) return;
  if (tela === 'jogos') {
    for (const b of document.querySelectorAll('#abas-jogos .aba')) b.classList.toggle('on', b.dataset.aba === abaJogos);
    $('lista-jogos').hidden = abaJogos !== 'jogos';
    $('lista-resumo').hidden = abaJogos !== 'resumo';
    const ur = $('lista-resumo');
    ur.innerHTML = lista.contas.length ? '' : '<li class="mudo">Nenhuma conta aberta no Grindeck.</li>';
    for (const c of lista.contas) {
      const j = lista.jogos.find((x) => x.id === c.jogo);
      const li = document.createElement('li');
      li.className = 'conta resumo';
      li.innerHTML = `<div class="linha"><b>${esc(c.nome)}</b><span class="chip ${esc(c.status)}">${esc(c.rotulo || c.status)}</span></div>
        <small class="mudo">${esc(j ? j.nome : '')}</small>${contaNums(c)}${contaLives(c)}`;
      ur.appendChild(li);
    }
    const ul = $('lista-jogos');
    ul.innerHTML = '';
    if (!lista.jogos.length) ul.innerHTML = '<li class="mudo">Nenhuma conta aberta no Grindeck.</li>';
    for (const j of lista.jogos) {
      const contas = lista.contas.filter((c) => c.jogo === j.id);
      const travadas = contas.filter((c) => c.status === 'travou' || c.status === 'desconectada').length;
      const li = document.createElement('li');
      li.className = 'jogo';
      li.innerHTML = `<span class="letra">${esc(j.nome.slice(0, 1).toUpperCase())}</span><span class="info"><b>${esc(j.nome)}</b><small>${contas.length} conta${contas.length === 1 ? '' : 's'}${travadas ? ` · <span class="perigo">${travadas} com problema</span>` : ''}</small></span><span class="seta">›</span>`;
      li.addEventListener('click', () => { jogoAtual = j; mostrar('contas', true); pintar(); });
      ul.appendChild(li);
    }
  }
  if (tela === 'contas' && jogoAtual) {
    const ul = $('lista-contas');
    ul.innerHTML = '';
    for (const c of lista.contas.filter((x) => x.jogo === jogoAtual.id)) {
      const li = document.createElement('li');
      li.className = 'conta';
      const novo = lista.v >= 2;
      li.innerHTML = `<div class="linha"><b>${esc(c.nome)}</b><span class="chip ${esc(c.status)}">${esc(c.rotulo || c.status)}</span></div>
        ${novo ? contaNums(c) + contaLives(c) : ''}
        <div class="acoes">
          ${novo ? `<button class="btn" data-acao="pausar">${c.cpu === 'frozen' ? '▶ Retomar' : '⏸ Pausar'}</button>
          <button class="btn" data-acao="eco">${c.cpu === 'eco' ? '⚡ Normal' : '🌿 Eco'}</button>
          <button class="btn" data-acao="lives">${c.lives && c.lives.on ? '📺 Desligar lives' : '📺 Ligar lives'}</button>
          ${c.lives && c.lives.on ? '<button class="btn" data-acao="resgatar">🎁 Resgatar</button>' : ''}` : ''}
          <button class="btn" data-acao="recarregar">↻ Recarregar</button>
          <button class="btn" data-acao="mutar" ${lista.tudoMutado ? 'disabled' : ''}>${c.mutado ? '🔊 Desmutar' : '🔇 Mutar'}</button>
          <button class="btn" data-acao="reabrir">⟲ Reabrir</button>
          <button class="btn ao-vivo" data-acao="aovivo" ${c.status === 'celular' ? 'disabled' : ''}>📺 Abrir ao vivo</button>
        </div>`;
      for (const b of li.querySelectorAll('[data-acao]')) b.addEventListener('click', () => (b.dataset.acao === 'aovivo' ? avAbrir(c) : comando(c, b.dataset.acao, b))); // eslint-disable-line no-undef
      ul.appendChild(li);
    }
  }
}

async function comando(c, acao, botao) {
  if (acao === 'reabrir' && !confirm(`Reabrir ${c.nome}? A página volta para o endereço inicial do jogo.`)) return;
  botao.disabled = true;
  try {
    const r = await pedir({ t: 'cmd', conta: c.id, acao });
    const TXT = { recarregar: `Recarregando ${c.nome}…`, reabrir: `Reabrindo ${c.nome}…`, resgatar: 'Conferindo as lives para resgatar…' };
    if (r.ok) aviso(acao === 'mutar' ? (r.mutado ? `${c.nome} mutada` : `${c.nome} com som`) : acao === 'pausar' || acao === 'eco' ? `${c.nome}: ${CPU_TXT[r.cpu] || 'ok'}` : acao === 'lives' ? `${c.nome}: lives ${r.lives ? 'ligadas' : 'desligadas'}` : TXT[acao]);
    else aviso(r.erro === 'tudo-mutado' ? 'Tudo está mutado no PC (botão de som no topo).' : r.erro === 'conta' ? 'Essa conta não existe mais no PC.' : 'Não deu certo.');
  } catch (e) { aviso(textoErro(e)); }
  botao.disabled = false;
  setTimeout(atualizar, 800);
}

$('btn-tentar').addEventListener('click', () => { sessao = null; atualizar(); });
for (const b of document.querySelectorAll('#abas-jogos .aba')) b.addEventListener('click', () => { abaJogos = b.dataset.aba; pintar(); });
const TUDO_TXT = { 'pausar-tudo': 'Pausar todas as contas?', 'retomar-tudo': 'Retomar todas as contas?', 'eco-tudo': 'Pôr todas as contas em Eco?' };
for (const b of document.querySelectorAll('#acoes-tudo [data-tudo]')) {
  b.addEventListener('click', async () => {
    const acao = b.dataset.tudo;
    if (TUDO_TXT[acao] && !confirm(TUDO_TXT[acao])) return;
    b.disabled = true;
    try {
      const r = await pedir({ t: 'cmd', conta: '*', acao });
      aviso(r.ok ? (acao === 'resgatar' ? 'Conferindo as lives para resgatar…' : 'Pronto.') : r.erro === 'comando' ? 'Atualize o Grindeck do PC para usar isso.' : 'Não deu certo.');
    } catch (e) { aviso(textoErro(e)); }
    b.disabled = false;
    setTimeout(atualizar, 800);
  });
}
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && (tela === 'jogos' || tela === 'contas')) atualizar(); });

async function esquecer() {
  await apagar('pc');
  await apagar('chaves');
  pc = null; chaves = null; sessao = null; lista = null; nuvemFechar();
  ponto('');
  history.replaceState({ tela: 'inicio' }, '');
  mostrar('inicio');
}
$('btn-esquecer').addEventListener('click', async () => {
  if (!confirm('Esquecer este PC? Para conectar de novo, vai precisar do QR e do PIN.')) return;
  await esquecer();
});

// ------------------------------------------------------------ início
(async () => {
  try { pc = await ler('pc'); chaves = await ler('chaves'); } catch { pc = null; chaves = null; }
  if (pc && chaves && chaves.priv) { history.replaceState({ tela: 'jogos' }, ''); mostrar('jogos'); } else { pc = null; mostrar('inicio'); }
})();
