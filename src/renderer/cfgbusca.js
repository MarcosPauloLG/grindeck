'use strict';

/* global cfgSecao */

// ---------------------------------------------------------------------------
// Configurações: busca em todas as seções de uma vez.
// Com texto, mostra só os grupos que têm a palavra (título, rótulo, opção ou
// palavras extras de data-busca), com o nome da seção em cima. Sem texto,
// volta para a aba que estava aberta.
// ---------------------------------------------------------------------------

const cfgDlg = document.getElementById('dlg-settings');
const cfgBusca = document.getElementById('cfg-busca');
let cfgAbaAntes = 'aparencia';

// Sem acento e minúsculo, para "memoria" achar "memória".
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

function cfgTirarMarcas() {
  for (const m of cfgDlg.querySelectorAll('mark.cfg-achou')) m.replaceWith(document.createTextNode(m.textContent));
  cfgDlg.querySelector('.cfg-main').normalize();
}

// Marca a palavra nos textos visíveis do grupo (só em nós de texto: não mexe nos botões).
function cfgMarcar(el, termo) {
  const andar = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => (n.parentElement.closest('button, input, select, textarea, code, mark') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT),
  });
  const nos = [];
  for (let n = andar.nextNode(); n; n = andar.nextNode()) nos.push(n);
  for (const n of nos) {
    const plano = semAcento(n.textContent);
    const i = plano.indexOf(termo);
    if (i < 0) continue;
    const fim = n.splitText(i);
    fim.splitText(termo.length);
    const m = document.createElement('mark');
    m.className = 'cfg-achou';
    m.textContent = fim.textContent;
    fim.replaceWith(m);
  }
}

function cfgBuscar(txt) {
  const termo = semAcento(txt).trim();
  cfgTirarMarcas();
  const secs = [...cfgDlg.querySelectorAll('.cfg-sec')];
  cfgDlg.classList.toggle('buscando', !!termo);
  if (!termo) {
    for (const g of cfgDlg.querySelectorAll('.cfg-grupo')) g.hidden = false;
    for (const s of secs) s.classList.remove('achou');
    document.getElementById('cfg-nada').hidden = true;
    cfgSecao(cfgAbaAntes);
    return 0;
  }
  let total = 0;
  for (const s of secs) {
    const cab = s.querySelector('header');
    const extra = semAcento(s.dataset.busca);
    const aba = cfgDlg.querySelector(`.cfg-tab[data-sec="${s.dataset.sec}"]`);
    // Bate no nome da seção ou nas palavras extras: mostra a seção inteira.
    const secToda = semAcento(cab ? cab.textContent : '').includes(termo) || extra.includes(termo) || (aba && semAcento(aba.textContent).includes(termo));
    let n = 0;
    for (const g of s.querySelectorAll('.cfg-grupo')) {
      const ok = secToda || semAcento(g.textContent).includes(termo);
      g.hidden = !ok;
      if (ok) { n += 1; cfgMarcar(g, termo); }
    }
    if (secToda && cab) cfgMarcar(cab, termo);
    s.classList.toggle('achou', n > 0);
    total += n;
  }
  for (const b of cfgDlg.querySelectorAll('.cfg-tab')) {
    const s = cfgDlg.querySelector(`.cfg-sec[data-sec="${b.dataset.sec}"]`);
    b.classList.toggle('on', !!(s && s.classList.contains('achou')));
  }
  document.getElementById('cfg-nada').hidden = total > 0;
  return total;
}

cfgBusca.addEventListener('input', () => cfgBuscar(cfgBusca.value));
cfgBusca.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && cfgBusca.value) { e.preventDefault(); e.stopPropagation(); cfgBusca.value = ''; cfgBuscar(''); }
  if (e.key === 'Enter') e.preventDefault(); // não salva o formulário
});
// Clicar numa aba durante a busca: limpa e vai para ela.
for (const b of cfgDlg.querySelectorAll('.cfg-tab')) {
  b.addEventListener('click', () => {
    cfgAbaAntes = b.dataset.sec;
    if (cfgBusca.value) { cfgBusca.value = ''; cfgBuscar(''); }
  });
}
cfgDlg.addEventListener('keydown', (e) => {
  if (e.ctrlKey && e.key.toLowerCase() === 'f') { e.preventDefault(); cfgBusca.focus(); cfgBusca.select(); }
});
cfgDlg.addEventListener('close', () => { if (cfgBusca.value) { cfgBusca.value = ''; cfgBuscar(''); } });
