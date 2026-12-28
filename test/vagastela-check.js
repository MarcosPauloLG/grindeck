'use strict';
// Tela da divisão das vagas da Twitch e da Kick: PokeAFK, PokeIdle, Naruto e Farm no mesmo login, com jogos e lives falsos.
const fs = require('fs');
const path = require('path');
const { session } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const aoVivo = new Set(['kennzy', 'rodil', 'ryokazera', 'kuuhakugg', 'sagedesempregada']);
const json = (o) => new Response(JSON.stringify(o), { headers: { 'content-type': 'application/json' } });
async function responder(req) {
  const u = new URL(req.url);
  const k = u.pathname.match(/\/channels\/([^/]+)$/);
  if (/kick\.com$/.test(u.hostname) && k) return json({ id: 5, slug: k[1], livestream: { id: 6, is_live: true } });
  if (u.hostname !== 'gql.twitch.tv') return new Response('<!doctype html><title>falso</title>', { headers: { 'content-type': 'text/html' } });
  const { query = '' } = JSON.parse(await req.text());
  const us = query.match(/users\(logins:(\[[^\]]*\])/);
  if (us) return json({ data: { users: JSON.parse(us[1]).map((login) => ({ login, stream: aoVivo.has(login) ? { id: '1' } : null })) } });
  return json({ data: { currentUser: { id: '7', login: 'conta1' }, user: { id: '9', stream: { id: '1', game: null } }, channel: { communityPointsSettings: { isEnabled: true, customRewards: [] }, self: { communityPoints: { balance: 50, availableClaim: null } } } } });
}
module.exports = async function ({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shot = async (n, sel) => {
    let r;
    if (sel) { const b = await ui(`(() => { const e = document.querySelector('${sel}'); e.scrollIntoView({ block: 'center' }); const b = e.getBoundingClientRect(); return [b.x, b.y, b.width, b.height]; })()`); await sleep(900); r = { x: Math.round(b[0]) - 6, y: Math.round(b[1]) - 6, width: Math.round(b[2]) + 12, height: Math.round(b[3]) + 12 }; }
    await win.capturePage(r); await sleep(400); // a primeira foto pode vir de antes da janela
    fs.writeFileSync(path.join(out, n), (await win.capturePage(r)).toPNG());
  };
  const abertas = () => ui(`[...liveViews.values()].filter((x) => x.site === 'twitch').map((x) => x.p.id + ':' + x.channel).sort().join()`);
  const naKick = () => ui(`[...liveViews.values()].filter((x) => x.site === 'kick').map((x) => x.p.id + ':' + x.channel).sort().join()`);
  const horas = (id, h) => ui(`(() => { const p = cfg.panels.find((x) => x.id === '${id}'); p.bonusBank = { kick: { until: [Date.now() + 1800000, 0, 0], full: [], jogo: 0, xp: 5 }, twitch: { until: ${JSON.stringify(h)}.map((x) => Date.now() + x * 3600000), full: [], jogo: 0 } }; return refreshLives().then(() => 1); })()`);
  const visivel = (s) => ui(`(() => { const e = document.querySelector('${s}'); return !!e && e.getClientRects().length > 0; })()`);
  try {
    for (const s of [session.defaultSession, ...['a1', 'i1', 'n1', 'f1', 'a2', 'i2', 'n2'].map((p) => session.fromPartition(`persist:painel-${p}`)), session.fromPartition('persist:lives-check')]) s.protocol.handle('https', responder);
    win.show();
    await sleep(2500);
    await ui(`appHidden = false; cfg.inicio = false; for (const id of ['n1', 'n2']) cfg.panels.find((x) => x.id === id).vinculoLive = { twitch: 'conta1' }; true`);
    await horas('i1', [14, 0, 0]); await horas('n1', [9, 2.2, 0.7]);
    await horas('i2', [13, 0, 0]); await horas('n2', [15, 13, 12.5]);
    let a = await abertas();
    check('4 contas em 2 logins: só 2 lives da Twitch por login', a === 'i1:kennzy,i2:kennzy,i2:rodil,n1:ryokazera', a);
    let k = await naKick();
    check('Na Kick, as 2 lives de cada login são do PokeIdle', k === 'i1:axt,i1:yetz,i2:axt,i2:yetz', k);
    await ui(`selectGame('narutoidle'); openLivesConfig('narutoidle'); true`);
    await sleep(500);
    check('A explicação aparece na janela Lives', await visivel('#lives-vagas') && await ui(`document.querySelectorAll('.vg-regra').length`) === 5 && await ui(`document.querySelector('[name=vagasAuto]').checked`));
    const t = await ui(`document.getElementById('lives-vagas-agora').innerText.replace(/\\s+/g, ' ')`);
    check('E quem está com cada vaga na Twitch', /Conta 1 ?Twitch 1 PokeIdle kennzy XP sempre ligado 2 Naruto Idle Online ryokazera Desperto com 0h42 – Farm Ricochet só entra quando sobra vaga/.test(t), t);
    check('E na Kick', /Kick 1 PokeIdle axt XP na frente 2 PokeIdle yetz XP, e Captura a cada 8h de XP – PokeAFK, Naruto Idle Online, Farm Ricochet as 2 vagas estão com o PokeIdle/.test(t), t);
    const largura = await ui(`(() => { const d = document.getElementById('dlg-lives'); const b = document.getElementById('lives-vagas'); return [d.scrollWidth <= d.clientWidth + 1, b.scrollWidth <= b.clientWidth + 1, [...document.querySelectorAll('.vg-item')].every((e) => e.scrollWidth <= e.clientWidth + 1)].join(); })()`);
    check('Nada passa da borda', largura === 'true,true,true', largura);
    await shot('vagas-explicacao.png', '#lives-vagas');
    await shot('vagas-janela.png');
    // Desliga pela janela: volta a abrir o que está na coluna.
    await ui(`(() => { const f = document.getElementById('form-lives'); f.vagasAuto.checked = false; f.requestSubmit(); return true; })()`);
    await sleep(1200);
    a = await abertas();
    k = await naKick();
    check('Desligar volta ao número de cada conta', a.split(',').length >= 8 && /a1:bio1uc/.test(k) && await ui('livesOpc().vagas') === false, a);
    await ui(`livesOpcMudar('vagas', true); true`);
    await sleep(1200);
    a = await abertas();
    check('Ligar de novo fecha as que sobram', a === 'i1:kennzy,i2:kennzy,i2:rodil,n1:ryokazera', a);
    await horas('i1', [2, 0, 0]);
    a = await abertas();
    check('XP do PokeIdle baixo: as 2 vagas vão para ele', a.startsWith('i1:kennzy,i1:rodil,i2:'), a);
    await ui(`showLivesFor('n1'); true`);
    await sleep(300);
    const fora = await ui(`document.getElementById('lives-sub').textContent + ' | ' + document.getElementById('lives-empty').textContent`);
    check('"Mostrar lives" do Naruto diz por que está sem live', /espera o XP do PokeIdle ter 6h/.test(fora) && /Kick: as 2 vagas estão com o PokeIdle/.test(fora) && /estão com outro jogo agora/.test(fora), fora);
    await ui(`hideLives(); true`);
    for (const [l, re] of [['en', /Slot 1: always PokeIdle[\s\S]*Both slots: PokeIdle[\s\S]*both slots until it has 6h[\s\S]*XP, and Capture every 8h of XP/], ['es', /Lugar 1: siempre de PokeIdle[\s\S]*Los 2 lugares: de PokeIdle[\s\S]*los 2 lugares hasta tener 6h[\s\S]*XP, y Captura cada 8h de XP/]]) {
      await ui(`(() => { const s = document.getElementById('idioma-select'); s.value = '${l}'; s.dispatchEvent(new Event('change')); return true; })()`);
      await ui(`openLivesConfig('pokeidle'); true`);
      await sleep(600);
      const x = await ui(`document.getElementById('lives-vagas').innerText`);
      check(`Traduzido: ${l}`, re.test(x), re.test(x) ? '' : x.slice(0, 300));
      await ui(`document.getElementById('dlg-lives').close(); true`);
    }
  } catch (e) { check('Erro inesperado', false, e.stack); } finally {
    console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
    quit();
  }
};
