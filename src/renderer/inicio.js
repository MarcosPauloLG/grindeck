'use strict';

/* global cfg, views, $, esc, gameById, gameIcon, statusOf, liveViews, SITE_NAME, rmtHora, brl,
   avisosNaoLidos, abrirAvisos, short, fmt, selectGame, focusPanel, layout, save, api,
   lerResumoJogo, ultimaMetrica, objLer, dropIcone, refreshLives, livesOpc, LIVES_OPC */

// ---------------------------------------------------------------------------
// Início: tudo numa tela só.
//   - cartões de cima: contas, Twitch, Kick, extensões e avisos
//   - resumo de cada conta com os números do jogo (sessão, XP/h, drops…)
//   - monitor (CPU e RAM), lives farmando por jogo e as opções das lives
// As contas continuam rodando por trás (fora da vista, no Eco automático).
// ---------------------------------------------------------------------------

const INICIO_EVERY = 5000;
const PONTOS_KEY = 'multiidle-pontos-dia';
let inicioTimer = null;
let inicioLendo = false;
let inicioAba = 'inicio'; // 'inicio' ou 'ext' (página Extensões)
let extLigadas = null;

const inicioAtivo = () => !!(cfg && cfg.inicio);

// Pontos ganhos hoje: guarda o saldo da primeira leitura do dia de cada live.
function pontosHoje(lv) {
  if (lv.balance == null) return null;
  const hoje = new Date().toDateString();
  let st;
  try { st = JSON.parse(localStorage.getItem(PONTOS_KEY) || '{}'); } catch { st = {}; }
  if (st.dia !== hoje) st = { dia: hoje, base: {} };
  if (st.base[lv.key] == null || lv.balance < st.base[lv.key]) {
    // Primeira leitura do dia (ou gastou pontos num resgate): a base recomeça daqui.
    st.base[lv.key] = lv.balance;
    try { localStorage.setItem(PONTOS_KEY, JSON.stringify(st)); } catch { /* sem espaço */ }
  }
  return lv.balance - st.base[lv.key];
}

const somaPts = (list, site) => (typeof objLer === 'function' ? (objLer().d[site] || 0) : list.reduce((t, lv) => t + (pontosHoje(lv) || 0), 0));
const memTxt = (mb) => (mb >= 1024 ? `${(mb / 1024).toFixed(1)} GB` : `${Math.round(mb)} MB`);
const siteIco = (site) => `<span class="ini-site ${site}" title="${SITE_NAME[site]}">${site === 'twitch' ? 'T' : 'K'}</span>`;
const hm = (ms) => { const m = Math.floor((ms || 0) / 60000); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };

function abrirInicio(aba = 'inicio') {
  inicioAba = aba === 'ext' ? 'ext' : 'inicio';
  if (inicioAba === 'ext' && typeof extAtualizar === 'function') extAtualizar();
  cfg.inicio = true;
  layout();
  save();
  renderInicio();
  lerJogos();
}

// Abre a conta clicada no resumo.
function abrirContaDoInicio(id) {
  const p = cfg.panels.find((x) => x.id === id);
  if (!p) return;
  cfg.inicio = false;
  selectGame(p.gameId);
  focusPanel(p.id);
}

// ---------------------------------------------------------------------------
// Cartões de cima
// ---------------------------------------------------------------------------

function heroHtml() {
  const contas = cfg.panels.length;
  const vs = [...views.values()];
  const rodando = vs.filter((v) => { const s = statusOf(v)[0]; return s !== 'frozen' && s !== 'crash'; }).length;
  const travadas = vs.filter((v) => statusOf(v)[0] === 'crash').length;
  const lives = [...liveViews.values()];
  const tw = lives.filter((lv) => lv.site === 'twitch');
  const kk = lives.filter((lv) => lv.site === 'kick');
  const naoLidos = typeof avisosNaoLidos === 'function' ? avisosNaoLidos() : 0;
  const titulo = travadas ? `${travadas} conta(s) travada(s)` : contas ? 'Tudo rodando' : 'Bem-vindo ao MultiIdle';
  const sub = contas
    ? `${contas} conta(s) · ${lives.length} live(s) farmando${extLigadas != null ? ` · ${extLigadas} extensão(ões) ligada(s)` : ''}`
    : 'Escolha um jogo em "Meus jogos" para abrir a primeira conta.';
  const card = (cls, rot, val, sub2, act) => `<button type="button" class="ini-stat ${cls}"${act ? ` data-act="${act}"` : ''}><span>${rot}</span><b>${val}</b><small>${sub2}</small></button>`;
  return `
    <div class="ini-hero ${travadas ? 'alerta' : ''}">
      <div class="ini-hero-txt"><h1>${esc(titulo)}</h1><p>${esc(sub)}</p></div>
      <div class="ini-stats">
        ${card('contas', 'Contas', `${rodando}<i>/${contas}</i>`, 'rodando agora')}
        ${card('twitch', 'Twitch', tw.length, `live(s) · +${fmt(somaPts(tw, 'twitch'))} pts hoje`)}
        ${card('kick', 'Kick', kk.length, `live(s) · +${fmt(somaPts(kk, 'kick'))} pts hoje`)}
        ${card('ext', 'Extensões', extLigadas == null ? '—' : extLigadas, 'ligada(s)', 'ext')}
        ${card(`avisos${naoLidos ? ' novo' : ''}`, 'Avisos', naoLidos, 'novo(s)', 'avisos')}
      </div>
    </div>`;
}

// ---------------------------------------------------------------------------
// Resumo das contas: os números de cada jogo
// ---------------------------------------------------------------------------

const item = (rot, val, cls = '') => `<div class="ini-num ${cls}" title="${esc(`${rot}: ${val}`)}"><span>${rot}</span><b>${esc(val)}</b></div>`;
const porH = (v, ms) => (v != null && ms > 60000 ? v * 3600000 / ms : null);
const chipsDrops = (lista, max = 6) => (lista && lista.length
  ? `<div class="ini-drops">${lista.slice(0, max).map((x) => `<span class="ini-drop" title="${esc(x.nome)}">${x.ico ? `<img src="${esc(x.ico)}" alt="">` : `<i>${typeof dropIcone === 'function' ? dropIcone(x.nome) : '📦'}</i>`}<b>${short(x.n)}</b></span>`).join('')}${lista.length > max ? `<span class="ini-drop mais">+${lista.length - max}</span>` : ''}</div>`
  : '');

function numerosDoJogo(v) {
  const r = v.resumo;
  if (!r || !r.d || !r.d.ok) {
    const onde = r && r.d && r.d.where;
    const msg = !v.ready ? 'Abrindo o jogo…'
      : onde === 'normal' ? 'Ponha a conta em Eco para ver o relatório da sessão'
        : onde === 'sem-sessao' ? 'Comece uma caçada para ver o resumo'
          : r ? 'Entre no jogo para ver o resumo' : 'Lendo o jogo…';
    return `<div class="ini-sub muted">${msg}</div>`;
  }
  const d = r.d;
  if (r.kind === 'pokemoon') {
    const rmt = typeof rmtHora === 'function' ? rmtHora(d.goldHour) : null;
    const drops = (d.loot || []).map((x) => ({ nome: x.name, n: x.count }));
    return `<div class="ini-sub">${esc(d.trainer || '')}${d.trainerLevel != null ? ` · nível ${fmt(d.trainerLevel)}` : ''}${d.hunt ? ` · ${esc(d.hunt)}` : ''}</div>
      ${d.xpPct != null ? `<div class="ini-xp" title="XP do treinador"><i style="width:${Math.max(0, Math.min(100, d.xpPct))}%"></i><span>${d.xpPct}%</span></div>` : ''}
      <div class="ini-nums">
        ${item('XP/h', d.xpHour != null ? short(d.xpHour) : '—')}
        ${item('Saldo/h', d.goldHour != null ? short(d.goldHour) : '—')}
        ${rmt != null && typeof brl === 'function' ? item('RMT/h', brl(rmt), 'rmt') : item('Ouro', short(d.gold))}
        ${item('Abates', short(d.kills))}
        ${item('Shinies', fmt(d.shinies))}
        ${item('Sessão', d.secs != null ? hm(d.secs * 1000) : '—')}
      </div>${chipsDrops(drops)}`;
  }
  if (r.kind === 'tibidle') {
    return `<div class="ini-sub">Nível ${esc(d.nivel || '—')}${d.hunt ? ` · ${esc(d.hunt)}` : ''}</div>
      <div class="ini-nums">
        ${item('EXP/h', d.xpH || '—')}
        ${item('Lucro/h', d.lucroH || '—')}
        ${item('Ouro', d.ouro || '—')}
        ${item('Sessão', d.sessao || '—')}
      </div>${d.boost ? `<div class="ini-tag">🚀 ${esc(d.boost)}</div>` : ''}`;
  }
  if (r.kind === 'pokeidle') {
    return `<div class="ini-sub">${esc(d.nick || '')}${d.estado ? ` · ${esc(d.estado)}` : ''} · sessão ${hm(d.ms)}</div>
      <div class="ini-nums">
        ${item('XP/h', short(porH(d.xpT, d.ms)))}
        ${item('XP Poké/h', short(porH(d.xpP, d.ms)))}
        ${item('Ouro/h', short(porH(d.gold, d.ms)))}
        ${item('Abates', short(d.abates))}
        ${item('Capturas', short(d.capturas))}
        ${item('Shinies pegos', `${fmt(d.shinies)} de ${fmt(d.shVistos)}`, d.shinies ? 'shiny' : '')}
      </div>${chipsDrops(d.drops)}`;
  }
  if (r.kind === 'pokeafk') {
    const t = (rot) => { const x = (d.tiles || []).find((y) => y.l === rot) || {}; return { v: (x.v || '').replace(/\/h$/, ''), s: x.s || '' }; };
    const ultra = d.rows && d.rows.length;
    const row = (rot) => { const x = (d.rows || []).find((y) => y.l === rot); return x ? x.v : '—'; };
    return `<div class="ini-sub">${d.hunting ? 'Caçando' : 'Pausada'}${d.place ? ` · ${esc(d.place)}` : ''}${d.clock ? ` · sessão ${esc(d.clock)}` : ''}</div>
      <div class="ini-nums">
        ${ultra ? item('XP', row('XP do treinador')) : item('XP/h', t('XP do treinador').v || '—')}
        ${ultra ? item('XP Poké', row('XP do Pokémon')) : item('XP Poké/h', t('XP do Pokémon').v || '—')}
        ${ultra ? item('₽ saldo', row('₽ (saldo)')) : item('₽/h', t('₽ (saldo)').v || '—')}
        ${ultra ? item('Shinies vistos', row('Shinies vistos')) : item('Abates/h', t('Abates').v || '—')}
        ${ultra ? item('Shinies pegos', row('Shinies capturados')) : item('Capturas/h', t('Capturas').v || '—')}
        ${ultra ? item('Drops raros', row('Drops raros')) : item('Abates', (t('Abates').s || '—').replace(' na sessão', ''))}
      </div>${d.caps && d.caps.length ? `<div class="ini-caps">${d.caps.slice(0, 5).map((c) => `<span class="${c.shiny ? 'shiny' : ''}">${esc(c.n)} <small>${esc(c.lv)}</small></span>`).join('')}</div>` : ''}`;
  }
  return '';
}

function contaHtml(p) {
  const v = views.get(p.id);
  const g = gameById(p.gameId);
  const [st, stLabel] = v ? statusOf(v) : ['frozen', 'Fechada'];
  const m = v && v.wcId != null && ultimaMetrica ? ultimaMetrica.byWc[v.wcId] : null;
  return `
    <button type="button" class="ini-conta st-${st}" data-conta="${esc(p.id)}" title="Abrir ${esc(p.name)}">
      <div class="ini-conta-top">
        <span class="ini-ico" data-game="${esc(p.gameId)}"></span>
        <div class="ini-conta-nome"><b>${esc(p.name)}</b><small>${esc(g ? g.name : '')}</small></div>
        <span class="ini-st">${esc(stLabel)}</span>
      </div>
      ${numerosDoJogo(v || {})}
      <div class="ini-conta-pe">${m ? `CPU ${m.cpu.toFixed(1)}% · ${memTxt(m.memMB)}` : 'sem uso medido'}</div>
    </button>`;
}

function contasHtml() {
  if (!cfg.panels.length) return '<div class="ini-vazio">Nenhuma conta aberta ainda.</div>';
  // Agrupa por jogo, na ordem do catálogo.
  const grupos = cfg.games.map((g) => ({ g, contas: cfg.panels.filter((p) => p.gameId === g.id) })).filter((x) => x.contas.length);
  return grupos.map(({ g, contas }) => `
    <div class="ini-grupo">
      <div class="ini-grupo-tit"><span class="ini-ico" data-game="${esc(g.id)}"></span>${esc(g.name)}<small>${contas.length} conta(s)</small></div>
      <div class="ini-contas">${contas.map(contaHtml).join('')}</div>
    </div>`).join('');
}

// ---------------------------------------------------------------------------
// Monitor, lives e opções das lives
// ---------------------------------------------------------------------------

function gauge(pct, rot, val, sub, cor) {
  const p = Math.max(0, Math.min(100, pct || 0));
  return `<div class="ini-gauge" style="--p:${p};--c:${cor}"><div class="ini-gauge-arc"><b>${val}</b><span>${rot}</span></div><small>${sub}</small></div>`;
}

function monitorHtml() {
  const m = ultimaMetrica;
  if (!m) return '<div class="ini-card"><h3>Monitor</h3><p class="ini-vazio">Medindo…</p></div>';
  const cores = (m.sys && m.sys.cores) || 1;
  const memSys = m.sys ? m.sys.total / 1048576 : 0;
  // Memória por parte: contas (painéis), lives (páginas abertas) e o resto do app.
  let contas = 0; let lives = 0;
  for (const v of views.values()) { const d = v.wcId != null ? m.byWc[v.wcId] : null; if (d) contas += d.memMB; }
  for (const lv of liveViews.values()) { const d = lv.wcId != null ? m.byWc[lv.wcId] : null; if (d) lives += d.memMB; }
  const app = Math.max(0, m.total.memMB - contas - lives);
  const tot = Math.max(1, contas + lives + app);
  const barra = [['contas', contas], ['lives', lives], ['app', app]].map(([k, mb]) => `<i class="${k}" style="width:${(mb / tot) * 100}%"></i>`).join('');
  return `
    <div class="ini-card ini-monitor">
      <h3>Monitor <small>ao vivo · a cada 5 s</small></h3>
      <div class="ini-gauges">
        ${gauge(m.total.cpu / cores, 'CPU', `${(m.total.cpu / cores).toFixed(1)}%`, `de ${cores} núcleos`, 'var(--accent)')}
        ${gauge(memSys ? (m.total.memMB / memSys) * 100 : 0, 'RAM', memTxt(m.total.memMB), memSys ? `${((m.total.memMB / memSys) * 100).toFixed(1)}% de ${memTxt(memSys)}` : '', '#38bdf8')}
      </div>
      <div class="ini-membar">${barra}</div>
      <ul class="ini-memleg">
        <li><i class="contas"></i>Contas<b>${memTxt(contas)}</b></li>
        <li><i class="lives"></i>Lives<b>${memTxt(lives)}</b></li>
        <li><i class="app"></i>MultiIdle<b>${memTxt(app)}</b></li>
      </ul>
    </div>`;
}

// Farming separado por jogo e por conta, com os canais de cada conta.
function farmingHtml() {
  const lives = [...liveViews.values()];
  const tw = somaPts(lives.filter((lv) => lv.site === 'twitch'), 'twitch');
  const kk = somaPts(lives.filter((lv) => lv.site === 'kick'), 'kick');
  const comLives = cfg.panels.filter((p) => lives.some((lv) => lv.p.id === p.id));
  const grupos = cfg.games.map((g) => ({ g, contas: comLives.filter((p) => p.gameId === g.id) })).filter((x) => x.contas.length);
  const corpo = grupos.length
    ? grupos.map(({ g, contas }) => `
      <div class="farm-jogo">
        <div class="farm-jogo-tit"><span class="ini-ico" data-game="${esc(g.id)}"></span>${esc(g.name)}</div>
        ${contas.map((p) => `
          <div class="farm-conta">
            <b class="farm-conta-nome">${esc(p.name)}</b>
            ${lives.filter((lv) => lv.p.id === p.id).map((lv) => {
              const ganho = pontosHoje(lv);
              return `<div class="farm-live${lv.loggedIn === false ? ' warn' : ''}">${siteIco(lv.site)}<span class="ch" title="${esc(lv.channel)}">${esc(lv.channel)}</span>${lv.loggedIn === false ? '<small class="erro">sem login</small>' : ganho ? `<small>+${fmt(ganho)}</small>` : ''}<b>${lv.balance != null ? short(lv.balance) : '…'}</b></div>`;
            }).join('')}
          </div>`).join('')}
      </div>`).join('')
    : '<p class="ini-vazio">Nenhuma live farmando agora.</p>';
  return `
    <div class="ini-card ini-farm">
      <h3>Farming</h3>
      <div class="ini-farm-hoje"><div>${siteIco('twitch')}<b>+${fmt(tw)}</b><small>pontos hoje</small></div><div>${siteIco('kick')}<b>+${fmt(kk)}</b><small>pontos hoje</small></div></div>
      <div class="farm-lista">${corpo}</div>
    </div>`;
}

function opcoesLivesHtml() {
  if (typeof livesOpc !== 'function') return '';
  const o = livesOpc();
  return `
    <div class="ini-card ini-opc">
      <h3>Lives <small>você liga o que quiser</small></h3>
      ${LIVES_OPC.map((x) => `
        <label class="opc${x.fixo ? ' fixo' : ''}" title="${esc(x.desc)}">
          <span><b>${esc(x.nome)}</b><small>${esc(x.desc)}</small></span>
          <span class="switch"><input type="checkbox" data-lopc="${x.id}" ${x.fixo || o[x.id] ? 'checked' : ''} ${x.fixo ? 'disabled' : ''}><i></i></span>
        </label>`).join('')}
    </div>`;
}

// ---------------------------------------------------------------------------
// Desenho e atualização
// ---------------------------------------------------------------------------

function renderInicio() {
  const box = $('#inicio');
  if (!box) return;
  box.hidden = !inicioAtivo();
  if (box.hidden) return;
  const scroll = box.scrollTop;
  if (inicioAba === 'ext' && typeof extPaginaHtml === 'function') {
    const link = box.querySelector('#extp-link');
    const digitado = link ? link.value : '';
    box.innerHTML = extPaginaHtml();
    if (digitado && box.querySelector('#extp-link')) box.querySelector('#extp-link').value = digitado;
    trocarIcones(box);
    box.scrollTop = scroll;
    return;
  }
  box.innerHTML = `
    ${heroHtml()}
    <div class="ini-cols">
      <section class="ini-main"><div class="ini-sec-tit">Resumo das contas <small>${cfg.panels.length} conta(s)</small></div>${contasHtml()}</section>
      <aside class="ini-side">${monitorHtml()}${farmingHtml()}${opcoesLivesHtml()}</aside>
    </div>`;
  trocarIcones(box);
  box.scrollTop = scroll;
}

// Ícones dos jogos (os mesmos da barra lateral).
function trocarIcones(box) {
  for (const el of box.querySelectorAll('.ini-ico[data-game]')) {
    const g = gameById(el.dataset.game);
    if (g) el.replaceWith(Object.assign(gameIcon(g), { className: 'game-icon ini-ico' }));
  }
}

// Números dos jogos: lê de cada conta (só com o Início aberto).
async function lerJogos() {
  if (inicioLendo || !inicioAtivo() || typeof lerResumoJogo !== 'function') return;
  inicioLendo = true;
  try { await Promise.all([...views.values()].map((v) => lerResumoJogo(v).catch(() => null))); } finally { inicioLendo = false; }
  renderInicio();
}

async function contarExtensoes() {
  const list = await api.extList().catch(() => null);
  extLigadas = Array.isArray(list) ? list.filter((x) => x.on).length : null;
}

function initInicio() {
  $('#game-home').addEventListener('click', () => abrirInicio('inicio'));
  if ($('#game-ext')) $('#game-ext').addEventListener('click', () => abrirInicio('ext'));
  $('#inicio').addEventListener('change', (e) => {
    const lo = e.target.closest('[data-lopc]');
    if (lo && typeof livesOpcMudar === 'function') { livesOpcMudar(lo.dataset.lopc, lo.checked); return; }
    if (typeof extMudou === 'function') extMudou(e);
  });
  $('#inicio').addEventListener('click', (e) => {
    if (inicioAba === 'ext' && typeof extClique === 'function' && extClique(e)) return;
    const conta = e.target.closest('[data-conta]');
    if (conta) { abrirContaDoInicio(conta.dataset.conta); return; }
    const act = e.target.closest('[data-act]');
    if (!act) return;
    if (act.dataset.act === 'avisos' && typeof abrirAvisos === 'function') abrirAvisos();
    if (act.dataset.act === 'ext') abrirInicio('ext');
  });
  contarExtensoes();
  let n = 0;
  inicioTimer = setInterval(() => {
    if (!inicioAtivo() || document.hidden || inicioAba === 'ext') return;
    n += 1;
    if (n % 2 === 0) lerJogos(); else renderInicio();
    if (n % 12 === 0) contarExtensoes();
  }, INICIO_EVERY);
  if (inicioAtivo()) { renderInicio(); lerJogos(); }
}
