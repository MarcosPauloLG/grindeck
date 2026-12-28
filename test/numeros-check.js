'use strict';
// Números do PokeHunt, Grand Line e Farm Ricochet no cartão do Eco. As páginas são locais e
// imitam só os pedaços da tela que o app lê (mesmos nomes de classe e id dos jogos).
const http = require('http');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };

const analyzer = (classe, sessao) => `<title>PokeHunt</title><canvas></canvas><button>Play</button>
  <section class="hunt-analyzer-window ${classe}" hidden><b data-locked="session">--:--:--</b>
  <span data-timer="session">${sessao}</span><span data-timer="next-level">02:10:00</span>
  <dd data-value="kills">1.200</dd><dd data-value="experience-hour">1.234.567</dd><dd data-value="loot-hour">98.700 gp</dd>
  <dd data-value="waste-hour">8.700 gp</dd><dd data-value="balance">-1.500 gp</dd><dd data-value="balance-hour">90.000 gp</dd>
  <div data-items="supplies"><div class="analyzer-item-row"><span class="analyzer-item-name">Poção</span><span class="analyzer-item-count">×9</span></div></div>
  <div data-items="loot"><div class="analyzer-item-row"><span class="analyzer-item-name">Pérola</span><span class="analyzer-item-count">×1.250</span></div></div></section>`;
const media = (k, v) => `<div class="gla-light-media ${k}"><span>${k}</span><b class="num">${v}</b><small>/h</small></div>`;
const recurso = (id, total, taxa, cheio) => `<div class="resource${cheio ? ' is-warehouse-full' : ''}"><strong id="${id}">${total}</strong>${taxa ? `<small class="time-farm-rate">${taxa}</small>` : ''}</div>`;
const fazenda = (inerte) => `<title>Farm Ricochet</title><button>Jogar</button><main id="game-shell"${inerte ? ' inert' : ''}><strong id="hud-player">Fazendeira Bia</strong>
  ${recurso('hud-coins', '12.340', 'Produção pausada')}${recurso('hud-wheat', '5.600', '≈1,25/s')}${recurso('hud-wood', '800', '+0,50/s', true)}${recurso('hud-stone', '90', '<0,01/s')}${recurso('hud-gems', '15')}
  <span id="hud-phase">Fase 12 • em andamento</span></main>`;
const PAGS = {
  '/pokehunt.com.br/game': analyzer('', '01:02:03'),
  '/pokehunt.com.br/game/gratis': analyzer('locked', '00:00:00'),
  '/pokehunt.com.br/characters': '<title>PokeHunt</title><p>Escolha o personagem</p>',
  '/grandline': `<title>Grand Line</title><p>mundo</p><div class="gla-light" hidden><span class="gla-light-sessao">1h 05m</span><span class="gla-light-ilha">East Blue</span><b class="gla-light-mapa">Baratie</b>
    <div class="gla-light-conta-selo"><b>32</b></div><div class="gla-light-conta-progresso"><span class="gla-light-ritmo">12,5 mil XP/h</span></div>
    ${media('xp', '3,4 mi')}${media('berries', '56,7 mil')}${media('abates', '820')}${media('baus', '7,5')}${media('dano', '1,2 bi')}
    <div class="gla-light-personagem"><span class="gla-light-nome">Zoro</span><span class="gla-light-nivel">Nv. 30</span></div></div>`,
  '/farmricochet.com/play': fazenda(false),
  '/farmricochet.com/play/entrada': fazenda(true),
};

module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(`<!doctype html>${PAGS[q.url] || ''}`); }).listen(47813, '127.0.0.1');
  const pag = (id, js) => ui(`views.get('${id}').wv.executeJavaScript(${JSON.stringify(js)})`);
  const cobre = (id) => ui(`views.get('${id}').el.classList.contains('gs-on') && !views.get('${id}').el.querySelector('.game-summary').hidden`);
  const cartao = (id) => ui(`(views.get('${id}').el.querySelector('.eco-cartao') || document.createElement('i')).textContent.replace(/\\s+/g, ' ')`);
  const medidas = (id) => ui(`JSON.stringify(medidasDoJogo(views.get('${id}')))`).then((x) => JSON.parse(x) || {});
  const hud = (id) => ui(`hudDados().contas.find((c) => c.id === '${id}').nums.map((n) => n.join(' ')).join(' | ')`);
  try {
    await sleep(3000);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); for (const v of views.values()) v.wv.reload(); true`);
    await sleep(5500);
    await ui(`Promise.all([...views.values()].map((v) => lerResumoJogo(v))).then(() => 1)`);
    check('Grand Line fora do Eco: pede para pôr em Eco', /Ponha a conta em Eco/.test(await ui(`numerosDoJogo(views.get('n4'))`)));
    await ui(`for (const v of views.values()) setPanelCpu(v, 'eco'); true`);
    await sleep(2500);
    await pag('n4', `document.querySelector('.gla-light').hidden = false; 1`);
    await sleep(6000);

    let c = await cartao('n1');
    check('PokeHunt: cartão com os números do Hunt Analyzer', await cobre('n1') && /Caçando.*Sessão ?01:02:03.*Próx\. nível ?02:10:00.*Ouro\/h ?98,7 mil.*Gasto\/h ?8\.700.*Abates ?1\.200.*Saldo ?-1\.500/.test(c), c.slice(0, 260));
    check('PokeHunt: só o loot vira drop (não os gastos)', await ui(`views.get('n1').resumo.d.drops.map((x) => x.nome + x.n).join()`) === 'Pérola1250');
    let m = await medidas('n1');
    check('PokeHunt: curvas de XP/h, saldo/h e abates/h', m.xp === 1234567 && m.gold === 90000 && Math.round(m.terc) === 1160, JSON.stringify(m));
    check('PokeHunt: a janela do jogo continua fechada', await pag('n1', `document.querySelector('.hunt-analyzer-window').hidden`));
    c = await cartao('n2');
    check('PokeHunt sem Premium: avisa e mostra o uso do PC', await cobre('n2') && /CPU.*Memória.*precisa do Premium/.test(c) && !/1,23 mi/.test(c), c.slice(0, 160));
    check('Aviso do Premium aparece no cartão pequeno', await ui(`views.get('n2').el.querySelector('.eco-cartao .ini-sub').getClientRects().length > 0`));
    const corte = await ui(`['n1','n4','n5'].flatMap((id) => [...views.get(id).el.querySelectorAll('.eco-cartao .ini-num b, .eco-cartao .ini-tile b')]).filter((b) => b.scrollWidth > b.clientWidth).map((b) => b.textContent).join()`);
    check('Números inteiros no cartão pequeno, sem cortar', corte === '', corte);
    check('PokeHunt na escolha do personagem: não cobre', !(await cobre('n3')));
    await pag('n1', `document.querySelector('[data-timer="session"]').textContent = '00:00:00'; 1`);

    c = await cartao('n4');
    check('Grand Line: cartão com os números do Modo light', await cobre('n4') && /Caçando · Baratie.*Sessão ?1h 05m.*Nível ?32.*Ilha ?East Blue.*XP conta\/h ?12,5 mil.*Baús\/h ?8.*Dano\/h ?1,2 bi.*Zoro/.test(c), c.slice(0, 330));
    m = await medidas('n4');
    check('Grand Line: curvas', m.xp === 3.4e6 && m.gold === 56700 && m.terc === 820, JSON.stringify(m));
    await pag('n4', `document.querySelector('.gla-light-sessao').textContent = 'Sem caçada'; 1`);

    c = await cartao('n5');
    check('Farm Ricochet: cartão com os recursos', await cobre('n5') && /Fazendeira Bia · Fase 12.*Ouro ?12,3 mil.*Planta ?5\.600.*Madeira ?800.*Pedra ?90.*Pedra\/h ?36.*Gemas ?15.*Armazém cheio: Madeira/.test(c), c.slice(0, 330));
    m = await medidas('n5');
    check('Farm Ricochet: ganho por hora vem do jogo; ouro ainda sem medida', m.xp === 4500 && m.terc === 1800 && m.gold == null, JSON.stringify(m));
    check('Mini-HUD e celular recebem os números', /Planta\/h 4\.500.*Madeira\/h 1\.800/.test(await hud('n5')) && /XP\/h 3,4 mi/.test(await hud('n4')), await hud('n5'));
    check('Farm Ricochet antes de entrar: não cobre', !(await cobre('n6')));
    // Ouro sem taxa no jogo: o app mede pelo que subiu. Gastar não vira perda.
    const g = await ui(`(() => { ganhos.set('n5:ouro', [{ t: Date.now() - 600000, soma: 0, total: 12000 }]); anotarGanho('n5:ouro', 12340); anotarGanho('n5:ouro', 2340); anotarGanho('n5:ouro', 2400); return ganhoHora('n5:ouro'); })()`);
    check('Ouro/h medido pelo app: só soma o que subiu', Math.round(g / 10) === 240, g);
    check('Menos de 2 min de medida: não chuta', await ui(`(() => { ganhos.set('x', []); anotarGanho('x', 1); anotarGanho('x', 9); return ganhoHora('x'); })()`) === null);
    check('Números em inglês e "kk"', await ui(`[numDe('1,234,567'), numDe('1.2K'), numDe('3.4M'), numDe('1,5kk'), numDe('-2.500 gp'), numDe('98.7k')].join()`) === '1234567,1200,3400000,1500000,-2500,98700');
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'numeros.png'), (await win.capturePage()).toPNG());
    await sleep(5500);
    check('Caçada acabou: volta o uso do PC com o aviso', /CPU.*Comece uma caçada/.test(await cartao('n1')) && /CPU.*Comece uma caçada/.test(await cartao('n4')), (await cartao('n1')).slice(0, 140));
    // Sessão do Farm Ricochet tomada por outro aparelho: a tela de login volta e o jogo aparece.
    await pag('n5', `document.body.insertAdjacentHTML('beforeend', '<section id="auth-overlay">Entre de novo</section>'); 1`);
    await sleep(5500);
    check('Farm Ricochet: login de volta descobre o jogo', !(await cobre('n5')));
    await pag('n5', `document.getElementById('auth-overlay').remove(); 1`);
    // Em inglês não sobra português no cartão.
    await ui(`i18nAplicar('en'); true`);
    await sleep(6000);
    c = await cartao('n5');
    check('Cartão em inglês', /Plant\/h.*Wood\/h.*Gold.*Stone.*Gems.*Warehouse full: Wood/.test(c) && !/Madeira|Pedra|Armazém|Gemas/.test(c), c.slice(0, 260));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); srv.close(); quit(); }
};
