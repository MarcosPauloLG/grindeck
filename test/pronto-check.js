'use strict';
// O cartão do Eco só cobre o jogo (e o modo econômico do jogo só liga) depois que o
// jogo entrou de fato: Huntera depois do Play, PokeAFK carregado. Antes, o jogo fica à mostra.
// A página de cada conta é imitada trocando a leitura do jogo (sem conta de verdade).
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  try {
    await sleep(5000);
    await ui(`cfg.inicio = false; selectGame("all"); layout(); true`);
    await sleep(500);
    // Imita o jogo: guarda o que cada página "responde" e conta quantas vezes o app mexeu no jogo.
    await ui(`(() => {
      window.__fake = { a1: { ok: false, where: 'antes-play' }, a2: { ok: false, where: 'carregando' } };
      window.__mexeu = { a1: 0, a2: 0 };
      for (const id of ['a1', 'a2']) {
        const v = views.get(id); v.ready = true;
        v.wv.executeJavaScript = async (code) => {
          if (/hunt-analyzer-window|ha-widget|hs-saver/.test(code) && !/localStorage\\.setItem|hud-settings-panel|data-sv=/.test(code)) return window.__fake[id];
          window.__mexeu[id] += 1; return false;
        };
      }
      return true; })()`);
    const cobre = (id) => ui(`views.get("${id}").el.classList.contains("gs-on")`);
    // Liga o Eco nas duas com o jogo ainda entrando.
    await ui(`setPanelCpu(views.get("a1"), "eco"); setPanelCpu(views.get("a2"), "eco"); true`);
    await sleep(1500);
    check('Huntera antes do Play: cartão não cobre', !(await cobre('a1')));
    check('PokeAFK carregando: cartão não cobre', !(await cobre('a2')));
    check('Antes de entrar, o app não mexe no jogo', await ui(`__mexeu.a1 === 0 && __mexeu.a2 === 0`), await ui(`JSON.stringify(__mexeu)`));
    // O jogo entra.
    await ui(`__fake.a1 = { ok: true, sessao: '00:10:00', abates: '50', xpH: '1,200,000', saldoH: '30,000 gp' };
      __fake.a2 = { ok: true, hunting: true, place: 'Rota 3', clock: '0:10:00', rows: [], caps: [], tiles: [{ l: 'XP do treinador', v: '48 mil/h', s: '' }, { l: '₽ (saldo)', v: '₽12.900/h', s: '' }, { l: 'Capturas', v: '17/h', s: '' }] }; true`);
    await sleep(6500);
    check('Huntera depois do Play: cartão cobre', await cobre('a1'));
    check('PokeAFK carregado: cartão cobre', await cobre('a2'));
    check('Depois de entrar, o app liga o modo econômico do PokeAFK', await ui(`__mexeu.a2 > 0`), await ui(`JSON.stringify(__mexeu)`));
    check('Cartão do Huntera com números', /1,2 mi|1\.2|1,2/.test(await ui(`views.get("a1").el.querySelector(".eco-cartao").textContent`)));
    // Recarregou a página: volta a esperar o jogo entrar.
    await ui(`views.get("a1").jogoPronto = false; __fake.a1 = { ok: false, where: 'antes-play' }; applyGameLite(views.get("a1")); true`);
    await sleep(1500);
    check('Página recarregada: espera o Play de novo', !(await cobre('a1')));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
