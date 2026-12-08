'use strict';

/* global cfg, $, gameById, api */

// ---------------------------------------------------------------------------
// Precificar (só no PokeIdle): abre dentro do app o "Precificador de Pokémon"
// (briaoale.github.io/tools/precificador-pokemon), que estima o preço em Gemas
// pelas vendas reais do mercado do jogo. A página é de outra pessoa: o app só
// a mostra numa sessão própria (sem as contas) e, no botão "Precificar o que
// copiei", passa a ficha copiada do jogo para ela pelo próprio código da página.
// ---------------------------------------------------------------------------

const PRECO_URL = 'https://briaoale.github.io/tools/precificador-pokemon/';
const PRECO_PARTITION = 'persist:precificador';
let precoWv = null;

function precoEhPokeidle(g) {
  return !!g && (g.id === 'pokeidle' || /pokeidle\.io/.test(String(g.url || '')));
}

function precoBotao(sel) {
  const b = $('#btn-preco');
  if (!b) return;
  b.hidden = !precoEhPokeidle(sel);
  if (!b.hidden) b.innerHTML = '<span class="hunt-ico">💎</span><span>Precificar</span>';
}

function precoStatus(t) { $('#preco-status').textContent = t; }

function precoAbrir(url) {
  const dlg = $('#dlg-preco');
  if (!precoWv) {
    precoWv = document.createElement('webview');
    precoWv.setAttribute('partition', PRECO_PARTITION);
    precoWv.setAttribute('src', url || PRECO_URL);
    $('#preco-corpo').appendChild(precoWv);
  } else if (url) {
    precoWv.loadURL(url).catch(() => {});
  }
  if (!dlg.open) dlg.showModal();
}

// Lê a ficha copiada do jogo e abre o precificador já com ela.
async function precoColar() {
  let texto = '';
  try { texto = String(await api.clipboardText() || ''); } catch { texto = ''; }
  if (!/esp[ée]cie|species/i.test(texto)) {
    precoStatus('Não achei uma ficha copiada. No jogo, abra o Pokémon, clique em "Copiar p/ ChatGPT" e tente de novo.');
    precoAbrir();
    return;
  }
  precoAbrir();
  precoStatus('Lendo a ficha…');
  try {
    // Espera a página carregar o código dela (PokeIdleFicha) e monta o link com a ficha.
    let link = null;
    for (let i = 0; i < 40 && !link; i++) {
      try {
        link = await precoWv.executeJavaScript(`(() => {
          if (!window.PokeIdleFicha) return null;
          const f = PokeIdleFicha.parse(${JSON.stringify(texto)});
          return f && f.nome ? PokeIdleFicha.toLink(f, { zMove: /Z-Move:\\s*(?!nenhum|none|não|nao)\\S/i.test(${JSON.stringify(texto)}), aoe: /TM AoE:\\s*(sim|yes)/i.test(${JSON.stringify(texto)}) }) : '';
        })()`);
      } catch { link = null; }
      if (link === null) await new Promise((r) => setTimeout(r, 250));
    }
    if (!link) { precoStatus('A ficha copiada não foi reconhecida. Cole ela direto na página abaixo.'); return; }
    // A página escuta a troca do "#": limpa antes, para a mesma ficha também recarregar.
    if (String(precoWv.getURL()).startsWith(PRECO_URL)) {
      await precoWv.executeJavaScript(`location.hash = ''; location.hash = ${JSON.stringify(link)}; true`);
    } else {
      await precoWv.loadURL(`${PRECO_URL}#${link}`);
    }
    precoStatus('Pronto: veja o preço justo e as vendas parecidas abaixo. Para outro Pokémon, copie a ficha no jogo e clique de novo.');
  } catch {
    precoStatus('Não deu para abrir a ficha. Cole ela direto na página abaixo.');
  }
}

$('#btn-preco').addEventListener('click', () => { if (precoEhPokeidle(gameById(cfg.selectedGame))) precoAbrir(); });
$('#preco-colar').addEventListener('click', () => { precoColar(); });
$('#preco-inicio').addEventListener('click', () => { if (precoWv) precoWv.loadURL(PRECO_URL).catch(() => {}); });
