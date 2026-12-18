'use strict';
// Trava de navegação dos painéis. Um "jogo" falso em http://127.0.0.1:47990 e um
// "site estranho" em http://localhost:47990 (outro endereço). Sem acessar os jogos.
const fs = require('fs');
const path = require('path');
const http = require('http');
const { webContents, BrowserWindow, session } = require('electron');
const nav = require('../src/navtrava');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const JOGO = 'http://127.0.0.1:47990';
const FORA = 'http://localhost:47990';

module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const erros = [];
  win.webContents.on('console-message', (e) => {
    if ((e.level === 'error' || e.level === 3) && /SyntaxError|ReferenceError|TypeError|Uncaught|already been declared|is not defined/.test(e.message)) erros.push(`${e.message} @${path.basename(e.sourceId || '')}:${e.lineNumber}`);
  });
  const srv = http.createServer((req, res) => {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(`<!doctype html><title>${req.url}</title><body>pagina ${req.url}</body>`);
  });
  try {
    await new Promise((r) => srv.listen(47990, '127.0.0.1', r));
    // Regras (sem abrir nada)
    const p0 = { gameId: 'pokeafk', url: 'https://pokeafk.io/' };
    const regra = (u) => nav._teste.permitido(p0, u);
    ok(regra('https://pokeafk.io/jogar') && regra('https://www.pokeafk.io/'), 'Site do jogo liberado (com subdomínio)');
    ok(regra('https://accounts.google.com/o/oauth2') && regra('https://discord.com/oauth2/authorize'), 'Login Google e Discord liberados');
    ok(regra('https://www.twitch.tv/x') && regra('https://id.twitch.tv/') && regra('https://kick.com/x'), 'Twitch e Kick liberadas (lives)');
    ok(!regra('https://pokeafk.io.golpe.com/') && !regra('https://golpe-pokeafk.io/'), 'Domínio parecido (golpe) é bloqueado');
    ok(!regra('https://exemplo.com/') && !regra('file:///C:/Windows/win.ini') && !regra('javascript:alert(1)') && !regra('data:text/html,oi'), 'Outros sites e links que não são de site são bloqueados');
    ok(regra('about:blank'), 'about:blank liberado');
    const db = nav._teste.dominioBase;
    ok(db('play.tibidle.com') === 'tibidle.com' && db('idlepokemoon.com.br') === 'idlepokemoon.com.br' && db('a.b.huntera.com.br') === 'huntera.com.br' && db('grandline.idleverse.online') === 'idleverse.online', 'Domínio base dos jogos');

    // Painel de verdade
    await sleep(2500);
    await ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
    const part = session.fromPartition('persist:painel-tpokeafk');
    const guest = () => webContents.getAllWebContents().find((w) => !w.isDestroyed() && w.getType() === 'webview' && w.session === part);
    const g = guest();
    ok(!!g, 'Painel de teste aberto');
    const ir = async (url) => { await g.executeJavaScript(`location.href = ${JSON.stringify(url)}; true`).catch(() => {}); await sleep(1500); return g.getURL(); };
    await g.loadURL(`${JOGO}/jogo.html`).catch(() => {});
    await sleep(800);
    ok(g.getURL() === `${JOGO}/jogo.html`, 'Painel abre o site do jogo', g.getURL());
    ok((await ir(`${JOGO}/pagina2.html`)) === `${JOGO}/pagina2.html`, 'Navegar dentro do jogo funciona');
    ok((await ir(`${FORA}/outro.html`)) === `${JOGO}/pagina2.html`, 'Site estranho é bloqueado (painel fica no jogo)');
    const aviso = await ui(`(document.getElementById('trava-avisos') || {}).innerText || ''`);
    ok(/Site bloqueado/.test(aviso) && /localhost/.test(aviso) && /Permitir este site/.test(aviso), 'Aparece o aviso com "Permitir este site"', aviso.replace(/\s+/g, ' ').slice(0, 90));
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'navtrava-aviso.png'), (await win.capturePage()).toPNG());
    ok((await ir('file:///C:/Windows/win.ini')) === `${JOGO}/pagina2.html`, 'Link para arquivo do PC (file:) é bloqueado');

    const janelas = () => BrowserWindow.getAllWindows().length;
    const antes = janelas();
    await g.executeJavaScript(`window.open(${JSON.stringify(`${FORA}/pop.html`)}); true`).catch(() => {});
    await sleep(1500);
    ok(janelas() === antes, 'Janela nova para site estranho é bloqueada');
    await g.executeJavaScript(`window.open(${JSON.stringify(`${JOGO}/pop.html`)}); true`).catch(() => {});
    await sleep(2000);
    const pop = BrowserWindow.getAllWindows().find((w) => w !== win && /pop\.html/.test(w.webContents.getURL()));
    ok(!!pop, 'Janela nova do próprio jogo abre (login etc.)');
    if (pop) {
      await pop.webContents.executeJavaScript(`location.href = ${JSON.stringify(`${FORA}/x.html`)}; true`).catch(() => {});
      await sleep(1500);
      ok(/127\.0\.0\.1:47990\/pop\.html/.test(pop.webContents.getURL()), 'Dentro da janela nova, site estranho também é bloqueado', pop.webContents.getURL());
      pop.destroy();
    }

    // Permitir: abre o site e fica lembrado só para o jogo.
    await ui(`for (const el of document.querySelectorAll('#trava-avisos .trava-aviso')) el.remove(); true`);
    await ir(`${FORA}/outro.html`);
    await ui(`document.querySelector('#trava-avisos [data-a="ok"]').click(); true`);
    await sleep(1800);
    ok(g.getURL() === `${FORA}/outro.html`, '"Permitir este site" abre o site', g.getURL());
    const salvo = JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'navegacao.json'), 'utf8'));
    ok(JSON.stringify(salvo.permitidos) === '{"pokeafk":["localhost"]}', 'Fica salvo só para o PokeAFK', JSON.stringify(salvo.permitidos));
    await g.loadURL(`${JOGO}/jogo.html`).catch(() => {}); await sleep(600);
    ok((await ir(`${FORA}/de-novo.html`)) === `${FORA}/de-novo.html`, 'Depois de permitido, abre direto');
    ok(!nav._teste.permitido({ gameId: 'pokeidle', url: 'https://pokeidle.io/' }, `${FORA}/x`), 'Outro jogo continua bloqueado para esse site');

    await ui(`document.getElementById('btn-settings').click(); true`); await sleep(400);
    await ui(`document.querySelector('.cfg-tab[data-sec="seguranca"]').click(); true`); await sleep(600);
    ok(/localhost/.test(await ui(`document.getElementById('trava-lista').innerText`)), 'Configurações > Segurança lista o site liberado');
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'navtrava-seguranca.png'), (await win.capturePage()).toPNG());
    await ui(`document.querySelector('#trava-lista button').click(); true`); await sleep(600);
    ok(/Nenhum site/.test(await ui(`document.getElementById('trava-lista').innerText`)), 'Remover tira da lista');
    await g.loadURL(`${JOGO}/jogo.html`).catch(() => {}); await sleep(600);
    ok((await ir(`${FORA}/outro.html`)) === `${JOGO}/jogo.html`, 'Removido, volta a bloquear');

    ok(!erros.length, 'Sem erro de script', erros.slice(0, 3).join(' / '));
  } catch (e) {
    ok(false, 'Erro no teste', e.stack);
  }
  try { srv.close(); } catch { /* fechado */ }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
