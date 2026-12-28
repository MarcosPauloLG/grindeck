'use strict';

/* global api */

const $ = (sel, root = document) => root.querySelector(sel);

const svg = (body) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;
const ICONS = {
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  next: svg('<path d="M9 18l6-6-6-6"/>'),
  reload: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/>'),
  home: svg('<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/>'),
  minus: svg('<path d="M5 12h14"/>'),
  plus: svg('<path d="M12 5v14M5 12h14"/>'),
  volume: svg('<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/>'),
  muted: svg('<path d="M11 5L6 9H3v6h3l5 4z"/><path d="M22 9l-6 6M16 9l6 6"/>'),
  max: svg('<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>'),
  restore: svg('<path d="M4 14h6v6M20 10h-6V4M14 10l7-7M3 21l7-7"/>'),
  more: svg('<circle cx="12" cy="5" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="12" cy="19" r="1"/>'),
  gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>'),
  tray: svg('<path d="M4 14h4l2 3h4l2-3h4"/><path d="M4 14l2-9h12l2 9v5H4z"/>'),
  note: svg('<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>'),
  left: svg('<path d="M11 17l-5-5 5-5M18 17l-5-5 5-5"/>'),
  right: svg('<path d="M13 17l5-5-5-5M6 17l5-5-5-5"/>'),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>'),
  live: svg('<rect x="2" y="5" width="20" height="14" rx="3"/><path d="M10 9l5 3-5 3z"/>'),
  vote: svg('<path d="M9 12l2 2 4-4"/><path d="M5 7h14l-1 13H6z"/><path d="M8 7V4h8v3"/>'),
};

// Jogos que já vêm no catálogo. Dá para remover; "Restaurar jogos padrão" traz de volta.
const DEFAULT_GAMES = [
  { id: 'pokeafk', name: 'PokeAFK', url: 'https://pokeafk.io/', color: '#10b981', icon: 'https://pokeafk.io/assets/ui/items/poke_ball.png', voteUrl: 'https://topidle.com/jogo/pokeafk-445391' },
  { id: 'pokeidle', name: 'PokeIdle', url: 'https://pokeidle.io/app', color: '#ef4444', icon: 'https://pokeidle.io/favicon.ico', voteUrl: 'https://topidle.com/jogo/pokeidle-io-5f9969' },
  { id: 'pokemoon', name: 'Idle Pokemoon', url: 'https://idlepokemoon.com.br/login?aba=jogar', color: '#8b5cf6', icon: 'https://idlepokemoon.com.br/favicon-64.png', voteUrl: 'https://topidle.com/jogo/idle-pokemoon-43659f' },
  { id: 'tibidle', name: 'Tibidle', url: 'https://play.tibidle.com/', color: '#f59e0b', icon: 'https://tibidle.com/favicon.ico' },
  { id: 'grandline', name: 'Grand Line IdleVerse', url: 'https://grandline.idleverse.online/play/', color: '#3b82f6', icon: 'https://grandline.idleverse.online/favicon.ico' },
  { id: 'huntera', name: 'Huntera', url: 'https://huntera.com.br/login', color: '#14b8a6', icon: 'https://huntera.com.br/favicon.svg' },
  { id: 'valoridle', name: 'Valor Idle', url: 'https://valoridle.com.br/', color: '#eab308', icon: 'https://valoridle.com.br/favicon.png' },
  { id: 'pokehunt', name: 'PokeHunt', url: 'https://pokehunt.com.br/', color: '#ec4899', icon: 'https://pokehunt.com.br/favicon.svg' },
  { id: 'farmricochet', name: 'Farm Ricochet', url: 'https://farmricochet.com/play/', color: '#84cc16', icon: 'https://farmricochet.com/brand/icone-logo.png' },
  { id: 'narutoidle', name: 'Naruto Idle Online', url: 'https://narutoidleonline.com/jogar', color: '#f97316', icon: 'https://narutoidleonline.com/apple-touch-icon.png' },
];
// Jogos que já vinham antes da lista de "jogos já oferecidos" (gamesSeeded = true).
const JOGOS_ORIGINAIS = ['pokeafk', 'pokeidle', 'pokemoon', 'tibidle', 'grandline'];

const ZOOM_STEPS = [0.25, 0.33, 0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
const LAYOUTS = [[1, 1], [2, 1], [1, 2], [3, 1], [2, 2], [3, 2], [2, 3], [4, 2], [3, 3], [4, 3], [5, 3], [4, 4]];
const COLORS = ['#7c5bf2', '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#ec4899', '#14b8a6', '#a3a3a3'];
const CPU_LABEL = { normal: 'Normal', eco: 'Eco', frozen: 'Pausado' };
const CPU_NEXT = { normal: 'eco', eco: 'frozen', frozen: 'normal' };

const grid = $('#grid');
const views = new Map(); // id do painel -> estado do painel na tela
let cfg = null;
let maximizedId = null;
let appHidden = false;
let currentId = null; // última conta clicada na barra lateral

// ---------------------------------------------------------------------------
// Utilidades
// ---------------------------------------------------------------------------

function uid() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function save() {
  api.saveConfig({
    panels: cfg.panels,
    games: cfg.games,
    gamesSeeded: cfg.gamesSeeded,
    selectedGame: cfg.selectedGame,
    sidebarCollapsed: cfg.sidebarCollapsed,
    inicio: !!cfg.inicio,
    layout: cfg.layout,
    layouts: cfg.layouts,
    destaques: cfg.destaques,
    globalMuted: cfg.globalMuted,
    settings: cfg.settings,
  });
}

let toastTimer = null;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { el.hidden = true; }, 2600);
}

function normalizeUrl(raw) {
  let s = String(raw || '').trim();
  if (!s) return null;
  if (!/^https?:\/\//i.test(s)) s = `https://${s}`;
  try {
    const u = new URL(s);
    return /^https?:$/.test(u.protocol) ? u.href : null;
  } catch {
    return null;
  }
}

// Endereço para abrir o jogo. PokeAFK: a página inicial é a apresentação do site;
// o próprio jogo aceita "#jogar" para ir direto para a entrada (aí a conta salva continua sozinha).
function urlEntrada(url) {
  try {
    const u = new URL(url);
    if (/(^|\.)pokeafk\.io$/i.test(u.hostname) && (u.pathname === '/' || u.pathname === '') && !u.hash) { u.hash = 'jogar'; return u.href; }
  } catch { /* endereço estranho: usa como está */ }
  return url;
}

function hostOf(url) {
  try { return new URL(url).hostname.replace(/^www\./, ''); } catch { return ''; }
}

function hashColor(text) {
  let h = 0;
  for (const ch of String(text)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return COLORS[h % COLORS.length];
}

// ---------------------------------------------------------------------------
// Jogos e contas
// ---------------------------------------------------------------------------

const gameById = (id) => cfg.games.find((g) => g.id === id) || null;
const accountsOf = (gameId) => cfg.panels.filter((p) => p.gameId === gameId);

function visiblePanels() {
  return cfg.selectedGame === 'all' ? cfg.panels : accountsOf(cfg.selectedGame);
}

// Imagens que o site só deixa aparecer nele: endereço -> versão pequena guardada pelo app
// (null = não deu; fica a letra).
const iconesDoApp = new Map();
function buscarIcone(url) {
  if (iconesDoApp.has(url)) return;
  iconesDoApp.set(url, null);
  api.iconeBuscar(url).then((d) => { if (d) { iconesDoApp.set(url, d); layout(); } }).catch(() => {});
}

function gameIcon(g, cls = 'game-icon') {
  const span = document.createElement('span');
  span.className = cls;
  const letter = () => {
    span.textContent = (g.name || '?').trim().charAt(0).toUpperCase();
    span.style.background = g.color || hashColor(g.name);
  };
  const src = g.icon && (iconesDoApp.has(g.icon) ? iconesDoApp.get(g.icon) : g.icon);
  if (src) {
    const img = document.createElement('img');
    img.src = src;
    img.alt = '';
    img.addEventListener('error', () => { img.remove(); letter(); if (src === g.icon) buscarIcone(g.icon); });
    span.appendChild(img);
  } else {
    letter();
  }
  return span;
}

function nextAccountName(gameId) {
  const used = new Set(accountsOf(gameId).map((p) => p.name));
  let n = accountsOf(gameId).length + 1;
  while (used.has(`Conta ${n}`)) n += 1;
  return `Conta ${n}`;
}

// Limite de contas pela regra de cada jogo (contas a mais podem dar banimento).
// Grand Line: termos do jogo, "no máximo duas contas" por pessoa e por IP.
// Valor Idle: termos do jogo, "cada rede (casa) pode ter até 4 contas".
// PokeHunt: termos do jogo, "apenas 1 conta por IP" (conta que joga junto com outra é banida).
// Farm Ricochet: as regras do jogo proíbem várias contas da mesma pessoa.
// Naruto Idle Online: 4 contas (número dado pelo Marcos; o jogo limita por rede, sem dizer quantas).
const GAME_LIMITS = { pokeafk: 4, pokeidle: 4, pokemoon: 3, tibidle: 4, grandline: 2, valoridle: 4, pokehunt: 1, farmricochet: 1, narutoidle: 4 };

function limiteDoJogo(gameId) {
  const max = GAME_LIMITS[gameId];
  if (!max || accountsOf(gameId).length < max) return true;
  const g = gameById(gameId);
  const nome = g ? g.name : 'este jogo';
  const quantas = max === 1 ? '1 conta' : `${max} contas`;
  if (typeof aviso === 'function') aviso('conta', `Na regra do ${nome} só pode ter ${quantas}. Para abrir outra, remova uma conta de ${nome}.`, true);
  else toast(`Na regra do ${nome} só pode ter ${quantas}.`);
  return false;
}

// startUrl: página só para abrir agora (ex.: link de indicação); o início da conta continua g.url.
function createAccount(gameId, name, color, startUrl) {
  const g = gameById(gameId);
  if (!g) return null;
  if (!limiteDoJogo(gameId)) return null;
  const id = uid();
  const p = {
    id,
    gameId,
    name: name || nextAccountName(gameId),
    url: startUrl || g.url,
    color: color || COLORS[accountsOf(gameId).length % COLORS.length],
    partition: `persist:painel-${id}`,
    muted: false,
    zoom: 1,
    cpu: 'normal',
    lives: sanitizeLives(null),
  };
  cfg.panels.push(p);
  createView(p);
  p.url = g.url;
  return p;
}

// Abre mais uma conta do jogo sem perguntar nada e mostra o jogo na tela.
function quickAdd(gameId) {
  const p = createAccount(gameId);
  if (!p) return;
  cfg.selectedGame = gameId;
  maximizedId = null;
  currentId = p.id;
  layout();
  rolarPara(p.id);
  save();
  toast(`${gameById(gameId).name}: ${p.name} aberta. Faça o login dentro do painel.`);
}

function selectGame(id) {
  cfg.inicio = false;
  cfg.selectedGame = id === 'all' || gameById(id) ? id : 'all';
  maximizedId = null;
  layout();
  grid.scrollTop = 0;
  if (liteMode()) applyAll();
  save();
}

// ---------------------------------------------------------------------------
// Barra lateral
// ---------------------------------------------------------------------------

let sidebarQueued = false;
let barraRetrato = '';
function scheduleSidebar() {
  if (sidebarQueued) return;
  sidebarQueued = true;
  requestAnimationFrame(() => { sidebarQueued = false; renderSidebar(); });
}

function gameRow(g, { catalog = false } = {}) {
  const b = document.createElement('button');
  b.className = `game-row${catalog ? ' catalog' : ''}${cfg.selectedGame === g.id ? ' active' : ''}`;
  b.dataset.game = g.id;
  b.title = catalog ? `Abrir ${g.name} (cria a primeira conta)` : g.name;
  b.appendChild(gameIcon(g));
  const name = document.createElement('span');
  name.className = 'game-name';
  name.textContent = g.name;
  b.appendChild(name);
  if (catalog) {
    const add = document.createElement('span');
    add.className = 'add';
    add.textContent = '+';
    b.appendChild(add);
    b.addEventListener('click', () => quickAdd(g.id));
  } else {
    const badge = document.createElement('span');
    badge.className = 'badge';
    badge.textContent = accountsOf(g.id).length;
    b.appendChild(badge);
    b.addEventListener('click', () => selectGame(g.id));
  }
  b.addEventListener('contextmenu', (e) => { e.preventDefault(); openGameMenu(g, b); });
  return b;
}

function statusOf(v) {
  if (v.noCelular) return ['eco', 'No celular'];
  if (v.overlay === 'crash') return ['crash', 'Travou'];
  if (v.p.cpu === 'frozen') return ['frozen', 'Pausado'];
  if (v.unloaded) return ['frozen', 'Fechada (LITE)'];
  if (v.el.dataset.autoPause === '1') return ['frozen', 'Pausado (LITE)'];
  if (v.p.cpu === 'eco') return ['eco', 'Eco'];
  if (v.el.dataset.autoEco === '1') return ['eco', liteMode() ? 'Eco (LITE)' : 'Eco automático'];
  return ['normal', 'Rodando'];
}

function renderSidebar() {
  if (typeof renderAbas === 'function') renderAbas();
  if (esperaClique('barra', renderSidebar)) return;
  const open = cfg.games.filter((g) => accountsOf(g.id).length > 0);
  const catalog = cfg.games.filter((g) => accountsOf(g.id).length === 0);

  const allBtn = $('#game-all');
  allBtn.classList.toggle('active', cfg.selectedGame === 'all' && !cfg.inicio);
  const aba = typeof inicioAba === 'string' ? inicioAba : 'inicio';
  $('#game-home').classList.toggle('active', !!cfg.inicio && aba === 'inicio');
  if ($('#game-ext')) $('#game-ext').classList.toggle('active', !!cfg.inicio && aba === 'ext');
  $('#count-all').textContent = cfg.panels.length;

  // Só refaz as listas quando algo delas muda (com muitas contas, isto roda o tempo todo).
  const linha = (g) => [g.id, g.name, g.color, g.icon, !!iconesDoApp.get(g.icon), accountsOf(g.id).length];
  const retrato = JSON.stringify([cfg.selectedGame, open.map(linha), catalog.map(linha), cfg.settings.idioma]);
  const mudou = retrato !== barraRetrato;
  barraRetrato = retrato;
  // Cada jogo aberto (as contas dele ficam nas abas, acima dos painéis: abas.js).
  if (mudou) {
    const openNodes = [];
    for (const g of open) {
      openNodes.push(gameRow(g));
    }
    $('#open-games').replaceChildren(...openNodes);
    $('#catalog-games').replaceChildren(...catalog.map((g) => gameRow(g, { catalog: true })));
  }
  $('#open-empty').hidden = open.length > 0;

  const sel = cfg.inicio ? null : gameById(cfg.selectedGame);

  // Título e botão de votar da área principal
  const title = $('#view-title');
  title.replaceChildren();
  if (sel) {
    title.appendChild(gameIcon(sel));
    title.appendChild(document.createTextNode(sel.name));
  } else {
    title.textContent = cfg.inicio ? (typeof inicioAba === 'string' && inicioAba === 'ext' ? 'Extensões' : 'Início') : 'Todas as contas';
  }
  updateModeSelect();
  const vote = $('#btn-vote');
  vote.hidden = !sel;
  if (sel) {
    vote.innerHTML = `${ICONS.vote}<span>Votar</span>`;
    vote.classList.toggle('unset', !sel.voteUrl);
    vote.title = sel.voteUrl ? `Abrir a votação de ${sel.name}` : `Configurar o link de votação de ${sel.name}`;
  }
  const livesBtn = $('#btn-lives');
  livesBtn.hidden = !sel;
  if (sel) livesBtn.innerHTML = `ICONS_LIVE<span>Lives</span>`.replace('ICONS_LIVE', ICONS.live);
  if (typeof ecoBotao === 'function') ecoBotao(sel);
  const huntBtn = $('#btn-hunt');
  huntBtn.hidden = !(sel && typeof huntKind === 'function' && huntKind(sel));
  if (!huntBtn.hidden) huntBtn.innerHTML = '<span class="hunt-ico">🎯</span><span>Caçadas</span>';
  if (typeof precoBotao === 'function') precoBotao(sel);
  const rmtBtn = $('#btn-rmt');
  rmtBtn.hidden = !(sel && typeof huntKind === 'function' && huntKind(sel) === 'pokemoon');
  if (!rmtBtn.hidden) rmtBtn.innerHTML = '<span class="hunt-ico">💰</span><span>RMT</span>';
}

// ---------------------------------------------------------------------------
// Votar: abre o link de votação do jogo numa janela com o login da conta
// ---------------------------------------------------------------------------

// Nome do navegador usado na votação (o padrão da pessoa; ou Brave/Chrome/Edge).
let voteBrowser = null;
api.voteBrowserName().then((n) => { voteBrowser = n; }).catch(() => {});

function openVote(anchor) {
  const g = gameById(cfg.selectedGame);
  if (!g) return;
  if (!g.voteUrl) {
    toast(`Cole o link de votação de ${g.name} e salve.`);
    openGameDialog(g, 'voteUrl');
    return;
  }
  const accounts = accountsOf(g.id);
  const open = (p) => api.openWindow(g.voteUrl, p ? p.partition : null);
  // O Google não deixa entrar dentro de apps: vota no navegador padrão (ou Brave/Chrome/Edge)
  // com um perfil só daquela conta, onde o login do Google fica guardado.
  const nav = voteBrowser || 'navegador';
  const brave = async (p) => {
    const r = await api.voteOpenBrowser(g.voteUrl, p ? p.name : 'votacao', p ? p.id : null).catch(() => null);
    if (r && r.ok) toast(`Votação aberta no ${r.browser}${p ? ` com o perfil de ${p.name}` : ''}. Na 1ª vez, entre com o Google; depois fica logado.`);
    else toast(`Não consegui abrir: ${(r && r.why) || 'erro'}.`);
  };
  const inApp = accounts.length
    ? accounts.map((p) => ({ label: `Votar com ${p.name} (dentro do app)`, run: () => open(p) }))
    : [{ label: 'Votar dentro do app', run: () => open(null) }];
  openMenu(anchor, [
    ...(accounts.length
      ? accounts.map((p) => ({ label: `Votar com ${p.name} (${nav})`, run: () => brave(p) }))
      : [{ label: `Votar no ${nav}`, run: () => brave(null) }]),
    ...(accounts.length > 1 ? [{ label: `Votar com todas (${nav}, uma janela por conta)`, run: () => accounts.forEach((p, i) => setTimeout(() => brave(p), i * 700)) }] : []),
    '-',
    ...inApp,
    '-',
    { label: 'Mudar o link de votação…', run: () => openGameDialog(g, 'voteUrl') },
  ]);
}

function focusPanel(id) {
  if (cfg.inicio) { cfg.inicio = false; layout(); }
  const list = visiblePanels();
  const idx = list.findIndex((p) => p.id === id);
  if (idx < 0) return;
  currentId = id;
  if (maximizedId && maximizedId !== id) maximizedId = id;
  layout();
  rolarPara(id);
  const v = views.get(id);
  if (v) {
    v.el.classList.add('flash');
    setTimeout(() => v.el.classList.remove('flash'), 700);
    if (v.ready) v.wv.focus();
  }
}

// ---------------------------------------------------------------------------
// Painéis
// ---------------------------------------------------------------------------

function createView(p) {
  const el = document.createElement('section');
  el.className = 'panel';
  el.dataset.id = p.id;
  el.innerHTML = `
    <div class="panel-head" draggable="true" title="Arraste para trocar de lugar">
      <span class="dot"></span>
      <span class="name"></span>
      <span class="audible" title="Tocando som">${ICONS.note}</span>
      <span class="stats"></span>
      <div class="tools">
        <button data-act="back" title="Voltar">${ICONS.back}</button>
        <button data-act="reload" title="Recarregar (F5)">${ICONS.reload}</button>
        <button data-act="home" title="Voltar ao endereço do jogo">${ICONS.home}</button>
        <span class="zoom">
          <button data-act="zoom-out" title="Diminuir zoom">${ICONS.minus}</button>
          <button data-act="zoom-reset" class="zoom-label" title="Zoom (clique para voltar a 100%)">100%</button>
          <button data-act="zoom-in" title="Aumentar zoom">${ICONS.plus}</button>
        </span>
        <button data-act="lives" class="lives-badge" hidden></button>
        <button data-act="espelho" class="espelho-btn" hidden></button>
        <button data-act="mute" title="Mutar este painel"></button>
        <button data-act="cpu" class="cpu-btn" title="Modo de CPU: Normal → Eco → Pausado"></button>
        <button data-act="max" title="Maximizar"></button>
        <button data-act="menu" title="Mais opções">${ICONS.more}</button>
      </div>
    </div>
    <div class="panel-body">
      <div class="overlay" hidden>
        <div class="title"></div>
        <div class="msg"></div>
        <button class="btn primary" data-act="overlay"></button>
      </div>
    </div>`;

  const wv = document.createElement('webview');
  wv.setAttribute('partition', p.partition);
  wv.setAttribute('allowpopups', '');
  wv.setAttribute('src', urlEntrada(p.url));
  $('.panel-body', el).prepend(wv);
  grid.appendChild(el);

  const v = {
    p, el, wv, wcId: null, ready: false, applied: null, offscreen: false, overlay: null, title: '',
  };
  views.set(p.id, v);

  el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-act]');
    if (btn) onPanelAction(v, btn.dataset.act, btn);
  });
  $('.name', el).addEventListener('dblclick', () => openPanelDialog(v.p));

  wv.addEventListener('dom-ready', () => {
    if (!v.ready) {
      v.ready = true;
      v.wcId = wv.getWebContentsId();
    }
    applyZoom(v);
    applyMute(v);
    v.applied = null; // a cada carregamento reaplica o modo de CPU
    v.jogoPronto = false; // página nova: o cartão espera o jogo entrar de novo
    v.ecoPedido = false;
    v.abertaEm = Date.now();
    applyCpu(v);
    applyGameLite(v);
    if (typeof ecoPronto === 'function') ecoPronto(v);
  });
  wv.addEventListener('did-start-loading', () => {
    el.classList.add('loading');
    if (v.overlay === 'error' || v.overlay === 'crash') setOverlay(v, null);
  });
  wv.addEventListener('did-stop-loading', () => el.classList.remove('loading'));
  wv.addEventListener('page-title-updated', (e) => { v.title = e.title; refreshHead(v); });
  wv.addEventListener('page-favicon-updated', (e) => {
    const g = gameById(v.p.gameId);
    const icon = (e.favicons || []).find((u) => /^https:\/\//i.test(u));
    if (g && icon && g.icon !== icon && hostOf(icon) && hostOf(wv.getURL()) === hostOf(g.url)) {
      g.icon = icon;
      save();
      scheduleSidebar();
    }
  });
  wv.addEventListener('did-fail-load', (e) => {
    if (!e.isMainFrame || e.errorCode === -3) return; // -3 = carregamento cancelado
    setOverlay(v, 'error');
    $('.overlay .msg', el).textContent = `Não foi possível abrir a página (${e.errorDescription || e.errorCode}).`;
    aviso('conta', `${v.p.name} (${(gameById(v.p.gameId) || {}).name || 'jogo'}): a página não abriu (${e.errorDescription || e.errorCode}).`);
  });
  wv.addEventListener('render-process-gone', () => {
    v.applied = null;
    setOverlay(v, 'crash');
    aviso('conta', `${v.p.name} (${(gameById(v.p.gameId) || {}).name || 'jogo'}) travou. Clique em Recarregar no painel dela.`, true);
  });
  wv.addEventListener('media-started-playing', () => el.classList.add('is-audible'));
  wv.addEventListener('media-paused', () => el.classList.remove('is-audible'));

  // Arrastar para reorganizar (só muda a posição na grade, sem recarregar)
  const head = $('.panel-head', el);
  // No layout Destaque, clicar no topo de uma conta pequena põe ela em destaque.
  head.addEventListener('click', (e) => {
    if (e.target.closest('button, input, select') || tipoLayout() !== 'destaque' || maximizedId) return;
    if (!el.classList.contains('em-destaque')) porEmDestaque(p.id);
  });
  head.addEventListener('dragstart', (e) => {
    e.dataTransfer.setData('text/x-panel', p.id);
    e.dataTransfer.effectAllowed = 'move';
    document.body.classList.add('dragging');
  });
  head.addEventListener('dragend', () => {
    document.body.classList.remove('dragging');
    for (const x of views.values()) x.el.classList.remove('drop-target');
  });
  el.addEventListener('dragover', (e) => {
    if (!e.dataTransfer.types.includes('text/x-panel')) return;
    e.preventDefault();
    el.classList.add('drop-target');
  });
  el.addEventListener('dragleave', (e) => {
    if (!el.contains(e.relatedTarget)) el.classList.remove('drop-target');
  });
  el.addEventListener('drop', (e) => {
    e.preventDefault();
    el.classList.remove('drop-target');
    const fromId = e.dataTransfer.getData('text/x-panel');
    if (fromId && fromId !== v.p.id) swapPanels(fromId, v.p.id);
  });

  refreshHead(v);
  return v;
}

function refreshHead(v) {
  if (esperaClique(`cabeca:${v.p.id}`, () => refreshHead(v))) return;
  const { p, el } = v;
  el.dataset.cpu = p.cpu;
  $('.dot', el).style.background = p.color || COLORS[0];
  const game = gameById(p.gameId);
  const name = $('.name', el);
  name.textContent = cfg.selectedGame === 'all' && game ? `${game.name} · ${p.name}` : p.name;
  name.title = `${game ? `${game.name} — ` : ''}${p.name}${v.title ? `\n${v.title}` : ''}\n(clique duplo para renomear)`;
  $('.zoom-label', el).textContent = `${Math.round((p.zoom || 1) * 100)}%`;

  const mute = $('[data-act="mute"]', el);
  const muted = p.muted || cfg.globalMuted;
  mute.innerHTML = muted ? ICONS.muted : ICONS.volume;
  mute.classList.toggle('on', muted);
  mute.title = cfg.globalMuted ? 'Tudo está mutado (botão no topo)' : p.muted ? 'Desmutar este painel' : 'Mutar este painel';

  // Pokemoon e Tibidle: o botão de modo vira "Resumo" / "Ver jogo" (gamelite.js).
  const rb = typeof resumoBtn === 'function' ? resumoBtn(v) : null;
  const cpuBtn = $('.cpu-btn', el);
  cpuBtn.textContent = rb ? rb.text : CPU_LABEL[p.cpu];
  cpuBtn.title = rb ? rb.title : 'Modo de CPU: Normal → Eco → Pausado';
  cpuBtn.classList.toggle('resumo', !!rb);
  const max = $('[data-act="max"]', el);
  max.innerHTML = maximizedId === p.id ? ICONS.restore : ICONS.max;
  max.title = maximizedId === p.id ? 'Voltar para a grade' : 'Maximizar';
  scheduleSidebar();
}

function setOverlay(v, kind) {
  v.overlay = kind;
  const ov = $('.overlay', v.el);
  ov.className = `overlay ${kind || ''}`;
  ov.hidden = !kind;
  scheduleSidebar();
  if (!kind) return;
  const btn = $('[data-act="overlay"]', ov);
  const texts = {
    frozen: ['Pausado', 'O jogo está congelado e quase não usa CPU. Ao retomar, ele continua de onde parou.', 'Retomar'],
    crash: ['O painel travou', 'A página parou de responder ou ficou sem memória.', 'Recarregar'],
    error: ['Falha ao carregar', '', 'Tentar de novo'],
    celular: ['📱 Aberta no celular', 'Esta conta está sendo usada pelo celular agora. Ela volta para cá sozinha quando fechar lá.', 'Trazer de volta'],
    navegador: ['🌐 Entre pelo navegador', 'Entre com o Google na janela que abriu. Quando terminar, ela fecha sozinha e esta conta aparece logada aqui.', 'Entrar por aqui mesmo'],
  };
  const [title, msg, action] = texts[kind];
  $('.title', ov).textContent = title;
  if (msg) $('.msg', ov).textContent = msg;
  btn.textContent = action;
}

function applyZoom(v) {
  if (v.ready) v.wv.setZoomFactor(v.p.zoom || 1);
  refreshHead(v);
}

function applyMute(v) {
  if (v.ready) v.wv.setAudioMuted(!!(v.p.muted || cfg.globalMuted || v.p.cpu === 'frozen'));
  refreshHead(v);
}

// Modo LITE (PC fraco): não mexe no Normal/Eco/Pausado de cada conta; só muda o
// que vale enquanto estiver ligado. Desligou, volta tudo como estava.
const liteMode = () => !!(cfg && cfg.settings && cfg.settings.liteMode);
const LITE_ECO_RATE = 10;
const ecoRateNow = () => (liteMode() ? Math.max(Number(cfg.settings.ecoRate) || 4, LITE_ECO_RATE) : cfg.settings.ecoRate);
// No LITE, abrindo um jogo, as contas dos outros jogos fecham (libera a RAM) e
// reabrem na mesma página quando você volta. Em Todas as contas nada fecha.
const litePaused = (v) => liteMode() && cfg.settings.litePause !== false && cfg.selectedGame !== 'all' && v.p.gameId !== cfg.selectedGame && v.p.cpu !== 'frozen';

function effectiveMode(v) {
  const s = cfg.settings;
  if (liteMode()) {
    if (v.p.cpu === 'frozen' || litePaused(v)) return 'frozen';
    return 'eco';
  }
  if (v.p.cpu === 'frozen' || v.p.cpu === 'eco') return v.p.cpu;
  if (appHidden && s.ecoWhenHidden) return 'eco';
  if (v.offscreen && s.ecoOffscreen) return 'eco';
  return 'normal';
}

// Fecha a página da conta (o processo dela some e a memória volta para o PC).
function descarregar(v) {
  if (v.unloaded) return;
  try { if (v.ready) { const u = v.wv.getURL(); if (/^https:\/\//i.test(u) && hostOf(u) === hostOf(v.p.url)) v.lastUrl = u; } } catch { /* segue */ }
  v.unloaded = true;
  v.ready = false;
  v.wcId = null;
  v.applied = null;
  v.wv.remove();
  scheduleSidebar();
}
// Reabre onde estava (o login continua salvo).
function recarregar(v) {
  if (!v.unloaded) return;
  v.unloaded = false;
  v.liteReloaded = false;
  v.wv.setAttribute('src', urlEntrada(v.lastUrl || v.p.url));
  $('.panel-body', v.el).prepend(v.wv);
  scheduleSidebar();
}

async function applyCpu(v) {
  if (v.noCelular) return; // conta no celular: fica fechada aqui até voltar
  if (litePaused(v)) { descarregar(v); return; }
  if (v.unloaded) recarregar(v);
  const mode = effectiveMode(v);
  const autoEco = v.p.cpu !== 'eco' && mode === 'eco' ? '1' : '0';
  const autoPause = v.p.cpu !== 'frozen' && mode === 'frozen' ? '1' : '0';
  if (v.el.dataset.autoEco !== autoEco || v.el.dataset.autoPause !== autoPause) {
    v.el.dataset.autoEco = autoEco;
    v.el.dataset.autoPause = autoPause;
    scheduleSidebar();
  }
  // Entrou ou saiu do Eco automático: o jogo troca para o modo econômico dele (e volta).
  if (typeof syncGameLite === 'function') syncGameLite(v);
  if (v.p.cpu === 'frozen') setOverlay(v, 'frozen');
  else if (v.overlay === 'frozen') setOverlay(v, null);

  await enviarCpu(v);
}

// Manda para o processo principal o modo que vale agora. Nos jogos que o app não conhece
// o Eco é o "desenho leve" (gamelite.js decide), então depende de o jogo estar coberto.
async function enviarCpu(v) {
  if (!v.ready || v.unloaded || v.noCelular) return;
  const c = cpuDoPainel(v, effectiveMode(v));
  const key = `${c.mode}:${ecoRateNow()}:${c.leve ? 'leve' : ''}`;
  if (v.applied === key) return;
  v.applied = key;
  const res = await api.setCpu(v.wcId, c.mode, ecoRateNow(), c.leve);
  if (!res || !res.ok) {
    v.applied = null;
    if (res && res.error) console.warn(`[${v.p.name}]`, res.error);
  }
}

function applyAll() {
  for (const v of views.values()) {
    applyMute(v);
    applyCpu(v);
  }
}

function stepZoom(v, dir) {
  const cur = v.p.zoom || 1;
  let idx = ZOOM_STEPS.findIndex((z) => z >= cur - 0.001);
  if (idx < 0) idx = ZOOM_STEPS.length - 1;
  if (dir > 0 && ZOOM_STEPS[idx] <= cur + 0.001) idx += 1;
  if (dir < 0) idx -= 1;
  v.p.zoom = ZOOM_STEPS[Math.min(Math.max(idx, 0), ZOOM_STEPS.length - 1)];
  applyZoom(v);
  save();
}

function onPanelAction(v, act, btn) {
  const { p, wv } = v;
  switch (act) {
    case 'back': if (v.ready && wv.canGoBack()) wv.goBack(); break;
    case 'reload': reloadView(v); break;
    case 'home': if (v.ready) wv.loadURL(urlEntrada(p.url)); break;
    case 'zoom-in': stepZoom(v, 1); break;
    case 'zoom-out': stepZoom(v, -1); break;
    case 'zoom-reset': p.zoom = 1; applyZoom(v); save(); break;
    case 'espelho': if (typeof ecoAlternarConta === 'function') ecoAlternarConta(v); break; // eslint-disable-line no-undef
    case 'mute':
      if (cfg.globalMuted) { toast('Tudo está mutado. Use o botão de som no topo.'); break; }
      p.muted = !p.muted; applyMute(v); save();
      break;
    case 'cpu':
      if (typeof resumoBtn === 'function' && resumoBtn(v)) toggleResumo(v);
      else setPanelCpu(v, CPU_NEXT[p.cpu] || 'normal');
      break;
    case 'max': toggleMaximize(p.id); break;
    case 'lives': showLivesFor(p.id); break;
    case 'menu': openPanelMenu(v, btn); break;
    case 'overlay':
      if (v.overlay === 'celular') { if (typeof celTrazerDeVolta === 'function') celTrazerDeVolta(v); } // eslint-disable-line no-undef
      else if (v.overlay === 'navegador') loginForaPorAqui(v); // eslint-disable-line no-undef
      else if (v.overlay === 'frozen') setPanelCpu(v, 'normal');
      else { setOverlay(v, null); wv.reload(); }
      break;
    default: break;
  }
}

function setPanelCpu(v, mode) {
  v.p.cpu = mode;
  v.ecoPedido = mode === 'eco'; // a pessoa pediu o Eco agora, com o jogo já aberto
  applyMute(v);
  applyCpu(v);
  syncGameLite(v);
  save();
  updateModeSelect();
}

// Uma página pausada não consegue descarregar: retoma antes de recarregar.
function reloadView(v) {
  if (!v.ready) return;
  if (v.p.cpu === 'frozen') setPanelCpu(v, 'normal');
  v.wv.reload();
}

function swapPanels(idA, idB) {
  const a = cfg.panels.findIndex((x) => x.id === idA);
  const b = cfg.panels.findIndex((x) => x.id === idB);
  if (a < 0 || b < 0) return;
  [cfg.panels[a], cfg.panels[b]] = [cfg.panels[b], cfg.panels[a]];
  layout();
  save();
}

function toggleMaximize(id) {
  maximizedId = maximizedId === id ? null : id;
  if (maximizedId) currentId = id;
  layout();
}

// ---------------------------------------------------------------------------
// Grade e páginas
// ---------------------------------------------------------------------------

// No modo automático a grade cresce conforme o número de contas na tela.
function autoDims(n) {
  if (n <= 1) return [1, 1];
  if (n === 2) return [2, 1];
  if (n <= 4) return [2, 2];
  if (n <= 6) return [3, 2];
  if (n <= 9) return [3, 3];
  if (n <= 12) return [4, 3];
  return [4, 4];
}

// Cada jogo (e "Todas as contas") guarda o seu layout. Jogo que ainda não
// escolheu usa o último layout geral (cfg.layout).
const layoutChave = () => cfg.selectedGame || 'all';
// Layouts especiais (além de colunas × linhas).
const LAYOUT_TIPOS = [['destaque', 'Destaque (1 grande)'], ['painel-jogo', 'Painel + Jogo'], ['so-painel', 'Só Painel']];
const tipoLayout = () => { const l = layoutAtual(); return l && l.tipo ? l.tipo : null; };
// Conta em destaque (Destaque e Painel + Jogo), por jogo.
function contaDestaque(list) {
  const id = cfg.destaques && cfg.destaques[layoutChave()];
  return list.find((p) => p.id === id) || list.find((p) => p.id === currentId) || list[0] || null;
}
function porEmDestaque(id) {
  cfg.destaques = { ...(cfg.destaques || {}), [layoutChave()]: id };
  layout();
  save();
}
function layoutValido(l) {
  if (!l || typeof l !== 'object') return null;
  if (l.tipo && LAYOUT_TIPOS.some(([t]) => t === l.tipo)) return { auto: false, tipo: l.tipo, cols: 1, rows: 1 };
  if (l.auto !== false) return { auto: true, cols: l.cols || 2, rows: l.rows || 2 };
  return LAYOUTS.some(([c, r]) => c === l.cols && r === l.rows) ? { auto: false, cols: l.cols, rows: l.rows } : null;
}
function layoutAtual() {
  return layoutValido(cfg.layouts && cfg.layouts[layoutChave()]) || cfg.layout;
}

function dimsFor(n) {
  const l = layoutAtual();
  return l.auto ? autoDims(n) : [l.cols, l.rows];
}

// Altura de uma linha: a área visível dividida pelo número de linhas do layout.
// Com mais contas do que cabem, a grade ganha barra de rolagem para baixo.
function rowHeight(rows) {
  const cs = getComputedStyle(grid);
  const gap = parseFloat(cs.rowGap) || 0;
  const h = grid.clientHeight - (parseFloat(cs.paddingTop) || 0) - (parseFloat(cs.paddingBottom) || 0);
  return Math.max(120, Math.floor((h - gap * (rows - 1)) / rows));
}

// Conta que saiu da vista pela rolagem: entra no Eco automático (como as
// contas de outra página faziam antes).
const gridVista = new IntersectionObserver((entries) => {
  for (const en of entries) {
    const v = views.get(en.target.dataset.id);
    if (!v || v.el.classList.contains('offscreen')) continue;
    // Encostar na borda não conta: precisa aparecer pelo menos 3% da conta.
    const fora = !en.isIntersecting || en.intersectionRatio < 0.03;
    if (v.offscreen === fora) continue;
    v.offscreen = fora;
    refreshHead(v);
    applyCpu(v);
  }
}, { root: grid, threshold: [0, 0.03, 0.5, 1] });

// Janela mudou de tamanho: recalcula a altura das linhas da rolagem.
let gridAltura = 0;
new ResizeObserver(() => {
  if (grid.clientHeight === gridAltura) return;
  gridAltura = grid.clientHeight;
  if (grid.classList.contains('rola')) layout();
}).observe(grid);

function rolarPara(id) {
  const v = views.get(id);
  if (v && !maximizedId) v.el.scrollIntoView({ block: 'nearest' });
}

function layout() {
  const list = visiblePanels();
  const tipo = tipoLayout();
  const [cols, rows] = tipo ? [1, 1] : dimsFor(list.length);
  const totalRows = Math.max(1, Math.ceil(list.length / cols));
  if (maximizedId && !list.some((p) => p.id === maximizedId)) maximizedId = null;
  const rola = !maximizedId && !tipo && totalRows > rows;
  // Destaque: 1 grande à esquerda e as outras à direita (2 colunas se forem mais de 4).
  const grande = tipo && tipo !== 'so-painel' ? contaDestaque(list) : null;
  const outras = tipo === 'destaque' ? list.filter((p) => p !== grande) : [];
  const ladoCols = outras.length > 4 ? 2 : 1;
  const ladoRows = Math.max(1, Math.ceil(outras.length / ladoCols));
  document.body.dataset.layTipo = maximizedId ? '' : (tipo || '');

  grid.classList.toggle('rola', rola);
  if (maximizedId || tipo === 'painel-jogo' || tipo === 'so-painel' || (tipo === 'destaque' && !outras.length)) {
    grid.style.gridTemplateColumns = '1fr';
    grid.style.gridTemplateRows = '1fr';
  } else if (tipo === 'destaque') {
    grid.style.gridTemplateColumns = `minmax(0, 3fr) repeat(${ladoCols}, minmax(0, 1fr))`;
    grid.style.gridTemplateRows = `repeat(${ladoRows}, minmax(0, 1fr))`;
  } else {
    grid.style.gridTemplateColumns = `repeat(${cols}, minmax(0, 1fr))`;
    grid.style.gridTemplateRows = rola ? `repeat(${totalRows}, ${rowHeight(rows)}px)` : `repeat(${rows}, minmax(0, 1fr))`;
  }

  const pos = new Map(list.map((p, i) => [p.id, i]));
  for (const p of cfg.panels) {
    const v = views.get(p.id);
    if (!v) continue;
    const i = pos.get(p.id);
    let onscreen = false;
    if (i === undefined) {
      onscreen = false;
    } else if (maximizedId) {
      onscreen = p.id === maximizedId;
      v.el.style.gridColumn = '1';
      v.el.style.gridRow = '1';
    } else if (tipo === 'so-painel') {
      onscreen = false;
    } else if (tipo === 'painel-jogo') {
      onscreen = p === grande;
      v.el.style.gridColumn = '1';
      v.el.style.gridRow = '1';
    } else if (tipo === 'destaque') {
      onscreen = true;
      if (p === grande) {
        v.el.style.gridColumn = '1';
        v.el.style.gridRow = `1 / span ${ladoRows}`;
      } else {
        const j = outras.indexOf(p);
        v.el.style.gridColumn = String((j % ladoCols) + 2);
        v.el.style.gridRow = String(Math.floor(j / ladoCols) + 1);
      }
      v.el.classList.toggle('em-destaque', p === grande);
    } else {
      onscreen = true;
      v.el.style.gridColumn = String((i % cols) + 1);
      v.el.style.gridRow = String(Math.floor(i / cols) + 1);
    }
    // Início aberto: as contas rodam por trás, fora da vista.
    if (cfg.inicio) onscreen = false;
    v.el.dataset.id = p.id;
    v.el.classList.toggle('offscreen', !onscreen);
    // Na grade, quem decide se está à vista é a rolagem (gridVista).
    if (!onscreen || maximizedId) v.offscreen = !onscreen;
    else if (!rola) v.offscreen = false;
    gridVista.unobserve(v.el);
    if (onscreen && !maximizedId) gridVista.observe(v.el);
    refreshHead(v);
    applyCpu(v);
  }

  $('#pager').hidden = true;
  const lay = layoutAtual();
  $('#layout-select').value = lay.tipo || (lay.auto ? 'auto' : `${lay.cols}x${lay.rows}`);
  if (typeof renderLado === 'function') renderLado();

  const empty = $('#empty');
  empty.hidden = list.length > 0 || !!cfg.inicio;
  document.body.classList.toggle('inicio-on', !!cfg.inicio);
  if (typeof renderInicio === 'function') renderInicio();
  if (typeof renderObjPainel === 'function') renderObjPainel();
  const sel = gameById(cfg.selectedGame);
  if (!list.length) {
    $('#empty-title').textContent = sel ? `Nenhuma conta de ${sel.name}` : 'Nenhuma conta ainda';
    $('#empty-msg').textContent = sel
      ? 'Abra uma conta e faça o login dentro do painel. Cada painel tem login próprio.'
      : 'Escolha um jogo em "Meus jogos", na barra lateral, para abrir a primeira conta. Cada painel tem login próprio.';
    $('#btn-add-empty').textContent = sel ? `+ Abrir conta de ${sel.name}` : '+ Adicionar conta';
  }
  renderSidebar();
}

// Ctrl+PageUp / Ctrl+PageDown: rola uma tela de contas.
function goPage(delta) {
  const [, rows] = dimsFor(visiblePanels().length);
  const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;
  grid.scrollBy({ top: delta * rows * (rowHeight(rows) + gap), behavior: 'smooth' });
}

// ---------------------------------------------------------------------------
// Diálogo de conta (sem endereço: o jogo já sabe o dele)
// ---------------------------------------------------------------------------

let editingId = null;

function buildColorRow() {
  const row = $('#color-row');
  row.innerHTML = '';
  COLORS.forEach((c, i) => {
    const label = document.createElement('label');
    label.innerHTML = `<input type="radio" name="color" value="${c}" ${i === 0 ? 'checked' : ''}><span></span>`;
    $('span', label).style.background = c;
    label.title = c;
    row.appendChild(label);
  });
}

function fillGameSelect(selected) {
  const sel = $('#game-select');
  sel.replaceChildren(...cfg.games.map((g) => {
    const o = document.createElement('option');
    o.value = g.id;
    const n = accountsOf(g.id).length;
    o.textContent = n ? `${g.name}  (${n} ${n === 1 ? 'conta' : 'contas'})` : g.name;
    return o;
  }));
  if (selected && gameById(selected)) sel.value = selected;
}

function openPanelDialog(p = null, gameId = null) {
  if (!p && !cfg.games.length) {
    toast('Cadastre um jogo primeiro em "+ Adicionar jogo".');
    openGameDialog();
    return;
  }
  editingId = p ? p.id : null;
  const form = $('#form-panel');
  form.reset();
  const gid = p ? p.gameId : gameId || (gameById(cfg.selectedGame) ? cfg.selectedGame : cfg.games[0].id);
  fillGameSelect(gid);
  $('#game-field').hidden = !!p;
  form.pname.value = p ? p.name : nextAccountName(gid);
  const color = p ? p.color : COLORS[accountsOf(gid).length % COLORS.length];
  const radio = form.querySelector(`input[name="color"][value="${color}"]`) || form.querySelector('input[name="color"]');
  radio.checked = true;

  $('#dlg-panel-title').textContent = p ? 'Editar conta' : 'Nova conta';
  $('#dlg-panel-ok').textContent = p ? 'Salvar' : 'Adicionar';
  $('#dlg-panel-hint').textContent = p
    ? 'O login salvo desta conta continua o mesmo.'
    : 'O painel abre com uma sessão nova e vazia: faça o login da conta dentro dele.';
  renderSalvas();
  $('#dlg-panel').showModal();
  form.pname.select();
}

$('#game-select').addEventListener('change', (e) => {
  const form = $('#form-panel');
  if (/^Conta \d+$/.test(form.pname.value)) form.pname.value = nextAccountName(e.target.value);
  renderSalvas();
});

// ---------------------------------------------------------------------------
// Contas salvas: as removidas ficam guardadas (com o login na pasta) para voltar.
// ---------------------------------------------------------------------------

// Pastas apagadas de vez: não aparecem de novo como conta salva.
function esquecer(partition) {
  if (!Array.isArray(cfg.apagadas)) cfg.apagadas = [];
  if (!cfg.apagadas.includes(partition)) cfg.apagadas.push(partition);
}

function guardarRemovida(p) {
  if (!Array.isArray(cfg.removedPanels)) cfg.removedPanels = [];
  cfg.removedPanels = cfg.removedPanels.filter((x) => x.partition !== p.partition);
  cfg.removedPanels.unshift({ ...JSON.parse(JSON.stringify(p)), removedAt: Date.now() });
}

function renderSalvas() {
  const box = $('#salvas');
  const lista = Array.isArray(cfg.removedPanels) ? cfg.removedPanels : [];
  const gid = $('#form-panel').game.value;
  const meus = editingId ? [] : lista.filter((x) => x.gameId === gid);
  box.hidden = !meus.length;
  const el = $('#salvas-lista');
  el.textContent = '';
  for (const s of meus) {
    const row = document.createElement('div');
    row.className = 'salva';
    const quando = s.achada ? `usada em ${new Date(s.achada).toLocaleDateString('pt-BR')}` : s.removedAt ? `removida em ${new Date(s.removedAt).toLocaleDateString('pt-BR')}` : 'achada na pasta de dados';
    row.innerHTML = '<span class="dot"></span><span class="nm"></span><span class="qd"></span><button type="button" class="btn primary small" data-voltar>Colocar de volta</button><button type="button" class="btn small" data-apagar title="Apagar o login e tirar da lista">Apagar</button>';
    $('.dot', row).style.background = s.color || '#888';
    $('.nm', row).textContent = s.name;
    $('.qd', row).textContent = quando;
    $('[data-voltar]', row).addEventListener('click', () => voltarConta(s));
    $('[data-apagar]', row).addEventListener('click', () => apagarSalva(s));
    el.appendChild(row);
  }
}

function voltarConta(s) {
  if (!gameById(s.gameId)) { toast('O jogo desta conta não está mais cadastrado.'); return; }
  if (!limiteDoJogo(s.gameId)) return;
  const { removedAt, achada, ...resto } = s;
  // Passa pela mesma limpeza das contas salvas no arquivo (lives, reposição, banco de bônus).
  const p = sanitizePanel(resto);
  if (cfg.panels.some((x) => x.id === p.id)) p.id = uid();
  if (achada) {
    // Conta achada na pasta (sem a configuração antiga): nome livre e as lives iguais às
    // das outras contas do jogo.
    p.name = nextAccountName(p.gameId);
    const irma = accountsOf(p.gameId).find((x) => x.lives && x.lives.on) || accountsOf(p.gameId)[0];
    if (irma && irma.lives) p.lives = sanitizeLives({ ...irma.lives, loginFrom: '', lastRedeem: {} });
  }
  cfg.removedPanels = cfg.removedPanels.filter((x) => x !== s);
  cfg.panels.push(p);
  createView(p);
  $('#dlg-panel').close();
  cfg.selectedGame = p.gameId;
  maximizedId = null;
  currentId = p.id;
  layout();
  rolarPara(p.id);
  save();
  if (typeof refreshLives === 'function') refreshLives().catch(() => {});
  toast(`"${p.name}" voltou com o login salvo.`);
}

async function apagarSalva(s) {
  const r = await confirmBox({ title: `Apagar "${s.name}" de vez?`, message: 'Apaga o login e os dados desta conta. Não dá para voltar.', ok: 'Apagar', danger: true });
  if (!r.ok) return;
  cfg.removedPanels = cfg.removedPanels.filter((x) => x !== s);
  esquecer(s.partition);
  await api.clearData(s.partition);
  save();
  renderSalvas();
}

// Contas removidas antes de existir esta lista: se o login ainda está na pasta, entra nela.
async function acharContasAntigas() {
  if (!api.orphans) return;
  if (!Array.isArray(cfg.removedPanels)) cfg.removedPanels = [];
  const known = [...cfg.panels, ...cfg.removedPanels].map((p) => p.partition).concat(cfg.apagadas || []);
  const hostOf = (u) => { try { return new URL(u).host; } catch { return ''; } };
  const hosts = cfg.games.map((g) => hostOf(g.url)).filter(Boolean);
  const achadas = await api.orphans(known, hosts).catch(() => []);
  let mudou = false;
  for (const o of achadas) {
    const g = cfg.games.find((x) => hostOf(x.url) === o.host);
    if (!g) continue;
    const id = o.partition.replace('persist:painel-', '');
    cfg.removedPanels.push({ id, gameId: g.id, name: 'Conta salva', achada: o.mtime || Date.now(), url: g.url, color: '#888888', partition: o.partition, muted: false, zoom: 1, cpu: 'normal' });
    mudou = true;
  }
  if (mudou) save();
}

$('#form-panel').addEventListener('submit', (e) => {
  const form = e.target;
  const name = form.pname.value.trim() || 'Conta';
  const color = (form.querySelector('input[name="color"]:checked') || {}).value || COLORS[0];

  if (editingId) {
    const v = views.get(editingId);
    Object.assign(v.p, { name, color });
    refreshHead(v);
    save();
    return;
  }
  const gameId = form.game.value;
  const p = createAccount(gameId, name, color);
  if (!p) return;
  cfg.selectedGame = gameId;
  maximizedId = null;
  currentId = p.id;
  layout();
  rolarPara(p.id);
  save();
});

// ---------------------------------------------------------------------------
// Diálogo de jogo (nome + endereço, uma vez só)
// ---------------------------------------------------------------------------

let editingGameId = null;

function openGameDialog(g = null, focusField = 'gname') {
  editingGameId = g ? g.id : null;
  const form = $('#form-game');
  form.reset();
  form.gname.value = g ? g.name : '';
  form.url.value = g ? g.url : '';
  form.voteUrl.value = g && g.voteUrl ? g.voteUrl : '';
  // Só nos jogos que o app não conhece: os outros têm o modo econômico deles.
  $('#dlg-game-eco').hidden = !!g && !!gameKind({ gameId: g.id, url: g.url });
  form.economia.checked = !(g && g.ecoLivre);
  $('#dlg-game-title').textContent = g ? 'Editar jogo' : 'Adicionar jogo';
  $('#dlg-game-ok').textContent = g ? 'Salvar' : 'Adicionar jogo';
  $('#dlg-game-hint').textContent = g
    ? 'O novo endereço vale para o botão "início" das contas deste jogo. Os logins continuam salvos.'
    : 'Você cadastra o endereço uma vez só. Depois é só clicar no jogo para abrir contas.';
  $('#dlg-game').showModal();
  form[focusField].focus();
}

$('#form-game').addEventListener('submit', (e) => {
  const form = e.target;
  const url = normalizeUrl(form.url.value);
  if (!url) {
    e.preventDefault();
    form.url.setCustomValidity('Digite um endereço válido, como https://exemplo.com');
    form.url.reportValidity();
    return;
  }
  const voteRaw = form.voteUrl.value.trim();
  const voteUrl = voteRaw ? normalizeUrl(voteRaw) : '';
  if (voteRaw && !voteUrl) {
    e.preventDefault();
    form.voteUrl.setCustomValidity('Digite um endereço válido, como https://site-de-votacao.com/...');
    form.voteUrl.reportValidity();
    return;
  }
  const name = form.gname.value.trim() || hostOf(url);
  const ecoLivre = !form.economia.checked;
  if (editingGameId) {
    const g = gameById(editingGameId);
    const oldUrl = g.url;
    if (hostOf(oldUrl) !== hostOf(url)) delete g.icon;
    Object.assign(g, { name, url, voteUrl });
    for (const p of accountsOf(g.id)) if (p.url === oldUrl) p.url = url;
    if (!$('#dlg-game-eco').hidden && !!g.ecoLivre !== ecoLivre) economiaMudar(g.id, !ecoLivre);
  } else {
    const dup = cfg.games.find((g) => normalizeUrl(g.url) === url);
    if (dup) {
      toast(`${dup.name} já está nos seus jogos.`);
    } else {
      cfg.games.push({ id: uid(), name, url, voteUrl, color: hashColor(name), ...(ecoLivre ? { ecoLivre: true } : {}) });
      toast(`${name} adicionado em "Meus jogos". Clique nele para abrir uma conta.`);
    }
  }
  layout();
  save();
  if ($('#dlg-manage').open) renderManage();
});
$('#form-game').url.addEventListener('input', (e) => e.target.setCustomValidity(''));
$('#form-game').voteUrl.addEventListener('input', (e) => e.target.setCustomValidity(''));

// ---------------------------------------------------------------------------
// Gerenciar jogos
// ---------------------------------------------------------------------------

function renderManage() {
  const rows = cfg.games.map((g) => {
    const row = document.createElement('div');
    row.className = 'manage-row';
    row.appendChild(gameIcon(g));
    const info = document.createElement('div');
    info.className = 'mi';
    const n = accountsOf(g.id).length;
    info.innerHTML = '<div class="n"></div><div class="u"></div>';
    $('.n', info).textContent = `${g.name}${n ? `  ·  ${n} ${n === 1 ? 'conta' : 'contas'}` : ''}`;
    $('.u', info).textContent = g.url;
    row.appendChild(info);
    const edit = document.createElement('button');
    edit.type = 'button';
    edit.className = 'btn';
    edit.textContent = 'Editar';
    edit.addEventListener('click', () => openGameDialog(g));
    const del = document.createElement('button');
    del.type = 'button';
    del.className = 'btn';
    del.textContent = 'Remover';
    del.addEventListener('click', () => removeGame(g));
    row.append(edit, del);
    return row;
  });
  $('#manage-list').replaceChildren(...rows);
  if (!rows.length) $('#manage-list').textContent = 'Nenhum jogo cadastrado.';
}

async function removeGame(g) {
  const accounts = accountsOf(g.id);
  const r = await confirmBox({
    title: `Remover ${g.name}?`,
    message: accounts.length
      ? `O jogo sai do catálogo e as ${accounts.length} contas abertas dele são fechadas.`
      : 'O jogo sai do catálogo. Dá para cadastrar de novo quando quiser.',
    ok: 'Remover',
    danger: true,
    checkbox: accounts.length ? 'Apagar também os logins salvos dessas contas' : null,
    checked: true,
  });
  if (!r.ok) return;
  for (const p of accounts) await closePanel(p, r.checked);
  cfg.games = cfg.games.filter((x) => x.id !== g.id);
  if (cfg.selectedGame === g.id) cfg.selectedGame = 'all';
  layout();
  save();
  if ($('#dlg-manage').open) renderManage();
}

$('#btn-restore-defaults').addEventListener('click', () => {
  let added = 0;
  for (const d of DEFAULT_GAMES) {
    if (!gameById(d.id)) { cfg.games.push(sanitizeGame({ ...d })); added += 1; }
  }
  toast(added ? `${added} jogo(s) padrão de volta.` : 'Todos os jogos padrão já estão no catálogo.');
  layout();
  save();
  renderManage();
});

// ---------------------------------------------------------------------------
// Remover e sair da conta
// ---------------------------------------------------------------------------

async function closePanel(p, clearData) {
  closeLivesFor(p.id);
  const v = views.get(p.id);
  if (v) v.el.remove();
  views.delete(p.id);
  cfg.panels = cfg.panels.filter((x) => x.id !== p.id);
  if (clearData) await api.clearData(p.partition);
}

async function removePanel(v) {
  const r = await confirmBox({
    title: `Remover "${v.p.name}"?`,
    message: 'O painel desta conta é fechado. Ela fica em "Contas salvas" (no "+ Adicionar conta") para colocar de volta com o mesmo login.',
    ok: 'Remover',
    danger: true,
    checkbox: 'Apagar de vez o login e os dados desta conta (não dá para voltar)',
    checked: false,
  });
  if (!r.ok) return;
  if (!r.checked) guardarRemovida(v.p);
  else esquecer(v.p.partition);
  await closePanel(v.p, r.checked);
  layout();
  save();
}

async function logoutPanel(v) {
  const r = await confirmBox({
    title: `Sair da conta em "${v.p.name}"?`,
    message: 'Apaga cookies, armazenamento e cache deste painel. Você vai precisar fazer login de novo. Os outros painéis não são afetados.',
    ok: 'Limpar e recarregar',
    danger: true,
  });
  if (!r.ok) return;
  await api.clearData(v.p.partition);
  if (v.ready) v.wv.loadURL(urlEntrada(v.p.url));
  toast('Dados do painel apagados.');
}

// ---------------------------------------------------------------------------
// Menus suspensos
// ---------------------------------------------------------------------------

const popover = $('#popover');

function openMenu(anchor, items) {
  popover.innerHTML = '';
  for (const it of items) {
    if (it === '-') { popover.appendChild(document.createElement('hr')); continue; }
    const b = document.createElement('button');
    b.textContent = it.label;
    if (it.danger) b.className = 'danger';
    b.addEventListener('click', () => { closeMenu(); it.run(); });
    popover.appendChild(b);
  }
  popover.hidden = false;
  const r = anchor.getBoundingClientRect();
  const w = popover.offsetWidth;
  const h = popover.offsetHeight;
  popover.style.left = `${Math.max(6, Math.min(r.right - w, innerWidth - w - 6))}px`;
  popover.style.top = `${r.bottom + h + 4 > innerHeight ? Math.max(6, r.top - h - 4) : r.bottom + 4}px`;
}

function closeMenu() { popover.hidden = true; }

document.addEventListener('mousedown', (e) => {
  if (!popover.hidden && !popover.contains(e.target)) closeMenu();
}, true);
window.addEventListener('blur', closeMenu);

function openPanelMenu(v, anchor) {
  openMenu(anchor, [
    { label: 'Renomear ou mudar a cor…', run: () => openPanelDialog(v.p) },
    { label: 'Abrir outra conta deste jogo', run: () => quickAdd(v.p.gameId) },
    { label: 'Mostrar lives desta conta', run: () => showLivesFor(v.p.id) },
    ...((gameKind(v.p) === 'pokemoon' || gameKind(v.p) === 'pokeafk') ? [{ label: 'Caçadas boas para o meu nível…', run: () => openHunts(v.p.gameId, v.p.id) }] : []),
    ...(gameKind(v.p) === 'pokemoon' ? [{ label: '💰 Dinheiro real (RMT) das contas…', run: () => openRmt() }] : []),
    ...(!gameKind(v.p) ? [{ label: `Economizar no Eco (vale para todas as contas deste jogo)${ecoLivre(v.p) ? '' : '  ✓'}`, run: () => economiaMudar(v.p.gameId, ecoLivre(v.p)) }] : []),
    { label: 'Abrir ferramentas do desenvolvedor (F12)', run: () => api.openDevTools(v.wcId) },
    '-',
    { label: 'Sair da conta (apagar login deste painel)…', danger: true, run: () => logoutPanel(v) },
    { label: 'Remover conta…', danger: true, run: () => removePanel(v) },
  ]);
}

function openGameMenu(g, anchor) {
  openMenu(anchor, [
    { label: `Abrir conta de ${g.name}`, run: () => quickAdd(g.id) },
    { label: 'Editar jogo…', run: () => openGameDialog(g) },
    '-',
    { label: 'Remover jogo…', danger: true, run: () => removeGame(g) },
  ]);
}

// Contas que o seletor "Modo" de cima mexe: as do jogo selecionado
// (ou todas, em "Todas as contas").
const inSelectedGame = (p) => cfg.selectedGame === 'all' || p.gameId === cfg.selectedGame;

function setAllCpu(mode, onlySelected = false) {
  const g = onlySelected && cfg.selectedGame !== 'all' ? gameById(cfg.selectedGame) : null;
  for (const v of views.values()) {
    if (g && v.p.gameId !== g.id) continue;
    v.p.cpu = mode;
    v.ecoPedido = mode === 'eco';
    applyMute(v);
    applyCpu(v);
    syncGameLite(v);
  }
  save();
  updateModeSelect();
  const quem = g ? `as contas de ${g.name}` : 'todas as contas';
  toast({
    normal: `Modo Normal em ${quem} (os jogos recarregam uma vez com a tela completa).`,
    eco: `Modo Eco em ${quem} (os jogos recarregam uma vez no modo econômico).`,
    frozen: `Pausado em ${quem}.`,
  }[mode]);
}

// Seletor "Modo" da barra de cima: Normal, Eco ou Misto (cada conta num modo).
function updateModeSelect() {
  const sel = $('#mode-select');
  if (!sel) return;
  const modes = new Set(cfg.panels.filter(inSelectedGame).map((p) => p.cpu));
  const one = modes.size === 1 ? [...modes][0] : 'mixed';
  sel.value = ['normal', 'eco', 'frozen'].includes(one) ? one : 'mixed';
  $('option[value="mixed"]', sel).hidden = sel.value !== 'mixed';
}

function reloadAll() {
  for (const v of views.values()) reloadView(v);
}

function setGlobalMute(value) {
  cfg.globalMuted = !!value;
  applyAll();
  refreshGlobalButtons();
  save();
}

function refreshGlobalButtons() {
  const b = $('#btn-mute-all');
  b.innerHTML = cfg.globalMuted ? ICONS.muted : ICONS.volume;
  b.classList.toggle('on', cfg.globalMuted);
  b.title = cfg.globalMuted ? 'Desmutar tudo' : 'Mutar tudo';
}

function setCollapsed(value) {
  cfg.sidebarCollapsed = !!value;
  document.body.classList.toggle('collapsed', cfg.sidebarCollapsed);
  const b = $('#btn-collapse');
  b.innerHTML = cfg.sidebarCollapsed ? ICONS.right : ICONS.left;
  b.title = cfg.sidebarCollapsed ? 'Abrir a barra lateral' : 'Recolher a barra lateral';
}

// ---------------------------------------------------------------------------
// Diálogo de confirmação e configurações
// ---------------------------------------------------------------------------

function confirmBox({ title, message, ok = 'OK', danger = false, checkbox = null, checked = false }) {
  return new Promise((resolve) => {
    const dlg = $('#dlg-confirm');
    $('#confirm-title').textContent = title;
    $('#confirm-msg').textContent = message;
    $('#confirm-check-row').hidden = !checkbox;
    $('#confirm-check-label').textContent = checkbox || '';
    $('#confirm-check').checked = checked;
    const okBtn = $('#confirm-ok');
    okBtn.textContent = ok;
    okBtn.className = `btn ${danger ? 'danger' : 'primary'}`;
    dlg.returnValue = '';
    okBtn.value = 'ok';
    dlg.addEventListener('close', () => {
      resolve({ ok: dlg.returnValue === 'ok', checked: !!checkbox && $('#confirm-check').checked });
    }, { once: true });
    dlg.showModal();
  });
}

const SETTINGS_BOOLS = ['semSuspender', 'liteMode', 'litePause', 'gameLite', 'closeToTray', 'startInTray', 'launchAtStartup', 'keepRunningInBackground', 'ecoWhenHidden', 'ecoOffscreen', 'ramAuto', 'hardwareAcceleration'];

// Avisa o app se alguma conta está farmando (rodando ou em Eco): enquanto estiver,
// o Windows não suspende (a tela ainda pode apagar).
function avisarAcordado() {
  if (typeof cfg === 'undefined' || !cfg || !cfg.panels || !api.acordado) return;
  const farmando = [...views.values()].some((v) => !v.unloaded && v.p.cpu !== 'frozen' && !v.noCelular) || (typeof liveViews !== 'undefined' && liveViews.size > 0);
  api.acordado(farmando && cfg.settings.semSuspender !== false);
}
setInterval(avisarAcordado, 30000);

// Conta ao app quais contas estão à vista: as outras devolvem a memória parada (ramauto.js).
function avisarNaTela() {
  if (typeof cfg === 'undefined' || !cfg || !cfg.panels) return;
  const vistas = appHidden ? [] : [...views.values()].filter((v) => v.ready && !v.offscreen).map((v) => v.wcId);
  api.ramNaTela(vistas);
}
setInterval(avisarNaTela, 60000);
setTimeout(avisarAcordado, 5000);

function openSettings() {
  const form = $('#form-settings');
  for (const k of SETTINGS_BOOLS) form[k].checked = !!cfg.settings[k];
  form.ecoRate.value = cfg.settings.ecoRate;
  $('#eco-rate-label').textContent = `${cfg.settings.ecoRate}×`;
  aplicarTema(cfg.settings.tema);
  $("#dlg-settings").showModal();
  refreshExtList();
  api.dataInfo().then((d) => {
    if (!d) return;
    $('#data-path').textContent = d.dir;
    $('#data-hint').textContent = d.portable
      ? 'Tudo fica nesta pasta. Para levar a outro PC: clique em Exportar dados, leve a pasta salva e, no outro PC, clique em Importar dados e depois em Reiniciar. Atenção: essa pasta dá acesso às suas contas; trate-a como uma senha.'
      : 'Os dados ficam nesta pasta deste PC. Use Exportar/Importar para levar a outro PC.';
  });
}

$('#btn-open-data').addEventListener('click', () => api.openDataFolder());

// LITE: liga/desliga na hora.
let metricsTick = 0;
let ultimaMetrica = null; // última leitura de CPU/RAM (o Início usa)
let ultimoAvisoMem = 0;
function aplicarLite() {
  document.body.classList.toggle('lite', liteMode());
  for (const v of views.values()) v.applied = null;
  applyAll();
  if (typeof applyGameLiteAll === 'function') applyGameLiteAll();
  scheduleSidebar();
}
// Memória do PC quase cheia: avisa (no LITE), no máximo a cada 10 minutos.
function avisoMemoria(sys) {
  if (!liteMode() || !sys.total) return;
  const livre = sys.free / sys.total;
  if ((livre < 0.1 || sys.free < 600 * 1024 * 1024) && Date.now() - ultimoAvisoMem > 10 * 60 * 1000) {
    ultimoAvisoMem = Date.now();
    aviso('app', `Memória do PC quase cheia (${Math.round(sys.free / 1048576)} MB livres). Pause ou feche alguma conta para não travar.`, true);
  }
}

// Atualização automática: botão na barra de cima e linha nas Configurações.
let updAvisado = null;
function mostrarAtualizacao(s) {
  if (!s) return;
  const b = $('#btn-update');
  b.hidden = !(s.state === 'downloading' || s.state === 'ready');
  b.classList.toggle('ready', s.state === 'ready');
  if (s.state === 'downloading') { b.textContent = `⬇ Baixando ${s.version || 'atualização'}… ${s.percent || 0}%`; b.title = 'Baixando a nova versão em segundo plano'; }
  if (s.state === 'ready') { b.textContent = `⬆ Atualizar para ${s.version}`; b.title = 'Fecha, instala a nova versão e abre de novo (contas e logins continuam)'; }
  const txt = {
    idle: '', checking: 'procurando…', latest: 'você está na última versão', downloading: `baixando a ${s.version} (${s.percent || 0}%)`,
    ready: `a ${s.version} está pronta para instalar`, conferindo: `conferindo a assinatura da ${s.version}…`,
    recusada: `a ${s.version} não foi instalada: veio sem a assinatura do Grindeck`, error: `não deu para procurar agora (${s.error || 'sem internet?'})`,
  }[s.state] || '';
  $('#update-info').textContent = `Versão ${s.current || '—'}${s.enabled === false ? ' (atualização automática só na versão instalada)' : txt ? ` · ${txt}` : ''}`;
  if (s.state === 'ready' && updAvisado !== s.version) { updAvisado = s.version; aviso('app', `Atualização ${s.version} baixada e pronta para instalar.`); toast(`Nova versão ${s.version} pronta. Clique em "Atualizar" lá em cima quando quiser.`); }
}
api.onUpdate((s) => mostrarAtualizacao({ ...s, enabled: true }));
api.updateState().then(mostrarAtualizacao).catch(() => {});
$('#btn-update').addEventListener('click', async () => {
  const r = await confirmBox({ title: 'Atualizar o Grindeck?', message: 'O app fecha, instala a nova versão e abre de novo sozinho. Suas contas e logins continuam.', ok: 'Atualizar agora' });
  if (r.ok) api.updateInstall();
});
$('#btn-update-check').addEventListener('click', async () => {
  const s = await api.updateCheck();
  mostrarAtualizacao(s && { ...s, state: s.enabled === false ? s.state : (['ready', 'downloading', 'conferindo'].includes(s.state) ? s.state : 'checking') });
});

// Tema: muda na hora e fica salvo.
const TEMAS_ELEM = ['fogo', 'agua', 'planta', 'eletrico', 'gelo', 'aco'];
const TEMAS = ['grindeck', 'preto', 'lua', 'pokedex', 'floresta', ...TEMAS_ELEM];
let temaPedido = 0;
function aplicarTema(t) {
  const tema = TEMAS.includes(t) ? t : 'grindeck';
  for (const x of TEMAS) document.body.classList.toggle(`tema-${x}`, x === tema);
  for (const i of document.querySelectorAll('#tema-opcoes input')) i.checked = i.value === tema;
  const elem = TEMAS_ELEM.includes(tema);
  document.body.classList.toggle('tema-elem', elem);
  $('#tema-img-row').hidden = !elem;
  // Imagem do tema (dados/temas/<tema>.*): só os temas por elemento têm.
  const pedido = ++temaPedido;
  mostrarImgTema(null);
  if (elem) api.temaImgGet(tema).then((d) => { if (pedido === temaPedido) mostrarImgTema(d); }).catch(() => {});
}
function mostrarImgTema(d) {
  document.body.classList.toggle('tema-img', !!d);
  if (d) document.body.style.setProperty('--tema-img', `url("${d}")`); else document.body.style.removeProperty('--tema-img');
  $('#btn-tema-img-remove').hidden = !d;
  $('#tema-img-msg').textContent = d ? 'A imagem aparece atrás das contas, escurecida na cor do tema.' : 'Sem imagem: usa o fundo do tema.';
}
$('#btn-tema-img').addEventListener('click', async () => {
  const tema = cfg.settings && cfg.settings.tema;
  const r = await api.temaImgPick(tema);
  if (!r || r.canceled) return;
  if (!r.ok || !r.data) { toast(`Não deu para usar a imagem: ${(r && r.why) || 'arquivo inválido'}.`); return; }
  mostrarImgTema(r.data);
});
$('#btn-tema-img-remove').addEventListener('click', async () => {
  await api.temaImgRemove(cfg.settings && cfg.settings.tema);
  mostrarImgTema(null);
});
// Papel de parede escolhido pela pessoa (fica por cima do fundo do tema).
let wallUrl = null;
function aplicarFundo() {
  const op = Math.min(100, Math.max(10, Number(cfg.settings && cfg.settings.wallOp) || 60));
  document.body.classList.toggle('wall', !!wallUrl);
  if (wallUrl) document.body.style.setProperty('--wall', `url("${wallUrl}")`); else document.body.style.removeProperty('--wall');
  document.body.style.setProperty('--wall-op', String(op / 100));
  $('#wall-thumb').style.backgroundImage = wallUrl ? `url("${wallUrl}")` : '';
  $('#btn-wall-remove').hidden = !wallUrl;
  $('#wall-op-row').hidden = !wallUrl;
  $('#wall-op').value = op;
  $('#wall-op-label').textContent = `${op}%`;
  $('#wall-msg').textContent = wallUrl ? 'A imagem fica nos espaços entre as contas e atrás das barras.' : 'Sem imagem: usa o fundo do tema.';
}
$('#btn-wall-pick').addEventListener('click', async () => {
  const r = await api.wallpaperPick();
  if (!r || r.canceled) return;
  if (!r.ok || !r.data) { toast(`Não deu para usar a imagem: ${(r && r.why) || 'arquivo inválido'}.`); return; }
  wallUrl = r.data;
  aplicarFundo();
});
$('#btn-wall-remove').addEventListener('click', async () => {
  await api.wallpaperRemove();
  wallUrl = null;
  aplicarFundo();
});
$('#wall-op').addEventListener('input', (e) => {
  cfg.settings = { ...cfg.settings, wallOp: Number(e.target.value) };
  aplicarFundo();
});
$('#wall-op').addEventListener('change', () => save());

$('#tema-opcoes').addEventListener('change', (e) => {
  if (e.target.name !== 'tema') return;
  cfg.settings = { ...cfg.settings, tema: e.target.value };
  aplicarTema(e.target.value);
  save();
});

// Exportar / importar a pasta dados.
function dataMsg(text, bad) {
  const m = $('#data-io-msg');
  m.hidden = !text;
  m.textContent = text || '';
  m.classList.toggle('bad', !!bad);
}
async function dataBusy(btn, label, fn) {
  const old = btn.innerHTML;
  btn.disabled = true;
  btn.textContent = label;
  try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = old; }
}
$('#btn-export-data').addEventListener('click', async (e) => {
  dataMsg('');
  const r = await dataBusy(e.currentTarget, 'Exportando…', () => api.dataExport());
  if (!r || r.canceled) return;
  if (!r.ok) { dataMsg(`Não deu para exportar: ${r.why}`, true); return; }
  dataMsg(`Pronto! Cópia salva em ${r.dir}${r.failed.filter((f) => !/cookies/i.test(f)).length ? ` (${r.failed.filter((f) => !/cookies/i.test(f)).length} arquivo(s) em uso ficaram de fora)` : ''}. Leve essa pasta e use "Importar dados" no outro Grindeck. Ela dá acesso às suas contas: trate como uma senha.`);
});
$('#btn-import-data').addEventListener('click', async (e) => {
  dataMsg('');
  $('#btn-data-restart').hidden = true;
  const r = await dataBusy(e.currentTarget, 'Importando…', () => api.dataImport());
  if (!r || r.canceled) return;
  if (!r.ok) { dataMsg(`Não deu para importar: ${r.why}.`, true); return; }
  dataMsg(`Pasta pronta (${r.panels} conta(s)). Clique em Reiniciar para o Grindeck abrir com ela. A pasta atual fica guardada como backup ("dados-antes-importar").`);
  $('#btn-data-restart').hidden = false;
});
$('#btn-data-restart').addEventListener('click', () => api.relaunch());

$('#form-settings').ecoRate.addEventListener('input', (e) => {
  $('#eco-rate-label').textContent = `${e.target.value}×`;
});

$('#form-settings').addEventListener('submit', async (e) => {
  const form = e.target;
  const before = cfg.settings.hardwareAcceleration;
  const liteBefore = cfg.settings.gameLite !== false;
  const modoLiteAntes = `${!!cfg.settings.liteMode}:${cfg.settings.litePause !== false}`;
  const next = { ...cfg.settings, ecoRate: Number(form.ecoRate.value) };
  for (const k of SETTINGS_BOOLS) next[k] = form[k].checked;
  cfg.settings = next;
  save();
  applyAll();
  if (liteBefore !== (next.gameLite !== false)) applyGameLiteAll();
  if (modoLiteAntes !== `${!!next.liteMode}:${next.litePause !== false}`) aplicarLite();
  if (!!next.liteMode !== modoLiteAntes.startsWith('true') && next.hardwareAcceleration !== false) {
    const r = await confirmBox({
      title: 'Reiniciar o Grindeck?',
      message: next.liteMode
        ? 'O Modo LITE já está valendo. Reiniciando, ele também desliga a aceleração de vídeo, que é o que mais economiza RAM (cerca de 400 MB). Os logins continuam salvos.'
        : 'Reiniciando, a aceleração de vídeo volta a ligar. Os logins continuam salvos.',
      ok: 'Reiniciar agora',
    });
    if (r.ok) api.relaunch();
    return;
  }
  if (before !== next.hardwareAcceleration) {
    const r = await confirmBox({
      title: 'Reiniciar o Grindeck?',
      message: 'A mudança na aceleração de hardware só vale depois de reiniciar. Os logins continuam salvos.',
      ok: 'Reiniciar agora',
    });
    if (r.ok) api.relaunch();
  }
});

for (const btn of document.querySelectorAll('[data-close]')) {
  btn.addEventListener('click', () => btn.closest('dialog').close());
}

// ---------------------------------------------------------------------------
// Uso de CPU e memória
// ---------------------------------------------------------------------------

async function pollMetrics() {
  if (appHidden) return;
  if (liteMode() && (++metricsTick % 2)) return; // LITE: lê a cada 5 s
  const m = await api.metrics().catch(() => null);
  if (m) ultimaMetrica = m;
  if (m && typeof consumoAtualizar === 'function') consumoAtualizar();
  if (m && m.sys) avisoMemoria(m.sys);
  if (!m) return;
  for (const v of views.values()) {
    const s = $('.stats', v.el);
    const d = v.wcId != null ? m.byWc[v.wcId] : null;
    s.textContent = d ? `${d.cpu.toFixed(1)}% · ${d.memMB} MB` : '';
  }
  const mem = m.total.memMB >= 1024 ? `${(m.total.memMB / 1024).toFixed(1)} GB` : `${m.total.memMB} MB`;
  if (typeof abasMemoria === 'function') abasMemoria();
  $('#metrics-total').textContent = `CPU ${m.total.cpu.toFixed(1)}% · RAM ${mem}`;
}

// ---------------------------------------------------------------------------
// Início: carrega a config, semeia o catálogo e migra contas antigas
// ---------------------------------------------------------------------------

function sanitizeGame(g) {
  const url = normalizeUrl(g.url);
  if (!url) return null;
  return {
    id: String(g.id || uid()),
    name: String(g.name || hostOf(url)).slice(0, 40),
    url,
    color: /^#[0-9a-f]{6}$/i.test(g.color || '') ? g.color : hashColor(g.name || url),
    voteUrl: normalizeUrl(g.voteUrl) || '',
    liveChannels: sanitizeChannels(g.liveChannels),
    livesGap: Number(g.livesGap) > 0 ? Number(g.livesGap) : 10,
    bonusPrio: sanitizePrio(g.bonusPrio, g),
    // Lista de streamers lida do jogo e boosts escolhidos (livesjogo.js).
    ...(g.canaisAuto === false ? { canaisAuto: false } : {}),
    ...(g.livesJogo ? { livesJogo: sanitizeLivesJogo(g.livesJogo) } : {}),
    ...(Array.isArray(g.bonusEscolha) ? { bonusEscolha: sanitizeEscolha(g.bonusEscolha, g) } : {}),
    ...(g.ecoLivre === true ? { ecoLivre: true } : {}),
    ...(typeof g.icon === 'string' && /^https:\/\//i.test(g.icon) ? { icon: g.icon } : {}),
  };
}

function sanitizePanel(p) {
  const id = String(p.id || uid());
  return {
    id,
    gameId: p.gameId ? String(p.gameId) : null,
    name: String(p.name || 'Conta'),
    url: normalizeUrl(p.url) || 'https://example.com/',
    color: COLORS.includes(p.color) ? p.color : COLORS[0],
    partition: /^persist:painel-[\w-]+$/.test(p.partition || '') ? p.partition : `persist:painel-${id}`,
    muted: !!p.muted,
    zoom: Number(p.zoom) > 0 ? Number(p.zoom) : 1,
    cpu: ['normal', 'eco', 'frozen'].includes(p.cpu) ? p.cpu : 'normal',
    lives: sanitizeLives(p.lives),
    bonusBank: sanitizeBank(p.bonusBank),
    ...(p.bonusGiro ? { bonusGiro: sanitizeGiro(p.bonusGiro) } : {}),
    ...(p.vinculoLive ? { vinculoLive: sanitizeVinculo(p.vinculoLive) } : {}),
  };
}

// Contas criadas antes do catálogo: liga cada uma ao jogo do mesmo site
// (ou cadastra o site como jogo).
function attachGame(p) {
  if (p.gameId && gameById(p.gameId)) return;
  const host = hostOf(p.url);
  let g = cfg.games.find((x) => hostOf(x.url) === host);
  if (!g) {
    g = { id: uid(), name: host || 'Jogo', url: p.url, color: hashColor(host) };
    cfg.games.push(g);
  }
  p.gameId = g.id;
}

// A pessoa já tinha adicionado à mão um jogo que agora vem no catálogo: o dela vira o do
// catálogo (contas, logins, layout e tarefas continuam), em vez de aparecer repetido.
function adotarJogo(g, d) {
  const velho = g.id;
  g.id = d.id;
  // Nome escrito de qualquer jeito ("farmricochet") ou o endereço no lugar dele: usa o do catálogo.
  const liso = (x) => String(x || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  if ([liso(d.name), liso(hostOf(g.url)), ''].includes(liso(g.name))) g.name = d.name;
  for (const p of [...(cfg.panels || []), ...(cfg.removedPanels || [])]) if (p.gameId === velho) p.gameId = d.id;
  if (cfg.selectedGame === velho) cfg.selectedGame = d.id;
  for (const k of ['layouts', 'destaques']) {
    if (cfg[k] && cfg[k][velho] !== undefined) { cfg[k][d.id] = cfg[k][velho]; delete cfg[k][velho]; }
  }
  api.navTrocarJogo(velho, d.id); // sites que a pessoa já tinha liberado para o jogo
  const st = tarefasLer();
  if (st.jogos[velho]) { st.jogos[d.id] = st.jogos[velho]; delete st.jogos[velho]; tarefasGravar(st); }
}

async function init() {
  cfg = await api.getConfig();
  cfg.games = (cfg.games || []).map(sanitizeGame).filter(Boolean);
  // Cada jogo padrão entra no catálogo uma vez só (quem removeu não vê voltar;
  // jogo novo da lista aparece para quem já usava o app).
  const oferecidos = Array.isArray(cfg.gamesSeeded) ? cfg.gamesSeeded.filter((x) => typeof x === 'string')
    : cfg.gamesSeeded ? [...JOGOS_ORIGINAIS] : [];
  for (const d of DEFAULT_GAMES) {
    if (oferecidos.includes(d.id)) continue;
    const igual = cfg.games.find((x) => hostOf(x.url) === hostOf(d.url));
    if (!gameById(d.id) && igual) adotarJogo(igual, d);
    else if (!gameById(d.id)) cfg.games.push(sanitizeGame({ ...d }));
    oferecidos.push(d.id);
  }
  cfg.gamesSeeded = oferecidos;
  // Links antigos do catálogo: troca pelos que já abrem o jogo logado.
  const LINKS_ANTIGOS = { pokemoon: ['https://idlepokemoon.com.br/', 'https://idlepokemoon.com.br/play'], tibidle: ['https://tibidle.com/'] };
  for (const d of DEFAULT_GAMES) {
    const g = gameById(d.id);
    const velhos = LINKS_ANTIGOS[d.id];
    if (!g || !velhos || !velhos.includes(g.url)) continue;
    for (const p of cfg.panels || []) if (p.gameId === g.id && velhos.includes(p.url)) p.url = d.url;
    g.url = d.url;
  }
  // Link de votação padrão nos jogos do catálogo que ainda estão sem link.
  for (const d of DEFAULT_GAMES) {
    const g = gameById(d.id);
    if (g && !g.voteUrl && d.voteUrl) g.voteUrl = d.voteUrl;
    if (g && !g.icon && d.icon) g.icon = d.icon;
  }
  cfg.panels = cfg.panels.map(sanitizePanel);
  cfg.panels.forEach(attachGame);
  atualizarOrdemPadrao(); // bônus do PokeIdle: XP > Shiny > Captura (bonusbank.js)
  if (cfg.selectedGame !== 'all' && !gameById(cfg.selectedGame)) cfg.selectedGame = 'all';
  cfg.layout = { auto: cfg.layout.auto !== false, cols: cfg.layout.cols || 2, rows: cfg.layout.rows || 2 };
  if (!LAYOUTS.some(([c, r]) => c === cfg.layout.cols && r === cfg.layout.rows)) Object.assign(cfg.layout, { cols: 2, rows: 2 });
  const lays = {};
  if (cfg.layouts && typeof cfg.layouts === 'object') {
    for (const [k, l] of Object.entries(cfg.layouts)) { const ok = layoutValido(l); if (ok) lays[k] = ok; }
  }
  cfg.layouts = lays;

  const sel = $('#layout-select');
  const auto = document.createElement('option');
  auto.value = 'auto';
  auto.textContent = 'Automático';
  sel.appendChild(auto);
  for (const [c, r] of LAYOUTS) {
    const o = document.createElement('option');
    o.value = `${c}x${r}`;
    o.textContent = `${c} × ${r}  (${c * r})`;
    sel.appendChild(o);
  }
  const grupo = document.createElement('optgroup');
  grupo.label = 'Especiais';
  for (const [t, nome] of LAYOUT_TIPOS) {
    const o = document.createElement('option');
    o.value = t;
    o.textContent = nome;
    grupo.appendChild(o);
  }
  sel.appendChild(grupo);
  sel.addEventListener('change', () => {
    // Só o jogo aberto agora muda de layout.
    if (LAYOUT_TIPOS.some(([t]) => t === sel.value)) {
      cfg.layouts[layoutChave()] = { auto: false, tipo: sel.value, cols: 1, rows: 1 };
    } else if (sel.value === 'auto') {
      { const { tipo, ...resto } = layoutAtual(); cfg.layouts[layoutChave()] = { ...resto, cols: tipo ? 2 : resto.cols, rows: tipo ? 2 : resto.rows, auto: true }; }
    } else {
      const [c, r] = sel.value.split('x').map(Number);
      cfg.layouts[layoutChave()] = { auto: false, cols: c, rows: r };
    }
    maximizedId = null;
    layout();
    save();
  });

  // Modo de todas as contas de uma vez (o mesmo botão Normal/Eco/Pausado de cada conta)
  const modeSel = $('#mode-select');
  updateModeSelect();
  modeSel.addEventListener('change', () => {
    if (modeSel.value === 'mixed') return;
    setAllCpu(modeSel.value, true);
  });

  $('#page-prev').innerHTML = ICONS.back;
  $('#page-next').innerHTML = ICONS.next;
  $('#btn-settings').innerHTML = ICONS.gear;
  $('#btn-tray').innerHTML = ICONS.tray;
  $('#page-prev').addEventListener('click', () => goPage(-1));
  $('#page-next').addEventListener('click', () => goPage(1));
  $('#btn-add').addEventListener('click', () => openPanelDialog());
  $('#btn-add-game').addEventListener('click', () => openGameDialog());
  $('#game-all .all-icon').innerHTML = ICONS.grid;
  $('#btn-vote').addEventListener('click', (e) => openVote(e.currentTarget));
  $('#btn-add-empty').addEventListener('click', () => {
    if (gameById(cfg.selectedGame)) quickAdd(cfg.selectedGame); else openPanelDialog();
  });
  $('#game-all').addEventListener('click', () => selectGame('all'));
  $('#btn-manage').addEventListener('click', () => { renderManage(); $('#dlg-manage').showModal(); });
  $('#btn-collapse').addEventListener('click', () => { setCollapsed(!cfg.sidebarCollapsed); save(); });
  $('#btn-mais').addEventListener('click', (e) => openMenu(e.currentTarget, [
    { label: 'Adicionar conta', run: () => openPanelDialog() },
    { label: 'Adicionar jogo', run: () => openGameDialog() },
    '-',
    { label: 'Gerenciar jogos', run: () => $('#btn-manage').click() },
  ]));
  $('#btn-settings').addEventListener('click', openSettings);
  $('#btn-tray').addEventListener('click', () => api.hideToTray());
  $('#btn-mute-all').addEventListener('click', () => setGlobalMute(!cfg.globalMuted));
  $('#btn-all').addEventListener('click', (e) => openMenu(e.currentTarget, [
    { label: 'Recarregar todas', run: reloadAll },
    '-',
    { label: 'Modo eco em todas', run: () => setAllCpu('eco') },
    { label: 'Pausar todas', run: () => setAllCpu('frozen') },
    { label: 'Voltar todas ao normal', run: () => setAllCpu('normal') },
  ]));

  buildColorRow();
  // Primeira vez com temas: tema Grindeck e barra lateral fininha (» abre, « fecha).
  if (!cfg.settings || !TEMAS.includes(cfg.settings.tema)) {
    cfg.settings = { ...(cfg.settings || {}), tema: 'grindeck', temaGrindeck: true };
    cfg.sidebarCollapsed = true;
    save();
  }
  // 0.7.0 (nome novo): passa uma vez para o tema Grindeck. Dá para voltar ao antigo em Configurações → Aparência.
  if (!cfg.settings.temaGrindeck) {
    cfg.settings = { ...cfg.settings, tema: 'grindeck', temaGrindeck: true };
    save();
  }
  // 1.0.1: as contas viraram abas; a barra passa uma vez para só os ícones dos jogos (» abre).
  if (!cfg.settings.barraIcones) {
    cfg.settings = { ...cfg.settings, barraIcones: true };
    cfg.sidebarCollapsed = true;
    save();
  }
  aplicarTema(cfg.settings.tema);
  aplicarFundo();
  document.body.classList.toggle('lite', liteMode());
  api.wallpaperGet().then((d) => { wallUrl = d || null; aplicarFundo(); }).catch(() => {});
  setCollapsed(cfg.sidebarCollapsed);
  refreshGlobalButtons();
  for (const p of cfg.panels) createView(p);
  acharContasAntigas();
  layout();
  save();

  api.onTrayCommand(({ cmd, value }) => {
    if (cmd === 'mute-all') setGlobalMute(value);
    else if (cmd === 'cpu-all') setAllCpu(value);
    else if (cmd === 'reload-all') reloadAll();
  });
  api.onVisibility(({ hidden }) => {
    appHidden = hidden;
    for (const v of views.values()) applyCpu(v);
    if (!hidden) pollMetrics();
  });

  document.addEventListener('keydown', (e) => {
    if (e.ctrlKey && e.key.toLowerCase() === 'n') { e.preventDefault(); openPanelDialog(); }
    if (e.key === 'Escape' && maximizedId && !document.querySelector('dialog[open]')) toggleMaximize(maximizedId);
    if (e.ctrlKey && e.key === 'PageDown') goPage(1);
    if (e.ctrlKey && e.key === 'PageUp') goPage(-1);
  });

  setInterval(pollMetrics, 2500);
  pollMetrics();
  startLives();
  initHunts();
  initRmt();
  initAvisos();
  if (typeof initObjetivos === 'function') initObjetivos();
  if (typeof initInicio === 'function') initInicio();
  if (typeof initObjPainel === 'function') initObjPainel();
  setTimeout(() => mostrarNovidades(), 1500);
  $('#btn-hunt').addEventListener('click', () => openHunts(cfg.selectedGame));
  $('#btn-rmt').addEventListener('click', () => openRmt());
  initExtensionsUi();
}

// Espera o lives.js carregar antes de iniciar.
window.addEventListener('DOMContentLoaded', init);
