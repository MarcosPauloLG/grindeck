'use strict';

// ---------------------------------------------------------------------------
// Lives leves: assistir sem abrir o site.
//
// Kick: a página da live só mantém uma conexão de "espectador"
// (websockets.kick.com/viewer) e manda "handshake" a cada 15 s, "ping" a cada
// 30 s e "assistindo" a cada 2 min. Aqui é feito o mesmo, direto do processo
// principal, com o login da conta. Saldo pela API de pontos do canal.
//
// Twitch: saldo e baú disponível pela API (GQL) com o login da conta, e o aviso
// de "assistindo" a cada minuto. Pegar o baú e resgatar exigem a página (a
// Twitch pede um teste de integridade que só o site passa): o app abre o chat
// popout só nessa hora e fecha em seguida.
//
// Nada aqui mostra vídeo: sem decodificar vídeo, sem site carregado, quase sem
// memória e CPU.
// ---------------------------------------------------------------------------

const TWITCH_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
const KICK_CLIENT_TOKEN = 'e1393935a959b4020a4491574f6490129f678acdaa92760471263db43487f823';
const TWITCH_EVERY = 60 * 1000;
const KICK_POINTS_EVERY = 60 * 1000;
const KICK_INFO_EVERY = 2 * 60 * 1000;

let getSession = null; // (partition) => Session
const watchers = new Map(); // key -> watcher

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const now = () => Date.now();

async function cookie(ses, name, domainRx) {
  const list = await ses.cookies.get({ name }).catch(() => []);
  const c = list.find((x) => domainRx.test(x.domain || ''));
  return c ? decodeURIComponent(c.value) : null;
}

async function getJson(ses, url, opts = {}) {
  const r = await ses.fetch(url, opts);
  const text = await r.text();
  let body = null;
  try { body = JSON.parse(text); } catch { body = null; }
  return { status: r.status, body };
}

// ---------------------------------------------------------------------------
// Twitch
// ---------------------------------------------------------------------------

function twitchWatcher(key, partition, channel) {
  const w = {
    key, site: 'twitch', partition, channel,
    state: { loggedIn: null, points: null, balance: null, claimId: null, live: null, note: 'conferindo…', updatedAt: 0 },
    timer: null, stopped: false, info: null, spade: 'https://spade.twitch.tv/track',
  };
  const ses = getSession(partition);

  const gql = async (token, query) => {
    const r = await getJson(ses, 'https://gql.twitch.tv/gql', {
      method: 'POST',
      headers: { 'Client-Id': TWITCH_CLIENT_ID, 'Content-Type': 'application/json', Authorization: `OAuth ${token}` },
      body: JSON.stringify({ query }),
    });
    if (r.status === 401) throw Object.assign(new Error('login expirado'), { noLogin: true });
    if (!r.body || !r.body.data) throw new Error(`a Twitch respondeu ${r.status}`);
    return r.body.data;
  };

  const tick = async () => {
    if (w.stopped) return;
    try {
      const token = await cookie(ses, 'auth-token', /twitch\.tv$/);
      if (!token) { Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Twitch"' }); return; }
      const d = await gql(token, `query{currentUser{id login} user(login:"${channel}"){id stream{id game{id name}}} channel(name:"${channel}"){communityPointsSettings{isEnabled} self{communityPoints{balance availableClaim{id}}}}}`);
      if (!d.currentUser) { Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Twitch"' }); return; }
      const cp = d.channel && d.channel.self && d.channel.self.communityPoints;
      const enabled = !!(d.channel && d.channel.communityPointsSettings && d.channel.communityPointsSettings.isEnabled);
      const stream = d.user && d.user.stream;
      Object.assign(w.state, {
        loggedIn: true,
        login: d.currentUser.login || '',
        points: enabled,
        balance: cp ? cp.balance : null,
        claimId: cp && cp.availableClaim ? cp.availableClaim.id : null,
        live: !!stream,
        note: !stream ? 'a live não está no ar' : (!enabled ? 'canal sem pontos do canal' : ''),
      });
      // Aviso de "assistindo" (o mesmo que o site manda a cada minuto).
      if (stream && d.user) {
        const ev = [{ event: 'minute-watched', properties: {
          channel_id: d.user.id, broadcast_id: stream.id, player: 'site', user_id: Number(d.currentUser.id),
          live: true, channel, login: d.currentUser.login, game: stream.game ? stream.game.name : undefined,
          game_id: stream.game ? stream.game.id : undefined, hidden: false, location: 'channel', logged_in: true,
        } }];
        const body = `data=${encodeURIComponent(Buffer.from(JSON.stringify(ev)).toString('base64'))}`;
        await ses.fetch(w.spade, { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, body }).catch(() => {});
      }
    } catch (err) {
      if (err.noLogin) Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Twitch"' });
      else w.state.note = `não consegui conferir (${err.message})`;
    } finally {
      w.state.updatedAt = now();
    }
  };

  w.start = () => { tick(); w.timer = setInterval(tick, TWITCH_EVERY); };
  w.stop = () => { w.stopped = true; clearInterval(w.timer); };
  w.refresh = tick;
  // Preço dos prêmios (público): evita abrir a página só para descobrir que falta ponto.
  w.rewards = async () => {
    const token = await cookie(ses, 'auth-token', /twitch\.tv$/);
    if (!token) return [];
    const d = await gql(token, `query{channel(name:"${channel}"){communityPointsSettings{customRewards{title cost isEnabled isPaused isInStock}}}}`);
    const list = (d.channel && d.channel.communityPointsSettings && d.channel.communityPointsSettings.customRewards) || [];
    return list.map((r) => ({ name: r.title, cost: r.cost, ok: r.isEnabled && !r.isPaused && r.isInStock !== false }));
  };
  return w;
}

// ---------------------------------------------------------------------------
// Kick
// ---------------------------------------------------------------------------

function kickWatcher(key, partition, channel) {
  const w = {
    key, site: 'kick', partition, channel,
    state: { loggedIn: null, points: null, balance: null, live: null, connected: false, note: 'conferindo…', updatedAt: 0 },
    stopped: false, ws: null, timers: [], channelId: null, livestreamId: null, retry: null, pointsTimer: null, infoTimer: null,
    sent: { handshake: 0, watch: 0 },
  };
  const ses = getSession(partition);

  const headers = (bearer, extra = {}) => ({
    Accept: 'application/json', Authorization: `Bearer ${bearer}`, 'x-app-platform': 'web',
    Referer: 'https://kick.com/', Origin: 'https://kick.com', ...extra,
  });
  const bearer = () => cookie(ses, 'session_token', /kick\.com$/);

  const clearSocket = () => {
    for (const t of w.timers) clearInterval(t);
    w.timers = [];
    if (w.ws) { try { w.ws.onclose = null; w.ws.close(); } catch { /* ignora */ } }
    w.ws = null;
    w.state.connected = false;
  };

  const send = (o) => { if (w.ws && w.ws.readyState === 1) w.ws.send(JSON.stringify(o)); };
  const handshake = () => { send({ type: 'channel_handshake', data: { message: { channelId: String(w.channelId) } } }); w.sent.handshake++; };
  const watching = () => {
    if (!w.livestreamId) return;
    send({ type: 'user_event', data: { message: { name: 'tracking.user.watch.livestream', channel_id: w.channelId, livestream_id: w.livestreamId } } });
    w.sent.watch++;
  };

  const loadInfo = async (b) => {
    const r = await getJson(ses, `https://kick.com/api/v2/channels/${channel}`, { headers: headers(b) });
    if (!r.body || !r.body.id) throw new Error(`a Kick respondeu ${r.status}`);
    w.channelId = r.body.id;
    const ls = r.body.livestream;
    const on = !!(ls && ls.is_live !== false);
    const changed = on && ls.id !== w.livestreamId;
    w.livestreamId = on ? ls.id : null;
    w.state.live = on;
    if (changed) watching();
  };

  const connect = async () => {
    if (w.stopped) return;
    clearSocket();
    try {
      const b = await bearer();
      if (!b) { Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Kick"' }); return; }
      await loadInfo(b);
      const tk = await getJson(ses, 'https://websockets.kick.com/viewer/v1/token', { headers: headers(b, { 'X-CLIENT-TOKEN': KICK_CLIENT_TOKEN }) });
      if (tk.status === 401) { Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Kick"' }); return; }
      const token = tk.body && tk.body.data && tk.body.data.token;
      if (!token) throw new Error(`token: a Kick respondeu ${tk.status}`);
      const ws = new WebSocket(`wss://websockets.kick.com/viewer/v1/connect?token=${token}`, { headers: { Origin: 'https://kick.com', 'User-Agent': ses.getUserAgent() } });
      w.ws = ws;
      ws.onopen = () => {
        w.state.connected = true;
        watching();
        handshake();
        w.timers.push(setInterval(handshake, 15000));
        w.timers.push(setInterval(() => send({ type: 'ping' }), 30000));
        w.timers.push(setInterval(watching, 120000));
      };
      ws.onerror = () => {};
      ws.onclose = () => { w.state.connected = false; scheduleReconnect(); };
    } catch (err) {
      w.state.note = `não consegui conectar (${err.message})`;
      scheduleReconnect();
    }
  };

  const scheduleReconnect = () => {
    if (w.stopped || w.retry) return;
    w.retry = setTimeout(() => { w.retry = null; connect(); }, 20000);
  };

  const points = async () => {
    if (w.stopped) return;
    try {
      const b = await bearer();
      if (!b) { Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Kick"' }); return; }
      const r = await getJson(ses, `https://kick.com/api/v2/channels/${channel}/points`, { headers: headers(b, { Referer: `https://kick.com/${channel}` }) });
      if (r.status === 401) { Object.assign(w.state, { loggedIn: false, note: 'sem login: use "Entrar na Kick"' }); return; }
      const n = r.body && r.body.data && r.body.data.points;
      Object.assign(w.state, {
        loggedIn: true,
        points: typeof n === 'number',
        balance: typeof n === 'number' ? n : null,
        note: w.state.live === false ? 'a live não está no ar' : (w.state.connected ? '' : 'conectando…'),
      });
    } catch (err) {
      w.state.note = `não consegui ler o saldo (${err.message})`;
    } finally {
      w.state.updatedAt = now();
    }
  };

  w.start = () => {
    connect().then(points);
    w.pointsTimer = setInterval(points, KICK_POINTS_EVERY);
    w.infoTimer = setInterval(async () => { const b = await bearer(); if (b) loadInfo(b).catch(() => {}); }, KICK_INFO_EVERY);
  };
  w.stop = () => {
    w.stopped = true;
    clearTimeout(w.retry);
    clearInterval(w.pointsTimer);
    clearInterval(w.infoTimer);
    clearSocket();
  };
  w.refresh = points;
  // Prêmios do canal (lista pública da Kick): preço e se está pausado, sem abrir página.
  w.rewards = async () => {
    const r = await getJson(ses, `https://kick.com/api/v2/channels/${channel}/rewards`, { headers: { Accept: 'application/json', Referer: `https://kick.com/${channel}` } });
    const list = (r.body && Array.isArray(r.body.data)) ? r.body.data : [];
    return list.map((x) => ({ name: x.title, cost: x.cost, ok: !!x.is_enabled && !x.is_paused && !x.is_user_input_required }));
  };
  return w;
}

// ---------------------------------------------------------------------------
// Controle
// ---------------------------------------------------------------------------

function init(sessionGetter) { getSession = sessionGetter; }

// Recebe a lista de lives que devem estar rodando; liga as novas e desliga as que saíram.
function sync(list) {
  const want = new Map();
  for (const it of list || []) {
    if (!it || typeof it.key !== 'string' || !/^(twitch|kick)$/.test(it.site)) continue;
    if (typeof it.partition !== 'string' || !it.partition.startsWith('persist:')) continue;
    if (!/^[a-z0-9_-]{2,40}$/.test(it.channel || '')) continue;
    want.set(it.key, it);
  }
  for (const [key, w] of watchers) {
    const it = want.get(key);
    if (!it || it.partition !== w.partition) { w.stop(); watchers.delete(key); }
  }
  for (const [key, it] of want) {
    if (watchers.has(key)) continue;
    const w = (it.site === 'twitch' ? twitchWatcher : kickWatcher)(key, it.partition, it.channel);
    watchers.set(key, w);
    w.start();
  }
  return watchers.size;
}

function states() {
  const out = {};
  for (const [key, w] of watchers) out[key] = { ...w.state };
  return out;
}

async function refresh(key) {
  const w = watchers.get(key);
  if (!w) return null;
  await w.refresh();
  return { ...w.state };
}

async function rewards(key) {
  const w = watchers.get(key);
  return w ? w.rewards().catch(() => []) : [];
}

function stopAll() { for (const w of watchers.values()) w.stop(); watchers.clear(); }

module.exports = { init, sync, states, refresh, rewards, stopAll, sleep };
