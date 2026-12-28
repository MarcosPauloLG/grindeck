'use strict';

/* global cfg, $, views, gameById, accountsOf, save, toast, normChannel, norm, SITES, SITE_NAME, livesOpc,
   liveViews, liveKey, bonusListOf, bonusDoJogo, livesCfgGame, refreshLives */

// ---------------------------------------------------------------------------
// Lives lidas do próprio jogo (Naruto Idle Online e Farm Ricochet)
//
// Esses jogos têm uma janela de lives com a lista de streamers parceiros. Com a
// conta aberta e logada, o Grindeck pede ao jogo a mesma lista que a janela mostra
// (só leitura, na página da conta, sem abrir nada na tela):
//   - os streamers, com quem está ao vivo: entram depois dos canais que a pessoa
//     escreveu (dá para desligar na janela "Lives");
//   - se a Twitch e a Kick estão vinculadas à conta do jogo. Sem o vínculo o
//     resgate gasta os pontos e o bônus não chega, então o Grindeck não resgata;
//   - no Naruto, quanto falta de cada bônus (banco de horas, bonusbank.js).
//
// No Farm Ricochet o boost vai para a Mochila e a hora só começa quando a pessoa
// usa. Não há horas para controlar: ela marca quais quer e o Grindeck reveza.
// ---------------------------------------------------------------------------

const LJ_CADA = 10 * 60 * 1000; // lê cada conta a cada 10 min
const LJ_PRIMEIRA = 45 * 1000; // primeira leitura depois que a conta abre
const LJ_DE_NOVO = 2 * 60 * 1000; // sem login ou sem resposta: tenta de novo
const LJ_VELHA = 30 * 60 * 1000; // lista mais velha que isso não diz quem está ao vivo
const LJ_MAX = 200; // canais guardados por site

// Pedaço comum: pede um endereço do jogo com o login da página.
const LJ_PEDIR = `
  const pedir = async (u) => {
    const r = await fetch(u, { credentials: 'include', signal: AbortSignal.timeout(15000) });
    if (!r.ok) throw Object.assign(new Error('http'), { st: r.status });
    return r.json();
  };
  const nome = (v) => (typeof v === 'string' ? v : v && typeof v === 'object' ? String(v.login || v.nome || v.displayName || 'sim') : v ? 'sim' : '');
  const erro = (e) => ({ ok: false, onde: e && (e.st === 401 || e.st === 403) ? 'login' : 'resposta' });`;

const LIVES_JOGO = {
  narutoidle: {
    onde: 'Bônus de live',
    ler: `(async () => {
  if (!/(^|\\.)narutoidleonline\\.com$/.test(location.hostname)) return { ok: false, onde: 'site' };
  ${LJ_PEDIR}
  try {
    const d = await pedir('/api/live');
    const canais = (Array.isArray(d.canais) ? d.canais : []).map((c) => ({ site: String(c.plataforma || ''), url: String(c.url || ''), vivo: !!c.aoVivo, loja: true }));
    const vin = d.vinculos || {};
    // Da ficha da conta só sai daqui até quando vale cada bônus de live.
    const eu = await pedir('/api/eu').catch(() => null);
    return { ok: true, canais, vinculo: { twitch: nome(vin.twitch), kick: nome(vin.kick) }, ate: (eu && eu.bonusLive) || null };
  } catch (e) { return erro(e); }
})()`,
    horas: { XP: 'xp', Selamento: 'selamento', Desperto: 'desperto' },
  },
  farmricochet: {
    onde: 'Bônus de lives',
    ler: `(async () => {
  if (!/(^|\\.)farmricochet\\.com$/.test(location.hostname)) return { ok: false, onde: 'site' };
  ${LJ_PEDIR}
  const api = 'https://api.farmricochet.com/api/v1/creator-streams/';
  try {
    const [tw, kk, li] = await Promise.all([pedir(api + 'partners/twitch'), pedir(api + 'partners/kick'), pedir(api + 'links/viewer')]);
    const lista = (site, d) => (Array.isArray(d.channels) ? d.channels : []).map((c) => ({
      site, url: String(c.url || ''), slug: String(c.slug || ''), vivo: !!c.live, loja: !Array.isArray(c.rewardCodes) || c.rewardCodes.length > 0,
    }));
    const vin = (s) => nome((Array.isArray(li.links) ? li.links : []).find((x) => x && x.provider === s));
    return { ok: true, canais: [...lista('twitch', tw), ...lista('kick', kk)], vinculo: { twitch: vin('twitch'), kick: vin('kick') }, ate: null };
  } catch (e) { return erro(e); }
})()`,
  },
};

const livesKind = (g) => (g ? Object.keys(LIVES_JOGO).find((k) => g.id === k || String(g.url || '').includes(k)) || null : null);

// ---------------------------------------------------------------------------
// Boost à escolha (Farm Ricochet)
// ---------------------------------------------------------------------------

// t: nome do prêmio no canal (o mesmo na Twitch e na Kick); pontos: preço no jogo.
const BOOSTS_ESCOLHA = {
  farmricochet: [
    { t: 'Farm Ricochet · +15% Plants (1h)', nome: 'Planta', pontos: 300 },
    { t: 'Farm Ricochet · +15% Wood (1h)', nome: 'Madeira', pontos: 300 },
    { t: 'Farm Ricochet · +15% Stone (1h)', nome: 'Pedra', pontos: 300 },
    { t: 'Farm Ricochet · +15% Gold (1h)', nome: 'Ouro', pontos: 300 },
    { t: 'Farm Ricochet · +15% All Resources (1h)', nome: 'Os quatro juntos', pontos: 750 },
  ],
};
const boostsDe = (g) => BOOSTS_ESCOLHA[livesKind(g)] || null;
const boostNome = (g, t) => { const b = (boostsDe(g) || []).find((x) => x.t === t); return b ? b.nome : t; };

// undefined = a pessoa ainda não escolheu.
function sanitizeEscolha(x, g) {
  const ops = boostsDe(g);
  if (!ops || !Array.isArray(x)) return undefined;
  return ops.map((o) => o.t).filter((t) => x.includes(t));
}

// Quantas vezes o Grindeck já resgatou cada boost nesta conta, e quando foi a última.
function sanitizeGiro(x) {
  const out = {};
  if (x && typeof x === 'object') {
    for (const [t, v] of Object.entries(x).slice(0, 12)) out[t.slice(0, 120)] = { n: Math.max(0, Number(v && v.n) || 0), em: Math.max(0, Number(v && v.em) || 0) };
  }
  return out;
}

// Os marcados, começando pelo que foi resgatado há mais tempo (reveza).
function escolherBoost(p, g, site) {
  const marcados = g.bonusEscolha;
  if (!marcados && (site === 'kick' ? p.lives.rewardKick : p.lives.rewardTwitch)) return null; // prêmio escrito à mão na conta
  if (!marcados || !marcados.length) return { titles: [], why: 'escolha o boost em "Lives", no topo' };
  const giro = p.bonusGiro || {};
  const em = (t) => (giro[t] ? giro[t].em : 0);
  const titles = [...marcados].sort((a, b) => em(a) - em(b));
  return { titles, pick: titles[0], why: marcados.length > 1 ? 'reveza entre os que você marcou' : 'o boost que você marcou' };
}

function creditarBoost(p, title) {
  p.bonusGiro = sanitizeGiro(p.bonusGiro);
  const t = Object.keys(p.bonusGiro).find((k) => norm(k) === norm(title)) || title;
  const antes = p.bonusGiro[t] || { n: 0 };
  p.bonusGiro[t] = { n: antes.n + 1, em: Date.now() };
  save();
}

// ---------------------------------------------------------------------------
// Streamers do jogo
// ---------------------------------------------------------------------------

function sanitizeLivesJogo(x) {
  if (!x || typeof x !== 'object') return undefined;
  const lista = (l) => (Array.isArray(l) ? l : []).map((o) => ({ c: normChannel(o && o.c), vivo: !!(o && o.vivo) })).filter((o) => o.c.length >= 2).slice(0, LJ_MAX);
  return { em: Math.max(0, Number(x.em) || 0), twitch: lista(x.twitch), kick: lista(x.kick) };
}

function sanitizeVinculo(x) {
  if (!x || typeof x !== 'object') return undefined;
  const v = {};
  for (const s of ['twitch', 'kick']) if (typeof x[s] === 'string') v[s] = x[s].slice(0, 60);
  return v;
}

// Só aceita endereço da Twitch ou da Kick (o jogo é quem manda a lista).
function canalDoJogo(c) {
  if (c.url) {
    const m = String(c.url).match(/^https:\/\/(?:www\.)?(twitch\.tv|kick\.com)\/([^/?#]+)/i);
    if (m) return (m[1].toLowerCase() === 'twitch.tv') === (c.site === 'twitch') ? normChannel(m[2]) : '';
  }
  return c.slug ? normChannel(c.slug) : '';
}

const usaListaDoJogo = (g) => !!livesKind(g) && g.canaisAuto !== false && !!g.livesJogo;

// Todos os canais do jogo para um site: os que a pessoa escreveu e, depois, os da lista do jogo.
function canaisDe(g, site) {
  const meus = g.liveChannels[site];
  if (!usaListaDoJogo(g)) return meus;
  return [...meus, ...g.livesJogo[site].map((x) => x.c).filter((c) => !meus.includes(c))];
}

// Dos canais da lista do jogo, só vale perguntar à Twitch/Kick pelos que o jogo diz que estão
// no ar (e pelos que já estão sendo assistidos). Lista velha: confere os primeiros.
function canaisParaConferir(g, site) {
  if (!usaListaDoJogo(g)) return [];
  const { em } = g.livesJogo;
  const l = g.livesJogo[site];
  if (Date.now() - em > LJ_VELHA) return l.slice(0, 20).map((x) => x.c);
  const vendo = new Set([...liveViews.values()].filter((lv) => lv.site === site && lv.p.gameId === g.id).map((lv) => lv.channel));
  return l.filter((x) => x.vivo || vendo.has(x.c)).map((x) => x.c);
}

// Guarda a leitura. A ordem não muda a cada leitura: os pontos são de cada canal, e trocar
// de canal toda hora espalharia os pontos sem juntar o preço de um bônus em nenhum.
function guardarListaDoJogo(g, canais) {
  const antes = g.livesJogo || { twitch: [], kick: [] };
  const novo = { em: Date.now(), twitch: [], kick: [] };
  for (const site of SITES) {
    const vistos = new Map();
    for (const c of [...canais].sort((a, b) => Number(b.loja) - Number(a.loja))) {
      const ch = c.site === site ? canalDoJogo(c) : '';
      if (ch.length >= 2 && !vistos.has(ch)) vistos.set(ch, { c: ch, vivo: !!c.vivo });
    }
    const velhos = antes[site].map((x) => x.c).filter((c) => vistos.has(c));
    const novos = [...vistos.keys()].filter((c) => !velhos.includes(c));
    novo[site] = [...velhos, ...novos].map((c) => vistos.get(c)).slice(0, LJ_MAX);
  }
  g.livesJogo = novo;
}

// ---------------------------------------------------------------------------
// Vínculo: sem ele o resgate gasta os pontos à toa
// ---------------------------------------------------------------------------

const soLetras = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');

// Motivo para não resgatar agora ('' = pode). Só vale para os bônus do próprio jogo.
function vinculoFalta(lv, titles) {
  const g = gameById(lv.p.gameId);
  const k = livesKind(g);
  if (!k) return '';
  const doJogo = [...bonusListOf(g), ...(boostsDe(g) || []).map((b) => b.t)].map(norm);
  if (!titles.some((t) => doJogo.includes(norm(t)))) return '';
  const site = SITE_NAME[lv.site];
  const nome = lv.p.vinculoLive && lv.p.vinculoLive[lv.site];
  if (nome === undefined) return `conferindo no jogo se a sua ${site} está vinculada (deixe a conta aberta e logada)`;
  if (!nome) return `vincule a sua ${site} no jogo, em "${LIVES_JOGO[k].onde}": sem isso o bônus não chega`;
  const a = soLetras(nome);
  const b = soLetras(lv.login);
  if (nome !== 'sim' && a && b && a !== b) return `a ${site} daqui é ${lv.login}, mas a vinculada no jogo é ${nome}`;
  return '';
}

// ---------------------------------------------------------------------------
// Leitura
// ---------------------------------------------------------------------------

async function lerLivesJogo(v) {
  const g = v && gameById(v.p.gameId);
  const k = livesKind(g);
  if (!k || !v.ready || !v.wv || v.p.cpu === 'frozen') return null;
  v.ljTentou = Date.now();
  const r = await v.wv.executeJavaScript(LIVES_JOGO[k].ler).catch(() => null);
  v.ljUltimo = r ? { ok: !!r.ok, onde: r.onde || '' } : { ok: false, onde: 'resposta' };
  if (!r || !r.ok) return v.ljUltimo;
  v.ljEm = Date.now();
  guardarListaDoJogo(g, r.canais || []);
  v.p.vinculoLive = sanitizeVinculo(r.vinculo);
  const { horas } = LIVES_JOGO[k];
  if (horas && r.ate && typeof r.ate === 'object') {
    for (const site of SITES) {
      // Resgate de agora há pouco: o jogo pode ainda não ter somado as horas.
      if (Date.now() - (v.p.lives.lastRedeem[site] || 0) < 3 * 60000) continue;
      const fins = r.ate[site] || {};
      const lido = {};
      for (const [nome, chave] of Object.entries(horas)) lido[nome] = Math.max(0, (Number(fins[chave]) || 0) - Date.now());
      bonusDoJogo(v.p, site, lido);
    }
  }
  save();
  pintarListaDoJogo();
  return v.ljUltimo;
}

function livesJogoTick() {
  if (!cfg || typeof views === 'undefined') return;
  const agora = Date.now();
  for (const v of views.values()) {
    if (!v.ready || !livesKind(gameById(v.p.gameId))) continue;
    if (!v.ljDesde) v.ljDesde = agora;
    const vez = v.ljEm ? agora - v.ljEm >= LJ_CADA && agora - v.ljTentou >= LJ_DE_NOVO
      : v.ljTentou ? agora - v.ljTentou >= LJ_DE_NOVO : agora - v.ljDesde >= LJ_PRIMEIRA;
    if (vez) lerLivesJogo(v).catch(() => {});
  }
}

setInterval(livesJogoTick, 15000);

// ---------------------------------------------------------------------------
// Janela "Lives": lista do jogo e escolha do boost
// ---------------------------------------------------------------------------

function pintarListaDoJogo() {
  const box = $('#lives-jogo');
  if (!box || box.hidden) return;
  const g = gameById(livesCfgGame);
  if (!g) return;
  const l = g.livesJogo;
  const info = $('#lives-jogo-info');
  if (!l) info.textContent = 'Lista ainda não lida: abra uma conta deste jogo, já logada.';
  else {
    const conta = (s) => `${SITE_NAME[s]}: ${l[s].length}`;
    const min = Math.max(0, Math.round((Date.now() - l.em) / 60000));
    info.textContent = `${conta('twitch')} · ${conta('kick')} · ${min < 1 ? 'lida agora' : `lida há ${min} min`}`;
  }
  for (const s of SITES) {
    const col = $(`#lives-jogo-${s}`);
    const itens = [...(l ? l[s] : [])].sort((a, b) => Number(b.vivo) - Number(a.vivo));
    col.replaceChildren(...itens.map((x) => {
      const el = document.createElement('span');
      el.className = `lj-canal${x.vivo ? ' vivo' : ''}`;
      el.textContent = x.c;
      if (x.vivo) el.title = 'ao vivo';
      return el;
    }));
  }
}

function pintarEscolha(g) {
  const ops = boostsDe(g);
  $('#lives-escolha').hidden = !ops;
  $('#lives-prio').hidden = !!ops;
  $('#dlg-lives').classList.toggle('escolha-on', !!ops);
  if (!ops) return;
  const contas = accountsOf(g.id);
  // Quem já usava "Outro…" na conta com um boost do jogo: vem marcado.
  const antes = contas.flatMap((p) => [p.lives.rewardTwitch, p.lives.rewardKick]).join('|').split('|').map(norm);
  const marcados = g.bonusEscolha || ops.filter((o) => antes.includes(norm(o.t))).map((o) => o.t);
  $('#lives-escolha-ops').replaceChildren(...ops.map((o) => {
    const el = document.createElement('label');
    el.className = 'lj-boost';
    el.innerHTML = '<input type="checkbox" name="boost"><span class="lj-boost-tx"><b></b><small></small></span>';
    const inp = $('input', el);
    inp.value = o.t;
    inp.checked = marcados.includes(o.t);
    $('b', el).textContent = o.nome;
    $('small', el).textContent = `+15% · 1h · ${o.pontos} pontos`;
    return el;
  }));
}

// Chamada por openLivesConfig (lives.js).
function abrirLivesJogo(g) {
  const tem = !!livesKind(g);
  $('#lives-jogo').hidden = !tem;
  $('#form-lives').canaisAuto.checked = g.canaisAuto !== false;
  pintarEscolha(g);
  pintarListaDoJogo();
}

// Chamada ao salvar a janela (lives.js).
function salvarLivesJogo(g) {
  if (livesKind(g)) g.canaisAuto = $('#form-lives').canaisAuto.checked;
  if (boostsDe(g)) g.bonusEscolha = sanitizeEscolha([...document.querySelectorAll('#lives-escolha-ops input:checked')].map((i) => i.value), g);
}

function startLivesJogo() {
  $('#lives-jogo-ler').addEventListener('click', async (e) => {
    const g = gameById(livesCfgGame);
    if (!g) return;
    const abertas = accountsOf(g.id).map((p) => views.get(p.id)).filter((v) => v && v.ready);
    if (!abertas.length) { toast('Abra uma conta deste jogo primeiro.'); return; }
    e.target.disabled = true;
    let r = null;
    for (const v of abertas) { r = await lerLivesJogo(v); if (r && r.ok) break; }
    e.target.disabled = false;
    if (r && r.ok) { toast('Lista de streamers atualizada.'); refreshLives(); } else toast(r && r.onde === 'login' ? 'Entre na conta do jogo primeiro.' : 'O jogo não respondeu. Tente de novo daqui a pouco.');
  });
}
