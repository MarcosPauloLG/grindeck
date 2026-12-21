'use strict';
/* global hudDados, lerResumoJogo, liveViews, refreshLives, cfg, views, gameById, accountsOf, setOverlay, setPanelCpu, reloadView, recarregar, descarregar, hostOf, urlEntrada, applyMute, save, toast, aviso, scheduleSidebar */
// Controle pelo celular: a seção "Celular" das Configurações e quem cumpre os
// pedidos que chegam do celular (lista de contas, resumo e os comandos permitidos).
// Todos os nomes aqui começam com "cel" (os scripts da tela dividem o mesmo escopo).

const CEL_STATUS = {
  celular: 'No celular', rodando: 'Rodando', travou: 'Travou', desconectada: 'Desconectada', pausada: 'Pausada', fechada: 'Fechada (LITE)', carregando: 'Carregando',
};
let celInfo = null;
let celTimer = null;

function celStatusDe(v) {
  if (!v) return 'fechada';
  if (v.noCelular) return 'celular';
  if (v.semNavegador) return 'rodando'; // motor sem navegador: segue farmando
  if (v.overlay === 'crash') return 'travou';
  if (v.overlay === 'error' || !navigator.onLine) return 'desconectada';
  if (v.unloaded) return 'fechada';
  if (v.p.cpu === 'frozen' || v.el.dataset.autoPause === '1') return 'pausada';
  if (!v.ready || v.el.classList.contains('loading')) return 'carregando';
  return 'rodando';
}

// Números de cada conta para a aba Resumo (os mesmos do Mini-HUD).
function celHud() {
  try { return new Map(hudDados().contas.map((c) => [c.id, c])); } catch { return new Map(); }
}
let celLendo = false;
function celLerJogos() {
  // Lê os jogos em segundo plano; a próxima atualização do celular já vem com os números.
  if (celLendo || typeof lerResumoJogo !== 'function') return;
  celLendo = true;
  Promise.all([...views.values()].map((v) => lerResumoJogo(v).catch(() => null))).finally(() => { celLendo = false; });
}

// Cores do tema do PC, para o app do celular combinar.
const CEL_TEMA_VARS = ['bg', 'surface', 'surface-2', 'line', 'text', 'muted', 'accent', 'accent-2', 'danger', 'acc-txt'];
function celTema() {
  const cs = getComputedStyle(document.body);
  const t = { nome: (cfg.settings && cfg.settings.tema) || 'grindeck' };
  for (const k of CEL_TEMA_VARS) { const v = cs.getPropertyValue(`--${k}`).trim(); if (v) t[k] = v; }
  const fundo = cs.backgroundImage;
  if (fundo && fundo !== 'none' && !/url\(/i.test(fundo)) t.fundo = fundo;
  return t;
}

function celLista() {
  celLerJogos();
  const hud = celHud();
  const jogos = cfg.games.filter((g) => accountsOf(g.id).length > 0).map((g) => ({ id: g.id, nome: g.name }));
  const contas = cfg.panels.map((p) => {
    const v = views.get(p.id);
    const st = celStatusDe(v);
    const h = hud.get(p.id);
    const lv = typeof liveViews !== 'undefined' ? [...liveViews.values()].filter((x) => x.p.id === p.id) : [];
    return {
      id: p.id, jogo: p.gameId, nome: p.name, status: st, rotulo: CEL_STATUS[st], mutado: !!(p.muted || cfg.globalMuted),
      cpu: p.cpu || 'normal',
      nums: h ? h.nums : [], msg: h && !h.nums.length ? h.msg : '',
      lives: { on: !!(p.lives && p.lives.on), n: lv.length, pts: lv.reduce((s, x) => s + (x.balance || 0), 0), semLogin: lv.some((x) => x.loggedIn === false) },
    };
  });
  return { jogos, contas, tudoMutado: !!cfg.globalMuted, v: 2, tema: celTema() };
}

function celComando(conta, acao) {
  if (conta === '*') {
    const todas = [...views.values()].filter((x) => !x.noCelular);
    if (acao === 'pausar-tudo') { for (const x of todas) if (x.p.cpu !== 'frozen') setPanelCpu(x, 'frozen'); return { ok: true, n: todas.length }; }
    if (acao === 'retomar-tudo') { for (const x of todas) if (x.p.cpu !== 'normal') setPanelCpu(x, 'normal'); return { ok: true, n: todas.length }; }
    if (acao === 'eco-tudo') { for (const x of todas) if (x.p.cpu !== 'eco') setPanelCpu(x, 'eco'); return { ok: true, n: todas.length }; }
    if (acao === 'resgatar') { if (typeof refreshLives === 'function') refreshLives(); return { ok: true }; }
    return { erro: 'comando' };
  }
  const v = views.get(conta);
  if (!v) return { erro: 'conta' };
  if (v.noCelular) return { erro: 'no-celular' };
  const quebrada = v.overlay === 'crash' || v.overlay === 'error';
  if (acao === 'recarregar') {
    if (v.unloaded) recarregar(v);
    else if (quebrada) { setOverlay(v, null); v.wv.reload(); } else reloadView(v);
    return { ok: true };
  }
  if (acao === 'mutar') {
    if (cfg.globalMuted) return { erro: 'tudo-mutado' };
    v.p.muted = !v.p.muted;
    applyMute(v);
    save();
    return { ok: true, mutado: v.p.muted };
  }
  if (acao === 'pausar') { setPanelCpu(v, v.p.cpu === 'frozen' ? 'normal' : 'frozen'); return { ok: true, cpu: v.p.cpu }; }
  if (acao === 'eco') { setPanelCpu(v, v.p.cpu === 'eco' ? 'normal' : 'eco'); return { ok: true, cpu: v.p.cpu }; }
  if (acao === 'lives') {
    v.p.lives = { ...(v.p.lives || {}), on: !(v.p.lives && v.p.lives.on) };
    save();
    if (typeof refreshLives === 'function') refreshLives();
    return { ok: true, lives: v.p.lives.on };
  }
  if (acao === 'resgatar') { if (typeof refreshLives === 'function') refreshLives(); return { ok: true }; }
  if (acao === 'reabrir') {
    if (v.unloaded) { recarregar(v); return { ok: true }; }
    if (quebrada) setOverlay(v, null);
    if (v.p.cpu === 'frozen') setPanelCpu(v, 'normal');
    if (v.ready) v.wv.loadURL(urlEntrada(v.p.url)).catch(() => {}); else v.wv.setAttribute('src', urlEntrada(v.p.url));
    return { ok: true };
  }
  return { erro: 'comando' };
}

// Controle ao vivo: a conta sai do painel (abre numa janela invisível para o celular).
function celSairParaCelular(conta) {
  const v = views.get(conta);
  if (!v) return { erro: 'conta' };
  if (v.semNavegador) return { erro: 'sem-navegador' };
  let url = v.lastUrl || v.p.url;
  try { if (v.ready) { const u = v.wv.getURL(); if (/^https:\/\//i.test(u) && hostOf(u) === hostOf(v.p.url)) url = u; } } catch { /* segue */ }
  v.noCelular = true;
  if (!v.unloaded) descarregar(v);
  setOverlay(v, 'celular');
  scheduleSidebar();
  return { url: urlEntrada(url), zoom: v.p.zoom || 1 };
}
function celVoltarDoCelular(conta, motivo) {
  const v = views.get(conta);
  if (!v || !v.noCelular) return { ok: true };
  v.noCelular = false;
  setOverlay(v, null);
  recarregar(v);
  if (motivo !== 'pc') toast(`${v.p.name} voltou do celular.`);
  return { ok: true };
}
// Botão "Trazer de volta" no painel.
function celTrazerDeVolta(v) { api.celAoVivoFechar(v.p.id); }

api.onCelPedido(({ id, tipo, conta, acao, motivo }) => {
  let r;
  try {
    if (tipo === 'lista') r = celLista();
    else if (tipo === 'cmd') r = celComando(conta, acao);
    else if (tipo === 'aovivo-sair') r = celSairParaCelular(conta);
    else if (tipo === 'aovivo-voltar') r = celVoltarDoCelular(conta, motivo);
    else r = { erro: 'pedido' };
  } catch { r = { erro: 'falhou' }; }
  api.celResponder(id, r);
});
api.onCelMudou(() => celPintar());
api.onCelNovo(({ nome }) => {
  const txt = `Celular novo conectado: ${nome}. Se não foi você, remova em Configurações > Celular.`;
  if (typeof aviso === 'function') aviso('conta', txt, true);
  toast(txt);
  celPintar();
});

// ---------------------------------------------------------------- Configurações > Celular
const celEl = (id) => document.getElementById(id);
function celData(ms) { return new Date(ms).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }
function celEsc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

async function celPintar(novo) {
  if (!celEl('cel-sec')) return;
  celInfo = novo || await api.celEstado();
  if (!celInfo) return;
  const i = celInfo;
  celEl('cel-pin-tit').textContent = i.temPin ? 'Trocar o PIN' : 'Defina um PIN (6 a 12 números)';
  celEl('cel-pin-atual').hidden = !i.temPin;
  celEl('cel-conectar').disabled = !i.temPin;
  celEl('cel-conectar-dica').textContent = i.temPin ? '' : 'Defina o PIN acima para liberar.';
  celEl('cel-bloq').hidden = !i.bloqueadoAte;
  if (i.bloqueadoAte) celEl('cel-bloq').textContent = `🔒 PIN bloqueado até ${celData(i.bloqueadoAte)} (5 tentativas erradas).`;
  const qr = celEl('cel-qr');
  qr.hidden = !i.qr;
  if (i.qr) {
    celEl('cel-qr-img').src = i.qr.img;
    celEl('cel-qr-end').textContent = i.qr.enderecos.join('  ·  ');
  }
  clearInterval(celTimer);
  if (i.qr) {
    const tic = () => {
      const s = Math.max(0, Math.round((i.qr.ate - Date.now()) / 1000));
      celEl('cel-qr-tempo').textContent = `Vale por ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
      if (s <= 0) { clearInterval(celTimer); celPintar(); }
    };
    tic();
    celTimer = setInterval(tic, 1000);
  }
  const ul = celEl('cel-lista');
  ul.innerHTML = i.dispositivos.length ? '' : '<li class="muted">Nenhum celular conectado.</li>';
  for (const d of i.dispositivos) {
    const li = document.createElement('li');
    li.innerHTML = `<span>📱 <b>${celEsc(d.nome)}</b> <span class="muted">conectado em ${celData(d.criado)} · visto ${celData(d.visto)}</span></span>`;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = 'Remover';
    b.addEventListener('click', async () => { celPintar(await api.celRemover(d.id)); toast(`${d.nome} não controla mais o Grindeck.`); });
    li.appendChild(b);
    ul.appendChild(li);
  }
  celEl('cel-ativo').textContent = i.ativo ? `Conexão aberta na porta ${i.porta} (só na sua rede).` : 'Conexão fechada.';
}

let celApkTimer = null;
function celApkPintar(a) {
  const box = celEl('cel-apk-qr');
  clearInterval(celApkTimer);
  if (!a || a.erro || !a.aberto) {
    box.hidden = true;
    if (a && a.erro) celMsg(a.erro, true);
    return;
  }
  box.hidden = false;
  celEl('cel-apk-img').src = a.img;
  celEl('cel-apk-url').textContent = a.url;
  celEl('cel-apk-baixou').textContent = a.baixou ? `· baixado ${a.baixou}x` : '';
  const tick = () => {
    const s = Math.max(0, Math.round((a.ate - Date.now()) / 1000));
    celEl('cel-apk-tempo').textContent = `Vale por ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    if (!s) { clearInterval(celApkTimer); box.hidden = true; }
  };
  tick();
  celApkTimer = setInterval(tick, 1000);
}

function celMsg(t, erro) { const m = celEl('cel-msg'); m.textContent = t || ''; m.classList.toggle('erro', !!erro); }

async function celSalvarPin() {
  const pin = celEl('cel-pin').value.trim();
  const atual = celEl('cel-pin-atual').value.trim();
  const r = await api.celPin(pin, atual);
  if (!r || r.erro) { celMsg(r ? r.erro : 'Não deu certo.', true); return; }
  celEl('cel-pin').value = '';
  celEl('cel-pin-atual').value = '';
  celMsg('PIN salvo.');
  celPintar(r);
}

function celIniciarTela() {
  if (!celEl('cel-sec')) return;
  for (const id of ['cel-pin', 'cel-pin-atual']) {
    celEl(id).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); celSalvarPin(); } });
  }
  celEl('cel-pin-salvar').addEventListener('click', celSalvarPin);
  celEl('cel-conectar').addEventListener('click', async () => {
    const r = await api.celConectar();
    if (!r || r.erro) { celMsg(r ? r.erro : 'Não deu certo.', true); return; }
    celMsg('');
    celPintar(r);
  });
  celEl('cel-qr-fechar').addEventListener('click', async () => celPintar(await api.celCancelar()));
  celEl('cel-apk').addEventListener('click', async () => celApkPintar(await api.celApkAbrir()));
  celEl('cel-apk-fechar').addEventListener('click', async () => celApkPintar(await api.celApkFechar()));
  api.onCelApkBaixou(async () => celApkPintar(await api.celApkEstado()));
  celEl('cel-qr-copiar').addEventListener('click', async () => {
    const i = await api.celEstado();
    if (!i || !i.qr || !i.qr.codigo) return;
    await navigator.clipboard.writeText(i.qr.codigo);
    toast('Código copiado. Na janela do celular, abra "A câmera não funcionou?" e cole. Vale só para este pareamento.');
  });
  const aba = document.querySelector('.cfg-tab[data-sec="celular"]');
  if (aba) aba.addEventListener('click', () => celPintar());
  const btn = document.getElementById('btn-settings');
  if (btn) btn.addEventListener('click', () => setTimeout(() => celPintar(), 50));
}
celIniciarTela();
