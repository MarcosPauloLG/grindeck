'use strict';

/* global api, $, openSettings, cfgSecao */

// ---------------------------------------------------------------------------
// Apoiar: botão na barra lateral, cartão do Mercado Pago (só se houver link)
// e "outras formas de ajudar". Os links ficam fixos no processo principal.
// ---------------------------------------------------------------------------

function apoioAbrirAba() {
  openSettings();
  cfgSecao('apoiar');
}

function apoioMsg(t) {
  const m = $('#apoio-msg');
  if (!m) return;
  m.textContent = t;
  clearTimeout(apoioMsg.timer);
  apoioMsg.timer = setTimeout(() => { m.textContent = ''; }, 4000);
}

api.apoioLinks().then((links) => {
  const c = $('#apoio-cartao');
  if (c) c.hidden = !(Array.isArray(links) && links.includes('cartao'));
}).catch(() => {});

$('#btn-apoiar').addEventListener('click', apoioAbrirAba);
$('#btn-apoiar-top').addEventListener('click', apoioAbrirAba);

document.querySelector('#dlg-settings .cfg-sec[data-sec="apoiar"]').addEventListener('click', async (e) => {
  const abrir = e.target.closest('[data-apoio]');
  if (abrir) {
    const ok = await api.apoioAbrir(abrir.dataset.apoio).catch(() => false);
    apoioMsg(ok ? 'Abrindo no seu navegador…' : 'Não deu para abrir o link.');
    return;
  }
  const ir = e.target.closest('[data-apoio-ir]');
  if (ir) { cfgSecao(ir.dataset.apoioIr); return; }
  const copiar = e.target.closest('[data-apoio-copiar]');
  if (copiar) {
    try { await navigator.clipboard.writeText(copiar.dataset.apoioCopiar); apoioMsg('Link copiado! É só colar para os amigos.'); } catch { apoioMsg(copiar.dataset.apoioCopiar); }
  }
});
