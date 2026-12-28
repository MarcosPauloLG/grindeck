'use strict';

// Prioridade dos bônus e banco de horas, com o tempo simulado (mexe nos
// relógios do banco). Também confere o seletor de modo por jogo e tira prints.
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push(!!ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

module.exports = async function bonusCheck({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  try {
    win.show();
    await sleep(5000);
    // Contas: a1 = PokeAFK, b2 = PokeIdle (ver run da config no .ps1)
    const H = 3600 * 1000;
    const setRem = (id, key, hours) => ui(`(() => { const p = cfg.panels.find((x) => x.id === '${id}'); const pool = poolOf(p, '${key}', 3);
      ${JSON.stringify(hours)}.forEach((h, i) => { if (h != null) pool.until[i] = Date.now() + h * ${H} + (h ? 800 : 0); }); return true; })()`);
    const pick = (id, site) => ui(`(() => { const c = chooseBonus(cfg.panels.find((x) => x.id === '${id}'), '${site}'); return c && c.titles.length ? shortBonus(c.titles[0]) : (c ? 'nenhum: ' + c.why : 'sem prioridade'); })()`);

    check('PokeAFK começa com XP → Drop → Captura', await ui(`JSON.stringify(sanitizePrio(gameById('pokeafk').bonusPrio, gameById('pokeafk')).twitch)`) === JSON.stringify(['pokeAFK +10% XP · 1h', 'pokeAFK +10% Drop · 1h', 'pokeAFK +10% Captura · 1h']));
    check('PokeAFK soma Twitch e Kick juntas; PokeIdle separado', await ui(`sanitizePrio(gameById('pokeafk').bonusPrio, gameById('pokeafk')).shared && !sanitizePrio(gameById('pokeidle').bonusPrio, gameById('pokeidle')).shared`));

    check('Sem horas: resgata XP', await pick('a1', 'twitch') === 'XP');
    // Resgatou 1h de XP pela Twitch: a Kick vê no mesmo banco (PokeAFK)
    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'a1'), 'twitch', 'pokeAFK +10% XP · 1h'); true`);
    const rem1 = await ui(`Math.round(poolStatus(cfg.panels.find((x) => x.id === 'a1'), sanitizePrio(gameById('pokeafk').bonusPrio, gameById('pokeafk')), 'kick').rem[0] / 60000)`);
    check('Resgate soma 1h (e a Kick vê no PokeAFK)', rem1 >= 59 && rem1 <= 60, `${rem1} min`);
    await setRem('a1', 'all', [23.5, 5, 5]);
    check('XP em 23h30: continua XP', await pick('a1', 'kick') === 'XP');
    await setRem('a1', 'all', [24, 5, 5]);
    check('XP bateu 24h: passa para Drop', await pick('a1', 'twitch') === 'Drop');
    await setRem('a1', 'all', [13, 5, 5]);
    check('XP descendo (13h): continua Drop', await pick('a1', 'twitch') === 'Drop');
    await setRem('a1', 'all', [13, 11.5, 5]);
    check('Drop em 11h30: continua Drop', await pick('a1', 'twitch') === 'Drop');
    await setRem('a1', 'all', [13, 12, 5]);
    check('Drop bateu 12h: passa para Captura', await pick('a1', 'twitch') === 'Captura');
    await setRem('a1', 'all', [11.9, 12, 5]);
    check('XP caiu abaixo de 12h: volta para XP', await pick('a1', 'twitch') === 'XP');
    await setRem('a1', 'all', [24, 11, 12]);
    check('XP cheio de novo e Drop desceu para 11h: volta para Drop', await pick('a1', 'twitch') === 'Drop');
    await setRem('a1', 'all', [20, 12, 11.9]);
    check('XP descendo, Drop em 12h, Captura em 11h54: Captura', await pick('a1', 'twitch') === 'Captura');
    await setRem('a1', 'all', [20, 12, 12]);
    check('Todos cheios: continua no XP', await pick('a1', 'twitch') === 'XP', await pick('a1', 'twitch'));
    await setRem('a1', 'all', [5, 0.5, 8]);
    check('Emergência: Drop com 30 min passa na frente do XP', await pick('a1', 'twitch') === 'Drop', await pick('a1', 'twitch'));
    await setRem('a1', 'all', [30, 12, 0.9]);
    check('Emergência: Captura com 54 min passa na frente mesmo com o resto cheio', await pick('a1', 'twitch') === 'Captura');
    await setRem('a1', 'all', [0, 0, 0]);
    check('Tudo zerado: começa pelo XP', await pick('a1', 'twitch') === 'XP');
    await setRem('a1', 'all', [1, 0, 0]);
    check('XP com 1h e Drop zerado: liga o Drop', await pick('a1', 'twitch') === 'Drop');
    await setRem('a1', 'all', [47.5, 12, 12]);
    check('PokeAFK: XP em 47h30 (não cabe 1h, máximo 48h) → o de menos horas', await pick('a1', 'twitch') === 'Drop', await pick('a1', 'twitch'));
    await setRem('a1', 'all', [47.5, 47.5, 47.5]);
    check('PokeAFK: tudo perto de 48h → guarda os pontos', /nenhum/.test(await pick('a1', 'twitch')), await pick('a1', 'twitch'));
    await setRem('b2', 'twitch', [60, 12, 12]);
    check('PokeIdle: tudo cheio com XP em 60h → continua no XP (sem limite no jogo)', await pick('b2', 'twitch') === 'XP', await pick('b2', 'twitch'));
    await setRem('b2', 'twitch', [0, 0, 0]);

    // PokeIdle: Twitch e Kick com horas separadas
    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'b2'), 'twitch', 'Bônus +15% XP PokeIdle'); true`);
    await setRem('b2', 'twitch', [24]);
    check('PokeIdle: XP cheio na Twitch não muda a Kick', await pick('b2', 'twitch') !== 'XP' && await pick('b2', 'kick') === 'XP', `${await pick('b2', 'twitch')} / ${await pick('b2', 'kick')}`);

    // Canal sem o bônus de 1h: pega o mesmo bônus na menor duração (3h) e soma 3h.
    const escolhe = (cards, titles) => ui(`(() => { const f = pickReward(${JSON.stringify(cards)}.map((name) => ({ name })), ${JSON.stringify(titles)}); return f ? f.c.name : null; })()`);
    const PI = ['Bônus +15% XP PokeIdle', 'Bônus de +15% Capture Boost', 'Bônus de +15% Shiny Boost'];
    check('Canal com o de 1h: continua no de 1h', await escolhe(['Bônus +15% XP PokeIdle (3h)', 'Bônus +15% XP PokeIdle'], PI) === 'Bônus +15% XP PokeIdle');
    check('Canal sem o de 1h: pega o de 3h do mesmo bônus', await escolhe(['Bônus +15% XP PokeIdle (5h)', 'Bônus +15% XP PokeIdle (3h)', 'Bônus de +15% Capture Boost'], PI) === 'Bônus +15% XP PokeIdle (3h)');
    check('Vale para os 3 bônus (Shiny de 3h)', await escolhe(['Bônus de +15% Shiny Boost (3h)'], PI.slice(2)) === 'Bônus de +15% Shiny Boost (3h)');
    check('PokeAFK sem o de 1h: pega o de 3h', await escolhe(['pokeAFK +10% XP · 6h', 'pokeAFK +10% XP · 3h'], ['pokeAFK +10% XP · 1h']) === 'pokeAFK +10% XP · 3h');
    await setRem('b2', 'twitch', [0, 0, 0]);
    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'b2'), 'twitch', 'Bônus +15% XP PokeIdle', 'Bônus +15% XP PokeIdle (3h)'); true`);
    const h3 = await ui(`(() => { const p = cfg.panels.find((x) => x.id === 'b2'); return Math.round(((p.bonusBank.twitch.until[0] || 0) - Date.now()) / 60000); })()`);
    check('Resgatou o de 3h: soma 3h no banco', h3 >= 179 && h3 <= 180, `${h3} min`);

    // Tela: banco de horas na camada "Mostrar lives"
    await setRem('a1', 'all', [18.4, 6.2, 0]);
    console.log('showLives: ' + await ui(`(() => { try { showLivesFor('a1'); return 'ok'; } catch (e) { return e.stack; } })()`));
    await sleep(800);
    const bank = await ui(`document.getElementById('lives-bank').innerText.replace(/\\s+/g, ' ')`);
    check('Mostrar lives mostra as horas de cada bônus', /Twitch \+ Kick/.test(bank) && /18h2\d/.test(bank) && /Drop/.test(bank), bank);
    fs.writeFileSync(path.join(out, 'bonus-bank.png'), (await win.capturePage()).toPNG());
    await ui(`hideLives(); true`);

    // Configuração: ordem dos bônus no diálogo de Lives
    await ui(`selectGame('pokeafk'); openLivesConfig('pokeafk'); true`);
    await sleep(800);
    const ord = await ui(`[...document.querySelectorAll('#prio-twitch select')].map((s) => s.value).join(' > ')`);
    check('Configuração mostra a ordem', /XP.*Drop.*Captura/.test(ord), ord);
    fs.writeFileSync(path.join(out, 'bonus-config.png'), (await win.capturePage()).toPNG());
    // Troca a ordem: Drop primeiro, salva e confere
    await ui(`(() => { const s = document.querySelectorAll('#prio-twitch select'); s[0].value = 'pokeAFK +10% Drop · 1h'; s[1].value = 'pokeAFK +10% XP · 1h'; document.getElementById('form-lives').requestSubmit(); return true; })()`);
    await sleep(500);
    check('Salvar troca a ordem', await ui(`gameById('pokeafk').bonusPrio.twitch[0]`) === 'pokeAFK +10% Drop · 1h');

    // Seletor de modo: só o jogo selecionado
    await ui(`(() => { const s = document.getElementById('mode-select'); s.value = 'eco'; s.dispatchEvent(new Event('change')); return true; })()`);
    await sleep(500);
    const modes = await ui(`cfg.panels.map((p) => p.gameId + '=' + p.cpu).join(',')`);
    check('Modo Eco com PokeAFK selecionado muda só o PokeAFK', /pokeafk=eco/.test(modes) && /pokeidle=normal/.test(modes), modes);
    await ui(`selectGame('all'); true`);
    await sleep(300);
    check('Em Todas as contas o seletor mostra Misto', await ui(`document.getElementById('mode-select').value`) === 'mixed');
    await ui(`(() => { const s = document.getElementById('mode-select'); s.value = 'normal'; s.dispatchEvent(new Event('change')); return true; })()`);
    await sleep(300);
    check('Em Todas as contas muda todas', await ui(`cfg.panels.every((p) => p.cpu === 'normal')`));
  } catch (e) {
    check('Erro inesperado', false, e.stack);
  } finally {
    console.log(`RESULTADO: ${results.filter(Boolean).length}/${results.length} passaram`);
    quit();
  }
};
