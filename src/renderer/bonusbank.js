'use strict';

/* global cfg, gameById, bonusListOf, titlesOf, save, $ */

// ---------------------------------------------------------------------------
// Prioridade dos bônus e banco de horas
//
// Cada jogo tem uma ordem de bônus (ex.: 1º XP, 2º Drop, 3º Captura). O
// MultiIdle soma as horas que ELE resgatou em cada bônus (não lê o jogo):
// resgatou 1h, soma 1h; o tempo vai descendo sozinho.
//   - Resgata o primeiro bônus da ordem que ainda não está "cheio".
//   - Um bônus fica cheio quando chega a 24h e só volta a ser resgatado
//     quando cai abaixo de 12h. Enquanto o XP desce de 24h para 12h, vai o
//     2º (drop); se o 2º também encher, vai o 3º (captura).
//   - Todos cheios: resgata o de menos horas, sem passar de 48h (o máximo
//     que o jogo guarda); se passaria, guarda os pontos.
// No PokeAFK o bônus da Twitch e o da Kick são o mesmo no jogo (um banco só);
// no PokeIdle cada site tem o seu.
// ---------------------------------------------------------------------------

const HORA = 3600 * 1000;
const BANK_FULL = 24 * HORA;
const BANK_LOW = 12 * HORA;
const BANK_CAP = 48 * HORA;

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

// Horas que sobram em cada bônus + atualiza o "cheio" (24h liga, abaixo de 12h desliga).
function poolStatus(p, prio, site) {
  const list = prio[site];
  const pool = poolOf(p, poolKey(prio, site), list.length);
  const now = Date.now();
  const rem = list.map((_, i) => Math.max(0, (pool.until[i] || 0) - now));
  // Folga de 1 min: "bateu 24h" mesmo que o relógio já tenha andado uns segundos.
  rem.forEach((r, i) => { if (r >= BANK_FULL - 60000) pool.full[i] = true; else if (r < BANK_LOW) pool.full[i] = false; });
  return { list, pool, rem };
}

// Qual bônus resgatar agora (e os outros, na ordem, se o escolhido não existir no canal).
function chooseBonus(p, site) {
  const prio = prioOfPanel(p);
  if (!prio || !prio.on || !prio[site].length) return null;
  const { list, pool, rem } = poolStatus(p, prio, site);
  let pick = list.findIndex((_, i) => !pool.full[i]);
  let why = pick === 0 ? 'prioridade 1' : `prioridade ${pick + 1} (as anteriores estão acima de 12h depois de bater 24h)`;
  if (pick < 0) {
    const best = rem.indexOf(Math.min(...rem));
    if (rem[best] + durOf(list[best]) <= BANK_CAP) { pick = best; why = 'todos cheios: o de menos horas'; }
  }
  if (pick < 0) return { titles: [], why: 'todos os bônus perto de 48h: guardando os pontos' };
  return { titles: [list[pick], ...list.filter((_, i) => i !== pick)], pick, why };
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
function creditBonus(p, site, title) {
  const prio = prioOfPanel(p);
  if (!prio || !prio.on) return;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%+]+/g, ' ').trim();
  const i = prio[site].findIndex((t) => norm(t) === norm(title));
  if (i < 0) return;
  const pool = poolOf(p, poolKey(prio, site), prio[site].length);
  pool.until[i] = Math.max(Date.now(), pool.until[i] || 0) + durOf(title);
  save();
}

const fmtHoras = (ms) => { const m = Math.round(ms / 60000); return `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}`; };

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
      why: c ? c.why : '',
      items: list.map((t, i) => ({ name: shortBonus(t), title: t, rem: rem[i], full: pool.full[i] })),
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
      cell.title = `${it.title}\n${it.full ? 'Cheio (bateu 24h): volta a resgatar abaixo de 12h' : 'Resgatando até 24h'}`;
      cell.innerHTML = '<span></span><b></b><i><em></em></i>';
      cell.querySelector('span').textContent = it.name;
      cell.querySelector('b').textContent = fmtHoras(it.rem);
      cell.querySelector('em').style.width = `${Math.min(100, (it.rem / BANK_CAP) * 100)}%`;
      row.appendChild(cell);
    }
    return row;
  }));
}
