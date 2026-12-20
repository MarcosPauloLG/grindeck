'use strict';
// Layouts especiais: Destaque, Painel + Jogo e Só Painel (fotos de cada um).
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const shot = async (n) => fs.writeFileSync(path.join(out, n), (await win.capturePage()).toPNG());
  const lay = (v) => ui(`(() => { const s = document.getElementById("layout-select"); s.value = "${v}"; s.dispatchEvent(new Event("change")); return true; })()`);
  const vis = () => ui(`cfg.panels.filter((p) => !views.get(p.id).el.classList.contains("offscreen")).map((p) => p.id).join(",")`);
  try {
    await sleep(5000);
    await ui(`cfg.inicio = false; selectGame("all"); true`);
    await sleep(500);
    await ui(`(() => {
      const idle = views.get('a1'); idle.ready = true; idle.resumo = { kind: 'pokeidle', t: Date.now(), d: { ok: true, nick: 'main', estado: 'caçando', ms: 2 * 3600000, xpT: 283600000, xpP: 500000, gold: 3280000, abates: 1986, capturas: 33, shVistos: 1, shinies: 0, drops: [] } };
      const idle2 = views.get('a2'); idle2.ready = true; idle2.resumo = { kind: 'pokeidle', t: Date.now(), d: { ok: true, nick: 'alt', estado: 'caçando', ms: 2 * 3600000, xpT: 640800000, xpP: 300000, gold: 4800000, abates: 1087, capturas: 29, shVistos: 0, shinies: 0, drops: [] } };
      const moon = views.get('a3'); moon.ready = true; moon.resumo = { kind: 'pokemoon', t: Date.now(), d: { ok: true, trainer: 'Ash', trainerLevel: 87, xpPct: 42, hunt: 'Rota 12', xpHour: 2310000, goldHour: 8400, gold: 2350000, shinies: 1, kills: 3410, secs: 5400, loot: [] } };
      const afk = views.get('a4'); afk.ready = true; afk.resumo = { kind: 'pokeafk', t: Date.now(), d: { ok: true, hunting: true, place: 'Floresta', clock: '3:12:05',
        tiles: [{ l: 'XP do treinador', v: '48,2 mil/h', s: '' }, { l: 'XP do Pokémon', v: '8 mil/h', s: '' }, { l: '₽ (saldo)', v: '₽12.900/h', s: '' }, { l: 'Abates', v: '320/h', s: '842 na sessão' }, { l: 'Capturas', v: '17/h', s: '' }], rows: [], caps: [] } };
      // 30 min de amostras de exemplo para as curvas.
      const agora = Date.now();
      for (const p of cfg.panels) {
        const md = medidasDoJogo(views.get(p.id)); const h = [];
        for (let i = 0; i < 180; i++) { const f = (k, a) => (md[k] == null ? null : md[k] * (1 + Math.sin(i / 4 + k.length) * a + (Math.random() - .5) * a)); h.push({ t: agora - (180 - i) * 10000, xp: f('xp', .08), gold: f('gold', .12), terc: f('terc', .25) }); }
        histContas.set(p.id, h);
      }
      ultimaMetrica = { total: { cpu: 12, memMB: 1600 }, byWc: {}, sys: { free: 6e9, total: 16e9, cores: 8 } };
      renderInicio(); return true; })()`);
    await sleep(500);

    await ui(`cfg.inicio = false; layout(); true`);
    await sleep(500);
    // Destaque
    await lay("destaque");
    await sleep(800);
    const big = await ui(`(() => { const g = document.querySelector(".panel.em-destaque"); const o = [...document.querySelectorAll(".panel:not(.offscreen):not(.em-destaque)")]; return { big: g ? g.dataset.id : null, w: g ? g.offsetWidth : 0, o: o.length, ow: o.length ? o[0].offsetWidth : 0 }; })()`);
    check("Destaque: 1 grande e 3 pequenas", big.big === "a1" && big.o === 3 && big.w > big.ow * 2, JSON.stringify(big));
    await shot("layout-destaque.png");
    await ui(`document.querySelector('.panel[data-id="a3"] .panel-head .name').click(); true`);
    await sleep(500);
    check("Destaque: clicar no topo troca a grande", await ui(`document.querySelector(".panel.em-destaque").dataset.id`) === "a3");
    // Painel + Jogo
    await lay("painel-jogo");
    await sleep(800);
    check("Painel + Jogo: cartões à esquerda e 1 jogo", await ui(`!document.getElementById("lay-lado").hidden && document.querySelectorAll("#lay-lado .ini-conta").length === 4`) && await vis() === "a3", await vis());
    await ui(`document.querySelector('#lay-lado .ini-conta[data-conta="a2"] .ini-conta-nome').click(); true`);
    await sleep(500);
    check("Painel + Jogo: clicar no cartão troca o jogo", await vis() === "a2" && await ui(`!!document.querySelector('#lay-lado .ini-conta.lado-ativo[data-conta="a2"]')`), await vis());
    await sleep(5500);
    check("Painel + Jogo: números sem corte", await ui(`[...document.querySelectorAll("#lay-lado .ini-num b")].every((b) => b.scrollWidth <= b.clientWidth + 1)`));
    check("Contas fora da tela ficam no modo econômico do jogo", await ui(`liteOn(views.get("a1")) && liteOn(views.get("a3")) && !liteOn(views.get("a2"))`));
    await shot("layout-painel-jogo.png");
    // Só Painel
    await lay("so-painel");
    await sleep(800);
    check("Só Painel: só cartões, nenhum jogo à vista", await vis() === "" && await ui(`document.querySelectorAll("#lay-lado .ini-conta").length === 4`));
    check("Só Painel: nada sai do cartão", await ui(`[...document.querySelectorAll("#lay-lado .ini-conta")].every((c) => c.scrollWidth <= c.clientWidth + 1)`));
    await shot("layout-so-painel.png");
    await ui(`document.querySelector('#lay-lado .ini-conta[data-conta="a4"] .ini-conta-nome').click(); true`);
    await sleep(500);
    check("Só Painel: clicar abre o jogo em tela cheia", await vis() === "a4" && await ui(`document.getElementById("lay-lado").hidden`));
    // Volta ao normal
    await lay("auto");
    await sleep(500);
    const v4 = await vis(); const lh = await ui(`document.getElementById("lay-lado").hidden + " " + JSON.stringify(cfg.layouts.all) + " max=" + maximizedId`);
    check("Automático volta a mostrar todas", v4.split(",").length === 4 && lh.startsWith("true"), v4 + " / " + lh);
    check("Layout fica salvo por jogo", await ui(`cfg.layouts.all && cfg.layouts.all.auto === true`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
