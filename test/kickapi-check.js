'use strict';
// Kick pelo pedido do site (sem depender do painel): lista de prêmios pela API pública
// no processo principal e o script de resgate gerado certinho. Sem login, sem resgatar nada.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  try {
    await sleep(4000);
    check('Script de resgate da Kick existe', await ui(`typeof KICK_REDEEM_API === 'function' && KICK_REDEEM_API(['a'], true).includes('/redeem')`));
    await ui(`api.liteSync([{ key: 'k|kick|orochdgwr', site: 'kick', partition: 'persist:painel-k1', channel: 'orochdgwr' }])`);
    await sleep(3000);
    const list = await ui(`api.liteRewards('k|kick|orochdgwr')`);
    check('Prêmios da Kick pela API (sem abrir página)', Array.isArray(list) && list.length > 3, `${list.length} prêmios`);
    const achou = await ui(`(() => { const l = ${JSON.stringify(list)}; const f = pickReward(l.filter((r) => r.ok), ['pokeAFK +10% XP · 1h']); return f ? f.c.name + ' = ' + f.c.cost : null; })()`);
    check('Acha o prêmio e o preço', !!achou, achou);
    const st = await ui(`api.liteStates()`);
    check('Sem login: avisa e não resgata', st['k|kick|orochdgwr'] && st['k|kick|orochdgwr'].loggedIn === false, JSON.stringify(st['k|kick|orochdgwr']));
    await ui(`api.liteSync([])`);
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
