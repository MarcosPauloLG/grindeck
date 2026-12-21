'use strict';
// PC na ponte da nuvem: fica numa "sala" e responde por ela os mesmos pedidos do celular
// que responde na rede de casa. Os recados já chegam e saem criptografados (a ponte não lê).
const cfg = require('./nuvem-config');

let ws = null;
let quer = false;
let espera = 1000;
let timerPing = null;
let timerVolta = null;
let params = null; // { sala, chave }
let tratador = null; // (rota, corpo, ip) => { status, corpo }
const esperandoPush = new Map(); // id -> resolve

function ativa() { return !!cfg.url; }

function conectar() {
  if (!quer || !cfg.url || ws) return;
  const u = `${cfg.url.replace(/^http/i, 'ws')}/v1/sala/${params.sala}?papel=pc&chave=${params.chave}`;
  let w;
  try { w = new WebSocket(u); } catch { reagendar(); return; }
  ws = w;
  w.onopen = () => {
    espera = 1000;
    clearInterval(timerPing);
    timerPing = setInterval(() => { try { if (w.readyState === 1) w.send('ping'); } catch { /* fecha sozinho */ } }, 25000);
  };
  w.onmessage = async (e) => {
    if (typeof e.data !== 'string' || e.data === 'pong') return;
    let m;
    try { m = JSON.parse(e.data); } catch { return; }
    if (m && m.push && esperandoPush.has(m.id)) { esperandoPush.get(m.id)(m.push); esperandoPush.delete(m.id); return; }
    if (!m || typeof m.de !== 'string' || (m.rota !== 'ola' && m.rota !== 'msg')) return;
    let r;
    try { r = await tratador(m.rota, m.corpo, typeof m.ip === 'string' && m.ip ? `nuvem:${m.ip}` : 'nuvem'); } catch { r = { status: 400, corpo: { erro: 'falhou' } }; }
    try { if (w.readyState === 1) w.send(JSON.stringify({ para: m.de, id: m.id, status: r.status, corpo: r.corpo })); } catch { /* caiu */ }
  };
  w.onclose = () => {
    if (ws === w) ws = null;
    clearInterval(timerPing);
    reagendar();
  };
  w.onerror = () => { /* onclose cuida */ };
}

function reagendar() {
  if (!quer) return;
  clearTimeout(timerVolta);
  timerVolta = setTimeout(conectar, espera);
  espera = Math.min(espera * 2, 60000);
}

function ligar(sala, chave, fn) {
  if (!ativa()) return;
  params = { sala, chave };
  tratador = fn;
  quer = true;
  conectar();
}
function desligar() {
  quer = false;
  clearTimeout(timerVolta);
  clearInterval(timerPing);
  if (ws) { try { ws.close(); } catch { /* já fechou */ } }
  ws = null;
}
// Bytes de vídeo que passaram pelo repasse (a ponte soma para respeitar o limite grátis).
function uso(bytes) { try { if (ws && ws.readyState === 1 && bytes > 0) ws.send(JSON.stringify({ uso: Math.round(bytes) })); } catch { /* segue */ } }
function conectado() { return !!ws && ws.readyState === 1; }
// Aviso no celular: a ponte entrega pelo Firebase aos tokens que os celulares mandaram.
let pushN = 0;
function push(tokens, titulo, texto) {
  if (!conectado()) return Promise.resolve({ ok: false, erro: 'sem-ponte' });
  const id = `p${Date.now().toString(36)}${(pushN += 1)}`;
  return new Promise((resolve) => {
    esperandoPush.set(id, resolve);
    setTimeout(() => { if (esperandoPush.delete(id)) resolve({ ok: false, erro: 'sem-resposta' }); }, 15000);
    try { ws.send(JSON.stringify({ rota: 'push', id, tokens, titulo, texto })); } catch { esperandoPush.delete(id); resolve({ ok: false, erro: 'caiu' }); }
  });
}

module.exports = { ativa, ligar, desligar, uso, conectado, push };
