// Ponte do Grindeck Celular na Cloudflare.
//
// Cada PC tem uma "sala" (id aleatório de 128 bits, passado ao celular no QR).
// O PC e os celulares abrem um WebSocket na sala; a sala só repassa os recados.
// Os recados já vêm criptografados de ponta a ponta (o mesmo protocolo da rede de casa):
// a nuvem não vê PIN, contas, comandos nem imagens.
//
// Também entrega credenciais temporárias do servidor de repasse de vídeo (TURN),
// com limites para nunca passar do plano grátis.
import { DurableObject } from 'cloudflare:workers';
import { ID_RE, VERSAO_RE, PAGINA, usoMarcar, usoResumo } from './uso.js';

const MAX_MSG = 400 * 1024; // foto do modo reserva cabe com folga
const SALA_RE = /^[A-Za-z0-9_-]{22}$/;

function json(obj, status = 200) {
  return new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
}
async function sha256(txt) {
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(txt));
  return [...new Uint8Array(h)].map((b) => b.toString(16).padStart(2, '0')).join('');
}
const mes = () => new Date().toISOString().slice(0, 7);

// ------------------------------------------------------------------ push (Firebase)
// Só o PC dono da sala pede push, com os tokens que os celulares pareados mandaram a ele.
// A chave da conta de serviço fica no segredo FCM_CONTA (nunca no repositório nem no app).
const b64url = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const b64urlTxt = (t) => b64url(new TextEncoder().encode(t));
let fcmCache = null; // { token, ate, projeto }
async function fcmAcesso(env) {
  if (fcmCache && fcmCache.ate > Date.now() + 60000) return fcmCache;
  const conta = JSON.parse(env.FCM_CONTA);
  const pem = conta.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, '');
  const der = Uint8Array.from(atob(pem), (c) => c.charCodeAt(0));
  const chave = await crypto.subtle.importKey('pkcs8', der, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
  const agora = Math.floor(Date.now() / 1000);
  const cab = b64urlTxt(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const corpo = b64urlTxt(JSON.stringify({ iss: conta.client_email, scope: 'https://www.googleapis.com/auth/firebase.messaging', aud: 'https://oauth2.googleapis.com/token', iat: agora, exp: agora + 3600 }));
  const assin = b64url(await crypto.subtle.sign('RSASSA-PKCS1-v1_5', chave, new TextEncoder().encode(`${cab}.${corpo}`)));
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body: `grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion=${cab}.${corpo}.${assin}` });
  const d = await r.json();
  if (!d.access_token) throw new Error('token-google');
  fcmCache = { token: d.access_token, ate: Date.now() + (d.expires_in || 3600) * 1000, projeto: conta.project_id };
  return fcmCache;
}
async function fcmEnviar(env, tokens, titulo, texto) {
  if (env.FCM_FALSO === '1') return { ok: true, enviados: tokens.length, invalidos: tokens.filter((t) => t.startsWith('invalido')), falso: true };
  if (!env.FCM_CONTA) return { ok: false, erro: 'sem-fcm' };
  const a = await fcmAcesso(env);
  let enviados = 0; const invalidos = [];
  for (const token of tokens) {
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${a.projeto}/messages:send`, {
      method: 'POST', headers: { Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: { token, notification: { title: titulo, body: texto }, android: { priority: 'high', notification: { channel_id: 'alertas' } } } }),
    });
    if (r.ok) enviados += 1;
    else if (r.status === 404 || r.status === 400) invalidos.push(token); // app desinstalado ou token velho
  }
  return { ok: enviados > 0 || !tokens.length, enviados, invalidos };
}
const dia = () => new Date().toISOString().slice(0, 10);

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    const m = /^\/v1\/sala\/([^/]+)$/.exec(url.pathname);
    if (m) {
      if (!SALA_RE.test(m[1])) return json({ erro: 'sala' }, 400);
      if (req.headers.get('Upgrade') !== 'websocket') return json({ erro: 'websocket' }, 426);
      return env.SALA.get(env.SALA.idFromName(m[1])).fetch(req);
    }
    if (url.pathname === '/v1/uso' && req.method === 'POST') {
      const txt = await req.text();
      let d = null;
      try { if (txt.length <= 200) d = JSON.parse(txt); } catch { /* inválido */ }
      if (!d || !ID_RE.test(d.id) || !VERSAO_RE.test(d.v)) return json({ erro: 'dados' }, 400);
      return json({ ok: await env.SALA.get(env.SALA.idFromName('__uso__')).usoMarcar(d.id, d.v) });
    }
    if (url.pathname === '/v1/uso/resumo' && req.method === 'POST') {
      if (!env.USO_CHAVE || env.USO_CHAVE.trim().length < 12) return json({ erro: 'sem-senha' }, 503);
      let dada = '';
      try { dada = decodeURIComponent((req.headers.get('Authorization') || '').replace(/^Bearer /, '')); } catch { /* inválida */ }
      if ((await sha256(dada)) !== (await sha256(env.USO_CHAVE.trim()))) return json({ erro: 'senha' }, 401);
      return json(await env.SALA.get(env.SALA.idFromName('__uso__')).usoResumo());
    }
    if (url.pathname === '/uso') return new Response(PAGINA, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer' } });
    if (url.pathname === '/' || url.pathname === '/v1') return json({ ok: true, servico: 'grindeck-ponte' });
    return json({ erro: 'nao' }, 404);
  },
};

// ------------------------------------------------------------------ sala
export class Sala extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    this.env = env;
    // "ping" do PC/celular responde sozinho, sem acordar a sala (não conta no plano).
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong'));
  }

  async fetch(req) {
    const url = new URL(req.url);
    const papel = url.searchParams.get('papel');
    if (papel === 'pc') {
      // O primeiro PC que entra fica dono da sala (guarda o resumo da chave dele).
      const chave = url.searchParams.get('chave') || '';
      if (!/^[A-Za-z0-9_-]{22,64}$/.test(chave)) return json({ erro: 'chave' }, 400);
      const resumo = await sha256(chave);
      const dono = await this.ctx.storage.get('dono');
      if (dono && dono !== resumo) return json({ erro: 'dono' }, 403);
      if (!dono) await this.ctx.storage.put('dono', resumo);
      for (const velho of this.ctx.getWebSockets('pc')) { try { velho.close(4000, 'outro-pc'); } catch { /* fechado */ } }
    } else if (papel === 'cel') {
      if (this.ctx.getWebSockets('cel').length >= 8) return json({ erro: 'cheia' }, 429);
    } else return json({ erro: 'papel' }, 400);

    const par = new WebSocketPair();
    const id = papel === 'pc' ? 'pc' : `c${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    this.ctx.acceptWebSocket(par[1], [papel, id]);
    par[1].serializeAttachment({ papel, id, ip: req.headers.get('CF-Connecting-IP') || '' });
    return new Response(null, { status: 101, webSocket: par[0] });
  }

  async webSocketMessage(ws, msg) {
    if (typeof msg !== 'string' || msg.length > MAX_MSG) { try { ws.close(1009, 'grande'); } catch { /* fechado */ } return; }
    let m;
    try { m = JSON.parse(msg); } catch { return; }
    if (!m || typeof m !== 'object') return;
    const eu = ws.deserializeAttachment() || {};

    if (eu.papel === 'cel') {
      if (m.rota === 'turn') { ws.send(JSON.stringify({ id: m.id, status: 200, corpo: await this.turn(eu) })); return; }
      if (m.rota !== 'ola' && m.rota !== 'msg') return;
      const pc = this.ctx.getWebSockets('pc')[0];
      if (!pc) { ws.send(JSON.stringify({ id: m.id, status: 503, corpo: { erro: 'pc-fora' } })); return; }
      pc.send(JSON.stringify({ de: eu.id, ip: eu.ip, id: m.id, rota: m.rota, corpo: m.corpo }));
      return;
    }
    if (eu.papel === 'pc') {
      if (typeof m.uso === 'number' && m.uso > 0 && m.uso < 50e9) { await this.contar('bytes', Math.round(m.uso)); return; }
      if (m.rota === 'push') { ws.send(JSON.stringify({ id: m.id, push: await this.push(m) })); return; }
      if (typeof m.para !== 'string') return;
      const cel = this.ctx.getWebSockets(m.para)[0];
      if (cel) cel.send(JSON.stringify({ id: m.id, status: m.status, corpo: m.corpo }));
    }
  }

  async webSocketClose(ws, code) {
    try { ws.close(code === 1005 ? 1000 : code, 'tchau'); } catch { /* já fechou */ }
  }

  async webSocketError() { /* a outra ponta reconecta sozinha */ }

  // Push: no máximo 10 celulares e LIMITE_PUSH_SALA_DIA avisos por dia por sala.
  async push(m) {
    const tokens = Array.isArray(m.tokens) ? m.tokens.filter((t) => typeof t === 'string' && t.length > 20 && t.length < 400).slice(0, 10) : [];
    const titulo = String(m.titulo || 'Grindeck').slice(0, 80);
    const texto = String(m.texto || '').slice(0, 300);
    if (!tokens.length || !texto) return { ok: false, erro: 'vazio' };
    const kd = `push:${dia()}`;
    const hoje = ((await this.ctx.storage.get(kd)) || 0) + 1;
    await this.ctx.storage.put(kd, hoje);
    if (hoje > Number(this.env.LIMITE_PUSH_SALA_DIA || 300)) return { ok: false, erro: 'limite' };
    try { return await fcmEnviar(this.env, tokens, titulo, texto); } catch (e) { return { ok: false, erro: e.message }; }
  }

  // Contador anônimo de uso (sala especial '__uso__').
  usoMarcar(id, v) { return usoMarcar(this.ctx.storage.sql, id, v); }

  usoResumo() { return usoResumo(this.ctx.storage.sql); }

  // Contador mensal único para todos os PCs (uma sala especial guarda).
  async contar(campo, n) {
    const c = this.env.SALA.get(this.env.SALA.idFromName('__contador__'));
    return c.somar(mes(), campo, n);
  }

  async somar(chaveMes, campo, n) {
    const k = `${chaveMes}:${campo}`;
    const v = ((await this.ctx.storage.get(k)) || 0) + n;
    await this.ctx.storage.put(k, v);
    return v;
  }

  async ler(chaveMes) {
    return { bytes: (await this.ctx.storage.get(`${chaveMes}:bytes`)) || 0, turns: (await this.ctx.storage.get(`${chaveMes}:turns`)) || 0 };
  }

  // Credenciais do vídeo de repasse, só enquanto estiver dentro dos limites.
  async turn(eu) {
    const env = this.env;
    const stun = [{ urls: ['stun:stun.cloudflare.com:3478'] }];
    if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return { iceServers: stun, turn: false, motivo: 'sem-turn' };
    // limite por sala por dia
    const kd = `turn:${dia()}`;
    const hoje = ((await this.ctx.storage.get(kd)) || 0) + 1;
    await this.ctx.storage.put(kd, hoje);
    if (hoje > Number(env.LIMITE_TURN_SALA_DIA || 40)) return { iceServers: stun, turn: false, motivo: 'limite-sala' };
    // limite do mês para todo mundo (GB informados pelos PCs + quantidade de credenciais)
    const contador = env.SALA.get(env.SALA.idFromName('__contador__'));
    const uso = await contador.ler(mes());
    const limGb = Number(env.LIMITE_GB || 900);
    const limTurns = Number(env.LIMITE_TURN_MES || 20000);
    if (uso.bytes >= limGb * 1e9 || uso.turns >= limTurns) return { iceServers: stun, turn: false, motivo: 'limite-mes' };
    let r;
    try {
      r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ ttl: 4 * 3600 }),
      });
    } catch { return { iceServers: stun, turn: false, motivo: 'turn-fora' }; }
    if (!r.ok) return { iceServers: stun, turn: false, motivo: `turn-${r.status}` };
    const d = await r.json().catch(() => ({}));
    const lista = Array.isArray(d.iceServers) ? d.iceServers : d.iceServers ? [d.iceServers] : [];
    // Só UDP/TCP comuns; tira as portas 53 (o navegador costuma bloquear e demora).
    const limpos = lista.map((s) => ({ ...s, urls: (Array.isArray(s.urls) ? s.urls : [s.urls]).filter((u) => typeof u === 'string' && !/:53(\?|$)/.test(u)) })).filter((s) => s.urls.length);
    await contador.somar(mes(), 'turns', 1);
    return { iceServers: limpos.length ? limpos : stun, turn: limpos.some((s) => s.urls.some((u) => /^turns?:/.test(u))) };
  }
}
