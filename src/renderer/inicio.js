'use strict';

/* global cfg, views, $, esc, gameById, gameIcon, statusOf, liveViews, SITE_NAME, rmtHora, brl,
   avisosNaoLidos, abrirAvisos, short, fmt, selectGame, focusPanel, layout, save, api,
   lerResumoJogo, ecoLivre, ultimaMetrica, objLer, dropIcone, refreshLives, livesOpc, LIVES_OPC */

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
  const titulo = travadas ? `${travadas} conta(s) travada(s)` : contas ? 'Tudo rodando' : 'Bem-vindo ao Grindeck';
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

// Está no jogo, mas sem números para mostrar.
const AVISO_NUMEROS = {
  normal: 'Ponha a conta em Eco para ver o relatório da sessão',
  'sem-sessao': 'Comece uma caçada para ver o resumo',
  'premium-pokehunt': 'O Hunt Analyzer do PokeHunt precisa do Premium',
};

function numerosDoJogo(v) {
  const r = v.resumo;
  if (!r || !r.d || !r.d.ok) {
    const onde = r && r.d && r.d.where;
    const msg = !v.ready ? 'Abrindo o jogo…'
      : AVISO_NUMEROS[onde] ? AVISO_NUMEROS[onde]
          : onde === 'antes-play' ? 'Clique em Play no jogo para ver o resumo'
          : onde === 'sem-analyzer' ? 'Abra o Hunt Analyzer no jogo para ver o resumo'
          : onde === 'premium' ? 'O Hunt Analyzer do Huntera precisa do Premium'
          : onde === 'login' ? 'Faça o login: clique em "Ver jogo"'
          : onde === 'entrada' ? 'Parece que falta entrar no jogo: clique em "Ver jogo"'
          : r ? 'Entre no jogo para ver o resumo' : 'Lendo o jogo…';
    return `<div class="ini-sub muted">${msg}</div>`;
  }
  const d = r.d;
  if (d.generico) return `<div class="ini-sub${AVISO_NUMEROS[d.aviso] ? ' muted' : ''}">${esc(AVISO_NUMEROS[d.aviso] || d.titulo || '')}</div>`;
  if (r.kind === 'pokehunt') {
    return `<div class="ini-sub"><span>Caçando</span></div>
      <div class="ini-nums">
        ${item('Sessão', d.sessao)}
        ${item('Próx. nível', d.proxNivel || '—')}
        ${item('Ouro/h', curto(d.ouroH))}
        ${item('Gasto/h', curto(d.gastoH))}
        ${item('Abates', curto(d.abates))}
        ${item('Saldo', curto(d.saldo))}
      </div>${chipsDrops(d.drops)}`;
  }
  if (r.kind === 'grandline') {
    return `<div class="ini-sub"><span>Caçando</span>${d.mapa ? ` · <span>${esc(d.mapa)}</span>` : ''}</div>
      <div class="ini-nums">
        ${item('Sessão', d.sessao)}
        ${item('Nível', d.nivel || '—')}
        ${item('Ilha', d.ilha || '—')}
        ${item('XP conta/h', curto(d.contaXpH))}
        ${item('Baús/h', curto(d.bausH))}
        ${item('Dano/h', curto(d.danoH))}
      </div>${d.equipe && d.equipe.length ? `<div class="ini-caps">${d.equipe.map((c) => `<span>${esc(c.nome)} <small>${esc(c.nivel)}</small></span>`).join('')}</div>` : ''}`;
  }
  if (r.kind === 'valoridle') {
    return `<div class="ini-sub">${[d.soneca ? 'Modo soneca' : '', d.lugar].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join(' · ')}</div>
      <div class="ini-nums">
        ${item('Dificuldade', d.dif || '—')}
        ${item('Fase', d.fase || '—')}
        ${item('Poder', short(d.poder))}
        ${item('Ouro', short(d.ouro))}
        ${item('Diamantes', short(d.dia))}
        ${item('Baús', short(d.baus))}
      </div>`;
  }
  if (r.kind === 'farmricochet') {
    const h = (k) => { const x = porHoraFarm(v, k); return x == null ? '—' : short(x); };
    const cheios = FARM_REC.filter(([k]) => d.rec[k] && d.rec[k].cheio);
    return `<div class="ini-sub">${esc([d.nome, d.fase].filter(Boolean).join(' · '))}</div>
      <div class="ini-nums">
        ${item('Ouro', curto(d.rec.ouro.total))}
        ${item('Planta', curto(d.rec.planta.total))}
        ${item('Madeira', curto(d.rec.madeira.total))}
        ${item('Pedra', curto(d.rec.pedra.total))}
        ${item('Pedra/h', h('pedra'))}
        ${item('Gemas', curto(d.rec.gemas.total))}
      </div>${cheios.length ? `<div class="ini-tag">📦 <span>Armazém cheio:</span> ${cheios.map(([, rot]) => `<span>${rot}</span>`).join(', ')}</div>` : ''}`;
  }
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
  if (r.kind === 'huntera') {
    return `<div class="ini-sub">Caçando${d.sessao ? ` · sessão ${esc(d.sessao)}` : ''}${d.proxNivel ? ` · próximo nível ${esc(d.proxNivel)}` : ''}</div>
      <div class="ini-nums">
        ${item('EXP/h', d.xpH || '—')}
        ${item('Saldo/h', d.saldoH || '—')}
        ${item('Ouro/h', d.ouroH || '—')}
        ${item('Abates', d.abates || '—')}
        ${item('Gasto/h', d.gastoH || '—')}
        ${item('Saldo', d.saldo || '—')}
      </div>`;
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

// ---------------------------------------------------------------------------
// Minicurvas: guarda uma amostra de cada conta a cada leitura (10 s), até 30 min.
// ---------------------------------------------------------------------------

const HIST_MAX = 180;
const histContas = new Map(); // id da conta -> [{ t, xp, gold, terc }]

// "00:12:34" ou "1:02:03" -> segundos
function segundos(t) {
  const m = String(t || '').match(/(\d+):(\d{2})(?::(\d{2}))?/);
  if (!m) return 0;
  return m[3] != null ? (+m[1]) * 3600 + (+m[2]) * 60 + (+m[3]) : (+m[1]) * 60 + (+m[2]);
}

// "1,64M", "141.8k", "+12,9 mil", "3.410" -> número (null se não der).
function numDe(x) {
  if (typeof x === 'number') return Number.isFinite(x) ? x : null;
  if (typeof x !== 'string') return null;
  const m = x.replace(/[^\d.,+\-a-zA-Z]/g, '').replace(/^[a-zA-Z]+/, '').match(/^[+]?(-?[\d.,]+)(kk|k|mil|mm|mi|m|bi|b)?/i);
  if (!m) return null;
  let n = m[1];
  if (/,\d{1,2}$/.test(n)) n = n.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(n)) n = n.replace(/\./g, '');
  else n = n.replace(/,/g, '');
  const v = parseFloat(n);
  if (!Number.isFinite(v)) return null;
  const mult = { k: 1e3, kk: 1e6, mil: 1e3, m: 1e6, mi: 1e6, mm: 1e6, b: 1e9, bi: 1e9 }[(m[2] || '').toLowerCase()] || 1;
  return v * mult;
}

const curto = (x) => { const n = numDe(x); return n == null ? '—' : short(n); };

// Ganho por hora medido pelo app, para o jogo que só mostra o total: soma o que subiu
// nos últimos 30 min (gastar não conta como perda). Só responde depois de 2 min.
const ganhos = new Map(); // "conta:recurso" -> [{ t, soma, total }]
function anotarGanho(chave, total) {
  if (total == null) return;
  const h = ganhos.get(chave) || [];
  const u = h[h.length - 1];
  h.push({ t: Date.now(), total, soma: u ? u.soma + Math.max(0, total - u.total) : 0 });
  while (h.length > 2 && Date.now() - h[0].t > 1800000) h.shift();
  ganhos.set(chave, h);
}
// "passo": o jogo mostra o total arredondado (45,6M anda de 100 mil em 100 mil). Espera juntar
// uns pulos desses, ou 15 min, para um pulo só não virar um ganho enorme.
function ganhoHora(chave, passo = 0) {
  const h = ganhos.get(chave) || [];
  const ms = h.length > 1 ? h[h.length - 1].t - h[0].t : 0;
  const soma = ms ? h[h.length - 1].soma - h[0].soma : 0;
  return ms >= 120000 && (soma >= passo * 5 || ms >= 900000) ? soma * 3600000 / ms : null;
}

// Farm Ricochet: vale o ganho por segundo que o jogo mostra; sem ele, o medido pelo app.
const FARM_REC = [['ouro', 'Ouro'], ['planta', 'Planta'], ['madeira', 'Madeira'], ['pedra', 'Pedra']];
function porHoraFarm(v, k) {
  const s = numDe(v.resumo.d.rec[k].porS);
  return s ? s * 3600 : ganhoHora(`${v.p.id}:${k}`);
}

// As três medidas de cada jogo: XP/h, lucro/h e uma terceira ("xpRot" troca o nome da primeira).
function medidasDoJogo(v) {
  const r = v && v.resumo;
  if (!r || !r.d || !r.d.ok) return null;
  const d = r.d;
  if (r.kind === 'pokehunt') {
    const seg = segundos(d.sessao); const ab = numDe(d.abates);
    return { xp: numDe(d.xpH), gold: numDe(d.saldoH), goldRot: 'Saldo/h', terc: seg > 60 && ab != null ? ab * 3600 / seg : null, tercRot: 'Abates/h' };
  }
  if (r.kind === 'grandline') return { xp: numDe(d.xpH), gold: numDe(d.berriesH), goldRot: 'Berries/h', terc: numDe(d.abatesH), tercRot: 'Abates/h' };
  if (r.kind === 'valoridle') {
    return { xp: d.xpH, gold: d.soneca ? null : ganhoHora(`${v.p.id}:ouro`, d.passo), goldRot: 'Ouro/h', terc: d.dps, tercRot: 'DPS' };
  }
  if (r.kind === 'farmricochet') {
    return { xp: porHoraFarm(v, 'planta'), xpRot: 'Planta/h', gold: porHoraFarm(v, 'ouro'), goldRot: 'Ouro/h', terc: porHoraFarm(v, 'madeira'), tercRot: 'Madeira/h' };
  }
  if (r.kind === 'pokemoon') {
    return { xp: numDe(d.xpHour), gold: numDe(d.goldHour), goldRot: 'Saldo/h', terc: d.secs > 60 ? numDe(d.kills) * 3600 / d.secs : null, tercRot: 'Abates/h' };
  }
  if (r.kind === 'pokeidle') {
    return { xp: porH(d.xpT, d.ms), gold: porH(d.gold, d.ms), goldRot: 'Ouro/h', terc: d.abates > 0 ? (d.capturas / d.abates) * 100 : null, tercRot: 'Capturas por abate', pct: true };
  }
  if (r.kind === 'huntera') {
    const seg = segundos(d.sessao);
    const ab = numDe(d.abates);
    return { xp: numDe(d.xpH), gold: numDe(d.saldoH), goldRot: 'Saldo/h', terc: seg > 60 && ab != null ? ab * 3600 / seg : null, tercRot: 'Abates/h' };
  }
  if (r.kind === 'pokeafk' && d.rows && d.rows.length) {
    const ph = (re) => { const x = d.rows.find((y) => re.test(y.l)); return x ? numDe(x.ph) : null; };
    return { xp: ph(/xp.*trein/i), gold: ph(/gold|ouro|₽|saldo/i), goldRot: 'Ouro/h', terc: ph(/xp.*pok/i), tercRot: 'XP Poké/h' };
  }
  if (r.kind === 'pokeafk' && !(d.rows && d.rows.length)) {
    const t = (rot) => { const x = (d.tiles || []).find((y) => y.l === rot) || {}; return numDe((x.v || '').replace(/\/h$/, '')); };
    return { xp: t('XP do treinador'), gold: t('₽ (saldo)'), goldRot: '₽/h', terc: t('Capturas'), tercRot: 'Capturas/h' };
  }
  if (r.kind === 'tibidle') return { xp: numDe(d.xpH), gold: numDe(d.lucroH), goldRot: 'Lucro/h', terc: null, tercRot: '' };
  return null;
}

// Jogo sem leitura de números: guarda o uso do PC da conta para as curvas do cartão.
const histPc = new Map(); // id da conta -> [{ t, cpu, mem }]
const usoDaConta = (v) => (v && v.wcId != null && ultimaMetrica ? ultimaMetrica.byWc[v.wcId] || null : null);
function guardarUso(p, v) {
  const m = usoDaConta(v);
  if (!m) return;
  const h = histPc.get(p.id) || [];
  if (h.length && Date.now() - h[h.length - 1].t < 4500) return;
  h.push({ t: Date.now(), cpu: m.cpu, mem: m.memMB });
  if (h.length > HIST_MAX) h.splice(0, h.length - HIST_MAX);
  histPc.set(p.id, h);
}
const tempoAberta = (v) => (v && v.abertaEm ? hm(Date.now() - v.abertaEm) : '—');
function quadrosPc(p, v) {
  const m = usoDaConta(v);
  const h = histPc.get(p.id) || [];
  const q = (cls, rot, val, svg) => `<div class="ini-tile ${cls}"><small>${rot}</small><b>${val}</b>${svg}</div>`;
  return `<div class="ini-tiles">${q('xp', 'CPU', m ? `${m.cpu.toFixed(1).replace('.', ',')}%` : '—', curva(h.map((x) => x.cpu), 5))}${q('gold', 'Memória', m ? memTxt(m.memMB) : '—', curva(h.map((x) => x.mem), Math.max(1, ...h.map((x) => x.mem)) * 1.3))}${q('cap', 'Tempo aberto', tempoAberta(v), v.abertaEm ? `<small>desde ${horaCurta(v.abertaEm)}</small>` : '')}</div>`;
}

function guardarAmostra(p, v) {
  if (v && v.resumo && v.resumo.d && v.resumo.d.generico) { guardarUso(p, v); return; }
  if (v && v.resumo && v.resumo.d.ok && v.resumo.t !== v.ganhoLido) {
    v.ganhoLido = v.resumo.t;
    const d = v.resumo.d;
    if (v.resumo.kind === 'farmricochet') for (const [k] of FARM_REC) anotarGanho(`${p.id}:${k}`, numDe(d.rec[k].total));
    if (v.resumo.kind === 'valoridle') anotarGanho(`${p.id}:ouro`, d.ouro);
  }
  const md = medidasDoJogo(v);
  if (!md || (md.xp == null && md.gold == null)) return;
  const h = histContas.get(p.id) || [];
  if (h.length && Date.now() - h[h.length - 1].t < 8000) return;
  h.push({ t: Date.now(), xp: md.xp, gold: md.gold, terc: md.terc });
  if (h.length > HIST_MAX) h.splice(0, h.length - HIST_MAX);
  histContas.set(p.id, h);
}

// Curva suave em SVG (100 x 34, estica na largura do quadro). Com "topo", a escala começa
// no zero e vai pelo menos até ele (uso do PC: variação pequena não parece um pico).
function curva(vals, topo = 0) {
  const pts = vals.filter((x) => Number.isFinite(x));
  if (pts.length < 2) return '<svg viewBox="0 0 100 34" preserveAspectRatio="none"><path d="M0,30 L100,30" stroke="currentColor" stroke-opacity=".25" stroke-dasharray="2 3" fill="none" vector-effect="non-scaling-stroke"/></svg>';
  const mn = topo ? 0 : Math.min(...pts); const mx = Math.max(topo, ...pts); const sp = (mx - mn) || Math.abs(mx) * 0.01 || 1;
  const xy = pts.map((y, i) => [(i / (pts.length - 1)) * 100, 31 - ((y - mn) / sp) * 26]);
  let d = `M${xy[0][0].toFixed(1)},${xy[0][1].toFixed(1)}`;
  for (let i = 1; i < xy.length; i++) {
    const [x0, y0] = xy[i - 1]; const [x1, y1] = xy[i]; const mxp = ((x0 + x1) / 2).toFixed(1);
    d += ` C${mxp},${y0.toFixed(1)} ${mxp},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
  }
  return `<svg viewBox="0 0 100 34" preserveAspectRatio="none"><path d="${d} L100,34 L0,34Z" fill="var(--c)" fill-opacity=".18"/><path d="${d}" fill="none" stroke="var(--c)" stroke-width="1.6" vector-effect="non-scaling-stroke"/></svg>`;
}

function quadrosHtml(p, v) {
  if (v && v.resumo && v.resumo.d && v.resumo.d.generico) return v.resumo.d.ok || v.resumo.d.where === 'entrada' ? quadrosPc(p, v) : '';
  const md = medidasDoJogo(v);
  if (!md) return '';
  const h = histContas.get(p.id) || [];
  // Variação: média dos últimos 2 min contra os 6 min anteriores.
  const varia = (k) => {
    const agora = Date.now();
    const rec = h.filter((x) => agora - x.t <= 120000 && Number.isFinite(x[k])).map((x) => x[k]);
    const ant = h.filter((x) => agora - x.t > 120000 && agora - x.t <= 480000 && Number.isFinite(x[k])).map((x) => x[k]);
    if (!rec.length || !ant.length) return '';
    const a = rec.reduce((s, x) => s + x, 0) / rec.length; const b = ant.reduce((s, x) => s + x, 0) / ant.length;
    if (!b) return '';
    const pc = Math.round(((a - b) / Math.abs(b)) * 100);
    return pc ? `<em class="${pc > 0 ? 'sobe' : 'desce'}">${pc > 0 ? '+' : ''}${pc}%</em>` : '';
  };
  const val = (x, pct) => (x == null ? '—' : pct ? `${x.toFixed(1).replace('.', ',')}%` : short(x));
  const q = (cls, rot, k, pct) => `<div class="ini-tile ${cls}"><small>${rot}</small><b>${val(md[k], pct)}${varia(k)}</b>${curva(h.map((x) => x[k]))}</div>`;
  return `<div class="ini-tiles">${q('xp', md.xpRot || 'XP/h', 'xp')}${q('gold', md.goldRot, 'gold')}${md.tercRot ? q('cap', md.tercRot, 'terc', md.pct) : '<div></div>'}</div>`;
}

// ---------------------------------------------------------------------------
// Eventos recentes de cada conta (só nesta sessão do app, até 20 por conta)
// ---------------------------------------------------------------------------

const EVT_MAX = 20;
const evtContas = new Map(); // id -> { lista: [{ t, ico, txt }], st, shinies, caps }

function evento(id, ico, txt) {
  const e = evtContas.get(id) || { lista: [] };
  e.lista.unshift({ t: Date.now(), ico, txt });
  if (e.lista.length > EVT_MAX) e.lista.length = EVT_MAX;
  evtContas.set(id, e);
}

// Compara com a última vez: estado, shinies e capturas.
function conferirEventos(p, v, st, stLabel) {
  const e = evtContas.get(p.id) || { lista: [] };
  evtContas.set(p.id, e);
  if (e.st && e.st !== st) {
    const ico = { crash: '⚠️', frozen: '⏸', eco: '🌿' }[st] || '▶️';
    evento(p.id, ico, st === 'crash' ? 'A conta travou' : `Agora: ${stLabel}`);
  }
  e.st = st;
  const r = v && v.resumo;
  if (!r || !r.d || !r.d.ok) return;
  const d = r.d;
  const sh = d.shinies != null ? Number(d.shinies) : null;
  if (sh != null && Number.isFinite(sh)) {
    if (e.shinies != null && sh > e.shinies) evento(p.id, '✨', `Shiny! (${fmt(sh)} na sessão)`);
    e.shinies = sh;
  }
  if (r.kind === 'pokeafk' && Array.isArray(d.caps) && d.caps.length) {
    const ult = `${d.caps[0].n}|${d.caps[0].lv}`;
    if (e.caps != null && ult !== e.caps) evento(p.id, d.caps[0].shiny ? '✨' : '🎯', `Capturou ${d.caps[0].n} ${d.caps[0].lv || ''}`.trim());
    e.caps = ult;
  } else if (d.capturas != null) {
    const c = Number(d.capturas);
    if (e.caps != null && c > e.caps) evento(p.id, '🎯', `+${fmt(c - e.caps)} captura(s)`);
    e.caps = c;
  }
}

const horaCurta = (t) => new Date(t).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });

function eventosHtml(id, max = 3) {
  const e = evtContas.get(id);
  const l = e ? e.lista.slice(0, max) : [];
  return `<div class="ini-evts">${l.length
    ? l.map((x) => `<div class="ini-evt"><i>${x.ico}</i><span>${esc(x.txt)}</span><small>${horaCurta(x.t)}</small></div>`).join('')
    : '<div class="ini-evt vazio">Nenhum evento ainda</div>'}</div>`;
}

function botoesHtml(p, v) {
  if (!v) return '';
  const pausado = p.cpu === 'frozen';
  const eco = p.cpu === 'eco';
  return `<div class="ini-acoes">
      <button type="button" class="ini-acao" data-cact="pausar">${pausado ? '▶ Retomar' : '⏸ Pausar'}</button>
      <button type="button" class="ini-acao${eco ? ' on' : ''}" data-cact="eco">🌿 Eco</button>
      <button type="button" class="ini-acao" data-cact="mostrar">👁 Mostrar jogo</button>
      <button type="button" class="ini-acao ico" data-cact="recarregar" title="Recarregar">↻</button>
    </div>`;
}

function acaoDoCartao(id, act, doEco = false) {
  const v = views.get(id);
  if (!v) return;
  const p = v.p;
  if (act === 'mostrar') { if (doEco && typeof toggleResumo === 'function') toggleResumo(v); else abrirContaDoInicio(id); return; }
  if (act === 'recarregar') { reloadView(v); evento(id, '↻', 'Recarregada'); }
  if (act === 'pausar') setPanelCpu(v, p.cpu === 'frozen' ? 'normal' : 'frozen');
  if (act === 'eco') setPanelCpu(v, p.cpu === 'eco' ? 'normal' : 'eco');
  renderInicio();
}

// Cartão grande que cobre o jogo quando a conta está em Eco (mesmo padrão do Início).
function ecoCartaoHtml(v) {
  const p = v.p;
  const g = gameById(p.gameId);
  const [st, stLabel] = statusOf(v);
  conferirEventos(p, v, st, stLabel);
  const corpo = quadrosHtml(p, v) + numerosDoJogo(v);
  return `
    <div class="ini-conta eco-grande st-${st}" data-conta="${esc(p.id)}" style="--cor-jogo:${esc((g && g.color) || p.color || '')}">
      <div class="ini-conta-top">
        <span class="ini-ico" data-game="${esc(p.gameId)}"></span>
        <div class="ini-conta-nome"><b>${esc(p.name)}</b><small>${esc(g ? g.name : '')} · modo Eco</small></div>
        <span class="ini-st">${esc(stLabel)}</span>
      </div>
      ${corpo}
      <div class="ini-acoes">
        <button type="button" class="ini-acao" data-cact="pausar">${p.cpu === 'frozen' ? '▶ Retomar' : '⏸ Pausar'}</button>
        <button type="button" class="ini-acao on" data-eco-ver>🎮 Ver jogo</button>
        <button type="button" class="ini-acao ico" data-cact="recarregar" title="Recarregar">↻</button>
      </div>
      <div class="ini-sec-tit eco-evt-tit">Eventos recentes</div>
      ${eventosHtml(p.id, 6)}
      <small class="eco-pe">${ecoLivre(p) ? 'Economia desligada neste jogo: ele roda na velocidade normal atrás deste cartão.' : 'O jogo continua rodando; a tela quase não desenha. Atualiza a cada 5 s.'}</small>
    </div>`;
}

// Lives que esta conta está assistindo agora (só aparece com as lives ligadas na conta).
function livesDaContaHtml(p) {
  if (typeof liveViews === 'undefined' || !p.lives || !p.lives.on) return '';
  const mine = [...liveViews.values()].filter((lv) => lv.p.id === p.id);
  const linhas = mine.map((lv) => {
    const ganho = pontosHoje(lv);
    const extra = lv.loggedIn === false ? '<small class="erro">sem login</small>' : ganho ? `<small>+${fmt(ganho)}</small>` : '';
    return `<div class="farm-live${lv.loggedIn === false ? ' warn' : ''}">${siteIco(lv.site)}<span class="ch" title="${esc(lv.channel)}">${esc(lv.channel)}</span>${extra}<b>${lv.balance != null ? short(lv.balance) : '…'}</b></div>`;
  }).join('');
  return `<div class="ini-lives-conta"><div class="ini-sec-tit">📺 Lives assistidas agora <small>${mine.length}</small></div>${linhas || '<small class="ini-lives-nada">Nenhum canal da lista está ao vivo agora.</small>'}</div>`;
}

function contaHtml(p) {
  const v = views.get(p.id);
  const g = gameById(p.gameId);
  const [st, stLabel] = v ? statusOf(v) : ['frozen', 'Fechada'];
  conferirEventos(p, v, st, stLabel);
  const m = v && v.wcId != null && ultimaMetrica ? ultimaMetrica.byWc[v.wcId] : null;
  return `
    <div class="ini-conta st-${st}" role="button" tabindex="0" data-conta="${esc(p.id)}" title="Abrir ${esc(p.name)}" style="--cor-jogo:${esc((g && g.color) || p.color || '')}">
      <div class="ini-conta-top">
        <span class="ini-ico" data-game="${esc(p.gameId)}"></span>
        <div class="ini-conta-nome"><b>${esc(p.name)}</b><small>${esc(g ? g.name : '')}</small></div>
        <span class="ini-st">${esc(stLabel)}</span>
      </div>
      ${quadrosHtml(p, v || {})}
      ${numerosDoJogo(v || {})}
      ${botoesHtml(p, v)}
      ${livesDaContaHtml(p)}
      ${eventosHtml(p.id)}
      <div class="ini-conta-pe">${m ? `CPU ${m.cpu.toFixed(1)}% · ${memTxt(m.memMB)}` : 'sem uso medido'}</div>
    </div>`;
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
        ${gauge(m.total.cpu, 'CPU', `${m.total.cpu.toFixed(1)}%`, `de ${cores} núcleos`, 'var(--accent)')}
        ${gauge(memSys ? (m.total.memMB / memSys) * 100 : 0, 'RAM', memTxt(m.total.memMB), memSys ? `${((m.total.memMB / memSys) * 100).toFixed(1)}% de ${memTxt(memSys)}` : '', '#38bdf8')}
      </div>
      <div class="ini-membar">${barra}</div>
      <ul class="ini-memleg">
        <li><i class="contas"></i>Contas<b>${memTxt(contas)}</b></li>
        <li><i class="lives"></i>Lives<b>${memTxt(lives)}</b></li>
        <li><i class="app"></i>Grindeck<b>${memTxt(app)}</b></li>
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
  if (esperaClique('renderInicio', renderInicio)) return;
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
  for (const p of cfg.panels) { const v = views.get(p.id); if (v) guardarAmostra(p, v); }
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
    const cact = e.target.closest('[data-cact]');
    if (cact) { const c = cact.closest('[data-conta]'); if (c) acaoDoCartao(c.dataset.conta, cact.dataset.cact); return; }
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
