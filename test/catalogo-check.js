'use strict';
// PokeHunt e Farm Ricochet no catálogo: quem já tinha os dois adicionados à mão não vê
// repetido nem perde nada (contas, login, sites liberados, ícone, layout). Páginas locais.
const http = require('http');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end('<!doctype html><title>jogo</title><button>Entrar</button>'); }).listen(47815, '127.0.0.1');
  const disco = (f) => JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, f), 'utf8'));
  try {
    await sleep(4000);
    const g = JSON.parse(await ui(`JSON.stringify(cfg.games.filter((x) => /pokehunt|ricochet/.test(x.url)))`));
    check('Os dois viram os do catálogo, sem repetir', g.map((x) => `${x.id}=${x.name}`).join() === 'pokehunt=PokeHunt,farmricochet=Farm Ricochet', g.map((x) => `${x.id}=${x.name}`).join());
    check('Ícone, cor, votação e endereço da pessoa continuam', g[0].color === '#ef4444' && g[0].icon === 'https://127.0.0.1:1/favicon.svg' && g[0].voteUrl === 'https://pokehunt.com.br/votar' && g[1].url === 'https://farmricochet.com/', JSON.stringify(g.map((x) => [x.color, x.voteUrl, x.url])));
    const p = JSON.parse(await ui(`JSON.stringify(cfg.panels.map((x) => [x.name, x.gameId, x.partition, x.url]))`));
    check('Contas seguem com o mesmo login guardado', JSON.stringify(p) === '[["Principal","pokehunt","persist:painel-c1","http://127.0.0.1:47815/a"],["Outra","pokehunt","persist:painel-c2","http://127.0.0.1:47815/b"],["Fazenda","farmricochet","persist:painel-c3","http://127.0.0.1:47815/c"]]', JSON.stringify(p));
    const outro = await ui(`JSON.stringify([cfg.removedPanels.map((x) => x.gameId), Object.keys(cfg.layouts), cfg.selectedGame])`);
    check('Conta removida, layout e jogo aberto acompanham', outro === '[["pokehunt"],["farmricochet"],"farmricochet"]', outro);
    const nav = disco('navegacao.json').permitidos;
    check('Sites que a pessoa liberou continuam liberados', JSON.stringify(nav) === '{"pokehunt":["phantom.app"],"farmricochet":["roninchain.com"]}', JSON.stringify(nav));
    const salvo = disco('config.json');
    check('Fica gravado no disco', salvo.gamesSeeded.includes('pokehunt') && salvo.gamesSeeded.includes('farmricochet') && salvo.panels.every((x) => ['pokehunt', 'farmricochet'].includes(x.gameId)), salvo.gamesSeeded.join());

    const n = await ui(`cfg.panels.length`);
    const novo = await ui(`[createAccount('pokehunt'), createAccount('farmricochet')].map((x) => x === null).join()`);
    check('Limite de 1 conta em cada; quem já tinha 2 não perde nenhuma', novo === 'true,true' && await ui(`cfg.panels.length`) === n && n === 3, `${novo} ${n}`);
    const txt = await ui(`(() => { const t = []; const a = aviso; aviso = (k, x) => t.push(x); limiteDoJogo('farmricochet'); aviso = a; return t[0]; })()`).catch((e) => String(e));
    check('Aviso do limite no singular', txt === 'Na regra do Farm Ricochet só pode ter 1 conta. Para abrir outra, remova uma conta de Farm Ricochet.', txt);
    const trad = await ui(`[I18N_PADROES, I18N_PADROES_ES].map((l) => { const x = l.find(([re]) => re.test(${JSON.stringify(txt)})); return x ? x[1](x[0].exec(${JSON.stringify(txt)})) : ''; }).join(' | ')`);
    check('Aviso traduzido', /rules allow only 1 account/.test(trad) && /permiten solo 1 cuenta/.test(trad), trad);
    check('Eco reconhece os dois', await ui(`cfg.panels.map((x) => numerosDe(x)).join()`) === 'pokehunt,pokehunt,farmricochet');
    await ui(`document.getElementById('btn-settings').click(); document.querySelector('.cfg-tab[data-sec="indique"]').click(); true`); await sleep(700);
    check('Criar conta tem o link do PokeHunt', /PokeHunt.*pokehunt\.com\.br\/\?r=LoboMarz/.test(await ui(`document.getElementById('ref-lista').textContent`)));
    await ui(`document.querySelector('.cfg-sec[data-sec="indique"]').lastElementChild.scrollIntoView(); true`); await sleep(400);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'criar-conta.png'), (await win.capturePage()).toPNG());
    await ui(`document.getElementById('dlg-settings').close(); setCollapsed(false); selectGame('all'); true`); await sleep(700);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'catalogo.png'), (await win.capturePage()).toPNG());
  } catch (e) { check('Erro no teste', false, e.stack); } finally {
    srv.close(); console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit();
  }
};
