'use strict';
// Clique que não se perde: com muitas contas, partes da tela são refeitas o tempo todo. Se o
// botão era trocado por outro igual entre apertar e soltar o mouse, o clique sumia. Aqui,
// enquanto o mouse está apertado, quem ia refazer a tela espera ele soltar.
let cliqueApertado = 0; // hora em que apertou (0 = solto)
const cliqueFila = new Map(); // o que ficou para depois; por chave, vale só o último pedido

function cliqueSoltou() {
  cliqueApertado = 0;
  const fila = [...cliqueFila.values()];
  cliqueFila.clear();
  for (const refazer of fila) { try { refazer(); } catch (err) { console.error(err); } }
}

// Na primeira linha de quem refaz a tela: if (esperaClique('chave', () => refazer())) return;
function esperaClique(chave, refazer) {
  if (!cliqueApertado) return false;
  if (Date.now() - cliqueApertado > 3000) { cliqueApertado = 0; return false; } // soltou fora da janela
  cliqueFila.set(chave, refazer);
  return true;
}

(() => {
  const soltar = () => { if (cliqueApertado) setTimeout(cliqueSoltou, 0); }; // depois do "click"
  window.addEventListener('pointerdown', () => { cliqueApertado = Date.now(); setTimeout(() => { if (cliqueApertado && Date.now() - cliqueApertado >= 3000) cliqueSoltou(); }, 3050); }, true);
  for (const ev of ['pointerup', 'pointercancel', 'dragend']) window.addEventListener(ev, soltar, true);
  // Só a janela perdendo o foco: um botão ou o jogo perder o foco faz parte do próprio clique.
  window.addEventListener('blur', (e) => { if (e.target === window) soltar(); });
})();
