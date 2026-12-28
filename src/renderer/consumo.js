'use strict';

/* global $, views, cfg, esc, gameById, ultimaMetrica, monitorHtml, memTxt */

// ---------------------------------------------------------------------------
// Barra de consumo: botão 📊 na barra de cima (em todas as abas) que desce um
// painel flutuante com o mesmo monitor do Início (CPU, RAM e memória por parte)
// e as contas que mais gastam. Atualiza junto com a leitura de CPU do app.
// Também cuida das seções da janela de Configurações.
// ---------------------------------------------------------------------------

const CONSUMO_KEY = 'multiidle-consumo-aberto';
let consumoAberto = false;

function consumoTopHtml() {
  const m = ultimaMetrica;
  if (!m) return '';
  const lista = [...views.values()]
    .map((v) => ({ v, d: v.wcId != null ? m.byWc[v.wcId] : null }))
    .filter((x) => x.d)
    .sort((a, b) => b.d.cpu - a.d.cpu)
    .slice(0, 5);
  if (!lista.length) return '';
  return `<div class="consumo-top"><div class="consumo-top-tit">Contas que mais gastam</div>${lista.map(({ v, d }) => {
    const g = gameById(v.p.gameId);
    const pct = Math.min(100, d.cpu);
    return `<div class="consumo-conta" data-id="${esc(v.p.id)}" title="Ir para esta conta">
      <span class="consumo-nome"><b>${esc(v.p.name)}</b><small>${esc(g ? g.name : '')}</small></span>
      <span class="consumo-barra"><i style="width:${Math.max(2, pct)}%"></i></span>
      <span class="consumo-num">${pct.toFixed(1)}%<small>${memTxt(d.memMB)}</small></span>
    </div>`;
  }).join('')}</div>`;
}

function consumoAtualizar() {
  if (esperaClique('consumoAtualizar', consumoAtualizar)) return;
  if (!consumoAberto) return;
  const corpo = $('#consumo-corpo');
  if (!corpo || typeof monitorHtml !== 'function') return;
  corpo.innerHTML = monitorHtml() + consumoTopHtml();
}

function consumoMostrar(on) {
  consumoAberto = !!on;
  try { localStorage.setItem(CONSUMO_KEY, consumoAberto ? '1' : ''); } catch { /* sem espaço */ }
  $('#consumo-flutuante').classList.toggle('on', consumoAberto);
  $('#btn-consumo').classList.toggle('on', consumoAberto);
  consumoAtualizar();
}

$('#btn-consumo').addEventListener('click', () => consumoMostrar(!consumoAberto));
$('#consumo-fechar').addEventListener('click', () => consumoMostrar(false));
$('#consumo-liberar').addEventListener('click', async () => {
  const b = $('#consumo-liberar');
  if (b.disabled) return;
  b.disabled = true;
  b.textContent = '🧹 Liberando…';
  try {
    const r = await window.api.freeRam();
    if (r) {
      const ganho = Math.max(0, r.antes - r.depois);
      toast(ganho > 0 ? `RAM liberada: ${memTxt(r.antes)} → ${memTxt(r.depois)} (−${memTxt(ganho)})` : 'A memória já estava enxuta.'); // eslint-disable-line no-undef
    }
  } catch { toast('Não foi possível liberar a RAM agora.'); } // eslint-disable-line no-undef
  b.disabled = false;
  b.textContent = '🧹 Liberar RAM';
});
$('#consumo-corpo').addEventListener('click', (e) => {
  const linha = e.target.closest('.consumo-conta');
  if (linha && typeof focusPanel === 'function') focusPanel(linha.dataset.id); // eslint-disable-line no-undef
});
try { if (localStorage.getItem(CONSUMO_KEY) === '1') consumoMostrar(true); } catch { /* ok */ }

// ---------- Configurações: menu de seções ----------
function cfgSecao(nome) {
  for (const b of document.querySelectorAll('#dlg-settings .cfg-tab')) b.classList.toggle('on', b.dataset.sec === nome);
  for (const s of document.querySelectorAll('#dlg-settings .cfg-sec')) s.classList.toggle('on', s.dataset.sec === nome);
}
for (const b of document.querySelectorAll('#dlg-settings .cfg-tab')) b.addEventListener('click', () => cfgSecao(b.dataset.sec));
