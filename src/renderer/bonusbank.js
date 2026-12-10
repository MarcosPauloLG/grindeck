'use strict';

/* global cfg, gameById, bonusListOf, titlesOf, save, $ */

// ---------------------------------------------------------------------------
// Prioridade dos bônus e banco de horas
//
// Cada jogo tem uma ordem de bônus (ex.: 1º XP, 2º Drop, 3º Captura). O
// Grindeck soma as horas que ELE resgatou em cada bônus (no PokeIdle e no
// PokeAFK, troca pelas horas lidas do próprio jogo: bonusjogo.js):
// resgatou 1h, soma 1h; o tempo vai descendo sozinho.
// A meta é nenhum bônus desligar.
//   - Emergência: bônus com menos de 1h é resgatado antes de tudo.
//   - Resgata o primeiro bônus da ordem que ainda não está "cheio".
//   - O 1º (ex.: XP) enche em 24h e só volta a ser resgatado quando cai
//     abaixo de 12h. Enquanto ele desce de 24h para 12h, vão os outros.
//   - Os outros (2º, 3º...) enchem em 12h: o 2º vai até 12h, aí passa
//     para o 3º, que também vai até 12h.
//   - Todos cheios: continua resgatando o 1º (no PokeAFK, sem passar de
//     48h, o máximo que o jogo guarda).
// No PokeAFK o bônus da Twitch e o da Kick são o mesmo no jogo (um banco só);
// no PokeIdle cada site tem o seu.
// ---------------------------------------------------------------------------

const HORA = 3600 * 1000;
const BANK_FULL = 24 * HORA;
const BANK_LOW = 12 * HORA;
// Limite de cada bônus: o 1º até 24h, os outros até 12h.
const bankLimit = (i) => (i === 0 ? BANK_FULL : BANK_LOW);
const BANK_URGENTE = 1 * HORA; // abaixo disso o bônus passa na frente (para não desligar)
const BANK_CAP_AFK = 48 * HORA; // o PokeAFK guarda no máximo 48h por bônus

const isPokeAfk = (g) => !!g && (g.id === 'pokeafk' || /pokeafk/i.test(g.url || ''));

function sanitizePrio(x, g) {
  const o = x && typeof x === 'object' ? x : {};
  const def = bonusListOf(g);
  const list = (v) => {
    const arr = (Array.isArray(v) ? v : def).map((t) => String(t || '').trim().slice(0, 120)).filter(Boolean);
    return arr.slice(0, 4);
  };
  return {
    on: o.on === undefined ? def.length > 0 : !!o.on,
    shared: o.shared === undefined ? isPokeAfk(g) : !!o.shared,
    twitch: list(o.twitch),
    kick: list(o.kick),
  };
}

function sanitizeBank(b) {
  const o = b && typeof b === 'object' ? b : {};
  const out = {};
  for (const [k, v] of Object.entries(o)) {
    if (!['all', 'twitch', 'kick'].includes(k) || !v || typeof v !== 'object') continue;
    out[k] = {
      until: (Array.isArray(v.until) ? v.until : []).slice(0, 4).map((n) => Number(n) || 0),
      full: (Array.isArray(v.full) ? v.full : []).slice(0, 4).map((n) => !!n),
      jogo: Math.max(0, Number(v.jogo) || 0), // quando as horas foram lidas do jogo (0 = nunca)
    };
  }
  return out;
}

// Duração do bônus pelo nome: "(3h)", "· 1h", "10h"... sem número = 1h.
const durOf = (title) => { const m = String(title || '').match(/(\d+)\s*h\b/i); return (m ? Number(m[1]) : 1) * HORA; };

const prioOfPanel = (p) => { const g = gameById(p.gameId); return g ? sanitizePrio(g.bonusPrio, g) : null; };
const poolKey = (prio, site) => (prio.shared ? 'all' : site);

function poolOf(p, key, n) {
  p.bonusBank = sanitizeBank(p.bonusBank);
  const pool = p.bonusBank[key] || { until: [], full: [] };
  while (pool.until.length < n) pool.until.push(0);
  while (pool.full.length < n) pool.full.push(false);
  p.bonusBank[key] = pool;
  return pool;
}

// Horas que sobram em cada bônus + atualiza o "cheio":
// 1º: 24h liga, abaixo de 12h desliga. Os outros: cheio a partir de 12h.
function poolStatus(p, prio, site) {
  const list = prio[site];
  const pool = poolOf(p, poolKey(prio, site), list.length);
  const now = Date.now();
  const rem = list.map((_, i) => Math.max(0, (pool.until[i] || 0) - now));
  // Folga de 1 min: "bateu 24h" mesmo que o relógio já tenha andado uns segundos.
  rem.forEach((r, i) => {
    if (r >= bankLimit(i) - 60000) pool.full[i] = true;
    else if (i > 0 || r < BANK_LOW) pool.full[i] = false;
  });
  return { list, pool, rem };
}

// Qual bônus resgatar agora (e os outros, na ordem, se o escolhido não existir no canal).
function chooseBonus(p, site) {
  const prio = prioOfPanel(p);
  if (!prio || !prio.on || !prio[site].length) return null;
  const { list, pool, rem } = poolStatus(p, prio, site);
  const fila = (pick) => [list[pick], ...list.filter((_, i) => i !== pick)];
  // Emergência: nenhum bônus pode desligar. O que tiver menos de 1h vai na frente.
  const urg = list.findIndex((_, i) => rem[i] < BANK_URGENTE);
  if (urg >= 0) return { titles: fila(urg), pick: urg, why: `${shortBonus(list[urg])} com menos de 1h: resgata antes de desligar` };
  let pick = list.findIndex((_, i) => !pool.full[i]);
  if (pick >= 0) {
    const why = pick === 0 ? 'prioridade 1' : `prioridade ${pick + 1} (1º bateu 24h e ainda não caiu de 12h${pick > 1 ? '; os do meio em 12h' : ''})`;
    return { titles: fila(pick), pick, why };
  }
  // Todos cheios: continua no 1º (XP). No PokeAFK o jogo guarda até 48h por
  // bônus; se não cabe, vai o de menos horas que caiba; nenhum cabe, guarda.
  const cabe = (i) => !isPokeAfk(gameById(p.gameId)) || rem[i] + durOf(list[i]) <= BANK_CAP_AFK;
  if (cabe(0)) return { titles: fila(0), pick: 0, why: 'todos cheios: continua no 1º' };
  pick = list.map((_, i) => i).filter(cabe).sort((a, b) => rem[a] - rem[b])[0];
  if (pick === undefined) return { titles: [], why: 'todos perto de 48h (o máximo do PokeAFK): guardando os pontos' };
  return { titles: fila(pick), pick, why: '1º perto de 48h (máximo do PokeAFK): o de menos horas' };
}

// Títulos a tentar no resgate: pela prioridade (se ligada) ou o prêmio fixo da conta.
function redeemTitles(lv) {
  const c = chooseBonus(lv.p, lv.site);
  if (c) {
    if (lv.prioPick !== c.pick) { lv.prioPick = c.pick; lv.rewardsAt = 0; lv.cost = 0; }
    lv.prioWhy = c.why;
    return c.titles;
  }
  return titlesOf(lv.site === 'twitch' ? lv.p.lives.rewardTwitch : lv.p.lives.rewardKick);
}

// Resgatou: soma a duração no banco do bônus resgatado.
// name: o nome do prêmio no canal (pode ser o de 3h quando o canal não tem o de 1h).
function creditBonus(p, site, title, name) {
  const prio = prioOfPanel(p);
  if (!prio || !prio.on) return;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%+]+/g, ' ').trim();
  const i = prio[site].findIndex((t) => norm(t) === norm(title));
  if (i < 0) return;
  const pool = poolOf(p, poolKey(prio, site), prio[site].length);
  const dur = /\d+\s*h\b/i.test(name || '') ? durOf(name) : durOf(title);
  pool.until[i] = Math.max(Date.now(), pool.until[i] || 0) + dur;
  save();
}

// Horas lidas do próprio jogo (bonusjogo.js): trocam a conta do Grindeck pelo
// número real. lido = { XP: ms, Captura: ms, Shiny: ms } (0 = bônus parado).
function bonusDoJogo(p, site, lido) {
  const prio = prioOfPanel(p);
  if (!prio || !prio[site] || !prio[site].length || !lido) return false;
  const pool = poolOf(p, poolKey(prio, site), prio[site].length);
  const agora = Date.now();
  let mudou = false;
  prio[site].forEach((t, i) => {
    const nome = Object.keys(lido).find((k) => k.toLowerCase() === shortBonus(t).toLowerCase());
    if (!nome) return;
    const ate = agora + Math.max(0, Number(lido[nome]) || 0);
    // Só grava se mudou mais de 2 min (o relógio do jogo mostra minutos).
    if (Math.abs((pool.until[i] || 0) - ate) > 120000) { pool.until[i] = ate; mudou = true; }
  });
  pool.jogo = agora;
  poolStatus(p, prio, site);
  save();
  return mudou;
}

const fmtHoras = (ms) => {
  const m = Math.round(ms / 60000);
  if (m >= 48 * 60) return `${Math.floor(m / 1440)}d ${Math.floor((m % 1440) / 60)}h`;
  return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`;
};

// Curto nome do bônus para a tela: "pokeAFK +10% Drop · 1h" -> "Drop".
function shortBonus(t) {
  const s = String(t || '');
  const m = s.match(/\b(XP|Drop|Captura|Capture|Shiny|Ouro|Gold|Loot)\b/i);
  return m ? m[1].replace(/^capture$/i, 'Captura') : s.slice(0, 24);
}

// Barras do banco de horas de uma conta (para a camada "Mostrar lives").
function bankRows(p) {
  const prio = prioOfPanel(p);
  if (!prio || !prio.on) return [];
  const sites = prio.shared ? [['twitch', 'Twitch + Kick']] : [['twitch', 'Twitch'], ['kick', 'Kick']];
  return sites.filter(([s]) => prio[s].length).map(([site, label]) => {
    const { list, pool, rem } = poolStatus(p, prio, site);
    const c = chooseBonus(p, site);
    return {
      label,
      next: c && c.titles.length ? shortBonus(c.titles[0]) : null,
      why: (c ? c.why : '') + (pool.jogo ? ` · horas do jogo (lidas há ${Math.max(0, Math.round((Date.now() - pool.jogo) / 60000))} min)` : ''),
      items: list.map((t, i) => ({ i, name: shortBonus(t), title: t, rem: rem[i], full: pool.full[i] })),
    };
  });
}

function renderBank(p) {
  const box = $('#lives-bank');
  if (!box) return;
  const rows = p ? bankRows(p) : [];
  box.hidden = !rows.length;
  box.replaceChildren(...rows.map((r) => {
    const row = document.createElement('div');
    row.className = 'bank-row';
    const head = document.createElement('div');
    head.className = 'bank-head';
    head.innerHTML = '<b></b><small></small>';
    head.querySelector('b').textContent = `Bônus · ${r.label}`;
    head.querySelector('small').textContent = r.next ? `próximo: ${r.next} — ${r.why}` : r.why;
    row.appendChild(head);
    for (const it of r.items) {
      const cell = document.createElement('div');
      cell.className = `bank-item${it.full ? ' full' : ''}${r.next === it.name ? ' next' : ''}`;
      cell.title = `${it.title}\n${it.i === 0 ? (it.full ? 'Cheio (bateu 24h): volta a resgatar abaixo de 12h' : 'Resgata até 24h') : (it.full ? 'Cheio (12h)' : 'Resgata até 12h')}`;
      cell.innerHTML = '<span></span><b></b><i><em></em></i>';
      cell.querySelector('span').textContent = it.name;
      cell.querySelector('b').textContent = fmtHoras(it.rem);
      cell.querySelector('em').style.width = `${Math.min(100, (it.rem / bankLimit(it.i)) * 100)}%`;
      row.appendChild(cell);
    }
    return row;
  }));
}
