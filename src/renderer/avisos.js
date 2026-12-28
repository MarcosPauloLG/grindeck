'use strict';

// Avisos: registro do que aconteceu (internet, contas, lives, atualização...).
// Fica salvo neste PC (até 300 avisos) e mostra quantos ainda não foram vistos.

const AVISOS_KEY = 'multiidle-avisos';
const AVISOS_MAX = 300;
const AVISO_TIPOS = {
  net: { nome: 'Internet', ico: '🌐' },
  conta: { nome: 'Contas', ico: '🎮' },
  lives: { nome: 'Lives e bônus', ico: '📺' },
  app: { nome: 'App', ico: '⚙️' },
};
let avisosFiltro = '';

function avisosLer() {
  try {
    const a = JSON.parse(localStorage.getItem(AVISOS_KEY) || '{}');
    return { lista: Array.isArray(a.lista) ? a.lista : [], vistos: Number(a.vistos) || 0 };
  } catch { return { lista: [], vistos: 0 }; }
}
function avisosGravar(a) {
  try { localStorage.setItem(AVISOS_KEY, JSON.stringify(a)); } catch { /* sem espaço: segue */ }
}

// Registra um aviso. grave = também mostra na hora (toast).
// importante = toca o alerta (som/Windows) sem mostrar o toast.
function aviso(tipo, texto, grave = false, importante = false) {
  const a = avisosLer();
  a.lista.unshift({ t: Date.now(), tipo: AVISO_TIPOS[tipo] ? tipo : 'app', texto: String(texto).slice(0, 300), grave: !!grave });
  if (a.lista.length > AVISOS_MAX) a.lista.length = AVISOS_MAX;
  avisosGravar(a);
  if (grave && typeof toast === 'function') toast(texto);
  if ((grave || importante) && typeof alertaDisparar === 'function') alertaDisparar(AVISO_TIPOS[tipo] ? tipo : 'app', String(texto));
  avisosBadge();
  if ($('#dlg-avisos').open) avisosPintar();
}

function avisosNaoLidos(a = avisosLer()) {
  return a.lista.filter((x) => x.t > a.vistos).length;
}

function avisosBadge() {
  if (esperaClique('avisosBadge', avisosBadge)) return;
  const a = avisosLer();
  const n = avisosNaoLidos(a);
  const grave = a.lista.some((x) => x.t > a.vistos && x.grave);
  const b = $('#btn-avisos');
  b.innerHTML = `<span>🔔</span><span>Avisos</span>${n ? `<b class="aviso-n${grave ? ' grave' : ''}">${n > 99 ? '99+' : n}</b>` : ''}`;
  b.title = n ? `${n} aviso(s) novo(s)` : 'Avisos: internet, contas, lives e atualizações';
}

const avisoHora = (t) => {
  const d = new Date(t);
  const hoje = new Date().toDateString() === d.toDateString();
  return hoje ? d.toLocaleTimeString('pt-BR') : `${d.toLocaleDateString('pt-BR')} ${d.toLocaleTimeString('pt-BR')}`;
};

function avisosPintar() {
  if (esperaClique('avisosPintar', avisosPintar)) return;
  const a = avisosLer();
  const lista = a.lista.filter((x) => !avisosFiltro || x.tipo === avisosFiltro);
  $('#avisos-filtros').innerHTML = [['', 'Todos'], ...Object.entries(AVISO_TIPOS).map(([k, v]) => [k, `${v.ico} ${v.nome}`])]
    .map(([k, n]) => `<button type="button" class="btn${avisosFiltro === k ? ' on' : ''}" data-f="${k}">${n}</button>`).join('');
  $('#avisos-lista').innerHTML = lista.length
    ? lista.map((x) => `<li class="${x.grave ? 'grave' : ''}${x.t > a.vistos ? ' novo' : ''}"><span class="aviso-ico">${(AVISO_TIPOS[x.tipo] || AVISO_TIPOS.app).ico}</span><time>${avisoHora(x.t)}</time><span class="aviso-txt">${esc(x.texto)}</span></li>`).join('')
    : '<li class="vazio">Nenhum aviso por aqui.</li>';
}

function abrirAvisos() {
  avisosPintar();
  $('#dlg-avisos').showModal();
  // Abriu: tudo marcado como visto (os novos continuam destacados até fechar).
  const a = avisosLer();
  a.vistos = Date.now();
  avisosGravar(a);
  avisosBadge();
}

function initAvisos() {
  avisosBadge();
  $('#btn-avisos').addEventListener('click', abrirAvisos);
  $('#avisos-filtros').addEventListener('click', (e) => {
    const b = e.target.closest('[data-f]');
    if (!b) return;
    avisosFiltro = b.dataset.f;
    avisosPintar();
  });
  $('#avisos-limpar').addEventListener('click', () => {
    avisosGravar({ lista: [], vistos: Date.now() });
    avisosPintar();
    avisosBadge();
  });
  // Internet: o app confere sozinho (sites dos jogos e GitHub) e avisa quando cai e volta.
  api.onNet((s) => {
    if (!s) return;
    if (s.online === false) aviso('net', 'A internet caiu. Os jogos podem parar até voltar.', true);
    else {
      const min = Math.max(1, Math.round((s.foraMs || 0) / 60000));
      aviso('net', `A internet voltou (ficou fora por cerca de ${min} min).`, true);
    }
  });
}
