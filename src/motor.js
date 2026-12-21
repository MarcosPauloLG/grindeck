'use strict';

// Motor sem navegador (PokeIdle): a conta fala direto com o servidor do jogo,
// sem abrir a página. Usa o login que o painel já guardou (nick, token e o
// identificador do aparelho). Os termos do PokeIdle permitem automação; o motor
// mantém a conexão viva, lê o estado e faz só as rotinas ligadas pela pessoa
// (hoje: resgatar o passe diário grátis; o servidor recusa se já pegou no dia).
// Volta para o navegador sozinho se a sessão abrir em outro lugar, se o jogo
// pedir o desafio de humano ou se a conexão cair várias vezes seguidas.
const { ipcMain } = require('electron');

const URL_JOGO = 'wss://pokeidle.io';
const motores = new Map();
let ctx = null;

function avisar(m, extra = {}) {
  const w = ctx && ctx.janela();
  const r = estadoDe(m);
  if (w && !w.isDestroyed()) w.webContents.send('motor:estado', { ...r, ...extra });
}

function estadoDe(m) {
  const horas = m.inicioEm ? (Date.now() - m.inicioEm) / 3600000 : 0;
  const dif = (k) => (m.ini && m.atual && typeof m.atual[k] === 'number' && typeof m.ini[k] === 'number' ? m.atual[k] - m.ini[k] : 0);
  return {
    id: m.id, conectado: m.conectado, desde: m.criadoEm,
    xp: m.atual ? m.atual.xp : null, ouro: m.atual ? m.atual.gold : null, hunt: m.atual ? m.atual.huntSlug : null,
    xpH: horas > 0.02 ? Math.round(dif('xp') / horas) : null,
    ouroH: horas > 0.02 ? Math.round(dif('gold') / horas) : null,
  };
}

function encerrar(m, motivo) {
  if (m.fim) return;
  m.fim = motivo || 'parado';
  clearInterval(m.ping); clearTimeout(m.volta); clearInterval(m.relogio); clearInterval(m.rotinaTimer);
  try { m.ws && m.ws.close(1000); } catch { /* segue */ }
  motores.delete(m.id);
  avisar(m, { fim: m.fim, token: m.token });
}

function conectar(m) {
  if (m.fim) return;
  let ws;
  try { ws = new WebSocket(URL_JOGO, { headers: { Origin: 'https://pokeidle.io', 'User-Agent': m.ua || '' } }); } catch (err) { m.falhas++; return reagendar(m); }
  m.ws = ws;
  m.boasVindas = false;
  ws.onopen = () => {
    ws.send(JSON.stringify({ t: 'hello', nick: m.nick, token: m.token, delta: 2, dispositivo: m.disp }));
    clearInterval(m.ping);
    m.ping = setInterval(() => { try { ws.send(JSON.stringify({ t: 'ping' })); } catch { /* segue */ } }, 25000);
  };
  ws.onmessage = (e) => {
    let msg; try { msg = JSON.parse(e.data); } catch { return; }
    if (msg.t === 'pong') return;
    if (msg.t === 'sessao.renovada' && msg.token) { m.token = msg.token; return; }
    if (msg.t === 'captcha.pedir') return encerrar(m, 'captcha');
    if (msg.t === 'passe' && msg.resgate) { m.passeHoje = Date.now(); avisar(m, { rotina: 'passe' }); }
    if (msg.estado) {
      const { pokemons, pkMud, pkFora, dexMud, dexFora, ...resto } = msg.estado;
      m.atual = msg.estado.cheio || !m.atual || msg.t === 'welcome' ? resto : Object.assign(m.atual, resto);
      if (!m.ini && typeof m.atual.xp === 'number') m.ini = { xp: m.atual.xp, gold: m.atual.gold };
    }
    if (msg.t === 'welcome') { m.boasVindas = true; m.falhas = 0; m.conectado = true; if (!m.inicioEm) m.inicioEm = Date.now(); avisar(m); rotinas(m); }
  };
  ws.onerror = () => {};
  ws.onclose = (e) => {
    clearInterval(m.ping);
    m.conectado = false;
    if (m.fim) return;
    if (e.code === 4001) return encerrar(m, 'tomada');
    if (e.code === 4003) return encerrar(m, 'bloqueio');
    if (!m.boasVindas) m.falhas++;
    avisar(m);
    reagendar(m);
  };
}

// Rotinas: o passe diário é tentado ao conectar e depois a cada 3 horas (o dia do
// passe vira num horário do servidor; tentar de novo não gasta nada).
function rotinas(m) {
  if (m.fim || !m.conectado || !m.ws) return;
  const ja = m.passeTentado && Date.now() - m.passeTentado < 3 * 3600000;
  if (m.opcoes.passe && !ja) {
    m.passeTentado = Date.now();
    try { m.ws.send(JSON.stringify({ t: 'passe.resgatar' })); } catch { /* segue */ }
  }
}

function reagendar(m) {
  if (m.fim) return;
  if (m.falhas >= 5) return encerrar(m, 'rede');
  clearTimeout(m.volta);
  m.volta = setTimeout(() => conectar(m), Math.min(60000, 5000 * (m.falhas + 1)));
}

function iniciar(opts) {
  ctx = opts;
  ipcMain.handle('motor:iniciar', (e, id, d) => {
    if (!ctx.ehJanela(e)) return { erro: 'janela' };
    if (!d || !d.nick || !d.token || typeof id !== 'string') return { erro: 'sem-login' };
    if (motores.has(id)) return { ok: true };
    const m = { id, nick: String(d.nick), token: String(d.token), disp: d.disp ? String(d.disp) : null, ua: String(d.ua || ''), falhas: 0, criadoEm: Date.now(), opcoes: { passe: !!(d.opcoes && d.opcoes.passe) } };
    motores.set(id, m);
    m.relogio = setInterval(() => avisar(m), 10000);
    m.rotinaTimer = setInterval(() => rotinas(m), 10 * 60000);
    conectar(m);
    return { ok: true };
  });
  ipcMain.handle('motor:parar', (e, id) => {
    if (!ctx.ehJanela(e)) return null;
    const m = motores.get(id);
    if (!m) return { ok: true };
    const token = m.token;
    encerrar(m, 'parado');
    return { ok: true, token };
  });
  ipcMain.handle('motor:opcoes', (e, id, op) => {
    if (!ctx.ehJanela(e)) return null;
    const m = motores.get(id);
    if (m && op) { m.opcoes.passe = !!op.passe; rotinas(m); }
    return { ok: true };
  });
  ipcMain.handle('motor:lista', (e) => (ctx.ehJanela(e) ? [...motores.values()].map(estadoDe) : null));
}

function parar() { for (const m of [...motores.values()]) encerrar(m, 'parado'); }

module.exports = { iniciar, parar };
