'use strict';

/* global cfg, views, liveViews, statusOf, esc, fmt, aviso, toast */

// Objetivos diários e semanais (versão experimental).
// Só conta o que o MultiIdle mede de verdade: tempo com contas rodando, pontos
// ganhos nas lives da Twitch e da Kick e baús pegos. Tudo fica neste computador
// e zera sozinho todo dia (meia-noite) e toda semana (segunda-feira).

const OBJ_KEY = 'multiidle-objetivos';
const OBJ_EVERY = 60000;

const OBJETIVOS = {
  dia: [
    { id: 'farm', nome: 'Farmar 4 horas', desc: 'Tempo com pelo menos uma conta rodando', alvo: 240, un: 'min' },
    { id: 'contaHoras', nome: '12 horas de conta', desc: 'Somando o tempo de todas as contas', alvo: 720, un: 'min' },
    { id: 'twitch', nome: '1.000 pontos na Twitch', desc: 'Pontos de canal ganhos hoje', alvo: 1000 },
    { id: 'kick', nome: '300 pontos na Kick', desc: 'Pontos ganhos hoje', alvo: 300 },
    { id: 'bau', nome: 'Pegar 10 baús', desc: 'Baús de pontos da Twitch', alvo: 10 },
  ],
  semana: [
    { id: 'farm', nome: 'Farmar 25 horas', desc: 'Tempo com pelo menos uma conta rodando', alvo: 1500, un: 'min' },
    { id: 'dias', nome: 'Farmar em 5 dias', desc: 'Dias com 30 min ou mais de farm', alvo: 5 },
    { id: 'twitch', nome: '8.000 pontos na Twitch', desc: 'Pontos de canal ganhos na semana', alvo: 8000 },
    { id: 'kick', nome: '2.000 pontos na Kick', desc: 'Pontos ganhos na semana', alvo: 2000 },
    { id: 'bau', nome: 'Pegar 60 baús', desc: 'Baús de pontos da Twitch', alvo: 60 },
  ],
};

const diaHoje = () => new Date().toDateString();
function semanaHoje() {
  const d = new Date(); d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); // segunda-feira
  return d.toDateString();
}

function objLer() {
  let st;
  try { st = JSON.parse(localStorage.getItem(OBJ_KEY) || '{}'); } catch { st = {}; }
  if (!st.saldo) st.saldo = {};
  if (st.dia !== diaHoje()) { st.dia = diaHoje(); st.d = {}; st.feitoD = {}; st.contouDia = false; }
  if (st.semana !== semanaHoje()) { st.semana = semanaHoje(); st.w = {}; st.feitoW = {}; }
  return st;
}
function objSalvar(st) { try { localStorage.setItem(OBJ_KEY, JSON.stringify(st)); } catch { /* sem espaço */ } }

function objSomar(st, id, n) {
  if (!n) return;
  st.d[id] = (st.d[id] || 0) + n;
  st.w[id] = (st.w[id] || 0) + n;
}

// Avisa uma vez quando um objetivo fecha.
function objConferir(st) {
  for (const [lista, val, feito, rot] of [['dia', st.d, st.feitoD, 'de hoje'], ['semana', st.w, st.feitoW, 'da semana']]) {
    for (const o of OBJETIVOS[lista]) {
      if (feito[o.id] || (val[o.id] || 0) < o.alvo) continue;
      feito[o.id] = Date.now();
      const txt = `Objetivo ${rot} concluído: ${o.nome}`;
      if (typeof aviso === 'function') aviso('app', `🏆 ${txt}`);
      if (typeof toast === 'function') toast(`🏆 ${txt}`);
    }
  }
}

// Chamado pelas lives quando um baú é pego.
function objetivoEvento(tipo) {
  const st = objLer();
  if (tipo === 'bau') objSomar(st, 'bau', 1);
  objConferir(st);
  objSalvar(st);
}

function objTick() {
  const st = objLer();
  const min = OBJ_EVERY / 60000;
  // Contas rodando (normal ou eco; pausada e travada não contam).
  let rodando = 0;
  for (const v of views.values()) {
    const [s] = statusOf(v);
    if (s === 'normal' || s === 'eco') rodando += 1;
  }
  if (rodando) {
    objSomar(st, 'farm', min);
    objSomar(st, 'contaHoras', rodando * min);
    if (!st.contouDia && st.d.farm >= 30) { st.contouDia = true; objSomar(st, 'dias', 1); }
  }
  // Pontos: soma só o que subiu desde a última leitura (gastar num resgate não desconta).
  for (const lv of liveViews.values()) {
    if (lv.balance == null) continue;
    const antes = st.saldo[lv.key];
    if (antes != null && lv.balance > antes) objSomar(st, lv.site === 'kick' ? 'kick' : 'twitch', lv.balance - antes);
    st.saldo[lv.key] = lv.balance;
  }
  objConferir(st);
  objSalvar(st);
}

function objValor(o, v) {
  if (o.un === 'min') {
    const h = Math.floor(v / 60); const m = Math.floor(v % 60);
    const a = o.alvo / 60;
    return `${h}h${String(m).padStart(2, '0')} / ${a}h`;
  }
  return `${fmt(Math.min(v, o.alvo))} / ${fmt(o.alvo)}`;
}

function objFalta(qual) {
  const agora = new Date();
  const fim = new Date(agora); fim.setHours(24, 0, 0, 0);
  if (qual === 'semana') fim.setDate(fim.getDate() + ((7 - ((agora.getDay() + 6) % 7)) - 1));
  const h = Math.max(0, Math.round((fim - agora) / 3600000));
  return h >= 24 ? `renova em ${Math.floor(h / 24)}d ${h % 24}h` : `renova em ${h}h`;
}

function objetivosHtml() {
  const st = objLer();
  const bloco = (qual, tit, val, feito) => {
    const lista = OBJETIVOS[qual];
    const ok = lista.filter((o) => feito[o.id]).length;
    return `<div class="obj-bloco">
      <div class="obj-tit"><b>${tit}</b><small>${ok}/${lista.length} feitos · ${objFalta(qual)}</small></div>
      ${lista.map((o) => {
        const v = val[o.id] || 0;
        const pct = Math.min(100, Math.round((v / o.alvo) * 100));
        return `<div class="obj${feito[o.id] ? ' feito' : ''}" title="${esc(o.desc)}">
          <span class="obj-check">${feito[o.id] ? '✓' : ''}</span>
          <div class="obj-txt"><b>${esc(o.nome)}</b><small>${objValor(o, v)}</small>
            <div class="obj-barra"><i style="width:${pct}%"></i></div></div>
        </div>`;
      }).join('')}
    </div>`;
  };
  return `<div class="ini-objetivos">
    <div class="ini-sec-tit">Objetivos<small>contados neste computador</small></div>
    <div class="obj-cols">${bloco('dia', 'Diários', st.d, st.feitoD)}${bloco('semana', 'Semanais', st.w, st.feitoW)}</div>
  </div>`;
}

function initObjetivos() {
  setInterval(objTick, OBJ_EVERY);
}
