'use strict';
// Link de fora clicado no jogo (src/linkfora.js): abre no navegador padrão, no perfil da conta.
// "Jogo" falso em http://127.0.0.1:47823, "site de votação" falso em http://voto.localhost:47823 e
// "serviço de login" falso em http://conta.localhost:47823 (liberado no navegacao.json do teste).
// O navegador de verdade fica no linkfora2-check.js.
const http = require('http');
const fs = require('fs');
const path = require('path');
const { BrowserWindow, webContents, session } = require('electron');
const fora = require('../src/linkfora');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const JOGO = 'http://127.0.0.1:47823';
const VOTO = 'http://voto.localhost:47823';
const CONTA = 'http://conta.localhost:47823';
const LOGIN = `${CONTA}/oauth2/authorize?client_id=1&redirect_uri=x`;
const PAG = `<!doctype html><title>jogo</title><style>a,button{display:block;height:28px;width:300px;font-size:16px}</style>
  <a id="voto" href="${VOTO}/votar?nick=Teste" target="_blank" rel="noopener noreferrer">Votar</a>
  <button id="tarde" onclick="setTimeout(() => window.open('${VOTO}/pagar', '_blank', 'noopener'), 1500)">Pagar</button>
  <button id="dentro" onclick="window.open('/loja', 'loja', 'width=500,height=400')">Loja</button>
  <a id="wiki" href="/wiki" target="_blank">Wiki do jogo</a>
  <a id="mesma" href="https://discord.com/invite/teste">Discord na mesma aba</a>
  <a id="ir" href="/ir">Link que passa pelo jogo</a>
  <a id="interno" href="/mapa">Página do jogo</a>
  <a id="entrar2" href="/api/auth/start">Entrar na mesma aba</a>
  <button id="vazia" onclick="const w = window.open('', '_blank'); setTimeout(() => { w.location.href = '${VOTO}/comunidade'; }, 700)">Comunidade</button>
  <button id="vazialogin" onclick="const w = window.open('about:blank', 'tw', 'width=540,height=600'); setTimeout(() => { w.location.href = '${LOGIN}'; }, 500)">Ligar conta</button>
  <button id="login" onclick="window.open('${LOGIN}', '', 'width=400,height=400')">Entrar</button>`;

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const vistas = [];
  const srv = http.createServer((q, r) => {
    r.setHeader('Content-Type', 'text/html; charset=utf-8');
    if (q.headers.host.startsWith('voto.') && q.url.startsWith('/votar')) {
      vistas.push({ url: q.url, logado: /conta=ok/.test(q.headers.cookie || '') });
      r.setHeader('Set-Cookie', 'conta=ok; HttpOnly; Path=/; Max-Age=999999');
      r.end('<!doctype html><title>Teste automatico</title><h2 style="font-family:sans-serif">Teste automático do Grindeck: esta janela fecha sozinha.</h2>');
    } else if (q.url === '/ir' || q.url === '/api/auth/start') { r.writeHead(302, { Location: q.url === '/ir' ? `${VOTO}/evento` : LOGIN }); r.end();
    } else if (q.url.startsWith('/oauth2/authorize')) { r.writeHead(302, { Location: `${CONTA}/tela-de-senha` }); r.end();
    } else r.end(q.url === '/' ? PAG : `<!doctype html><title>${q.url}</title>pagina`);
  }).listen(47823, '127.0.0.1');
  const guest = (id) => webContents.getAllWebContents().find((w) => !w.isDestroyed() && w.getType() === 'webview' && w.session === session.fromPartition(`persist:painel-${id}`));
  // Clique de verdade (não um .click() de script), no meio do botão.
  const clicar = async (id, alvo) => {
    const g = guest(id);
    const [x, y] = await g.executeJavaScript(`(() => { const b = document.getElementById('${alvo}').getBoundingClientRect(); return [Math.round(b.x + 60), Math.round(b.y + 12)]; })()`);
    for (const type of ['mouseDown', 'mouseUp']) g.sendInputEvent({ type, x, y, button: 'left', clickCount: 1 });
  };
  const outras = () => BrowserWindow.getAllWindows().filter((w) => w !== win && !w.isDestroyed());
  const fechar = () => outras().forEach((w) => w.destroy());
  const pedidos = [];
  try {
    await sleep(3000);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); window.ditos = []; const t0 = toast; toast = (t) => { ditos.push(t); t0(t); }; true`); await sleep(1500);
    const l = fora._teste.ehLogin;
    check('Janelas de login e de carteira ficam no Grindeck', ['https://waypoint.roninchain.com/client/1/wallet/send', 'https://phantom.app/ul/v1/connect', 'https://connect.phantom.app/login?x=1', 'https://accounts.google.com/gsi/select?x=1', 'https://discord.com/oauth2/authorize?client_id=1', 'https://id.twitch.tv/oauth2/authorize', 'https://www.facebook.com/v19.0/dialog/oauth?x=1', 'https://steamcommunity.com/openid/login', 'https://x.com/i/oauth2/authorize'].every(l));
    const ent = fora._teste.entradaDoJogo;
    check('Vincular a Twitch pelo jogo (Huntera) fica no Grindeck; wiki e termos não', ['/api/twitch/link?lang=pt', '/auth/discord', '/login'].every((x) => ent(JOGO + x)) && ['/wiki', '/termos', '/links', '/link/guia'].every((x) => !ent(JOGO + x)));
    check('Votação, Discord, YouTube e loja não são login', !['https://idlehub.io/jogo/pokeidle-io?votar=1#votar', 'https://discord.gg/pokeidle', 'https://www.youtube.com/watch?v=1', 'https://topidle.com/jogo/x', 'https://phantom.app.golpe.com/', 'https://phantom.com/download', 'https://marketplace.roninchain.com/', 'https://idlerank.com/', 'https://www.mercadopago.com.br/checkout/v1/redirect?pref_id=1'].some(l));

    fora._teste.abrir((p, url) => { pedidos.push(`${p.name} ${url}`); return { ok: true, browser: 'Navegador' }; });
    await guest('k1').executeJavaScript(`window.open('${VOTO}/propaganda'); 1`); await sleep(700);
    check('Sem clique da pessoa: não abre o navegador (vale a trava, como antes)', pedidos.length === 0 && outras().length === 0 && /Site bloqueado/.test(await ui(`(document.getElementById('trava-avisos') || {}).innerText || ''`)));
    const avisosAntes = await ui(`document.querySelectorAll('#trava-avisos .trava-aviso').length`);
    await clicar('k1', 'voto'); await sleep(900);
    check('Clicou no link de votação: abre no navegador, na conta certa e com o link inteiro', pedidos.join() === `Conta 1 ${VOTO}/votar?nick=Teste` && outras().length === 0, pedidos.join());
    check('Avisa onde abriu', /voto\.localhost aberto no Navegador, no perfil de Conta 1/.test(await ui('ditos.join()')));
    fs.writeFileSync(path.join(process.env.MULTIIDLE_DATA, '..', 'aviso.png'), (await win.capturePage()).toPNG());
    await clicar('k2', 'voto'); await clicar('k2', 'voto'); await sleep(900);
    check('Outra conta usa o perfil dela, e clique duplo abre uma vez só', pedidos.length === 2 && pedidos[1].startsWith('Conta 2 '), pedidos.length);
    await clicar('k1', 'tarde'); await sleep(2400);
    check('Jogo que demora um pouco para abrir o link também funciona', pedidos.length === 3 && pedidos[2].endsWith('/pagar'));
    await clicar('k1', 'dentro'); await sleep(1200);
    check('Janela com tamanho, do próprio jogo, continua no Grindeck', pedidos.length === 3 && outras().length === 1); fechar();
    await clicar('k1', 'login'); await sleep(1200);
    check('Janela de login não vai para o navegador', pedidos.length === 3 && outras().length === 1, outras().map((w) => w.webContents.getURL()).join()); fechar();
    const vai = async (alvo, espera) => { const n = pedidos.length; await clicar('k1', alvo); await sleep(espera || 1200); return pedidos.length === n + 1 ? pedidos[n].split(' ').pop() : `${pedidos.length - n} pedidos`; };
    const noJogo = () => guest('k1').getURL() === `${JOGO}/`;
    let u = await vai('wiki'); check('Link do próprio jogo que abre outra janela (wiki) vai para o navegador', u === `${JOGO}/wiki` && outras().length === 0, u);
    u = await vai('mesma'); check('Link que abriria na mesma aba (Discord) vai para o navegador e o jogo fica', u === 'https://discord.com/invite/teste' && noJogo(), u);
    u = await vai('ir'); check('Link que passa por uma página do jogo antes também vai', u === `${VOTO}/evento` && noJogo(), u);
    u = await vai('vazia', 2500); check('Jogo que abre janela vazia e depois põe o endereço: vai para o navegador e a janela some', u === `${VOTO}/comunidade` && outras().length === 0, `${u}, janelas ${outras().length}`);
    u = await vai('vazialogin', 2500); check('Janela vazia que vira login aparece no Grindeck', u === '0 pedidos' && outras().length === 1 && outras()[0].isVisible() && /tela-de-senha/.test(outras()[0].webContents.getURL()), outras().map((w) => w.webContents.getURL()).join()); fechar();
    u = await vai('entrar2', 1800); check('Login na mesma aba segue no painel até o fim', u === '0 pedidos' && guest('k1').getURL() === `${CONTA}/tela-de-senha`, guest('k1').getURL());
    await guest('k1').loadURL(`${JOGO}/`); await sleep(600);
    u = await vai('interno'); check('Navegar dentro do jogo continua no painel', u === '0 pedidos' && guest('k1').getURL() === `${JOGO}/mapa`, guest('k1').getURL());
    await guest('k1').loadURL(`${JOGO}/`); await sleep(600);
    check('Nenhum aviso de "Site bloqueado" nesses cliques', await ui(`document.querySelectorAll('#trava-avisos .trava-aviso').length`) === avisosAntes);
    await sleep(500);
    check('O jogo continua aberto no painel', guest('k1').getURL() === `${JOGO}/` && guest('k2').getURL() === `${JOGO}/`);
    fora._teste.abrir(() => ({ ok: false })); await sleep(2100);
    await clicar('k1', 'voto'); await sleep(900);
    const antesSem = pedidos.length; check('Sem navegador no PC: segue como antes', outras().length === 0 && pedidos.length === antesSem);

  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
