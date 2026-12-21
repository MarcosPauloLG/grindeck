'use strict';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message);
  let ok = 0, n = 0; const check = (c, nome, d = '') => { n++; if (c) ok++; console.log((c ? 'PASS' : 'FAIL') + '  ' + nome + (d ? `  (${d})` : '')); };
  await sleep(6000);
  const id = await ui(`(() => { const v = [...views.values()].find((x) => gameKind(x.p) === 'pokeidle'); return v ? v.p.id : null; })()`);
  check(!!id, 'Existe painel do PokeIdle', id);
  check(await ui(`typeof motorLigar === 'function' && typeof api.motorIniciar === 'function'`) === true, 'Motor carregado');
  const menu = await ui(`(() => { const v = views.get(${JSON.stringify(id)}); openPanelMenu(v, v.el.querySelector('[data-act=menu]')); const t = document.body.innerText; document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); return /Rodar sem navegador/.test(t) && /resgatar o passe diário sozinho/.test(t); })()`);
  check(menu === true, 'Menu da conta tem "Rodar sem navegador"');
  const pas = await ui(`(() => { const v = views.get(${JSON.stringify(id)}); const a = motorPasseLigado(v); motorPasseAlternar(v); const b = motorPasseLigado(v); motorPasseAlternar(v); return [a, b, motorPasseLigado(v)]; })()`);
  check(JSON.stringify(pas) === '[true,false,true]', 'Passe diário liga e desliga (vem ligado)', JSON.stringify(pas));
  const sem = await ui(`api.motorIniciar('teste', { nick: '', token: '' })`);
  check(sem && sem.erro === 'sem-login', 'Sem login o motor não liga', JSON.stringify(sem));
  // Tela do motor e volta ao jogo (sem conectar de verdade)
  const tela = await ui(`(() => { const v = views.get(${JSON.stringify(id)}); v.semNavegador = true; descarregar(v); setOverlay(v, 'motor'); motorPintar(v, { conectado: true, xp: 2657400000, ouro: 226000000, xpH: 29000000, ouroH: 930000 }); return [statusOf(v)[1], v.el.querySelector('.overlay .msg').textContent, v.el.querySelector('.overlay .title').textContent]; })()`);
  check(Array.isArray(tela) && tela[0] === 'Sem navegador' && /XP\/h/.test(tela[1]), 'Tela "Rodando sem navegador" com XP/h', JSON.stringify(tela));
  await ui(`toggleMaximize(${JSON.stringify(id)}); true`); await sleep(800);
  const img = await win.webContents.capturePage(); require('fs').writeFileSync(require('path').join(require('os').tmpdir(), 'motor-tela.png'), img.toPNG());
  await ui(`toggleMaximize(${JSON.stringify(id)}); true`);
  await ui(`motorVerJogo(views.get(${JSON.stringify(id)})); true`); await sleep(1500);
  check(await ui(`(() => { const v = views.get(${JSON.stringify(id)}); return !v.semNavegador && !v.unloaded && v.overlay !== 'motor'; })()`) === true, '"Ver jogo" volta para o navegador');
  console.log(`RESULTADO: ${ok}/${n} passaram`); quit();
};
