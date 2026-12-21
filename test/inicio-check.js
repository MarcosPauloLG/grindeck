'use strict';
// Início (versão experimental): resumo das contas, farming por jogo, opções das lives
// e a aba de objetivos ao lado das contas. Só contas falsas (endereços inválidos).
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const shot = async (n) => fs.writeFileSync(path.join(out, n), (await win.capturePage()).toPNG());
  try {
    await sleep(5000);
    check('Sem métrica de CPU/RAM no topo', await ui(`getComputedStyle(document.getElementById('metrics-total')).display === 'none'`));
    await ui(`document.getElementById('game-home').click(); true`);
    await sleep(800);
    check('Início abre', await ui(`!document.getElementById('inicio').hidden && document.body.classList.contains('inicio-on')`));
    // Dados de exemplo dos 4 jogos.
    await ui(`(() => {
      const moon = views.get('a1'); moon.ready = true; moon.resumo = { kind: 'pokemoon', t: Date.now(), d: { ok: true, trainer: 'Ash', trainerLevel: 87, xpPct: 42, hunt: 'Rota 12', xpHour: 1520000, goldHour: 84000, gold: 2350000, shinies: 4, kills: 15230, secs: 4000,
        loot: [{ name: 'Cinza Morna', count: 1200 }, { name: 'Fire Gem', count: 3 }] } };
      const tib = views.get('a3'); tib.ready = true; tib.resumo = { kind: 'tibidle', t: Date.now(), d: { ok: true, nivel: '142', hunt: 'Dragon Lair', xpH: '1.2kk', lucroH: '45k', ouro: '1.3kk', sessao: '2h 14m', boost: 'Boost de EXP 50%' } };
      const afk = views.get('a4'); afk.ready = true; afk.resumo = { kind: 'pokeafk', t: Date.now(), d: { ok: true, hunting: true, place: 'Rota 3', clock: '1:12:05',
        tiles: [{ l: 'XP do treinador', v: '12,5 mil/h', s: '15 mil na sessão' }, { l: 'XP do Pokémon', v: '8 mil/h', s: '' }, { l: '₽ (saldo)', v: '₽4.200/h', s: '' }, { l: 'Abates', v: '320/h', s: '384 na sessão' }, { l: 'Capturas', v: '12/h', s: '' }],
        rows: [], caps: [{ n: 'PIDGEY', lv: 'Nv. 12', shiny: false }, { n: 'RATTATA', lv: 'Nv. 9', shiny: true }] } };
      const idle = views.get('a2'); idle.ready = true; idle.resumo = { kind: 'pokeidle', t: Date.now(), d: { ok: true, nick: 'main', estado: 'caçando', ms: 2 * 3600000, xpT: 900000, xpP: 500000, gold: 120000, abates: 4000, capturas: 30, shVistos: 7, shinies: 1,
        drops: [{ nome: 'Peça de TM', n: 12, ico: 'https://pokeidle.io/assets/site/assets/items/tm_disk_piece.png' }, { nome: 'Fragmento de chave', n: 3, ico: null }] } };
      const p0 = cfg.panels[0], p1 = cfg.panels[1];
      liveViews.set('t1', { key: 't1', p: p0, site: 'twitch', channel: 'canal_teste', balance: 12450, loggedIn: true, el: document.createElement('div') });
      liveViews.set('k1', { key: 'k1', p: p0, site: 'kick', channel: 'kick_teste', balance: 3200, loggedIn: true, el: document.createElement('div') });
      liveViews.set('t2', { key: 't2', p: p1, site: 'twitch', channel: 'outro_canal', balance: 800, loggedIn: false, el: document.createElement('div') });
      ultimaMetrica = { total: { cpu: 23.4, memMB: 2150 }, byWc: {}, sys: { free: 6e9, total: 16e9, cores: 8 } };
      renderInicio(); return true; })()`);
    await sleep(600);
    const txt = (sel) => ui(`(document.querySelector('${sel}') || {}).textContent || ''`);
    check('Cartões sem lives da Twitch/Kick', await ui(`document.querySelectorAll('.ini-conta .ini-site, .ini-conta .ini-live').length`) === 0);
    check('Pokemoon: números, barra de XP e drops', /XP\/h/.test(await txt('.ini-conta[data-conta="a1"]')) && await ui(`!!document.querySelector('.ini-conta[data-conta="a1"] .ini-xp') && document.querySelectorAll('.ini-conta[data-conta="a1"] .ini-drop').length === 2`));
    const idle = await txt('.ini-conta[data-conta="a2"]');
    check('PokeIdle: XP/h e shinies', /XP\/h/.test(idle) && /450 mil/.test(idle) && /1 de 7/.test(idle), idle.replace(/\s+/g, ' ').slice(0, 160));
    check('PokeIdle: drop com ícone do jogo', await ui(`!!document.querySelector('.ini-conta[data-conta="a2"] .ini-drop img[src*="tm_disk_piece"]')`));
    const afk = await txt('.ini-conta[data-conta="a4"]');
    check('PokeAFK: relatório da sessão', /12,5 mil/.test(afk) && /Rota 3/.test(afk) && /RATTATA/.test(afk), afk.replace(/\s+/g, ' ').slice(0, 160));
    check('Nada sai do cartão (largura)', await ui(`[...document.querySelectorAll('.ini-conta')].every((c) => c.scrollWidth <= c.clientWidth + 1)`));
    check('Farming separado por jogo e conta', await ui(`document.querySelectorAll('.farm-jogo').length === 2 && document.querySelectorAll('.farm-conta').length === 2`));
    check('Opções das lives embaixo do Farming', await ui(`document.querySelectorAll('.ini-opc [data-lopc]').length === 5 && !!document.querySelector('.ini-farm + .ini-opc')`));
    await shot('inicio.png');
    // Opções: desligar e conferir que vale de verdade.
    await ui(`document.querySelector('[data-lopc="bonus"]').click(); true`);
    await sleep(300);
    check('Resgatar bônus desligado fica salvo', await ui(`cfg.settings.livesOpc.bonus === false && livesOpc().bonus === false`));
    check('Com bônus desligado, não resgata', (await ui(`redeemDue(liveViews.get('t1'))`)) === false);
    await ui(`document.querySelector('[data-lopc="bonus"]').click(); true`);
    await ui(`document.querySelector('[data-lopc="farm"]').click(); true`);
    await sleep(1500);
    check('Farmar pontos desligado fecha as lives', await ui(`liveViews.size`) === 0 && await ui(`cfg.settings.livesOpc.farm === false`));
    check('Modo leve fica fixo', await ui(`document.querySelector('[data-lopc="leve"]').disabled && document.querySelector('[data-lopc="leve"]').checked`));
    await ui(`document.querySelector('[data-lopc="farm"]').click(); true`);
    await sleep(500);
    check('Ligar de novo salva', await ui(`livesOpc().farm === true`));
    await shot('inicio2.png');
    // Aba de objetivos ao lado das contas do jogo.
    await ui(`document.querySelector('.ini-conta[data-conta="a1"]').click(); true`);
    await sleep(800);
    check('Clicar na conta sai do Início', await ui(`!cfg.inicio && cfg.selectedGame === 'pokemoon'`));
    check('Aba começa escondida', await ui(`document.getElementById('obj-painel').hidden`));
    const w0 = await ui(`document.getElementById('grid').clientWidth`);
    await ui(`document.getElementById('btn-obj').click(); true`);
    await sleep(400);
    const w1 = await ui(`document.getElementById('grid').clientWidth`);
    check('Botão Objetivos mostra a aba e encolhe as contas', await ui(`!document.getElementById('obj-painel').hidden`) && w1 < w0 && w0 - w1 < 300, `${w0} → ${w1}`);
    const tb = await ui(`(() => { const r = document.getElementById('btn-tray').getBoundingClientRect(); return [Math.round(r.right), window.innerWidth]; })()`);
    // Tela pequena (ex.: o Windows do GitHub, ~1024 px) não deixa a janela ter o tamanho do teste.
    check('Barra de cima cabe na tela', tb[1] < 1100 || tb[0] <= tb[1], tb[1] < 1100 ? `tela pequena (${tb[1]} px): não dá para medir` : tb.join(' ≤ '));
    for (const w of [1100, 1280]) {
      win.setSize(w, 800); await sleep(500);
      const t2 = await ui(`(() => { const r = document.getElementById('btn-tray').getBoundingClientRect(); return [Math.round(r.right), window.innerWidth]; })()`);
      check(`Barra cabe com ${w}px`, t2[0] <= t2[1], t2.join(' ≤ '));
    }
    win.setSize(1400, 900); await sleep(500);
    await ui(`objModo = 'obj'; renderObjPainel(); true`); // a aba abre em Ferramentas; os objetivos são a 2ª aba
    check('Tarefas padrão (com Votar)', /Votar no TopIdle/.test(await txt('#obj-painel')));
    await ui(`(() => { const i = document.querySelector('.oa-in'); i.value = 'Roleta grátis'; i.form.requestSubmit(); return true; })()`);
    await sleep(200);
    check('Adicionar tarefa', /Roleta grátis/.test(await txt('#obj-painel')));
    await ui(`document.querySelector('.oa-check').click(); true`);
    await sleep(200);
    check('Marcar tarefa como feita', await ui(`document.querySelectorAll('.oa-tarefa.feito').length === 1`) && /1\/3 feitos/.test(await txt('.oa-prog')));
    await ui(`document.querySelector('[data-oa-aba="semana"]').click(); true`);
    await sleep(200);
    check('Aba Semanais', /Conferir eventos da semana/.test(await txt('#obj-painel')) && /Virada semanal/.test(await txt('#obj-painel')));
    await ui(`document.querySelector('[data-oa-aba="dia"]').click(); true`);
    await sleep(300);
    await shot('objetivos.png');
    await ui(`selectGame('tibidle'); true`);
    await sleep(400);
    check('Cada jogo escolhe se mostra (Tibidle escondido)', await ui(`document.getElementById('obj-painel').hidden`));
    await ui(`selectGame('pokemoon'); true`);
    await sleep(400);
    check('Pokemoon continua com a aba', await ui(`!document.getElementById('obj-painel').hidden`));
    await ui(`document.getElementById('game-home').click(); true`);
    await sleep(400);
    check('No Início a aba some', await ui(`document.getElementById('obj-painel').hidden`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
