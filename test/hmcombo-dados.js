'use strict';
// Confere a tabela de combos do Hardmode (node test/hmcombo-dados.js).
// A segunda metade de cada tela do jogo ("X detona a marca de") foi digitada à
// parte aqui: tem que dar exatamente o contrário da tabela do app.
const m = require('../src/renderer/hmcombo.js');
let falhas = 0;
const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };

const DETONA_DE = {
  fire: { grass: 'Wildfire', ice: 'Thermal Shock', poison: 'Gas Explosion' },
  water: { fire: 'Steam Blast', electric: 'Short Circuit', ground: 'Quagmire' },
  grass: { water: 'Torrent Bloom', ground: 'Deep Roots', fairy: 'Fairy Ring' },
  electric: { water: 'Conduction', dragon: 'Thunder Wyrm', steel: 'Magnet Storm' },
  ice: { water: 'Deep Freeze', flying: 'Blizzard', fairy: 'Diamond Dust' },
  fighting: { ice: 'Ice Break', rock: 'Rubble Smash', dark: 'Ambush' },
  poison: { grass: 'Rot Spores', ghost: 'Grave Miasma', dark: 'Nightshade' },
  ground: { fire: 'Magma Rift', flying: 'Earthslam', steel: 'Iron Fault' },
  flying: { fire: 'Firestorm', poison: 'Toxic Gale', bug: 'Swarm Gale' },
  psychic: { electric: 'Neural Overload', fighting: 'Psycho Throw', rock: 'Stone Storm' },
  bug: { grass: 'Hive Feast', poison: 'Venom Brood', steel: 'Gnawing Swarm' },
  rock: { ice: 'Shatter', ground: 'Cave-In', dragon: 'Meteor Wyrm' },
  ghost: { fighting: 'Possession', psychic: 'Nightmare', bug: 'Soul Moths' },
  dragon: { flying: 'Sky Dive', ghost: 'Spectral Wyrm', fairy: 'Celestial Wyrm' },
  dark: { fighting: 'Cheap Shot', psychic: 'Shattered Mind', bug: 'Devour' },
  steel: { electric: 'Railgun', psychic: 'Guided Blades', rock: 'Grindstone' },
  fairy: { ghost: 'Exorcism', dragon: 'Wyrmbane', dark: 'Dawnbreak' },
};
const lista = (o, vira) => Object.entries(o).flatMap(([a, r]) => Object.entries(r).map(([b, v]) => (vira ? `${b}>${a}:${v}` : `${a}>${b}:${v[0]}`))).sort();
const ida = lista(m.HM_DETONA); const volta = lista(DETONA_DE, true);
ok(ida.length === 51, 'São 51 pares, como diz a regra do jogo', String(ida.length));
ok(new Set(ida.map((x) => x.split(':')[1])).size === 51, 'Cada par tem um nome diferente');
ok(JSON.stringify(ida) === JSON.stringify(volta), 'As duas metades das telas batem', ida.filter((x) => !volta.includes(x)).concat(volta.filter((x) => !ida.includes(x))).join(' '));

const todos = m.hmCiclos();
const gira = (c) => { const i = c.indexOf([...c].sort()[0]); return [...c.slice(i), ...c.slice(0, i)].join('>'); };
ok(todos.every((c) => c.length === 6 && new Set(c).size === 6 && c.every((t, i) => m.hmCombo(t, c[(i + 1) % 6]))), 'Todo ciclo tem 6 tipos diferentes e fecha', `${todos.length} ciclos`);
ok(new Set(todos.map(gira)).size === todos.length, 'Nenhum ciclo repetido');
// Contagem por força bruta, por outro caminho (caminhos fechados / 6).
const tipos = [...Object.keys(m.HM_DETONA), 'normal'];
let n = 0;
const anda = (c) => { if (c.length === 6) { if (m.hmCombo(c[5], c[0])) n++; return; } for (const t of tipos) if (!c.includes(t) && m.hmCombo(c[c.length - 1], t)) anda([...c, t]); };
for (const t of tipos) anda([t]);
ok(n / 6 === todos.length, 'Não falta nenhum ciclo', `${n / 6}`);

// Print do IdleBoard: só Pedra, sem liberar nada = 1 rotação.
const pedra = m.hmFiltrar(['rock'], []);
ok(pedra.length === 1 && m.hmGirar(pedra[0], ['rock']).join('>') === 'rock>steel>bug>dark>fairy>ice', 'Só Pedra: a mesma rotação do print', pedra.map((c) => m.hmGirar(c, ['rock']).join('>')).join(' | '));
// Ciclo que o usuário falou.
const falado = 'poison>flying>ground>rock>fighting>ghost';
ok(m.hmFiltrar(['poison'], ['ground', 'fighting', 'ghost']).some((c) => m.hmGirar(c, ['poison']).join('>') === falado), 'Veneno→Voador→Terra→Pedra→Lutador→Fantasma aparece');
// Pedra + Planta.
const pp = m.hmFiltrar(['rock', 'grass'], []);
const ppTudo = m.hmFiltrar(['rock', 'grass'], Object.keys(m.HM_IMUNE));
console.log(`  Pedra+Planta: ${pp.length} sem liberar, ${ppTudo.length} liberando tudo; sugestões: ${m.hmSugestoes(['rock', 'grass'], []).map((s) => `${s.tipos.join('+')}=${s.n}`).join(' ')}`);
// A sugestão promete exatamente o que aparece ao clicar.
let certo = true;
for (const q of tipos) for (const s of m.hmSugestoes([q, 'rock'].filter((x, i, a) => a.indexOf(x) === i), [])) {
  const quero = [q, 'rock'].filter((x, i, a) => a.indexOf(x) === i);
  if (m.hmFiltrar(quero, s.tipos).length - m.hmFiltrar(quero, []).length < s.n) certo = false;
  if (s.tipos.length === 1 && m.hmFiltrar(quero, s.tipos).length - m.hmFiltrar(quero, []).length !== s.n) certo = false;
}
ok(certo, 'Sugestão "liberar X" bate com o resultado');
ok(Object.keys(m.HM_IMUNE).length === 8, '8 tipos com imunidade (os mesmos do print)');
console.log(`RESULTADO ${falhas ? 'FALHOU' : 'OK'}`);
process.exit(falhas ? 1 : 0);
