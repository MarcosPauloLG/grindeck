'use strict';
// Trava de navegação dos painéis: cada conta só abre o site do jogo dela, as páginas
// de login conhecidas e o que o dono liberou para aquele jogo. Qualquer outro endereço
// (ou tipo de link que não é site, como file:) é bloqueado e a tela mostra
// "Permitir este site" (fica lembrado só para aquele jogo).
// Vale para o painel e para as janelas que ele abrir (login com Google etc.).
const fs = require('fs');
const path = require('path');
const { app, ipcMain, session } = require('electron');

// Logins e serviços usados pelos jogos e pelas lives (sempre liberados).
const SEMPRE = [
  'google.com', 'google.com.br', 'gstatic.com', 'googleusercontent.com', 'youtube.com',
  'discord.com', 'discordapp.com', 'discord.gg',
  'facebook.com', 'fb.com', 'twitch.tv', 'kick.com', 'x.com', 'twitter.com',
  'apple.com', 'microsoftonline.com', 'live.com', 'microsoft.com',
  'steamcommunity.com', 'steampowered.com',
];
// Endereço de login próprio de um jogo do catálogo (só vale para ele).
const DO_CATALOGO = { valoridle: ['valor-idle.firebaseapp.com'] };
const SLD = new Set(['com', 'net', 'org', 'gov', 'edu', 'co', 'app', 'art', 'blog', 'dev', 'eco', 'jus', 'tv', 'io']);

let permitidos = {}; // gameId -> [domínios]
let getConfig = () => ({ panels: [], games: [] });
let janela = () => null;
let ehJanela = () => false;
const pendentes = new Map(); // token -> { wcId, url, gameId, dominio }
const recentes = new Map(); // `${wcId}|${dominio}` -> hora (não repetir o aviso)
let seq = 0;

const arquivo = () => path.join(app.getPath('userData'), 'navegacao.json');
function carregar() {
  try { const d = JSON.parse(fs.readFileSync(arquivo(), 'utf8')); permitidos = d && typeof d.permitidos === 'object' && d.permitidos ? d.permitidos : {}; } catch { permitidos = {}; }
}
function salvar() {
  const f = arquivo();
  fs.writeFileSync(`${f}.tmp`, JSON.stringify({ permitidos }, null, 1));
  fs.renameSync(`${f}.tmp`, f);
}

function hostDe(url) {
  try { const u = new URL(url); return /^https?:$/.test(u.protocol) ? u.hostname.toLowerCase().replace(/\.$/, '') : null; } catch { return null; }
}
// Domínio "base": jogo.com.br, play.tibidle.com -> tibidle.com. IPs e localhost ficam como estão.
function dominioBase(host) {
  if (!host) return null;
  if (/^[\d.]+$/.test(host) || host.includes(':') || !host.includes('.')) return host;
  const p = host.split('.');
  if (p.length > 2 && p[p.length - 1].length === 2 && SLD.has(p[p.length - 2])) return p.slice(-3).join('.');
  return p.slice(-2).join('.');
}
const dentro = (host, dom) => host === dom || host.endsWith(`.${dom}`);

function painelDe(contents) {
  const cfg = getConfig();
  for (const p of cfg.panels || []) {
    try { if (p.partition && session.fromPartition(p.partition) === contents.session) return p; } catch { /* segue */ }
  }
  return null;
}

function sitesDoJogo(p) {
  const g = (getConfig().games || []).find((x) => x.id === p.gameId);
  return [p.url, g && g.url].map(hostDe).map(dominioBase).filter(Boolean);
}
// O endereço é do próprio jogo?
function doJogo(p, url) {
  const host = hostDe(url);
  return !!host && sitesDoJogo(p).some((d) => dentro(host, d));
}

function dominiosDo(p) {
  return [...sitesDoJogo(p), ...SEMPRE, ...(DO_CATALOGO[p.gameId] || []), ...(permitidos[p.gameId] || [])];
}

function permitido(p, url) {
  if (url === 'about:blank') return true;
  const host = hostDe(url);
  if (!host) return false;
  return dominiosDo(p).some((d) => dentro(host, d));
}

function avisar(contents, p, url, janelaNova) {
  const host = hostDe(url);
  const dominio = dominioBase(host);
  const chave = `${contents.id}|${dominio || url.slice(0, 20)}`;
  const agora = Date.now();
  if (agora - (recentes.get(chave) || 0) < 8000) return;
  recentes.set(chave, agora);
  if (recentes.size > 200) recentes.clear();
  const w = janela();
  if (!w || w.isDestroyed()) return;
  const token = ++seq;
  if (dominio) pendentes.set(token, { wcId: contents.id, url, gameId: p.gameId, dominio, janelaNova: !!janelaNova });
  if (pendentes.size > 50) pendentes.delete(pendentes.keys().next().value);
  const cfg = getConfig();
  const g = (cfg.games || []).find((x) => x.id === p.gameId);
  w.webContents.send('nav:bloqueado', { token, painel: p.id, conta: p.name, jogo: g ? g.name : '', host: host || url.split(':')[0], podePermitir: !!dominio, janelaNova: !!janelaNova });
}

// Vigia um painel (webview) e as janelas que ele abrir.
let sair = () => false; // linkfora.js: link clicado que sairia do jogo vai para o navegador
function vigiar(contents, painelFixo) {
  const checar = (e, url) => {
    if (e.defaultPrevented) return; // linkfora.js já mandou para o navegador
    const p = painelFixo || painelDe(contents);
    if (p && !painelFixo && sair(contents, p, url)) { e.preventDefault(); return; }
    if (!p || permitido(p, url)) return;
    e.preventDefault();
    avisar(contents, p, url);
  };
  contents.on('will-navigate', (e, urlAntiga) => checar(e, e.url || urlAntiga));
  contents.on('will-redirect', (e, urlAntiga, _x, mainFrame) => {
    const principal = typeof e.isMainFrame === 'boolean' ? e.isMainFrame : mainFrame;
    if (principal) checar(e, e.url || urlAntiga);
  });
  contents.on('did-create-window', (w) => {
    const p = painelFixo || painelDe(contents);
    if (p) vigiar(w.webContents, p);
  });
}

// Para o setWindowOpenHandler: a janela nova pode abrir?
function podeAbrir(contents, url) {
  const p = painelDe(contents);
  if (!p || permitido(p, url)) return true;
  avisar(contents, p, url, true);
  return false;
}

function iniciar(opcoes) {
  getConfig = opcoes.getConfig;
  janela = opcoes.janela;
  ehJanela = opcoes.ehJanela;
  carregar();
  ipcMain.handle('nav:permitir', (e, token) => {
    if (!ehJanela(e)) return false;
    const pd = pendentes.get(Number(token));
    if (!pd) return false;
    pendentes.delete(Number(token));
    const lista = permitidos[pd.gameId] || (permitidos[pd.gameId] = []);
    if (!lista.includes(pd.dominio)) lista.push(pd.dominio);
    salvar();
    const { webContents } = require('electron');
    const wc = webContents.fromId(pd.wcId);
    // Página do painel: já abre o endereço. Janela nova: só libera (o jogo abre de novo no próximo clique).
    if (!pd.janelaNova && wc && !wc.isDestroyed()) wc.loadURL(pd.url).catch(() => {});
    return true;
  });
  ipcMain.handle('nav:liberados', (e) => (ehJanela(e) ? JSON.parse(JSON.stringify(permitidos)) : null));
  // O jogo adicionado à mão passou a ser o do catálogo: os sites liberados vão junto.
  ipcMain.handle('nav:trocar-jogo', (e, { velho, novo } = {}) => {
    if (!ehJanela(e) || typeof novo !== 'string' || !Array.isArray(permitidos[velho])) return false;
    permitidos[novo] = [...new Set([...(permitidos[novo] || []), ...permitidos[velho]])];
    delete permitidos[velho];
    salvar();
    return true;
  });
  ipcMain.handle('nav:remover', (e, { gameId, dominio } = {}) => {
    if (!ehJanela(e) || !permitidos[gameId]) return false;
    permitidos[gameId] = permitidos[gameId].filter((d) => d !== dominio);
    if (!permitidos[gameId].length) delete permitidos[gameId];
    salvar();
    return true;
  });
}

module.exports = { aoSair: (f) => { sair = f; }, iniciar, vigiar, podeAbrir, painelDe, doJogo, _teste: { permitido, dominioBase, painelDe } };
