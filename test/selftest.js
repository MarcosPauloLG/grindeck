'use strict';

// Teste automático: roda dentro do app (MULTIIDLE_SELFTEST=<este arquivo>).
// Clica nos botões da interface de verdade e confere o efeito nos painéis.

const { webContents, BrowserWindow } = require('electron');
const fs = require('fs');
const path = require('path');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
function check(name, ok, detail = '') {
  results.push({ name, ok: !!ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}

module.exports = async function selftest({ win, tray, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js);
  const guests = () => webContents.getAllWebContents().filter((w) => w.getType() === 'webview');
  const outDir = process.env.MULTIIDLE_SHOTS || __dirname;
  const shot = async (name) => {
    const img = await win.capturePage();
    fs.writeFileSync(path.join(outDir, `${name}.png`), img.toPNG());
  };
  const click = (panelIdx, act) => ui(`document.querySelectorAll('.panel')[${panelIdx}].querySelector('[data-act="${act}"]').click()`);

  try {
    win.show();
    await new Promise((r) => (win.webContents.isLoading() ? win.webContents.once('did-finish-load', r) : r()));
    await sleep(9000);

    // Painéis e webviews
    const count = await ui('document.querySelectorAll(".panel").length');
    check('4 painéis criados a partir da config', count === 4, `${count}`);
    const g = guests();
    check('4 webviews ativos', g.length === 4, `${g.length}`);
    check('Bandeja criada', tray && !tray.isDestroyed());
    await shot('01-grade-2x2');

    // Sessões separadas: cookie gravado no painel 1 não aparece no painel 2 (mesmo site)
    const ids = await ui('JSON.stringify([...document.querySelectorAll("webview")].map(w => w.getWebContentsId()))');
    const [w1, w2] = JSON.parse(ids).map((id) => webContents.fromId(id));
    await w1.executeJavaScript('document.cookie = "conta=painel1; max-age=3600"; localStorage.setItem("k","p1")');
    const c1 = await w1.executeJavaScript('document.cookie + "|" + localStorage.getItem("k")');
    const c2 = await w2.executeJavaScript('document.cookie + "|" + localStorage.getItem("k")');
    check('Login isolado entre painéis do mesmo site', c1.includes('painel1') && !c2.includes('painel1'), `p1="${c1}" p2="${c2}"`);
    check('Partições diferentes', w1.session !== w2.session);

    // Mudo
    await click(0, 'mute');
    await sleep(300);
    check('Mutar painel', w1.isAudioMuted() && !w2.isAudioMuted());
    await ui('document.getElementById("btn-mute-all").click()');
    await sleep(300);
    check('Mutar tudo', guests().every((w) => w.isAudioMuted()));
    await ui('document.getElementById("btn-mute-all").click()');
    await sleep(300);
    check('Desmutar tudo (painel 1 segue mudo)', w1.isAudioMuted() && !w2.isAudioMuted());

    // Zoom
    await click(1, 'zoom-in');
    await click(1, 'zoom-in');
    await sleep(500);
    check('Zoom +2 passos = 125%', Math.abs(w2.getZoomFactor() - 1.25) < 0.01, `${w2.getZoomFactor()}`);
    await click(1, 'zoom-reset');
    await sleep(300);
    check('Zoom volta a 100%', Math.abs(w2.getZoomFactor() - 1) < 0.01);

    // Eco: só deixa o Chromium economizar quando o painel não está à vista.
    // Não usa mais o limitador do DevTools (que gastava mais CPU do que poupava).
    const modo = (i, m) => ui(`setPanelCpu([...views.values()][${i}], '${m}'); true`);
    await click(1, 'cpu'); // eco
    await sleep(1000);
    check('Eco não usa o limitador do DevTools', !w2.debugger.isAttached());
    const ecoRuns = await w2.executeJavaScript('new Promise((r) => { let n = 0; const i = setInterval(() => n++, 50); setTimeout(() => { clearInterval(i); r(n); }, 1000); })');
    check('Eco mantém o jogo rodando', ecoRuns >= 1, `contador=${ecoRuns} em 1s`);
    // O botão do topo alterna Resumo / Ver jogo em todos os jogos; pausar é pelo cartão ou pelo seletor Modo.
    await modo(1, 'frozen');
    await modo(1, 'normal');
    await sleep(500);
    check('Volta ao normal solta o painel', !w2.debugger.isAttached());

    // Iframe de outro site dentro do painel 1 (como muitos jogos)
    await w1.executeJavaScript(`(() => { const f = document.createElement('iframe');
      f.src = 'https://example.net/'; f.width = 300; f.height = 150;
      f.style.cssText = 'position:fixed;top:0;left:0;z-index:9'; document.body.appendChild(f); return true; })()`);
    await sleep(3000);
    const frame = w1.mainFrame.frames[0];
    check('Iframe de outro site carregou', !!frame, frame ? frame.url : 'nenhum');
    if (frame) await frame.executeJavaScript('window.__f = 0; setInterval(() => window.__f++, 50); true');

    // CPU: pausar congela os timers da página
    await w1.executeJavaScript('window.__n = 0; setInterval(() => window.__n++, 50); true');
    await sleep(1000);
    await click(0, 'cpu'); // eco
    await sleep(400);
    const cpuEco = await ui('document.querySelectorAll(".panel")[0].dataset.cpu');
    check('Botão CPU → Eco', cpuEco === 'eco');
    await modo(0, 'frozen');
    await sleep(600);
    const overlay = await ui('!document.querySelectorAll(".panel")[0].querySelector(".overlay").hidden');
    check('Pausado mostra aviso', overlay);
    await shot('02-pausado');
    const before = await w2.executeJavaScript('1'); // garante que o resto segue vivo
    await sleep(2000);
    // Sem await: num iframe congelado a leitura só responde depois de retomar.
    const f0p = frame ? frame.executeJavaScript('window.__f') : Promise.resolve(0);
    await ui('document.querySelectorAll(".panel")[0].querySelector("[data-act=overlay]").click()'); // retomar
    const f0 = await f0p;
    await sleep(800);
    const n1 = await w1.executeJavaScript('window.__n');
    await sleep(1000);
    const n2 = await w1.executeJavaScript('window.__n');
    check('Outros painéis seguem respondendo', before === 1);
    check('Retomar volta a rodar', n2 - n1 > 10, `+${n2 - n1} em 1s`);
    // ~20/s rodando normal; 1s antes + ~3s pausado: se não congelou, seria > 70
    check('Pausado congelou os timers', n1 < 60, `contador=${n1} após ~4s (≈80 se não pausasse)`);
    if (frame) {
      // Rodou ~1s antes de pausar (≈20). Com o iframe congelado, a leitura feita
      // durante a pausa espera até retomar, então fica perto de 20, não de 70+.
      check('Pausado congelou o iframe', f0 < 55, `contador do iframe=${f0} após ~3,5s`);
      const fa = await frame.executeJavaScript('window.__f');
      await sleep(1000);
      const fb = await frame.executeJavaScript('window.__f');
      check('Iframe volta a rodar', fb - fa > 10, `+${fb - fa} em 1s`);
    }

    // Layout 1x1: uma conta por tela, barra de rolagem, as de fora da vista em eco automático
    await ui('(() => { const s=document.getElementById("layout-select"); s.value="1x1"; s.dispatchEvent(new Event("change")) })()');
    await sleep(800);
    const estado = `JSON.stringify((() => { const g = document.getElementById("grid"); const ps = [...document.querySelectorAll(".panel")];
      const vis = ps.filter(p => { const r = p.getBoundingClientRect(), gr = g.getBoundingClientRect(); return r.bottom > gr.top + 5 && r.top < gr.bottom - 5; });
      return { rola: g.classList.contains("rola"), barra: g.scrollHeight > g.clientHeight + 50, pager: !document.getElementById("pager").hidden,
        hidden: document.querySelectorAll(".panel.offscreen").length, vis: vis.map(p => ps.indexOf(p)),
        altura: Math.round(ps[0].getBoundingClientRect().height), gradeAltura: g.clientHeight,
        auto: ps.map(p => p.dataset.autoEco) }; })())`;
    const lay = JSON.parse(await ui(estado));
    check('Layout 1×1 rola em vez de paginar', lay.rola && lay.barra && !lay.pager && lay.hidden === 0, JSON.stringify(lay));
    check('Uma conta por tela no 1×1', lay.vis.length === 1 && lay.vis[0] === 0 && lay.altura > lay.gradeAltura * 0.8, JSON.stringify(lay));
    check('Eco automático fora da vista', lay.auto.filter((a) => a === '1').length === 3, JSON.stringify(lay.auto));
    await ui('document.dispatchEvent(new KeyboardEvent("keydown", { key: "PageDown", ctrlKey: true, bubbles: true }))');
    await sleep(800);
    const lay2 = JSON.parse(await ui(estado));
    check('Rolar mostra a próxima conta', lay2.vis.length === 1 && lay2.vis[0] === 1, JSON.stringify(lay2.vis));
    check('Conta que entrou na vista sai do eco automático', lay2.auto[1] !== '1' && lay2.auto[0] === '1', JSON.stringify(lay2.auto));
    await shot('03-layout-1x1');

    // Webviews não recarregaram com as trocas de layout (o contador segue vivo)
    const alive = await w1.executeJavaScript('typeof window.__n === "number"');
    check('Trocar layout não recarrega os painéis', alive);

    // Volta 2x2 e maximiza
    await ui('(() => { const s=document.getElementById("layout-select"); s.value="2x2"; s.dispatchEvent(new Event("change")) })()');
    await sleep(400);
    await click(2, 'max');
    await sleep(500);
    const maxOff = await ui('document.querySelectorAll(".panel.offscreen").length');
    check('Maximizar deixa só um painel', maxOff === 3);
    await shot('04-maximizado');
    await click(2, 'max');
    await sleep(400);

    // Esconder na bandeja liga o eco automático em todos
    win.hide();
    await sleep(800);
    const hiddenAuto = await ui('[...document.querySelectorAll(".panel")].filter(p => p.dataset.autoEco === "1").length');
    check('Janela escondida → eco automático', hiddenAuto >= 3, `${hiddenAuto} painéis`);
    win.show();
    await sleep(800);

    // ---------- Catálogo de jogos e barra lateral ----------
    const side = async () => JSON.parse(await ui(`JSON.stringify({
      open: [...document.querySelectorAll("#open-games .game-row")].map(b => b.querySelector(".game-name").textContent + ":" + b.querySelector(".badge").textContent),
      catalog: [...document.querySelectorAll("#catalog-games .game-row")].map(b => b.dataset.game),
      accounts: [...document.querySelectorAll("#abas .aba-nome")].map(e => e.textContent),
      onscreen: document.querySelectorAll(".panel:not(.offscreen)").length,
      total: document.querySelectorAll(".panel").length,
      title: document.getElementById("view-title").textContent
    })`));

    await ui('(() => { const s=document.getElementById("layout-select"); s.value="auto"; s.dispatchEvent(new Event("change")) })()');
    await sleep(300);
    let s = await side();
    check('Catálogo traz os 5 jogos padrão', ['pokeafk', 'pokeidle', 'pokemoon', 'tibidle', 'grandline'].every((id) => s.catalog.includes(id)), s.catalog.join(','));
    check('Contas antigas viram "jogos abertos" (agrupadas por site)', s.open.length === 3 && s.open.includes('example.com:2'), s.open.join(' | '));

    // Um clique no jogo do catálogo abre a conta, sem digitar endereço
    await ui('document.querySelector("#catalog-games [data-game=pokeafk]").click()');
    await sleep(1500);
    s = await side();
    check('Clicar no PokeAFK abre uma conta', s.total === 5 && s.title.endsWith('PokeAFK'), JSON.stringify(s));
    check('Só as contas do jogo ficam na tela', s.onscreen === 1 && s.accounts.join() === 'Conta 1');
    check('PokeAFK passa para "Jogos abertos"', s.open.includes('PokeAFK:1') && !s.catalog.includes('pokeafk'));
    const afkUrl = await ui('document.querySelector(".panel:not(.offscreen) webview").getAttribute("src")');
    check('Endereço vem do catálogo (PokeAFK direto no jogo)', afkUrl === 'https://pokeafk.io/#jogar', afkUrl);

    // "+" no fim das abas: outra conta do mesmo jogo
    await ui('document.getElementById("aba-mais").click()');
    await sleep(1500);
    s = await side();
    check('Outra conta do mesmo jogo', s.accounts.join() === 'Conta 1,Conta 2' && s.onscreen === 2 && s.open.includes('PokeAFK:2'));
    const parts = JSON.parse(await ui('JSON.stringify([...document.querySelectorAll(".panel:not(.offscreen) webview")].map(w => w.getAttribute("partition")))'));
    check('Cada conta com login próprio', parts.length === 2 && parts[0] !== parts[1], parts.join(' / '));
    const cols = await ui('getComputedStyle(document.getElementById("grid")).gridTemplateColumns.split(" ").length');
    check('Layout automático 2 contas = 2 colunas', cols === 2, `${cols}`);
    const abas = JSON.parse(await ui(`(() => { const a = document.getElementById('abas').getBoundingClientRect(); const g = document.getElementById('grid').getBoundingClientRect();
      return JSON.stringify({ acima: a.height > 20 && a.bottom <= g.top + 1, naBarra: document.querySelectorAll('#sidebar .aba, #sidebar .nested').length }); })()`));
    check('Contas aparecem em abas acima dos painéis, e não na barra', abas.acima && !abas.naBarra, JSON.stringify(abas));

    // Botão Votar: sem link abre o cadastro; com link abre janela com o login da conta
    const defVote = await ui('gameById("pokeafk") && gameById("pokeafk").voteUrl');
    check('PokeAFK já vem com o link de votação do TopIdle', defVote === 'https://topidle.com/jogo/pokeafk-445391', String(defVote));
    await ui('(() => { const g = cfg.games.find((x) => x.id === cfg.selectedGame) || gameById("pokeafk"); g.voteUrl = ""; renderSidebar(); return true; })()').catch(() => {});
    const voteState = await ui('(() => { const b = document.getElementById("btn-vote"); return { hidden: b.hidden, unset: b.classList.contains("unset") }; })()');
    check('Botão Votar aparece no topo (sem link ainda)', !voteState.hidden && voteState.unset, JSON.stringify(voteState));
    await ui('document.getElementById("btn-vote").click()');
    await sleep(400);
    const voteDlg = await ui('document.getElementById("dlg-game").open && document.activeElement.name');
    check('Sem link, Votar abre o campo do link', voteDlg === 'voteUrl', String(voteDlg));
    await ui(`(() => { const f = document.getElementById("form-game"); f.voteUrl.value = "example.org/votar"; f.requestSubmit(); })()`);
    await sleep(400);
    const unsetAfter = await ui('document.getElementById("btn-vote").classList.contains("unset")');
    check('Link de votação salvo', !unsetAfter);
    const winsBefore = BrowserWindow.getAllWindows().length;
    await ui('document.getElementById("btn-vote").click()');
    await sleep(300);
    const menu = await ui('[...document.querySelectorAll("#popover button")].map(b => b.textContent)');
    check('Com 2 contas, Votar pergunta qual conta', menu.includes('Votar com Conta 1 (dentro do app)') && menu.includes('Votar com Conta 2 (dentro do app)'), menu.join(' | '));
    await ui('[...document.querySelectorAll("#popover button")].find(b => b.textContent === "Votar com Conta 2 (dentro do app)").click()');
    await sleep(2500);
    const voteWins = BrowserWindow.getAllWindows().filter((w) => w !== win);
    const voteWin = voteWins[voteWins.length - 1];
    for (let i = 0; i < 16 && voteWin && !voteWin.webContents.getURL(); i++) await sleep(500);
    const conta2Part = await ui('document.querySelectorAll(".panel:not(.offscreen) webview")[1].getAttribute("partition")');
    const sameSession = !!voteWin && voteWin.webContents.session === require('electron').session.fromPartition(conta2Part);
    const voteUrlNow = voteWin ? voteWin.webContents.getURL() : '';
    check('Votar abre janela com o login da conta escolhida', BrowserWindow.getAllWindows().length === winsBefore + 1 && sameSession
      && voteUrlNow.startsWith('https://example.org/votar'),
    `janelas ${winsBefore}->${BrowserWindow.getAllWindows().length}, mesma sessão=${sameSession}, url="${voteUrlNow}"`);
    if (voteWin) voteWin.close();

    await sleep(5000); // deixa os sites reais carregarem para a imagem
    await shot('05-pokeafk');

    // Voltar para "Todas as contas"
    await ui('document.getElementById("game-all").click()');
    await sleep(600);
    s = await side();
    check('"Todas as contas" mostra tudo', s.onscreen === 6, `${s.onscreen}`);
    const icones = await ui('document.querySelectorAll("#abas .aba .game-icon").length');
    check('Sem jogo escolhido, as abas mostram todas as contas com o ícone do jogo', s.accounts.length === 6 && icones === 6, `${s.accounts.length} contas, ${icones} ícones`);
    const allIcon = await ui('!!document.querySelector("#game-all .all-icon svg")');
    check('"Todas as contas" tem ícone', allIcon);

    // Cadastrar um jogo novo uma vez só
    await ui('document.getElementById("btn-add-game").click()');
    await sleep(300);
    await ui(`(() => { const f = document.getElementById("form-game");
      f.gname.value = "Jogo Teste"; f.url.value = "example.org"; f.requestSubmit(); })()`);
    await sleep(600);
    s = await side();
    const newGame = await ui('[...document.querySelectorAll("#catalog-games .game-row")].some(b => b.textContent.includes("Jogo Teste"))');
    check('Adicionar jogo entra em "Meus jogos"', newGame);

    // "+ Adicionar conta" pelo diálogo, escolhendo o jogo na lista
    await ui('document.getElementById("btn-add").click()');
    await sleep(300);
    await shot('06-nova-conta');
    await ui(`(() => { const f = document.getElementById("form-panel");
      f.game.value = "tibidle"; f.game.dispatchEvent(new Event("change")); f.requestSubmit(); })()`);
    await sleep(1200);
    s = await side();
    check('Adicionar conta pelo diálogo (Tibidle)', s.title.endsWith('Tibidle') && s.accounts.join() === 'Conta 1', JSON.stringify(s.accounts));

    // Gerenciar jogos
    await ui('document.getElementById("btn-manage").click()');
    await sleep(400);
    await shot('07-gerenciar');
    const manageRows = await ui('document.querySelectorAll("#manage-list .manage-row").length');
    check('Gerenciar lista todos os jogos', manageRows === 14, `${manageRows}`);
    await ui('document.getElementById("dlg-manage").close()');

    await ui('document.getElementById("btn-settings").click()');
    await sleep(400);
    await shot('08-configuracoes');
    await ui('document.getElementById("dlg-settings").close()');

    // Config salva em disco
    await sleep(1200);
    const saved = JSON.parse(fs.readFileSync(path.join(require('electron').app.getPath('userData'), 'config.json'), 'utf8'));
    check('Config salva no disco', saved.panels.length === 7 && saved.games.length === 14 && saved.panels[0].muted === true
      && saved.panels.every((p) => p.gameId), `${saved.panels.length} contas, ${saved.games.length} jogos`);
  } catch (err) {
    check('Erro inesperado', false, err.stack);
  }

  const failed = results.filter((r) => !r.ok).length;
  console.log(`\nRESULTADO: ${results.length - failed}/${results.length} passaram`);
  quit();
};
