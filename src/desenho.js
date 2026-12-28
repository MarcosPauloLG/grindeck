'use strict';

// ---------------------------------------------------------------------------
// Desenho leve: a página continua rodando na velocidade normal (contadores,
// conexão com o servidor, cálculos), mas só desenha 1 quadro por segundo.
//
// Usado no Eco dos jogos que o app não conhece (os que a pessoa adiciona).
// Esconder a página, como numa aba de fundo, gasta pouco, mas também segura os
// contadores do jogo em 1 por segundo e para o desenho de vez: jogo que roda no
// próprio navegador pode farmar menos. Aqui só o desenho fica lento.
//
// O intervalo pode ser outro: há jogo que mede os quadros e muda a própria qualidade gráfica.
//
// Vale para a página e para os quadros (iframes) dentro dela.
// ---------------------------------------------------------------------------

const { webFrameMain } = require('electron');

const ligados = new Map(); // id do webContents -> intervalo em ms enquanto o desenho está leve
const vigiados = new WeakSet();

// Roda dentro da página. Os pedidos de desenho entram numa fila e são atendidos juntos,
// de "lento" em "lento" ms (0 = normal). Ao desligar, o que estava na fila volta na hora para o normal.
function naPagina(lento) {
  const w = window;
  if (!w.__miDes) {
    if (!lento) return;
    const d = { raf: w.requestAnimationFrame, caf: w.cancelAnimationFrame, fila: new Map(), n: 1e9, timer: null, lento: 0 };
    Object.defineProperty(w, '__miDes', { value: d });
    d.pedir = (cb) => {
      d.n += 1;
      d.fila.set(d.n, cb);
      if (d.timer == null) d.timer = w.setTimeout(d.rodar, d.lento || 1000);
      return d.n;
    };
    d.rodar = () => {
      const fila = d.fila;
      d.fila = new Map();
      d.timer = null;
      const t = w.performance.now();
      for (const cb of fila.values()) { try { cb(t); } catch (e) { w.setTimeout(() => { throw e; }, 0); } }
    };
    // Números altos são da nossa fila; os outros, do navegador.
    w.cancelAnimationFrame = (id) => { if (id >= 1e9) d.fila.delete(id); else d.caf.call(w, id); };
  }
  const d = w.__miDes;
  if (d.lento === lento) return;
  d.lento = lento;
  if (lento) { w.requestAnimationFrame = d.pedir; return; }
  w.requestAnimationFrame = d.raf;
  if (d.timer != null) { w.clearTimeout(d.timer); d.timer = null; }
  if (d.fila.size) d.raf.call(w, d.rodar);
}

const codigo = (lento) => `(${naPagina.toString()})(${Number(lento) || 0})`;

function noQuadro(frame, lento) {
  try { if (frame && !frame.detached) frame.executeJavaScript(codigo(lento)).catch(() => {}); } catch { /* quadro fechando */ }
}

function vigiar(wc) {
  if (vigiados.has(wc)) return;
  vigiados.add(wc);
  const id = wc.id;
  // Página nova: começa normal; quem decide se volta ao leve é o painel, depois de carregar.
  wc.on('did-start-navigation', (d) => { if (d && d.isMainFrame && !d.isSameDocument) ligados.delete(id); });
  // Quadro que abriu depois (muitos sites põem o jogo dentro de um).
  wc.on('did-frame-finish-load', (_e, principal, pid, rid) => {
    if (principal || !ligados.has(id)) return;
    noQuadro(webFrameMain.fromId(pid, rid), ligados.get(id));
  });
  wc.once('destroyed', () => ligados.delete(id));
}

function aplicar(wc, lento) {
  if (!wc || wc.isDestroyed()) return;
  if (!lento && !vigiados.has(wc)) return; // nunca ficou leve: nada a desfazer
  vigiar(wc);
  if (lento) ligados.set(wc.id, lento); else ligados.delete(wc.id);
  for (const f of wc.mainFrame.framesInSubtree) noQuadro(f, lento);
}

module.exports = { aplicar };
