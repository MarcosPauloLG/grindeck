'use strict';
// Modo LITE: liga/desliga pelas Configurações, Eco 10× em todas, pausa outros jogos
// (nunca em Todas as contas) e volta tudo como estava ao desligar.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (name, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const estado = () => ui(`[...views.values()].map((v) => v.p.name + '=' + v.applied).join(' ')`);
  const cpus = () => ui(`cfg.panels.map((p) => p.cpu).join(',')`);
  const salvarConfig = async (lite, pausa) => {
    await ui(`openSettings(); true`); await sleep(300);
    await ui(`(() => { const f = document.getElementById('form-settings'); f.liteMode.checked = ${lite}; f.litePause.checked = ${pausa}; f.requestSubmit(); return true; })()`);
    await sleep(1500);
  };
  try {
    await sleep(4000);
    const antes = await estado();
    const cpuAntes = await cpus();
    check('Começa sem LITE (Eco 4× normal do app, nada pausado)', !(await ui(`document.body.classList.contains('lite')`)) && !/:10|frozen/.test(antes), antes);
    await salvarConfig(true, true);
    check('LITE liga ao salvar', await ui(`document.body.classList.contains('lite') && cfg.settings.liteMode === true`));
    let e = await estado();
    check('Em Todas as contas: todas em Eco 10×, nenhuma pausada', /Moon A=eco:10/.test(e) && /Moon B=eco:10/.test(e) && /AFK=eco:10/.test(e), e);
    check('Status das contas: "Eco (LITE)"', await ui(`[...views.values()].every((v) => statusOf(v)[1] === 'Eco (LITE)')`));
    await ui(`selectGame('pokemoon'); true`); await sleep(1200);
    e = await estado();
    const afk = `[...views.values()].find((v) => v.p.name === 'AFK')`;
    check('Abrindo o Pokemoon: contas dele em Eco, PokeAFK fechada', /Moon A=eco:10/.test(e) && /Moon B=eco:10/.test(e) && await ui(`${afk}.unloaded === true && !${afk}.wv.isConnected`), e);
    check('Status do PokeAFK: "Fechada (LITE)"', await ui(`statusOf(${afk})[1]`) === 'Fechada (LITE)');
    check('Visual sem efeitos (sem blur e sem fundo)', await ui(`getComputedStyle(document.querySelector('.toolbar')).backdropFilter === 'none' && getComputedStyle(document.body, '::before').content === 'none'`));
    fs.writeFileSync(path.join(out, 'lite.png'), (await win.capturePage()).toPNG());
    await ui(`selectGame('all'); true`); await sleep(5000);
    e = await estado();
    check('Voltando a Todas as contas: PokeAFK reabre e roda', /AFK=eco:10/.test(e) && await ui(`${afk}.ready && !${afk}.unloaded && ${afk}.wv.isConnected`), e);
    await salvarConfig(true, false);
    await ui(`selectGame('pokemoon'); true`); await sleep(1200);
    e = await estado();
    check('Opção desligada: PokeAFK não fecha', /AFK=eco:10/.test(e), e);
    check('Não mudou o Normal/Eco/Pausado de cada conta', await cpus() === cpuAntes, await cpus());
    check('Memória do PC lida (para o aviso)', await ui(`api.metrics().then((m) => !!(m.sys && m.sys.total > 0 && m.sys.free > 0))`));
    await ui(`selectGame('all'); true`); await sleep(500);
    await salvarConfig(false, true);
    e = await estado();
    check('Desligou: tudo volta como estava', e === antes && !(await ui(`document.body.classList.contains('lite')`)), e);
  } catch (err) { check('Erro', false, err.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
