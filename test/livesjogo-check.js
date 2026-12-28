'use strict';
// Naruto Idle Online e Farm Ricochet: streamers, vínculo e horas lidos do jogo, ordem dos bônus
// do Naruto e boost à escolha do Farm. Jogos, Twitch e Kick são respostas falsas (interceptadas
// nas partições do teste): nenhuma conta real, nada sai para a internet.
const fs = require('fs');
const path = require('path');
const { session } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const H = 3600000;

// O que cada "servidor" responde; o teste muda no caminho.
const M = {
  narutoLogado: false,
  narutoLive: {
    disponivel: { twitch: true, kick: true },
    vinculos: { twitch: null, kick: null },
    canais: [
      { plataforma: 'twitch', nome: 'Ninja Um', url: 'https://www.twitch.tv/NinjaUm', aoVivo: false, espectadores: null },
      { plataforma: 'twitch', nome: 'Ninja Dois', url: 'https://www.twitch.tv/ninjadois', aoVivo: true, espectadores: 10 },
      { plataforma: 'kick', nome: 'Ninja Dois', url: 'https://kick.com/ninjadois', aoVivo: true, espectadores: 5 },
      { plataforma: 'twitch', nome: 'Golpe', url: 'https://twitch.tv.golpe.example/x', aoVivo: true, espectadores: 1 },
    ],
  },
  bonusLive: null,
  farmLinks: [{ provider: 'twitch', displayName: 'ContaTeste' }],
  aoVivo: new Set(['ninjadois', 'fazendeira']),
  saldo: 160,
  pedidosStatus: [],
};
const farmCanais = {
  twitch: [{ name: 'Sem Loja', slug: 'semloja', live: true, viewers: 9, rewardCodes: [] }, { name: 'Fazendeira', slug: 'fazendeira', live: true, viewers: 4, rewardCodes: ['farm_boost_all'] }],
  kick: [{ name: 'Celeiro', slug: 'celeiro', live: false, viewers: 0, rewardCodes: ['farm_boost_all'] }],
};
// Nomes e preços copiados dos prêmios de um canal parceiro dos dois jogos.
const PREMIOS = [
  ['Naruto Idle: +10% de Desperto por 5 h', 500], ['Bônus +15% XP PokeIdle (3h)', 900], ['Naruto Idle: +10% de XP por 5 h', 150],
  ['Farm Ricochet · +15% Stone (1h)', 300], ['Farm Ricochet · +15% Plants (1h)', 300], ['HP Idle: +20% XP (1h)', 300], ['Naruto Idle: +10% de Selamento por 5 h', 250],
  ['Farm Ricochet · +15% All Resources (1h)', 750], ['Farm Ricochet · +15% Wood (1h)', 300], ['CraftIdle: +10% XP (5 h)', 1500], ['Farm Ricochet · +15% Gold (1h)', 300],
];
const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', ...extra } });
const pagina = (t) => new Response(`<!doctype html><meta charset="utf-8"><title>${t}</title><canvas></canvas><p>${t} falso</p>`, { headers: { 'content-type': 'text/html; charset=utf-8' } });

async function responder(req) {
  const u = new URL(req.url);
  if (u.hostname === 'narutoidleonline.com') {
    if (u.pathname === '/api/live') return M.narutoLogado ? json(M.narutoLive) : json({ erro: 'nao_autenticado' }, 401);
    if (u.pathname === '/api/eu') return M.narutoLogado ? json({ usuario: 'segredo', email: 'nao-pode-sair', bonusLive: M.bonusLive }) : json({}, 401);
    return pagina('Naruto');
  }
  if (u.hostname === 'api.farmricochet.com') {
    const cors = { 'access-control-allow-origin': 'https://farmricochet.com', 'access-control-allow-credentials': 'true' };
    const m = u.pathname.match(/creator-streams\/partners\/(twitch|kick)$/);
    if (m) return json({ channels: farmCanais[m[1]] }, 200, cors);
    if (/links\/viewer$/.test(u.pathname)) return json({ links: M.farmLinks, available: { twitch: true, kick: true } }, 200, cors);
    return json({}, 404, cors);
  }
  if (u.hostname === 'farmricochet.com') return pagina('Farm');
  if (u.hostname === 'gql.twitch.tv') {
    const { query = '' } = JSON.parse(await req.text());
    const us = query.match(/users\(logins:(\[[^\]]*\])/);
    if (us) {
      const l = JSON.parse(us[1]);
      M.pedidosStatus.push(l);
      return json({ data: { users: l.map((login) => ({ login, stream: M.aoVivo.has(login) ? { id: '1' } : null })) } });
    }
    if (/customRewards/.test(query)) return json({ data: { channel: { communityPointsSettings: { customRewards: PREMIOS.map(([title, cost]) => ({ title, cost, isEnabled: true, isPaused: false, isInStock: true })) } } } });
    return json({ data: { currentUser: { id: '7', login: 'contateste' }, user: { id: '9', stream: { id: '1', game: null } }, channel: { communityPointsSettings: { isEnabled: true }, self: { communityPoints: { balance: M.saldo, availableClaim: null } } } } });
  }
  return new Response(null, { status: 204 });
}

module.exports = async function ({ win, quit }) {
  const out = process.env.MULTIIDLE_SHOTS || __dirname;
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const shot = async (n) => fs.writeFileSync(path.join(out, n), (await win.capturePage()).toPNG());
  const ler = (id) => ui(`lerLivesJogo(views.get('${id}'))`);
  const nomes = (id, site) => ui(`(() => { const c = chooseBonus(cfg.panels.find((x) => x.id === '${id}'), '${site}'); return c ? c.titles.map((t) => boostsDe(gameById(cfg.panels.find((x) => x.id === '${id}').gameId)) ? boostNome(gameById('farmricochet'), t) : shortBonus(t)).join(' > ') : 'nada'; })()`);
  try {
    for (const s of [session.defaultSession, ...['persist:painel-n1', 'persist:painel-f1', 'persist:lives-check'].map((p) => session.fromPartition(p))]) s.protocol.handle('https', responder);
    for (const p of ['n1', 'f1']) await session.fromPartition(`persist:painel-${p}`).cookies.set({ url: 'https://www.twitch.tv', domain: '.twitch.tv', name: 'auth-token', value: 'falso', secure: true });
    win.show();
    await sleep(2500);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); for (const v of views.values()) v.wv.reload(); true`);
    await sleep(3000);

    // ---------- Naruto ----------
    check('Naruto: quem já usava ganha os bônus prontos, na ordem XP > Selamento > Desperto', await nomes('n1', 'twitch') === 'XP > Selamento > Desperto' && await nomes('n1', 'kick') === 'XP > Selamento > Desperto', await nomes('n1', 'twitch'));
    let r = await ler('n1');
    check('Naruto sem login: não lê e não apaga nada', r && !r.ok && r.onde === 'login' && !(await ui(`!!gameById('narutoidle').livesJogo`)), JSON.stringify(r));
    M.narutoLogado = true;
    r = await ler('n1');
    let l = JSON.parse(await ui(`JSON.stringify(gameById('narutoidle').livesJogo)`));
    check('Naruto: lê a lista separada em Twitch e Kick', r.ok && l.twitch.map((x) => x.c).join() === 'ninjaum,ninjadois' && l.kick.map((x) => x.c).join() === 'ninjadois', JSON.stringify(l));
    check('Endereço que não é da Twitch nem da Kick fica de fora', !JSON.stringify(l).includes('golpe'));
    check('Da ficha da conta não sai nada além das horas', !(await ui('JSON.stringify(cfg)')).match(/segredo|nao-pode-sair/));

    await ui('refreshLives()');
    let abertas = await ui(`[...liveViews.values()].filter((x) => x.p.id === 'n1').map((x) => x.site + ':' + x.channel).join()`);
    check('Assiste quem está ao vivo na lista do jogo', abertas === 'twitch:ninjadois', abertas);
    check('Não pergunta à Twitch por quem o jogo diz que está fora do ar', !M.pedidosStatus.at(-1).includes('ninjaum') && M.pedidosStatus.at(-1).includes('ninjadois'), M.pedidosStatus.at(-1).join());
    await sleep(1500);
    await ui('stateTick()');
    await sleep(800);
    const due = (id) => ui(`(async () => { const lv = [...liveViews.values()].find((x) => x.p.id === '${id}' && x.site === 'twitch'); lv.blockedUntil = 0; lv.rewardsTry = 0; const d = await redeemDue(lv); return [d, lv.lastRedeemMsg || '', lv.cost]; })()`);
    let d = await due('n1');
    check('Naruto sem vínculo: não gasta os pontos e diz o que falta', d[0] === false && /vincule a sua Twitch no jogo/.test(d[1]), d.join(' | '));
    M.narutoLive.vinculos.twitch = 'OutraConta';
    await ler('n1');
    d = await due('n1');
    check('Naruto vinculado a outra Twitch: não gasta os pontos', d[0] === false && /daqui é contateste, mas a vinculada no jogo é OutraConta/.test(d[1]), d.join(' | '));
    M.narutoLive.vinculos.twitch = 'ContaTeste';
    await ler('n1');
    d = await due('n1');
    check('Naruto vinculado: resgata o XP por 150', d[0] === true && d[2] === 150, d.join(' | '));

    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'n1'), 'twitch', 'Naruto Idle: +10% de XP por 5 h', 'Naruto Idle: +10% de XP por 5 h'); true`);
    const horas = () => ui(`(() => { const p = cfg.panels.find((x) => x.id === 'n1'); return poolStatus(p, prioOfPanel(p), 'twitch').rem.map((x) => Math.round(x / 3600000)).join(); })()`);
    check('Cada resgate do Naruto soma 5h', await horas() === '5,0,0', await horas());
    check('Depois do XP vem o Selamento', (await nomes('n1', 'twitch')).startsWith('Selamento'), await nomes('n1', 'twitch'));
    d = await due('n1');
    check('Sem ponto para o Selamento: junta', d[0] === false && /juntando pontos \(160 de 250\)/.test(d[1]), d.join(' | '));
    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'n1'), 'twitch', 'Naruto Idle: +10% de Selamento por 5 h', ''); true`);
    check('Depois do Selamento vem o Desperto', (await nomes('n1', 'twitch')).startsWith('Desperto'), await nomes('n1', 'twitch'));
    const agora = Date.now();
    M.bonusLive = { twitch: { xp: agora + 30 * H, selamento: agora + 3 * H, desperto: null } };
    await ler('n1');
    check('As horas do jogo trocam a conta do Grindeck', await horas() === '30,3,0', await horas());
    await ui(`cfg.panels.find((x) => x.id === 'n1').lives.lastRedeem.twitch = Date.now(); true`);
    M.bonusLive = { twitch: {} };
    await ler('n1');
    check('Logo depois de um resgate, espera o jogo somar', await horas() === '30,3,0', await horas());

    // A lista muda: quem saiu some, quem entrou vai para o fim, a ordem dos outros fica.
    M.narutoLive.canais = [{ plataforma: 'twitch', nome: 'Novo', url: 'https://www.twitch.tv/novo_ninja', aoVivo: true }, ...M.narutoLive.canais.filter((c) => c.nome !== 'Ninja Um' && c.nome !== 'Golpe')];
    await ler('n1');
    check('A ordem dos canais não embaralha', await ui(`canaisDe(gameById('narutoidle'), 'twitch').join()`) === 'ninjadois,novo_ninja', await ui(`canaisDe(gameById('narutoidle'), 'twitch').join()`));
    await ui(`gameById('narutoidle').liveChannels.twitch = ['meu_canal', 'novo_ninja']; true`);
    check('Os canais escritos pela pessoa vêm primeiro', await ui(`canaisDe(gameById('narutoidle'), 'twitch').join()`) === 'meu_canal,novo_ninja,ninjadois');

    // ---------- Farm Ricochet ----------
    check('Farm sem escolha: não resgata e pede para escolher', await nomes('f1', 'twitch') === '' && await ui(`/escolha o boost/.test(chooseBonus(cfg.panels.find((x) => x.id === 'f1'), 'twitch').why)`));
    r = await ler('f1');
    l = JSON.parse(await ui(`JSON.stringify(gameById('farmricochet').livesJogo)`));
    check('Farm: lê Twitch e Kick, com loja pronta na frente', r.ok && l.twitch.map((x) => x.c).join() === 'fazendeira,semloja' && l.kick.map((x) => x.c).join() === 'celeiro', JSON.stringify(l));

    await ui(`selectGame('farmricochet'); openLivesConfig('farmricochet'); true`);
    await sleep(500);
    const visivel = (s) => ui(`(() => { const e = document.querySelector('${s}'); return !!e && e.getClientRects().length > 0; })()`);
    check('Janela do Farm: escolha do boost no lugar da prioridade', await visivel('#lives-escolha') && !(await visivel('#lives-prio')) && await visivel('#lives-jogo'));
    const ops = await ui(`[...document.querySelectorAll('.lj-boost')].map((e) => e.innerText.replace(/\\s+/g, ' ').trim()).join(' / ')`);
    check('Os cinco boosts com o preço', ops === 'Planta +15% · 1h · 300 pontos / Madeira +15% · 1h · 300 pontos / Pedra +15% · 1h · 300 pontos / Ouro +15% · 1h · 300 pontos / Os quatro juntos +15% · 1h · 750 pontos', ops);
    check('Nada vem marcado', await ui(`document.querySelectorAll('#lives-escolha-ops input:checked').length`) === 0);
    await ui(`document.querySelectorAll('#lives-escolha-ops input').forEach((i) => { i.checked = /Plants|Gold/.test(i.value); }); true`);
    await sleep(300);
    await shot('farm-lives.png');
    await ui(`document.getElementById('form-lives').requestSubmit(); true`);
    await sleep(1500);
    check('Salva os marcados', await nomes('f1', 'twitch') === 'Planta > Ouro', await nomes('f1', 'twitch'));
    abertas = await ui(`[...liveViews.values()].filter((x) => x.p.id === 'f1').map((x) => x.site + ':' + x.channel).join()`);
    check('Farm: assiste a lista do jogo', /twitch:fazendeira/.test(abertas), abertas);
    M.saldo = 400;
    await ui(`Promise.all([...liveViews.keys()].map((k) => api.liteRefresh(k))).then(() => stateTick()).then(() => 1)`);
    await sleep(500);
    d = await due('f1');
    check('Farm vinculado: resgata a Planta por 300', d[0] === true && d[2] === 300, d.join(' | '));
    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'f1'), 'twitch', 'Farm Ricochet · +15% Plants (1h)', ''); true`);
    check('Reveza: agora é a vez do Ouro', (await nomes('f1', 'twitch')).startsWith('Ouro'), await nomes('f1', 'twitch'));
    await sleep(20);
    await ui(`creditBonus(cfg.panels.find((x) => x.id === 'f1'), 'kick', 'Farm Ricochet · +15% Gold (1h)', ''); true`);
    check('E volta para a Planta', (await nomes('f1', 'twitch')).startsWith('Planta'), await nomes('f1', 'twitch'));
    await ui(`showLivesFor('f1'); true`);
    await sleep(500);
    const banco = await ui(`document.getElementById('lives-bank').innerText.replace(/\\s+/g, ' ')`);
    check('Mostrar lives do Farm: próximo boost e quantos já foram', /próximo: Planta.*Mochila.*Planta 1×.*Ouro 1×/.test(banco), banco);
    await shot('farm-mostrar.png');
    await ui(`hideLives(); true`);

    // ---------- Janela do Naruto e o que fica salvo ----------
    await ui(`selectGame('narutoidle'); openLivesConfig('narutoidle'); true`);
    await sleep(500);
    const ordem = await ui(`[...document.querySelectorAll('#prio-twitch select')].map((s) => shortBonus(s.value)).join(' > ')`);
    check('Janela do Naruto mostra a ordem e a lista do jogo', ordem === 'XP > Selamento > Desperto' && await visivel('#lives-jogo') && !(await visivel('#lives-escolha')), ordem);
    check('Na janela, Twitch e Kick separadas', await ui(`document.getElementById('lives-jogo-twitch').innerText.replace(/\\s+/g, ' ').trim() + ' | ' + document.getElementById('lives-jogo-kick').innerText.trim()`) === 'ninjadois novo_ninja | ninjadois');
    await shot('naruto-lives.png');
    await ui(`(() => { const f = document.getElementById('form-lives'); f.canaisAuto.checked = false; f.prioOn.checked = false; document.querySelectorAll('.prio-cols select').forEach((s) => { s.value = ''; }); f.requestSubmit(); return true; })()`);
    await sleep(500);
    check('Desligar a lista do jogo deixa só os canais escritos', await ui(`canaisDe(gameById('narutoidle'), 'twitch').join()`) === 'meu_canal,novo_ninja');
    const volta = await ui(`(() => { const g = sanitizeGame(JSON.parse(JSON.stringify(gameById('narutoidle')))); return [g.bonusPrio.on, g.bonusPrio.twitch.length, g.canaisAuto].join(); })()`);
    check('Quem desligou a prioridade no Naruto não a vê voltar', volta === 'false,0,false', volta);
    const farm = await ui(`(() => { const g = sanitizeGame(JSON.parse(JSON.stringify(gameById('farmricochet')))); const p = sanitizePanel(JSON.parse(JSON.stringify(cfg.panels.find((x) => x.id === 'f1')))); return [g.bonusEscolha.length, g.livesJogo.twitch.length, Object.keys(p.bonusGiro).length, p.vinculoLive.twitch].join(); })()`);
    check('Escolha, lista, contagem e vínculo do Farm continuam ao reabrir', farm === '2,2,2,ContaTeste', farm);

    // ---------- Os outros jogos não mudam ----------
    check('PokeIdle continua XP > Shiny > Captura', await ui(`sanitizePrio(undefined, gameById('pokeidle')).twitch.map(shortBonus).join()`) === 'XP,Shiny,Captura');
    await ui(`openLivesConfig('pokeidle'); true`);
    await sleep(300);
    check('Janela do PokeIdle sem os blocos novos', !(await visivel('#lives-jogo')) && !(await visivel('#lives-escolha')) && await visivel('#lives-prio'));
    await ui(`document.getElementById('dlg-lives').close(); true`);
  } catch (e) {
    check('Erro inesperado', false, e.stack);
  } finally {
    console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
    quit();
  }
};
