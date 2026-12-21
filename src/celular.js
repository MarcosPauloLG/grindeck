'use strict';
// Controle pelo celular (etapa 1: pareamento, lista de contas, status e comandos).
//
// Desligado por padrão: a porta de rede só abre depois que o dono define um PIN e
// (a) clica em "Conectar celular" ou (b) já tem algum celular pareado.
// O PC é quem confere o PIN. O celular só pode pedir o que está em ACOES.
const http = require('http');
const os = require('os');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { app, ipcMain, Notification } = require('electron');
const P = require('./celular-proto');
const qrcode = require('./vendor/qrcode');
const aovivo = require('./aovivo');
const nuvem = require('./nuvem');

// Nos testes automáticos usa outras portas: nunca conversa com o Grindeck de verdade aberto no PC.
const PORTAS = process.env.MULTIIDLE_SELFTEST ? [47910, 47911, 47912, 47913, 47914] : [47810, 47811, 47812, 47813, 47814];
const QR_VALIDADE = 5 * 60 * 1000;
const LIMITE_ERROS = 5;
const BLOQUEIO = 5 * 60 * 1000;
const SESSAO_OCIOSA = 15 * 60 * 1000;
const MAX_SESSOES = 40;
const MAX_CORPO = 32 * 1024;
const ACOES = new Set(['recarregar', 'mutar', 'reabrir', 'pausar', 'eco', 'lives', 'resgatar']);
// Comandos para todas as contas de uma vez (conta = '*').
const ACOES_TUDO = new Set(['pausar-tudo', 'retomar-tudo', 'eco-tudo', 'resgatar']);
const SCRYPT = { N: 16384, r: 8, p: 1 };
// Nos testes automáticos a porta fica só neste PC (sem o aviso do firewall do Windows).
const HOST = process.env.MULTIIDLE_SELFTEST ? '127.0.0.1' : '0.0.0.0';

let dados = null; // o que fica salvo em celular.json
let pcPriv = null; // CryptoKey
let servidor = null;
let porta = 0;
let qr = null; // { id, segredo, ate }
const sessoes = new Map(); // sid -> { chave, disp, pareando, ultimoN, visto }
const tentativas = new Map(); // ip -> [tempos] (limite de conexões novas)
const pedidos = new Map(); // id -> resolve (respostas da tela)
let janela = () => null;
let ehJanela = () => false;
let seq = 0;

const arquivo = () => path.join(app.getPath('userData'), 'celular.json');

function carregar() {
  try { dados = JSON.parse(fs.readFileSync(arquivo(), 'utf8')); } catch { dados = null; }
  if (!dados || typeof dados !== 'object') dados = {};
  if (!Array.isArray(dados.dispositivos)) dados.dispositivos = [];
  dados.erros = Number(dados.erros) || 0;
  dados.bloqueadoAte = Number(dados.bloqueadoAte) || 0;
}
function salvar() {
  const f = arquivo();
  fs.mkdirSync(path.dirname(f), { recursive: true });
  fs.writeFileSync(`${f}.tmp`, JSON.stringify(dados, null, 1));
  fs.renameSync(`${f}.tmp`, f);
}

async function garantirChave() {
  if (!dados.sala || !dados.salaChave) {
    // Sala do PC na ponte da nuvem (fora de casa): id e chave aleatórios, só deste PC.
    dados.sala = P.paraB64(P.aleatorio(16));
    dados.salaChave = P.paraB64(P.aleatorio(24));
    salvar();
  }
  if (pcPriv) return;
  if (dados.pcJwk && dados.pcPub) {
    try { pcPriv = await P.importarPriv(dados.pcJwk); return; } catch { /* gera outra */ }
  }
  const par = await P.gerarPar(true);
  dados.pcJwk = await P.exportarPriv(par.priv);
  dados.pcPub = P.paraB64(par.pub);
  dados.pcId = crypto.randomBytes(8).toString('hex');
  pcPriv = await P.importarPriv(dados.pcJwk);
  salvar();
}

// ---------------------------------------------------------------- PIN
function hashPin(pin, sal) { return crypto.scryptSync(String(pin), Buffer.from(sal, 'hex'), 32, SCRYPT).toString('hex'); }
function pinValido(pin) { return typeof pin === 'string' && /^\d{6,12}$/.test(pin); }
function confere(pin) {
  if (!dados.pinHash || !pinValido(pin)) return false;
  const a = Buffer.from(hashPin(pin, dados.pinSal), 'hex');
  const b = Buffer.from(dados.pinHash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}
function bloqueado() { return Date.now() < dados.bloqueadoAte; }
// Confere o PIN contando os erros (vale para o celular e para trocar o PIN no PC).
function tentarPin(pin) {
  if (bloqueado()) return { erro: 'bloqueado', segundos: Math.ceil((dados.bloqueadoAte - Date.now()) / 1000) };
  if (confere(pin)) { if (dados.erros) { dados.erros = 0; salvar(); } return { ok: true }; }
  dados.erros += 1;
  if (dados.erros >= LIMITE_ERROS) {
    dados.erros = 0;
    dados.bloqueadoAte = Date.now() + BLOQUEIO;
    salvar();
    avisarTela();
    return { erro: 'bloqueado', segundos: Math.ceil(BLOQUEIO / 1000) };
  }
  salvar();
  return { erro: 'pin', restantes: LIMITE_ERROS - dados.erros };
}

// ---------------------------------------------------------------- rede
function enderecos() {
  const lista = [];
  for (const [nome, ifs] of Object.entries(os.networkInterfaces())) {
    for (const i of ifs || []) {
      if (i.family !== 'IPv4' || i.internal || /^169\.254\./.test(i.address)) continue;
      const privado = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(i.address);
      if (!privado) continue;
      const virtual = /vEthernet|VirtualBox|VMware|Hyper-V|WSL|Loopback|Bluetooth/i.test(nome);
      lista.push({ ip: i.address, virtual });
    }
  }
  lista.sort((a, b) => (a.virtual - b.virtual) || (b.ip.startsWith('192.168.') - a.ip.startsWith('192.168.')));
  return lista.map((x) => x.ip).slice(0, 4);
}

function precisaServidor() { return !!dados.pinHash && (dados.dispositivos.length > 0 || (qr && Date.now() < qr.ate)); }

async function atualizarServidor() {
  if (precisaServidor()) {
    if (!servidor) await abrir();
    await garantirChave();
    nuvem.ligar(dados.sala, dados.salaChave, pelaNuvem);
  } else {
    if (servidor) fecharServidor();
    nuvem.desligar();
  }
}

// Pedido que chegou pela ponte da nuvem: mesmo tratamento da rede de casa.
async function pelaNuvem(rota, corpo, ip) {
  if (!corpo || typeof corpo !== 'object' || JSON.stringify(corpo).length > MAX_CORPO) return { status: 400, corpo: { erro: 'corpo' } };
  return rota === 'ola' ? ola(ip, corpo) : mensagem(corpo);
}

function abrir() {
  return new Promise((resolve) => {
    let i = 0;
    const tenta = () => {
      if (i >= PORTAS.length) { servidor = null; porta = 0; resolve(false); return; }
      const s = http.createServer(atender);
      s.requestTimeout = 10000;
      s.headersTimeout = 8000;
      s.once('error', () => { i += 1; tenta(); });
      s.listen(PORTAS[i], HOST, () => { servidor = s; porta = PORTAS[i]; resolve(true); });
    };
    tenta();
  });
}
function fecharServidor() {
  try { servidor.close(); servidor.closeAllConnections(); } catch { /* já fechado */ }
  servidor = null;
  porta = 0;
  sessoes.clear();
}

function responder(res, codigo, obj) {
  res.writeHead(codigo, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Cache-Control': 'no-store',
  });
  res.end(JSON.stringify(obj));
}

function lerCorpo(req) {
  return new Promise((resolve) => {
    let tam = 0;
    const partes = [];
    req.on('data', (c) => { tam += c.length; if (tam > MAX_CORPO) { req.destroy(); resolve(null); } else partes.push(c); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(partes).toString('utf8'))); } catch { resolve(null); } });
    req.on('error', () => resolve(null));
  });
}

function muitasTentativas(ip) {
  const agora = Date.now();
  const t = (tentativas.get(ip) || []).filter((x) => agora - x < 60000);
  t.push(agora);
  tentativas.set(ip, t);
  if (tentativas.size > 500) tentativas.clear();
  return t.length > 30;
}

function limparSessoes() {
  const agora = Date.now();
  for (const [sid, s] of sessoes) if (agora - s.visto > SESSAO_OCIOSA) sessoes.delete(sid);
  while (sessoes.size >= MAX_SESSOES) sessoes.delete(sessoes.keys().next().value);
}

async function atender(req, res) {
  try {
    if (req.method === 'OPTIONS') { responder(res, 204, {}); return; }
    if (req.method !== 'POST' || !['/v1/ola', '/v1/msg'].includes(req.url)) { responder(res, 404, { erro: 'nao' }); return; }
    const corpo = await lerCorpo(req);
    if (!corpo || typeof corpo !== 'object') { responder(res, 400, { erro: 'corpo' }); return; }
    const r = req.url === '/v1/ola' ? await ola(req.socket.remoteAddress || '?', corpo) : await mensagem(corpo);
    responder(res, r.status, r.corpo);
  } catch {
    responder(res, 400, { erro: 'falhou' });
  }
}

async function ola(ip, c) {
  if (muitasTentativas(ip)) return { status: 429, corpo: { erro: 'calma' } };
  await garantirChave();
  const pub = P.deB64(c.pub);
  const np = P.deB64(c.np);
  if (!P.pubValida(pub) || np.length !== 16) return { status: 400, corpo: { erro: 'chave' } };
  let segredo = '';
  let disp = null;
  let pareando = false;
  if (typeof c.dev === 'string') {
    disp = dados.dispositivos.find((d) => d.id === c.dev);
    if (!disp || disp.pub !== c.pub) return { status: 403, corpo: { erro: 'desconhecido' } };
  } else if (typeof c.qr === 'string') {
    if (!qr || c.qr !== qr.id || Date.now() > qr.ate) return { status: 403, corpo: { erro: 'qr-vencido' } };
    segredo = qr.segredo;
    pareando = true;
  } else return { status: 403, corpo: { erro: 'nao' } };
  const nc = P.aleatorio(16);
  const sid = P.paraB64(P.aleatorio(16));
  const chave = await P.chaveSessao(pcPriv, pub, np, nc, segredo);
  limparSessoes();
  sessoes.set(sid, { chave, disp: disp ? disp.id : null, pareando, pub: c.pub, ultimoN: 0, visto: Date.now() });
  return { status: 200, corpo: { sid, nc: P.paraB64(nc), pub: dados.pcPub } };
}

async function mensagem(c) {
  const s = typeof c.sid === 'string' ? sessoes.get(c.sid) : null;
  if (!s) return { status: 401, corpo: { erro: 'sessao' } };
  if (!Number.isSafeInteger(c.n) || c.n <= s.ultimoN || typeof c.ct !== 'string') return { status: 400, corpo: { erro: 'contador' } };
  let pedido;
  try { pedido = await P.decifrar(s.chave, 0, c.n, c.sid, c.ct); } catch { return { status: 400, corpo: { erro: 'cifra' } }; }
  s.ultimoN = c.n;
  s.visto = Date.now();
  let resposta;
  try { resposta = await tratar(s, c.sid, pedido); } catch { resposta = { erro: 'falhou' }; }
  return { status: 200, corpo: { ct: await P.cifrar(s.chave, 1, c.n, c.sid, resposta) } };
}

function limparNome(n) { return String(n || 'Celular').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, 40) || 'Celular'; }

async function tratar(s, sid, m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return { erro: 'pedido' };
  if (s.pareando) {
    if (m.t !== 'parear') return { erro: 'nao-pareado' };
    if (!qr || Date.now() > qr.ate) return { erro: 'qr-vencido' };
    const r = tentarPin(typeof m.pin === 'string' ? m.pin : '');
    if (!r.ok) return r;
    const d = { id: crypto.randomBytes(12).toString('hex'), nome: limparNome(m.nome), pub: s.pub, criado: Date.now(), visto: Date.now() };
    dados.dispositivos.push(d);
    salvar();
    s.pareando = false;
    s.disp = d.id;
    qr = null; // o QR vale para um celular só
    avisarNovo(d);
    return { ok: true, dev: d.id, pc: { id: dados.pcId, nome: os.hostname() }, sala: nuvem.ativa() ? dados.sala : null };
  }
  const d = dados.dispositivos.find((x) => x.id === s.disp);
  if (!d) { sessoes.delete(sid); return { erro: 'removido' }; }
  if (Date.now() - d.visto > 60000) { d.visto = Date.now(); salvar(); }
  if (m.t === 'lista') {
    const l = await pedirTela('lista');
    return l ? { ...l, sala: nuvem.ativa() ? dados.sala : null } : { erro: 'tela' };
  }
  if (m.t === 'cmd') {
    if (typeof m.conta !== 'string' || m.conta.length > 80) return { erro: 'comando' };
    if (m.conta === '*' ? !ACOES_TUDO.has(m.acao) : !ACOES.has(m.acao)) return { erro: 'comando' };
    return (await pedirTela('cmd', { conta: m.conta, acao: m.acao })) || { erro: 'tela' };
  }
  if (m.t === 'ping') return { ok: true };
  // Token do Firebase deste celular, para os avisos fora de casa.
  if (m.t === 'push-token') {
    if (m.token !== null && (typeof m.token !== 'string' || m.token.length < 20 || m.token.length > 400)) return { erro: 'token' };
    if (d.pushToken !== m.token) { d.pushToken = m.token || undefined; salvar(); }
    return { ok: true, nuvem: nuvem.ativa() };
  }
  // Controle ao vivo (etapa 2). Abrir pede o PIN de novo (o PC confere) ou a digital do celular.
  if (typeof m.t === 'string' && m.t.startsWith('aovivo-')) {
    if (typeof m.conta !== 'string' || m.conta.length > 80) return { erro: 'conta' };
    switch (m.t) {
      case 'aovivo-abrir': {
        if (m.bio !== true) {
          const r = tentarPin(typeof m.pin === 'string' ? m.pin : '');
          if (!r.ok) return r;
        }
        return aovivo.abrir(d.id, m.conta, m.largura, m.altura);
      }
      case 'aovivo-oferta': return aovivo.oferta(d.id, m.conta, m.sdp, { ice: m.ice, nuvem: m.nuvem === true });
      case 'aovivo-quadro': return aovivo.quadro(d.id, m.conta);
      case 'aovivo-toque': return aovivo.entradaDoCelular(d.id, m.conta, m.ev);
      case 'aovivo-ping': return aovivo.ping(d.id, m.conta);
      case 'aovivo-fechar': return aovivo.fecharDoCelular(d.id, m.conta);
      default: return { erro: 'comando' };
    }
  }
  return { erro: 'comando' };
}

// ---------------------------------------------------------------- tela do app
function pedirTela(tipo, extra) {
  const w = janela();
  if (!w || w.isDestroyed()) return Promise.resolve(null);
  const id = ++seq;
  return new Promise((resolve) => {
    const t = setTimeout(() => { pedidos.delete(id); resolve(null); }, 4000);
    pedidos.set(id, (r) => { clearTimeout(t); resolve(r); });
    w.webContents.send('celular:pedido', { id, tipo, ...(extra || {}) });
  });
}
function avisarTela() { const w = janela(); if (w && !w.isDestroyed()) w.webContents.send('celular:mudou'); }
function avisarNovo(d) {
  avisarTela();
  const w = janela();
  if (w && !w.isDestroyed()) w.webContents.send('celular:novo', { nome: d.nome });
  try { if (Notification.isSupported()) new Notification({ title: 'Celular conectado ao Grindeck', body: `${d.nome} agora controla as suas contas. Se não foi você, remova em Configurações > Celular.` }).show(); } catch { /* sem aviso do Windows */ }
}

async function estado() {
  if (qr && Date.now() > qr.ate) { qr = null; await atualizarServidor(); }
  return {
    temPin: !!dados.pinHash,
    ativo: !!servidor,
    nuvem: nuvem.ativa() ? (nuvem.conectado() ? 'on' : 'off') : null,
    porta,
    bloqueadoAte: bloqueado() ? dados.bloqueadoAte : 0,
    dispositivos: dados.dispositivos.map(({ id, nome, criado, visto, pushToken }) => ({ id, nome, criado, visto, push: !!pushToken })),
    pushPronto: nuvem.ativa() && dados.dispositivos.some((x) => x.pushToken),
    qr: qr ? { ate: qr.ate, img: qr.img, enderecos: qr.enderecos, codigo: qr.conteudo } : null,
  };
}

async function conectar() {
  if (!dados.pinHash) return { erro: 'Defina um PIN primeiro.' };
  await garantirChave();
  qr = { id: P.paraB64(P.aleatorio(8)), segredo: P.paraB64(P.aleatorio(16)), ate: Date.now() + QR_VALIDADE };
  await atualizarServidor();
  if (!servidor) { qr = null; return { erro: 'Não consegui abrir a conexão (portas 47810 a 47814 ocupadas).' }; }
  const ips = enderecos();
  if (!ips.length) { qr = null; await atualizarServidor(); return { erro: 'O PC não está conectado a nenhuma rede Wi-Fi ou cabo.' }; }
  // QR curto (cerca de 90 letras): a chave do PC vai só como impressão digital; o celular
  // busca a chave no PC e confere. Menos quadradinhos = a câmera lê muito mais fácil.
  const conteudo = `GD1:${ips.join(',')}:${porta}:${qr.id}:${qr.segredo}:${await P.resumoPub(P.deB64(dados.pcPub))}${nuvem.ativa() ? `:${dados.sala}` : ''}`;
  const q = qrcode(0, 'L');
  q.addData(conteudo);
  q.make();
  qr.img = q.createDataURL(10, 4);
  qr.enderecos = ips.map((ip) => `${ip}:${porta}`);
  qr.conteudo = conteudo;
  if (process.env.MULTIIDLE_SHOTS && process.env.MULTIIDLE_SELFTEST) {
    try { fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'celular-qr.txt'), conteudo); } catch { /* só teste */ }
  }
  return estado();
}

function iniciar(opcoes) {
  janela = opcoes.janela;
  ehJanela = opcoes.ehJanela;
  carregar();
  aovivo.iniciar({ pedirTela, getConfig: opcoes.getConfig || (() => ({ panels: [] })), navtrava: opcoes.navtrava || null });
  ipcMain.handle('celular:estado', (e) => (ehJanela(e) ? estado() : null));
  ipcMain.handle('celular:push', async (e, titulo, texto) => {
    if (!ehJanela(e) || !dados) return { ok: false };
    const tokens = dados.dispositivos.map((x) => x.pushToken).filter(Boolean);
    if (!tokens.length) return { ok: false, erro: 'sem-celular' };
    const r = await nuvem.push(tokens, String(titulo || '').slice(0, 80), String(texto || '').slice(0, 300));
    // Token que o Google recusou (app desinstalado): esquece.
    if (r && Array.isArray(r.invalidos) && r.invalidos.length) {
      for (const x of dados.dispositivos) if (r.invalidos.includes(x.pushToken)) delete x.pushToken;
      salvar();
    }
    return r;
  });
  ipcMain.handle('celular:apk-abrir', (e) => (ehJanela(e) ? apkAbrir() : null));
  ipcMain.handle('celular:apk-estado', (e) => (ehJanela(e) ? apkEstado() : null));
  ipcMain.handle('celular:apk-fechar', (e) => { if (ehJanela(e)) apkFechar(); return ehJanela(e) ? apkEstado() : null; });
  ipcMain.handle('celular:conectar', (e) => (ehJanela(e) ? conectar() : null));
  ipcMain.handle('celular:cancelar', async (e) => {
    if (!ehJanela(e)) return null;
    qr = null;
    await atualizarServidor();
    return estado();
  });
  ipcMain.handle('celular:pin', async (e, { pin, atual } = {}) => {
    if (!ehJanela(e)) return null;
    if (!pinValido(pin)) return { erro: 'O PIN precisa ter de 6 a 12 números.' };
    if (dados.pinHash) {
      const r = tentarPin(typeof atual === 'string' ? atual : '');
      if (r.erro === 'bloqueado') return { erro: `Muitas tentativas erradas. Espere ${Math.ceil(r.segundos / 60)} min.` };
      if (!r.ok) return { erro: `PIN atual errado (restam ${r.restantes} tentativas).` };
    }
    dados.pinSal = crypto.randomBytes(16).toString('hex');
    dados.pinHash = hashPin(pin, dados.pinSal);
    salvar();
    return estado();
  });
  ipcMain.handle('celular:remover', async (e, id) => {
    if (!ehJanela(e)) return null;
    dados.dispositivos = dados.dispositivos.filter((d) => d.id !== id);
    for (const [sid, s] of sessoes) if (s.disp === id) sessoes.delete(sid);
    aovivo.fecharDoDispositivo(id);
    salvar();
    await atualizarServidor();
    return estado();
  });
  ipcMain.handle('celular:aovivo-fechar', (e, conta) => (ehJanela(e) && typeof conta === 'string' ? aovivo.fecharPeloPc(conta) : null));
  ipcMain.on('celular:resposta', (e, { id, dados: r } = {}) => {
    if (!ehJanela(e)) return;
    const f = pedidos.get(id);
    if (f) { pedidos.delete(id); f(r && typeof r === 'object' ? r : null); }
  });
  // Já tem celular pareado: abre a conexão logo (o QR não é necessário de novo).
  atualizarServidor().catch(() => {});
  setInterval(() => { if (qr && Date.now() > qr.ate) { qr = null; atualizarServidor().then(avisarTela).catch(() => {}); } }, 15000).unref();
}

// Baixar o app pelo QR: um endereço só para o APK, aberto por 10 minutos na rede de casa.
// O nome do arquivo tem uma parte aleatória: quem não viu o QR não acha o endereço.
const APK_PORTAS = process.env.MULTIIDLE_SELFTEST ? [47920, 47921, 47922] : [47820, 47821, 47822];
const APK_VALIDADE = 10 * 60 * 1000;
let apk = null; // { srv, porta, nome, ate, timer, baixou }
function apkArquivo() {
  const l = [
    path.join(process.resourcesPath || '', 'Grindeck-Celular.apk'),
    path.join(__dirname, '..', 'celular-app', 'android', 'app', 'build', 'outputs', 'apk', 'release', 'app-release.apk'),
  ];
  return l.find((f) => { try { return fs.statSync(f).isFile(); } catch { return false; } }) || null;
}
function apkFechar() {
  if (!apk) return;
  clearTimeout(apk.timer);
  try { apk.srv.close(); } catch { /* já fechado */ }
  apk = null;
}
function apkEstado() {
  if (!apk) return { aberto: false, tem: !!apkArquivo() };
  const ips = enderecos();
  const url = `http://${ips[0]}:${apk.porta}/${apk.nome}`;
  const q = qrcode(0, 'L'); q.addData(url); q.make();
  return { aberto: true, tem: true, url, outros: ips.slice(1).map((ip) => `http://${ip}:${apk.porta}/${apk.nome}`), img: q.createDataURL(8, 4), ate: apk.ate, baixou: apk.baixou };
}
async function apkAbrir() {
  const arq = apkArquivo();
  if (!arq) return { erro: 'O APK não veio nesta versão do Grindeck.' };
  if (!enderecos().length) return { erro: 'O PC não está conectado a nenhuma rede Wi-Fi ou cabo.' };
  apkFechar();
  const nome = `grindeck-celular-${crypto.randomBytes(6).toString('hex')}.apk`;
  const srv = http.createServer((req, res) => {
    if (req.method !== 'GET' || (req.url || '').split('?')[0] !== `/${nome}`) { res.writeHead(404); res.end(); return; }
    let tam = 0; try { tam = fs.statSync(arq).size; } catch { /* some */ }
    res.writeHead(200, { 'Content-Type': 'application/vnd.android.package-archive', 'Content-Length': tam, 'Content-Disposition': 'attachment; filename="Grindeck-Celular.apk"' });
    fs.createReadStream(arq).pipe(res);
    if (apk) apk.baixou += 1;
    const w = janela(); if (w && !w.isDestroyed()) w.webContents.send('celular:apk-baixou');
  });
  for (const p of APK_PORTAS) {
    const ok = await new Promise((r) => { srv.once('error', () => r(false)); srv.listen(p, HOST, () => r(true)); });
    if (ok) {
      apk = { srv, porta: p, nome, ate: Date.now() + APK_VALIDADE, baixou: 0 };
      apk.timer = setTimeout(apkFechar, APK_VALIDADE);
      return apkEstado();
    }
  }
  return { erro: 'As portas 47820 a 47822 estão ocupadas.' };
}

function parar() { apkFechar(); aovivo.fecharTodas(); nuvem.desligar(); if (servidor) fecharServidor(); }

module.exports = { iniciar, parar, _teste: { estado: () => estado(), porta: () => porta, qrConteudo: () => (qr ? qr.conteudo : null) } };
