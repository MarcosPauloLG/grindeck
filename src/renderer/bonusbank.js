'use strict';

/* global cfg, gameById, bonusListOf, titlesOf, pickReward, livesOfPanel, save, $, boostsDe, boostNome, escolherBoost, creditarBoost */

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
// PokeIdle: regra "em par" (escolherPar). Lá os pontos não pagam os três o dia
// todo (XP 300 + Shiny 1000 + Captura 500 por hora), então:
//   - O 1º (XP) fica sempre com 12h guardadas: abaixo disso, só ele.
//   - Com o XP garantido, junta para ligar Shiny e Captura AO MESMO TEMPO.
//   - Cada canal decide pelos prêmios e preços que ele tem.
// PokeIdle na Kick: regra própria (escolherKick). As 2 vagas da Kick rendem uns 200 pontos por
// hora, e só o XP já custa 200 por hora: não sobra para guardar 12h nem para pagar Shiny. Então:
//   - XP o tempo todo; a cada 8h de XP, um canal junta 500 para a Captura enquanto o outro segue no XP.
//   - A Captura só entra com o XP ligado, para os dois valerem ao mesmo tempo.
// Naruto Idle Online: regra geral, na ordem XP > Selamento > Desperto; cada resgate vale 5h.
// Farm Ricochet: sem banco de horas, a pessoa marca os boosts que quer (livesjogo.js).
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

const XP_RESERVA = 12 * HORA; // PokeIdle: XP que nunca pode faltar (cobre a noite sem live)
const PAR_SOBRA = 10 * 60000; // com menos que isso o bônus já conta como desligando
const KICK_XP_POR_CAPTURA = 8; // Kick: horas de XP resgatadas para cada Captura
const KICK_XP_SOBRA = 3 * HORA; // com isso de XP guardado, a Captura não precisa esperar as 8
const PRECO_MAX = 3000; // prêmio mais caro que isso só se o saldo já paga (ex.: Shiny de 10h por 10.000)

const isPokeIdle = (g) => !!g && (g.id === 'pokeidle' || /pokeidle/i.test(g.url || ''));
const isPokeAfk = (g) => !!g && (g.id === 'pokeafk' || /pokeafk/i.test(g.url || ''));

function sanitizePrio(x, g) {
  let o = x && typeof x === 'object' ? x : {};
  const def = bonusListOf(g);
  // Jogo que ainda não tinha bônus prontos no app (Naruto): estava desligado e vazio porque não
  // havia o que pôr. Entra com a ordem de fábrica. Quem já escreveu algo, ou salvou depois, fica com o seu.
  const vazio = (l) => !Array.isArray(l) || !l.length;
  if (def.length && !o.pronto && !o.on && vazio(o.twitch) && vazio(o.kick) && !isPokeIdle(g) && !isPokeAfk(g)) o = {};
  const list = (v) => {
    const arr = (Array.isArray(v) ? v : def).map((t) => String(t || '').trim().slice(0, 120)).filter(Boolean);
    return arr.slice(0, 4);
  };
  return {
    // v2: PokeIdle com XP > Shiny > Captura (antes era XP > Captura > Shiny).
    v: o.v === 2 || !Array.isArray(o.twitch) ? 2 : 1,
    ...(def.length ? { pronto: true } : {}),
    on: o.on === undefined ? def.length > 0 : !!o.on,
    shared: o.shared === undefined ? isPokeAfk(g) : !!o.shared,
    twitch: list(o.twitch),
    kick: list(o.kick),
  };
}

// Trocou a ordem dos bônus: as horas de cada um vão junto (o banco guarda por posição).
function reordenarBanco(p, key, de, para) {
  const pool = p.bonusBank && p.bonusBank[key];
  if (!pool || de.join('|') === para.join('|')) return;
  const pos = para.map((t) => de.indexOf(t));
  pool.until = pos.map((i) => (i >= 0 && pool.until[i]) || 0);
  pool.full = pos.map((i) => i >= 0 && !!pool.full[i]);
}

function mudarPrio(g, novo) {
  const antes = g.bonusPrio;
  for (const p of cfg.panels) {
    if (p.gameId !== g.id || !antes) continue;
    if (antes.shared && novo.shared) reordenarBanco(p, 'all', antes.twitch, novo.twitch);
    if (!antes.shared && !novo.shared) for (const s of ['twitch', 'kick']) reordenarBanco(p, s, antes[s], novo[s]);
  }
  g.bonusPrio = novo;
}

// Uma vez só: quem ainda está na ordem antiga do PokeIdle passa para XP > Shiny > Captura.
// Quem montou outra ordem fica com a dela.
function atualizarOrdemPadrao() {
  for (const g of cfg.games) {
    if (!g.bonusPrio || g.bonusPrio.v === 2) continue;
    const nova = bonusListOf(g);
    const antiga = [nova[0], nova[2], nova[1]].join('|');
    const troca = (l) => (isPokeIdle(g) && l.join('|') === antiga ? [...nova] : l);
    mudarPrio(g, { ...g.bonusPrio, v: 2, twitch: troca(g.bonusPrio.twitch), kick: troca(g.bonusPrio.kick) });
  }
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
      ...(Number(v.xp) > 0 ? { xp: Number(v.xp) } : {}), // PokeIdle na Kick: horas de XP desde a última Captura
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

const usaPar = (p, prio, site) => isPokeIdle(gameById(p.gameId)) && !prio.shared && prio[site].length === 3;

// Horas que sobram em cada bônus + atualiza o "cheio":
// 1º: 24h liga, abaixo de 12h desliga. Os outros: cheio a partir de 12h.
function poolStatus(p, prio, site) {
  const list = prio[site];
  const pool = poolOf(p, poolKey(prio, site), list.length);
  const now = Date.now();
  const rem = list.map((_, i) => Math.max(0, (pool.until[i] || 0) - now));
  if (usaPar(p, prio, site)) {
    rem.forEach((r, i) => { pool.full[i] = r >= XP_RESERVA - 60000; });
    return { list, pool, rem };
  }
  // Folga de 1 min: "bateu 24h" mesmo que o relógio já tenha andado uns segundos.
  rem.forEach((r, i) => {
    if (r >= bankLimit(i) - 60000) pool.full[i] = true;
    else if (i > 0 || r < BANK_LOW) pool.full[i] = false;
  });
  return { list, pool, rem };
}

// Regra do PokeIdle. canal = { saldo, opcoes: [{ cost }|null por bônus], outros: [{ saldo, opcoes }] };
// sem canal (tela do banco de horas) diz só qual é o próximo.
function escolherPar(list, rem, canal) {
  const nome = list.map(shortBonus);
  const op = (c, i) => {
    const o = c && c.opcoes && c.opcoes[i];
    return o && (o.cost <= PRECO_MAX || (c.saldo != null && c.saldo >= o.cost)) ? o : null;
  };
  const conhece = !!(canal && canal.opcoes);
  let alvo;
  let why;
  if (rem[0] < XP_RESERVA) { alvo = 0; why = `${nome[0]} com ${fmtHoras(rem[0])}: primeiro garante 12h`; }
  else if (rem[1] >= PAR_SOBRA && rem[2] < rem[1]) { alvo = 2; why = `${nome[1]} ligado: completa com ${nome[2]}`; }
  else if (rem[1] >= XP_RESERVA - 60000) { alvo = 0; why = 'todos com 12h ou mais: continua no 1º'; }
  else { alvo = 1; why = `${nome[0]} garantido (${fmtHoras(rem[0])})`; }
  const ordem = [[0, 1, 2], [1, 2, 0], [2, 1, 0]][alvo];
  const pick = conhece ? ordem.find((i) => op(canal, i)) : alvo;
  if (pick === undefined) return { titles: [], why: 'este canal não tem os bônus agora' };
  if (pick !== alvo) why += `; aqui não dá para pegar ${nome[alvo]}`;
  // Preços conhecidos: só o escolhido. Sem os preços, a página tenta os outros na ordem.
  const r = { titles: conhece ? [list[pick]] : ordem.map((i) => list[i]), pick, why };
  if (!conhece || alvo !== 1 || pick === 0 || canal.saldo == null) return r;
  const outros = canal.outros || [];
  const cap = op(canal, 2);
  const espera = (precisa) => ({ ...r, espera: precisa, why: `${why}; junta para ligar ${nome[1]} e ${nome[2]} ao mesmo tempo` });
  // Canal só com Captura: guarda para completar o Shiny que outro canal vai pagar.
  if (pick === 2) return outros.some((o) => op(o, 1)) && canal.saldo < cap.cost * 3 ? espera(cap.cost) : r;
  // Shiny só quando a Captura também dá para pagar: neste canal ou em outro ao vivo.
  const shiny = op(canal, 1);
  const outroPaga = outros.some((o) => { const c = op(o, 2); return c && o.saldo != null && o.saldo >= c.cost; });
  const temCaptura = !!cap || outros.some((o) => op(o, 2));
  const precisa = shiny.cost + (cap ? cap.cost : 0);
  if (rem[2] >= 30 * 60000 || !temCaptura || outroPaga || (cap && canal.saldo >= precisa) || canal.saldo >= shiny.cost * 2) return r;
  return espera(precisa);
}

// Regra do PokeIdle na Kick: XP sempre e, de tempos em tempos, a Captura junto com ele.
// xp = horas de XP resgatadas desde a última Captura.
function escolherKick(list, rem, xp, canal) {
  const nome = list.map(shortBonus);
  const cap = Math.max(1, nome.indexOf('Captura')); // o 2º bônus é a Captura: custa metade do Shiny
  const op = (c, i) => (c && c.opcoes && c.opcoes[i]) || null;
  const conhece = !!(canal && canal.opcoes);
  const ordem = [0, cap, cap === 1 ? 2 : 1];
  const vez = xp >= KICK_XP_POR_CAPTURA || rem[0] >= KICK_XP_SOBRA;
  const pegar = (i, why) => {
    const fila = [i, ...ordem.filter((x) => x !== i)];
    const pick = conhece ? fila.find((x) => { const o = op(canal, x); return o && (o.cost <= PRECO_MAX || canal.saldo >= o.cost); }) : i;
    if (pick === undefined) return { titles: [], why: 'este canal não tem os bônus agora' };
    return { titles: conhece ? [list[pick]] : fila.map((x) => list[x]), pick, why: pick === i ? why : `${why}; aqui não dá para pegar ${nome[i]}` };
  };
  const falta = Math.max(1, Math.ceil(KICK_XP_POR_CAPTURA - xp));
  if (!vez) return pegar(0, `${nome[0]} ligado; ${nome[cap]} depois de mais ${falta}h de ${nome[0]}`);
  if (!conhece) return pegar(rem[0] >= PAR_SOBRA ? cap : 0, `junta para ligar ${nome[cap]} com o ${nome[0]}`);
  const segue = () => pegar(0, `${nome[0]} neste canal; o outro junta para ${nome[cap]}`);
  const preco = op(canal, cap);
  const outros = (canal.outros || []).filter((o) => o.saldo != null);
  // Só um canal junta: o que já tem mais pontos. O outro continua pagando o XP.
  const maior = (o) => o.saldo > canal.saldo || (o.saldo === canal.saldo && String(o.canal || '') < String(canal.canal || ''));
  if (!preco || canal.saldo == null || outros.some((o) => op(o, cap) && maior(o))) return segue();
  const xpAqui = op(canal, 0);
  const total = preco.cost + (xpAqui ? xpAqui.cost : 0);
  // Sem outro canal para pagar o XP, não para o XP para juntar.
  if (canal.saldo < total && !outros.some((o) => op(o, 0))) return pegar(0, `${nome[0]} primeiro: só um canal ao vivo`);
  if (rem[0] >= PAR_SOBRA && canal.saldo >= preco.cost) return pegar(cap, `liga ${nome[cap]} junto com o ${nome[0]}`);
  if (canal.saldo >= total) return pegar(0, `${nome[0]} e, em seguida, ${nome[cap]}`);
  return { titles: [list[cap]], pick: cap, espera: rem[0] >= PAR_SOBRA ? preco.cost : total, why: `junta para ligar ${nome[cap]} com o ${nome[0]}` };
}

// Qual bônus resgatar agora (e os outros, na ordem, se o escolhido não existir no canal).
function chooseBonus(p, site, canal) {
  const jogo = gameById(p.gameId);
  if (boostsDe(jogo)) return escolherBoost(p, jogo, site);
  const prio = prioOfPanel(p);
  if (!prio || !prio.on || !prio[site].length) return null;
  const { list, pool, rem } = poolStatus(p, prio, site);
  if (usaPar(p, prio, site)) return site === 'kick' ? escolherKick(list, rem, pool.xp || 0, canal) : escolherPar(list, rem, canal);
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

// O que esta live oferece (preços lidos do canal) e o saldo das outras lives da mesma conta no site.
function canalDaLive(lv) {
  const prio = prioOfPanel(lv.p);
  if (!prio) return null;
  const ver = (x) => ({
    canal: x.channel,
    saldo: x.balance,
    opcoes: x.premios ? prio[lv.site].map((t) => { const f = pickReward(x.premios, [t]); return f ? { cost: f.c.cost } : null; }) : null,
  });
  return { ...ver(lv), outros: livesOfPanel(lv.p.id).filter((x) => x !== lv && x.site === lv.site && x.loggedIn).map(ver) };
}

// Títulos a tentar no resgate: pela prioridade (se ligada) ou o prêmio fixo da conta.
function redeemTitles(lv) {
  const c = chooseBonus(lv.p, lv.site, canalDaLive(lv));
  lv.espera = (c && c.espera) || 0;
  if (c) {
    if (lv.prioPick !== c.pick) { lv.prioPick = c.pick; lv.cost = 0; }
    lv.prioWhy = c.why;
    return c.titles;
  }
  return titlesOf(lv.site === 'twitch' ? lv.p.lives.rewardTwitch : lv.p.lives.rewardKick);
}

// Resgatou: soma a duração no banco do bônus resgatado.
// name: o nome do prêmio no canal (pode ser o de 3h quando o canal não tem o de 1h).
function creditBonus(p, site, title, name) {
  if (boostsDe(gameById(p.gameId))) { creditarBoost(p, title); return; }
  const prio = prioOfPanel(p);
  if (!prio || !prio.on) return;
  const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9%+]+/g, ' ').trim();
  const i = prio[site].findIndex((t) => norm(t) === norm(title));
  if (i < 0) return;
  const pool = poolOf(p, poolKey(prio, site), prio[site].length);
  const dur = /\d+\s*h\b/i.test(name || '') ? durOf(name) : durOf(title);
  pool.until[i] = Math.max(Date.now(), pool.until[i] || 0) + dur;
  // Kick do PokeIdle: conta as horas de XP até a próxima Captura (escolherKick).
  if (site === 'kick' && usaPar(p, prio, site)) pool.xp = i === 0 ? (pool.xp || 0) + dur / HORA : 0;
  resgateEm.set(`${p.id}:${poolKey(prio, site)}:${i}`, Date.now());
  save();
}

// Horas lidas do próprio jogo (bonusjogo.js): trocam a conta do Grindeck pelo
// número real. lido = { XP: ms, Captura: ms, Shiny: ms } (0 = bônus parado).
// "espera" (ms): o jogo demora um pouco para mostrar um resgate novo; nesse tempo, uma
// leitura menor que a conta não apaga o que acabou de ser resgatado.
const resgateEm = new Map(); // conta:banco:bônus -> quando resgatou
function bonusDoJogo(p, site, lido, espera = 0) {
  const prio = prioOfPanel(p);
  if (!prio || !prio[site] || !prio[site].length || !lido) return false;
  const pool = poolOf(p, poolKey(prio, site), prio[site].length);
  const agora = Date.now();
  let mudou = false;
  prio[site].forEach((t, i) => {
    const nome = Object.keys(lido).find((k) => k.toLowerCase() === shortBonus(t).toLowerCase());
    if (!nome) return;
    const ate = agora + Math.max(0, Number(lido[nome]) || 0);
    if (espera && ate < (pool.until[i] || 0) && agora - (resgateEm.get(`${p.id}:${poolKey(prio, site)}:${i}`) || 0) < espera) return;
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
  const m = s.match(/\b(XP|Drop|Captura|Capture|Shiny|Selamento|Desperto|Ouro|Gold|Loot)\b/i);
  return m ? m[1].replace(/^capture$/i, 'Captura') : s.slice(0, 24);
}

// Leitura recente do jogo: diz há quanto tempo foi. Sem ela, a conta é pelos resgates.
function textoLeitura(jogo) {
  const min = jogo ? Math.max(0, Math.round((Date.now() - jogo) / 60000)) : 1e9;
  return min <= 60 ? ` · horas do jogo (lidas há ${min} min)` : ' · horas contadas pelos resgates';
}

// Barras do banco de horas de uma conta (para a camada "Mostrar lives").
function bankRows(p) {
  const prio = prioOfPanel(p);
  if (!prio || !prio.on) return [];
  const sites = prio.shared ? [['twitch', 'Twitch + Kick']] : [['twitch', 'Twitch'], ['kick', 'Kick']];
  return sites.filter(([s]) => prio[s].length).map(([site, label]) => {
    const { list, pool, rem } = poolStatus(p, prio, site);
    const par = usaPar(p, prio, site);
    const c = chooseBonus(p, site);
    return {
      label,
      next: c && c.titles.length ? shortBonus(c.titles[0]) : null,
      why: (c ? c.why : '') + textoLeitura(pool.jogo),
      items: list.map((t, i) => ({ i, name: shortBonus(t), title: t, rem: rem[i], full: pool.full[i], par, kick: par && site === 'kick' })),
    };
  });
}

// Farm Ricochet: os boosts marcados e quantos o Grindeck já resgatou.
function renderBoosts(p, g, box) {
  const c = escolherBoost(p, g, 'twitch');
  box.hidden = !c;
  if (!c) return;
  const row = document.createElement('div');
  row.className = 'bank-row';
  row.innerHTML = '<div class="bank-head"><b>Boosts da live</b><small></small></div>';
  $('small', row).textContent = c.titles.length ? `próximo: ${boostNome(g, c.titles[0])}. Fica na Mochila até você usar` : c.why;
  for (const { t } of boostsDe(g).filter((b) => c.titles.includes(b.t))) {
    const cell = document.createElement('div');
    cell.className = `bank-item boost${t === c.titles[0] ? ' next' : ''}`;
    cell.innerHTML = '<span></span><b></b>';
    $('span', cell).textContent = boostNome(g, t);
    $('b', cell).textContent = `${(p.bonusGiro && p.bonusGiro[t] && p.bonusGiro[t].n) || 0}×`;
    cell.title = 'Quantas vezes o Grindeck já resgatou';
    row.appendChild(cell);
  }
  box.replaceChildren(row);
}

function renderBank(p) {
  const box = $('#lives-bank');
  if (!box) return;
  const jogo = p && gameById(p.gameId);
  if (boostsDe(jogo)) { renderBoosts(p, jogo, box); return; }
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
      cell.title = `${it.title}\n${it.kick ? (it.i === 0 ? 'Fica ligado quase o tempo todo' : it.name === 'Captura' ? 'Liga junto com o XP, a cada 8h de XP' : 'Na Kick os pontos não pagam este') : it.par ? (it.i === 0 ? 'Fica sempre com 12h guardadas' : 'Shiny e Captura ligam juntos') : it.i === 0 ? (it.full ? 'Cheio (bateu 24h): volta a resgatar abaixo de 12h' : 'Resgata até 24h') : (it.full ? 'Cheio (12h)' : 'Resgata até 12h')}`;
      cell.innerHTML = '<span></span><b></b><i><em></em></i>';
      cell.querySelector('span').textContent = it.name;
      cell.querySelector('b').textContent = fmtHoras(it.rem);
      cell.querySelector('em').style.width = `${Math.min(100, (it.rem / (it.kick ? HORA : it.par ? XP_RESERVA : bankLimit(it.i))) * 100)}%`;
      row.appendChild(cell);
    }
    return row;
  }));
}
