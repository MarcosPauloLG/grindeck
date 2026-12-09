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

    // 2) Leitura abrindo as janelas.
    const r = await ui(`lerBonusJogo(views.get('b1'), true)`);
    check('Abriu Twitch e Kick', r && r.abriu && r.abriu.join() === 'twitch,kick', JSON.stringify(r));
    const H = 3600000;
    const tw = r && r.lido && r.lido.twitch || {};
    const kk = r && r.lido && r.lido.kick || {};
    check('Twitch: XP 26d 21h, Captura 2h 23m, Shiny parado', tw.XP === (26 * 24 + 21) * H && tw.Captura === 2 * H + 23 * 60000 && tw.Shiny === 0, JSON.stringify(tw));
    check('Kick: os três parados', kk.XP === 0 && kk.Captura === 0 && kk.Shiny === 0, JSON.stringify(kk));
    check('Só clicou nos botões da barra (nunca nos cartões)', (await pg('cliques.join()')) === 'b-tw,b-kk', await pg('cliques.join()'));
    check('Fechou as duas janelas', await pg(`document.getElementById('m-tw').hidden && document.getElementById('m-kk').hidden`));

    // 3) Banco de horas usa as horas do jogo.
    const esc = await ui(`(() => { const p = cfg.panels.find((x) => x.id === 'b1'); const t = chooseBonus(p, 'twitch'), k = chooseBonus(p, 'kick');
      return { tw: shortBonus(t.titles[0]), kk: shortBonus(k.titles[0]), why: t.why, jogo: p.bonusBank.twitch.jogo > 0 }; })()`);
    check('Twitch: XP cheio (26 dias), vai para Captura', esc.tw === 'Captura', JSON.stringify(esc));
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

    // 5) Salvo no config.
    await sleep(1500);
    const cfgDisco = JSON.parse(fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'config.json'), 'utf8'));
    const bb = (cfgDisco.panels.find((x) => x.id === 'b1') || {}).bonusBank || {};
    check('Horas salvas no config', bb.twitch && bb.twitch.jogo > 0 && bb.twitch.until[0] > Date.now() + 26 * 24 * H, JSON.stringify(bb).slice(0, 160));
  } catch (e) {
    check('Erro inesperado', false, String(e && e.stack || e).slice(0, 300));
  }
  console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`);
  quit();
};
