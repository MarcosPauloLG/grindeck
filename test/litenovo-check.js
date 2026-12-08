'use strict';
// Cartão de resumo novo (Pokemoon e Tibidle) com dados de exemplo.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
const MOON = { ok: true, trainer: 'Ash', trainerLevel: 412, xpPct: 42, xp: 19882617719, xpNext: 19978571917, gold: 52345000, catches: 18234,
  pokemon: 'Charizard', rarity: 'Lendário', stars: 4, boost: 25, boostMax: 100, hp: 8200, maxHp: 12000, dps: 45210, shiny: true,
  hunt: 'Vulcão Cinzento', secs: 2950, xpHour: 267895000, kills: 7524, shinies: 2, goldHour: 12065000, fainted: false,
  loot: [{ name: 'Cinza Morna', key: 'cinza morna', count: 117093, gold: 4098255 }, { name: 'Carvao Rubro', key: 'carvao rubro', count: 46594, gold: 2795640 },
    { name: 'Brasa Eterna', key: 'brasa eterna', count: 8729, gold: 2269540 }, { name: 'Reliquia Primordial', key: 'reliquia primordial', count: 15, gold: 135000 },
    { name: 'Po Estelar', key: 'po estelar', count: 103, gold: 92700 }, { name: 'Fire Gem', key: 'fire gem', count: 12, gold: 36000 }, { name: 'Chave De Boss', key: 'chave de boss', count: 1, gold: 0 }],
  lootGold: 9886999, buffs: { mult: 1.5648, outfit: 134, guild: 25 } };
const TIB = { ok: true, nivel: '142', ouro: '1.312.400', falta: 'Faltam 1.245.000 de EXP', xpH: '1.204.000', rawH: '802.000', lucroH: '45.300', lucro: '98.120', sessao: '2h 14m', boost: 'Boost de EXP 50% (1h 20m)', hunt: 'Dragon Lair', analyzer: true };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  try {
    await sleep(5000);
    await ui(`(() => {
      const m = views.get('a1'); const t = views.get('a3');
      const bm = summaryEl(m); bm.hidden = false; m.el.classList.add('gs-on'); paintSummary(bm, ${JSON.stringify(MOON)});
      const bt = tibSummaryEl(t); bt.hidden = false; t.el.classList.add('gs-on'); paintTib(bt, ${JSON.stringify(TIB)});
      return true; })()`);
    await sleep(500);
    const moon = await ui(`views.get('a1').el.querySelector('.game-summary').textContent.replace(/\s+/g, ' ')`);
    check('Drops com ícone e quantidade', /Cinza Morna/.test(moon) && /×117,1 mil/.test(moon));
    check('Ícones dos drops', await ui(`[...views.get('a1').el.querySelectorAll('.gs-drop-ico')].map((e) => e.textContent).join('')`) === '🔥🔥🔥🏺✨💎🔑');
    const falta = await ui(`views.get('a1').el.querySelector('.gs-xp-falta').textContent`);
    check('XP atual e falta pro nível', /Faltam 95,9[0-9] mi XP · próximo nível em ~0h 21m/.test(falta), falta);
    const buffs = await ui(`[...views.get('a1').el.querySelectorAll('.gs-buff')].map((e) => e.textContent).join(' | ')`);
    check('Buffs de XP', buffs === '🚀 Boost de XP ×1,56 | 👕 Roupa +134% XP | 🏰 Guilda +25% XP', buffs);
    check('XP/h', /267,9 mi\/h/.test(moon));
    const tib = await ui(`views.get('a3').el.querySelector('.game-summary').textContent.replace(/\s+/g, ' ')`);
    const tb = await ui(`views.get('a3').el.querySelector('.gs-buff').textContent + ' | ' + views.get('a3').el.querySelector('[data-k="falta"]').textContent`);
    check('Tibidle com boost e falta', tb === '🚀 Boost de EXP 50% (1h 20m) | Faltam 1.245.000 de EXP', tb);
    fs.writeFileSync(path.join(out, 'lite-2contas.png'), (await win.capturePage()).toPNG());
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
