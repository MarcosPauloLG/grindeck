/* global api, cfg, views, accountsOf, gameById, toast, $, renderHmCombos */
'use strict';

// Ferramentas de caçada (Idle Pokemoon e PokeAFK): melhores áreas para o nível,
// rota até um nível alvo com vantagem/desvantagem de tipo, busca de drop,
// filtro de tipagem e TMs. Os dados vêm dos próprios jogos (src/huntdata.js);
// nível e time são lidos da conta aberta, ou digitados.

const TIPOS = {
  normal: 'Normal', fire: 'Fogo', water: 'Água', electric: 'Elétrico', grass: 'Planta', ice: 'Gelo',
  fighting: 'Lutador', poison: 'Veneno', ground: 'Terra', flying: 'Voador', psychic: 'Psíquico', bug: 'Inseto',
  rock: 'Pedra', ghost: 'Fantasma', dragon: 'Dragão', dark: 'Sombrio', steel: 'Aço', fairy: 'Fada',
};
const COR = {
  normal: '#a8a77a', fire: '#ee8130', water: '#6390f0', electric: '#f7d02c', grass: '#7ac74c', ice: '#96d9d6',
  fighting: '#c22e28', poison: '#a33ea1', ground: '#e2bf65', flying: '#a98ff3', psychic: '#f95587', bug: '#a6b91a',
  rock: '#b6a136', ghost: '#735797', dragon: '#6f35fc', dark: '#705746', steel: '#b7b7ce', fairy: '#d685ad',
};
// Contra quem cada tipo é forte (tabela padrão; no Pokemoon usamos a do jogo).
const FORTE_PADRAO = {
  normal: [], fire: ['grass', 'bug', 'ice', 'steel'], water: ['fire', 'ground', 'rock'], grass: ['water', 'ground', 'rock'],
  electric: ['water', 'flying'], ice: ['grass', 'ground', 'flying', 'dragon'], fighting: ['normal', 'ice', 'rock', 'dark', 'steel'],
  poison: ['grass', 'fairy'], ground: ['fire', 'electric', 'poison', 'rock', 'steel'], flying: ['grass', 'fighting', 'bug'],
  psychic: ['fighting', 'poison'], bug: ['grass', 'psychic', 'dark'], rock: ['fire', 'ice', 'flying', 'bug'],
  ghost: ['psychic', 'ghost'], dragon: ['dragon'], dark: ['psychic', 'ghost'], steel: ['ice', 'rock', 'fairy'], fairy: ['fighting', 'dragon', 'dark'],
};
// Farm: o tier SR vem sempre primeiro (a SR de maior nível que você já pega).
const SR_BONUS = 10;
const REGIAO_AFK = { kanto: 'Kanto', johto: 'Johto', hoenn: 'Hoenn', outland: 'Outland', frontier: 'Frontier', orre: 'Orre', nightmare: 'Nightmare', castelo: 'Castelos' };

const hunt = { game: null, data: null, me: null, tab: 'plan', panel: null, aviso: '' };

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hnorm = (s) => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
const hfmt = (n) => Number(n || 0).toLocaleString('pt-BR');
const tipoChip = (t) => (t ? `<span class="tchip" style="--c:${COR[t] || '#666'}">${esc(TIPOS[t] || t)}</span>` : '');

function huntKind(g) {
  if (!g) return null;
  const u = String(g.url || '');
  if (g.id === 'pokemoon' || /idlepokemoon\.com\.br/.test(u)) return 'pokemoon';
  if (g.id === 'pokeafk' || /pokeafk\.io/.test(u)) return 'pokeafk';
  return null;
}

// ---------- Lista única de "áreas" para os dois jogos ----------
function areas() {
  const d = hunt.data;
  if (!d) return [];
  if (d._areas) return d._areas;
  if (d.game === 'pokemoon') {
    d._areas = d.zones.map((z) => {
      const m = z.mons[0] || {};
      return {
        name: z.name, region: z.ilha || z.region, lv: z.lv, mons: z.mons,
        types: [...new Set(z.mons.flatMap((x) => [x.t1, x.t2]).filter(Boolean))],
        img: sprite(m), tier: m.tier || '', loot: [...new Set(z.mons.flatMap((x) => x.loot))], who: z.mons.map((x) => x.name).join(', '),
      };
    });
  } else {
    d._areas = d.hunts.map((h) => ({
      name: h.name, region: REGIAO_AFK[h.region] || h.region, lv: h.lv, types: h.types, tier: '',
      lvs: h.lvs, badge: h.badge, loot: [], who: h.name.split(' · ')[0], main: h.main, img: h.main ? `https://pokeafk.io/assets/mon/front/${h.main}.png` : '',
    }));
  }
  return d._areas;
}

function sprite(m) {
  const sp = (hunt.data && hunt.data.sprites) || {};
  if (!m) return '';
  return sp[String(m.arte || '').toLowerCase()] || sp[hnorm(m.name).replace(/[^a-z0-9]+/g, '-')] || sp[hnorm(m.name).replace(/[^a-z0-9]+/g, '')] || '';
}

function forte() { return (hunt.data && hunt.data.chart && Object.keys(hunt.data.chart).length) ? hunt.data.chart : FORTE_PADRAO; }

// Tipos de uma espécie pelo nome (Pokemoon) ou pelo número (PokeAFK).
function especies() {
  const d = hunt.data;
  if (!d) return [];
  if (d._esp) return d._esp;
  const map = new Map();
  if (d.game === 'pokemoon') {
    for (const z of d.zones) {
      for (const m of z.mons) {
        const k = hnorm(m.name);
        const cur = map.get(k);
        if (!cur || z.lv < cur.lv) map.set(k, { name: m.name, types: [m.t1, m.t2].filter(Boolean), lv: z.lv, area: z.name, tier: m.tier, img: sprite(m) });
      }
    }
  } else {
    for (const h of d.hunts) {
      const nome = h.name.split(' · ')[0];
      const k = hnorm(nome);
      const cur = map.get(k);
      if (!cur || h.lv < cur.lv) map.set(k, { name: nome, types: h.types, lv: h.lv, area: h.name, dex: h.main, img: h.main ? `https://pokeafk.io/assets/mon/front/${h.main}.png` : '' });
    }
  }
  d._esp = [...map.values()];
  return d._esp;
}

// Vantagem: um tipo seu é forte contra um tipo do selvagem.
// Desvantagem: um tipo do selvagem é forte contra um tipo seu (o mesmo tipo
// dos dois lados não conta por si só).
function confronto(meus, deles) {
  const F = forte();
  const adv = []; const des = [];
  for (const a of meus) for (const b of deles) if ((F[a] || []).includes(b)) adv.push([a, b]);
  for (const b of deles) {
    if (meus.includes(b)) continue;
    for (const a of meus) if ((F[b] || []).includes(a)) des.push([b, a]);
  }
  return { adv, des };
}

// ---------- Plano: nota de cada área num nível ----------
function nota(a, nivel, meus, obj) {
  let s = nivel > 0 ? a.lv / nivel : 0;
  if (meus.length) {
    const c = confronto(meus, a.types);
    if (c.adv.length) s += 0.15;
    if (c.des.length) s -= 0.5;
  }
  if (obj === 'tier' && nivel >= 200 && a.tier === 'SR') s += SR_BONUS;
  return s;
}

function filtrados(f) {
  return areas().filter((a) => (!f.region || a.region === f.region));
}

function escolher(lista, nivel, meus, f) {
  let best = null; let bs = -Infinity;
  for (const a of lista) {
    if (a.lv > nivel) continue;
    if (!f.incluiDes && meus.length && confronto(meus, a.types).des.length) continue;
    if (f.obj === 'adv' && meus.length && !confronto(meus, a.types).adv.length) continue;
    const s = nota(a, nivel, meus, f.obj);
    if (s > bs) { bs = s; best = a; }
  }
  return best;
}

function rota(f) {
  const lista = filtrados(f);
  const de = Math.max(1, f.nivel);
  const ate = Math.max(de, f.ate);
  const marcos = [...new Set([de, ...lista.map((a) => a.lv).filter((l) => l > de && l <= ate)])].sort((x, y) => x - y);
  const out = [];
  for (let i = 0; i < marcos.length; i++) {
    const a = escolher(lista, marcos[i], f.meus, f);
    if (!a) continue;
    const ult = out[out.length - 1];
    if (ult && ult.a === a) continue;
    if (ult) ult.ate = marcos[i] - 1;
    out.push({ de: marcos[i], ate, a });
  }
  return out.slice(0, 40);
}

function topAgora(f, n = 5) {
  const lista = filtrados(f).filter((a) => a.lv <= f.nivel && (f.incluiDes || !f.meus.length || !confronto(f.meus, a.types).des.length));
  return lista.map((a) => ({ a, s: nota(a, f.nivel, f.meus, f.obj) })).sort((x, y) => y.s - x.s).slice(0, n).map((x) => x.a);
}

// ---------- Leitura da conta (nível e time) ----------
const LER = {
  pokemoon: `(() => {
    if (location.hostname !== 'idlepokemoon.com.br') return null;
    const s = typeof window.IPM_ESTADO === 'function' ? window.IPM_ESTADO() : null;
    if (!s || !s.player) return null;
    const team = (Array.isArray(s.team) ? s.team : []).slice(0, 6).map((p) => ({ name: String(p.name || ''), types: [p.type1, p.type2].filter((t) => t && t !== 'none'), ativo: s.activeId != null && String(p.id) === String(s.activeId) }));
    const h = s.hunt && typeof s.hunt === 'object' ? s.hunt : null;
    const xph = h && h.secs > 60 && h.xp > 0 ? Math.round(h.xp / h.secs * 3600) : null;
    return { nivel: Number(s.player.level) || null, team, xph };
  })()`,
  pokeafk: `(() => {
    if (location.hostname !== 'pokeafk.io') return null;
    const b = document.querySelector('.hud-active-button');
    const m = b && /Resumo de (.+?),\\s*n[ií]vel\\s*(\\d+)/i.exec(b.getAttribute('aria-label') || '');
    const img = b && b.querySelector('img.front');
    const dex = img && /\\/mon\\/front\\/(\\d+)/.exec(img.getAttribute('src') || '');
    if (!m) return null;
    return { nome: m[1], nivel: Number(m[2]), dex: dex ? Number(dex[1]) : null };
  })()`,
};

async function lerConta(p) {
  const v = p && views.get(p.id);
  // Conta pausada não responde: nem tenta. E nunca espera mais de 4 s.
  if (!v || !v.ready || p.cpu === 'frozen') return null;
  const r = await Promise.race([
    v.wv.executeJavaScript(LER[hunt.game]).catch(() => null),
    new Promise((res) => setTimeout(() => res(null), 4000)),
  ]);
  if (!r) return null;
  if (hunt.game === 'pokeafk') {
    const e = especies().find((x) => x.dex === r.dex) || especies().find((x) => hnorm(x.name) === hnorm(r.nome));
    return { nivel: r.nivel, team: [{ name: r.nome, types: e ? e.types : [], ativo: true }] };
  }
  return r;
}

// ---------- Tela ----------
function linhaArea(a, meus, extra = '') {
  const c = meus.length ? confronto(meus, a.types) : { adv: [], des: [] };
  const tag = c.des.length ? `<span class="htag bad" title="${esc(c.des.map(([x, y]) => `${TIPOS[x]} é forte contra ${TIPOS[y]}`).join('; '))}">⚠ Desvantagem</span>`
    : c.adv.length ? `<span class="htag good" title="${esc(c.adv.map(([x, y]) => `${TIPOS[x]} é forte contra ${TIPOS[y]}`).join('; '))}">✔ Vantagem</span>` : (meus.length ? '<span class="htag">Neutro</span>' : '');
  const nivel = a.lvs && a.lvs.length === 2 ? `Nv. ${a.lvs[0]}–${a.lvs[1]} · rec. ${a.lv}` : `Nv. ${hfmt(a.lv)}`;
  const tier = a.tier ? `<span class="tier t-${esc(a.tier)}">Tier ${esc(a.tier)}</span>` : '';
  const ins = a.badge ? ` · ${a.badge} insígnia${a.badge > 1 ? 's' : ''}` : '';
  const drops = a.loot.length ? `<details class="hdrops"><summary>🎒 Drops possíveis (${a.loot.length})</summary><div>${a.loot.map((l) => `<span>${esc(l)}</span>`).join('')}</div></details>` : '';
  const cls = c.des.length ? ' bad' : c.adv.length ? ' good' : '';
  const img = a.img ? `<img class="hspr" src="${esc(a.img)}" alt="" loading="lazy">` : '<span class="hspr"></span>';
  return `<div class="harea${cls}">${img}<div class="hinfo">${extra}<div class="hhead"><b>${esc(a.name)}</b>${tier}${tag}</div>
    <div class="hsub">${esc(a.who)} · ${esc(a.region)} · ${nivel}${ins}</div><div class="htypes">${a.types.map(tipoChip).join('')}</div>${drops}</div></div>`;
}

function formPlano() {
  const f = $('#hunt-body');
  const g = (n) => f.querySelector(`[name="${n}"]`);
  const meus = [...f.querySelectorAll('.hmeus input:checked')].map((i) => i.value);
  return {
    nivel: Math.max(1, Number(g('nivel').value) || 1), ate: Math.max(1, Number(g('ate').value) || 1),
    region: g('region').value, obj: g('obj').value, incluiDes: g('incluiDes').checked, meus,
  };
}

function regioes() { return [...new Set(areas().map((a) => a.region))].sort(); }

function tiposMarcaveis(sel) {
  return Object.keys(TIPOS).map((t) => `<label class="tpick" style="--c:${COR[t]}"><input type="checkbox" value="${t}"${sel.includes(t) ? ' checked' : ''}><span>${TIPOS[t]}</span></label>`).join('');
}

function renderPlano() {
  const me = hunt.me || {};
  const nivel = me.nivel || 1;
  const ativo = (me.team || []).find((x) => x.ativo) || (me.team || [])[0];
  const meus = ativo ? ativo.types : [];
  const time = (me.team || []).map((p, i) => `<button type="button" class="btn small" data-poke="${i}">${esc(p.name)}</button>`).join('');
  $('#hunt-body').innerHTML = `
    <div class="hgrid">
      <label class="field">Objetivo
        <select name="obj">
          <option value="xp">XP · área de maior nível que você já pega</option>
          ${hunt.game === 'pokemoon' ? '<option value="tier">Farm · prioridade SR a partir do nível 200</option>' : ''}
          <option value="adv">Só áreas com vantagem de tipo</option>
        </select></label>
      <label class="field">Pokémon (para os tipos)
        <input name="poke" list="hunt-especies" placeholder="Digite o nome do Pokémon" value="${esc(ativo ? ativo.name : '')}"></label>
      <label class="field">${hunt.game === 'pokemoon' ? 'Seu nível de treinador' : 'Nível do seu Pokémon'}
        <input type="number" name="nivel" min="1" value="${nivel}"></label>
      <label class="field">Planejar até o nível
        <input type="number" name="ate" min="1" value="${nivel + (hunt.game === 'pokemoon' ? 100 : 30)}"></label>
      <label class="field">Região
        <select name="region"><option value="">Todas as regiões</option>${regioes().map((r) => `<option>${esc(r)}</option>`).join('')}</select></label>
      <div class="field">Seu time ${time ? '' : '<span class="muted">(abra a conta para ler)</span>'}<div class="hteam">${time}</div></div>
    </div>
    <div class="field">Tipos do seu Pokémon<div class="hmeus">${tiposMarcaveis(meus)}</div></div>
    <label class="check"><input type="checkbox" name="incluiDes"> <span>⚠ Incluir áreas com desvantagem de tipo</span></label>
    ${me.xph ? `<p class="hint">Sua caçada agora rende cerca de <b>${hfmt(me.xph)} XP/h</b>.</p>` : ''}
    <div class="hout" id="hunt-out"></div>
    <datalist id="hunt-especies">${especies().map((e) => `<option value="${esc(e.name)}">`).join('')}</datalist>`;
  const body = $('#hunt-body');
  const tiposDe = (nome) => { const e = especies().find((x) => hnorm(x.name) === hnorm(nome)); return e ? e.types : null; };
  const marcar = (ts) => { for (const i of body.querySelectorAll('.hmeus input')) i.checked = ts.includes(i.value); };
  body.querySelector('[name="poke"]').addEventListener('change', (e) => { const t = tiposDe(e.target.value); if (t) { marcar(t); calcPlano(); } });
  for (const b of body.querySelectorAll('[data-poke]')) {
    b.addEventListener('click', () => { const p = me.team[Number(b.dataset.poke)]; body.querySelector('[name="poke"]').value = p.name; marcar(p.types); calcPlano(); });
  }
  body.addEventListener('input', (e) => { if (e.target.name !== 'poke') calcPlano(); });
  calcPlano();
}

function calcPlano() {
  const f = formPlano();
  const out = $('#hunt-out');
  if (!out) return;
  const agora = topAgora(f);
  const r = rota(f);
  const nomeTipos = f.meus.length ? f.meus.map((t) => TIPOS[t]).join('/') : 'sem tipo marcado';
  const pk = $('#hunt-body').querySelector('[name="poke"]');
  const esp = pk && especies().find((x) => hnorm(x.name) === hnorm(pk.value));
  const forteContra = [...new Set(f.meus.flatMap((t) => forte()[t] || []))];
  const fracoContra = Object.keys(TIPOS).filter((t) => !f.meus.includes(t) && f.meus.some((m) => (forte()[t] || []).includes(m)));
  const card = `<div class="hme">${esp && esp.img ? `<img class="hspr big" src="${esc(esp.img)}" alt="">` : ''}<div><div class="hhead"><b>${esc(pk && pk.value ? pk.value : 'Seu Pokémon')}</b>${f.meus.map(tipoChip).join('')}</div>
    <div class="hsub">Forte contra: ${forteContra.length ? forteContra.map(tipoChip).join('') : '—'}</div>
    <div class="hsub">Cuidado com: ${fracoContra.length ? fracoContra.map(tipoChip).join('') : '—'}</div></div></div>`;
  out.innerHTML = `${card}
    <h3>Melhores agora · nível ${hfmt(f.nivel)} <span class="muted">(${esc(nomeTipos)})</span></h3>
    ${agora.length ? agora.map((a) => linhaArea(a, f.meus)).join('') : '<p class="muted">Nenhuma área até o seu nível com esses filtros.</p>'}
    <h3>Rota por nível até ${hfmt(f.ate)}</h3>
    ${r.length ? r.map((x) => linhaArea(x.a, f.meus, `<div class="hstep">Nv. ${hfmt(x.de)} → ${hfmt(x.ate)}</div>`)).join('') : '<p class="muted">Sem rota com esses filtros.</p>'}
    <p class="hint muted">Escolhe a área de maior nível que você já pega, evitando desvantagem de tipo${f.obj === 'tier' ? ' e dando preferência a áreas SR a partir do nível 200' : ''}. ${hunt.game === 'pokemoon' ? 'No Moon, desvantagem de tipo diminui o seu dano e aumenta o que você recebe.' : ''}</p>`;
}

function renderDrop() {
  $('#hunt-body').innerHTML = `
    <div class="hgrid">
      <label class="field">Nome do drop<input name="q" list="hunt-itens" placeholder="Ex.: fire stone, escama molhada, orvalho"></label>
      <label class="field">Região<select name="region"><option value="">Todas as regiões</option>${regioes().map((r) => `<option>${esc(r)}</option>`).join('')}</select></label>
      <label class="field">Até o nível (opcional)<input type="number" name="ate" min="1" placeholder="Todos" value="${hunt.me && hunt.me.nivel ? hunt.me.nivel : ''}"></label>
    </div><div class="hout" id="hunt-out"><p class="muted">Digite um drop para começar.</p></div>
    <datalist id="hunt-itens">${[...new Set(areas().flatMap((a) => a.loot))].sort().map((l) => `<option value="${esc(l)}">`).join("")}</datalist>`;
  const body = $('#hunt-body');
  body.addEventListener('input', () => {
    const q = hnorm(body.querySelector('[name="q"]').value);
    const reg = body.querySelector('[name="region"]').value;
    const ate = Number(body.querySelector('[name="ate"]').value) || Infinity;
    const out = $('#hunt-out');
    if (q.length < 2) { out.innerHTML = '<p class="muted">Digite um drop para começar.</p>'; return; }
    const achou = areas().filter((a) => a.lv <= ate && (!reg || a.region === reg) && a.loot.some((l) => hnorm(l).includes(q))).sort((x, y) => y.lv - x.lv).slice(0, 60);
    out.innerHTML = achou.length
      ? `<p class="hint">${achou.length} área(s), da de maior nível para a menor.</p>${achou.map((a) => linhaArea(a, [], `<div class="hstep">${esc(a.loot.filter((l) => hnorm(l).includes(q)).join(' · '))}</div>`)).join('')}`
      : '<p class="muted">Nenhuma área com esse drop nesses filtros.</p>';
  });
}

function renderTipagem() {
  $('#hunt-body').innerHTML = `<p class="hint">1 tipo: todos os Pokémon que têm esse tipo (sozinho ou com outro). 2 tipos: só os que têm os dois.</p>
    <div class="hmeus">${tiposMarcaveis([])}</div><div class="hout" id="hunt-out"><p class="muted">Escolha um tipo.</p></div>`;
  const body = $('#hunt-body');
  body.addEventListener('change', () => {
    const sel = [...body.querySelectorAll('.hmeus input:checked')].map((i) => i.value);
    const out = $('#hunt-out');
    if (!sel.length) { out.innerHTML = '<p class="muted">Escolha um tipo.</p>'; return; }
    // 1 tipo: tem esse tipo. 2 ou mais: tem dois tipos e os dois estão entre os marcados.
    const r = especies().filter((e) => (sel.length === 1 ? e.types.includes(sel[0]) : e.types.length === 2 && e.types.every((t) => sel.includes(t))))
      .sort((x, y) => x.lv - y.lv || x.name.localeCompare(y.name));
    const nome = sel.map((t) => TIPOS[t]).join(' + ');
    out.innerHTML = r.length
      ? `<p class="hint">${r.length} Pokémon ${sel.length === 1 ? `com ${esc(nome)}` : `${esc(nome)}`}, do menor nível de hunt para o maior.</p><div class="tmgrid">
        ${r.map((e) => `<div class="tmcard pkcard" style="--c:${COR[e.types[0]] || '#888'}">${e.img ? `<img class="hspr" src="${esc(e.img)}" alt="" loading="lazy">` : '<span class="hspr"></span>'}
          <div class="tminfo"><b>${esc(e.name)}</b><div class="tmtags">${e.types.map(tipoChip).join('')}${e.tier ? `<span class="tier t-${esc(e.tier)}">${esc(e.tier)}</span>` : ''}</div>
          <div class="hsub">Hunt a partir do Nv. ${hfmt(e.lv)}</div><div class="hsub" title="${esc(e.area)}">${esc(e.area)}</div></div></div>`).join('')}</div>`
      : `<p class="muted">Nenhum Pokémon ${esc(nome)}.</p>`;
  });
}

// Disco de TM desenhado na cor do tipo (o jogo não tem imagem avulsa do TM).
const discoTM = (t) => `<svg class="tmdisc" viewBox="0 0 48 48" style="--c:${COR[t] || '#888'}" aria-hidden="true">
  <circle cx="24" cy="24" r="21" fill="var(--c)"/><circle cx="24" cy="24" r="21" fill="url(#tmbrilho)"/>
  <circle cx="24" cy="24" r="14" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1.5"/>
  <circle cx="24" cy="24" r="6" fill="#11131a" stroke="rgba(255,255,255,.6)" stroke-width="1.5"/>
  <path d="M12 14 A16 16 0 0 1 22 8" stroke="rgba(255,255,255,.75)" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`;
const ORDEM_TIER = ['SSR', 'S', 'SR', 'A', 'B', 'C'];
const tierIdx = (t) => { const i = ORDEM_TIER.indexOf(String(t)); return i < 0 ? 99 : i; };

function renderTMs() {
  const tms = (hunt.data && hunt.data.tms) || [];
  const tipos = [...new Set(tms.map((t) => t.type))].filter(Boolean).sort((x, y) => String(TIPOS[x] || x).localeCompare(String(TIPOS[y] || y)));
  const tiers = ORDEM_TIER.filter((t) => tms.some((x) => x.tier === t));
  $('#hunt-body').innerHTML = `<svg width="0" height="0" style="position:absolute"><defs><radialGradient id="tmbrilho" cx="35%" cy="30%" r="75%">
      <stop offset="0" stop-color="#fff" stop-opacity=".45"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs></svg>
    <div class="hgrid">
      <label class="field">Buscar golpe<input name="q" placeholder="Ex.: Psychic, Earthquake"></label>
      <label class="field">Tier<select name="tier"><option value="">Todos</option>${tiers.map((t) => `<option>${t}</option>`).join('')}</select></label>
    </div>
    <div class="hmeus"><label class="tpick" style="--c:#9a80ff"><input type="radio" name="tmt" value="" checked><span>Todos</span></label>${tipos.map((t) => `<label class="tpick" style="--c:${COR[t] || '#888'}"><input type="radio" name="tmt" value="${t}"><span>${esc(TIPOS[t] || t)}</span></label>`).join('')}</div>
    <div class="hout" id="hunt-out"></div>`;
  const body = $('#hunt-body');
  const desenhar = () => {
    const t = (body.querySelector('[name="tmt"]:checked') || {}).value || '';
    const tier = body.querySelector('[name="tier"]').value;
    const q = hnorm(body.querySelector('[name="q"]').value);
    const r = tms.filter((x) => (!t || x.type === t) && (!tier || x.tier === tier) && (!q || hnorm(x.move).includes(q)))
      .sort((a, b) => tierIdx(a.tier) - tierIdx(b.tier) || a.move.localeCompare(b.move));
    $('#hunt-out').innerHTML = r.length
      ? `<p class="hint">${r.length} TM${r.length > 1 ? 's' : ''}, do melhor tier para o menor.</p><div class="tmgrid">${r.map((x) => `<div class="tmcard" style="--c:${COR[x.type] || '#888'}">${discoTM(x.type)}<div class="tminfo"><b>${esc(x.move)}</b><div class="tmtags">${tipoChip(x.type)}<span class="tier t-${esc(x.tier)}">${esc(x.tier || '?')}</span></div></div></div>`).join('')}</div>`
      : '<p class="muted">Nenhum TM com esses filtros.</p>';
  };
  body.addEventListener('change', desenhar);
  body.addEventListener('input', desenhar);
  desenhar();
}

const ABAS = {
  pokemoon: [['plan', '🌙 Planejar hunt', renderPlano], ['drop', '🎒 Buscar drop', renderDrop], ['tipo', '◆ Filtro de tipagem', renderTipagem], ['tm', '✦ TMs', renderTMs], ['combo', '🔥 Combos Hardmode', () => renderHmCombos()]],
  pokeafk: [['plan', '🎯 Planejar hunt', renderPlano], ['tipo', '◆ Filtro de tipagem', renderTipagem]],
};

function renderTabs() {
  const abas = ABAS[hunt.game];
  $('#hunt-tabs').innerHTML = abas.map(([k, label]) => `<button type="button" class="btn${hunt.tab === k ? ' on' : ''}" data-tab="${k}">${label}</button>`).join('');
  for (const b of $('#hunt-tabs').querySelectorAll('[data-tab]')) b.addEventListener('click', () => { hunt.tab = b.dataset.tab; renderTabs(); });
  const body = $('#hunt-body');
  body.replaceWith(body.cloneNode(false)); // tira os eventos da aba anterior
  // Só a aba de combos funciona sem os dados do jogo (conta deslogada ou carregando).
  if (!hunt.data && hunt.tab !== 'combo') { $('#hunt-body').innerHTML = `<p class="muted">${esc(hunt.aviso)}</p>`; return; }
  (abas.find(([k]) => k === hunt.tab) || abas[0])[2]();
}

async function carregarConta() {
  const sel = $('#hunt-account');
  const p = cfg.panels.find((x) => x.id === sel.value) || null;
  hunt.me = await lerConta(p);
  const st = $('#hunt-status');
  st.textContent = hunt.me
    ? (hunt.game === 'pokemoon' ? `Nível ${hfmt(hunt.me.nivel)} lido da conta ${p.name}.` : `${hunt.me.team[0].name} nível ${hunt.me.nivel} lido da conta ${p.name}.`)
    : (p && p.cpu === 'frozen' ? `A conta ${p.name} está pausada: digite o nível e o Pokémon (ou tire do Pausado para ler sozinho).` : 'Não deu para ler a conta (ela precisa estar aberta e no jogo). Digite o nível e o Pokémon.');
  renderTabs();
}

// Tenta a conta escolhida e depois as outras do jogo (o Pokemoon pede login).
async function carregarDados(kind, force) {
  const sel = $('#hunt-account');
  const ids = [sel.value, ...[...sel.options].map((o) => o.value)].filter((v, i, a) => v && a.indexOf(v) === i);
  let r = null;
  for (const id of ids.length ? ids : [null]) {
    const p = cfg.panels.find((x) => x.id === id);
    r = await api.huntData(kind, force, p ? p.partition : null).catch((e) => ({ ok: false, why: e.message }));
    if (r && r.ok) return r;
  }
  return r;
}

async function openHunts(gameId, panelId) {
  const g = gameById(gameId);
  const kind = huntKind(g);
  if (!kind) return;
  hunt.game = kind;
  hunt.tab = 'plan';
  hunt.me = null;
  hunt.data = null;
  hunt.aviso = 'Carregando os dados do jogo…';
  $('#hunt-title').textContent = `Caçadas · ${g.name}`;
  const sel = $('#hunt-account');
  const contas = accountsOf(g.id);
  sel.innerHTML = contas.map((p) => `<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('') || '<option value="">(sem conta)</option>';
  if (panelId) sel.value = panelId;
  $('#hunt-base').textContent = '';
  renderTabs();
  $('#hunt-status').textContent = '';
  $('#dlg-hunt').showModal();
  const r = await carregarDados(kind, false);
  if (hunt.game !== kind) return; // abriu a janela de outro jogo enquanto carregava
  if (!r || !r.ok) {
    hunt.aviso = `Não consegui pegar os dados: ${(r && r.why) || 'sem resposta'}.`;
    if (hunt.tab !== 'combo') renderTabs();
    return;
  }
  hunt.data = r.data;
  $('#hunt-base').textContent = kind === 'pokemoon' ? `${hfmt(r.data.zones.length)} áreas · ${hfmt(especies().length)} espécies` : `${hfmt(r.data.hunts.length)} caçadas · ${hfmt(especies().length)} espécies`;
  await carregarConta();
}

function initHunts() {
  if (!$('#dlg-hunt')) return;
  // Imagem que não carregou some (sem ícone quebrado).
  $('#dlg-hunt').addEventListener('error', (e) => { if (e.target && e.target.classList && e.target.classList.contains('hspr')) e.target.style.visibility = 'hidden'; }, true);
  $('#hunt-account').addEventListener('change', carregarConta);
  $('#hunt-reload').addEventListener('click', async () => {
    const r = await carregarDados(hunt.game, true);
    if (r && r.ok) { hunt.data = r.data; toast('Dados do jogo atualizados.'); }
    await carregarConta();
  });
}
