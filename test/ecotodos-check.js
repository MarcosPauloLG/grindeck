'use strict';
// Eco em qualquer jogo: cartão no lugar da tela, desenho a 1 quadro por segundo com os
// contadores do jogo na velocidade normal, espera do login e a chave por jogo.
// Os "jogos" são páginas locais servidas pelo próprio teste.
const http = require('http');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const CONTA = 'window.q=0;window.tk=0;window.erros=0;setInterval(()=>tk++,100);(function f(){q++;requestAnimationFrame(f)})();';
const PAGS = {
  '/jogo': `<title>Aventura Idle</title><button>Continuar</button><canvas width=300 height=200></canvas><p>Ouro 10</p><iframe src="/quadro"></iframe><script>${CONTA}</script>`,
  '/quadro': `<p>quadro</p><script>${CONTA}</script>`,
  '/login': `<title>Fazenda Idle</title><div id=l><input name=u><input type=password><button>Entrar</button></div><script>${CONTA}</script>`,
  '/entrada': `<title>Espaço Idle</title><h1>Bem-vindo</h1><button id=j>▶ Jogar agora</button><script>${CONTA}</script>`,
};
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const srv = http.createServer((q, r) => { r.setHeader('Content-Type', 'text/html; charset=utf-8'); r.end(`<!doctype html>${PAGS[q.url] || ''}`); }).listen(47812, '127.0.0.1');
  const pag = (id, js) => ui(`views.get('${id}').wv.executeJavaScript(${JSON.stringify(js)})`);
  const cobre = (id) => ui(`views.get('${id}').el.classList.contains('gs-on') && !views.get('${id}').el.querySelector('.game-summary').hidden`);
  const LER = '({ q, tk, fq: frames[0] && frames[0].q, vis: document.visibilityState })';
  // Quadros e contadores por segundo da página e do quadro dentro dela.
  const ritmo = async (ids, ms = 4000) => {
    const a = await Promise.all(ids.map((id) => pag(id, LER))); const t = Date.now(); await sleep(ms);
    const b = await Promise.all(ids.map((id) => pag(id, LER))); const s = (Date.now() - t) / 1000;
    return b.map((x, i) => ({ q: +((x.q - a[i].q) / s).toFixed(1), tk: +((x.tk - a[i].tk) / s).toFixed(1), fq: x.fq == null ? null : +((x.fq - a[i].fq) / s).toFixed(1) }));
  };
  const txt = (r) => JSON.stringify(r);
  try {
    await sleep(3000);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('all'); for (const v of views.values()) v.wv.reload(); true`);
    await sleep(5500);
    let [r1] = await ritmo(['a1'], 2000);
    check('Normal: desenha à vontade', r1.q > 20 && r1.tk > 8, txt(r1));

    await ui(`for (const v of views.values()) setPanelCpu(v, 'eco'); views.get('a3').ecoPedido = false; renderMoon(views.get('a3')); true`);
    await sleep(2500);
    check('Jogo adicionado: cartão cobre no Eco', await cobre('a1'));
    check('Tela de login: não cobre', !(await cobre('a2')));
    check('Tela de entrada: não cobre sozinho', !(await cobre('a3')));
    check('Economia desligada: cartão cobre', await cobre('a4'));
    const [e1, e2, e4] = await ritmo(['a1', 'a2', 'a4']);
    check('Eco: página a 1 quadro por segundo', e1.q > 0.4 && e1.q < 2, txt(e1));
    check('Eco: quadro interno a 1 por segundo', e1.fq > 0.4 && e1.fq < 2);
    check('Eco: contadores do jogo na velocidade normal', e1.tk > 8);
    check('Login à mostra: velocidade normal', e2.q > 20, txt(e2));
    check('Economia desligada: velocidade normal atrás do cartão', e4.q > 20 && e4.tk > 8, txt(e4));
    const card = await ui(`views.get('a1').el.querySelector('.eco-cartao').textContent.replace(/\\s+/g, ' ')`);
    check('Cartão com nome, uso do PC, tempo e botões', /Conta 1.*Aventura.*CPU\s*\d.*Mem.ria\s*\d.*Tempo aberto\s*0h.*Aventura Idle.*Pausar.*Ver jogo.*Eventos/i.test(card), card.slice(0, 210));
    check('Cartão avisa quando a economia está desligada', /velocidade normal atrás/.test(await ui(`views.get('a4').el.querySelector('.eco-cartao').textContent`)));
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'eco-todos.png'), (await win.capturePage()).toPNG());

    // Entrou na conta: o cartão vem sozinho. Pediu o resumo na tela de entrada: cobre e avisa.
    await pag('a2', 'l.remove(); document.body.append("Trigo 5"); 1');
    await ui(`toggleResumo(views.get('a3')); true`);
    await sleep(6000);
    check('Depois do login o cartão aparece sozinho', await cobre('a2'));
    check('Resumo pedido na tela de entrada: cobre e avisa', await cobre('a3') && /falta entrar no jogo/.test(await ui(`views.get('a3').el.querySelector('.eco-cartao').innerText`)));
    await pag('a3', 'j.remove(); 1');
    // Sessão caiu: volta a mostrar o login.
    await pag('a2', 'document.body.insertAdjacentHTML("beforeend", "<input type=password>"); 1');
    // Ver jogo: volta ao normal na hora.
    await ui(`views.get('a1').el.querySelector('[data-eco-ver]').click(); true`);
    await sleep(400);
    [r1] = await ritmo(['a1'], 1500);
    check('Ver jogo: cartão sai e o desenho volta', !(await cobre('a1')) && r1.q > 20 && r1.fq > 20, txt(r1));
    await sleep(5000);
    check('Login de volta na tela: descobre o jogo', !(await cobre('a2')));
    check('Entrou no jogo: aviso some', !/falta entrar/.test(await ui(`views.get('a3').el.querySelector('.eco-cartao').innerText`)));

    // Fora da tela (Início aberto): leve sozinho, sem mudar o modo da conta.
    await ui(`setPanelCpu(views.get('a1'), 'normal'); setPanelCpu(views.get('a4'), 'normal'); abrirInicio('inicio'); true`);
    await sleep(1500);
    const [o1, o4] = await ritmo(['a1', 'a4']);
    check('Fora da tela: 1 quadro por segundo, contadores normais', o1.q > 0.4 && o1.q < 2 && o1.tk > 8, txt(o1));
    check('Fora da tela com economia desligada: normal', o4.q > 20 && o4.tk > 8, txt(o4));
    await sleep(6000);
    check('Início mostra o uso das contas adicionadas', /Tempo aberto/.test(await ui(`document.querySelector('#inicio [data-conta="a1"]').innerText`)));
    check('Mini-HUD e celular recebem CPU e memória', await ui(`(hudDados().contas.find((c) => c.id === 'a1').nums.map((n) => n[0]).join())`) === 'CPU,Memória');
    // A chave do jogo muda na hora.
    await ui(`economiaMudar(views.get('a4').p.gameId, true); true`);
    await sleep(1500);
    const [k4] = await ritmo(['a4'], 3000);
    check('Ligar a economia vale na hora', k4.q < 2 && k4.tk > 8, txt(k4));
    await ui(`cfg.inicio = false; selectGame('all'); true`);
    await sleep(1200);
    const [v1] = await ritmo(['a1'], 1500);
    check('De volta à tela: normal', v1.q > 20, txt(v1));
    // Pausar e retomar.
    await ui(`setPanelCpu(views.get('a1'), 'eco'); true`); await sleep(1500);
    await ui(`setPanelCpu(views.get('a1'), 'frozen'); true`); await sleep(1000);
    check('Pausada: a leitura das contas não trava', await ui(`Promise.race([Promise.all([...views.values()].map((v) => lerResumoJogo(v))).then(() => true), new Promise((r) => setTimeout(() => r(false), 3000))])`));
    await ui(`setPanelCpu(views.get('a1'), 'normal'); true`); await sleep(1200);
    const [p1] = await ritmo(['a1'], 1500);
    check('Retomar depois do Eco: normal', p1.q > 20, txt(p1));
    // Grand Line: tem o modo light dele e agora também o cartão.
    await ui(`(() => { const v = views.get('a4'); v.p.gameId = 'grandline'; setPanelCpu(v, 'eco'); return true; })()`); await sleep(1500);
    check('Grand Line: cartão cobre no Eco', await cobre('a4'));
    // Janela Editar jogo.
    const dlg = await ui(`(() => { const g = views.get('a1').p.gameId; openGameDialog(gameById(g)); const f = document.querySelector('#form-game'); const a = [!document.querySelector('#dlg-game-eco').hidden, f.economia.checked]; f.economia.checked = false; document.querySelector('#dlg-game-ok').click(); const livre = gameById(g).ecoLivre; openGameDialog(gameById('huntera')); a.push(livre, document.querySelector('#dlg-game-eco').hidden); document.querySelector('#dlg-game').close(); a.push(sanitizeGame(gameById(g)).ecoLivre); return a.join(); })()`);
    check('Chave na janela Editar jogo (só nos adicionados) e gravada', dlg === 'true,true,true,true,true', dlg);
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); srv.close(); quit(); }
};
