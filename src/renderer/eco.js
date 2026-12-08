'use strict';

/* global cfg, views, $, toast, gameById */

// ---------------------------------------------------------------------------
// Eco: o que você faz numa conta (clique, rolagem, teclas) acontece igual nas
// outras contas do MESMO jogo que estão abertas na tela.
//
// A página da conta onde você mexe avisa cada clique/tecla (console.log com uma
// marca); o app repete com sendInputEvent nas outras. O ponto do clique vai em
// proporção do tamanho do painel, então funciona melhor com os painéis do mesmo
// tamanho. Não grava nada: desliga sozinho ao fechar o app.
// ---------------------------------------------------------------------------

const ECO_MARCA = '__multiidle_eco__';
let ecoJogo = null; // id do jogo com o Eco ligado
const ecoCalado = new Map(); // conta -> até quando ignora o que ela avisa (é eco nosso)

// Instalado na página do jogo. Só avisa eventos de verdade (isTrusted) e só enquanto ligado.
const ECO_ESCUTA = (on) => `(() => {
  window.__miEco = ${on ? 'true' : 'false'};
  if (window.__miEcoPronto) return true;
  window.__miEcoPronto = true;
  const marca = ${JSON.stringify(ECO_MARCA)};
  const manda = (o) => { if (window.__miEco) console.log(marca + JSON.stringify(o)); };
  const pos = (e) => ({ rx: e.clientX / Math.max(1, innerWidth), ry: e.clientY / Math.max(1, innerHeight) });
  const mods = (e) => [e.shiftKey && 'shift', e.ctrlKey && 'control', e.altKey && 'alt', e.metaKey && 'meta'].filter(Boolean);
  const bt = (e) => (e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left');
  addEventListener('mousedown', (e) => { if (e.isTrusted) manda({ t: 'down', ...pos(e), b: bt(e), n: e.detail || 1, m: mods(e) }); }, true);
  addEventListener('mouseup', (e) => { if (e.isTrusted) manda({ t: 'up', ...pos(e), b: bt(e), n: e.detail || 1, m: mods(e) }); }, true);
  addEventListener('wheel', (e) => { if (e.isTrusted) manda({ t: 'wheel', ...pos(e), dx: e.deltaX, dy: e.deltaY }); }, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (e.isTrusted) manda({ t: 'kd', k: e.key, m: mods(e) }); }, true);
  addEventListener('keyup', (e) => { if (e.isTrusted) manda({ t: 'ku', k: e.key, m: mods(e) }); }, true);
  return true;
})()`;

// Nome da tecla no formato do sendInputEvent.
const TECLAS = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ' ': 'Space', Escape: 'Escape', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown' };
const nomeTecla = (k) => (TECLAS[k] || (/^F\d{1,2}$/.test(k) ? k : (k && k.length === 1 ? k : null)));

function ecoContas(gameId) {
  return [...views.values()].filter((v) => v.p.gameId === gameId && v.ready && v.p.cpu !== 'frozen');
}

function ecoInstalar(v) {
  if (!v.ready) return;
  v.wv.executeJavaScript(ECO_ESCUTA(ecoJogo === v.p.gameId)).catch(() => {});
}

// Repete numa conta o que veio de outra.
function ecoRepetir(alvo, o) {
  const wv = alvo.wv;
  const w = wv.clientWidth; const h = wv.clientHeight;
  if (!w || !h) return; // painel escondido (outro jogo na tela)
  ecoCalado.set(alvo.p.id, Date.now() + 400);
  const x = Math.round(o.rx * w); const y = Math.round(o.ry * h);
  const modifiers = Array.isArray(o.m) ? o.m : [];
  try {
    if (o.t === 'down') {
      wv.sendInputEvent({ type: 'mouseMove', x, y, modifiers });
      wv.sendInputEvent({ type: 'mouseDown', x, y, button: o.b, clickCount: o.n || 1, modifiers });
    } else if (o.t === 'up') {
      wv.sendInputEvent({ type: 'mouseUp', x, y, button: o.b, clickCount: o.n || 1, modifiers });
    } else if (o.t === 'wheel') {
      wv.sendInputEvent({ type: 'mouseWheel', x, y, deltaX: -o.dx, deltaY: -o.dy, canScroll: true });
    } else if (o.t === 'kd' || o.t === 'ku') {
      const k = nomeTecla(o.k);
      if (!k) return;
      wv.sendInputEvent({ type: o.t === 'kd' ? 'keyDown' : 'keyUp', keyCode: k, modifiers });
      // Letra/número digitado: o "char" é o que escreve no campo.
      if (o.t === 'kd' && o.k.length === 1 && !modifiers.some((m) => m === 'control' || m === 'alt' || m === 'meta')) {
        wv.sendInputEvent({ type: 'char', keyCode: o.k, modifiers });
      }
    }
  } catch { /* painel fechando */ }
}

// Chamado a cada carregamento do painel.
function ecoPronto(v) {
  if (!v.ecoOuvindo) {
    v.ecoOuvindo = true;
    v.wv.addEventListener('console-message', (e) => {
      const msg = e.message || '';
      if (!ecoJogo || v.p.gameId !== ecoJogo || !msg.startsWith(ECO_MARCA)) return;
      if ((ecoCalado.get(v.p.id) || 0) > Date.now()) return; // é o eco que nós mesmos mandamos
      let o = null;
      try { o = JSON.parse(msg.slice(ECO_MARCA.length)); } catch { return; }
      for (const alvo of ecoContas(ecoJogo)) if (alvo !== v) ecoRepetir(alvo, o);
    });
  }
  ecoInstalar(v);
}

function ecoLigar(gameId) {
  ecoJogo = ecoJogo === gameId ? null : gameId;
  for (const v of views.values()) if (v.ready) ecoInstalar(v);
  ecoBotao(gameById(cfg.selectedGame));
  const g = gameById(gameId);
  if (ecoJogo) toast(`Eco ligado: o que você fizer numa conta de ${g ? g.name : 'este jogo'} acontece igual nas outras.`);
  else toast('Eco desligado.');
}

// Botão "Eco" na barra de cima (só quando um jogo está escolhido).
function ecoBotao(sel) {
  const b = $('#btn-eco');
  if (!b) return;
  b.hidden = !sel;
  const on = !!sel && ecoJogo === sel.id;
  b.classList.toggle('on', on);
  b.innerHTML = `<span class="eco-ico">🔁</span><span>Eco${on ? ' ligado' : ''}</span>`;
  b.title = on
    ? 'Eco ligado: cliques, rolagem e teclas numa conta se repetem nas outras contas deste jogo. Clique para desligar.'
    : 'Eco: o que você fizer numa conta acontece igual em todas as contas deste jogo (melhor com os painéis do mesmo tamanho).';
  document.body.classList.toggle('eco-on', !!ecoJogo);
  for (const v of views.values()) v.el.classList.toggle('eco-conta', !!ecoJogo && v.p.gameId === ecoJogo);
}

$('#btn-eco').addEventListener('click', () => { if (cfg.selectedGame && gameById(cfg.selectedGame)) ecoLigar(cfg.selectedGame); });
