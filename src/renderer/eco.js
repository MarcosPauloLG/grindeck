'use strict';

/* global cfg, views, $, toast, gameById */

// ---------------------------------------------------------------------------
// Espelhar contas: o que você faz numa conta (clique, rolagem, teclas)
// acontece igual nas outras contas do MESMO jogo, estejam na tela ou não.
//
// A página da conta onde você mexe avisa cada clique/tecla (console.log com uma
// marca) dizendo QUAL elemento foi clicado (caminho na página + texto) e em que
// ponto dele. Nas outras contas o app acha o mesmo elemento e clica nele com
// sendInputEvent. Assim o clique acerta mesmo com os painéis de tamanhos
// diferentes (2, 4, 9 ou 16 telas, conta maximizada ou fora da vista). Se não
// achar o elemento, usa a posição proporcional, como antes.
// Não grava nada: desliga sozinho ao fechar o app.
// (No código continua "eco" por causa do nome antigo do botão.)
// ---------------------------------------------------------------------------

const ECO_MARCA = '__multiidle_eco__';
let ecoJogo = null; // id do jogo espelhado, 'all' (todos, cada um com as suas contas) ou null
const ecoCalado = new Map(); // conta -> até quando ignora o que ela avisa (é o espelho nosso)

// Telas que ficam de fora do espelho (botão 🪞 na barra de cada tela).
// Fica guardado neste PC: dá para espelhar só a 3 e a 4, por exemplo.
const ECO_FORA_KEY = 'multiidle-espelho-fora';
const ecoFora = new Set((() => { try { return JSON.parse(localStorage.getItem(ECO_FORA_KEY) || '[]'); } catch { return []; } })());
const ecoNaConta = (v) => !ecoFora.has(v.p.id);

// Instalado na página do jogo. Só avisa eventos de verdade (isTrusted) e só enquanto ligado.
const ECO_ESCUTA = (on) => `(() => {
  window.__miEco = ${on ? 'true' : 'false'};
  if (window.__miEcoPronto) return true;
  window.__miEcoPronto = true;
  const marca = ${JSON.stringify(ECO_MARCA)};
  const texto = (el) => String(el.innerText || el.value || (el.getAttribute && (el.getAttribute('aria-label') || el.getAttribute('title') || el.getAttribute('alt'))) || '').trim().replace(/\\s+/g, ' ').slice(0, 60);
  // Caminho do elemento: tag e posição entre os irmãos de mesma tag, de cima para baixo.
  const caminho = (el) => {
    const p = [];
    for (let n = el; n && n.nodeType === 1 && n !== document.documentElement; n = n.parentElement) {
      let i = 0;
      for (let s = n.previousElementSibling; s; s = s.previousElementSibling) if (s.tagName === n.tagName) i++;
      p.unshift(n.tagName.toLowerCase() + ':' + i);
    }
    return p;
  };
  const alvo = (e) => {
    const el = e.target && e.target.nodeType === 1 ? e.target : null;
    if (!el || el === document.documentElement || el === document.body) return {};
    const r = el.getBoundingClientRect();
    return { p: caminho(el), tx: texto(el), ex: r.width ? (e.clientX - r.left) / r.width : 0.5, ey: r.height ? (e.clientY - r.top) / r.height : 0.5 };
  };
  // Usado pelo app nas OUTRAS contas: acha o mesmo elemento e diz onde clicar.
  window.__miEcoAcha = (d, rolar) => {
    if (!d || !Array.isArray(d.p) || !d.p.length) return null;
    let el = document.documentElement;
    for (const passo of d.p) {
      const [tag, i] = passo.split(':');
      el = el && [...el.children].filter((c) => c.tagName.toLowerCase() === tag)[Number(i)];
      if (!el) break;
    }
    // Lista que mudou (itens em outra ordem): procura pelo mesmo texto.
    if (d.tx && (!el || texto(el) !== d.tx)) {
      const tag = d.p[d.p.length - 1].split(':')[0];
      const igual = [...document.getElementsByTagName(tag)].find((c) => texto(c) === d.tx && c.getClientRects().length);
      if (igual) el = igual;
    }
    if (!el || !el.isConnected) return null;
    let r = el.getBoundingClientRect();
    if (rolar && (r.bottom < 0 || r.top > innerHeight || r.right < 0 || r.left > innerWidth)) {
      el.scrollIntoView({ block: 'center', inline: 'center' });
      r = el.getBoundingClientRect();
    }
    if (!r.width || !r.height) return null;
    return [r.left + d.ex * r.width, r.top + d.ey * r.height];
  };
  const manda = (o) => { if (window.__miEco) console.log(marca + JSON.stringify(o)); };
  const pos = (e) => ({ rx: e.clientX / Math.max(1, innerWidth), ry: e.clientY / Math.max(1, innerHeight) });
  const mods = (e) => [e.shiftKey && 'shift', e.ctrlKey && 'control', e.altKey && 'alt', e.metaKey && 'meta'].filter(Boolean);
  const bt = (e) => (e.button === 2 ? 'right' : e.button === 1 ? 'middle' : 'left');
  addEventListener('mousedown', (e) => { if (e.isTrusted && window.__miEco) manda({ t: 'down', ...pos(e), ...alvo(e), b: bt(e), n: e.detail || 1, m: mods(e) }); }, true);
  addEventListener('mouseup', (e) => { if (e.isTrusted && window.__miEco) manda({ t: 'up', ...pos(e), b: bt(e), n: e.detail || 1, m: mods(e) }); }, true);
  addEventListener('wheel', (e) => { if (e.isTrusted && window.__miEco) manda({ t: 'wheel', ...pos(e), ...alvo(e), dx: e.deltaX, dy: e.deltaY }); }, { capture: true, passive: true });
  addEventListener('keydown', (e) => { if (e.isTrusted) manda({ t: 'kd', k: e.key, m: mods(e) }); }, true);
  addEventListener('keyup', (e) => { if (e.isTrusted) manda({ t: 'ku', k: e.key, m: mods(e) }); }, true);
  return true;
})()`;

// Nome da tecla no formato do sendInputEvent.
const TECLAS = { ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', ' ': 'Space', Escape: 'Escape', Enter: 'Enter', Backspace: 'Backspace', Tab: 'Tab', Delete: 'Delete', Home: 'Home', End: 'End', PageUp: 'PageUp', PageDown: 'PageDown' };
const nomeTecla = (k) => (TECLAS[k] || (/^F\d{1,2}$/.test(k) ? k : (k && k.length === 1 ? k : null)));

const ecoLigadoPara = (gameId) => !!ecoJogo && (ecoJogo === 'all' || ecoJogo === gameId);

function ecoContas(gameId) {
  return [...views.values()].filter((v) => v.p.gameId === gameId && v.ready && v.p.cpu !== 'frozen' && ecoNaConta(v));
}

function ecoInstalar(v) {
  if (!v.ready) return;
  v.wv.executeJavaScript(ECO_ESCUTA(ecoLigadoPara(v.p.gameId) && ecoNaConta(v))).catch(() => {});
}

// Ponto (em pixels do painel) onde clicar numa conta: no mesmo elemento, se achar.
async function ecoPonto(alvo, o, rolar) {
  const wv = alvo.wv;
  let z = 1;
  try { z = wv.getZoomFactor() || 1; } catch { z = Number(alvo.p.zoom) || 1; }
  if (o.p) {
    try {
      const xy = await wv.executeJavaScript(`window.__miEcoAcha ? window.__miEcoAcha(${JSON.stringify({ p: o.p, tx: o.tx, ex: o.ex, ey: o.ey })}, ${rolar}) : null`);
      if (Array.isArray(xy)) return { x: Math.round(xy[0] * z), y: Math.round(xy[1] * z) };
    } catch { /* página trocando */ }
  }
  const w = wv.clientWidth; const h = wv.clientHeight;
  if (!w || !h) return null;
  return { x: Math.round(o.rx * w), y: Math.round(o.ry * h) };
}

// Repete numa conta o que veio de outra.
async function ecoRepetir(alvo, o) {
  const wv = alvo.wv;
  const modifiers = Array.isArray(o.m) ? o.m : [];
  const cala = () => ecoCalado.set(alvo.p.id, Date.now() + 400);
  try {
    if (o.t === 'down') {
      const pt = await ecoPonto(alvo, o, true);
      alvo.ecoUltimo = pt;
      if (!pt) return;
      cala();
      wv.sendInputEvent({ type: 'mouseMove', x: pt.x, y: pt.y, modifiers });
      wv.sendInputEvent({ type: 'mouseDown', x: pt.x, y: pt.y, button: o.b, clickCount: o.n || 1, modifiers });
    } else if (o.t === 'up') {
      // Solta no mesmo ponto em que apertou (vira um clique, não um arrasto).
      const pt = alvo.ecoUltimo || await ecoPonto(alvo, o, false);
      alvo.ecoUltimo = null;
      if (!pt) return;
      cala();
      wv.sendInputEvent({ type: 'mouseUp', x: pt.x, y: pt.y, button: o.b, clickCount: o.n || 1, modifiers });
    } else if (o.t === 'wheel') {
      const pt = await ecoPonto(alvo, o, false);
      if (!pt) return;
      cala();
      wv.sendInputEvent({ type: 'mouseWheel', x: pt.x, y: pt.y, deltaX: -o.dx, deltaY: -o.dy, canScroll: true });
    } else if (o.t === 'kd' || o.t === 'ku') {
      const k = nomeTecla(o.k);
      if (!k) return;
      cala();
      wv.sendInputEvent({ type: o.t === 'kd' ? 'keyDown' : 'keyUp', keyCode: k, modifiers });
      // Letra/número digitado: o "char" é o que escreve no campo.
      if (o.t === 'kd' && o.k.length === 1 && !modifiers.some((m) => m === 'control' || m === 'alt' || m === 'meta')) {
        wv.sendInputEvent({ type: 'char', keyCode: o.k, modifiers });
      }
    }
  } catch { /* painel fechando */ }
}

// Cada conta repete na ordem em que chegou (apertar antes de soltar).
function ecoFila(alvo, o) {
  alvo.ecoFila = (alvo.ecoFila || Promise.resolve()).then(() => ecoRepetir(alvo, o)).catch(() => {});
}

// Chamado a cada carregamento do painel.
function ecoPronto(v) {
  if (!v.ecoOuvindo) {
    v.ecoOuvindo = true;
    v.wv.addEventListener('console-message', (e) => {
      const msg = e.message || '';
      if (!ecoLigadoPara(v.p.gameId) || !ecoNaConta(v) || !msg.startsWith(ECO_MARCA)) return;
      if ((ecoCalado.get(v.p.id) || 0) > Date.now()) return; // é o espelho que nós mesmos mandamos
      let o = null;
      try { o = JSON.parse(msg.slice(ECO_MARCA.length)); } catch { return; }
      for (const alvo of ecoContas(v.p.gameId)) if (alvo !== v) ecoFila(alvo, o);
    });
  }
  ecoInstalar(v);
}

function ecoLigar(chave) {
  ecoJogo = ecoLigadoPara(chave) ? null : chave;
  for (const v of views.values()) if (v.ready) ecoInstalar(v);
  ecoBotao(gameById(cfg.selectedGame));
  const g = gameById(chave);
  const dica = ecoFora.size ? '' : ' Use o 🪞 de cada tela para deixar alguma de fora.';
  if (!ecoJogo) toast('Espelhar desligado.');
  else if (ecoJogo === 'all') toast(`Espelhar ligado: o que você fizer numa conta acontece igual nas outras contas do mesmo jogo.${dica}`);
  else toast(`Espelhar ligado: o que você fizer numa conta de ${g ? g.name : 'este jogo'} acontece igual nas outras.${dica}`);
}

// Botão "Espelhar" na barra de cima (num jogo ou em Todas as contas).
function ecoBotao(sel) {
  const b = $('#btn-eco');
  if (!b) return;
  const chave = sel ? sel.id : 'all';
  b.hidden = !!cfg.inicio;
  const on = ecoLigadoPara(chave);
  b.classList.toggle('on', on);
  b.innerHTML = `<span class="eco-ico">🪞</span><span>Espelhar${on ? ' ligado' : ''}</span>`;
  const quem = sel ? `nas outras contas de ${sel.name}` : 'nas outras contas do mesmo jogo';
  b.title = on
    ? `Espelhar ligado: cliques, rolagem e teclas numa conta se repetem ${quem}. Clique para desligar.`
    : `Espelhar: o que você fizer numa conta acontece igual ${quem}, com qualquer número de telas.`;
  document.body.classList.toggle('eco-on', !!ecoJogo);
  ecoAvisoRegra(sel);
  for (const v of views.values()) ecoMarcarConta(v);
}

// Aviso do PokeIdle (regra de 27/12/2026): a regra nova do jogo não deixa claro se o
// espelho pode. Aparece com o espelho ligado nas contas do PokeIdle, até a pessoa clicar em Entendi.
const ESPELHO_REGRA_KEY = 'grindeck-espelho-pokeidle-ok';
function ecoAvisoRegra(sel) {
  const el = $('#espelho-aviso');
  if (!el) return;
  const visto = (() => { try { return localStorage.getItem(ESPELHO_REGRA_KEY) === '1'; } catch { return false; } })();
  const naTela = !cfg.inicio && [...views.values()].some((v) => gameKind(v.p) === 'pokeidle' && ecoLigadoPara(v.p.gameId) && (!sel || sel.id === v.p.gameId));
  el.hidden = visto || !naTela;
}

// Borda verde e botão 🪞 de cada tela.
function ecoMarcarConta(v) {
  const ligado = ecoLigadoPara(v.p.gameId);
  const dentro = ecoNaConta(v);
  v.el.classList.toggle('eco-conta', ligado && dentro);
  v.el.classList.toggle('eco-fora', ligado && !dentro);
  const b = v.el.querySelector('.espelho-btn');
  if (!b) return;
  b.hidden = !ligado;
  b.textContent = '🪞';
  b.classList.toggle('fora', !dentro);
  b.title = dentro
    ? 'Esta tela está no espelho. Clique para deixar esta de fora.'
    : 'Esta tela está fora do espelho. Clique para colocar de volta.';
}

// Liga/desliga o espelho só nesta tela.
function ecoAlternarConta(v) {
  if (ecoFora.has(v.p.id)) ecoFora.delete(v.p.id); else ecoFora.add(v.p.id);
  try { localStorage.setItem(ECO_FORA_KEY, JSON.stringify([...ecoFora])); } catch { /* sem espaço */ }
  ecoInstalar(v);
  ecoMarcarConta(v);
  const n = [...views.values()].filter((x) => x.p.gameId === v.p.gameId && ecoNaConta(x)).length;
  toast(ecoNaConta(v)
    ? `${v.p.name} voltou para o espelho (${n} ${n === 1 ? 'tela' : 'telas'} espelhando).`
    : `${v.p.name} ficou de fora do espelho (${n} ${n === 1 ? 'tela' : 'telas'} espelhando).`);
}

$('#espelho-ok').addEventListener('click', () => {
  try { localStorage.setItem(ESPELHO_REGRA_KEY, '1'); } catch { /* sem espaço */ }
  $('#espelho-aviso').hidden = true;
});
$('#espelho-regra').addEventListener('click', () => api.regraPokeidle());

$('#btn-eco').addEventListener('click', () => {
  const sel = gameById(cfg.selectedGame);
  ecoLigar(sel ? sel.id : 'all');
});
