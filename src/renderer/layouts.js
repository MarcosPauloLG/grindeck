'use strict';

/* global cfg, views, $, tipoLayout, visiblePanels, contaDestaque, porEmDestaque, contaHtml, trocarIcones,
   lerResumoJogo, guardarAmostra, acaoDoCartao, layout, save, maximizedId:writable */

// ---------------------------------------------------------------------------
// Layouts especiais com cartões de resumo (os mesmos do Início):
//   Painel + Jogo  cartões em coluna à esquerda e o jogo escolhido à direita
//   Só Painel      só os cartões, em grade; clicar abre o jogo em tela cheia
// As contas que não aparecem ficam no Eco automático (como fora da vista).
// ---------------------------------------------------------------------------

const LADO_EVERY = 5000;
let ladoLendo = false;

function ladoAtivo() {
  if (typeof cfg === 'undefined' || !cfg || !cfg.panels) return null;
  const t = typeof tipoLayout === 'function' ? tipoLayout() : null;
  return !cfg.inicio && !maximizedId && (t === 'painel-jogo' || t === 'so-painel') ? t : null;
}

function renderLado() {
  if (esperaClique('renderLado', renderLado)) return;
  const box = $('#lay-lado');
  if (!box) return;
  const t = ladoAtivo();
  box.hidden = !t;
  if (!t) return;
  const list = visiblePanels();
  const ativo = t === 'painel-jogo' ? contaDestaque(list) : null;
  const sc = box.scrollTop;
  box.innerHTML = list.length
    ? `<div class="lado-contas">${list.map((p) => contaHtml(p).replace('class="ini-conta ', `class="ini-conta${ativo && ativo.id === p.id ? ' lado-ativo' : ''} `)).join('')}</div>`
    : '<div class="ini-vazio">Nenhuma conta aberta ainda.</div>';
  trocarIcones(box);
  box.scrollTop = sc;
}

// Abre a conta: no Painel + Jogo vira o jogo da direita; no Só Painel, tela cheia.
function ladoAbrir(id) {
  if (ladoAtivo() === 'painel-jogo') { porEmDestaque(id); return; }
  maximizedId = id;
  layout();
}

async function lerLado() {
  if (ladoLendo || !ladoAtivo() || document.hidden) return;
  ladoLendo = true;
  try {
    const list = visiblePanels();
    await Promise.all(list.map((p) => { const v = views.get(p.id); return v ? lerResumoJogo(v).catch(() => null) : null; }));
    for (const p of list) { const v = views.get(p.id); if (v) guardarAmostra(p, v); }
  } finally { ladoLendo = false; }
  renderLado();
}

function initLado() {
  const box = $('#lay-lado');
  if (!box) return;
  box.addEventListener('click', (e) => {
    const conta = e.target.closest('[data-conta]');
    if (!conta) return;
    const cact = e.target.closest('[data-cact]');
    if (cact && cact.dataset.cact !== 'mostrar') { acaoDoCartao(conta.dataset.conta, cact.dataset.cact); renderLado(); return; }
    ladoAbrir(conta.dataset.conta);
  });
  setInterval(lerLado, LADO_EVERY);
  lerLado();
}

initLado();
