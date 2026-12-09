'use strict';

/* global cfg, views, gameKind, bonusDoJogo, liteMode */

// ---------------------------------------------------------------------------
// Horas de bônus lidas do próprio jogo (PokeIdle e PokeAFK)
//
// O PokeIdle mostra, nas janelas "Bônus Twitch" e "Bônus na Kick", quanto
// falta de cada bônus (XP, Capture, Shiny): o cartão ativo tem um reloginho
// ("26d 21h", "2h 23m"); o parado diz "1h por resgate".
//
// O Grindeck lê esse texto na página da conta, como quem olha a tela:
//   1. Se a janela já está na página (você abriu), só lê.
//   2. Se não está, abre pelo botão da barra do jogo, lê e fecha no X.
//      Só clica nesses dois botões (nunca nos cartões) e não abre se você
//      estiver usando aquela conta naquele momento.
// Nada vai para servidor nenhum: as horas só substituem a conta que o
// banco de horas fazia sozinho.
// ---------------------------------------------------------------------------

const BJ_CADA = 20 * 60 * 1000; // lê cada conta a cada 20 min
const BJ_PRIMEIRA = 45 * 1000; // primeira leitura depois que a conta abre
const BJ_JOGOS = ['pokeidle', 'pokeafk'];

// Lê os cartões que estiverem na página. Devolve { twitch: {...}, kick: {...} }
// com os milissegundos que faltam de cada bônus (0 = parado).
const BJ_LER_CARTOES = `
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const tempo = (t) => {
    t = norm(t).replace(/1\\s*h\\s*por\\s*resgate/i, ' ');
    const d = t.match(/(\\d+)\\s*d\\b/i), h = t.match(/(\\d+)\\s*h\\b/i), m = t.match(/(\\d+)\\s*m(in)?\\b/i);
    if (!d && !h && !m) return 0;
    return ((d ? +d[1] * 24 : 0) + (h ? +h[1] : 0)) * 3600000 + (m ? +m[1] * 60000 : 0);
  };
  const tipo = (t) => /\\bXP\\b/.test(t) ? 'XP' : /capture|captura/i.test(t) ? 'Captura' : /shiny/i.test(t) ? 'Shiny' : null;
  // Cartão = o maior bloco em volta de "pontos" que tem um só "+15% XP/Capture/Shiny".
  // Começa pelos textos "pontos" (barato: não varre a página inteira).
  const pct = (t) => (t.match(/\\+\\s*\\d+\\s*%/g) || []).length;
  const cartoes = new Set();
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/pontos/i.test(n.nodeValue) ? 1 : 3) });
  for (let n; (n = w.nextNode());) {
    let card = null;
    for (let el = n.parentElement, i = 0; el && i < 6; el = el.parentElement, i++) {
      const t = norm(el.textContent);
      if (t.length > 120 || pct(t) > 1) break;
      if (pct(t) === 1 && tipo(t)) card = el;
    }
    // Só o que está na tela: janela escondida pode ter horas velhas.
    if (card && card.getClientRects().length) cartoes.add(card);
  }
  const out = {};
  for (const c of cartoes) {
    // Twitch ou Kick: sobe até achar o texto da janela ("canais oficiais na Twitch").
    let site = null;
    for (let el = c.parentElement, i = 0; el && i < 12 && !site; el = el.parentElement, i++) {
      const t = norm(el.textContent);
      if (/oficiais na twitch|b[oô]nus twitch/i.test(t) && !/oficiais na kick|b[oô]nus na kick/i.test(t)) site = 'twitch';
      else if (/oficiais na kick|b[oô]nus na kick/i.test(t) && !/oficiais na twitch|b[oô]nus twitch/i.test(t)) site = 'kick';
    }
    if (!site) continue;
    const t = norm(c.textContent);
    const depois = t.split(/pontos/i).slice(1).join(' ');
    (out[site] = out[site] || {})[tipo(t)] = tempo(depois);
  }
  return out;
`;

const BJ_SCRIPT = (abrir) => `(async () => {
  if (!/(^|\\.)pokeidle\\.io$/.test(location.hostname)) return { ok: false, where: 'site' };
  const ler = () => { ${BJ_LER_CARTOES} };
  const out = ler();
  if (!${abrir ? 'true' : 'false'}) return { ok: true, lido: out, abriu: [] };
  // Não abre nada se você estiver mexendo nessa conta agora.
  if (document.hasFocus() && Date.now() - (window.__miUltimoToque || 0) < 120000) return { ok: true, lido: out, abriu: [], emUso: true };
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const abriu = [];
  const botoes = { twitch: /^b[oô]nus twitch$/i, kick: /^(kick ao vivo|b[oô]nus na kick|b[oô]nus kick)$/i };
  for (const site of ['twitch', 'kick']) {
    if (out[site] && Object.keys(out[site]).length === 3) continue;
    if (document.querySelector('[role="dialog"], dialog[open]') && !out[site]) {
      // Alguma outra janela do jogo aberta: não mexe.
      const aberta = [...document.querySelectorAll('[role="dialog"], dialog[open]')].some((d) => d.offsetParent || d.getClientRects().length);
      if (aberta) continue;
    }
    const btn = [...document.querySelectorAll('button, a, [role="button"], li, div')]
      .filter((e) => botoes[site].test(norm(e.textContent)) && (e.offsetParent || e.getClientRects().length))
      .sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0];
    if (!btn) continue;
    btn.click();
    let r = null;
    for (let i = 0; i < 20; i++) { await espera(150); r = ler(); if (r[site] && Object.keys(r[site]).length) break; }
    if (r && r[site]) { out[site] = r[site]; abriu.push(site); }
    // Fecha: botão "×" da janela; se não achar, Esc.
    const titulo = site === 'twitch' ? /^b[oô]nus twitch$/i : /^b[oô]nus na kick$/i;
    const cab = [...document.querySelectorAll('h1,h2,h3,h4,div,span,strong')].find((e) => e !== btn && !btn.contains(e) && titulo.test(norm(e.textContent)) && e.children.length <= 1 && (e.offsetParent || e.getClientRects().length));
    let janela = cab;
    for (let i = 0; janela && i < 6 && !janela.querySelector('button'); i++) janela = janela.parentElement;
    const fechar = janela && [...janela.querySelectorAll('button')].find((b) => /^(×|✕|✖|x)$/i.test(norm(b.textContent)) || /fechar|close/i.test((b.getAttribute('aria-label') || '') + (b.title || '')));
    if (fechar) fechar.click();
    else document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true }));
    await espera(250);
  }
  return { ok: true, lido: out, abriu };
})()`;

// PokeAFK: a janela "Bônus de live" (a mesma pela Twitch e pela Kick, um banco
// só no jogo) tem "Seus bônus guardados": "+10% Drop 0h de 48h · +10% XP 38h
// de 48h · +10% Captura 0h de 48h". Abre pela etiqueta "Twitch" (ou "Kick")
// ao lado do nome do treinador e fecha no X.
const BJ_AFK = (abrir) => `(async () => {
  if (!/(^|\\.)pokeafk\\.io$/.test(location.hostname)) return { ok: false, where: 'site' };
  const norm = (s) => String(s || '').replace(/\\s+/g, ' ').trim();
  const visivel = (e) => !!e && e.getClientRects().length > 0;
  const espera = (ms) => new Promise((r) => setTimeout(r, ms));
  const tempo = (t) => {
    const d = t.match(/(\\d+)\\s*d(?![a-z])/i), h = t.match(/(\\d+)\\s*h(?![a-z])/i);
    const m = t.match(/(\\d+)\\s*m(in)?(?![a-z])/i) || t.match(/h\\s*(\\d{1,2})\\s*$/i);
    return ((d ? +d[1] * 24 : 0) + (h ? +h[1] : 0)) * 3600000 + (m ? +m[1] * 60000 : 0);
  };
  const caixa = () => {
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (/b[oô]nus guardados/i.test(n.nodeValue) ? 1 : 3) });
    for (let n; (n = w.nextNode());) {
      for (let el = n.parentElement, i = 0; el && i < 5; el = el.parentElement, i++) {
        if ((norm(el.textContent).match(/de\\s*\\d+\\s*h/gi) || []).length >= 3) { if (visivel(el)) return el; break; }
      }
    }
    return null;
  };
  const ler = () => {
    const c = caixa();
    if (!c) return null;
    const out = {};
    const re = /\\+\\s*\\d+\\s*%\\s*(Drop|XP|Captura|Capture)\\s*(.*?)\\s*de\\s*\\d+\\s*h/gi;
    for (let m; (m = re.exec(norm(c.textContent)));) out[/^captur/i.test(m[1]) ? 'Captura' : m[1].replace(/^xp$/i, 'XP').replace(/^drop$/i, 'Drop')] = tempo(m[2]);
    return Object.keys(out).length ? out : null;
  };
  const lido = ler();
  if (lido || !${abrir ? 'true' : 'false'}) return { ok: true, lido, abriu: false };
  if (document.hasFocus() && Date.now() - (window.__miUltimoToque || 0) < 120000) return { ok: true, lido: null, abriu: false, emUso: true };
  // Etiqueta "Twitch"/"Kick" do treinador (nunca um link para fora).
  const btn = [...document.querySelectorAll('button, [role="button"], span, div, a')]
    .filter((e) => /^(twitch|kick)$/i.test(norm(e.textContent)) && visivel(e) && !(e.closest('a[href]') && !/^(#|javascript:)/.test(e.closest('a[href]').getAttribute('href') || '')))
    .sort((a, b) => a.querySelectorAll('*').length - b.querySelectorAll('*').length)[0];
  if (!btn) return { ok: true, lido: null, abriu: false, where: 'sem-botao' };
  btn.click();
  let r = null;
  for (let i = 0; i < 20 && !r; i++) { await espera(150); r = ler(); }
  // Fecha: o botão do canto de cima à direita da janela; se não achar, Esc.
  const c = caixa();
  let janela = c;
  for (let i = 0; janela && i < 8 && !/b[oô]nus de live/i.test(norm(janela.textContent)); i++) janela = janela.parentElement;
  if (janela) {
    const jr = janela.getBoundingClientRect();
    const x = [...janela.querySelectorAll('button')].filter((b) => visivel(b) && norm(b.textContent).length <= 1)
      .map((b) => ({ b, r: b.getBoundingClientRect() })).filter((o) => o.r.top - jr.top < 90)
      .sort((p, q) => (q.r.right - q.r.top) - (p.r.right - p.r.top))[0];
    if (x) x.b.click();
  }
  await espera(250);
  if (caixa()) { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', keyCode: 27, bubbles: true })); await espera(250); }
  return { ok: true, lido: r, abriu: true, fechou: !caixa() };
})()`;

// Marca o último toque do usuário na página (para não abrir janela enquanto você joga).
const BJ_ESCUTA = `(() => {
  if (window.__miBjEscuta) return true;
  window.__miBjEscuta = true;
  const marca = () => { window.__miUltimoToque = Date.now(); };
  for (const ev of ['pointerdown', 'keydown', 'wheel']) window.addEventListener(ev, (e) => { if (e.isTrusted) marca(); }, true);
  return true;
})()`;

async function lerBonusJogo(v, abrir = true) {
  if (!v || !v.ready || !BJ_JOGOS.includes(gameKind(v.p)) || v.p.cpu === 'frozen') return null;
  await v.wv.executeJavaScript(BJ_ESCUTA).catch(() => {});
  if (gameKind(v.p) === 'pokeafk') {
    const r = await v.wv.executeJavaScript(BJ_AFK(abrir)).catch(() => null);
    if (!r || !r.ok) return r;
    // Um banco só no jogo: grava pela Twitch (o banco do PokeAFK é o mesmo para a Kick).
    if (r.lido) bonusDoJogo(v.p, 'twitch', r.lido);
    if (abrir || r.lido) v.bjEm = Date.now();
    v.bjUltimo = r;
    return r;
  }
  const r = await v.wv.executeJavaScript(BJ_SCRIPT(abrir)).catch(() => null);
  if (!r || !r.ok) return r;
  for (const site of ['twitch', 'kick']) if (r.lido[site] && Object.keys(r.lido[site]).length) bonusDoJogo(v.p, site, r.lido[site]);
  if (abrir || (r.lido.twitch && r.lido.kick)) v.bjEm = Date.now();
  v.bjUltimo = r;
  return r;
}

function bonusJogoTick() {
  const agora = Date.now();
  for (const v of views.values()) {
    if (!v.ready || !BJ_JOGOS.includes(gameKind(v.p))) continue;
    if (!v.bjDesde) v.bjDesde = agora;
    // Sempre lê o que já está na tela (sem clicar); abre a janela só a cada 20 min.
    const vez = !v.bjEm ? agora - v.bjDesde >= BJ_PRIMEIRA : agora - v.bjEm >= BJ_CADA;
    lerBonusJogo(v, vez).catch(() => {});
  }
}

setInterval(bonusJogoTick, 30000);
