'use strict';

/* global cfg, $, esc, save, api, views, liveViews, statusOf, gameById, accountsOf, AVISO_TIPOS, abrirAvisos */

// Alertas: o que acontece quando chega um aviso importante.
// Cada categoria (internet, contas, lives, app) tem som e notificação do Windows.
// O sino também lista as pendências do momento (conta travada, live sem login, voto do dia).

const ALERTA_PADRAO = {
  volume: 60,
  cat: {
    net: { som: true, win: true, cel: true },
    conta: { som: true, win: true, cel: true },
    lives: { som: false, win: false, cel: false },
    app: { som: false, win: true, cel: false },
  },
};
const ALERTA_DESC = {
  net: 'Quando a internet cai e volta.',
  conta: 'Conta que travou, página que não abriu, conta que voltou do celular.',
  lives: 'Bônus resgatado e baú pego.',
  app: 'Memória do PC quase cheia e versão nova.',
};

function alertaCfg() {
  const a = (cfg.settings && cfg.settings.alertas) || {};
  const cat = {};
  for (const k of Object.keys(ALERTA_PADRAO.cat)) cat[k] = { ...ALERTA_PADRAO.cat[k], ...((a.cat || {})[k] || {}) };
  return { volume: Number.isFinite(a.volume) ? a.volume : ALERTA_PADRAO.volume, cat };
}
function alertaSalvar(c) { cfg.settings = { ...cfg.settings, alertas: c }; save(); }

// Som curto de dois tons, sem arquivo.
let alertaCtx = null;
let alertaUltimoSom = 0;
function alertaSom(volume = alertaCfg().volume) {
  if (volume <= 0 || Date.now() - alertaUltimoSom < 1500) return false; // vários avisos juntos: um som só
  alertaUltimoSom = Date.now();
  try {
    alertaCtx = alertaCtx || new AudioContext();
    const t0 = alertaCtx.currentTime;
    for (const [f, dt] of [[880, 0], [1320, 0.14]]) {
      const o = alertaCtx.createOscillator(); const g = alertaCtx.createGain();
      o.type = 'sine'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + dt);
      g.gain.exponentialRampToValueAtTime(Math.max(0.0002, (volume / 100) * 0.35), t0 + dt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.22);
      o.connect(g).connect(alertaCtx.destination);
      o.start(t0 + dt); o.stop(t0 + dt + 0.25);
    }
    return true;
  } catch { return false; }
}

const alertaHist = [];
function alertaDisparar(tipo, texto) {
  const c = alertaCfg().cat[tipo] || {};
  const feito = { tipo, som: false, win: false };
  if (c.som) feito.som = alertaSom();
  if (c.win && api.notificar) { api.notificar(`Grindeck · ${(AVISO_TIPOS[tipo] || {}).nome || 'Aviso'}`, texto); feito.win = true; }
  if (c.cel && api.celPush) { api.celPush(`Grindeck · ${(AVISO_TIPOS[tipo] || {}).nome || 'Aviso'}`, texto).catch(() => {}); feito.cel = true; }
  alertaHist.unshift(feito); alertaHist.length = Math.min(alertaHist.length, 20);
  return feito;
}

function alertasPintarCfg() {
  const box = $('#alertas-cfg');
  if (!box) return;
  const c = alertaCfg();
  box.innerHTML = `
    <div class="alerta-tab">
      <div class="alerta-linha alerta-cab"><span></span><b>Som</b><b>Windows</b><b>Celular</b></div>
      ${Object.entries(AVISO_TIPOS).map(([k, v]) => `
        <div class="alerta-linha">
          <span><b>${v.ico} ${esc(v.nome)}</b><small class="muted">${esc(ALERTA_DESC[k] || '')}</small></span>
          <label class="switch" title="Tocar som"><input type="checkbox" data-al="${k}" data-q="som"${c.cat[k].som ? ' checked' : ''}><i></i></label>
          <label class="switch" title="Notificação do Windows"><input type="checkbox" data-al="${k}" data-q="win"${c.cat[k].win ? ' checked' : ''}><i></i></label>
          <label class="switch" title="Aviso no app Grindeck Celular"><input type="checkbox" data-al="${k}" data-q="cel"${c.cat[k].cel ? ' checked' : ''}><i></i></label>
        </div>`).join('')}
    </div>
    <div class="alerta-vol">
      <span>🔊 Volume</span>
      <input type="range" min="0" max="100" step="5" id="alerta-volume" value="${c.volume}">
      <b id="alerta-volume-n">${c.volume}%</b>
      <button type="button" class="btn" id="alerta-testar">Testar</button>
    </div>
    <p class="muted alerta-nota">A notificação do Windows só aparece quando o Grindeck não está na frente.</p>
    <p class="muted alerta-nota" id="alerta-cel-nota"></p>`;
  if (api.celEstado) api.celEstado().then((e) => {
    const n = $('#alerta-cel-nota'); if (!n || !e) return;
    n.textContent = e.pushPronto
      ? 'Celular: os avisos chegam no app Grindeck Celular, mesmo fechado e fora de casa.'
      : 'Celular: conecte o app Grindeck Celular (Configurações > Celular) e permita as notificações nele para receber os avisos.';
  }).catch(() => {});
}

// Pendências: o que pede atenção agora.
function alertasPendencias() {
  const out = [];
  if (typeof views !== 'undefined') {
    for (const v of views.values()) {
      const [st] = statusOf(v);
      if (st === 'crash' || v.overlay === 'crash') out.push({ ico: '💥', txt: `${v.p.name} (${(gameById(v.p.gameId) || {}).name || ''}) travou`, conta: v.p.id });
    }
  }
  if (typeof liveViews !== 'undefined') {
    const vistos = new Set();
    for (const lv of liveViews.values()) {
      if (lv.loggedIn !== false || vistos.has(lv.p.id + lv.site)) continue;
      vistos.add(lv.p.id + lv.site);
      out.push({ ico: '📺', txt: `${lv.p.name}: live da ${lv.site === 'kick' ? 'Kick' : 'Twitch'} sem login`, conta: lv.p.id });
    }
  }
  // Voto do dia (tarefa "Votar" dos objetivos ainda não marcada) nos jogos com conta aberta.
  try {
    const st = JSON.parse(localStorage.getItem('multiidle-tarefas') || '{}');
    const feitos = (st.feitos || {})[`d:${new Date().toDateString()}`] || {};
    for (const g of cfg.games) {
      if (!g.voteUrl || !accountsOf(g.id).length) continue;
      const tarefas = (st.jogos || {})[g.id] || [{ id: `${g.id}-p0`, voto: true }];
      const voto = tarefas.find((t) => t.voto);
      if (voto && !feitos[voto.id]) out.push({ ico: '🗳️', txt: `Votar hoje no ${g.name}`, jogo: g.id });
    }
  } catch { /* sem tarefas */ }
  return out;
}

function alertasPintarPend() {
  const box = $('#avisos-pend');
  if (!box) return;
  const p = alertasPendencias();
  box.hidden = !p.length;
  box.innerHTML = p.length ? `<div class="pend-tit">Pendências agora <small>${p.length}</small></div>${p.map((x) => `<div class="pend">${x.ico}<span>${esc(x.txt)}</span></div>`).join('')}` : '';
}

function alertasSinoPend() {
  const b = $('#btn-avisos');
  if (!b) return;
  const n = alertasPendencias().length;
  let dot = b.querySelector('.pend-n');
  if (!n) { if (dot) dot.remove(); return; }
  if (!dot) { dot = document.createElement('i'); dot.className = 'pend-n'; b.appendChild(dot); }
  dot.textContent = n;
  dot.title = `${n} pendência(s)`;
}

function initAlertas() {
  alertasPintarCfg();
  const box = $('#alertas-cfg');
  box.addEventListener('change', (e) => {
    const i = e.target.closest('[data-al]');
    if (!i) return;
    const c = alertaCfg();
    c.cat[i.dataset.al][i.dataset.q] = i.checked;
    alertaSalvar(c);
  });
  box.addEventListener('input', (e) => {
    if (e.target.id !== 'alerta-volume') return;
    $('#alerta-volume-n').textContent = `${e.target.value}%`;
  });
  box.addEventListener('change', (e) => {
    if (e.target.id !== 'alerta-volume') return;
    const c = alertaCfg(); c.volume = Number(e.target.value); alertaSalvar(c);
  });
  box.addEventListener('click', (e) => {
    if (e.target.id !== 'alerta-testar') return;
    alertaUltimoSom = 0;
    alertaSom(Number($('#alerta-volume').value));
    if (api.notificar) api.notificar('Grindeck · Teste', 'Assim chega um alerta do Grindeck.');
    if (api.celPush) {
      const n = $('#alerta-cel-nota');
      api.celPush('Grindeck · Teste', 'Assim chega um aviso do Grindeck no celular.').then((r) => {
        if (!n) return;
        const ERR = { 'sem-celular': 'nenhum celular permitiu as notificações ainda', 'sem-ponte': 'o PC não está conectado à ponte da internet', limite: 'limite de avisos do dia' };
        n.textContent = r && r.ok ? 'Celular: teste enviado. Chegou?' : `Celular: não deu para enviar (${(r && (ERR[r.erro] || r.erro)) || 'erro'}).`;
      }).catch(() => {});
    }
  });
  // Pendências: no sino (a cada 15 s) e no topo da janela de avisos.
  $('#btn-avisos').addEventListener('click', alertasPintarPend);
  setInterval(alertasSinoPend, 15000);
  setTimeout(alertasSinoPend, 3000);
  // O badge dos avisos é redesenhado por avisos.js: devolve o ponto de pendências.
  new MutationObserver(() => { if (!$('#btn-avisos .pend-n')) alertasSinoPend(); }).observe($('#btn-avisos'), { childList: true });
}

const alertasEsperar = setInterval(() => {
  if (typeof cfg === 'undefined' || !cfg || !cfg.settings || !$('#alertas-cfg')) return;
  clearInterval(alertasEsperar);
  initAlertas();
}, 200);
