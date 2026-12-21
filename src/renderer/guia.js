'use strict';

/* global cfg, $, esc, save, api, openPanelDialog, openSettings, cfgSecao, hudMarcar, abrirInicio */

// ---------------------------------------------------------------------------
// Guia inicial: passos curtos para quem abre o Grindeck pela primeira vez.
// Aparece sozinho numa instalação nova (sem contas) e pode ser aberto de novo
// em Configurações > Sobre. Cada passo pode ter um botão que já faz a ação.
// ---------------------------------------------------------------------------

const GUIA_PASSOS = [
  {
    ico: '👋',
    tit: 'Bem-vindo ao Grindeck!',
    txt: 'Aqui você deixa várias contas de jogos idle rodando lado a lado, cada uma com o seu login. Em 5 passos rápidos você já começa a farmar.',
  },
  {
    ico: '🎮',
    tit: 'Escolha os seus jogos',
    txt: 'Na barra da esquerda, em **Meus jogos**, ficam PokeIdle, PokeAFK, Idle Pokemoon, Tibidle, Huntera e outros. Clique num jogo para abrir. Seu jogo não está na lista? Use **+ Adicionar jogo** com o nome e o endereço do site.',
  },
  {
    ico: '➕',
    tit: 'Adicione as suas contas',
    txt: 'Clique em **+ Adicionar conta** (ou Ctrl+N), escolha o jogo e faça o login dentro do painel. Cada conta tem o login separado, então dá para ter várias do mesmo jogo.',
    acao: { rot: '+ Adicionar conta agora', fn: () => { guiaFechar(); openPanelDialog(); } },
  },
  {
    ico: '📺',
    tit: 'Farm de lives (Twitch e Kick)',
    txt: 'Com um jogo aberto, o botão **Lives** do topo assiste às lives daquele jogo para você, mudas, juntando pontos e bônus. Escolha os canais e deixe rodando.',
  },
  {
    ico: '🌙',
    tit: 'Modo Eco e Mini-HUD',
    txt: 'O **Eco** deixa a conta mais lenta para gastar pouco PC, mostrando um resumo com XP/h e lucro/h no lugar do jogo. O **Mini-HUD** é uma janelinha sempre por cima com o resumo de todas as contas.',
    acao: { rot: '▣ Abrir o Mini-HUD', fn: async () => { const ab = await api.hudAlternar(true); if (typeof hudMarcar === 'function') hudMarcar(ab); } },
  },
  {
    ico: '📱',
    tit: 'Acompanhe pelo celular',
    txt: 'Com o app **Grindeck Celular**, você vê as contas, a tela ao vivo e manda comandos pelo celular. Conecte em **Configurações → Celular** com um QR code e um PIN.',
    acao: { rot: '📱 Conectar celular', fn: () => { guiaFechar(); openSettings(); cfgSecao('celular'); } },
  },
];

let guiaPasso = 0;
const guiaMd = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

function guiaRender() {
  const p = GUIA_PASSOS[guiaPasso];
  const ult = guiaPasso === GUIA_PASSOS.length - 1;
  $('#guia-ico').textContent = p.ico;
  $('#guia-passo').textContent = guiaPasso ? `Passo ${guiaPasso} de ${GUIA_PASSOS.length - 1}` : 'Guia rápido';
  $('#guia-tit').textContent = p.tit;
  $('#guia-txt').innerHTML = guiaMd(p.txt);
  const ac = $('#guia-acao');
  ac.hidden = !p.acao;
  if (p.acao) ac.textContent = p.acao.rot;
  $('#guia-pontos').innerHTML = GUIA_PASSOS.map((_, i) => `<button type="button" class="${i === guiaPasso ? 'on' : ''}" data-guia-ir="${i}" aria-label="Passo ${i}"></button>`).join('');
  $('#guia-voltar').hidden = guiaPasso === 0;
  $('#guia-prox').textContent = ult ? 'Começar a usar' : guiaPasso === 0 ? 'Mostrar como' : 'Próximo →';
  $('#guia-pular').hidden = ult;
}

function guiaMarcarVisto() {
  if (!cfg.settings.guiaVisto) { cfg.settings = { ...cfg.settings, guiaVisto: true }; save(); }
}

function guiaAbrir(passo = 0) {
  guiaPasso = Math.max(0, Math.min(GUIA_PASSOS.length - 1, passo));
  guiaRender();
  const d = $('#dlg-guia');
  if (!d.open) d.showModal();
}

function guiaFechar() {
  guiaMarcarVisto();
  const d = $('#dlg-guia');
  if (d.open) d.close();
}

// Instalação nova: mostra o guia uma vez (antes de qualquer conta).
function guiaTalvezMostrar() {
  if (!cfg || !cfg.settings || cfg.settings.guiaVisto) return;
  if (cfg.panels && cfg.panels.length) { guiaMarcarVisto(); return; } // quem já usa não precisa
  if (document.querySelector('dialog[open]')) return;
  guiaAbrir(0);
}

function initGuia() {
  $('#guia-prox').addEventListener('click', () => {
    if (guiaPasso >= GUIA_PASSOS.length - 1) { guiaFechar(); if (typeof abrirInicio === 'function') abrirInicio('inicio'); return; }
    guiaPasso += 1; guiaRender();
  });
  $('#guia-voltar').addEventListener('click', () => { if (guiaPasso > 0) { guiaPasso -= 1; guiaRender(); } });
  $('#guia-pular').addEventListener('click', guiaFechar);
  $('#guia-acao').addEventListener('click', () => { const p = GUIA_PASSOS[guiaPasso]; if (p.acao) p.acao.fn(); });
  $('#guia-pontos').addEventListener('click', (e) => { const b = e.target.closest('[data-guia-ir]'); if (b) { guiaPasso = +b.dataset.guiaIr; guiaRender(); } });
  $('#dlg-guia').addEventListener('close', guiaMarcarVisto);
  $('#dlg-guia').addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' && guiaPasso < GUIA_PASSOS.length - 1) { guiaPasso += 1; guiaRender(); }
    if (e.key === 'ArrowLeft' && guiaPasso > 0) { guiaPasso -= 1; guiaRender(); }
  });
  const rever = $('#btn-guia-rever');
  if (rever) rever.addEventListener('click', () => { $('#dlg-settings').close(); guiaAbrir(0); });
  setTimeout(guiaTalvezMostrar, 2200);
}

initGuia();
