'use strict';

/* global $, esc, TIPOS, COR, hfmt */

// ---------------------------------------------------------------------------
// Combos do Hardmode (Idle Pokemoon): cada TM AoE deixa a marca do tipo dela e
// a TM de OUTRO tipo, se combinar, detona essa marca. O time tem 6 pokémon, sem
// repetir tipo de TM, e roda em ordem: o bom é um ciclo de 6 em que o último
// também combina com o primeiro. Aqui a pessoa diz quais tipos quer e a
// ferramenta mostra todos os ciclos possíveis.
// Tabela tirada da tela de combos e da aba Regras do próprio jogo.
// ---------------------------------------------------------------------------

// HM_DETONA[a][b]: a marca de "a" é detonada por "b" (a entra antes de b).
// Valor: [nome do combo, efeito extra ('' = só dano)].
const HM_DETONA = {
  fire: { flying: ['Firestorm', ''], ground: ['Magma Rift', ''], water: ['Steam Blast', 'cega por 2 s'] },
  water: { electric: ['Conduction', 'trava por 0,4 s'], ice: ['Deep Freeze', 'congela por 1,5 s'], grass: ['Torrent Bloom', 'cura quem está em campo'] },
  grass: { fire: ['Wildfire', ''], bug: ['Hive Feast', ''], poison: ['Rot Spores', ''] },
  electric: { water: ['Short Circuit', ''], psychic: ['Neural Overload', 'faíscas nos vizinhos'], steel: ['Railgun', ''] },
  ice: { rock: ['Shatter', ''], fighting: ['Ice Break', 'inimigo bate mais fraco'], fire: ['Thermal Shock', ''] },
  fighting: { psychic: ['Psycho Throw', ''], dark: ['Cheap Shot', ''], ghost: ['Possession', 'trava o ataque por 1,5 s'] },
  poison: { fire: ['Gas Explosion', ''], flying: ['Toxic Gale', ''], bug: ['Venom Brood', ''] },
  ground: { water: ['Quagmire', 'deixa lento por 4 s'], rock: ['Cave-In', ''], grass: ['Deep Roots', 'semeia e cura'] },
  flying: { ice: ['Blizzard', 'deixa lento'], ground: ['Earthslam', 'atordoa por 0,5 s'], dragon: ['Sky Dive', ''] },
  psychic: { ghost: ['Nightmare', 'trava o ataque por 2 s'], dark: ['Shattered Mind', ''], steel: ['Guided Blades', ''] },
  bug: { flying: ['Swarm Gale', ''], dark: ['Devour', ''], ghost: ['Soul Moths', ''] },
  rock: { fighting: ['Rubble Smash', ''], steel: ['Grindstone', ''], psychic: ['Stone Storm', ''] },
  ghost: { fairy: ['Exorcism', 'cura quem está em campo'], poison: ['Grave Miasma', ''], dragon: ['Spectral Wyrm', ''] },
  dragon: { electric: ['Thunder Wyrm', ''], rock: ['Meteor Wyrm', ''], fairy: ['Wyrmbane', ''] },
  dark: { fairy: ['Dawnbreak', 'cega por 2 s e cura'], fighting: ['Ambush', 'clone bate junto'], poison: ['Nightshade', ''] },
  steel: { electric: ['Magnet Storm', 'lascas em volta por 2 s'], ground: ['Iron Fault', 'atordoa por 0,5 s'], bug: ['Gnawing Swarm', ''] },
  fairy: { ice: ['Diamond Dust', 'deixa lento'], grass: ['Fairy Ring', 'cura 3%'], dragon: ['Celestial Wyrm', ''] },
};

// O Normal combina com todos, dos dois lados.
function hmCombo(a, b) {
  if (a === b) return null;
  if (b === 'normal') return ['Reverb', 'detona qualquer marca'];
  if (a === 'normal') return ['Echo', 'o acerto ecoa'];
  return (HM_DETONA[a] && HM_DETONA[a][b]) || null;
}

// Tipo da TM -> tipo do selvagem que é imune a ela (tabela padrão de Pokémon).
const HM_IMUNE = {
  normal: 'ghost', fighting: 'ghost', poison: 'steel', ground: 'flying',
  electric: 'ground', psychic: 'dark', ghost: 'normal', dragon: 'fairy',
};
const HM_RISCO = Object.keys(HM_IMUNE);
const HM_OUTROS = HM_RISCO.filter((t) => t !== 'normal');

const HM_TAM = 6;
let hmTodos = null;

// Todos os ciclos de 6 tipos diferentes, uma vez cada (sem repetir rotações).
function hmCiclos() {
  if (hmTodos) return hmTodos;
  const tipos = [...Object.keys(HM_DETONA), 'normal'];
  const ordem = new Map(tipos.map((t, i) => [t, i]));
  const prox = new Map(tipos.map((a) => [a, tipos.filter((b) => hmCombo(a, b))]));
  hmTodos = [];
  const ir = (c) => {
    const fim = c[c.length - 1];
    if (c.length === HM_TAM) { if (hmCombo(fim, c[0])) hmTodos.push([...c]); return; }
    // Só entra quem vem depois do primeiro na lista: cada ciclo sai uma vez.
    for (const t of prox.get(fim)) if (ordem.get(t) > ordem.get(c[0]) && !c.includes(t)) { c.push(t); ir(c); c.pop(); }
  };
  for (const t of tipos) ir([t]);
  return hmTodos;
}

// quero: tipos obrigatórios · livre: tipos com risco de imunidade aceitos.
function hmFiltrar(quero, livre) {
  const pode = new Set([...quero, ...livre]);
  return hmCiclos().filter((c) => quero.every((t) => c.includes(t)) && c.every((t) => !HM_IMUNE[t] || pode.has(t)));
}

// Nenhum ou poucos combos: o que liberar para aparecer mais (1 tipo; se não
// bastar, o menor grupo de tipos que resolve).
function hmSugestoes(quero, livre) {
  const pode = new Set([...quero, ...livre]);
  const grupos = new Map(); // "terra+veneno" -> quantos ciclos só dependem disso
  for (const c of hmCiclos()) {
    if (!quero.every((t) => c.includes(t))) continue;
    const falta = c.filter((t) => HM_IMUNE[t] && !pode.has(t)).sort();
    if (falta.length) grupos.set(falta.join('+'), (grupos.get(falta.join('+')) || 0) + 1);
  }
  const lista = [...grupos].map(([k, n]) => ({ tipos: k.split('+'), n }));
  const menor = Math.min(...lista.map((x) => x.tipos.length));
  return lista.filter((x) => x.tipos.length === menor).sort((a, b) => b.n - a.n || a.tipos.join().localeCompare(b.tipos.join())).slice(0, 8);
}

// Gira o ciclo para começar no tipo que a pessoa escolheu primeiro.
function hmGirar(c, quero) {
  const i = quero.length ? c.indexOf(quero[0]) : 0;
  return i > 0 ? [...c.slice(i), ...c.slice(0, i)] : [...c];
}

// Ordena: menos imunes nesta hunt, menos TMs faltando, menos tipos com risco.
function hmOrdenar(ciclos, { tenho, alvo }) {
  const nota = (c) => [
    alvo ? c.filter((t) => HM_IMUNE[t] === alvo).length : 0,
    tenho.length ? c.filter((t) => !tenho.includes(t)).length : 0,
    c.filter((t) => HM_IMUNE[t]).length,
  ];
  return ciclos.map((c) => ({ c, n: nota(c) })).sort((x, y) => x.n[0] - y.n[0] || x.n[1] - y.n[1] || x.n[2] - y.n[2]).map((x) => x.c);
}

// ---------- Tela ----------
const HM_KEY = 'multiidle-hm-combos';
const HM_PAGINA = 30;
const hmEstado = { quero: [], tenho: [], livre: [], alvo: '', mostra: HM_PAGINA };

function hmLer() {
  let s = {};
  try { s = JSON.parse(localStorage.getItem(HM_KEY) || '{}') || {}; } catch { /* começa vazio */ }
  const tipos = (v, so) => (Array.isArray(v) ? [...new Set(v)].filter((t) => so.includes(t)) : []);
  const todos = Object.keys(TIPOS);
  hmEstado.quero = tipos(s.quero, todos).slice(0, HM_TAM);
  hmEstado.tenho = tipos(s.tenho, todos);
  hmEstado.livre = tipos(s.livre, HM_RISCO);
  hmEstado.alvo = todos.includes(s.alvo) ? s.alvo : '';
  hmEstado.mostra = HM_PAGINA;
}

function hmSalvar() {
  const { quero, tenho, livre, alvo } = hmEstado;
  try { localStorage.setItem(HM_KEY, JSON.stringify({ quero, tenho, livre, alvo })); } catch { /* sem espaço */ }
}

function hmPicks(nome, tipos, sel, { travados = [], cheio = false, dica = () => '' } = {}) {
  return `<div class="hmeus" data-grupo="${nome}">${tipos.map((t) => {
    const on = sel.includes(t) || travados.includes(t);
    const off = travados.includes(t) || (cheio && !on);
    return `<label class="tpick${off ? ' hm-off' : ''}" style="--c:${COR[t]}" title="${esc(dica(t))}"><input type="checkbox" value="${t}"${on ? ' checked' : ''}${off ? ' disabled' : ''}><span>${TIPOS[t]}</span></label>`;
  }).join('')}</div>`;
}

function hmCartao(ciclo) {
  const c = hmGirar(ciclo, hmEstado.quero);
  const falta = hmEstado.tenho.length ? c.filter((t) => !hmEstado.tenho.includes(t)) : [];
  const imunes = hmEstado.alvo ? c.filter((t) => HM_IMUNE[t] === hmEstado.alvo) : [];
  const risco = c.filter((t) => HM_IMUNE[t] && !imunes.includes(t));
  const chip = (t, i) => `<span class="hm-poke${imunes.includes(t) ? ' imune' : ''}"><small>${i + 1}º</small><span class="tchip" style="--c:${COR[t]}">${TIPOS[t]}</span></span>`;
  const passos = c.map((a, i) => {
    const b = c[(i + 1) % c.length];
    const [nome, efeito] = hmCombo(a, b);
    return `<div class="hm-passo${i === c.length - 1 ? ' fecha' : ''}"><small>${i === c.length - 1 ? 'Fecha o ciclo · ' : ''}${TIPOS[a]} → ${TIPOS[b]}</small><b>${esc(nome)}</b><span>${esc(efeito || 'só dano')}</span></div>`;
  }).join('');
  const avisos = [
    ...imunes.map((t) => `<span class="hm-av ruim">🛡️ Inimigos imunes a ${TIPOS[t]} nesta hunt: combo com meia eficácia</span>`),
    ...risco.map((t) => `<span class="hm-av">🛡️ ${TIPOS[t]}: inimigo ${TIPOS[HM_IMUNE[t]]} é imune</span>`),
    falta.length ? `<span class="hm-av">Falta TM: ${falta.map((t) => TIPOS[t]).join(', ')}</span>` : (hmEstado.tenho.length ? '<span class="hm-av bom">✓ Você tem as 6 TMs</span>' : ''),
  ].join('');
  return `<details class="hm-combo"><summary><span class="hm-ordem">${c.map(chip).join('<i>→</i>')}<i title="Volta para o primeiro">↺</i></span>${avisos ? `<span class="hm-avisos">${avisos}</span>` : ''}</summary><div class="hm-passos">${passos}</div></details>`;
}

function hmResultado() {
  const out = $('#hunt-out');
  if (!out) return;
  const ciclos = hmOrdenar(hmFiltrar(hmEstado.quero, hmEstado.livre), hmEstado);
  const sug = hmSugestoes(hmEstado.quero, hmEstado.livre);
  const nomes = hmEstado.quero.map((t) => TIPOS[t]).join(' + ');
  const titulo = ciclos.length
    ? `${hfmt(ciclos.length)} ${ciclos.length === 1 ? 'combo' : 'combos'}${nomes ? ` com ${nomes}` : ''}`
    : (sug.length ? `Nenhum combo com ${nomes || 'esses filtros'} sem liberar mais tipos` : `Não existe ciclo de 6 com ${nomes}`);
  const ajuda = sug.length
    ? `<div class="hm-sug"><span>${ciclos.length ? 'Para ver mais, libere:' : 'Libere para aparecer:'}</span>${sug.map((s) => `<button type="button" class="btn small" data-libera="${s.tipos.join('+')}">${s.tipos.map((t) => TIPOS[t]).join(' + ')} <b>+${s.n}</b></button>`).join('')}</div>`
    : (ciclos.length ? '' : '<p class="muted">Esses tipos não se ligam num ciclo de 6. Tire um deles e tente de novo.</p>');
  out.innerHTML = `<h3>${esc(titulo)}</h3>${ajuda}${ciclos.slice(0, hmEstado.mostra).map(hmCartao).join('')}
    ${ciclos.length > hmEstado.mostra ? `<button type="button" class="btn" id="hm-mais">Mostrar mais (${hfmt(ciclos.length - hmEstado.mostra)})</button>` : ''}`;
}

function hmDesenhar() {
  const tipos = Object.keys(TIPOS);
  const pode = (t) => hmEstado.livre.includes(t) || hmEstado.quero.includes(t);
  const imunesAqui = hmEstado.alvo ? HM_RISCO.filter((t) => HM_IMUNE[t] === hmEstado.alvo) : [];
  $('#hunt-body').innerHTML = `
    <p class="hint">Cada TM AoE deixa uma marca e a próxima detona. O time roda na ordem 1º ao 6º e volta ao começo. Pode começar por qualquer um, sem mudar a sequência.</p>
    <div class="field">Tipos que eu quero no combo <span class="muted">(${hmEstado.quero.length} de ${HM_TAM})</span>${hmPicks('quero', tipos, hmEstado.quero, { cheio: hmEstado.quero.length >= HM_TAM })}</div>
    <div class="hm-perm">
      <label class="check"><input type="checkbox" name="permNormal"${pode('normal') ? ' checked' : ''}${hmEstado.quero.includes('normal') ? ' disabled' : ''}> <span><b>Permitir Normal nos combos</b> <span class="muted">Combina com qualquer tipo, antes ou depois. Fantasma é imune.</span></span></label>
      <label class="check"><input type="checkbox" name="permOutros"${HM_OUTROS.every(pode) ? ' checked' : ''}> <span><b>Permitir outros elementos da lista de imunidades</b> <span class="muted">Ligue para aceitar os 7, ou marque só os que quiser:</span></span></label>
      ${hmPicks('livre', HM_OUTROS, hmEstado.livre, { travados: hmEstado.quero.filter((t) => HM_OUTROS.includes(t)), dica: (t) => `${TIPOS[HM_IMUNE[t]]} é imune a ${TIPOS[t]}` })}
    </div>
    <div class="hgrid">
      <label class="field">Tipo da hunt <span class="muted">(o Alfa tem sempre esse tipo)</span>
        <select name="alvo"><option value="">Qualquer uma</option>${tipos.map((t) => `<option value="${t}"${hmEstado.alvo === t ? ' selected' : ''}>${TIPOS[t]}</option>`).join('')}</select></label>
    </div>
    ${hmEstado.alvo ? `<p class="hint">${imunesAqui.length ? `🛡️ Nesta hunt, selvagens e Alfa são imunes a <b>${imunesAqui.map((t) => TIPOS[t]).join(' e ')}</b>.` : `O tipo ${TIPOS[hmEstado.alvo]} não é imune a nenhuma TM.`} O Alfa pode ter um segundo tipo, com outra imunidade.</p>` : ''}
    <details class="hm-tenho"${hmEstado.tenho.length ? ' open' : ''}><summary>TMs AoE que eu já tenho <span class="muted">(opcional: mostra primeiro o que dá para montar)</span></summary>${hmPicks('tenho', tipos, hmEstado.tenho)}</details>
    <details class="hm-tenho"><summary>Como funcionam a imunidade e o Alfa</summary><ul class="hm-regras">
      <li><b>Imunidade não quebra o ciclo:</b> o alvo imune não toma o dano da TM, mas fica com a marca, e o combo sai com meia eficácia.</li>
      <li><b>Entrada:</b> time com 6 pokémon e nenhuma TM AoE de tipo repetido. A ordem do time só muda na cidade.</li>
      <li><b>Rodízio:</b> cada pokémon usa a TM 3 vezes e passa a vez.</li>
      <li><b>Alfa:</b> vem a cada 60 abates e fica até 20 min. Em 67% e 33% da vida ele levanta um escudo e chama 3 bandos de 4 ajudantes. Com um ajudante de pé, o escudo toma só 25% do dano: limpe o bando primeiro.</li>
      <li><b>Dano:</b> todo combo dá o mesmo dano. O que muda é o efeito extra.</li></ul></details>
    <div class="hout" id="hunt-out"></div>`;
  hmResultado();
}

function renderHmCombos() { // eslint-disable-line no-unused-vars
  hmLer();
  hmDesenhar();
  const body = $('#hunt-body');
  const mudou = () => { hmEstado.mostra = HM_PAGINA; hmSalvar(); const y = $('#dlg-hunt').scrollTop; hmDesenhar(); $('#dlg-hunt').scrollTop = y; };
  body.addEventListener('change', (e) => {
    if (e.target.name === 'alvo') { hmEstado.alvo = e.target.value; mudou(); return; }
    if (e.target.name === 'permNormal' || e.target.name === 'permOutros') {
      const grupo = e.target.name === 'permNormal' ? ['normal'] : HM_OUTROS;
      hmEstado.livre = [...hmEstado.livre.filter((t) => !grupo.includes(t)), ...(e.target.checked ? grupo : [])];
      mudou();
      return;
    }
    const grupo = e.target.closest('[data-grupo]');
    if (!grupo) return;
    const k = grupo.dataset.grupo;
    hmEstado[k] = e.target.checked ? [...hmEstado[k], e.target.value] : hmEstado[k].filter((t) => t !== e.target.value);
    mudou();
  });
  body.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.id === 'hm-mais') { hmEstado.mostra += HM_PAGINA; hmResultado(); return; }
    if (b.dataset.libera) hmEstado.livre = [...new Set([...hmEstado.livre, ...b.dataset.libera.split('+')])];
    else return;
    mudou();
  });
}

if (typeof module !== 'undefined') module.exports = { HM_DETONA, HM_IMUNE, hmCombo, hmCiclos, hmFiltrar, hmSugestoes, hmGirar, hmOrdenar };
