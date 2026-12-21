'use strict';

/* global cfg, $, esc, views, gameKind, accountsOf, motorLigar, motorVerJogo, motorPasseLigado, motorPasseAlternar,
   openRestock, openHunts, openRmt, renderObjPainel */

// Ferramentas do jogo, na aba lateral (no lugar dos Objetivos, que viraram a 2ª aba).
// Cada jogo mostra as suas: no PokeIdle, motor sem navegador, passe diário,
// Compra automática e o Guia de hunt; no Idle Pokemoon e no PokeAFK, as Caçadas.

// ---------------------------------------------------------------- Guia de hunt
// O Grindeck mede, nas suas próprias contas do PokeIdle, quanto XP e ouro cada
// caçada rende por hora (a cada minuto, enquanto a conta fica na mesma caçada).
const GUIA_KEY = 'grindeck-guia-hunt';
const guiaUlt = new Map(); // conta -> { slug, xp, ouro, t }
let guiaOrdem = 'xp';

function guiaLer() { try { return JSON.parse(localStorage.getItem(GUIA_KEY) || '{}') || {}; } catch { return {}; } }
function guiaGravar(g) { try { localStorage.setItem(GUIA_KEY, JSON.stringify(g)); } catch { /* sem espaço */ } }

function guiaSomar(conta, slug, xp, ouro) {
  if (!slug || typeof xp !== 'number' || typeof ouro !== 'number') return;
  const t = Date.now();
  const a = guiaUlt.get(conta);
  guiaUlt.set(conta, { slug, xp, ouro, t });
  if (!a || a.slug !== slug) return;
  const dt = t - a.t; const dx = xp - a.xp; const dg = ouro - a.ouro;
  if (dt < 20000 || dt > 5 * 60000 || dx < 0) return; // pulo, conta parada ou troca de dia
  const g = guiaLer();
  const h = g[slug] || { xp: 0, ouro: 0, ms: 0, contas: [] };
  h.xp += dx; h.ouro += Math.max(0, dg); h.ms += dt;
  if (!h.contas.includes(conta)) h.contas.push(conta);
  h.ult = t;
  g[slug] = h;
  guiaGravar(g);
}

async function guiaAmostrar() {
  if (typeof views === 'undefined') return;
  let motores = [];
  try { motores = (await api.motorLista()) || []; } catch { /* segue */ }
  for (const m of motores) guiaSomar(m.id, m.hunt, m.xp, m.ouro);
  for (const v of views.values()) {
    if (gameKind(v.p) !== 'pokeidle' || v.semNavegador || !v.ready || v.unloaded) continue;
    try {
      const e = await v.wv.executeJavaScript('(() => { const h = window.__multiidlePoke; const e = h && h.eu; return e ? { s: e.huntSlug, x: e.xp, g: e.gold } : null; })()');
      if (e) guiaSomar(v.p.id, e.s, e.x, e.g);
    } catch { /* página ocupada: tenta no próximo minuto */ }
  }
}
setInterval(guiaAmostrar, 60000);

const nomeHunt = (slug) => String(slug).replace(/[-_]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const fmtK = (n) => (n >= 1e9 ? `${(n / 1e9).toFixed(2)} bi` : n >= 1e6 ? `${(n / 1e6).toFixed(1)} mi` : n >= 1e3 ? `${(n / 1e3).toFixed(1)} mil` : String(Math.round(n)));

function guiaHtml() {
  const g = guiaLer();
  const linhas = Object.entries(g).filter(([, h]) => h.ms >= 5 * 60000).map(([slug, h]) => ({ slug, xpH: (h.xp / h.ms) * 3600000, ouroH: (h.ouro / h.ms) * 3600000, min: Math.round(h.ms / 60000), n: h.contas.length }));
  linhas.sort((a, b) => (guiaOrdem === 'ouro' ? b.ouroH - a.ouroH : b.xpH - a.xpH));
  const atual = new Set([...guiaUlt.values()].map((u) => u.slug));
  return `<div class="oa-sec fr-guia"><b>🗺️ Guia de hunt</b>
    <div class="fr-ordem"><button type="button" class="${guiaOrdem === 'xp' ? 'on' : ''}" data-fr-ordem="xp">XP/h</button><button type="button" class="${guiaOrdem === 'ouro' ? 'on' : ''}" data-fr-ordem="ouro">Ouro/h</button></div>
    ${linhas.length ? linhas.slice(0, 12).map((l, i) => `<div class="fr-hunt${atual.has(l.slug) ? ' agora' : ''}" title="${l.min} min medidos em ${l.n} conta(s)">
        <span class="fr-pos">${i + 1}</span><span class="fr-nome">${esc(nomeHunt(l.slug))}</span>
        <small>${guiaOrdem === 'ouro' ? `${fmtK(l.ouroH)} ouro/h` : `${fmtK(l.xpH)} XP/h`}</small></div>`).join('')
      : '<div class="oa-vazio">Medindo… Deixe as contas caçando: cada caçada aparece aqui depois de 5 minutos medidos.</div>'}
    <small class="fr-nota">Medido nas suas contas. ● = onde alguma conta está agora.</small></div>`;
}

// ---------------------------------------------------------------- Presets
// Um clique muda todas as contas do jogo. No PokeIdle o "AFK" usa o motor sem
// navegador; nos outros jogos, o modo Eco. "Jogar" volta tudo ao normal.
const PRESETS = [
  { id: 'afk', nome: '🌙 AFK noite', desc: 'Todas farmando gastando o mínimo: PokeIdle sem navegador (com passe diário), os outros em Eco e mudos.' },
  { id: 'jogar', nome: '🎮 Jogar', desc: 'Volta tudo ao normal: abre o jogo das contas sem navegador e tira do Eco/Pausado.' },
  { id: 'pausar', nome: '⏸️ Pausar tudo', desc: 'Para todas as contas do jogo (quase não usa CPU).' },
];
function presetsHtml(g) {
  return `<div class="oa-sec"><b>Presets em 1 clique</b><div class="fr-presets">${PRESETS.map((p) => `<button type="button" class="fr-item fr-preset" data-fr="preset" data-preset="${p.id}" data-game="${esc(g.id)}" title="${esc(p.desc)}">${p.nome}</button>`).join('')}</div></div>`;
}
async function aplicarPreset(gameId, id) {
  const vs = accountsOf(gameId).map((p) => views.get(p.id)).filter(Boolean);
  for (const v of vs) {
    const idle = gameKind(v.p) === 'pokeidle';
    if (id === 'afk') {
      if (idle && typeof motorLigar === 'function') {
        if (!motorPasseLigado(v)) motorPasseAlternar(v);
        if (!v.semNavegador) await motorLigar(v);
      }
      if (!v.semNavegador) { v.p.muted = true; setPanelCpu(v, 'eco'); }
    } else if (id === 'jogar') {
      if (v.semNavegador) await motorVerJogo(v);
      setPanelCpu(v, 'normal');
    } else if (id === 'pausar') {
      if (v.semNavegador) await motorVerJogo(v);
      setPanelCpu(v, 'frozen');
    }
  }
  save();
  const p = PRESETS.find((x) => x.id === id);
  toast(`${p ? p.nome : 'Preset'} aplicado em ${vs.length} conta(s).`);
  setTimeout(renderObjPainel, 400);
}

// ---------------------------------------------------------------- Ferramentas
function contaLinha(v) {
  const on = !!v.semNavegador;
  return `<div class="fr-conta">
    <span class="fr-nome">${esc(v.p.name)}</span>
    <button type="button" class="fr-btn${on ? ' on' : ''}" data-fr="motor" data-id="${esc(v.p.id)}" title="${on ? 'Voltar para o navegador' : 'Rodar sem navegador (gasta bem menos memória)'}">⚡ Sem navegador${on ? ' ✓' : ''}</button>
    <button type="button" class="fr-btn mini${motorPasseLigado(v) ? ' on' : ''}" data-fr="passe" data-id="${esc(v.p.id)}" title="Sem navegador: resgatar o passe diário sozinho">🎟️</button>
    <button type="button" class="fr-btn mini${v.p.restock && v.p.restock.on ? ' on' : ''}" data-fr="restock" data-id="${esc(v.p.id)}" title="Compra automática (Pokébola, Potion, Revive)">🛒</button>
  </div>`;
}

function ferramentasHtml(jogos) {
  if (!jogos.length) return '<div class="oa-vazio">Abra uma conta para ver as ferramentas do jogo.</div>';
  return jogos.map((g) => {
    const vs = accountsOf(g.id).map((p) => views.get(p.id)).filter(Boolean);
    const k = vs[0] ? gameKind(vs[0].p) : null;
    const tit = (jogos.length > 1 ? `<div class="oa-jogo-tit">${esc(g.name)}</div>` : '') + (vs.length ? presetsHtml(g) : '');
    if (k === 'pokeidle') {
      return `<div class="oa-jogo">${tit}
        <div class="oa-sec"><b>Contas</b><small class="fr-nota">⚡ sem navegador · 🎟️ passe diário sozinho · 🛒 compra automática</small>${vs.map(contaLinha).join('')}</div>
        ${guiaHtml()}</div>`;
    }
    if (k === 'pokemoon' || k === 'pokeafk') {
      return `<div class="oa-jogo">${tit}<div class="oa-sec">
        <button type="button" class="fr-item" data-fr="hunts" data-game="${esc(g.id)}">🗺️ Caçadas boas para o meu nível…</button>
        ${k === 'pokemoon' ? `<button type="button" class="fr-item" data-fr="rmt">💰 Dinheiro real (RMT) das contas…</button>` : ''}
      </div></div>`;
    }
    return `<div class="oa-jogo">${tit}</div>`;
  }).join('');
}

function ferramentasClique(t) {
  const o = t.closest('[data-fr-ordem]');
  if (o) { guiaOrdem = o.dataset.frOrdem; renderObjPainel(); return true; }
  const b = t.closest('[data-fr]');
  if (!b) return false;
  const v = b.dataset.id ? views.get(b.dataset.id) : null;
  const acao = b.dataset.fr;
  const depois = () => setTimeout(renderObjPainel, 300);
  if (acao === 'motor' && v) { (v.semNavegador ? motorVerJogo(v) : motorLigar(v)).then(depois); }
  else if (acao === 'passe' && v) { motorPasseAlternar(v); depois(); }
  else if (acao === 'restock' && v) openRestock(v);
  else if (acao === 'hunts') { const p = accountsOf(b.dataset.game)[0]; openHunts(b.dataset.game, p && p.id); }
  else if (acao === 'rmt') openRmt();
  else if (acao === 'preset') aplicarPreset(b.dataset.game, b.dataset.preset);
  return true;
}
