'use strict';
// Jogos padrão novos (ex.: Huntera) aparecem uma vez para quem já usava o app.
// CASO=antigo | removido | novo (ver run-jogos.ps1). Sem contas e sem abrir jogos.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); if (!c) falhas++; };
  try {
    await sleep(4000);
    const ids = await win.webContents.executeJavaScript('cfg.games.map(g => g.id).join(",")', true);
    const seeded = await win.webContents.executeJavaScript('JSON.stringify(cfg.gamesSeeded)', true);
    const caso = process.env.CASO;
    const tem = (id) => ids.split(',').includes(id);
    if (caso === 'antigo') {
      ok(tem('huntera'), `quem já usava ganha o Huntera (${ids})`);
      ok(!tem('tibidle'), 'jogo que a pessoa tinha removido não volta');
    } else if (caso === 'removido') {
      ok(!tem('huntera'), `Huntera removido não volta (${ids})`);
    } else {
      ok(['pokeafk', 'pokeidle', 'pokemoon', 'tibidle', 'grandline', 'huntera', 'narutoidle'].every(tem), `app novo: todos os jogos (${ids})`);
    }
    if (caso === 'novo') {
      const lim = await win.webContents.executeJavaScript(`(() => { const p = cfg.panels, a = aviso; let t = ''; aviso = (k, x) => { t = x; }; const com = (n) => { cfg.panels = Array.from({ length: n }, () => ({ gameId: 'narutoidle' })); return limiteDoJogo('narutoidle'); }; const r = [com(3), com(4), t]; cfg.panels = p; aviso = a; return r.join(' | '); })()`, true);
      ok(/^true \| false \| Na regra do Naruto Idle Online só pode ter 4 contas/.test(lim), `limite do Naruto: ${lim}`);
    }
    ok(/huntera/.test(seeded), `lista de oferecidos salva (${seeded})`);
    const g = await win.webContents.executeJavaScript('JSON.stringify(gameById("huntera") || null)', true);
    if (caso !== 'removido') ok(/huntera\.com\.br\/login/.test(g), `link do Huntera: ${g}`);
  } catch (e) { ok(false, `erro: ${e.message}`); }
  console.log(`RESULTADO ${falhas ? 'FALHOU' : 'OK'}`);
  quit();
};
