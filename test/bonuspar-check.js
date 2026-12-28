'use strict';
// PokeIdle: XP com 12h guardadas, depois Shiny e Captura ligados juntos.
// Roda o código real das lives (bonusbank.js + lives.js + livesjogo.js) com contas e canais falsos, sem internet.
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const H = 3600000;
const raiz = path.join(__dirname, '..', 'src', 'renderer');
function montar(cfg, premios = {}) {
  const c = {
    cfg, console, setTimeout, clearTimeout, setInterval: () => 0, Date,
    localStorage: { getItem: () => null, setItem() {} },
    $: () => null, save() {}, toast() {}, ICONS: {}, document: {},
    gameById: (id) => cfg.games.find((g) => g.id === id) || null,
    accountsOf: (id) => cfg.panels.filter((p) => p.gameId === id),
    api: { liteRewards: async (k) => premios[k.split('|')[2]] || [], livesLog() {} },
  };
  vm.createContext(c);
  const src = ['lives.js', 'bonusbank.js', 'livesjogo.js'].map((f) => fs.readFileSync(path.join(raiz, f), 'utf8').replace(/^'use strict';/, '')).join('\n');
  vm.runInContext(`${src}\nglobalThis.G = { chooseBonus, creditBonus, sanitizePrio, sanitizeBank, sanitizeLives, atualizarOrdemPadrao, mudarPrio, redeemDue, liveViews, poolOf, shortBonus, bonusListOf, bankRows };`, c);
  return c.G;
}
const XP = 'Bônus +15% XP PokeIdle'; const SH = 'Bônus de +15% Shiny Boost'; const CA = 'Bônus de +15% Capture Boost';
const COMUM = [{ name: XP, cost: 300, ok: true }, { name: CA, cost: 500, ok: true }, { name: SH, cost: 1000, ok: true }];

module.exports = { montar, XP, SH, CA, COMUM, H };
if (require.main !== module) return;

const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };

(async () => {
  const jogo = (prio) => ({ id: 'pokeidle', url: 'https://pokeidle.io/', livesGap: 10, bonusPrio: prio });
  const conta = (G, horas) => ({ id: 'c1', name: 'Teste', gameId: 'pokeidle', lives: G.sanitizeLives({ on: true }), bonusBank: horas ? { twitch: { until: horas.map((h) => Date.now() + h * H), full: [], jogo: 0 } } : {} });
  const cena = async (horas, lives, premios = {}) => {
    const cfg = { settings: {}, games: [jogo(undefined)], panels: [] };
    const G = montar(cfg, premios);
    cfg.games[0].bonusPrio = G.sanitizePrio(undefined, cfg.games[0]);
    const p = conta(G, horas); cfg.panels.push(p);
    const lvs = lives.map(([channel, balance]) => { const lv = { key: `c1|twitch|${channel}`, p, site: 'twitch', channel, balance, loggedIn: true, points: true, blockedUntil: 0, cost: 0, rewardsAt: 0, premios: null, espera: 0 }; G.liveViews.set(lv.key, lv); return lv; });
    for (const lv of lvs) await G.redeemDue(lv); // 1ª volta: cada live lê os preços do canal
    const r = [];
    for (const lv of lvs) { const vai = await G.redeemDue(lv); r.push(`${vai ? 'RESGATA' : 'espera'} ${lv.prioPick != null ? G.shortBonus(cfg.games[0].bonusPrio.twitch[lv.prioPick]) : '-'}`); }
    return { r, lvs, G, p, cfg };
  };
  const P = { a: COMUM, b: COMUM, soXp: COMUM.slice(0, 1), longo: [{ name: `${XP} (10h)`, cost: 3000, ok: true }, { name: `${CA} (3h)`, cost: 1500, ok: true }, { name: `${SH} (10h)`, cost: 10000, ok: true }], pausado: [COMUM[0], { ...COMUM[1], ok: false }, { ...COMUM[2], ok: false }], soCap: [COMUM[1]] };
  const ver = async (nome, horas, lives, quer) => { const x = await cena(horas, lives, P); check(nome, JSON.stringify(x.r) === JSON.stringify(quer), `${x.r.join(' / ')} | ${x.lvs[0].lastRedeemMsg || x.lvs[0].prioWhy}`); return x; };

  await ver('XP abaixo de 12h e saldo 300: resgata o XP de 300, não junta para o de 1000', [5, 0, 0], [['a', 300]], ['RESGATA XP']);
  await ver('XP zerado: XP na frente de tudo, mesmo com 1500 pontos', [0, 0, 0], [['a', 1500]], ['RESGATA XP']);
  await ver('XP garantido, 1000 pontos num canal só: espera para ligar os dois', [40, 0, 0], [['a', 1000]], ['espera Shiny']);
  await ver('XP garantido, 1500 pontos: resgata o Shiny', [40, 0, 0], [['a', 1500]], ['RESGATA Shiny']);
  await ver('1000 num canal e 500 no outro: o primeiro resgata o Shiny', [40, 0, 0], [['a', 1000], ['b', 500]], ['RESGATA Shiny', 'espera Shiny']);
  await ver('Shiny ligado: a Captura entra em seguida', [40, 0.83, 0], [['b', 500]], ['RESGATA Captura']);
  await ver('Captura já ligada: Shiny não espera', [40, 0, 0.8], [['a', 1000]], ['RESGATA Shiny']);
  await ver('Shiny e Captura com 12h: volta para o XP', [13, 12.5, 12.5], [['a', 300]], ['RESGATA XP']);
  await ver('Canal só com XP: usa os pontos dele no XP', [40, 0, 0], [['soXp', 300]], ['RESGATA XP']);
  await ver('Canal com Shiny de 10.000: não fica preso nele, pega a Captura de 3h', [40, 0, 0], [['longo', 1500]], ['RESGATA Captura']);
  await ver('Shiny e Captura pausados: usa no XP', [40, 0, 0], [['pausado', 300]], ['RESGATA XP']);
  await ver('Canal só com Captura guarda para o Shiny do outro canal', [40, 0, 0], [['soCap', 500], ['a', 400]], ['espera Captura', 'espera Shiny']);
  const gap = await cena([5, 0, 0], [['a', 600]], P); gap.p.lives.lastRedeem.twitch = Date.now() - 5 * 60000;
  check('Respeita o intervalo de 10 min entre resgates', (await gap.G.redeemDue(gap.lvs[0])) === false);
  const kick = await cena([40, 0, 0], [['a', 100]], P);
  check('Kick tem as horas dela: sem XP lá, vai de XP', kick.G.chooseBonus(kick.p, 'kick').pick === 0);

  // Ordem antiga guardada no config de quem já usa: troca uma vez, com as horas de cada bônus.
  const cfg = { settings: {}, games: [{ ...jogo(null) }, { id: 'pokeafk', url: 'https://pokeafk.io/' }], panels: [] };
  const G = montar(cfg);
  const velha = { on: true, shared: false, twitch: [XP, CA, SH], kick: [XP, CA, SH] };
  cfg.games[0].bonusPrio = G.sanitizePrio(velha, cfg.games[0]); cfg.games[1].bonusPrio = G.sanitizePrio(undefined, cfg.games[1]);
  const p = conta(G, [100, 2, 7]); cfg.panels.push(p);
  G.atualizarOrdemPadrao();
  const h = () => p.bonusBank.twitch.until.map((u) => Math.round((u - Date.now()) / H));
  check('Atualiza a ordem para XP > Shiny > Captura', cfg.games[0].bonusPrio.twitch.map(G.shortBonus).join() === 'XP,Shiny,Capture' || cfg.games[0].bonusPrio.twitch.map(G.shortBonus).join() === 'XP,Shiny,Captura', cfg.games[0].bonusPrio.twitch.map(G.shortBonus).join(' > '));
  check('As horas acompanham cada bônus na troca', h().join() === '100,7,2', h().join());
  G.atualizarOrdemPadrao();
  check('Troca só uma vez', h().join() === '100,7,2');
  G.mudarPrio(cfg.games[0], G.sanitizePrio({ ...velha, v: 2 }, cfg.games[0])); G.atualizarOrdemPadrao();
  check('Quem escolher a ordem antiga de propósito fica com ela', cfg.games[0].bonusPrio.twitch[1] === CA && h().join() === '100,2,7');
  const propria = { ...velha, twitch: [SH, XP, CA] };
  cfg.games[0].bonusPrio = G.sanitizePrio(propria, cfg.games[0]); G.atualizarOrdemPadrao();
  check('Ordem montada pela pessoa não muda', cfg.games[0].bonusPrio.twitch[0] === SH);
  check('PokeAFK continua XP > Drop > Captura', cfg.games[1].bonusPrio.twitch.map(G.shortBonus).join() === 'XP,Drop,Captura');
  console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
})();
