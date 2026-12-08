'use strict';

/* global cfg, $ */

// ---------------------------------------------------------------------------
// Modo leve dos jogos
//
// Usa o modo econômico que cada jogo já tem, em vez de deixar o jogo
// desenhando a tela toda a 60 quadros por segundo:
//   PokeAFK       opção "economia de bateria" do próprio jogo
//   PokeIdle      modo Ultra (tela de resumo do próprio jogo) e economia
//   Idle Pokemoon modo leve do jogo, mundo coberto (o jogo para de desenhar)
//                 e um cartão com os dados da caçada no lugar da tela
//   Tibidle       "Modo economia", 10 jogadores na tela e sem Gráficos HD
//                 (o jogo aplica na hora, sem recarregar)
//   Grand Line    "Modo light" do jogo: para de desenhar o mundo e pausa o som
// O jogo continua rodando normalmente; só a parte visual fica econômica.
// Liga/desliga no seletor "Modo" (Normal / Eco) da barra de cima ou em
// Configurações > "Modo leve nos jogos". No Normal o jogo volta como estava.
// ---------------------------------------------------------------------------

const SUMMARY_EVERY = 5000;

function gameKind(p) {
  const u = String(p.url || '');
  if (p.gameId === 'pokeafk' || /pokeafk\.io/.test(u)) return 'pokeafk';
  if (p.gameId === 'pokeidle' || /pokeidle\.io/.test(u)) return 'pokeidle';
  if (p.gameId === 'pokemoon' || /idlepokemoon\.com\.br/.test(u)) return 'pokemoon';
  if (p.gameId === 'tibidle' || /tibidle\.com/.test(u)) return 'tibidle';
  if (p.gameId === 'grandline' || /grandline\.idleverse\.online/.test(u)) return 'grandline';
  return null;
}

// Modo leve só nas contas em Eco (botão da conta ou seletor "Modo" de cima).
// Modo leve do jogo: contas em Eco, ou todas no Modo LITE.
const liteOn = (v) => !!v && (v.p.cpu === 'eco' || (typeof liteMode === 'function' && liteMode() && v.p.cpu !== 'frozen')) && !(cfg && cfg.settings && cfg.settings.gameLite === false);

// Opções econômicas de cada jogo. "get"/"set" leem e gravam a opção no
// localStorage do jogo; o valor de antes fica guardado em BACKUP_KEY para o
// modo Normal devolver o jogo como estava.
const BACKUP_KEY = 'multiidle.liteBackup';
const OPTS = {
  pokeafk: {
    host: 'pokeafk.io',
    opts: [{
      id: 'perf', want: 'battery',
      get: `(() => { try { return (JSON.parse(localStorage.getItem('pokeafk.ui.settings') || '{}') || {}).perf ?? null; } catch { return null; } })()`,
      set: `((v) => { let s = {}; try { s = JSON.parse(localStorage.getItem('pokeafk.ui.settings') || '{}') || {}; } catch { s = {}; }
        if (v == null) delete s.perf; else s.perf = v; localStorage.setItem('pokeafk.ui.settings', JSON.stringify(s)); })`,
    }],
  },
  pokeidle: {
    host: 'pokeidle.io',
    opts: ['cfg-ultra', 'cfg-economia'].map((k) => ({
      id: k, want: '1',
      get: `localStorage.getItem('${k}')`,
      set: `((v) => { if (v == null) localStorage.removeItem('${k}'); else localStorage.setItem('${k}', v); })`,
    })),
  },
  pokemoon: {
    host: 'idlepokemoon.com.br',
    opts: [{
      id: 'pmi_cfg_leve', want: '1',
      get: `localStorage.getItem('pmi_cfg_leve')`,
      set: `((v) => { if (v == null) localStorage.removeItem('pmi_cfg_leve'); else localStorage.setItem('pmi_cfg_leve', v); })`,
    }],
  },
  tibidle: {
    host: 'play.tibidle.com',
    legacy: false,
    // O jogo escuta estes eventos e aplica na hora (e avisa o servidor).
    live: ['projeto-t:vista-do-aparelho', 'projeto-t:toggle-hd'],
    opts: [['modo-economia', '1'], ['jogadores-na-tela', '10'], ['hd', '0']].map(([k, want]) => ({
      id: k, want,
      get: `localStorage.getItem('${k}')`,
      set: `((v) => { if (v == null) localStorage.removeItem('${k}'); else localStorage.setItem('${k}', v); })`,
    })),
  },
  grandline: {
    host: 'grandline.idleverse.online',
    legacy: false,
    opts: [{
      id: 'modoLight', want: true,
      get: `(() => { try { return (JSON.parse(localStorage.getItem('gla:settings') || '{}') || {}).modoLight ?? null; } catch { return null; } })()`,
      set: `((v) => { let s = {}; try { s = JSON.parse(localStorage.getItem('gla:settings') || '{}') || {}; } catch { s = {}; }
        if (v == null) delete s.modoLight; else s.modoLight = v; localStorage.setItem('gla:settings', JSON.stringify(s)); })`,
    }],
  },
};

// Liga (on=true) ou devolve (on=false) as opções econômicas do jogo.
// Devolve true quando mudou alguma opção que o jogo só lê ao carregar.
function liteScript(kind, on) {
  const g = OPTS[kind];
  const list = g.opts.map((o) => `{ id: ${JSON.stringify(o.id)}, want: ${JSON.stringify(o.want)}, get: () => ${o.get}, set: ${o.set} }`).join(',\n');
  return `(() => {
    if (location.hostname !== ${JSON.stringify(g.host)}) return false;
    const opts = [${list}];
    let bk = {};
    try { bk = JSON.parse(localStorage.getItem(${JSON.stringify(BACKUP_KEY)}) || '{}') || {}; } catch { bk = {}; }
    // A versão 0.2.0 trocava as opções sem guardar o valor de antes:
    // na primeira vez, o que estiver no valor econômico conta como trocado por nós.
    const legacy = ${g.legacy === false ? 'false' : 'true'} && localStorage.getItem('multiidle.liteDone') !== '1';
    localStorage.setItem('multiidle.liteDone', '1');
    let changed = false;
    for (const o of opts) {
      const cur = o.get();
      if (legacy && !(o.id in bk) && cur === o.want) bk[o.id] = null;
      if (${on ? 'true' : 'false'}) {
        if (cur === o.want) continue;
        if (!(o.id in bk)) bk[o.id] = cur;
        o.set(o.want); changed = true;
      } else {
        if (!(o.id in bk)) continue;
        if (cur === o.want && bk[o.id] !== o.want) { o.set(bk[o.id]); changed = true; }
        delete bk[o.id];
      }
    }
    if (Object.keys(bk).length) localStorage.setItem(${JSON.stringify(BACKUP_KEY)}, JSON.stringify(bk));
    else localStorage.removeItem(${JSON.stringify(BACKUP_KEY)});
    // Jogo que aplica na hora: avisa por evento em vez de recarregar.
    const live = ${JSON.stringify(g.live || [])};
    if (changed && live.length) { for (const ev of live) window.dispatchEvent(new Event(ev)); return false; }
    return changed;
  })()`;
}

// Troca na hora, sem recarregar: usa o mesmo botão (ou função) que a pessoa usaria no
// próprio jogo, deixando o jogo igual ao que ficou gravado pelo liteScript. Devolve true
// só se conferiu que o jogo ficou no modo certo; senão o app recarrega como antes.
const ESPERA = 'const espera = (ms) => new Promise((r) => setTimeout(r, ms));';
const LIVE_APPLY = {
  // Função do próprio jogo (a mesma do botão "Modo leve").
  pokemoon: () => `(() => {
    if (typeof window.modoLeveSet !== 'function') return false;
    window.modoLeveSet(localStorage.getItem('pmi_cfg_leve') === '1');
    return document.documentElement.classList.contains('leve') === (localStorage.getItem('pmi_cfg_leve') === '1');
  })()`,
  // Ligar: a opção "Economia de bateria" das Configurações do jogo. Desligar: "VOLTAR AO JOGO".
  pokeafk: () => `(async () => { ${ESPERA}
    let perf = 'normal';
    try { perf = (JSON.parse(localStorage.getItem('pokeafk.ui.settings') || '{}') || {}).perf || 'normal'; } catch (e) { perf = 'normal'; }
    const quer = perf === 'battery' || perf === 'ultra';
    const html = document.documentElement;
    if (html.classList.contains('hs-saver-on') === quer) return true;
    if (quer) {
      const painel = document.querySelector('.hud-settings-panel');
      if (!painel) return false;
      const b = document.createElement('button');
      b.type = 'button'; b.hidden = true; b.dataset.hsPerf = perf;
      painel.appendChild(b); b.click(); b.remove();
    } else {
      const voltar = document.querySelector('[data-sv="back"]');
      if (!voltar) return false;
      voltar.click();
    }
    await espera(500);
    return html.classList.contains('hs-saver-on') === quer;
  })()`,
  // O jogo marca a página com "modo-economia" e "modo-ultra" e lê as duas opções do
  // localStorage. Os botões do jogo invertem o que está gravado, então antes de apertar
  // o app tira a opção gravada (o liteScript acabou de gravar o valor desejado).
  // Ligar: atalho de economia da caçada e a chave "Ultra" das Configurações.
  // Desligar: os botões "sair" da tela Ultra e da economia.
  pokeidle: () => `(async () => { ${ESPERA}
    const html = document.documentElement;
    const eco = () => html.classList.contains('modo-economia');
    const ultra = () => html.classList.contains('modo-ultra');
    const querEco = localStorage.getItem('cfg-economia') === '1';
    const querUltra = localStorage.getItem('cfg-ultra') === '1';
    const esperar = async (fn, ms) => { const fim = Date.now() + ms; while (Date.now() < fim) { if (fn()) return true; await espera(150); } return fn(); };
    const clicar = (id) => { const b = document.getElementById(id); if (b) b.click(); return !!b; };
    // Desligar primeiro o que não deve ficar.
    if (!querUltra && ultra()) { clicar('ultra-sair'); await esperar(() => !ultra(), 2000); }
    if (!querEco && eco()) { clicar('eco-sair'); await esperar(() => !eco(), 2000); }
    if (querEco && !eco()) {
      localStorage.removeItem('cfg-economia');
      if (!clicar('hunt-eco') && !clicar('arena-eco')) { localStorage.setItem('cfg-economia', '1'); return false; }
      if (!(await esperar(eco, 2000))) { localStorage.setItem('cfg-economia', '1'); return false; }
    }
    if (querUltra && !ultra()) {
      // A chave do Ultra fica nas Configurações do jogo (botão de engrenagem).
      if (!clicar('btn-config')) return false;
      const chave = await esperar(() => document.getElementById('cfg-ultra'), 3000) && document.getElementById('cfg-ultra');
      if (!chave) return false;
      localStorage.removeItem('cfg-ultra');
      chave.click();
      if (!(await esperar(ultra, 3000))) { localStorage.setItem('cfg-ultra', '1'); return false; }
    }
    return eco() === querEco && ultra() === querUltra;
  })()`,
  // A chave "Modo light" das Configurações do jogo.
  grandline: () => `(async () => { ${ESPERA}
    let quer = false;
    try { quer = !!(JSON.parse(localStorage.getItem('gla:settings') || '{}') || {}).modoLight; } catch (e) { quer = false; }
    const chave = document.querySelector('input[data-config="modo-light"]');
    if (!chave) return false;
    if (chave.checked !== quer) chave.click();
    await espera(300);
    return chave.checked === quer;
  })()`,
};

// Pokemoon: cobre o mundo (ou descobre) e lê o resumo da caçada.
const MOON_READ = (cover) => `(() => {
  if (location.hostname !== 'idlepokemoon.com.br' || !/^\\/play/.test(location.pathname)) return { ok: false, where: location.pathname };
  if (typeof window.IPM_COBRE === 'function') window.IPM_COBRE('multiidle', ${cover ? 'true' : 'false'});
  const s = typeof window.IPM_ESTADO === 'function' ? window.IPM_ESTADO() : null;
  if (!s || !s.player) return { ok: false, where: 'carregando' };
  const p = s.player;
  const n = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
  const team = Array.isArray(s.team) ? s.team : [];
  const a = s.active || team.find((x) => s.activeId != null && String(x.id) === String(s.activeId)) || team.find((x) => x.active) || null;
  const h = s.hunt && typeof s.hunt === 'object' ? s.hunt : null;
  const secs = h ? (n(h.secs) != null ? h.secs : (n(h.t0) != null ? (Date.now() - h.t0) / 1000 : null)) : null;
  const loot = h && Array.isArray(h.loot) ? h.loot.reduce((t, i) => t + (n(i.gold) || 0), 0) : 0;
  const zone = (s.inst && (s.inst.nome || s.inst.name)) || (s.zone && (s.zone.name || s.zone.nome)) || '';
  return {
    ok: true,
    trainer: String(p.name || ''), trainerLevel: n(p.level), xpPct: n(p.xpPct), gold: n(p.gold), catches: n(p.catches),
    pokemon: a ? String(a.nick || a.name || a.nome || a.n || '') : '', level: a ? n(a.level) : null,
    rarity: a ? String(a.rarity || '') : '', stars: a ? n(a.estrelas) : null, boost: a ? n(a.boost) : null, boostMax: a ? n(a.boostMax) : null,
    hp: a ? n(a.hp) : null, maxHp: a ? n(a.maxHp) : null, dps: a ? n(a.dps) : null, shiny: !!(a && a.shiny),
    hunt: String(zone || ''), secs,
    xpHour: h && secs > 0 && n(h.xp) != null ? h.xp * 3600 / secs : null,
    kills: h ? n(h.kills) : null, shinies: h ? n(h.shinies) : null,
    goldHour: h && secs > 0 ? ((n(h.gold) || 0) + loot + (n(h.catchGold) || 0) - (n(h.supplyGold) || 0)) * 3600 / secs : null,
    fainted: !!s.fainted,
  };
})()`;

const fmt = (v) => (v == null ? '—' : Math.round(v).toLocaleString('pt-BR'));
const short = (v) => {
  if (v == null) return '—';
  const a = Math.abs(v);
  if (a >= 1e9) return `${(v / 1e9).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} bi`;
  if (a >= 1e6) return `${(v / 1e6).toLocaleString('pt-BR', { maximumFractionDigits: 2 })} mi`;
  if (a >= 1e4) return `${(v / 1e3).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return fmt(v);
};
const dur = (s) => (s == null ? '—' : `${Math.floor(s / 3600)}h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}m`);

// Tibidle: o jogo roda no servidor e a tela só mostra. Coberto, a página
// desenha 1 quadro por segundo em vez de 60; os números vêm da própria tela
// do jogo (barra de nível, ouro e o Analyzer da caçada).
const TIB_READ = (cover) => `(() => {
  if (location.hostname !== 'play.tibidle.com') return { ok: false, where: 'site' };
  if (!window.__miRaf) { window.__miRaf = window.requestAnimationFrame; window.__miCaf = window.cancelAnimationFrame; }
  if (${cover ? 'true' : 'false'}) {
    if (!window.__miLento) {
      window.__miLento = true;
      window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 1000);
      window.cancelAnimationFrame = (id) => clearTimeout(id);
    }
  } else if (window.__miLento) {
    window.__miLento = false;
    window.requestAnimationFrame = window.__miRaf;
    window.cancelAnimationFrame = window.__miCaf;
  }
  const el = (id) => document.querySelector('[data-testid="' + id + '"]');
  const t = (id, sub) => { let e = el(id); if (e && sub) e = e.querySelector(sub); const s = e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; return s || null; };
  const nivel = t('rail-level-n');
  const ouro = t('hud-gold');
  if (nivel == null && ouro == null) return { ok: false, where: document.querySelector('input[type="password"]') ? 'login' : 'carregando' };
  return {
    ok: true, nivel, ouro, falta: t('rail-level-falta'),
    xpH: t('analyzer-taxa-xp'), rawH: t('analyzer-taxa-expraw'), lucroH: t('analyzer-balance'),
    lucro: t('analyzer-lucro-atual'), sessao: t('analyzer-session', 'b'), boost: t('analyzer-boost'),
    hunt: t('explore-ultima-hunt-nome'), analyzer: !!el('analyzer-taxas'),
  };
})()`;

function tibSummaryEl(v) {
  return summaryEl(v, `
    <div class="gs-head">
      <div><b class="gs-trainer">${esc(v.p.name || 'Tibidle')}</b><small class="gs-sub">Lendo o jogo…</small></div>
    </div>
    <div class="gs-grid">
      <div><span>Nível</span><b data-k="nivel">—</b></div>
      <div><span>Ouro</span><b data-k="ouro">—</b></div>
      <div><span>EXP/h</span><b data-k="xpH">—</b></div>
      <div><span>EXP raw/h</span><b data-k="rawH">—</b></div>
      <div><span>Lucro/h</span><b data-k="lucroH">—</b></div>
      <div><span>Lucro atual</span><b data-k="lucro">—</b></div>
      <div><span>Sessão</span><b data-k="sessao">—</b></div>
      <div><span>Última hunt</span><b data-k="hunt">—</b></div>
    </div>
    <small class="gs-foot">Modo leve: o personagem continua caçando no servidor; a tela quase não desenha.</small>`);
}

function paintTib(box, d) {
  if (!d || !d.ok) {
    $('.gs-sub', box).textContent = d && d.where === 'site' ? 'Entre no jogo (Jogar) para ver o resumo'
      : d && d.where === 'login' ? 'Faça o login: clique em "Ver jogo" no topo da conta' : 'Lendo o jogo…';
    return;
  }
  $('.gs-sub', box).textContent = [d.falta, d.boost].filter(Boolean).join(' · ')
    || (d.analyzer ? '' : 'Abra o Analyzer no jogo para ver EXP/h e lucro');
  for (const k of ['nivel', 'ouro', 'xpH', 'rawH', 'lucroH', 'lucro', 'sessao', 'hunt']) $(`[data-k="${k}"]`, box).textContent = d[k] || '—';
}

function summaryEl(v, html) {
  let box = $('.game-summary', v.el);
  if (box) return box;
  box = document.createElement('div');
  box.className = 'game-summary';
  box.innerHTML = html || `
    <div class="gs-head">
      <div><b class="gs-trainer">—</b><small class="gs-sub">Lendo o jogo…</small></div>
    </div>
    <div class="gs-poke"><b class="gs-pokemon">Aguardando Pokémon</b><small class="gs-level">Nível —</small></div>
    <div class="gs-hp"><span>Vida</span><span class="gs-hptext">—</span><i><em class="gs-hpbar"></em></i></div>
    <div class="gs-grid">
      <div><span>Hunt</span><b data-k="hunt">—</b></div>
      <div><span>XP do treinador</span><b data-k="xpPct">—</b></div>
      <div><span>XP/h</span><b data-k="xpHour">—</b></div>
      <div><span>DPS</span><b data-k="dps">—</b></div>
      <div><span>Sessão</span><b data-k="secs">—</b></div>
      <div><span>Abates</span><b data-k="kills">—</b></div>
      <div><span>Capturas totais</span><b data-k="catches">—</b></div>
      <div><span>Ouro</span><b data-k="gold">—</b></div>
      <div><span>Shinies</span><b data-k="shinies">—</b></div>
      <div><span>Saldo por hora</span><b data-k="goldHour">—</b></div>
      <div class="gs-rmt"><span>Dinheiro real (RMT)</span><b data-k="rmt">—</b></div>
    </div>
    <small class="gs-foot">Modo leve: o jogo continua caçando sem desenhar a tela.</small>`;
  $('.panel-body', v.el).appendChild(box);
  return box;
}

// Jogos com resumo: o botão de modo do cabeçalho vira "Resumo" / "Ver jogo".
// Resumo = modo econômico da conta; Ver jogo = Normal. O seletor "Modo" de
// cima continua ligando/tirando o resumo de todas.
function resumoBtn(v) {
  if (!SUMMARY_KINDS.includes(gameKind(v.p)) || (cfg && cfg.settings && cfg.settings.gameLite === false)) return null;
  return liteOn(v) && !v.showGame
    ? { text: '🎮 Ver jogo', title: 'Mostrar o jogo (sai do modo resumo)' }
    : { text: '📋 Resumo', title: 'Modo resumo: cobre o jogo com o resumo e economiza CPU' };
}

function toggleResumo(v) {
  const lite = typeof liteMode === 'function' && liteMode();
  if (liteOn(v) && !v.showGame) {
    // Saindo do resumo: volta ao Normal (no Modo LITE só mostra o jogo).
    if (v.p.cpu === 'eco' && !lite) { v.showGame = false; setPanelCpu(v, 'normal'); } else { v.showGame = true; renderMoon(v); }
  } else if (liteOn(v)) {
    v.showGame = false; renderMoon(v);
  } else {
    v.showGame = false; setPanelCpu(v, 'eco');
  }
}

function paintSummary(box, d) {
  if (!d || !d.ok) {
    $('.gs-sub', box).textContent = d && d.where === '/' ? 'Entre no jogo (Jogar) para ver o resumo' : 'Lendo o jogo…';
    return;
  }
  $('.gs-trainer', box).textContent = d.trainer || '—';
  $('.gs-sub', box).textContent = d.trainerLevel != null ? `Treinador nível ${fmt(d.trainerLevel)}${d.fainted ? ' · Pokémon desmaiado' : ''}` : '';
  $('.gs-pokemon', box).textContent = d.pokemon ? `${d.pokemon}${d.shiny ? ' ✨' : ''}` : 'Aguardando Pokémon';
  // No Pokemoon o Pokémon não tem nível: mostra raridade, estrelas e boost.
  $('.gs-level', box).textContent = d.level != null ? `Nível ${fmt(d.level)}`
    : [d.rarity, d.stars != null ? `★${d.stars}` : '', d.boost != null ? `Boost ${d.boost}/${d.boostMax != null ? d.boostMax : '?'}` : ''].filter(Boolean).join(' · ') || '—';
  const pct = d.hp != null && d.maxHp ? Math.max(0, Math.min(100, (d.hp / d.maxHp) * 100)) : 0;
  $('.gs-hptext', box).textContent = d.hp != null && d.maxHp ? `${fmt(d.hp)} / ${fmt(d.maxHp)}` : '—';
  $('.gs-hpbar', box).style.width = `${pct}%`;
  const val = {
    hunt: d.hunt || '—',
    xpPct: d.xpPct != null ? `${d.xpPct}%` : '—',
    xpHour: d.xpHour != null ? `${short(d.xpHour)}/h` : '—',
    dps: short(d.dps),
    secs: dur(d.secs),
    kills: fmt(d.kills),
    catches: fmt(d.catches),
    gold: short(d.gold),
    shinies: fmt(d.shinies),
    goldHour: d.goldHour != null ? `${short(d.goldHour)}/h` : '—',
    rmt: typeof rmtHora === 'function' && rmtHora(d.goldHour) != null ? `${brl(rmtHora(d.goldHour))}/h` : '—',
  };
  for (const [k, t] of Object.entries(val)) $(`[data-k="${k}"]`, box).textContent = t;
}

// Jogos com cartão de resumo no lugar da tela (Pokemoon e Tibidle).
const SUMMARY_KINDS = ['pokemoon', 'tibidle'];

async function renderMoon(v) {
  const tib = gameKind(v.p) === 'tibidle';
  const on = liteOn(v) && SUMMARY_KINDS.includes(gameKind(v.p));
  const box = on ? (tib ? tibSummaryEl(v) : summaryEl(v)) : $('.game-summary', v.el);
  const cover = on && !v.showGame;
  v.el.classList.toggle('gs-on', cover);
  v.el.classList.toggle('gs-game', on && !!v.showGame);
  if (box) box.hidden = !cover;
  if (typeof refreshHead === 'function') refreshHead(v);
  if (!v.ready) return;
  const d = await v.wv.executeJavaScript(tib ? TIB_READ(cover) : MOON_READ(cover)).catch(() => null);
  if (box && cover) (tib ? paintTib : paintSummary)(box, d);
}

// Chamado a cada carregamento do painel.
async function applyGameLite(v) {
  const kind = gameKind(v.p);
  if (!kind) return;
  clearInterval(v.moonTimer);
  v.moonTimer = null;
  const on = liteOn(v);
  // Entrou no modo resumo (pelo botão ou pelo "Modo" de cima): mostra o resumo.
  if (v.liteState !== on) v.showGame = false;
  v.liteState = on;
  const changed = await v.wv.executeJavaScript(liteScript(kind, on)).catch(() => false);
  // Opção que o jogo só lê ao abrir: tenta trocar na hora pelo próprio jogo; se não der,
  // recarrega uma vez.
  if (changed && !v.liteReloaded) {
    const naHora = LIVE_APPLY[kind] ? await v.wv.executeJavaScript(LIVE_APPLY[kind]()).catch(() => false) : false;
    if (!naHora) { v.liteReloaded = true; v.wv.reload(); return; }
  }
  if (!on) { if (SUMMARY_KINDS.includes(kind)) renderMoon(v); return; }
  if (SUMMARY_KINDS.includes(kind)) {
    renderMoon(v);
    v.moonTimer = setInterval(() => renderMoon(v), typeof liteMode === 'function' && liteMode() ? 15000 : SUMMARY_EVERY);
  }
}

// Ligou/desligou nas Configurações: reaplica em todos os painéis.
function applyGameLiteAll() {
  if (typeof views === 'undefined') return;
  for (const v of views.values()) { v.liteReloaded = false; if (v.ready && v.p.cpu !== 'frozen') applyGameLite(v); }
}

// A conta mudou de Normal para Eco (ou o contrário): troca o modo do jogo.
function syncGameLite(v) {
  if (!gameKind(v.p) || !v.ready || v.p.cpu === 'frozen' || v.liteState === liteOn(v)) return;
  v.liteReloaded = false;
  applyGameLite(v);
}
