'use strict';
/* global cfg, toast */
// Trava de navegação: aviso "site bloqueado" com "Permitir este site", e a lista de
// sites liberados em Configurações > Segurança. Nomes começam com "trava".

function travaEsc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

function travaCaixa() {
  let c = document.getElementById('trava-avisos');
  if (!c) { c = document.createElement('div'); c.id = 'trava-avisos'; document.body.appendChild(c); }
  return c;
}

api.onNavBloqueado(({ token, conta, jogo, host, podePermitir, janelaNova }) => {
  const caixa = travaCaixa();
  while (caixa.children.length >= 3) caixa.firstChild.remove();
  const el = document.createElement('div');
  el.className = 'trava-aviso';
  el.innerHTML = `<div><b>🔒 Site bloqueado</b><span class="muted">${travaEsc(conta)}${jogo ? ` (${travaEsc(jogo)})` : ''} tentou abrir <b>${travaEsc(host)}</b>, que não é do jogo.</span>
    ${podePermitir ? '<span class="muted">Se for do próprio jogo (loja, login, mapa), permita: fica liberado só para este jogo.</span>' : ''}</div>
    <div class="trava-btns">${podePermitir ? '<button type="button" class="btn primary" data-a="ok">Permitir este site</button>' : ''}<button type="button" class="btn" data-a="x">Ok</button></div>`;
  const fechar = () => el.remove();
  el.querySelector('[data-a="x"]').addEventListener('click', fechar);
  const ok = el.querySelector('[data-a="ok"]');
  if (ok) {
    ok.addEventListener('click', async () => {
      const r = await api.navPermitir(token);
      fechar();
      toast(r ? (janelaNova ? `${host} liberado. Clique de novo no jogo para abrir.` : `${host} liberado para ${jogo || 'este jogo'}.`) : 'Esse aviso venceu. Tente de novo no jogo.');
      travaPintar();
    });
  }
  caixa.appendChild(el);
  setTimeout(fechar, 25000);
});

// Link de fora clicado no jogo: abriu no navegador da pessoa (src/linkfora.js).
api.onLinkFora(({ conta, host, navegador }) => toast(`${host} aberto no ${navegador}, no perfil de ${conta}. Entre uma vez e o login fica salvo.`));

async function travaPintar() {
  const ul = document.getElementById('trava-lista');
  if (!ul) return;
  const lib = (await api.navLiberados()) || {};
  ul.innerHTML = '';
  const nomes = (id) => { const g = (cfg.games || []).find((x) => x.id === id); return g ? g.name : id; };
  const itens = Object.entries(lib).flatMap(([gameId, doms]) => doms.map((d) => ({ gameId, d })));
  if (!itens.length) { ul.innerHTML = '<li class="muted">Nenhum site extra liberado.</li>'; return; }
  for (const { gameId, d } of itens) {
    const li = document.createElement('li');
    li.innerHTML = `<span><b>${travaEsc(d)}</b> <span class="muted">em ${travaEsc(nomes(gameId))}</span></span>`;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = 'Remover';
    b.addEventListener('click', async () => { await api.navRemover(gameId, d); travaPintar(); });
    li.appendChild(b);
    ul.appendChild(li);
  }
}

(() => {
  const aba = document.querySelector('.cfg-tab[data-sec="seguranca"]');
  if (aba) aba.addEventListener('click', () => travaPintar());
})();
