'use strict';

/* global cfg, $ */

// Contagem anônima de uso: pergunta uma vez (nada é enviado antes) e fica em Configurações.
async function usoResponder(sim) {
  cfg.settings.contarUso = sim;
  $('#uso-cfg').checked = sim;
  const b = $('#uso-aviso');
  if (b) b.remove();
  await api.usoMudar(sim);
}
async function initUso() {
  $('#uso-cfg').checked = cfg.settings.contarUso === true;
  $('#uso-cfg').addEventListener('change', (e) => usoResponder(e.target.checked));
  if (typeof cfg.settings.contarUso === 'boolean' || !(await api.usoAtivo())) return;
  const b = document.createElement('div');
  b.id = 'uso-aviso';
  b.setAttribute('role', 'region');
  b.innerHTML = `<b>Contar o seu uso?</b>
    <p>Uma vez por dia o Grindeck envia um código aleatório e a versão do app, só para saber quantas pessoas usam. Não envia nome, contas, logins nem jogos.</p>
    <div><button type="button" class="btn" data-uso="nao">Não participar</button><button type="button" class="btn primary" data-uso="sim">Pode contar</button></div>`;
  b.addEventListener('click', (e) => { const t = e.target.closest('[data-uso]'); if (t) usoResponder(t.dataset.uso === 'sim'); });
  document.body.appendChild(b);
}
const usoEsperar = setInterval(() => {
  if (typeof cfg === 'undefined' || !cfg || !cfg.settings || !$('#uso-cfg')) return;
  clearInterval(usoEsperar);
  initUso();
}, 200);
