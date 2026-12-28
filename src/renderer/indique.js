'use strict';

/* global cfg, $, toast, gameById, gameIcon, createAccount, layout, rolarPara, save, DEFAULT_GAMES */

// ---------------------------------------------------------------------------
// Configurações → Criar conta: links de indicação do criador do Grindeck.
// "Criar conta" abre uma conta nova do jogo já na página do link (login
// separado, como qualquer conta). "Copiar" copia o link para mandar ou abrir
// no navegador. Nada é feito sozinho: só quando a pessoa clica.
// ---------------------------------------------------------------------------

const REF_LINKS = [
  { gameId: 'pokeidle', url: 'https://pokeidle.io/?ref=U82MTFW' },
  { gameId: 'pokeafk', url: 'https://pokeafk.io/r/25c859b85c' },
  { gameId: 'pokemoon', url: 'https://idlepokemoon.com.br/login?ref=HSBRPXC' },
  { gameId: 'grandline', url: 'https://grandline.idleverse.online/play?ref=CXRX-PTAQ' },
  { gameId: 'valoridle', url: 'https://valoridle.com.br/?ref=QVQLGEY' },
  { gameId: 'pokehunt', url: 'https://pokehunt.com.br/?r=LoboMarz' },
  { gameId: 'narutoidle', url: 'https://narutoidleonline.com/?ref=lobomarz' },
];

// O jogo pode ter sido removido da barra lateral: volta com os dados do catálogo.
function refJogo(gameId) {
  let g = gameById(gameId);
  if (!g) {
    const d = DEFAULT_GAMES.find((x) => x.id === gameId);
    if (!d) return null;
    g = { ...d };
    cfg.games.push(g);
  }
  return g;
}

function refCriarConta(r) {
  const g = refJogo(r.gameId);
  if (!g) return;
  const p = createAccount(g.id, null, null, r.url);
  if (!p) return;
  const dlg = $('#dlg-settings');
  if (dlg.open) dlg.close();
  cfg.inicio = false;
  cfg.selectedGame = g.id;
  layout();
  rolarPara(p.id);
  save();
  toast(`${g.name}: ${p.name} aberta no link de indicação. Crie a sua conta dentro do painel. Obrigado! 💜`);
}

async function refCopiar(r, b) {
  try {
    await navigator.clipboard.writeText(r.url);
    b.textContent = 'Copiado ✓';
    setTimeout(() => { b.textContent = 'Copiar'; }, 1500);
  } catch { toast(`Não deu para copiar. O link é: ${r.url}`); }
}

function refRender() {
  const box = $('#ref-lista');
  if (!box) return;
  box.textContent = '';
  for (const r of REF_LINKS) {
    const d = DEFAULT_GAMES.find((x) => x.id === r.gameId);
    const g = gameById(r.gameId) || d;
    if (!g) continue;
    const item = document.createElement('div');
    item.className = 'ref-item';
    item.appendChild(gameIcon(g));
    const txt = document.createElement('div');
    txt.className = 'ref-txt';
    const nome = document.createElement('b');
    nome.textContent = g.name;
    const link = document.createElement('code');
    link.textContent = r.url;
    txt.append(nome, link);
    const copiar = document.createElement('button');
    copiar.type = 'button';
    copiar.className = 'btn';
    copiar.textContent = 'Copiar';
    copiar.title = 'Copiar o link para abrir no navegador ou mandar para alguém';
    copiar.addEventListener('click', () => refCopiar(r, copiar));
    const criar = document.createElement('button');
    criar.type = 'button';
    criar.className = 'btn primary';
    criar.textContent = 'Criar conta';
    criar.title = `Abrir uma conta nova de ${g.name} aqui no app, já no link de indicação`;
    criar.addEventListener('click', () => refCriarConta(r));
    item.append(txt, copiar, criar);
    box.appendChild(item);
  }
}


const refAba = document.querySelector('#dlg-settings .cfg-tab[data-sec="indique"]');
if (refAba) refAba.addEventListener('click', refRender);
