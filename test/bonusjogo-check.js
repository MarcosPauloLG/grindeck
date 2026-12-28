'use strict';
// Horas de bônus lidas do jogo (PokeIdle): página falsa no lugar do pokeidle.io
// (interceptada só na partição da conta de teste), com as janelas "Bônus Twitch"
// e "Bônus na Kick" iguais às do jogo. Nenhuma conta real, nada sai para a internet.
const fs = require('fs');
const path = require('path');
const { session } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };

const cartao = (icone, nome, pontos, tempo) => `<div class="card"><div class="ic">${icone}</div><div class="nm">+15% ${nome}</div>
  <div class="pt"><span>${pontos}</span> <span class="up">pontos</span></div>${tempo ? `<span class="badge">⏱ ${tempo}</span>` : '<small class="up">1h por resgate</small>'}</div>`;
const janela = (id, titulo, site, cards) => `<div class="modal" id="${id}" hidden><div class="box">
  <div class="head"><h2>${titulo}</h2><button class="x" onclick="document.getElementById('${id}').hidden = true">✕</button></div>
  <div class="top"><b>+15%</b> Assista às lives dos canais oficiais na ${site}, junte os pontos do canal e troque por bônus no jogo: cada resgate vale 1h de +15%.</div>
  <div class="cards">${cards}</div>
  <p>As horas se somam: resgatar o mesmo bônus 3 vezes dá 3× o tempo.</p>
  <h4>Canais oficiais na ${site}</h4><div class="canal">Canal1 <span class="up">pontos ativos</span> 1.831 AO VIVO</div></div></div>`;

const PAGINA = `<!doctype html><meta charset="utf-8"><title>PokeIdle falso</title>
<style>.up{text-transform:uppercase}.modal{position:fixed;inset:0;background:#0008}.modal[hidden]{display:none}.box{background:#c76;margin:20px;padding:10px}
.cards{display:flex;gap:8px}.card{border:1px solid;padding:6px}.side div{cursor:pointer;padding:4px}</style>
<div class="side"><div id="b-tw">Bônus Twitch</div><div id="b-kk">Kick ao vivo</div><div>+50% XP</div></div>
<main id="jogo">tela do jogo</main>
${janela('m-tw', 'Bônus Twitch', 'Twitch', cartao('🥷', 'XP', 300, '26d 21h') + cartao('🎒', 'Capture Boost', 500, '2h 23m') + cartao('✨', 'Shiny Boost', '1.000', ''))}
${janela('m-kk', 'Bônus na Kick', 'Kick', cartao('🥷', 'XP', 200, '') + cartao('🎒', 'Capture Boost', 500, '') + cartao('✨', 'Shiny Boost', '1.000', ''))}
<script>
  window.cliques = [];
  document.getElementById('b-tw').onclick = () => { cliques.push('b-tw'); setTimeout(() => { document.getElementById('m-tw').hidden = false; }, 200); };
  document.getElementById('b-kk').onclick = () => { cliques.push('b-kk'); setTimeout(() => { document.getElementById('m-kk').hidden = false; }, 200); };
  document.addEventListener('click', (e) => { if (e.target.closest('.card')) cliques.push('CARTAO'); }, true);
</script>`;

const cardAfk = (nome, sub, p) => `<div class="card"><b>+10% ${nome}</b><small>${sub}</small><div class="tab">
  <span>1h</span><span>${p[0]}</span><span>3h</span><span>${p[1]}</span><span>5h</span><span>${p[2]}</span><span>10h</span><span>${p[3]}</span></div><small>pontos por resgate</small></div>`;
const PAGINA_AFK = `<!doctype html><meta charset="utf-8"><title>pokeAFK falso</title>
<style>.modal{position:fixed;inset:0;background:#0008}.modal[hidden]{display:none}.box{background:#223;color:#fff;margin:20px;padding:10px;width:900px}
.head{display:flex;justify-content:space-between}.cards{display:flex;gap:8px}.card{border:1px solid;padding:6px}.chip{border:1px solid;padding:2px;cursor:pointer}
.g{display:flex;gap:20px}</style>
<div class="treinador">LoboGB <span>Treinador · Nv. 186</span> <span class="chip" id="chip-twitch"><svg width="8" height="8"></svg>Twitch</span> <span class="chip" id="chip-kick">Kick</span></div>
<a href="https://www.twitch.tv/">Twitch</a>
<main>mapa do jogo</main>
<div class="modal" id="m-live" hidden><div class="box">
  <div class="head"><h2>✦ Bônus de live ✦</h2><button id="fechar"><svg width="12" height="12"></svg></button></div>
  <div><b>+10%</b> Assista aos streamers parceiros e troque os pontos do canal por bônus no pokeAFK.</div>
  <div class="cards">${cardAfk('Drop', 'Drops das hunts', [200, 550, 900, '1.700'])}${cardAfk('XP', 'Treinador e Pokémon', [300, 800, '1.300', '2.500'])}${cardAfk('Captura', 'Chance de cada bola', [450, '1.250', '2.000', '3.800'])}</div>
  <p>Resgate o bônus na live: 1h, 3h, 5h ou 10h, quantas vezes quiser. Os resgates somam tempo, até 48h guardadas em cada bônus.</p>
  <div class="guard"><b>Seus bônus guardados</b><div class="g">
    <div><span>+10% Drop</span> <span><span id="g-drop">0h</span> de 48h</span></div>
    <div><span>+10% XP</span> <span><span id="g-xp">38h</span> de 48h</span></div>
    <div><span>+10% Captura</span> <span><span id="g-cap">0h</span> de 48h</span></div></div>
  <small>Cada bônus guarda até 48h e o espaço volta conforme é usado.</small></div>
  <h4>Offline agora</h4><div>bio1uc · Offline</div>
</div></div>
<script>
  window.cliques = [];
  const abre = (id) => () => { cliques.push(id); setTimeout(() => { document.getElementById('m-live').hidden = false; }, 200); };
  document.getElementById('chip-twitch').onclick = abre('chip-twitch');
  document.getElementById('chip-kick').onclick = abre('chip-kick');
  document.getElementById('fechar').onclick = () => { cliques.push('fechar'); document.getElementById('m-live').hidden = true; };
  document.querySelector('a').onclick = (e) => { e.preventDefault(); cliques.push('LINK'); };
  document.addEventListener('click', (e) => { if (e.target.closest('.card')) cliques.push('CARTAO'); }, true);
</script>`;

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const shot = async (n) => fs.writeFileSync(path.join(out, n), (await win.capturePage()).toPNG());
  try {
    const ses = session.fromPartition('persist:painel-b1');
    ses.protocol.handle('https', () => new Response(PAGINA, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    await sleep(3000);
    await ui(`views.get('b1').ready = false; views.get('b1').wv.loadURL('https://pokeidle.io/'); true`);
    for (let i = 0; i < 40 && !(await ui(`!!(views.get('b1') || {}).ready`)); i++) await sleep(500);
    await sleep(1500);
    const pg = (js) => ui(`views.get('b1').wv.executeJavaScript(${JSON.stringify(js)})`);
    check('Página falsa do PokeIdle carregou', /Bônus Twitch/.test(await pg('document.body.innerText')));

    // 1) Leitura sem abrir: janelas fechadas, não clica em nada.
    await ui(`lerBonusJogo(views.get('b1'), false).then((r) => { window.__r0 = r; })`);
    await sleep(800);
    check('Sem abrir: não clica e não lê janela escondida', (await pg('cliques.length')) === 0 && !(await ui('JSON.stringify(window.__r0.lido)')).includes('XP'), JSON.stringify(await pg('cliques')));

    // 2) Mesmo na hora de reler, o Grindeck não abre nada no PokeIdle (regra do jogo de 27/12/2026).
    await ui(`(() => { const v = views.get('b1'); v.bjDesde = 1; v.bjEm = 0; bonusJogoTick(); return true; })()`);
    await ui(`lerBonusJogo(views.get('b1'), true).then(() => true)`);
    await sleep(4000);
    check('PokeIdle: não clica nem abre janela, nem na hora de reler', (await pg('cliques.length')) === 0 && await pg(`document.getElementById('m-tw').hidden && document.getElementById('m-kk').hidden`), JSON.stringify(await pg('cliques')));
    // A pessoa abre as duas janelas: aí o Grindeck lê.
    await pg(`document.getElementById('m-tw').hidden = false; document.getElementById('m-kk').hidden = false; true`);
    const r = await ui(`lerBonusJogo(views.get('b1'), true)`);
    const H = 3600000;
    const tw = r && r.lido && r.lido.twitch || {};
    const kk = r && r.lido && r.lido.kick || {};
    check('Twitch: XP 26d 21h, Captura 2h 23m, Shiny parado', tw.XP === (26 * 24 + 21) * H && tw.Captura === 2 * H + 23 * 60000 && tw.Shiny === 0, JSON.stringify(tw));
    check('Kick: os três parados', kk.XP === 0 && kk.Captura === 0 && kk.Shiny === 0, JSON.stringify(kk));
    check('Leu as duas sem clicar', (await pg('cliques.length')) === 0, await pg('cliques.join()'));
    await pg(`document.getElementById('m-tw').hidden = true; document.getElementById('m-kk').hidden = true; true`);

    // 3) Banco de horas usa as horas do jogo.
    const esc = await ui(`(() => { const p = cfg.panels.find((x) => x.id === 'b1'); const t = chooseBonus(p, 'twitch'), k = chooseBonus(p, 'kick');
      return { tw: shortBonus(t.titles[0]), kk: shortBonus(k.titles[0]), why: t.why, jogo: p.bonusBank.twitch.jogo > 0 }; })()`);
    check('Twitch: XP cheio (26 dias) e Shiny desligado: liga o Shiny (nenhum bônus off)', esc.tw === 'Shiny', JSON.stringify(esc));
    check('Kick: tudo parado, vai para XP', esc.kk === 'XP', JSON.stringify(esc));
    check('Marca que as horas vieram do jogo', esc.jogo);
    const linhas = await ui(`JSON.stringify(bankRows(cfg.panels.find((x) => x.id === 'b1')).map((r) => [r.label, r.why, r.items.map((i) => fmtHoras(i.rem)).join(' ')]))`);
    check('Tela do banco: "26d 21h" e "horas do jogo"', /26d 21h/.test(linhas) && /horas do jogo/.test(linhas), linhas);

    // 4) Você abriu a janela da Kick com outro valor: só lê, sem clicar.
    await pg(`document.querySelector('#m-kk .card').insertAdjacentHTML('beforeend', '<span class="badge">⏱ 5h 10m</span>'); document.querySelector('#m-kk .card small').remove(); document.getElementById('m-kk').hidden = false; cliques.length = 0; true`);
    const r2 = await ui(`lerBonusJogo(views.get('b1'), false)`);
    check('Janela aberta por você: lê sem clicar', r2.lido.kick && r2.lido.kick.XP === 5 * H + 10 * 60000 && (await pg('cliques.length')) === 0, JSON.stringify(r2.lido.kick));
    check('Janela que você abriu continua aberta', await pg(`!document.getElementById('m-kk').hidden`));
    await shot('bonusjogo.png');

    // 4b) Resgate novo: leitura feita logo depois (o jogo ainda sem mostrar) não apaga a hora; leitura maior vale.
    const soma = await ui(`(() => { const p = cfg.panels.find((x) => x.id === 'b1'); const u = () => Math.round((p.bonusBank.kick.until[0] - Date.now()) / 3600000);
      const xp = 'Bônus +15% XP PokeIdle'; bonusDoJogo(p, 'kick', { XP: 0 }); const a = u(); creditBonus(p, 'kick', xp, ''); bonusDoJogo(p, 'kick', { XP: 0 }, BJ_ESPERA); const b = u(); bonusDoJogo(p, 'kick', { XP: 9 * 3600000 }); return [a, b, u()].join(); })()`);
    check('Leitura logo depois do resgate não apaga a hora nova', soma === '0,1,9', soma);
    const velha = await ui(`textoLeitura(Date.now() - 3 * 3600000) + textoLeitura(Date.now() - 300000)`);
    check('Sem leitura recente: diz que conta pelos resgates', velha === ' · horas contadas pelos resgates · horas do jogo (lidas há 5 min)', velha);

    // 5) Salvo no config.
    await sleep(1500);
    const cfgDisco = JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'config.json'), 'utf8'));
    const bb = (cfgDisco.panels.find((x) => x.id === 'b1') || {}).bonusBank || {};
    check('Horas salvas no config', bb.twitch && bb.twitch.jogo > 0 && bb.twitch.until[0] > Date.now() + 26 * 24 * H, JSON.stringify(bb).slice(0, 160));

    // 6) PokeAFK: "Bônus de live" com "Seus bônus guardados" (um banco só).
    session.fromPartition('persist:painel-b2').protocol.handle('https', () => new Response(PAGINA_AFK, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    await ui(`views.get('b2').ready = false; views.get('b2').wv.loadURL('https://pokeafk.io/'); true`);
    for (let i = 0; i < 40 && !(await ui(`!!(views.get('b2') || {}).ready`)); i++) await sleep(500);
    await sleep(1500);
    const pa = (js) => ui(`views.get('b2').wv.executeJavaScript(${JSON.stringify(js)})`);
    const ra0 = await ui(`lerBonusJogo(views.get('b2'), false)`);
    check('PokeAFK sem abrir: não clica nem lê janela fechada', !ra0.lido && (await pa('cliques.length')) === 0, JSON.stringify(ra0));
    const ra = await ui(`lerBonusJogo(views.get('b2'), true)`);
    check('PokeAFK: lê Drop 0h, XP 38h, Captura 0h', ra && ra.lido && ra.lido.XP === 38 * H && ra.lido.Drop === 0 && ra.lido.Captura === 0, JSON.stringify(ra));
    check('PokeAFK: clicou só na etiqueta (Twitch ou Kick) e no X', /^chip-(twitch|kick),fechar$/.test(await pa('cliques.join()')), await pa('cliques.join()'));
    check('PokeAFK: fechou a janela', ra.fechou && await pa(`document.getElementById('m-live').hidden`));
    const ea = await ui(`(() => { const p = cfg.panels.find((x) => x.id === 'b2'); return [shortBonus(chooseBonus(p, 'twitch').titles[0]), shortBonus(chooseBonus(p, 'kick').titles[0])].join('/'); })()`);
    check('PokeAFK: XP com 38h (passou de 24h) → resgata Drop pela Twitch e pela Kick', ea === 'Drop/Drop', ea);
    // Drop chegou a 12h: vai para Captura.
    await pa(`document.getElementById('g-drop').textContent = '12h'; document.getElementById('m-live').hidden = false; true`);
    await ui(`lerBonusJogo(views.get('b2'), false)`);
    const eb = await ui(`shortBonus(chooseBonus(cfg.panels.find((x) => x.id === 'b2'), 'twitch').titles[0])`);
    check('PokeAFK: Drop em 12h → Captura', eb === 'Captura', eb);
    await pa(`document.getElementById('g-cap').textContent = '12h'; true`);
    await ui(`lerBonusJogo(views.get('b2'), false)`);
    const ec = await ui(`shortBonus(chooseBonus(cfg.panels.find((x) => x.id === 'b2'), 'twitch').titles[0])`);
    check('PokeAFK: XP 38h, Drop 12h, Captura 12h → continua no XP', ec === 'XP', ec);
    await pa(`document.getElementById('g-xp').textContent = '11h 50m'; true`);
    await ui(`lerBonusJogo(views.get('b2'), false)`);
    const ed = await ui(`shortBonus(chooseBonus(cfg.panels.find((x) => x.id === 'b2'), 'twitch').titles[0])`);
    check('PokeAFK: XP caiu para 11h50 → volta para XP', ed === 'XP', ed);
  } catch (e) {
    check('Erro inesperado', false, String(e && e.stack || e).slice(0, 300));
  }
  console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
  quit();
};
