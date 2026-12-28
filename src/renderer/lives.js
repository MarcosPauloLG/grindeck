'use strict';

/* global cfg, api, $, gameById, accountsOf, save, toast, ICONS, canaisDe, canaisParaConferir, vinculoFalta, dividirVagas, vagaDividida, vagaFora, abrirVagas, salvarVagas,
   abrirLivesJogo, salvarLivesJogo, startLivesJogo */

// ---------------------------------------------------------------------------
// Lives da Twitch e da Kick
//
// Para cada conta com lives ligadas, assiste (no modo leve, sem vídeo) os
// primeiros canais da lista do jogo que estiverem ao vivo. Quando uma live
// acaba, passa para o próximo da lista. Pega o baú da Twitch e resgata o prêmio
// escolhido quando há pontos suficientes. Tudo com o login da própria conta.
// ---------------------------------------------------------------------------

const SITES = ['twitch', 'kick'];
const SITE_NAME = { twitch: 'Twitch', kick: 'Kick' };
const STATUS_EVERY = 2 * 60 * 1000; // quem está ao vivo
const RETRY_AFTER_FAIL = 30 * 60 * 1000; // resgate que deu erro

const liveViews = new Map(); // `${panelId}|${site}|${canal}` -> live aberta
let liveStatus = { twitch: {}, kick: {} };
let livesShownFor = null;
let refreshing = false;
const redeemLocks = new Set();
const recentLog = [];

// ---------------------------------------------------------------------------
// Dados
// ---------------------------------------------------------------------------

function normChannel(s) {
  return String(s || '').trim().toLowerCase()
    .replace(/^https?:\/\/(www\.)?(twitch\.tv|kick\.com|player\.kick\.com)\//, '')
    .replace(/[/?#].*$/, '')
    .replace(/^@/, '')
    .replace(/[^a-z0-9_-]/g, '');
}

function cleanList(list) {
  const arr = Array.isArray(list) ? list : String(list || '').split(/[\s,;]+/);
  return [...new Set(arr.map(normChannel).filter((c) => c.length >= 2))].slice(0, 50);
}

function sanitizeChannels(obj) {
  const o = obj || {};
  return { twitch: cleanList(o.twitch), kick: cleanList(o.kick) };
}

function sanitizeLives(l) {
  const o = l || {};
  const num = (v, d) => {
    const x = parseInt(v, 10);
    return Number.isFinite(x) ? Math.min(Math.max(x, 0), 5) : d;
  };
  return {
    on: !!o.on,
    twitch: num(o.twitch, 2),
    kick: num(o.kick, 2),
    chest: o.chest !== false,
    rewardTwitch: String(o.rewardTwitch || '').slice(0, 200),
    rewardKick: String(o.rewardKick || '').slice(0, 200),
    loginFrom: typeof o.loginFrom === 'string' ? o.loginFrom.slice(0, 64) : '',
    lastRedeem: { twitch: Number((o.lastRedeem || {}).twitch) || 0, kick: Number((o.lastRedeem || {}).kick) || 0 },
  };
}

// Opções gerais das lives (valem para todas as contas; ficam em cfg.settings.livesOpc).
const LIVES_OPC = [
  { id: 'farm', nome: 'Farmar pontos', desc: 'Assiste as lives das contas com lives ligadas e junta os pontos' },
  { id: 'bau', nome: 'Pegar baú sozinho', desc: 'Clica no baú de pontos da Twitch quando ele aparece e resgata o baú diário da Kick' },
  { id: 'leve', nome: 'Lives em modo leve', desc: 'Assiste sem vídeo (mais leve que 160p); sempre ligado', fixo: true },
  { id: 'simult', nome: 'Lives ao mesmo tempo', desc: 'Desligado: só 1 live por site em cada conta' },
  { id: 'vagas', nome: 'Dividir as vagas da Twitch e da Kick', desc: 'Mesmo login em vários jogos: o XP do PokeIdle vem sempre primeiro nos dois sites' },
  { id: 'bonus', nome: 'Resgatar bônus do jogo', desc: 'Troca os pontos pelo prêmio escolhido em cada conta' },
];
function livesOpc() {
  const o = (cfg && cfg.settings && cfg.settings.livesOpc) || {};
  return { farm: o.farm !== false, bau: o.bau !== false, leve: true, simult: o.simult !== false, vagas: o.vagas !== false, bonus: o.bonus !== false };
}
function livesOpcMudar(id, on) {
  if (!LIVES_OPC.some((x) => x.id === id && !x.fixo)) return;
  cfg.settings.livesOpc = { ...livesOpc(), [id]: !!on };
  save();
  const x = LIVES_OPC.find((y) => y.id === id);
  toast(`${x.nome}: ${on ? 'ligado' : 'desligado'}`);
  refreshLives().catch(() => {});
  if (typeof renderInicio === 'function') renderInicio();
}

// Login da Twitch/Kick: o da própria conta ou o de outra conta escolhida
// (quem usa o mesmo e-mail em vários jogos entra uma vez só).
function loginSource(p) {
  let cur = p;
  for (let i = 0; i < 5; i++) {
    const from = cur.lives && cur.lives.loginFrom;
    const next = from && from !== cur.id ? cfg.panels.find((x) => x.id === from) : null;
    if (!next || next === p) break;
    cur = next;
  }
  return cur;
}
const livesPartition = (p) => loginSource(p).partition;
const accountLabel = (p) => { const g = gameById(p.gameId); return g ? `${g.name} · ${p.name}` : p.name; };

// Bônus de cada jogo (nomes como aparecem nas recompensas da Twitch e da Kick; 1h por resgate,
// menos no Naruto, que dá 5h). O primeiro de cada lista é o preferido (XP).
// O Farm Ricochet não entra aqui: lá a pessoa escolhe o boost (livesjogo.js).
const BONUS_1H = {
  pokeafk: ['pokeAFK +10% XP · 1h', 'pokeAFK +10% Drop · 1h', 'pokeAFK +10% Captura · 1h'],
  pokeidle: ['Bônus +15% XP PokeIdle', 'Bônus de +15% Shiny Boost', 'Bônus de +15% Capture Boost'],
  narutoidle: ['Naruto Idle: +10% de XP por 5 h', 'Naruto Idle: +10% de Selamento por 5 h', 'Naruto Idle: +10% de Desperto por 5 h'],
};
const bonusListOf = (g) => (g && (BONUS_1H[g.id] || BONUS_1H[Object.keys(BONUS_1H).find((k) => (g.url || '').includes(k))])) || [];

// Escolha da recompensa pelo nome, usada dentro da página da live.
// Nome igual vale primeiro; "contém" só vale se a sobra não for outra duração
// ("Bônus +15% XP PokeIdle" não pode pegar "Bônus +15% XP PokeIdle (5h)").
// Pontuação não conta: "XP - 1h" é o mesmo que "XP · 1h".
const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%+]+/g, ' ').trim();
// Canal sem o de 1h (alguns só têm de 3h para cima): pega o mesmo bônus na menor
// duração que o canal tiver, antes de passar para o próximo bônus da lista.
const pickReward = (cards, titles) => {
  const semHora = (s) => norm(s).replace(/\b\d+ ?h\b/g, ' ').replace(/\s+/g, ' ').trim();
  const horas = (s) => { const m = norm(s).match(/\b(\d+) ?h\b/); return m ? Number(m[1]) : 1; };
  for (const t of titles) {
    const nt = norm(t); if (!nt) continue;
    let c = cards.find((x) => norm(x.name) === nt);
    if (!c) c = cards.find((x) => { const nn = norm(x.name); return nn.includes(nt) && !/\b\d+ ?h\b/.test(nn.replace(nt, ' ')); });
    if (!c) {
      const bt = semHora(t);
      c = cards.filter((x) => bt && semHora(x.name) === bt).sort((a, b) => horas(a.name) - horas(b.name))[0];
    }
    if (c) return { c, t };
  }
  return null;
};
// As mesmas funções, para rodar dentro da página da live.
const MATCH_SRC = `
  const norm = ${norm.toString()};
  const pickReward = ${pickReward.toString()};`;

const titlesOf = (text) => String(text || '').split('|').map((s) => s.trim()).filter(Boolean);
const liveKey = (panelId, site, channel) => `${panelId}|${site}|${channel}`;
const liveUrl = (site, channel) => (site === 'twitch' ? `https://www.twitch.tv/${channel}` : `https://kick.com/${channel}`);

// Roda um script na live sem nunca ficar preso esperando a página.
function runIn(lv, code, ms = 20000) {
  if (!lv.ready || lv.wcId == null) return Promise.reject(new Error('a live ainda está abrindo'));
  return Promise.race([
    api.livesExec(lv.wcId, code),
    new Promise((_, rej) => setTimeout(() => rej(new Error('a página não respondeu')), ms)),
  ]);
}

function log(line) {
  const stamp = new Date().toLocaleTimeString('pt-BR');
  recentLog.unshift(`${stamp}  ${line}`);
  recentLog.length = Math.min(recentLog.length, 300);
  api.livesLog(line);
  if (typeof aviso === 'function') aviso('lives', line, false, /RESGATOU|pegou o baú/.test(line));
}

function parsePoints(text) {
  if (!text) return null;
  let s = String(text).toLowerCase().replace(/\s/g, '');
  const m = s.match(/[\d.,]+(mil|mi|k|m)?/);
  if (!m) return null;
  s = m[0];
  let mult = 1;
  if (/mil$|k$/.test(s)) { mult = 1000; s = s.replace(/mil$|k$/, ''); } else if (/mi$|m$/.test(s)) { mult = 1e6; s = s.replace(/mi$|m$/, ''); }
  // "1,2 mil" / "1.2K" têm decimal; "1.250" / "1,250" são milhar
  s = mult > 1 ? s.replace(',', '.') : s.replace(/[.,]/g, '');
  const n = parseFloat(s);
  return Number.isFinite(n) ? Math.round(n * mult) : null;
}

// ---------------------------------------------------------------------------
// Scripts que rodam dentro da página da live
// ---------------------------------------------------------------------------

// Estado da live na Twitch: login, vídeo rodando, saldo e baú.
const TWITCH_STATE = (claimChest) => `(() => {
  const out = { loggedIn: document.querySelector('[data-a-target="login-button"]') ? false : (document.querySelector('[data-a-target="user-menu-toggle"]') ? true : null), points: false, claimed: false, balanceText: '', playing: false };
  for (const sel of ['[data-a-target="content-classification-gate-overlay-start-watching-button"]', '[data-a-target="player-overlay-mature-accept"]']) {
    const b = document.querySelector(sel); if (b) b.click();
  }
  const v = document.querySelector('video');
  if (v) { v.muted = true; if (v.paused) v.play().catch(() => {}); out.playing = !v.paused; }
  const s = document.querySelector('[data-test-selector="community-points-summary"]');
  if (s) {
    out.points = true;
    if (${claimChest ? 'true' : 'false'}) {
      const icon = s.querySelector('.claimable-bonus__icon');
      const btn = icon ? icon.closest('button')
        : [...s.querySelectorAll('button')].find((b) => /b[ôo]nus|claim/i.test(b.getAttribute('aria-label') || ''));
      if (btn) { btn.click(); out.claimed = true; }
    }
    const bal = s.querySelector('[data-test-selector="copo-balance-string"], [data-test-selector="balance-string"]');
    out.balanceText = bal && out.loggedIn !== false ? bal.textContent.trim() : '';
  }
  return out;
})()`;

// Resgata o primeiro prêmio da lista que estiver disponível.
// Na janela "Power-ups e recompensas" cada cartão tem o nome e um botão com o preço.
// dry = true só procura e confere o preço, sem clicar.
const TWITCH_REDEEM = (titles, dry, known) => `(async (titles, dry, known) => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, t = 6000) => { const end = Date.now() + t; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(200); } return null; };
${MATCH_SRC}
  const num = (s) => { const t = String(s || '').trim().toLowerCase(); const m = t.match(/^([\\d.,]+)\\s*(mil|k)?$/); if (!m) return null; return m[2] ? Math.round(parseFloat(m[1].replace(',', '.')) * 1000) : Number(m[1].replace(/[.,]/g, '')); };
  const summary = document.querySelector('[data-test-selector="community-points-summary"]');
  if (!summary) return { ok: false, reason: 'canal sem pontos do canal (ou sem login)' };
  const balEl = summary.querySelector('[data-test-selector="copo-balance-string"]');
  // Saldo: o da API (o app já sabe); a página às vezes mostra 0 antes de carregar.
  const domBalance = balEl ? num(balEl.textContent.trim()) : null;
  const balance = typeof known === "number" ? known : domBalance;
  const opener = [...summary.querySelectorAll('button')].find((b) => !b.querySelector('.claimable-bonus__icon') && !/b[ôo]nus|claim/i.test(b.getAttribute('aria-label') || '')) || summary.querySelector('button');
  const tabSel = '[data-a-target="reward-filter-rewards"]';
  const popup = () => { const t = document.querySelector(tabSel); if (!t) return null; let e = t; for (let i = 0; i < 10 && e; i++, e = e.parentElement) if (e.querySelector('button[aria-label="Fechar"], button[aria-label="Close"]')) return e; return null; };
  const close = () => { const d = [...document.querySelectorAll('[role="dialog"]')].find((e) => e.getBoundingClientRect().width > 0); const p = popup() || d; const x = p && p.querySelector('button[aria-label="Fechar"], button[aria-label="Close"]'); if (x) x.click(); };
  // Contas que nunca abriram os pontos veem antes uma tela de boas-vindas
  // ("Power-ups e recompensas ... Comece agora mesmo!"): passa por ela.
  const intro = () => [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.getBoundingClientRect().width > 0 && /comece|come[çc]ar|get started|let.s go|empezar/i.test(b.innerText || ''));
  if (!popup()) opener.click();
  let box = await waitFor(() => popup() || intro());
  if (box && !popup()) { box.click(); box = await waitFor(popup); }
  if (!box) return { ok: false, reason: 'a janela de recompensas não abriu' };
  document.querySelector(tabSel).click();
  await sleep(1200);
  const cards = [...box.querySelectorAll('button')].filter((b) => num((b.innerText || '').trim()) != null && !b.closest('[data-test-selector="community-points-summary"]'))
    .map((b) => { const card = b.parentElement; const img = card.querySelector('img'); const cost = num(b.innerText.trim()); return { b, cost, name: ((img && img.alt) || card.innerText.replace(b.innerText, '')).replace(/\\s+/g, ' ').trim() }; });
  const found = pickReward(cards, titles);
  const pick = found && found.c; const title = found && found.t;
  if (!pick) { const seen = cards.map((c) => c.name + ' (' + c.cost + ')').slice(0, 25); close(); return { ok: false, reason: 'prêmio não encontrado', seen }; }
  const info = { title, name: pick.name, cost: pick.cost, balance };
  if (pick.b.disabled || pick.b.getAttribute('aria-disabled') === 'true') { close(); return { ok: false, reason: 'prêmio pausado ou em espera', wait: true, ...info }; }
  if (balance != null && pick.cost > balance) { close(); return { ok: false, reason: 'pontos insuficientes (' + balance + ' de ' + pick.cost + ')', wait: true, ...info }; }
  if (dry) { close(); return { ok: false, dry: true, reason: 'ensaio: encontrado e dá para pagar', wait: true, ...info }; }
  // Ao clicar no cartão abre uma janelinha (role=dialog) com o nome do bônus;
  // o botão de confirmar mostra o preço ("300", ou "300 Saldo necessário" se faltar ponto).
  pick.b.click();
  const dlg = await waitFor(() => [...document.querySelectorAll('[role="dialog"]')].find((d) => d.getBoundingClientRect().width > 0 && norm(d.innerText).includes(norm(pick.name))), 6000);
  if (!dlg) { close(); return { ok: false, reason: 'a tela de confirmar não abriu', ...info }; }
  if (dlg.querySelector('textarea, input[type="text"]')) { close(); return { ok: false, reason: 'esse prêmio pede um texto; escolha outro', ...info }; }
  const lead = (s) => num(String(s || '').trim().split(/\\s+/)[0]);
  const isConfirm = (b) => b.getBoundingClientRect().width > 0 && !b.getAttribute('aria-label') && (lead(b.innerText) === pick.cost || /^(resgatar|redeem)/i.test((b.innerText || '').trim()));
  const confirm = await waitFor(() => [...dlg.querySelectorAll('button')].find(isConfirm), 5000);
  if (!confirm) { const seen = [...dlg.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim()).filter(Boolean).slice(0, 15); close(); return { ok: false, reason: 'o botão de confirmar não apareceu', seen, ...info }; }
  if (confirm.disabled || confirm.getAttribute('aria-disabled') === 'true' || /saldo necess|insuficiente|not enough/i.test(confirm.innerText || '')) { close(); return { ok: false, reason: 'confirmação bloqueada (pontos ou espera)', wait: true, ...info }; }
  const label = (confirm.innerText || '').trim();
  confirm.click();
  await sleep(2500);
  const after = norm((popup() || document.body).innerText).slice(0, 3000);
  const balAfter = balEl ? num(balEl.textContent.trim()) : null;
  close();
  return { ok: true, label, confirmed: /resgatad|redeemed|sucesso|aproveite|enjoy/.test(after) || (balance != null && balAfter != null && balAfter < balance), balAfter, ...info };
})(${JSON.stringify(titles)}, ${dry ? 'true' : 'false'}, ${typeof known === 'number' ? known : 'null'})`;

// Kick: o saldo fica no botão "channel-points-button" (embaixo do chat). Ele abre
// o painel "Pontos do canal": cada recompensa é um botão com o preço e um <p title="nome">.
// Ao lado existe o botão de KICKs (moeda paga): nunca é tocado.
const KICK_FIND = `
  const kNum = (s) => { const t = String(s || '').trim().toLowerCase(); const m = t.match(/^([\\d.,]+)\\s*(mil|k)?$/); if (!m) return null; return m[2] ? Math.round(parseFloat(m[1].replace(',', '.')) * 1000) : Number(m[1].replace(/[.,]/g, '')); };
  const kLogged = () => (document.querySelector('[data-testid="login"]') ? false : (document.querySelector('video') ? true : null));
  const kPointsBtn = () => document.querySelector('[data-testid="channel-points-button"]');`;

const KICK_STATE = () => `(() => { ${KICK_FIND}
  const v = document.querySelector('video');
  if (v) { v.muted = true; if (v.paused) v.play().catch(() => {}); }
  const b = kPointsBtn();
  return { playing: !!v && !v.paused, loggedIn: kLogged(), points: !!b, balanceText: b ? b.innerText.trim() : '' };
})()`;

const KICK_REDEEM = (titles, dry) => `(async (titles, dry) => { ${KICK_FIND} ${MATCH_SRC}
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, t = 6000) => { const end = Date.now() + t; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(200); } return null; };
  // Medido: o botão de pontos aparece de 6 a 32 s depois de abrir a live; espera até 45 s.
  const opener = await waitFor(kPointsBtn, 45000);
  if (!opener) return { ok: false, reason: 'canal sem pontos do canal (ou sem login)' };
  const balance = kNum(opener.innerText);
  // Raiz do painel aberto (lista "Pontos do canal" ou a tela "Resgate sua recompensa")
  const root = (rx) => { const h = [...document.querySelectorAll('h1,h2,h3,h4')].find((e) => rx.test(e.textContent.trim()) && e.getBoundingClientRect().width > 0); if (!h) return null; let e = h; for (let i = 0; i < 6 && e.parentElement; i++) { e = e.parentElement; if (e.querySelectorAll('button').length >= 2) return e; } return e; };
  const listRoot = () => root(/^(pontos do canal|channel points)$/i);
  const isOpen = () => opener.getAttribute('data-state') === 'open' || !!listRoot();
  const close = () => { if (isOpen()) opener.click(); };
  // Medido: os cartões chegam 1 a 3 s depois do clique, mas com a página ainda montando o
  // clique pode ser ignorado. Então espera abrir: clica, confere a cada 4 s e clica de novo
  // se continuar fechado, por até 70 s.
  let box = null;
  const until = Date.now() + 70000;
  while (!box && Date.now() < until) {
    const b = kPointsBtn();
    if (b && b.getAttribute('data-state') !== 'open' && !listRoot()) b.click();
    box = await waitFor(() => { const r = listRoot(); return r && r.querySelector('button p[title]') ? r : null; }, 4000);
  }
  if (!box) { close(); return { ok: false, reason: 'o painel de pontos não abriu' }; }
  const cards = [...box.querySelectorAll('button')].filter((b) => b.querySelector('p[title]')).map((b) => {
    const costEl = [...b.querySelectorAll('*')].find((x) => x.childElementCount === 0 && kNum(x.textContent) != null);
    return { el: b, name: b.querySelector('p[title]').getAttribute('title'), cost: costEl ? kNum(costEl.textContent) : null, disabled: b.disabled || b.getAttribute('aria-disabled') === 'true' };
  });
  const found = pickReward(cards, titles);
  if (!found) { const seen = cards.map((x) => x.name + ' (' + x.cost + ')').slice(0, 25); close(); return { ok: false, reason: 'prêmio não encontrado', seen }; }
  const pick = found.c;
  const info = { title: found.t, name: pick.name, cost: pick.cost, balance };
  if (pick.disabled) { close(); return { ok: false, reason: 'prêmio pausado ou em espera', wait: true, ...info }; }
  if (balance != null && pick.cost != null && pick.cost > balance) { close(); return { ok: false, reason: 'pontos insuficientes (' + balance + ' de ' + pick.cost + ')', wait: true, ...info }; }
  if (dry) { close(); return { ok: false, dry: true, reason: 'ensaio: encontrado e dá para pagar', wait: true, ...info }; }
  // Ao clicar no cartão aparece o nome do bônus (h4 title="nome") e o botão "Resgatar".
  pick.el.click();
  const okBtn = (b) => b.getBoundingClientRect().width > 0 && !/kick/i.test(b.innerText || '') && !/gift|kick/i.test(b.getAttribute('data-testid') || '') && /^(resgatar|redeem)$/i.test((b.innerText || '').trim());
  const confirmRoot = await waitFor(() => {
    const h = [...document.querySelectorAll('h1,h2,h3,h4,h5')].find((e) => e.getAttribute('title') === pick.name && e.getBoundingClientRect().width > 0 && !e.closest('button'));
    if (!h) return null;
    let e = h; for (let i = 0; i < 8 && e.parentElement; i++) { e = e.parentElement; if ([...e.querySelectorAll('button')].some(okBtn)) return e; }
    return null;
  }, 6000);
  if (!confirmRoot) { close(); return { ok: false, reason: 'a tela de confirmar não abriu', ...info }; }
  if (confirmRoot.querySelector('textarea, input[type="text"]')) { close(); return { ok: false, reason: 'esse prêmio pede um texto; escolha outro', ...info }; }
  const confirm = await waitFor(() => [...confirmRoot.querySelectorAll('button')].find(okBtn), 4000);
  if (!confirm) { const seen = [...confirmRoot.querySelectorAll('button')].map((b) => (b.innerText || b.getAttribute('aria-label') || '').trim()).filter(Boolean).slice(0, 15); close(); return { ok: false, reason: 'o botão de confirmar não apareceu', seen, ...info }; }
  if (confirm.disabled || confirm.getAttribute('aria-disabled') === 'true') { close(); return { ok: false, reason: 'confirmação bloqueada (pontos ou espera)', wait: true, ...info }; }
  const label = (confirm.innerText || '').trim();
  confirm.click();
  await sleep(3000);
  const balAfter = kNum(opener.innerText);
  const after = norm(document.body.innerText).slice(0, 20000);
  close();
  return { ok: true, label, confirmed: (balance != null && balAfter != null && balAfter < balance) || /resgatad|redeemed|sucesso/.test(after), balAfter, ...info };
})(${JSON.stringify(titles)}, ${dry ? 'true' : 'false'})`;

// Kick, jeito principal: o mesmo pedido que o botão "Resgatar" do site faz
// (POST /api/v2/channels/<canal>/rewards/<id>/redeem), feito de dentro da página da live
// com o login da conta. Não depende do painel abrir. Sem o login na página (noToken),
// o app usa o jeito antigo, clicando no painel.
const KICK_REDEEM_API = (titles, dry) => `(async (titles, dry) => { ${KICK_FIND} ${MATCH_SRC}
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const waitFor = async (fn, t = 6000) => { const end = Date.now() + t; while (Date.now() < end) { const v = fn(); if (v) return v; await sleep(200); } return null; };
  const ck = (n) => { const c = document.cookie.split('; ').find((x) => x.startsWith(n + '=')); return c ? decodeURIComponent(c.slice(n.length + 1)) : null; };
  // Espera a página montar (o botão de pontos só aparece com login e a live carregada).
  await waitFor(kPointsBtn, 45000);
  const token = ck('session_token');
  if (!token) return { ok: false, noToken: true, reason: 'sem o login na página' };
  const slug = location.pathname.split('/').filter(Boolean)[0];
  const H = { Accept: 'application/json', 'x-app-platform': 'web', Authorization: 'Bearer ' + token };
  const get = async (u) => { const r = await fetch(u, { headers: H, credentials: 'include' }); let b = null; try { b = await r.json(); } catch (e) { b = null; } return { status: r.status, body: b }; };
  const points = async () => { const r = await get('/api/v2/channels/' + slug + '/points').catch(() => ({})); const n = r.body && r.body.data && r.body.data.points; return typeof n === 'number' ? n : null; };
  const rw = await get('/api/v2/channels/' + slug + '/rewards').catch((e) => ({ status: 0, err: e.message }));
  if (rw.status === 401) return { ok: false, reason: 'sem login na Kick: entre de novo pela conta' };
  const list = rw.body && Array.isArray(rw.body.data) ? rw.body.data : null;
  if (!list) return { ok: false, noToken: true, reason: 'não consegui ler os prêmios (a Kick respondeu ' + rw.status + ')' };
  const cards = list.map((x) => ({ id: x.id, name: x.title, cost: x.cost, disabled: !x.is_enabled || x.is_paused, input: !!x.is_user_input_required }));
  const found = pickReward(cards, titles);
  if (!found) return { ok: false, reason: 'prêmio não encontrado', seen: cards.map((x) => x.name + ' (' + x.cost + ')').slice(0, 25) };
  const pick = found.c;
  const balance = await points();
  const info = { title: found.t, name: pick.name, cost: pick.cost, balance };
  if (pick.disabled) return { ok: false, reason: 'prêmio pausado ou em espera', wait: true, ...info };
  if (pick.input) return { ok: false, reason: 'esse prêmio pede um texto; escolha outro', ...info };
  if (balance != null && pick.cost != null && pick.cost > balance) return { ok: false, reason: 'pontos insuficientes (' + balance + ' de ' + pick.cost + ')', wait: true, ...info };
  if (dry) return { ok: false, dry: true, reason: 'ensaio: encontrado e dá para pagar', wait: true, ...info };
  // Código do pedido no formato que o site usa (ULID): 10 letras do horário + 16 aleatórias.
  const AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
  let tid = ''; let t = Date.now(); for (let i = 0; i < 10; i++) { tid = AB[t % 32] + tid; t = Math.floor(t / 32); }
  const rnd = crypto.getRandomValues(new Uint8Array(16)); for (const b of rnd) tid += AB[b % 32];
  const r = await fetch('/api/v2/channels/' + slug + '/rewards/' + pick.id + '/redeem', {
    method: 'POST', credentials: 'include', headers: { ...H, 'Content-Type': 'application/json' }, body: JSON.stringify({ transaction_id: tid, message: '' }),
  }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
  const txt = String(await r.text().catch(() => '')).slice(0, 200);
  if (!r.ok) {
    if (r.status === 401) return { ok: false, reason: 'sem login na Kick: entre de novo pela conta', ...info };
    if (r.status === 400 || r.status === 422) return { ok: false, reason: 'a Kick não deixou resgatar agora (prêmio pausado ou em espera)', wait: true, ...info };
    return { ok: false, noToken: r.status === 0 || r.status === 403, reason: 'a Kick respondeu ' + r.status + (txt ? ': ' + txt : ''), ...info };
  }
  await sleep(1500);
  const balAfter = await points();
  return { ok: true, label: 'Resgatar', confirmed: true, balAfter, ...info };
})(${JSON.stringify(titles)}, ${dry ? 'true' : 'false'})`;

// ---------------------------------------------------------------------------
// Lives leves
//
// Assistir não abre página nenhuma: o processo principal (src/lite.js) mantém
// a presença de espectador com o login da conta e lê saldo e baú pela API.
// Só quando há algo a fazer (pegar o baú da Twitch ou resgatar um prêmio) o
// app abre a página escondida, faz e fecha. No máximo PAGES_AT_ONCE ao mesmo tempo.
// ---------------------------------------------------------------------------

const PAGES_AT_ONCE = 2;
const STATE_EVERY = 60 * 1000;
const REWARDS_EVERY = 30 * 60 * 1000;
const pageQueue = [];
// Preço de cada prêmio por canal (o mesmo para todas as contas), guardado entre aberturas
// para não abrir página só para descobrir o preço.
const COSTS_KEY = 'multiidle.rewardCosts';
let rewardCosts = {};
try { rewardCosts = JSON.parse(localStorage.getItem(COSTS_KEY) || '{}') || {}; } catch { rewardCosts = {}; }
const costKey = (lv, title) => `${lv.site}|${lv.channel}|${norm(title)}`;
const knownCost = (lv, titles) => { for (const t of titles) { const c = rewardCosts[costKey(lv, t)]; if (c) return c; } return 0; };
function rememberCost(lv, title, cost) {
  if (!title || !cost) return;
  rewardCosts[costKey(lv, title)] = cost;
  try { localStorage.setItem(COSTS_KEY, JSON.stringify(rewardCosts)); } catch { /* ignora */ }
}
const discovering = new Set(); // canal cujo preço uma conta está descobrindo agora
let pagesOpen = 0;

// Página usada em cada ação: na Twitch o chat popout (leve, tem os pontos e o baú);
// na Kick a página da live (os prêmios só aparecem nela).
const actionUrl = (site, channel) => (site === 'twitch' ? `https://www.twitch.tv/popout/${channel}/chat?popout=` : `https://kick.com/${channel}`);

function openLive(p, site, channel) {
  const key = liveKey(p.id, site, channel);
  const el = document.createElement('div');
  el.className = 'live';
  el.dataset.panel = p.id;
  el.innerHTML = `<div class="live-cap"><span class="site ${site}">${SITE_NAME[site]}</span><b class="ch"></b><span class="info"></span></div><div class="lite-note">Assistindo no modo leve (sem vídeo). A página só abre para pegar o baú ou resgatar.</div>`;
  $('.ch', el).textContent = channel;
  $('#lives-body').appendChild(el);

  const lv = {
    key, p, site, channel, el, wv: null, partition: livesPartition(p),
    ready: false, wcId: null, busy: false,
    loggedIn: null, points: null, balance: null, balanceText: '', claimId: null,
    lastChest: 0, note: 'conectando…', blockedUntil: 0, cost: 0, rewardsAt: 0, premios: null, espera: 0,
  };
  liveViews.set(key, lv);
  log(`${p.name}: começou a assistir ${channel} (${SITE_NAME[site]}, modo leve)`);
  applyShownFilter();
  renderLive(lv);
  return lv;
}

function closeLive(lv, why) {
  if (lv.wv) lv.wv.remove();
  lv.el.remove();
  liveViews.delete(lv.key);
  if (why) log(`${lv.p.name}: parou de assistir ${lv.channel} (${SITE_NAME[lv.site]}): ${why}`);
}

function closeLivesFor(panelId) {
  for (const lv of [...liveViews.values()]) if (lv.p.id === panelId) closeLive(lv, 'conta removida');
  syncLite();
  renderLivesUi();
}

function syncLite() {
  return api.liteSync([...liveViews.values()].map((lv) => ({ key: lv.key, partition: lv.partition, site: lv.site, channel: lv.channel }))).catch(() => {});
}

// Abre a página da live escondida, roda fn e fecha. Espera vaga se já houver páginas abertas.
function withPage(lv, fn) {
  return new Promise((resolve, reject) => {
    pageQueue.push({ lv, fn, resolve, reject });
    pumpPages();
  });
}

function pumpPages() {
  while (pagesOpen < PAGES_AT_ONCE && pageQueue.length) {
    const job = pageQueue.shift();
    if (!liveViews.has(job.lv.key)) { job.reject(new Error('a live foi fechada')); continue; }
    pagesOpen++;
    runPage(job).finally(() => { pagesOpen--; pumpPages(); });
  }
}

async function runPage({ lv, fn, resolve, reject }) {
  const wv = document.createElement('webview');
  wv.setAttribute('partition', lv.partition);
  wv.setAttribute('src', actionUrl(lv.site, lv.channel));
  lv.wv = wv;
  lv.el.classList.add('open');
  lv.el.appendChild(wv);
  try {
    await new Promise((res, rej) => {
      const t = setTimeout(() => rej(new Error('a página não abriu')), 60000);
      wv.addEventListener('dom-ready', () => { clearTimeout(t); res(); }, { once: true });
      wv.addEventListener('render-process-gone', () => { clearTimeout(t); rej(new Error('a página travou')); }, { once: true });
    });
    wv.setAudioMuted(true);
    lv.wcId = wv.getWebContentsId();
    lv.ready = true;
    resolve(await fn());
  } catch (err) {
    reject(err);
  } finally {
    lv.ready = false;
    lv.wcId = null;
    lv.wv = null;
    wv.remove();
    lv.el.classList.remove('open');
  }
}

// Espera a parte dos pontos aparecer na página (o chat da Twitch monta em alguns segundos).
async function waitTwitchPoints(lv) {
  const end = Date.now() + 45000;
  while (Date.now() < end) {
    const ok = await runIn(lv, '!!document.querySelector(\'[data-test-selector="community-points-summary"]\')', 5000).catch(() => false);
    if (ok) return true;
    await new Promise((r) => setTimeout(r, 1500));
  }
  return false;
}

async function refreshLives() {
  if (refreshing || !cfg) return;
  refreshing = true;
  try {
    const opc = livesOpc();
    const limite = (p, site) => (opc.simult ? p.lives[site] : Math.min(p.lives[site], 1));
    const want = { twitch: new Set(), kick: new Set() };
    for (const p of cfg.panels) {
      const g = gameById(p.gameId);
      if (!opc.farm || !p.lives || !p.lives.on || !g) continue;
      for (const site of SITES) if (p.lives[site] > 0) g.liveChannels[site].forEach((c) => want[site].add(c));
    }
    // Depois dos canais escritos, os da lista do próprio jogo (livesjogo.js).
    for (const p of cfg.panels) {
      const g = gameById(p.gameId);
      if (!opc.farm || !p.lives || !p.lives.on || !g) continue;
      for (const site of SITES) if (p.lives[site] > 0) canaisParaConferir(g, site).forEach((c) => want[site].add(c));
    }
    if (want.twitch.size || want.kick.size) {
      const st = await api.livesStatus({ twitch: [...want.twitch], kick: [...want.kick] }).catch(() => null);
      if (st) liveStatus = st;
    }

    const keep = new Set();
    const noSite = { twitch: [], kick: [] };
    for (const p of cfg.panels) {
      const g = gameById(p.gameId);
      if (!opc.farm || !p.lives || !p.lives.on || !g) continue;
      for (const site of SITES) {
        const isOn = (c) => liveStatus[site][c] === true
          || (liveStatus[site][c] == null && liveViews.has(liveKey(p.id, site, c))); // sem resposta: mantém
        const vivos = canaisDe(g, site).filter(isOn);
        noSite[site].push({ p, canais: vivos, max: limite(p, site) });
      }
    }
    // A Twitch e a Kick só dão pontos em 2 lives por login: escolhe de quais jogos (vagas.js).
    for (const site of SITES) for (const [id, canais] of dividirVagas(noSite[site], opc.vagas, site)) canais.forEach((c) => keep.add(liveKey(id, site, c)));
    for (const lv of [...liveViews.values()]) {
      if (!keep.has(lv.key)) {
        const off = liveStatus[lv.site][lv.channel] === false;
        closeLive(lv, !opc.farm ? 'farm de pontos desligado' : off ? 'a live acabou' : vagaDividida(lv.p, lv.site) ? `a vaga da ${SITE_NAME[lv.site]} mudou` : 'saiu da lista ou passou do limite');
      }
    }
    for (const key of keep) {
      if (liveViews.has(key)) continue;
      const [panelId, site, channel] = key.split('|');
      const p = cfg.panels.find((x) => x.id === panelId);
      if (p) openLive(p, site, channel);
    }
    await syncLite();
  } finally {
    refreshing = false;
    renderLivesUi();
  }
}

// A cada minuto: lê o estado de todas as lives (sem página) e faz o que estiver pendente.
async function stateTick() {
  if (!liveViews.size) return;
  const all = await api.liteStates().catch(() => null);
  if (!all) return;
  let ended = false;
  for (const lv of liveViews.values()) {
    const s = all[lv.key];
    if (!s) continue;
    lv.loggedIn = s.loggedIn;
    lv.login = s.login || '';
    lv.points = s.points;
    lv.balance = s.balance;
    lv.balanceText = s.balance != null ? s.balance.toLocaleString('pt-BR') : '';
    lv.claimId = s.claimId || null;
    lv.note = s.note || '';
    if (s.live === false && liveStatus[lv.site]) { liveStatus[lv.site][lv.channel] = false; ended = true; }
    renderLive(lv);
  }
  renderBadges();
  // Alguma live acabou: troca para o próximo canal da lista agora.
  if (ended) await refreshLives();
  for (const lv of [...liveViews.values()]) act(lv).catch((err) => console.warn('[lives]', lv.key, err));
}

// Baú da Twitch e resgate: só abre a página quando há algo a fazer.
async function act(lv) {
  if (lv.busy || !lv.loggedIn || !lv.points) return;
  const L = lv.p.lives;
  const chest = lv.site === 'twitch' && L.chest && livesOpc().bau && !!lv.claimId;
  const redeem = await redeemDue(lv);
  const daily = dailyDue(lv);
  if (!chest && !redeem && !daily) return;
  lv.busy = true;
  try {
    await withPage(lv, async () => {
      if (lv.site === 'twitch') {
        if (!(await waitTwitchPoints(lv))) throw new Error('os pontos não apareceram no chat');
        if (chest) await claimChest(lv);
      }
      if (daily) await claimKickDaily(lv);
      if (redeem) await doRedeem(lv);
    });
  } catch (err) {
    lv.note = `não consegui abrir a página (${err.message}); tento de novo no próximo minuto`;
  } finally {
    if (lv.discovering) { discovering.delete(lv.discovering); lv.discovering = null; }
    lv.busy = false;
    renderLive(lv);
    renderBadges();
  }
}

// Baú: o ícone aparece no resumo de pontos do chat alguns segundos depois de abrir.
// Clica só nele e confere pela API se o baú sumiu mesmo.
const CHEST_CLICK = `(() => { const i = document.querySelector('[data-test-selector="community-points-summary"] .claimable-bonus__icon'); const b = i && i.closest('button'); if (b) { b.click(); return true; } return false; })()`;
async function claimChest(lv) {
  const before = lv.balance;
  let clicked = false;
  for (let i = 0; i < 12 && !clicked; i++) {
    clicked = await runIn(lv, CHEST_CLICK, 5000).catch(() => false);
    if (!clicked) await new Promise((r) => setTimeout(r, 1500));
  }
  if (!clicked) { lv.note = 'o baú não apareceu no chat; tento de novo no próximo minuto'; return; }
  await new Promise((r) => setTimeout(r, 2500));
  const s = await api.liteRefresh(lv.key).catch(() => null);
  if (s && !s.claimId) {
    lv.claimId = null;
    lv.lastChest = Date.now();
    if (typeof objetivoEvento === 'function') objetivoEvento('bau');
    lv.balance = s.balance;
    lv.balanceText = s.balance != null ? s.balance.toLocaleString('pt-BR') : lv.balanceText;
    const gain = before != null && s.balance != null ? ` (+${s.balance - before}, saldo ${s.balance})` : '';
    log(`${lv.p.name}: pegou o baú em ${lv.channel} (Twitch)${gain}`);
  } else {
    lv.note = 'cliquei no baú mas ele continua lá; tento de novo no próximo minuto';
  }
}

// Baú diário da Kick (Daily Rewards): 1h assistindo qualquer live no dia (UTC) libera
// um prêmio. Lê o desafio do dia e, se estiver liberado, resgata, com o login da conta.
const KICK_DAILY = `(async () => {
  const ck = (n) => { const c = document.cookie.split('; ').find((x) => x.startsWith(n + '=')); return c ? decodeURIComponent(c.slice(n.length + 1)) : null; };
  const end = Date.now() + 30000; let token = ck('session_token');
  while (!token && Date.now() < end) { await new Promise((r) => setTimeout(r, 500)); token = ck('session_token'); }
  if (!token) return { ok: false, reason: 'sem o login na página' };
  const H = { Accept: 'application/json', 'Content-Type': 'application/json', 'x-app-platform': 'web', Authorization: 'Bearer ' + token };
  const base = 'https://web.kick.com/api/v1/gamification';
  const r = await fetch(base + '/challenges', { headers: H, credentials: 'include' });
  if (r.status === 401) return { ok: false, reason: 'sem login na Kick' };
  const b = await r.json().catch(() => null);
  const lista = b && b.data ? (Array.isArray(b.data) ? b.data : (b.data.challenges || [b.data])) : [];
  const d = lista.find((c) => c && c.recurrence !== 'one_off' && c.condition && c.condition.type === 'watch_time_minutes') || lista[0];
  if (!d) return { ok: false, reason: 'desafio do dia não encontrado' };
  const prog = d.condition ? { min: d.condition.progress, alvo: d.condition.threshold } : {};
  if (d.status === 'claimed') return { ok: true, status: 'claimed', ...prog };
  if (d.status !== 'claimable') return { ok: true, status: d.status || '?', ...prog };
  const c = await fetch(base + '/challenges/' + d.id + '/claim', { method: 'POST', headers: H, credentials: 'include', body: '{}' });
  const cb = await c.json().catch(() => null);
  if (!c.ok) return { ok: false, reason: 'resgate recusado (' + c.status + ')' };
  const w = cb && cb.data && cb.data.winner;
  return { ok: true, status: 'resgatado', raridade: w ? w.rarity : '', ...prog };
})()`;
const kickDaily = new Map(); // conta -> { dia, feito, proxima }
const diaUtc = () => new Date().toISOString().slice(0, 10);
function dailyDue(lv) {
  if (lv.site !== 'kick' || !lv.p.lives.chest || !livesOpc().bau) return false;
  const k = kickDaily.get(lv.p.id);
  if (!k || k.dia !== diaUtc()) return true;
  return !k.feito && Date.now() >= k.proxima;
}
async function claimKickDaily(lv) {
  const dia = diaUtc();
  const r = await runIn(lv, KICK_DAILY, 45000).catch((err) => ({ ok: false, reason: err.message }));
  const k = { dia, feito: false, proxima: Date.now() + 15 * 60000 };
  if (r && r.ok && (r.status === 'claimed' || r.status === 'resgatado')) {
    k.feito = true;
    lv.kickDaily = r.status === 'resgatado' ? 'baú diário resgatado' : 'baú diário já pego hoje';
    if (r.status === 'resgatado') {
      if (typeof objetivoEvento === 'function') objetivoEvento('bau');
      log(`${lv.p.name}: pegou o baú diário da Kick${r.raridade ? ` (${r.raridade})` : ''}`);
    }
  } else if (r && r.ok) {
    lv.kickDaily = r.alvo ? `baú diário: ${Math.min(r.min || 0, r.alvo)}/${r.alvo} min` : 'baú diário ainda não liberado';
  } else {
    k.proxima = Date.now() + 60 * 60000;
    lv.kickDaily = `baú diário: ${(r && r.reason) || 'não deu'}`;
  }
  kickDaily.set(lv.p.id, k);
  for (const o of liveViews.values()) if (o.p.id === lv.p.id && o.site === 'kick') { o.kickDaily = lv.kickDaily; renderLive(o); }
}

// Prêmios e preços do canal pela API (sem página), a cada 30 min; se falhar, tenta de novo em 5.
async function lerPremios(lv) {
  if (Date.now() - lv.rewardsAt <= REWARDS_EVERY || Date.now() < (lv.rewardsTry || 0)) return;
  lv.rewardsTry = Date.now() + 5 * 60 * 1000;
  const list = await api.liteRewards(lv.key).catch(() => []);
  if (!list.length) return;
  lv.rewardsAt = Date.now();
  lv.premios = list.filter((r) => r.ok);
}

// Precisa resgatar agora? Confere tudo sem abrir página.
async function redeemDue(lv) {
  if (!livesOpc().bonus) return false;
  const L = lv.p.lives;
  await lerPremios(lv);
  const titles = redeemTitles(lv);
  if (!titles.length) { if (lv.prioWhy) lv.lastRedeemMsg = lv.prioWhy; return false; }
  const falta = vinculoFalta(lv, titles);
  if (falta) { lv.lastRedeemMsg = falta; return false; }
  const g = gameById(lv.p.gameId);
  const gap = ((g && g.livesGap) || 10) * 60 * 1000;
  if (Date.now() - (L.lastRedeem[lv.site] || 0) < gap || Date.now() < lv.blockedUntil || redeemLocks.has(`${lv.p.id}|${lv.site}`)) return false;
  if (lv.premios) {
    const found = pickReward(lv.premios, titles);
    if (!found) {
      lv.lastRedeemMsg = 'prêmio não encontrado ou pausado neste canal';
      lv.blockedUntil = Date.now() + RETRY_AFTER_FAIL;
      return false;
    }
    if (lv.cost !== found.c.cost) { lv.cost = found.c.cost; rememberCost(lv, found.t, found.c.cost); }
  }
  // PokeIdle: espera dar para ligar Shiny e Captura juntos.
  if (lv.espera) {
    lv.lastRedeemMsg = `juntando para Shiny e Captura juntos (${lv.balance} de ${lv.espera})`;
    return false;
  }
  if (!lv.cost) lv.cost = knownCost(lv, titles);
  // Preço ainda desconhecido (Kick): só uma conta por canal abre a página para descobrir.
  if (!lv.cost) {
    const ch = `${lv.site}|${lv.channel}`;
    if (discovering.has(ch)) return false;
    discovering.add(ch);
    lv.discovering = ch;
  }
  if (lv.cost && lv.balance != null && lv.balance < lv.cost) {
    lv.lastRedeemMsg = `juntando pontos (${lv.balance} de ${lv.cost})`;
    return false;
  }
  return true;
}

async function doRedeem(lv) {
  const L = lv.p.lives;
  const titles = redeemTitles(lv);
  if (!titles.length || lv.espera) return;
  const lock = `${lv.p.id}|${lv.site}`;
  if (redeemLocks.has(lock)) return;
  redeemLocks.add(lock);
  try {
    // Duas lives da mesma conta podem passar na conferência no mesmo minuto: confere de novo
    // aqui, já com a trava, para não gastar pontos duas vezes seguidas.
    const g = gameById(lv.p.gameId);
    if (Date.now() - (L.lastRedeem[lv.site] || 0) < ((g && g.livesGap) || 10) * 60 * 1000) return;
    let r;
    if (lv.site === 'kick') {
      r = await runIn(lv, KICK_REDEEM_API(titles), 90000).catch((err) => ({ ok: false, noToken: true, reason: err.message }));
      // Sem o login na página ou sem resposta da API: tenta pelo painel, como antes.
      if (r && r.noToken) r = await runIn(lv, KICK_REDEEM(titles), 150000).catch((err) => ({ ok: false, reason: err.message }));
    } else {
      r = await runIn(lv, TWITCH_REDEEM(titles, false, lv.balance), 40000).catch((err) => ({ ok: false, reason: err.message }));
    }
    if (r && r.cost) { lv.cost = r.cost; rememberCost(lv, r.title, r.cost); }
    if (r && r.ok) {
      L.lastRedeem[lv.site] = Date.now();
      creditBonus(lv.p, lv.site, r.title, r.name);
      save();
      lv.lastRedeemMsg = `resgatou "${r.title}" às ${new Date().toLocaleTimeString('pt-BR').slice(0, 5)}`;
      log(`${lv.p.name}: RESGATOU "${r.name || r.title}" (${r.cost} pontos) em ${lv.channel} (${SITE_NAME[lv.site]})${r.confirmed ? '' : ' (sem confirmação na tela)'}`);
      toast(`${lv.p.name}: resgatou "${r.name || r.title}" em ${lv.channel}`);
    } else if (r) {
      lv.lastRedeemMsg = r.reason;
      // Pausado ou em espera: lê os prêmios de novo, para escolher outro enquanto isso.
      if (r.wait && /pausado|em espera/.test(r.reason || '')) { lv.rewardsAt = 0; lv.rewardsTry = 0; }
      // Página lenta: tenta de novo no próximo minuto, sem registrar. Erro só depois de 5 seguidas.
      const soft = /não abriu|não respondeu|não apareceram|ainda está abrindo|never sent|destroyed|navigat|travou/i.test(r.reason || '');
      lv.softFails = soft ? (lv.softFails || 0) + 1 : 0;
      if (soft && lv.softFails < 5) { lv.lastRedeemMsg = 'carregando os pontos; tento de novo já já'; return; }
      if (soft) lv.softFails = 0;
      if (!r.wait) {
        lv.blockedUntil = Date.now() + RETRY_AFTER_FAIL;
        log(`${lv.p.name}: não resgatou em ${lv.channel}: ${r.reason}${r.seen ? `. Vi: ${r.seen.join(' / ')}` : ''}`);
      }
    }
  } finally {
    redeemLocks.delete(lock);
    if (lv.discovering) { discovering.delete(lv.discovering); lv.discovering = null; }
  }
}

// ---------------------------------------------------------------------------
// Interface: selo no painel, camada "Mostrar lives", configuração e registro
// ---------------------------------------------------------------------------

function livesOfPanel(panelId) {
  return [...liveViews.values()].filter((lv) => lv.p.id === panelId);
}

function renderLive(lv) {
  const parts = [];
  if (lv.balanceText) parts.push(`${lv.balanceText} pontos`);
  if (lv.lastChest) parts.push(`baú às ${new Date(lv.lastChest).toLocaleTimeString('pt-BR').slice(0, 5)}`);
  if (lv.kickDaily) parts.push(lv.kickDaily);
  if (lv.lastRedeemMsg) parts.push(lv.lastRedeemMsg);
  if (lv.note) parts.push(lv.note);
  const info = $('.info', lv.el);
  info.textContent = parts.join(' · ');
  lv.el.classList.toggle('warn', lv.loggedIn === false);
}

function renderBadges() {
  if (typeof views === 'undefined') return;
  for (const v of views.values()) {
    const b = $('.lives-badge', v.el);
    if (!b) continue;
    const L = v.p.lives;
    const mine = livesOfPanel(v.p.id);
    b.hidden = !L || !L.on;
    if (b.hidden) continue;
    const noLogin = mine.some((lv) => lv.loggedIn === false);
    b.innerHTML = `${ICONS.live}<span>${mine.length}</span>`;
    b.classList.toggle('warn', noLogin);
    b.title = mine.length
      ? `Lives abertas: ${mine.map((lv) => `${lv.channel} (${SITE_NAME[lv.site]})`).join(', ')}${noLogin ? '\nAlguma live está sem login.' : ''}\nClique para ver.`
      : 'Lives ligadas, mas nenhum canal da lista está ao vivo agora. Clique para ver.';
  }
}

function applyShownFilter() {
  const layer = $('#lives-layer');
  layer.classList.toggle('shown', !!livesShownFor);
  for (const lv of liveViews.values()) lv.el.classList.toggle('other', !!livesShownFor && lv.p.id !== livesShownFor);
}

function renderLayer() {
  if (!livesShownFor) return;
  const p = cfg.panels.find((x) => x.id === livesShownFor);
  if (!p) { hideLives(); return; }
  const g = gameById(p.gameId);
  $('#lives-title').textContent = `Lives de ${p.name}${g ? ` (${g.name})` : ''}`;
  const mine = livesOfPanel(p.id);
  const src = loginSource(p);
  $('#lives-sub').textContent = [mine.length ? `${mine.length} aberta(s)` : '', src !== p ? `login da Twitch/Kick de ${accountLabel(src)}` : '', ...SITES.map((s) => (vagaFora(p, s) ? `${SITE_NAME[s]}: ${vagaFora(p, s)}` : ''))].filter(Boolean).join(' · ');
  renderBank(p);
  const empty = $('#lives-empty');
  empty.hidden = mine.length > 0;
  if (!mine.length) {
    const L = p.lives;
    const total = g ? canaisDe(g, 'twitch').length + canaisDe(g, 'kick').length : 0;
    empty.textContent = !L.on
      ? 'As lives estão desligadas para esta conta. Ligue em "Lives" no topo (com o jogo selecionado).'
      : !total
        ? 'Nenhum canal cadastrado para este jogo. Cadastre em "Lives" no topo.'
        : vagaFora(p) || vagaFora(p, 'kick')
          ? 'As vagas de live deste login estão com outro jogo agora. Veja quem está com elas em "Lives" no topo.'
          : 'Nenhum canal da lista está ao vivo agora. O Grindeck confere a cada 2 minutos.';
  }
}

function renderLivesUi() {
  renderBadges();
  applyShownFilter();
  renderLayer();
  const sel = typeof gameById === 'function' && cfg ? gameById(cfg.selectedGame) : null;
  const btn = $('#btn-lives');
  if (sel && btn) {
    const open = [...liveViews.values()].filter((lv) => lv.p.gameId === sel.id).length;
    btn.innerHTML = `${ICONS.live}<span>Lives${open ? ` (${open})` : ''}</span>`;
  }
}

function showLivesFor(panelId) {
  livesShownFor = panelId;
  renderLivesUi();
}

function hideLives() {
  livesShownFor = null;
  renderLivesUi();
}

// ---------- Configuração por jogo ----------

// Campo do prêmio: lista com os bônus de 1h do jogo, "nenhum" e "Outro…" (texto livre).
function rewardField(field, list, value) {
  const box = document.createElement('div');
  box.className = 'rw-field';
  const sel = document.createElement('select');
  sel.dataset.f = field;
  const add = (v, label) => { const o = document.createElement('option'); o.value = v; o.textContent = label; sel.appendChild(o); };
  add('', '— nenhum —');
  list.forEach((b, i) => add(b, i === 0 ? `${b}  ★` : b));
  add('__outro', 'Outro (escrever o nome)…');
  const input = document.createElement('input');
  input.type = 'text';
  input.dataset.f = `${field}Text`;
  input.placeholder = 'nome do prêmio; vários: A | B';
  const known = !value || list.includes(value);
  sel.value = known ? value : '__outro';
  input.value = known ? '' : value;
  input.hidden = sel.value !== '__outro';
  sel.addEventListener('change', () => { input.hidden = sel.value !== '__outro'; if (!input.hidden) input.focus(); });
  box.append(sel, input);
  return box;
}

function rewardValue(tr, field) {
  const sel = $(`select[data-f="${field}"]`, tr);
  return sel.value === '__outro' ? $(`input[data-f="${field}Text"]`, tr).value.trim() : sel.value;
}

let livesCfgGame = null;

function openLivesConfig(gameId) {
  const g = gameById(gameId);
  if (!g) return;
  livesCfgGame = g.id;
  const form = $('#form-lives');
  $('#lives-dlg-title').textContent = `Lives de ${g.name}`;
  form.twitch.value = g.liveChannels.twitch.join('\n');
  form.kick.value = g.liveChannels.kick.join('\n');
  form.gap.value = g.livesGap || 10;
  abrirLivesJogo(g);
  abrirVagas(g);
  const rows = accountsOf(g.id).map((p) => {
    const L = p.lives;
    const tr = document.createElement('tr');
    tr.dataset.id = p.id;
    tr.innerHTML = `
      <td><input type="checkbox" data-f="on"></td>
      <td class="acc"></td>
      <td><input type="number" min="0" max="5" data-f="twitch"></td>
      <td><input type="number" min="0" max="5" data-f="kick"></td>
      <td><input type="checkbox" data-f="chest"></td>
      <td class="rw" data-site="rewardTwitch"></td>
      <td class="rw" data-site="rewardKick"></td>
      <td><select data-f="loginFrom" class="login-from"></select></td>`;
    $('.acc', tr).textContent = p.name;
    const lf = $('[data-f="loginFrom"]', tr);
    const addOpt = (v, label) => { const o = document.createElement('option'); o.value = v; o.textContent = label; lf.appendChild(o); };
    addOpt('', 'Próprio (desta conta)');
    for (const other of cfg.panels) if (other.id !== p.id && other.gameId !== p.gameId) addOpt(other.id, `Igual a ${accountLabel(other)}`);
    lf.value = [...lf.options].some((o) => o.value === L.loginFrom) ? L.loginFrom : '';
    $('[data-f="on"]', tr).checked = L.on;
    $('[data-f="twitch"]', tr).value = L.twitch;
    $('[data-f="kick"]', tr).value = L.kick;
    $('[data-f="chest"]', tr).checked = L.chest;
    for (const f of ['rewardTwitch', 'rewardKick']) $(`td[data-site="${f}"]`, tr).appendChild(rewardField(f, bonusListOf(g), L[f]));
    return tr;
  });
  $('#lives-accounts').replaceChildren(...rows);
  // Prioridade dos bônus (do jogo)
  const prio = sanitizePrio(g.bonusPrio, g);
  form.prioOn.checked = prio.on;
  form.prioShared.checked = prio.shared;
  for (const site of ['twitch', 'kick']) {
    const box = $(`#prio-${site}`);
    box.replaceChildren();
    for (let i = 0; i < 3; i++) {
      const row = document.createElement('div');
      row.className = 'prio-row';
      const n = document.createElement('span');
      n.textContent = `${i + 1}º`;
      row.append(n, rewardField(`prio${i}`, bonusListOf(g), prio[site][i] || ''));
      box.appendChild(row);
    }
  }
  const syncPrio = () => $('#dlg-lives').classList.toggle('prio-on', form.prioOn.checked);
  form.prioOn.onchange = syncPrio;
  syncPrio();
  if (!rows.length) {
    const tr = document.createElement('tr');
    tr.innerHTML = '<td colspan="8" class="muted">Este jogo ainda não tem contas abertas.</td>';
    $('#lives-accounts').appendChild(tr);
  }
  $('#dlg-lives').showModal();
}

function startLives() {
  startLivesJogo();
  $('#btn-lives').addEventListener('click', () => openLivesConfig(cfg.selectedGame));
  $('#lives-close').addEventListener('click', hideLives);
  $('#lives-login-twitch').addEventListener('click', () => {
    const p = cfg.panels.find((x) => x.id === livesShownFor);
    if (p) api.openWindow('https://www.twitch.tv/login', livesPartition(p));
  });
  $('#lives-login-kick').addEventListener('click', () => {
    const p = cfg.panels.find((x) => x.id === livesShownFor);
    if (p) api.openWindow('https://kick.com/', livesPartition(p));
  });
  // Abre as lives que a conta está assistindo agora, uma janela cada, com o login dela.
  $('#lives-follow').addEventListener('click', () => {
    const p = cfg.panels.find((x) => x.id === livesShownFor);
    const mine = p ? livesOfPanel(p.id) : [];
    if (!mine.length) { toast('Esta conta não está assistindo nenhuma live agora.'); return; }
    mine.forEach((lv, i) => api.openWindow(liveUrl(lv.site, lv.channel), lv.partition, { muted: true, offset: i }));
    toast(`${mine.length} live(s) aberta(s) com o login de ${accountLabel(loginSource(p))}. Clique em "Seguir" em cada uma.`);
  });

  $('#lives-check-now').addEventListener('click', async () => {
    // Recarrega as lives desta conta (pega o login novo) e confere tudo.
    for (const lv of livesOfPanel(livesShownFor)) { lv.blockedUntil = 0; lv.rewardsAt = 0; lv.rewardsTry = 0; await api.liteRefresh(lv.key).catch(() => {}); }
    await refreshLives();
    stateTick();
    toast('Conferindo as lives…');
  });
  $('#lives-open-log').addEventListener('click', async () => {
    const text = await api.livesReadLog();
    $('#lives-log-text').textContent = text || 'Nada registrado ainda.';
    $('#dlg-lives-log').showModal();
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && livesShownFor && !document.querySelector('dialog[open]')) hideLives();
  });

  $('#form-lives').addEventListener('submit', () => {
    const g = gameById(livesCfgGame);
    if (!g) return;
    const form = $('#form-lives');
    g.liveChannels = { twitch: cleanList(form.twitch.value), kick: cleanList(form.kick.value) };
    g.livesGap = Math.min(Math.max(parseInt(form.gap.value, 10) || 10, 1), 1440);
    const prioList = (site) => [0, 1, 2].map((i) => rewardValue($(`#prio-${site}`), `prio${i}`)).filter(Boolean);
    salvarLivesJogo(g);
    salvarVagas();
    mudarPrio(g, sanitizePrio({ v: 2, pronto: true, on: form.prioOn.checked, shared: form.prioShared.checked, twitch: prioList('twitch'), kick: prioList('kick') }, g));
    for (const tr of document.querySelectorAll('#lives-accounts tr[data-id]')) {
      const p = cfg.panels.find((x) => x.id === tr.dataset.id);
      if (!p) continue;
      const val = (f) => $(`[data-f="${f}"]`, tr);
      p.lives = sanitizeLives({
        ...p.lives,
        on: val('on').checked,
        twitch: val('twitch').value,
        kick: val('kick').value,
        chest: val('chest').checked,
        rewardTwitch: rewardValue(tr, 'rewardTwitch'),
        rewardKick: rewardValue(tr, 'rewardKick'),
        loginFrom: val('loginFrom').value,
      });
      for (const lv of livesOfPanel(p.id)) lv.blockedUntil = 0;
    }
    // Mudou de qual conta vem o login: reabre essas lives com o login certo.
    for (const lv of [...liveViews.values()]) {
      if (lv.partition !== livesPartition(lv.p)) closeLive(lv, 'trocou o login da Twitch/Kick');
    }
    save();
    toast('Lives salvas. Conferindo quem está ao vivo…');
    refreshLives();
  });

  // Banco de horas: o tempo desce sozinho; atualiza a tela a cada 30 s.
  setInterval(() => { if (livesShownFor) renderBank(cfg.panels.find((x) => x.id === livesShownFor)); }, 30000);
  setInterval(refreshLives, STATUS_EVERY);
  setInterval(stateTick, STATE_EVERY);
  refreshLives().then(() => setTimeout(stateTick, 15000));
}
