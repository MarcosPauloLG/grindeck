'use strict';

/* global api, cfg, $, esc, gameById, toast */

// Página "Extensões": explica como funciona, liga e
// desliga cada extensão em todas as contas ou só em algumas, e traz um
// catálogo pequeno de extensões conferidas na Chrome Web Store.

const EXT_CATALOGO = []; // só extensões feitas para os nossos jogos entram aqui

// Carteira da Ronin (extensão oficial): fica desligada até a pessoa escolher a conta.
const RONIN_ID = 'fnjhmkhhmkbjkkabndcnnogagogbneec';
const extLigada = (x, part) => x.on && (x.so ? x.so.includes(part) : !x.off.includes(part));

let extCache = [];
let extOcupado = false;

async function extAtualizar() {
  extCache = await api.extList().catch(() => []);
  if (typeof renderInicio === 'function') renderInicio();
}

function extInstaladaHtml(x) {
  const contas = cfg.panels.filter((p) => p.partition);
  const chips = contas.map((p) => {
    const ligada = extLigada(x, p.partition);
    return `<button type="button" class="ext-chip${ligada ? ' on' : ''}" data-ec="${esc(x.key)}" data-part="${esc(p.partition)}" ${x.on ? '' : 'disabled'} title="${ligada ? 'Ligada' : 'Desligada'} em ${esc(p.name)}">
      <span class="ini-ico" data-game="${esc(p.gameId)}"></span>${esc(p.name)}</button>`;
  }).join('');
  const cat = EXT_CATALOGO.find((c) => c.id === x.key);
  const nContas = x.on ? contas.filter((p) => extLigada(x, p.partition)).length : 0;
  return `<div class="ext-card${x.on ? '' : ' desligada'}">
    <div class="ext-card-top">
      <span class="ext-ico">${cat ? cat.ico : '🧩'}</span>
      <div class="ext-card-nome"><b>${esc(x.name)}</b><small>${x.version ? `v${esc(x.version)} · ` : ''}${x.from === 'loja' ? 'Chrome Web Store' : 'pasta'} · ligada em ${nContas} de ${contas.length} conta(s)</small></div>
      <label class="switch" title="Ligar ou desligar em todas as contas"><input type="checkbox" data-eon="${esc(x.key)}" ${x.on ? 'checked' : ''}><i></i></label>
    </div>
    ${x.error ? `<div class="ext-erro">Não carregou: ${esc(x.error)}</div>` : ''}
    ${contas.length ? `<div class="ext-chips">${chips}</div>` : '<div class="ini-vazio">Nenhuma conta aberta.</div>'}
    <div class="ext-card-pe"><span>Clique numa conta para ligar ou desligar só nela.</span><button type="button" class="btn-link" data-edel="${esc(x.key)}">Remover</button></div>
  </div>`;
}

function extRoninHtml() {
  const x = extCache.find((e) => e.key === RONIN_ID);
  const contas = cfg.panels.filter((p) => p.partition);
  const ligadas = x ? contas.filter((p) => extLigada(x, p.partition)) : [];
  const chips = x ? contas.map((p) => `<button type="button" class="ext-chip${ligadas.includes(p) ? ' on' : ''}" data-ec="${RONIN_ID}" data-part="${esc(p.partition)}"><span class="ini-ico" data-game="${esc(p.gameId)}"></span><span data-sem-traducao>${esc(p.name)}</span></button>`).join('') : '';
  return `<section>
    <div class="ini-sec-tit">Ronin Wallet<small>para jogos com "Entrar com Ronin Wallet"</small></div>
    <div class="ext-grid"><div class="ext-card ronin">
      <div class="ext-card-top"><span class="ext-ico">👛</span><div class="ext-card-nome"><b>Ronin Wallet</b><small>Extensão oficial da Chrome Web Store</small></div>
        ${x ? '<span class="ini-st">Instalada</span>' : `<button type="button" class="btn primary" data-ronin-inst ${extOcupado ? 'disabled' : ''}>Instalar</button>`}</div>
      ${x && x.error ? `<div class="ext-erro">Não carregou: ${esc(x.error)}</div>` : ''}
      ${x ? `<p class="ext-desc">Clique na conta que vai usar a carteira:</p><div class="ext-chips">${chips}</div>` : ''}
      ${ligadas.length ? `<div class="ext-chips">${ligadas.map((p) => `<button type="button" class="btn primary" data-ronin-abrir="${esc(p.partition)}">Abrir carteira · <span data-sem-traducao>${esc(p.name)}</span></button>`).join('')}</div>` : ''}
      <p class="ext-desc">A senha e as 12 palavras você digita só na janela da carteira, nunca na página de um jogo. O Grindeck não lê nem guarda nenhuma das duas. Use uma carteira só para jogar, com pouco saldo.</p>
      ${x ? `<div class="ext-card-pe"><span></span><button type="button" class="btn-link" data-edel="${RONIN_ID}">Remover</button></div>` : ''}
    </div></div>
  </section>`;
}

function extPaginaHtml() {
  const outras = extCache.filter((x) => x.key !== RONIN_ID); // a Ronin tem o cartão dela
  const tem = new Set(extCache.map((x) => x.key));
  return `
  <div class="ini-hero ext-hero">
    <h1>Extensões</h1>
    <p>Cada conta do Grindeck é um navegador separado, com o login dela. Uma extensão instalada aqui entra dentro desses navegadores, igual no Chrome, e você escolhe se ela fica ligada em todas as contas ou só em algumas.</p>
    <div class="ext-como">
      <div><b>1. Instale</b><span>Pelo link da Chrome Web Store ou por uma pasta, logo abaixo.</span></div>
      <div><b>2. Escolha as contas</b><span>A chave liga em todas. Clique nas contas para deixar só em algumas.</span></div>
      <div><b>3. Recarregue o jogo</b><span>A extensão começa a valer quando a página da conta recarrega.</span></div>
    </div>
    <p class="ext-aviso">Funcionam as que mexem na página (scripts, bloqueio de anúncio, tema escuro). O botão da barra do Chrome (janelinha) não aparece. Uma extensão consegue ler as páginas das contas: instale só de quem você confia.</p>
  </div>
  ${extRoninHtml()}
  <section>
    <div class="ini-sec-tit">Instaladas<small>${outras.length} extensão(ões)</small></div>
    ${outras.length ? `<div class="ext-grid">${outras.map(extInstaladaHtml).join('')}</div>` : '<div class="ini-vazio">Nenhuma extensão instalada ainda.</div>'}
  </section>
  <section>
    <div class="ini-sec-tit">Adicionar extensão</div>
    <div class="ext-grid">
      ${EXT_CATALOGO.map((c) => `<div class="ext-card cat">
        <div class="ext-card-top"><span class="ext-ico">${c.ico}</span><div class="ext-card-nome"><b>${esc(c.nome)}</b><small>Chrome Web Store</small></div>
        ${tem.has(c.id) ? '<span class="ini-st">Instalada</span>' : `<button type="button" class="btn primary" data-ecat="${c.id}" ${extOcupado ? 'disabled' : ''}>Instalar</button>`}</div>
        <p class="ext-desc">${esc(c.desc)}</p>
      </div>`).join('')}
      <div class="ext-card cat outra">
        <div class="ext-card-top"><span class="ext-ico">🔗</span><div class="ext-card-nome"><b>Outra extensão</b><small>pelo link ou por uma pasta</small></div></div>
        <div class="ext-outra"><input id="extp-link" placeholder="Link da Chrome Web Store"><button type="button" class="btn primary" data-elink ${extOcupado ? 'disabled' : ''}>Instalar</button></div>
        <button type="button" class="btn-link" data-epasta>Escolher pasta descompactada…</button>
      </div>
    </div>
  </section>`;
}

async function extAcao(fn, ok) {
  if (extOcupado) return;
  extOcupado = true;
  if (typeof renderInicio === 'function') renderInicio();
  let r;
  try { r = await fn(); } finally { extOcupado = false; }
  if (r && r.list) extCache = r.list;
  if (typeof renderInicio === 'function') renderInicio();
  if (r && r.ok) { if (ok) toast(ok(r)); } else if (r && r.error) toast(`Não deu certo: ${r.error}`);
  if (typeof contarExtensoes === 'function') contarExtensoes();
}

function extClique(e) {
  const t = e.target;
  const chip = t.closest('[data-ec]');
  if (chip) {
    const ligar = !chip.classList.contains('on');
    if (chip.dataset.ec === RONIN_ID) {
      // O jogo só enxerga a carteira depois de recarregar: já recarrega a conta.
      const v = [...views.values()].find((k) => k.p.partition === chip.dataset.part); // eslint-disable-line no-undef
      extAcao(() => api.extToggleConta(RONIN_ID, chip.dataset.part, ligar), () => { if (v && v.ready) v.wv.reload(); return ligar ? 'Ronin Wallet ligada nessa conta.' : 'Ronin Wallet desligada nessa conta.'; });
      return true;
    }
    extAcao(() => api.extToggleConta(chip.dataset.ec, chip.dataset.part, ligar), () => `${ligar ? 'Ligada' : 'Desligada'} nessa conta. Recarregue o jogo.`);
    return true;
  }
  const del = t.closest('[data-edel]');
  if (del) { extAcao(() => api.extRemove(del.dataset.edel), () => 'Extensão removida.'); return true; }
  const cat = t.closest('[data-ecat]');
  if (cat) {
    cat.textContent = 'Baixando…';
    extAcao(() => api.extAddStore(`https://chromewebstore.google.com/detail/${cat.dataset.ecat}`), (r) => `${r.added.name} instalada em todas as contas. Recarregue os jogos.`);
    return true;
  }
  if (t.closest('[data-elink]')) {
    const link = ($('#extp-link').value || '').trim();
    if (!link) { toast('Cole o link da extensão na Chrome Web Store.'); return true; }
    extAcao(() => api.extAddStore(link), (r) => `${r.added.name} instalada em todas as contas. Recarregue os jogos.`);
    return true;
  }
  if (t.closest('[data-ronin-inst]')) {
    t.closest('[data-ronin-inst]').textContent = 'Baixando…';
    extAcao(() => api.roninInstalar(), () => 'Ronin Wallet instalada. Agora escolha a conta.');
    return true;
  }
  const carteira = t.closest('[data-ronin-abrir]');
  if (carteira) { extAcao(() => api.roninAbrir(carteira.dataset.roninAbrir)); return true; }
  if (t.closest('[data-epasta]')) {
    extAcao(() => api.extAddFolder(), (r) => (r.added ? `${r.added.name} instalada em todas as contas. Recarregue os jogos.` : 'Nenhuma pasta escolhida.'));
    return true;
  }
  return false;
}

function extMudou(e) {
  const sw = e.target.closest('[data-eon]');
  if (!sw) return;
  extAcao(() => api.extToggle(sw.dataset.eon, sw.checked), () => `${sw.checked ? 'Ligada' : 'Desligada'} em todas as contas. Recarregue os jogos.`);
}
