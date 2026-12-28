'use strict';

/* global $, cfg, views, ICONS, esperaClique, visiblePanels, statusOf, gameById, gameIcon, openPanelMenu, quickAdd,
   openPanelDialog, tipoLayout, contaDestaque, porEmDestaque, layout, applyMute, save, memTxt, currentId:writable, maximizedId:writable */

// ---------------------------------------------------------------------------
// Abas das contas, acima dos painéis. "Todas" mostra a grade como sempre; clicar numa conta deixa
// só ela, grande. As outras continuam abertas e jogando por trás. Botão direito: menu da conta.
// ---------------------------------------------------------------------------

let abasRetrato = '';

function abaAbrir(id) {
  if (id && tipoLayout() === 'painel-jogo') { maximizedId = null; currentId = id; porEmDestaque(id); return; }
  maximizedId = id;
  if (id) currentId = id;
  layout();
  const v = id && views.get(id);
  if (v && v.ready) v.wv.focus();
}

function abaConta(p, ativa) {
  const v = views.get(p.id);
  const [st, label] = v ? statusOf(v) : ['normal', ''];
  const g = gameById(p.gameId);
  const mudo = p.muted || cfg.globalMuted;
  const aba = document.createElement('div');
  aba.className = `aba${ativa ? ' ativa' : ''}${mudo ? ' muda' : ''}`;
  aba.dataset.id = p.id;
  aba.dataset.st = st;
  aba.innerHTML = '<button type="button" class="aba-b"><i class="aba-st"></i><span class="aba-nome"></span><small class="aba-mem"></small></button><button type="button" class="aba-som"></button>';
  if (cfg.selectedGame === 'all' && g) $('.aba-st', aba).after(gameIcon(g));
  $('.aba-nome', aba).textContent = p.name;
  const b = $('.aba-b', aba);
  b.title = `${g ? `${g.name} · ` : ''}${p.name}${label ? ` · ${label}` : ''}`;
  b.setAttribute('aria-pressed', String(!!ativa));
  b.addEventListener('click', () => abaAbrir(p.id));
  aba.addEventListener('contextmenu', (e) => { e.preventDefault(); if (v) openPanelMenu(v, aba); });
  const som = $('.aba-som', aba);
  som.innerHTML = mudo ? ICONS.muted : ICONS.volume;
  som.title = cfg.globalMuted ? 'Tudo está mutado (botão no topo)' : p.muted ? 'Ligar o som desta conta' : 'Tirar o som desta conta';
  som.disabled = !!cfg.globalMuted;
  som.addEventListener('click', () => { p.muted = !p.muted; if (v) applyMute(v); save(); });
  return aba;
}

function renderAbas() {
  if (esperaClique('abas', renderAbas)) return;
  const box = $('#abas');
  const list = visiblePanels();
  box.hidden = !!cfg.inicio || !list.length;
  if (box.hidden) return;
  const tipo = tipoLayout();
  const grande = !maximizedId && tipo === 'painel-jogo' ? contaDestaque(list) : null;
  const ativa = maximizedId || (grande ? grande.id : null);
  // Só refaz quando algo muda (com muitas contas, isto roda o tempo todo).
  const retrato = JSON.stringify([cfg.selectedGame, ativa, cfg.globalMuted, cfg.settings.idioma, list.map((p) => {
    const v = views.get(p.id);
    const g = gameById(p.gameId);
    return [p.id, p.name, !!p.muted, v ? statusOf(v) : 0, g ? [g.name, g.color, g.icon] : 0];
  })]);
  if (retrato !== abasRetrato) {
    abasRetrato = retrato;
    const lista = $('.abas-lista', box);
    const pos = lista.scrollLeft;
    lista.replaceChildren(...list.map((p) => abaConta(p, p.id === ativa)));
    lista.scrollLeft = pos;
    abasMemoria();
    const at = $('.aba.ativa', lista);
    if (at) at.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  const todas = $('#aba-todas');
  todas.classList.toggle('ativa', !ativa);
  todas.setAttribute('aria-pressed', String(!ativa));
  $('b', todas).textContent = list.length;
}

// Memória de cada conta: troca só o número (a cada leitura de consumo).
function abasMemoria() {
  const m = ultimaMetrica; // eslint-disable-line no-undef
  for (const aba of document.querySelectorAll('#abas .aba')) {
    const v = views.get(aba.dataset.id);
    const d = m && v && v.wcId != null ? m.byWc[v.wcId] : null;
    const t = d ? memTxt(d.memMB) : '';
    const el = $('.aba-mem', aba);
    if (el.textContent !== t) el.textContent = t;
  }
}

(() => {
  const box = $('#abas');
  $('#aba-todas').insertAdjacentHTML('afterbegin', ICONS.grid);
  $('#aba-todas').addEventListener('click', () => abaAbrir(null));
  $('#aba-mais').addEventListener('click', () => { if (gameById(cfg.selectedGame)) quickAdd(cfg.selectedGame); else openPanelDialog(); });
  // Muitas contas: a roda do mouse anda para os lados.
  const lista = $('.abas-lista', box);
  lista.addEventListener('wheel', (e) => { if (!e.deltaX) { lista.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
})();
