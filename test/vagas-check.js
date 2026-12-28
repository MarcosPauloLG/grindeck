'use strict';
// As 2 vagas da Twitch e as 2 da Kick (vagas.js) com o código real das lives, contas falsas e um relógio de mentira.
// O fim simula 10 dias de pontos, para provar que o XP do PokeIdle não desliga. Sem internet.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const H = 3600000;
const raiz = path.join(__dirname, '..', 'src', 'renderer');
let agora = Date.UTC(2027, 0, 1);
class Relogio extends Date { constructor(...a) { super(...(a.length ? a : [agora])); } static now() { return agora; } }

function montar(cfg) {
  const c = {
    cfg, console, setTimeout, clearTimeout, setInterval: () => 0, Date: Relogio,
    localStorage: { getItem: () => null, setItem() {} },
    $: () => null, save() {}, toast() {}, ICONS: {}, document: {},
    gameById: (id) => cfg.games.find((g) => g.id === id) || null,
    accountsOf: (id) => cfg.panels.filter((p) => p.gameId === id),
    api: { liteRewards: async () => [], livesLog() {} },
  };
  vm.createContext(c);
  const src = ['lives.js', 'bonusbank.js', 'livesjogo.js', 'vagas.js'].map((f) => fs.readFileSync(path.join(raiz, f), 'utf8').replace(/^'use strict';/, '')).join('\n');
  vm.runInContext(`${src}\nglobalThis.G = { dividirVagas, vagaFora, vagaDividida, chooseBonus, creditBonus, sanitizePrio, sanitizeLives, agora: () => vagasAgora };`, c);
  return c.G;
}
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };

const URLS = { pokeidle: 'https://pokeidle.io/', narutoidle: 'https://narutoidleonline.com/', farmricochet: 'https://farmricochet.com/', pokeafk: 'https://pokeafk.com/' };
// Um login (o da conta do PokeAFK, como nas contas do Marcos) e os jogos pedidos.
function cena(jogos, extra = {}) {
  const cfg = { settings: {}, games: Object.keys(URLS).map((id) => ({ id, name: id, url: URLS[id], liveChannels: { twitch: [], kick: [] } })), panels: [] };
  const G = montar(cfg);
  for (const g of cfg.games) g.bonusPrio = G.sanitizePrio(undefined, g);
  for (const [id, horas, o = {}] of [['pokeafk', [0, 0, 0], { max: 0 }], ...jogos]) {
    cfg.panels.push({
      id, name: 'Conta 1', gameId: id, partition: `persist:painel-${id}`, vinculoLive: o.semVinculo ? undefined : { twitch: 'conta1' },
      lives: G.sanitizeLives({ on: true, twitch: o.max == null ? 2 : o.max, loginFrom: id === 'pokeafk' || extra.separados ? '' : 'pokeafk' }),
      bonusBank: { [id === 'pokeafk' ? 'all' : 'twitch']: { until: horas.map((h) => agora + h * H), full: [], jogo: 0 } },
    });
  }
  const canais = { pokeidle: ['kennzy', 'rodil', 'brtt'], narutoidle: ['ryokazera', 'kuuhakugg'], farmricochet: ['sage', 'fazenda'], pokeafk: ['bio', 'abak'], ...extra.canais };
  const p = (id) => cfg.panels.find((x) => x.id === id);
  const horas = (id, h) => { p(id).bonusBank[id === 'pokeafk' ? 'all' : 'twitch'].until = h.map((x) => agora + x * H); };
  const div = (ligado = true) => Object.fromEntries(G.dividirVagas(cfg.panels.map((x) => ({ p: x, canais: canais[x.id], max: x.lives.twitch })), ligado).map(([id, l]) => [id, l.join('+')]));
  return { G, cfg, p, horas, div, canais };
}
const eh = (o, e) => Object.entries(e).every(([k, v]) => (o[k] || '') === v);
const j = JSON.stringify;

{
  const c = cena([['pokeidle', [12, 0, 0]], ['narutoidle', [0, 0, 0]], ['farmricochet', []]]);
  let r = c.div();
  check('Login com PokeIdle, Naruto e Farm: 1 vaga para o PokeIdle e 1 para o Naruto', eh(r, { pokeidle: 'kennzy', narutoidle: 'ryokazera', farmricochet: '', pokeafk: '' }), j(r));
  check('Diz por que o Farm ficou de fora', c.G.vagaFora(c.p('farmricochet')) === 'só entra quando sobra vaga', c.G.vagaFora(c.p('farmricochet')));
  check('Nunca passa de 2 lives por login', c.G.agora()[0].vagas.length === 2);
  c.horas('narutoidle', [14, 12, 13]); r = c.div();
  check('Naruto com tudo em 12h: a vaga vai para o PokeIdle', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: '' }), j(r));
  check('E diz para que o PokeIdle junta', /juntando para Shiny/.test(c.G.agora()[0].vagas[1].why), c.G.agora()[0].vagas[1].why);
  c.horas('narutoidle', [9, 7, 8]); r = c.div();
  check('Naruto entre 6h e 12h: não fica trocando', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: '' }), j(r));
  c.horas('narutoidle', [9, 5.9, 8]); r = c.div();
  check('Algum bônus do Naruto caiu de 6h: a vaga volta para ele', eh(r, { pokeidle: 'kennzy', narutoidle: 'ryokazera' }), `${j(r)} ${c.G.agora()[0].vagas[1].why}`);
  c.horas('narutoidle', [11, 11, 11]); r = c.div();
  check('E fica com ele até tudo ter 12h', eh(r, { pokeidle: 'kennzy', narutoidle: 'ryokazera' }), j(r));
  c.horas('pokeidle', [2.5, 0, 0]); r = c.div();
  check('XP do PokeIdle abaixo de 3h: as 2 vagas vão para ele', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: '' }), `${j(r)} ${c.G.agora()[0].vagas[1].why}`);
  c.horas('pokeidle', [5.5, 0, 0]); r = c.div();
  check('Continua com as 2 até o XP ter 6h', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: '' }) && /ter 6h/.test(c.G.vagaFora(c.p('narutoidle'))), c.G.vagaFora(c.p('narutoidle')));
  c.horas('pokeidle', [6, 0, 0]); r = c.div();
  check('XP com 6h: a segunda vaga volta para o Naruto', eh(r, { pokeidle: 'kennzy', narutoidle: 'ryokazera' }), j(r));
  r = c.div(false);
  check('Desligado: cada jogo abre o que a pessoa pôs na coluna', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: 'ryokazera+kuuhakugg', farmricochet: 'sage+fazenda' }), j(r));
}
{
  const c = cena([['pokeidle', [12, 0, 0]], ['narutoidle', [0, 0, 0], { semVinculo: true }]]);
  const r = c.div();
  check('Naruto sem a Twitch vinculada não gasta vaga', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: '' }) && /vincular/.test(c.G.vagaFora(c.p('narutoidle'))), c.G.vagaFora(c.p('narutoidle')));
}
{
  let c = cena([['pokeidle', [12, 0, 0]], ['narutoidle', [0, 0, 0]]], { canais: { pokeidle: ['sage', 'rodil'], narutoidle: ['sage', 'kuuhakugg'] } });
  let r = c.div();
  check('Mesmo canal nos dois jogos: cada um fica com o seu, para o Naruto não gastar os pontos do XP', eh(r, { pokeidle: 'sage', narutoidle: 'kuuhakugg' }), j(r));
  c = cena([['pokeidle', [12, 0, 0]], ['narutoidle', [0, 0, 0]]], { canais: { pokeidle: [] } }); r = c.div();
  check('PokeIdle sem ninguém ao vivo: o Naruto usa as vagas', eh(r, { pokeidle: '', narutoidle: 'ryokazera+kuuhakugg' }), j(r));
  c = cena([['pokeidle', [12, 0, 0]], ['narutoidle', [0, 0, 0]]], { separados: true }); r = c.div();
  check('Logins diferentes: cada um tem as suas 2 vagas', eh(r, { pokeidle: 'kennzy+rodil', narutoidle: 'ryokazera+kuuhakugg' }) && !c.G.agora().length, j(r));
  c = cena([['pokeidle', [12, 0, 0], { max: 1 }], ['narutoidle', [0, 0, 0], { max: 1 }]]); r = c.div();
  check('Já cabe em 2: não mexe', eh(r, { pokeidle: 'kennzy', narutoidle: 'ryokazera' }) && !c.G.agora().length, j(r));
  c = cena([['narutoidle', [0, 0, 0]], ['farmricochet', []]]); r = c.div();
  check('Sem PokeIdle: uma vaga para cada jogo', eh(r, { narutoidle: 'ryokazera', farmricochet: 'sage' }), j(r));
}

// ---------- 10 dias de pontos ----------
// Cada live aberta rende RENDA pontos por hora no canal dela; o resgate usa a regra real de cada jogo.
function simular(renda, dias = 10) {
  const c = cena([['pokeidle', [6, 0, 0]], ['narutoidle', [0, 0, 0]], ['farmricochet', []]]);
  const preco = { pokeidle: { XP: 300, Shiny: 1000, Captura: 500 }, narutoidle: { XP: 150, Selamento: 250, Desperto: 500 } };
  const saldo = {}; const ligado = {}; let passos = 0; let trocas = 0; let antes = ''; let maxLives = 0;
  const nome = (t) => (t.match(/XP|Shiny|Capture|Selamento|Desperto/) || [''])[0].replace('Capture', 'Captura');
  const ult = {};
  for (let min = 0; min < dias * 1440; min += 2, agora += 120000) {
    const d = c.div();
    if (j(d) !== antes) { trocas++; antes = j(d); }
    maxLives = Math.max(maxLives, Object.values(d).flatMap((x) => (x ? x.split('+') : [])).length);
    for (const id of ['pokeidle', 'narutoidle']) {
      const abertos = d[id] ? d[id].split('+') : [];
      for (const canal of abertos) saldo[canal] = (saldo[canal] || 0) + renda / 30;
      const lista = c.cfg.games.find((g) => g.id === id).bonusPrio.twitch;
      const opcoes = lista.map((t) => ({ cost: preco[id][nome(t)] }));
      for (const canal of abertos) {
        if (agora - (ult[id] || 0) < 10 * 60000) break;
        const outros = abertos.filter((x) => x !== canal).map((x) => ({ saldo: saldo[x], opcoes }));
        const b = c.G.chooseBonus(c.p(id), 'twitch', { saldo: saldo[canal], opcoes, outros });
        const custo = b.titles.length ? preco[id][nome(b.titles[0])] : Infinity;
        if (saldo[canal] < Math.max(custo, b.espera || 0)) continue;
        saldo[canal] -= custo; ult[id] = agora; c.G.creditBonus(c.p(id), 'twitch', b.titles[0], '');
      }
      // Depois do 1º dia (o arranque), conta quanto tempo cada bônus fica ligado.
      if (min >= 1440) lista.forEach((t, i) => { const k = `${id} ${nome(t)}`; if (c.p(id).bonusBank.twitch.until[i] > agora) ligado[k] = (ligado[k] || 0) + 1; });
    }
    if (min >= 1440) passos++;
  }
  return { pct: Object.fromEntries(Object.entries(ligado).map(([k, v]) => [k, Math.round((v / passos) * 100)])), trocas: trocas / dias, maxLives };
}
for (const renda of [320, 400]) {
  const s = simular(renda);
  const p = s.pct;
  console.log(`      ${renda} pontos por hora em cada live: ${j(p)}, ${s.trocas.toFixed(1)} trocas por dia`);
  check(`10 dias com ${renda} pontos por hora: o XP do PokeIdle nunca desliga`, p['pokeidle XP'] === 100, `${p['pokeidle XP']}%`);
  check('Os três do Naruto quase sempre ligados', ['XP', 'Selamento', 'Desperto'].every((b) => p[`narutoidle ${b}`] >= 95), ['XP', 'Selamento', 'Desperto'].map((b) => p[`narutoidle ${b}`]).join('/'));
  check('Sobra para Shiny e Captura', p['pokeidle Shiny'] > 0 && p['pokeidle Captura'] > 0, `${p['pokeidle Shiny']}% e ${p['pokeidle Captura']}%`);
  check('Poucas trocas de live e nunca mais de 2', s.trocas <= 12 && s.maxLives <= 2, `${s.trocas.toFixed(1)} por dia`);
}
// ---------- Kick: as 2 vagas do PokeIdle ----------
const HK = (c, id, horas, xp = 0) => { c.p(id).bonusBank[id === 'pokeafk' ? 'all' : 'kick'] = { until: horas.map((h) => agora + h * H), full: [], jogo: 0, xp }; };
const naKick = (c, canais, ligado = true) => Object.fromEntries(c.G.dividirVagas(c.cfg.panels.map((x) => ({ p: x, canais: canais[x.id] || [], max: 5 })), ligado, 'kick').map(([id, l]) => [id, l.join('+')]));
{
  const c = cena([['pokeidle', [12, 0, 0]], ['narutoidle', [0, 0, 0]], ['farmricochet', []]]);
  const todos = { pokeidle: ['axt', 'dersin2k', 'yetz'], narutoidle: ['ryokazera', 'vocorv0'], farmricochet: ['sage'], pokeafk: ['bio1uc', 'midor1ya'] };
  let r = naKick(c, todos);
  check('Kick: as 2 vagas ficam com o PokeIdle, e PokeAFK, Naruto e Farm saem', eh(r, { pokeidle: 'axt+dersin2k', narutoidle: '', farmricochet: '', pokeafk: '' }), j(r));
  check('E diz por quê', c.G.vagaFora(c.p('pokeafk'), 'kick') === 'as 2 vagas estão com o PokeIdle', c.G.vagaFora(c.p('pokeafk'), 'kick'));
  c.div();
  check('Twitch e Kick não se misturam', c.G.agora().map((l) => l.site).sort().join() === 'kick,twitch' && c.G.vagaFora(c.p('narutoidle')) === '' && c.G.vagaFora(c.p('narutoidle'), 'kick') !== '');
  r = naKick(c, { ...todos, pokeidle: ['axt'] });
  check('Só 1 canal do PokeIdle ao vivo: a outra vaga não fica vazia', r.pokeidle === 'axt' && Object.values(r).filter(Boolean).length === 2, j(r));
  r = naKick(c, todos, false);
  check('Desligado: a Kick abre o que está na coluna', r.pokeafk === 'bio1uc+midor1ya' && r.pokeidle === 'axt+dersin2k+yetz', j(r));
}
const PK = { XP: 200, Shiny: 1000, Captura: 500 };
const nomeDe = (t) => (t.match(/XP|Shiny|Capture/) || [''])[0].replace('Capture', 'Captura');
const canalK = (c, canal, saldo, outros = []) => { const opcoes = c.cfg.games.find((g) => g.id === 'pokeidle').bonusPrio.kick.map((t) => ({ cost: PK[nomeDe(t)] })); return { canal, saldo, opcoes, outros: outros.map(([n, s]) => ({ canal: n, saldo: s, opcoes })) }; };
{
  const c = cena([['pokeidle', [12, 0, 0]]]);
  const esc = (h, xp, canal) => { HK(c, 'pokeidle', h, xp); const b = c.G.chooseBonus(c.p('pokeidle'), 'kick', canal); return `${nomeDe(b.titles[0] || '')}${b.espera ? ' espera ' + b.espera : ''}`; };
  const casos = [
    ['XP desligado: pega XP', esc([0, 0, 0], 0, canalK(c, 'axt', 250, [['yetz', 50]])), 'XP'],
    ['Antes de 8h de XP, nada de Captura', esc([0.5, 0, 0], 5, canalK(c, 'axt', 600, [['yetz', 50]])), 'XP'],
    ['Com 8h, o canal com mais pontos junta 500', esc([0.5, 0, 0], 8, canalK(c, 'axt', 300, [['yetz', 50]])), 'Captura espera 500'],
    ['E o outro continua no XP', esc([0.5, 0, 0], 8, canalK(c, 'yetz', 50, [['axt', 300]])), 'XP'],
    ['Com 500 e XP ligado: liga a Captura junto', esc([0.5, 0, 0], 8, canalK(c, 'axt', 500, [['yetz', 50]])), 'Captura'],
    ['Com 500 e XP desligado: espera o XP, não gasta a Captura sozinha', esc([0, 0, 0], 8, canalK(c, 'axt', 520, [['yetz', 50]])), 'Captura espera 700'],
    ['Com 700 e XP desligado: XP primeiro', esc([0, 0, 0], 8, canalK(c, 'axt', 700, [['yetz', 50]])), 'XP'],
    ['Saldos iguais: só um dos dois junta', [esc([0.5, 0, 0], 8, canalK(c, 'axt', 100, [['yetz', 100]])), esc([0.5, 0, 0], 8, canalK(c, 'yetz', 100, [['axt', 100]]))].join(' / '), 'Captura espera 500 / XP'],
    ['Um canal só ao vivo: não para o XP para juntar', esc([0.5, 0, 0], 8, canalK(c, 'axt', 300)), 'XP'],
    ['XP com 3h guardadas: já junta para a Captura', esc([3.2, 0, 0], 1, canalK(c, 'axt', 300, [['yetz', 50]])), 'Captura espera 500'],
  ];
  for (const [n, veio, quer] of casos) check(`Kick: ${n}`, veio === quer, veio);
}
// 10 dias na Kick: cada vaga rende RENDA pontos por hora (medido no registro: 93 a 107).
for (const renda of [93, 100, 107]) {
  const c = cena([['pokeidle', [12, 0, 0]]]);
  HK(c, 'pokeidle', [0, 0, 0]);
  const saldo = { axt: 0, yetz: 0 }; let ult = 0; let on = [0, 0, 0]; let n = 0;
  for (let min = 0; min < 14400; min += 1, agora += 60000) {
    for (const k of ['axt', 'yetz']) saldo[k] += renda / 60;
    for (const k of ['axt', 'yetz']) {
      if (agora - ult < 10 * 60000) break;
      const o = k === 'axt' ? 'yetz' : 'axt';
      const b = c.G.chooseBonus(c.p('pokeidle'), 'kick', canalK(c, k, saldo[k], [[o, saldo[o]]]));
      if (!b.titles.length || b.espera) continue;
      const custo = PK[nomeDe(b.titles[0])];
      if (saldo[k] < custo) continue;
      saldo[k] -= custo; ult = agora; c.G.creditBonus(c.p('pokeidle'), 'kick', b.titles[0], '');
    }
    const u = c.p('pokeidle').bonusBank.kick.until; const xp = u[0] > agora; const cap = u[2] > agora;
    on = [on[0] + xp, on[1] + cap, on[2] + (xp && cap)]; n += 1;
  }
  const h = on.map((x) => Math.round((x / n) * 240) / 10);
  check(`10 dias na Kick com ${renda} por hora em cada vaga: XP ligado mais de 17h por dia e Captura junto com ele`, h[0] >= 17 && h[2] >= 1.3, `XP ${h[0]}h, Captura ${h[1]}h, os dois ao mesmo tempo ${h[2]}h por dia`);
}
console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
