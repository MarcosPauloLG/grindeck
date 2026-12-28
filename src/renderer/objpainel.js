'use strict';

/* global cfg, $, esc, gameById, gameIcon, accountsOf, save, toast, OBJETIVOS, objLer, objValor */

// Aba de objetivos ao lado das contas.
// Uma lista de tarefas do jogo, diárias e semanais, que a pessoa marca à mão
// (votar, pegar a recompensa do dia…). Liga ou desliga em cada jogo pelo botão
// "Objetivos" da barra de cima. Embaixo ficam os próximos resets e as metas
// que o Grindeck conta sozinho (farm, pontos e baús).

const TAREFAS_KEY = 'multiidle-tarefas';
let objAba = 'dia';
let objModo = 'ferr'; // 'ferr' = Ferramentas do jogo; 'obj' = Objetivos

function tarefasLer() {
  let st;
  try { st = JSON.parse(localStorage.getItem(TAREFAS_KEY) || '{}'); } catch { st = {}; }
  return { jogos: st.jogos || {}, feitos: st.feitos || {} };
}
function tarefasGravar(st) { try { localStorage.setItem(TAREFAS_KEY, JSON.stringify(st)); } catch { /* sem espaço */ } }

const diaChave = () => `d:${new Date().toDateString()}`;
function semanaChave() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `w:${d.toDateString()}`;
}
const periodo = (tipo) => (tipo === 'semana' ? semanaChave() : diaChave());

// Tarefas iniciais de cada jogo (a pessoa apaga ou troca à vontade).
function tarefasPadrao(g) {
  const l = [];
  if (g.voteUrl) l.push({ nome: 'Votar no TopIdle', tipo: 'dia', voto: true });
  l.push({ nome: 'Pegar a recompensa diária', tipo: 'dia' });
  l.push({ nome: 'Conferir eventos da semana', tipo: 'semana' });
  return l.map((t, i) => ({ id: `${g.id}-p${i}`, ...t }));
}

function tarefasDoJogo(st, g) {
  if (!st.jogos[g.id]) st.jogos[g.id] = tarefasPadrao(g);
  return st.jogos[g.id];
}

// Jogo da aba: o selecionado; em "Todas as contas", todos os jogos abertos.
function jogosDaAba() {
  if (cfg.selectedGame && cfg.selectedGame !== 'all') { const g = gameById(cfg.selectedGame); return g ? [g] : []; }
  return cfg.games.filter((g) => accountsOf(g.id).length > 0);
}
const chaveAba = () => (cfg.selectedGame && cfg.selectedGame !== 'all' ? cfg.selectedGame : 'all');
function objAbaLigada() {
  const m = (cfg.settings && cfg.settings.objAba) || {};
  return !cfg.inicio && !!m[chaveAba()];
}

function falta(ms) {
  const m = Math.max(0, Math.round(ms / 60000));
  const d = Math.floor(m / 1440); const h = Math.floor((m % 1440) / 60);
  return d ? `${d}d ${h}h` : h ? `${h}h ${String(m % 60).padStart(2, '0')}m` : `${m % 60}m`;
}
function resetsHtml() {
  const agora = new Date();
  const dia = new Date(agora); dia.setHours(24, 0, 0, 0);
  const sem = new Date(dia); sem.setDate(sem.getDate() + ((8 - sem.getDay()) % 7));
  return `<div class="oa-sec"><b>Próximos resets</b>
    <div class="oa-reset"><span>Virada diária</span><span>${falta(dia - agora)}</span></div>
    <div class="oa-reset"><span>Virada semanal</span><span>${falta(sem - agora)}</span></div></div>`;
}

function metasHtml() {
  if (typeof OBJETIVOS === 'undefined' || typeof objLer !== 'function') return '';
  const st = objLer();
  const lista = OBJETIVOS[objAba] || [];
  const val = objAba === 'semana' ? st.w : st.d;
  const feito = objAba === 'semana' ? st.feitoW : st.feitoD;
  return `<details class="oa-sec oa-metas"${cfg.settings.objMetasAberto ? ' open' : ''}><summary><b>Metas do Grindeck</b><small>${lista.filter((o) => feito[o.id]).length}/${lista.length}</small></summary>
    ${lista.map((o) => { const v = val[o.id] || 0; const p = Math.min(100, Math.round((v / o.alvo) * 100));
      return `<div class="oa-meta${feito[o.id] ? ' feito' : ''}" title="${esc(o.desc)}"><span>${esc(o.nome)}</span><small>${objValor(o, v)}</small><i><em style="width:${p}%"></em></i></div>`; }).join('')}
  </details>`;
}

function renderObjPainel() {
  if (esperaClique('renderObjPainel', renderObjPainel)) return;
  const box = $('#obj-painel');
  if (!box || !cfg) return;
  const on = objAbaLigada();
  box.hidden = !on;
  document.body.classList.toggle('obj-on', on);
  const btn = $('#btn-obj');
  if (btn) { btn.classList.toggle('on', on); btn.hidden = !!cfg.inicio; }
  if (!on) return;
  const jogos = jogosDaAba();
  const modos = `<div class="oa-abas oa-modos"><button type="button" class="${objModo === 'ferr' ? 'on' : ''}" data-oa-modo="ferr">🧰 Ferramentas</button><button type="button" class="${objModo === 'obj' ? 'on' : ''}" data-oa-modo="obj">📋 Objetivos</button></div>`;
  const topo = (ico, nome) => `<div class="oa-top"><span class="oa-ico">${ico}</span><div><b>${nome}</b><small>${jogos.length === 1 ? esc(jogos[0].name) : 'Todos os jogos abertos'}</small></div>
      <button type="button" class="oa-mini" data-oa-fechar title="Esconder a aba">×</button></div>`;
  if (objModo === 'ferr' && typeof ferramentasHtml === 'function') {
    box.innerHTML = `${topo('🧰', 'Ferramentas')}${modos}<div class="oa-lista">${ferramentasHtml(jogos)}</div>`;
    return;
  }
  const st = tarefasLer();
  const per = periodo(objAba);
  const feitos = st.feitos[per] || {};
  let total = 0; let ok = 0;
  const blocos = jogos.map((g) => {
    const ts = tarefasDoJogo(st, g).filter((t) => t.tipo === objAba);
    total += ts.length; ok += ts.filter((t) => feitos[t.id]).length;
    return `<div class="oa-jogo">
      ${jogos.length > 1 ? `<div class="oa-jogo-tit"><span class="ini-ico" data-game="${esc(g.id)}"></span>${esc(g.name)}</div>` : ''}
      ${ts.length ? ts.map((t) => `<div class="oa-tarefa${feitos[t.id] ? ' feito' : ''}">
          <button type="button" class="oa-check" data-oa-tg="${esc(t.id)}" title="${feitos[t.id] ? 'Desmarcar' : 'Marcar como feito'}">${feitos[t.id] ? '✓' : ''}</button>
          <span class="oa-nome" data-oa-tg="${esc(t.id)}">${esc(t.nome)}</span>
          ${t.voto && g.voteUrl && jogos.length === 1 ? `<button type="button" class="oa-mini" data-oa-voto="${esc(g.id)}" title="Abrir a votação">↗</button>` : ''}
          <button type="button" class="oa-mini oa-del" data-oa-del="${esc(g.id)}|${esc(t.id)}" title="Apagar tarefa">×</button>
        </div>`).join('') : '<div class="oa-vazio">Nenhuma tarefa aqui.</div>'}
    </div>`;
  }).join('');
  const sel = jogos.length > 1 ? `<select class="oa-sel">${jogos.map((g) => `<option value="${esc(g.id)}">${esc(g.name)}</option>`).join('')}</select>` : '';
  box.innerHTML = `
    ${topo('📋', 'Objetivos')}${modos}
    <div class="oa-abas">
      <button type="button" class="${objAba === 'dia' ? 'on' : ''}" data-oa-aba="dia">Diários</button>
      <button type="button" class="${objAba === 'semana' ? 'on' : ''}" data-oa-aba="semana">Semanais</button>
    </div>
    <div class="oa-prog"><i style="width:${total ? Math.round((ok / total) * 100) : 0}%"></i><span>${ok}/${total} feitos</span></div>
    <div class="oa-lista">${blocos || '<div class="oa-vazio">Abra uma conta para ver os objetivos.</div>'}</div>
    ${jogos.length ? `<form class="oa-add">${sel}<input class="oa-in" maxlength="60" placeholder="+ Adicionar tarefa"><button type="submit" class="oa-mini">+</button></form>` : ''}
    ${resetsHtml()}
    ${metasHtml()}`;
  for (const el of box.querySelectorAll('.ini-ico[data-game]')) {
    const g = gameById(el.dataset.game);
    if (g) el.replaceWith(Object.assign(gameIcon(g), { className: 'game-icon ini-ico' }));
  }
}

function objAbaAlternar() {
  cfg.settings.objAba = { ...(cfg.settings.objAba || {}), [chaveAba()]: !objAbaLigada() };
  save();
  renderObjPainel();
}

function initObjPainel() {
  const box = $('#obj-painel');
  if (!box) return;
  $('#btn-obj').addEventListener('click', objAbaAlternar);
  box.addEventListener('click', (e) => {
    const t = e.target;
    if (t.closest('[data-oa-fechar]')) { objAbaAlternar(); return; }
    const modo = t.closest('[data-oa-modo]');
    if (modo) { objModo = modo.dataset.oaModo; renderObjPainel(); return; }
    if (objModo === 'ferr' && typeof ferramentasClique === 'function' && ferramentasClique(t)) return;
    const aba = t.closest('[data-oa-aba]');
    if (aba) { objAba = aba.dataset.oaAba; renderObjPainel(); return; }
    const tg = t.closest('[data-oa-tg]');
    if (tg) {
      const st = tarefasLer();
      const per = periodo(objAba);
      const f = { ...(st.feitos[per] || {}) };
      if (f[tg.dataset.oaTg]) delete f[tg.dataset.oaTg]; else f[tg.dataset.oaTg] = Date.now();
      // Guarda só o período atual de cada tipo (o resto já venceu).
      st.feitos = { [diaChave()]: st.feitos[diaChave()] || {}, [semanaChave()]: st.feitos[semanaChave()] || {}, [per]: f };
      tarefasGravar(st);
      renderObjPainel();
      return;
    }
    const del = t.closest('[data-oa-del]');
    if (del) {
      const [gid, tid] = del.dataset.oaDel.split('|');
      const st = tarefasLer();
      const g = gameById(gid);
      if (g) st.jogos[gid] = tarefasDoJogo(st, g).filter((x) => x.id !== tid);
      tarefasGravar(st);
      renderObjPainel();
      return;
    }
    const voto = t.closest('[data-oa-voto]');
    if (voto) { const g = gameById(voto.dataset.oaVoto); if (g && $('#btn-vote')) $('#btn-vote').click(); }
  });
  box.addEventListener('submit', (e) => {
    e.preventDefault();
    const nome = (box.querySelector('.oa-in').value || '').trim();
    if (!nome) return;
    const sel = box.querySelector('.oa-sel');
    const g = gameById(sel ? sel.value : jogosDaAba()[0] && jogosDaAba()[0].id);
    if (!g) return;
    const st = tarefasLer();
    tarefasDoJogo(st, g).push({ id: `${g.id}-${Date.now().toString(36)}`, nome: nome.slice(0, 60), tipo: objAba });
    tarefasGravar(st);
    renderObjPainel();
    const inp = box.querySelector('.oa-in'); if (inp) inp.focus();
  });
  box.addEventListener('toggle', (e) => {
    if (e.target.classList && e.target.classList.contains('oa-metas')) { cfg.settings.objMetasAberto = e.target.open; save(); }
  }, true);
  // Contagem regressiva dos resets e metas: atualiza a cada minuto (sem roubar o foco de quem digita).
  setInterval(() => { if (objAbaLigada() && !document.hidden && !box.contains(document.activeElement)) renderObjPainel(); }, 60000);
  renderObjPainel();
}
