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
  if (p.gameId === 'huntera' || /huntera\.com\.br/.test(u)) return 'huntera';
  return null;
}

// Modo leve só nas contas em Eco (botão da conta ou seletor "Modo" de cima).
// Modo leve do jogo: contas em Eco, ou todas no Modo LITE.
// Também as contas no Eco automático (fora da tela, Início, Painel + Jogo, Só Painel, app
// minimizado): com o cartão de resumo à frente, o jogo fica no modo econômico dele.
const liteOn = (v) => !!v && v.p.cpu !== 'frozen'
  && (v.p.cpu === 'eco' || (typeof liteMode === 'function' && liteMode()) || (!!v.offscreen && !!(cfg && cfg.settings && cfg.settings.ecoOffscreen)))
  && !(cfg && cfg.settings && cfg.settings.gameLite === false);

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
  if (!g) return 'false'; // jogo sem opção econômica própria (Huntera): só o cartão cobre a tela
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
  if (${cover === null ? 'false' : 'true'} && typeof window.IPM_COBRE === 'function') window.IPM_COBRE('multiidle', ${cover ? 'true' : 'false'});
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
    xp: n(p.xp), xpNext: n(p.xpNext),
    loot: h && Array.isArray(h.loot) ? h.loot.filter((i) => i && i.name).map((i) => ({ name: String(i.rot || i.name), key: String(i.name), count: n(i.count) || 0, gold: n(i.gold) || 0 })).sort((x, y) => y.gold - x.gold || y.count - x.count).slice(0, 12) : [],
    lootGold: h ? n(h.lootGold) : null,
    buffs: {
      mult: s.boostMults ? n(s.boostMults.xp) : null,
      outfit: p.outfitBonus ? n(p.outfitBonus.xp) : null,
      guild: p.guild ? n(p.guild.xpBonus) : null,
    },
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
  // cover === null: só lê (o Início usa assim), sem mexer no desenho.
  if (${cover === null ? 'false' : 'true'} && ${cover ? 'true' : 'false'}) {
    if (!window.__miLento) {
      window.__miLento = true;
      window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 1000);
      window.cancelAnimationFrame = (id) => clearTimeout(id);
    }
  } else if (${cover === null ? 'false' : 'true'} && window.__miLento) {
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

// Huntera: lê a janela "Hunt Analyzer" do jogo. Coberto, a página desenha 1 quadro
// por segundo (o personagem continua caçando no servidor).
const HUNT_READ = (cover) => `(() => {
  if (!/(^|\\.)huntera\\.com\\.br$/.test(location.hostname)) return { ok: false, where: 'site' };
  if (!window.__miRaf) { window.__miRaf = window.requestAnimationFrame; window.__miCaf = window.cancelAnimationFrame; }
  if (${cover === null ? 'false' : 'true'} && ${cover ? 'true' : 'false'}) {
    if (!window.__miLento) {
      window.__miLento = true;
      window.requestAnimationFrame = (cb) => setTimeout(() => cb(performance.now()), 1000);
      window.cancelAnimationFrame = (id) => clearTimeout(id);
    }
  } else if (${cover === null ? 'false' : 'true'} && window.__miLento) {
    window.__miLento = false;
    window.requestAnimationFrame = window.__miRaf;
    window.cancelAnimationFrame = window.__miCaf;
  }
  let w = document.querySelector('.hunt-analyzer-window');
  if (!w || w.hidden) {
    // Janela fechada: abre pelo botão do próprio jogo, escondida (só o app lê).
    if (!document.getElementById('mi-han-css')) {
      const st = document.createElement('style'); st.id = 'mi-han-css';
      st.textContent = 'html.mi-han .hunt-analyzer-window{opacity:0!important;pointer-events:none!important}';
      document.head.appendChild(st);
    }
    const b = document.querySelector('.hud-hunt-analyzer');
    if (b && !window.__miHanAberto) {
      window.__miHanAberto = true;
      document.documentElement.classList.add('mi-han');
      b.addEventListener('click', (e) => { if (e.isTrusted) document.documentElement.classList.remove('mi-han'); });
      b.click();
    }
    w = document.querySelector('.hunt-analyzer-window') || w;
  }
  const emJogo = !!document.querySelector('.hud-hunt-analyzer, .hunt-analyzer-window, .hud-city-action');
  if (!w) return { ok: false, emJogo, where: document.querySelector('input[type="password"]') ? 'login' : emJogo ? 'sem-analyzer' : 'antes-play' };
  const t = (sel) => { const e = w.querySelector(sel); const x = e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; return x || null; };
  const v = (k) => t('[data-value="' + k + '"]') || t('[data-mini="' + k + '"]');
  const lock = w.querySelector('.analyzer-locked');
  if (lock && lock.offsetParent !== null && !v('experience-hour')) return { ok: false, emJogo: true, where: 'premium' };
  return { ok: true, sessao: t('[data-timer="session"]') || t('[data-mini="session"]'), proxNivel: t('[data-timer="next-level"]'),
    abates: v('kills'), xp: v('experience'), xpH: v('experience-hour'), rawH: v('raw-experience-hour'),
    ouro: v('loot'), ouroH: v('loot-hour'), gasto: v('waste'), gastoH: v('waste-hour'), saldo: v('balance'), saldoH: v('balance-hour') };
})()`;

function tibSummaryEl(v) {
  return summaryEl(v, `
    <div class="gs-head">
      <span class="gs-avatar">🗡️</span>
      <div class="gs-head-txt"><b class="gs-trainer">${esc(v.p.name || 'Tibidle')}</b><small class="gs-sub">Lendo o jogo…</small></div>
      <span class="gs-chip" data-k="sessao" title="Tempo da sessão">—</span>
    </div>
    <div class="gs-xp">
      <div class="gs-xp-top"><span>Nível</span><b data-k="nivel">—</b></div>
      <small class="gs-xp-falta" data-k="falta">—</small>
      <div class="gs-buffs"></div>
    </div>
    <div class="gs-grid gs-tiles">
      <div class="dest"><span>⚡ EXP/h</span><b data-k="xpH">—</b></div>
      <div class="dest"><span>💰 Lucro/h</span><b data-k="lucroH">—</b></div>
      <div><span>📈 EXP raw/h</span><b data-k="rawH">—</b></div>
      <div><span>🧾 Lucro atual</span><b data-k="lucro">—</b></div>
      <div><span>🪙 Ouro</span><b data-k="ouro">—</b></div>
      <div><span>🗺️ Última hunt</span><b data-k="hunt">—</b></div>
    </div>
    <small class="gs-foot">Modo leve: o personagem continua caçando no servidor; a tela quase não desenha.</small>`);
}

function paintTib(box, d) {
  if (!d || !d.ok) {
    $('.gs-sub', box).textContent = d && d.where === 'site' ? 'Entre no jogo (Jogar) para ver o resumo'
      : d && d.where === 'login' ? 'Faça o login: clique em "Ver jogo" no topo da conta' : 'Lendo o jogo…';
    return;
  }
  $('.gs-sub', box).textContent = d.analyzer ? 'Caçando' : 'Abra o Analyzer no jogo para ver EXP/h e lucro';
  for (const k of ['nivel', 'ouro', 'xpH', 'rawH', 'lucroH', 'lucro', 'sessao', 'hunt', 'falta']) { const e = $(`[data-k="${k}"]`, box); if (e) e.textContent = k === 'sessao' && d[k] ? `⏱ ${d[k]}` : (d[k] || '—'); }
  $('.gs-buffs', box).innerHTML = d.boost ? `<span class="gs-buff">🚀 ${esc(d.boost)}</span>` : '<span class="gs-buff off">Sem boost de XP ativo</span>';
}

function summaryEl(v, html) {
  let box = $('.game-summary', v.el);
  if (box) return box;
  box = document.createElement('div');
  box.className = 'game-summary';
  box.innerHTML = html || `
    <div class="gs-head">
      <span class="gs-avatar">🧢</span>
      <div class="gs-head-txt"><b class="gs-trainer">—</b><small class="gs-sub">Lendo o jogo…</small></div>
      <span class="gs-chip" data-k="secs" title="Tempo da caçada">—</span>
    </div>
    <div class="gs-xp">
      <div class="gs-xp-top"><span>XP do treinador</span><b data-k="xpPct">—</b></div>
      <i><em class="gs-xpbar"></em></i>
      <small class="gs-xp-falta">—</small>
      <div class="gs-buffs"></div>
    </div>
    <div class="gs-grid gs-tiles">
      <div class="dest"><span>⚡ XP/h</span><b data-k="xpHour">—</b></div>
      <div class="dest"><span>💰 Saldo/h</span><b data-k="goldHour">—</b></div>
      <div class="gs-rmt"><span>💵 RMT/h</span><b data-k="rmt">—</b></div>
      <div><span>⚔️ Abates</span><b data-k="kills">—</b></div>
      <div><span>✨ Shinies</span><b data-k="shinies">—</b></div>
      <div><span>🪙 Ouro</span><b data-k="gold">—</b></div>
      <div><span>🎯 Capturas</span><b data-k="catches">—</b></div>
      <div><span>🗺️ Hunt</span><b data-k="hunt">—</b></div>
    </div>
    <div class="gs-poke-card">
      <div class="gs-poke"><b class="gs-pokemon">Aguardando Pokémon</b><small class="gs-level">Nível —</small></div>
      <div class="gs-hp"><span>Vida · DPS <b data-k="dps">—</b></span><span class="gs-hptext">—</span><i><em class="gs-hpbar"></em></i></div>
    </div>
    <div class="gs-drops">
      <div class="gs-drops-tit"><b>Drops da caçada</b><small data-k="lootGold">—</small></div>
      <ul class="gs-drop-lista"><li class="vazio">Nenhum drop ainda.</li></ul>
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
    secs: d.secs != null ? `⏱ ${dur(d.secs)}` : '—',
    kills: fmt(d.kills),
    catches: fmt(d.catches),
    gold: short(d.gold),
    shinies: fmt(d.shinies),
    goldHour: d.goldHour != null ? `${short(d.goldHour)}/h` : '—',
    rmt: typeof rmtHora === 'function' && rmtHora(d.goldHour) != null ? `${brl(rmtHora(d.goldHour))}/h` : '—',
  };
  for (const [k, t] of Object.entries(val)) { const e = $(`[data-k="${k}"]`, box); if (e) e.textContent = t; }
  pintarXpMoon(box, d);
  pintarDropsMoon(box, d);
}

const pct1 = (v) => `${(Math.round(v * 10) / 10).toLocaleString('pt-BR')}%`;
function pintarXpMoon(box, d) {
  const bar = $('.gs-xpbar', box);
  if (!bar) return;
  bar.style.width = `${Math.max(0, Math.min(100, d.xpPct || 0))}%`;
  const falta = d.xp != null && d.xpNext != null && d.xpNext > d.xp ? d.xpNext - d.xp : null;
  const eta = falta != null && d.xpHour > 0 ? falta / d.xpHour * 3600 : null;
  $('.gs-xp-falta', box).textContent = falta != null
    ? `Faltam ${short(falta)} XP${eta != null ? ` · próximo nível em ~${eta >= 86400 ? `${Math.floor(eta / 86400)}d ` : ''}${dur(eta % 86400)}` : ''}`
    : (d.xp != null ? `${short(d.xp)} XP` : '—');
  const b = d.buffs || {};
  const chips = [];
  if (b.mult != null && b.mult > 1) chips.push(['🚀', `Boost de XP ×${b.mult.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}`]);
  if (b.outfit) chips.push(['👕', `Roupa +${pct1(b.outfit)} XP`]);
  if (b.guild) chips.push(['🏰', `Guilda +${pct1(b.guild)} XP`]);
  $('.gs-buffs', box).innerHTML = chips.length
    ? chips.map(([i, t]) => `<span class="gs-buff">${i} ${esc(t)}</span>`).join('')
    : '<span class="gs-buff off">Sem buff de XP ativo</span>';
}

// Ícone do drop pelo nome (o jogo desenha os itens num canvas; aqui vai um ícone que lembra o item).
const DROP_ICONES = [
  [/chave/, '🔑'], [/gem|joia|shard|cristal/, '💎'], [/brasa|carv|fogo|chama|cinza/, '🔥'], [/folha|semente|raiz|planta|flor|pólen|polen/, '🌿'],
  [/orvalho|água|agua|gota|bolha/, '💧'], [/estelar|estrela|pó|po /, '✨'], [/garra|presa|dente|chifre/, '🦷'], [/relíq|reliq|antig|fóssil|fossil/, '🏺'],
  [/pedra|stone|rocha|areia|minério|minerio/, '🪨'], [/pena|asa/, '🪶'], [/escama|casco|couro|pelo/, '🛡️'], [/ball|pokébola|pokebola/, '⚪'],
  [/elétr|eletr|raio|trov/, '⚡'], [/gelo|neve/, '❄️'], [/veneno|toxi/, '☠️'], [/osso/, '🦴'], [/doce|bala|mel/, '🍬'], [/ovo/, '🥚'],
];
const dropIcone = (nome) => { const n = String(nome).toLowerCase(); const hit = DROP_ICONES.find(([re]) => re.test(n)); return hit ? hit[1] : '📦'; };
const cap = (t) => String(t).replace(/(^|\s)\S/g, (c) => c.toUpperCase());

function pintarDropsMoon(box, d) {
  const ul = $('.gs-drop-lista', box);
  if (!ul) return;
  const lista = Array.isArray(d.loot) ? d.loot : [];
  const total = d.lootGold != null ? d.lootGold : lista.reduce((t, i) => t + i.gold, 0);
  $('[data-k="lootGold"]', box).textContent = total ? `${short(total)} de ouro em drops` : '';
  const max = Math.max(1, ...lista.map((i) => i.gold));
  ul.innerHTML = lista.length ? lista.map((i) => `<li>
      <span class="gs-drop-ico">${dropIcone(i.key + ' ' + i.name)}</span>
      <span class="gs-drop-nome">${esc(cap(i.name))}<i style="width:${Math.round((i.gold / max) * 100)}%"></i></span>
      <span class="gs-drop-n">×${short(i.count)}</span>
      <b>${i.gold ? short(i.gold) : '—'}</b>
    </li>`).join('') : '<li class="vazio">Nenhum drop ainda.</li>';
}

// Jogos com cartão no lugar da tela quando estão em Eco: todos os que o app sabe ler.
// O cartão é o mesmo do Início (minicurvas, números e eventos), só que grande.
const SUMMARY_KINDS = ['pokemoon', 'tibidle', 'pokeidle', 'pokeafk', 'huntera'];
const LEITOR_COBRE = { pokemoon: MOON_READ, tibidle: TIB_READ, huntera: HUNT_READ };
// Estes jogos só ganham o cartão (e o modo econômico) depois de entrar de verdade:
// Huntera depois do Play, PokeAFK e PokeIdle com o jogo carregado. Antes disso o jogo
// fica à mostra, para a pessoa conseguir entrar.
const ESPERA_JOGO = ['pokeafk', 'huntera', 'pokeidle'];
const jogoPronto = (kind, d) => !!d && (d.ok || !!d.emJogo || ((kind === 'pokeidle' || kind === 'pokeafk') && d.where === 'sem-sessao'));
const podeCobrir = (v, kind) => !ESPERA_JOGO.includes(kind) || !!v.jogoPronto;

function ecoBox(v) {
  let box = $('.game-summary', v.el);
  if (box) return box;
  box = document.createElement('div');
  box.className = 'game-summary eco-cartao';
  box.addEventListener('click', (e) => {
    const cact = e.target.closest('[data-cact]');
    if (cact && typeof acaoDoCartao === 'function') { e.stopPropagation(); acaoDoCartao(v.p.id, cact.dataset.cact, true); return; }
    if (e.target.closest('[data-eco-ver]')) toggleResumo(v);
  });
  $('.panel-body', v.el).appendChild(box);
  return box;
}

async function renderMoon(v) {
  const kind = gameKind(v.p);
  const on = liteOn(v) && SUMMARY_KINDS.includes(kind);
  const box = on ? ecoBox(v) : $('.game-summary', v.el);
  const cover = on && !v.showGame && podeCobrir(v, kind);
  v.el.classList.toggle('gs-on', cover);
  v.el.classList.toggle('gs-game', on && !!v.showGame);
  if (box) box.hidden = !cover;
  if (typeof refreshHead === 'function') refreshHead(v);
  if (!v.ready) return;
  let lido = null;
  if (LEITOR_COBRE[kind]) {
    lido = await v.wv.executeJavaScript(LEITOR_COBRE[kind](cover)).catch(() => null);
    if (lido && (lido.ok || !v.resumo)) v.resumo = { kind, d: lido, t: Date.now() };
  } else {
    const ant = v.resumo;
    const r = await lerResumoJogo(v);
    lido = r && r !== ant ? r.d : (r && r.d);
  }
  // Entrou no jogo agora: liga o modo econômico do jogo e cobre com o cartão.
  if (!v.jogoPronto && jogoPronto(kind, lido)) {
    v.jogoPronto = true;
    if (liteOn(v)) { applyGameLite(v); return; }
  }
  if (typeof guardarAmostra === 'function') guardarAmostra(v.p, v);
  if (box && cover && typeof ecoCartaoHtml === 'function') {
    const sc = box.scrollTop;
    box.innerHTML = ecoCartaoHtml(v);
    if (typeof trocarIcones === 'function') trocarIcones(box);
    box.scrollTop = sc;
  }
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
  // Jogo ainda entrando (tela de login, Play, carregando): não mexe no jogo; só fica
  // conferindo até ele entrar (aí o renderMoon chama de novo e liga o modo econômico).
  if (on && ESPERA_JOGO.includes(kind) && !v.jogoPronto) {
    renderMoon(v);
    v.moonTimer = setInterval(() => renderMoon(v), SUMMARY_EVERY);
    return;
  }
  const changed = await v.wv.executeJavaScript(liteScript(kind, on)).catch(() => false);
  // Opção que o jogo só lê ao abrir: tenta trocar na hora pelo próprio jogo; se não der,
  // recarrega uma vez.
  if (changed && !v.liteReloaded) {
    const naHora = LIVE_APPLY[kind] ? await v.wv.executeJavaScript(LIVE_APPLY[kind]()).catch(() => false) : false;
    if (!naHora) { v.liteReloaded = true; v.wv.reload(); return; }
  } else if (on && LIVE_APPLY[kind]) {
    // Opção já gravada, mas o jogo pode ter saído do modo econômico pela tela dele
    // ("Voltar ao jogo"): confere e liga de novo (não faz nada se já estiver ligado).
    await v.wv.executeJavaScript(LIVE_APPLY[kind]()).catch(() => false);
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
  // O cartão do Eco segue o modo da conta na hora (aparece ou some), mesmo sem trocar o jogo.
  if (SUMMARY_KINDS.includes(gameKind(v.p))) {
    const cobrir = liteOn(v) && !v.showGame;
    if (v.liteState !== liteOn(v) || v.el.classList.contains('gs-on') !== cobrir) renderMoon(v);
  }
  if (!gameKind(v.p) || !v.ready || v.p.cpu === 'frozen' || v.liteState === liteOn(v)) return;
  v.liteReloaded = false;
  applyGameLite(v);
}

// Início: lê os números do jogo da conta (Pokemoon e Tibidle) sem mexer na tela.
// PokeIdle: o próprio jogo guarda o relatório da caçada no localStorage
// ("sessao-hunt:<nick>"), em qualquer modo. Ícones vêm do catálogo do site.
const IDLE_DROPS = [
  ['bossTokens', 70000, 'Boss Token'], ['fragChave', 70011, 'Fragmento de chave'], ['fragShiny', 70012, 'Fragmento de Shiny Stone'],
  ['fragBicicleta', 70013, 'Fragmento de bicicleta'], ['ossoSacrificio', 0, 'Osso de sacrifício'], ['fragMega', 70014, 'Fragmento de Mega Stone'],
  ['fragMegaShiny', 70015, 'Fragmento de Mega Shiny Stone'], ['tmPeca', 59194, 'Peça de TM'], ['tmPecaAoe', 40530, 'Peça de TM AoE'],
  ['ticketMistico', 0, 'Ticket Místico'], ['ticketSafari', 0, 'Ticket Safari'], ['fragOvoShiny', 0, 'Fragmento de Ovo Shiny'],
];
const IDLE_READ = `(async () => {
  if (!/(^|\\.)pokeidle\\.io$/.test(location.hostname)) return { ok: false, where: 'site' };
  const nick = (localStorage.getItem('nick') || '').toLowerCase();
  let key = nick && localStorage.getItem('sessao-hunt:' + nick) != null ? 'sessao-hunt:' + nick : null;
  if (!key) key = Object.keys(localStorage).find((k) => k.startsWith('sessao-hunt:'));
  if (!key) return { ok: false, where: 'sem-sessao' };
  let s = null; try { s = JSON.parse(localStorage.getItem(key) || 'null'); } catch { s = null; }
  if (!s || typeof s !== 'object') return { ok: false, where: 'sem-sessao' };
  if (!window.__miIcones) window.__miIcones = await fetch('/assets/items-icons.json').then((r) => r.json()).catch(() => ({}));
  const ic = window.__miIcones || {};
  // Ícone já na tela (modo Economia) vale mais que o catálogo.
  const naTela = (campo) => { const i = document.querySelector('.eco-slot[data-campo="' + campo + '"] img'); return i ? i.src : null; };
  const n = (v) => Math.max(0, Number(v) || 0);
  const drops = ${JSON.stringify(IDLE_DROPS)}.map(([campo, id, nome]) => ({ nome, n: n(s[campo]),
    ico: naTela(campo) || (id && ic[id] ? new URL('/assets/' + ic[id], location.origin).href : null) })).filter((x) => x.n > 0);
  const est = document.querySelector('.ultra-estado') || document.querySelector('.eco-estado');
  return { ok: true, nick: key.slice(12), ms: n(s.ms), xpT: n(s.xpTreinador), xpP: n(s.xpPokemon), gold: n(s.gold),
    abates: n(s.abates), capturas: n(s.capturas), shVistos: n(s.shiniesVistos), shinies: n(s.shinies), drops,
    estado: est ? est.textContent.trim() : '' };
})()`;

// PokeAFK no modo normal: abre o ANALISADOR do jogo sem aparecer (o app esconde a janela
// enquanto lê), aperta COPIAR e lê o resumo em texto que o jogo gera. A área de
// transferência da pessoa não é tocada (a cópia é desviada só durante a leitura).
// Se a pessoa já estiver com o analisador aberto, só copia, sem fechar.
const AFK_ANALISADOR = `async () => {
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const w = document.querySelector('.ha-widget:not(.aw-widget)');
  if (!w) return { ok: false, where: 'carregando' };
  const emJogo = true;
  const pane = w.querySelector('.ha-pane');
  const launch = w.querySelector('.ha-launch');
  if (!pane || !launch) return { ok: false, where: 'carregando' };
  if (!document.getElementById('mi-ha-css')) {
    const st = document.createElement('style'); st.id = 'mi-ha-css';
    st.textContent = 'html.mi-ha .ha-widget:not(.aw-widget) .ha-pane{opacity:0!important;pointer-events:none!important}';
    document.head.appendChild(st);
  }
  const aberto = !pane.hidden;
  const clip = navigator.clipboard;
  const orig = clip && clip.writeText;
  let texto = null;
  document.documentElement.classList.add('mi-ha');
  try {
    if (clip) clip.writeText = async (t) => { texto = String(t); };
    if (!aberto) { launch.click(); await espera(350); }
    const copiar = w.querySelector('[data-ha="copy"]');
    if (copiar) { copiar.click(); await espera(250); }
    if (!aberto && !pane.hidden) { const fechar = w.querySelector('[data-ha="close"]'); if (fechar) fechar.click(); else launch.click(); }
  } finally {
    if (clip) clip.writeText = orig;
    await espera(50);
    document.documentElement.classList.remove('mi-ha');
  }
  if (!texto || !/Sessão de caça/.test(texto)) return { ok: false, emJogo, where: 'sem-sessao' };
  const linha = (re) => { const m = texto.match(re); return m || null; };
  const tempo = linha(/Tempo:\\s*([\\d:]+)/);
  const seg = tempo ? tempo[1].split(':').map(Number).reduce((a, b) => a * 60 + b, 0) : 0;
  const xp = linha(/XP treinador:\\s*([^\\s(]+)\\s*\\(([^)\\/]+)\\/h/);
  const xpm = linha(/XP Pokémon[^:]*:\\s*([^\\s(]+)\\s*\\(([^)\\/]+)\\/h/);
  const ab = linha(/Abates:\\s*([\\d.,]+)\\s*·\\s*Capturas:\\s*([\\d.,]+)/);
  const saldo = linha(/Saldo estimado da sessão:\\s*([^(]+)\\(([^)\\/]+)\\/h/);
  const num = (t) => Number(String(t || '').replace(/\\./g, '').replace(',', '.')) || 0;
  const porH = (n) => (seg > 60 ? Math.round(n * 3600 / seg).toLocaleString('pt-BR') : '—');
  const lugar = linha(/Sessão de caça —\\s*(.+)/);
  return { ok: true, fonte: 'analisador', hunting: true, place: lugar ? lugar[1].trim() : '', clock: tempo ? tempo[1] : '', rows: [], caps: [],
    tiles: [
      { l: 'XP do treinador', v: xp ? xp[2].trim() + '/h' : '', s: xp ? xp[1] + ' na sessão' : '' },
      { l: 'XP do Pokémon', v: xpm ? xpm[2].trim() + '/h' : '', s: '' },
      { l: '₽ (saldo)', v: saldo ? saldo[2].trim() + '/h' : '', s: saldo ? saldo[1].trim() : '' },
      { l: 'Abates', v: ab ? porH(num(ab[1])) + '/h' : '', s: ab ? ab[1] + ' na sessão' : '' },
      { l: 'Capturas', v: ab ? porH(num(ab[2])) + '/h' : '', s: ab ? ab[2] + ' na sessão' : '' },
    ] };
}`;

// PokeAFK: o "Relatório da sessão" aparece na tela de economia (bateria ou ultra).
const AFK_READ = `(async () => {
  if (!/(^|\\.)pokeafk\\.io$/.test(location.hostname)) return { ok: false, where: 'site' };
  const box = document.querySelector('.hs-saver:not([hidden])');
  if (!box) return await (${AFK_ANALISADOR})();
  const tx = (el, sel) => { const e = sel ? el.querySelector(sel) : el; return e ? e.textContent.replace(/\\s+/g, ' ').trim() : ''; };
  const tiles = [...box.querySelectorAll('.sv-tile')].map((t) => ({ l: tx(t, '.sv-l'), v: tx(t, 'strong'), s: tx(t, 'small') }));
  const rows = [...box.querySelectorAll('.su-row')].map((r) => { const m = tx(r).match(/([\\d.,]+)\\s*\\/h/); return { l: tx(r, 'span'), v: tx(r, 'strong'), ph: m ? m[1] : '' }; });
  if (!tiles.length && !rows.length) return { ok: false, where: box.querySelector('.sv-empty, .su-empty') ? 'sem-sessao' : 'carregando' };
  const caps = [...box.querySelectorAll('.sv-log li')].map((li) => ({ n: tx(li, '.sv-log-n'), lv: tx(li, '.sv-log-lv'), shiny: li.classList.contains('sv-shiny') }));
  let clock = tx(box, '[data-sv-clock]');
  if (!clock) { const r = rows.find((x) => x.l === 'Sessão'); clock = r ? r.v.split(' · ')[0] : ''; }
  return { ok: true, tiles, rows, caps, clock, place: tx(box, '.sv-place'),
    hunting: !!box.querySelector('.sv-dot.on') || rows.some((x) => x.l === 'Sessão' && /caçando/.test(x.v)) };
})()`;

const LEITORES = { tibidle: () => TIB_READ(null), pokemoon: () => MOON_READ(null), pokeidle: () => IDLE_READ, pokeafk: () => AFK_READ, huntera: () => HUNT_READ(null) };

async function lerResumoJogo(v) {
  const kind = gameKind(v.p);
  if (!v.ready || !LEITORES[kind]) return null;
  const d = await v.wv.executeJavaScript(LEITORES[kind]()).catch(() => null);
  // Leitura boa substitui; falha só aparece se ainda não tinha nada (ou se a conta saiu do Eco no PokeAFK).
  if (d && (d.ok || !v.resumo || !v.resumo.d.ok || d.where === 'normal')) v.resumo = { kind, d, t: Date.now() };
  return v.resumo || null;
}
