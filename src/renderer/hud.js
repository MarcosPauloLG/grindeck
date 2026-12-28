'use strict';

/* global t, cfg, views, $, api, gameById, statusOf, short, lerResumoJogo, medidasDoJogo, usoDaConta, memTxt, inicioAtivo, abrirContaDoInicio */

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
  const tr = typeof t === 'function' ? t : (x) => x;
  if (!v.ready) return tr('Abrindo o jogo…');
  if (onde === 'login' || onde === 'entrada') return tr('Faça o login');
  if (onde === 'antes-play') return tr('Clique em Play no jogo');
  if (onde === 'sem-sessao') return tr('Comece uma caçada');
  if (onde === 'normal') return tr('Ponha em Eco para ver os números');
  return tr(v.resumo ? 'Sem números ainda' : 'Lendo o jogo…');
}

// O que vai para a janelinha (só texto; nada de HTML).
function hudDados() {
  const tr = typeof t === 'function' ? t : (x) => x;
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
      if (md.xp != null) nums.push([tr(md.xpRot || 'XP/h'), short(md.xp)]);
      if (md.gold != null) nums.push([tr(md.goldRot || 'Lucro/h'), short(md.gold)]);
      if (md.terc != null && md.tercRot) nums.push([tr(md.tercRot.replace('Capturas por abate', 'Capt./abate')), md.pct ? `${md.terc.toFixed(1).replace(".", ",")}%` : short(md.terc)]);
    }
    // Jogo sem leitura de números: mostra o uso do PC da conta.
    const uso = v && v.resumo && v.resumo.d && v.resumo.d.generico && v.resumo.d.ok && typeof usoDaConta === 'function' ? usoDaConta(v) : null;
    if (uso) nums.push(['CPU', `${uso.cpu.toFixed(1).replace('.', ',')}%`], [tr('Memória'), memTxt(uso.memMB)]);
    return { id: p.id, nome: p.name || 'Conta', jogo: g ? g.name : '', st, stTxt: tr(stTxt), nums: nums.slice(0, 3), msg: v ? hudMsg(v) : '' };
  });
  const titulo = tr(travadas ? `${travadas} travada(s) · ${rodando} rodando` : `${rodando} de ${contas.length} rodando`);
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
