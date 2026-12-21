'use strict';
// Temas por elemento e quadros com minicurva do Início: fotos de cada tema.
// Só contas falsas. Roda com test/run-temas.ps1.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const shot = async (n) => fs.writeFileSync(path.join(out, n), (await win.capturePage()).toPNG());
  try {
    await sleep(5000);
    await ui(`document.getElementById('game-home').click(); true`);
    await sleep(800);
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
    check('Quadros com curva nas 4 contas', await ui(`document.querySelectorAll('.ini-conta .ini-tiles').length === 4 && document.querySelectorAll('.ini-tile svg path').length >= 20`));
    check('Capturas por abate no PokeIdle', /Capturas por abate[\s\S]*1,7%/.test(await ui(`document.querySelector('#inicio .ini-conta[data-conta="a1"]').textContent`)));
    check('Nada sai do cartão (largura)', await ui(`[...document.querySelectorAll('.ini-conta')].every((c) => c.scrollWidth <= c.clientWidth + 1)`));
    // Eventos e botões
    await ui(`views.get("a1").resumo.d.shinies = 1; views.get("a1").resumo.d.capturas = 35; renderInicio(); true`);
    await sleep(300);
    const ev = await ui(`document.querySelector('#inicio .ini-conta[data-conta="a1"] .ini-evts').textContent`);
    check("Eventos: shiny e capturas", /Shiny/.test(ev) && /\+2 captura/.test(ev), ev.replace(/\s+/g, " ").slice(0, 120));
    check("Quatro botões no cartão", await ui(`document.querySelectorAll('#inicio .ini-conta[data-conta="a1"] [data-cact]').length === 4`));
    await ui(`document.querySelector('#inicio .ini-conta[data-conta="a1"] [data-cact="eco"]').click(); true`);
    await sleep(300);
    check("Eco liga pelo cartão", await ui(`cfg.panels.find((p) => p.id === "a1").cpu === "eco" && cfg.inicio === true`));
    await ui(`document.querySelector('#inicio .ini-conta[data-conta="a1"] [data-cact="pausar"]').click(); true`);
    await sleep(300);
    check("Pausar pelo cartão (e vira evento)", await ui(`cfg.panels.find((p) => p.id === "a1").cpu === "frozen"`) && /Pausado/.test(await ui(`document.querySelector('#inicio .ini-conta[data-conta="a1"] .ini-evts').textContent`)));
    await ui(`document.querySelector('#inicio .ini-conta[data-conta="a1"] [data-cact="pausar"]').click(); true`);
    await sleep(300);
    check("Nada sai do cartão com botões", await ui(`[...document.querySelectorAll(".ini-conta")].every((c) => c.scrollWidth <= c.clientWidth + 1)`));
    for (const t of ['fogo', 'agua', 'planta', 'eletrico', 'gelo', 'aco']) {
      await ui(`cfg.settings.tema = '${t}'; aplicarTema('${t}'); renderInicio(); true`);
      await sleep(1200);
      check(`Tema ${t}: classe e imagem`, await ui(`document.body.classList.contains('tema-${t}') && document.body.classList.contains('tema-elem') && (${!process.env.GRINDECK_TEMAS_IMG} || document.body.classList.contains('tema-img'))`)); // imagem só quando o PC tem as imagens dos temas
      await shot(`tema-${t}.png`);
    }
    // Cartão do Eco no lugar do jogo (PokeIdle e Huntera)
    await ui(`cfg.settings.tema = "agua"; aplicarTema("agua"); cfg.inicio = false; layout(); selectGame("pokeidle"); true`);
    await sleep(800);
    await ui(`(() => { const v = views.get("a1"); const box = ecoBox(v); box.hidden = false; v.el.classList.add("gs-on"); box.innerHTML = ecoCartaoHtml(v); trocarIcones(box); return true; })()`);
    await sleep(500);
    check("Cartão do Eco com curvas e botões", await ui(`(() => { const b = views.get("a1").el.querySelector(".eco-cartao"); return !!b && b.querySelectorAll(".ini-tile svg").length === 3 && !!b.querySelector("[data-eco-ver]"); })()`));
    check("Cartão do Eco ocupa o painel inteiro", await ui(`(() => { const b = views.get("a1").el.querySelector(".eco-cartao"); const c = b.querySelector(".eco-grande"); return c.offsetWidth >= b.clientWidth - 40 && c.offsetHeight >= b.clientHeight - 40 && b.scrollWidth <= b.clientWidth + 1; })()`));
    await shot("eco-cartao.png");
    check("Com duas contas, curvas ocupam metade da altura", await ui(`(() => { const b = views.get("a1").el.querySelector(".eco-cartao"); return b.querySelector(".ini-tiles").offsetHeight >= b.clientHeight * 0.45; })()`));
    // Saiu do Eco: o cartão tem que sumir de verdade
    await ui(`(() => { const v = views.get("a1"); v.p.cpu = "eco"; v.ready = true; return true; })()`);
    await ui(`(async () => { const v = views.get("a1"); v.p.cpu = "normal"; await renderMoon(v); return true; })()`);
    await sleep(400);
    check("Tirou o Eco: cartão some", await ui(`(() => { const v = views.get("a1"); const b = v.el.querySelector(".eco-cartao"); return !!b && getComputedStyle(b).display === "none" && !v.el.classList.contains("gs-on"); })()`));
    await ui(`(async () => { const v = views.get("a1"); v.p.cpu = "eco"; await renderMoon(v); return true; })()`);
    await sleep(400);
    check("Voltou ao Eco: cartão aparece", await ui(`(() => { const v = views.get("a1"); const b = v.el.querySelector(".eco-cartao"); return getComputedStyle(b).display !== "none" && v.el.classList.contains("gs-on"); })()`));
    await ui(`(async () => { const v = views.get("a1"); toggleResumo(v); await sleep0(); return true; })()`.replace("await sleep0();", "await new Promise((r) => setTimeout(r, 300));"));
    await sleep(600);
    check("Botão Ver jogo tira o cartão", await ui(`(() => { const v = views.get("a1"); const b = v.el.querySelector(".eco-cartao"); return getComputedStyle(b).display === "none"; })()`));
    check("Huntera: medidas do analisador", await ui(`(() => { const m = medidasDoJogo({ resumo: { kind: "huntera", d: { ok: true, sessao: "00:30:00", abates: "120", xpH: "1,234,567", saldoH: "-12,300 gp" } } }); return m.xp === 1234567 && m.gold === -12300 && m.terc === 240; })()`));
    await ui(`cfg.settings.tema = 'grindeck'; aplicarTema('grindeck'); true`);
    await sleep(300);
    check('Tema antigo tira o fundo do elemento', await ui(`!document.body.classList.contains('tema-elem') && !document.body.classList.contains('tema-img')`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
