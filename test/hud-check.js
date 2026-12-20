'use strict';
// Mini-HUD: abre, mostra as contas com números, clicar abre a conta, fecha e lembra.
const fs = require('fs');
const path = require('path');
const { BrowserWindow } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const acharHud = () => BrowserWindow.getAllWindows().find((w) => w !== win && /Mini-HUD/.test(w.getTitle()));
  try {
    await sleep(5000);
    await ui(`(() => {
      const idle = views.get('a1'); idle.ready = true; idle.resumo = { kind: 'pokeidle', t: Date.now(), d: { ok: true, nick: 'main', estado: 'caçando', ms: 2 * 3600000, xpT: 283600000, xpP: 500000, gold: 3280000, abates: 1986, capturas: 33, shVistos: 1, shinies: 0, drops: [] } };
      const moon = views.get('a3'); moon.ready = true; moon.resumo = { kind: 'pokemoon', t: Date.now(), d: { ok: true, trainer: 'Ash', trainerLevel: 87, xpPct: 42, hunt: 'Rota 12', xpHour: 2310000, goldHour: 8400, gold: 2350000, shinies: 1, kills: 3410, secs: 5400, loot: [] } };
      const afk = views.get('a4'); afk.ready = true; afk.resumo = { kind: 'pokeafk', t: Date.now(), d: { ok: true, hunting: true, place: 'Floresta', clock: '3:12:05',
        tiles: [{ l: 'XP do treinador', v: '48,2 mil/h', s: '' }, { l: 'XP do Pokémon', v: '8 mil/h', s: '' }, { l: '₽ (saldo)', v: '₽12.900/h', s: '' }, { l: 'Abates', v: '320/h', s: '842 na sessão' }, { l: 'Capturas', v: '17/h', s: '' }], rows: [], caps: [] } };
      views.get('a2').overlay = 'crash';
      lerResumoJogo = async (v) => v.resumo || null; // não lê o jogo de verdade no teste
      return true; })()`);
    check('Começa fechado', !acharHud() && await ui(`!document.getElementById('game-hud').classList.contains('active')`));
    await ui(`document.getElementById('game-hud').click(); true`);
    await sleep(2500);
    let h = acharHud();
    check('Botão abre a janelinha', !!h);
    check('Fica sempre por cima e fora da barra de tarefas', h && h.isAlwaysOnTop());
    check('Botão marcado como ligado', await ui(`document.getElementById('game-hud').classList.contains('active')`));
    const hj = (js) => h.webContents.executeJavaScript(js, true);
    const info = await hj(`({ n: document.querySelectorAll('.conta').length, crash: document.querySelectorAll('.conta.crash').length, nums: document.querySelectorAll('.conta .nums').length, tit: document.getElementById('resumo').textContent, txt: document.getElementById('lista').innerText })`);
    check('Mostra as 4 contas', info.n === 4, JSON.stringify(info.n));
    check('Contas com números mostram XP/h e lucro', info.nums === 3 && /XP\/h/.test(info.txt), info.txt.replace(/\n/g, ' | ').slice(0, 200));
    check('Conta travada marcada', info.crash === 1 && /1 travada/.test(info.tit), info.tit);
    check('Nada sai da janelinha', await hj(`[...document.querySelectorAll('.conta')].every((c) => c.scrollWidth <= c.clientWidth + 1)`));
    fs.writeFileSync(path.join(out, 'mini-hud.png'), (await h.webContents.capturePage()).toPNG());
    // Clicar numa conta abre ela no app
    win.hide();
    await hj(`document.querySelector('.conta[data-id="a3"]').click(); true`);
    await sleep(1200);
    check('Clicar na conta mostra o app nessa conta', win.isVisible() && await ui(`cfg.inicio === false && cfg.selectedGame === 'pokemoon'`), await ui(`cfg.selectedGame`));
    // Fechar pelo ✕ e lembrar
    h.setBounds({ x: 200, y: 150, width: 300, height: 260 });
    await sleep(900);
    await hj(`document.getElementById('fechar').click(); true`);
    await sleep(1200);
    check('✕ fecha e desmarca o botão', !acharHud() && await ui(`!document.getElementById('game-hud').classList.contains('active')`));
    const cfgDisk = () => JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'config.json'), 'utf8'));
    await sleep(800);
    const c = cfgDisk().hud || {};
    check('Guarda posição e que está fechado', c.aberto === false && c.x === 200 && c.width === 300, JSON.stringify(c));
    await ui(`document.getElementById('game-hud').click(); true`);
    await sleep(2000);
    h = acharHud();
    const b = h && h.getBounds();
    check('Reabre no mesmo lugar', b && b.x === 200 && b.y === 150, JSON.stringify(b));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
