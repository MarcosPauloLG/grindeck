'use strict';

// Link clicado dentro do jogo, em qualquer jogo: abre no navegador padrão da pessoa, no perfil
// daquela conta (o mesmo da votação). Lá o login fica guardado para a próxima vez.
// Vale para link que abriria outra janela (também de páginas do próprio jogo, como a wiki) e para
// link que levaria o painel para outro site.
//
// Continuam no Grindeck: navegar dentro do jogo e as janelas de login e de carteira (o jogo espera
// a resposta delas na mesma sessão). Sem clique da pessoa, nada abre no navegador: vale a trava de
// navegação (navtrava.js), como antes.

const { app } = require('electron');
const navtrava = require('./navtrava');
const votelogin = require('./votelogin');

const DEPOIS_DO_CLIQUE = 8000; // o jogo pode consultar o servidor antes de abrir o link
const LOGIN_DURA = 120000;
let opc = { janela: () => null };
let abrir = (p, url) => votelogin.open(app.getPath('userData'), p.name, url, p.id, null, { abas: true });
const cliques = new WeakMap(); // webContents -> hora do último clique ou tecla
const logins = new WeakMap(); // webContents -> hora em que o painel saiu do jogo para um login
const abertos = new Map(); // `${conta}|${url}` -> hora (clique duplo abre uma vez só)

// Janela de login de outro serviço, ou de carteira: precisa ficar na sessão do painel.
const SO_LOGIN = ['accounts.google.com', 'appleid.apple.com', 'login.microsoftonline.com', 'login.live.com', 'id.twitch.tv', 'id.kick.com',
  'waypoint.roninchain.com', 'wallet.roninchain.com', 'connect.phantom.app', 'connect.phantom.com'];
function ehLogin(url) {
  let u;
  try { u = new URL(url); } catch { return false; }
  if (SO_LOGIN.includes(u.hostname)) return true;
  if (/^(www\.)?phantom\.(app|com)$/.test(u.hostname) && u.pathname.startsWith('/ul/')) return true;
  if (u.searchParams.has('redirect_uri') || u.searchParams.has('openid.return_to')) return true;
  return /(^|\/)(oauth2?|openid|authorize)(\/|$)|^\/__\/auth\//i.test(u.pathname);
}
// Página de entrar ou de vincular do próprio jogo.
const entradaDoJogo = (url) => /(^|\/)(auth|login|entrar|signin|sign-in|sso|callback|connect|vincular)(\/|$)|^\/api\/.*\/link$/i.test(new URL(url).pathname);

function vigiar(contents) {
  contents.on('input-event', (_e, i) => {
    if (i && ['mouseDown', 'mouseUp', 'keyDown', 'rawKeyDown', 'touchStart', 'touchEnd', 'gestureTap'].includes(i.type)) cliques.set(contents, Date.now());
  });
  contents.on('did-navigate', (_e, url) => {
    const p = navtrava.painelDe(contents);
    if (p && navtrava.doJogo(p, url)) logins.delete(contents);
  });
  contents.on('did-create-window', (w, d) => { if (d && vazio(d.url)) cuidarDaVazia(contents, w); });
}

// Muitos jogos abrem uma janela vazia no clique e só depois põem o endereço nela (Grand Line,
// Huntera, Farm Ricochet, Naruto). Ela nasce escondida até se saber o que é: link vai para o
// navegador e ela fecha; login ou página do jogo, ela aparece.
const vazio = (url) => !url || url === 'about:blank';
function querVazia(contents, url) {
  const p = navtrava.painelDe(contents);
  return !!p && vazio(url) && clicouNoJogo(contents, p);
}
function cuidarDaVazia(contents, w) {
  const p = navtrava.painelDe(contents);
  if (!p) return;
  const wc = w.webContents;
  const mostrar = () => { if (!w.isDestroyed() && !w.isVisible()) w.show(); };
  let decidido = false;
  wc.on('will-navigate', (e, antiga) => {
    const url = e.url || antiga;
    if (decidido || vazio(url)) return;
    decidido = true;
    if (!/^https?:\/\//i.test(url) || navtrava.doJogo(p, url) || ehLogin(url) || !mandar(p, url)) { mostrar(); return; }
    e.preventDefault();
    setImmediate(() => { if (!w.isDestroyed()) w.destroy(); });
  });
  // Sem endereço: se o jogo escreveu algo nela, mostra; se ficou vazia, fecha.
  const ver = async (ultima) => {
    if (decidido || w.isDestroyed()) return;
    const tem = await wc.executeJavaScript('!!document.body && document.body.childElementCount > 0').catch(() => false);
    if (decidido || w.isDestroyed()) return;
    if (tem) mostrar(); else if (ultima) w.destroy();
  };
  setTimeout(ver, 1500);
  setTimeout(() => ver(true), 30000);
}

// Clique recente numa página do jogo? (nas lives e numa tela de login, os links seguem como antes)
function clicouNoJogo(contents, p) {
  if (Date.now() - (cliques.get(contents) || 0) > DEPOIS_DO_CLIQUE) return false;
  return navtrava.doJogo(p, contents.getURL());
}

function mandar(p, url) {
  const agora = Date.now();
  const chave = `${p.id}|${url}`;
  if (agora - (abertos.get(chave) || 0) < 2000) return true;
  const r = abrir(p, url);
  if (!r || !r.ok) return false; // sem navegador: segue como antes
  if (abertos.size > 100) abertos.clear();
  abertos.set(chave, agora);
  const w = opc.janela();
  if (w && !w.isDestroyed()) w.webContents.send('linkfora:abriu', { conta: p.name, host: new URL(url).hostname.replace(/^www\./, ''), navegador: r.browser });
  return true;
}

// Link que abriria uma janela nova. true = foi para o navegador (a janela daqui não deve aparecer).
// Do próprio jogo, só link comum: janela com tamanho pedido pelo jogo é parte dele.
function quer(contents, url, disposition) {
  const p = navtrava.painelDe(contents);
  if (!p || !/^https?:\/\//i.test(url) || ehLogin(url) || !clicouNoJogo(contents, p)) return false;
  if (navtrava.doJogo(p, url) && (disposition === 'new-window' || entradaDoJogo(url))) return false;
  return mandar(p, url);
}

// Link que levaria o painel para outro site. true = foi para o navegador (o painel fica no jogo).
function querSair(contents, p, url) {
  if (!/^https?:\/\//i.test(url) || navtrava.doJogo(p, url)) return false;
  if (ehLogin(url)) { logins.set(contents, Date.now()); return false; }
  // No meio de um login, o serviço passa por outras páginas dele antes de voltar ao jogo.
  if (Date.now() - (logins.get(contents) || 0) < LOGIN_DURA || !clicouNoJogo(contents, p)) return false;
  return mandar(p, url);
}

function iniciar(opcoes) { opc = { ...opc, ...opcoes }; navtrava.aoSair(querSair); }

module.exports = { iniciar, vigiar, quer, querVazia, _teste: { ehLogin, entradaDoJogo, abrir: (f) => { abrir = f; } } };
