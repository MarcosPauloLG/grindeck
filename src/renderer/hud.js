'use strict';

/* global cfg, views, $, api, gameById, statusOf, short, lerResumoJogo, medidasDoJogo, inicioAtivo, abrirContaDoInicio */

// ---------------------------------------------------------------------------
// Mini-HUD: monta o resumo das contas e manda para a janelinha que fica por
// cima de tudo (src/hud.html). Lê os jogos a cada 10 s enquanto ela está
// aberta, mesmo com o Grindeck escondido na bandeja.
// ---------------------------------------------------------------------------

const HUD_EVERY = 10000;
let hudAberto = false;
let hudLendo = false;

function hudMsg(v) {
  const onde = v.resumo && v.resumo.d && v.resumo.d.where;
  if (!v.ready) return 'Abrindo o jogo…';
  if (onde === 'login') return 'Faça o login';
  if (onde === 'antes-play') return 'Clique em Play no jogo';
  if (onde === 'sem-sessao') return 'Comece uma caçada';
  if (onde === 'normal') return 'Ponha em Eco para ver os números';
  return v.resumo ? 'Sem números ainda' : 'Lendo o jogo…';
}

// O que vai para a janelinha (só texto; nada de HTML).
function hudDados() {
  let travadas = 0;
  let rodando = 0;
  const contas = cfg.panels.map((p) => {
    const v = views.get(p.id);
    const g = typeof gameById === 'function' ? gameById(p.gameId) : null;
    const [st, stTxt] = v ? statusOf(v) : ['frozen', 'Fechada'];
    if (st === 'crash') travadas += 1; else if (st !== 'frozen') rodando += 1;
    const md = v && typeof medidasDoJogo === 'function' ? medidasDoJogo(v) : null;
    const nums = [];
    if (md) {
      if (md.xp != null) nums.push(['XP/h', short(md.xp)]);
      if (md.gold != null) nums.push([md.goldRot || 'Lucro/h', short(md.gold)]);
      if (md.terc != null && md.tercRot) nums.push([md.tercRot.replace('Capturas por abate', 'Capt./abate'), md.pct ? `${md.terc.toFixed(1).replace(".", ",")}%` : short(md.terc)]);
    }
    return { id: p.id, nome: p.name || 'Conta', jogo: g ? g.name : '', st, stTxt, nums: nums.slice(0, 3), msg: v ? hudMsg(v) : '' };
  });
  const titulo = travadas ? `${travadas} travada(s) · ${rodando} rodando` : `${rodando} de ${contas.length} rodando`;
  const cor = getComputedStyle(document.body).getPropertyValue('--accent').trim();
  return { titulo, contas, cor, t: Date.now() };
}

function hudEnviar() {
  if (hudAberto && typeof cfg !== "undefined" && cfg && cfg.panels) api.hudEnviar(hudDados());
}

async function hudLer() {
  if (!hudAberto || hudLendo || !cfg || !cfg.panels) return;
  // Com o Início aberto ele já lê os jogos; senão, lê aqui.
  if (!(typeof inicioAtivo === 'function' && inicioAtivo()) && typeof lerResumoJogo === 'function') {
    hudLendo = true;
    try { await Promise.all([...views.values()].map((v) => lerResumoJogo(v).catch(() => null))); } finally { hudLendo = false; }
  }
  hudEnviar();
}

function hudMarcar(aberto) {
  hudAberto = !!aberto;
  const b = $('#game-hud');
  if (b) b.classList.toggle('active', hudAberto);
  if (hudAberto) hudLer();
}

function initHud() {
  const b = $('#game-hud');
  if (b) b.addEventListener('click', async () => hudMarcar(await api.hudAlternar()));
  api.onHudEstado(({ aberto }) => hudMarcar(aberto));
  api.onHudConta((id) => { if (typeof abrirContaDoInicio === 'function') abrirContaDoInicio(id); });
  api.hudAberto().then(hudMarcar).catch(() => {});
  setInterval(hudLer, HUD_EVERY);
}

initHud();
