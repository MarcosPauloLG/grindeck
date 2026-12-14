'use strict';
// Abre TODAS as telas e falha com qualquer erro de script da janela do app.
// (Dois arquivos com o mesmo nome global derrubam o segundo inteiro, e o
// selftest não percebia.) Contas falsas, sem acessar os jogos.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const erros = [];
  win.webContents.on('console-message', (e) => {
    if ((e.level === 'error' || e.level === 3) && /SyntaxError|ReferenceError|TypeError|Uncaught|already been declared|is not defined/.test(e.message)) erros.push(`${e.message} @${path.basename(e.sourceId || '')}:${e.lineNumber}`);
  });
  const limpo = (n) => { ok(!erros.length, `${n}: sem erro de script`, erros.splice(0).slice(0, 3).join(' / ')); };
  const foto = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  const fechar = () => ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
  const visivel = (sel) => ui(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e) return 0; const r = e.getBoundingClientRect(); return r.width > 20 && r.height > 20 && getComputedStyle(e).visibility !== 'hidden' ? (e.innerText || '').trim().length : 0; })()`);
  try {
    await sleep(2500);
    // Recarrega já ouvindo os erros: pega o que acontece na abertura.
    await new Promise((r) => { win.webContents.once('did-finish-load', r); win.webContents.reloadIgnoringCache(); });
    await sleep(3500);
    limpo('Abrir o app');
    await fechar();
    const arquivos = fs.readdirSync(path.join(__dirname, '..', 'src', 'renderer')).filter((f) => f.endsWith('.js'));
    ok(await ui(`document.scripts.length`) >= 19, 'Scripts da tela carregados', `${arquivos.length} arquivos`);

    await ui(`document.getElementById('game-home').click(); true`); await sleep(1200);
    ok(await ui(`!!cfg.inicio && inicioAba === 'inicio'`), 'Início abre');
    ok(await visivel('#inicio') > 80 || await visivel('#inicio-corpo') > 80, 'Início tem conteúdo', `${await visivel('#inicio')} letras`);
    limpo('Início'); await foto('telas-inicio.png');

    await ui(`document.getElementById('game-ext').click(); true`); await sleep(1200);
    ok(await ui(`inicioAba === 'ext'`) && await visivel('#inicio') > 40, 'Extensões abre com conteúdo', `${await visivel('#inicio')} letras`);
    limpo('Extensões'); await foto('telas-extensoes.png');

    await sleep(3000);
    await ui(`document.getElementById('btn-consumo').click(); true`); await sleep(3500);
    ok(await ui(`document.getElementById('consumo-flutuante').classList.contains('on')`) && await visivel('#consumo-corpo') > 30, 'Consumo abre com os números', `${await visivel('#consumo-corpo')} letras`);
    limpo('Consumo'); await foto('telas-consumo.png');
    await ui(`document.getElementById('consumo-fechar').click(); true`);

    await ui(`document.getElementById('btn-settings').click(); true`); await sleep(500);
    for (const s of await ui(`[...document.querySelectorAll('.cfg-tab')].map((b) => b.dataset.sec)`)) {
      await ui(`document.querySelector('.cfg-tab[data-sec="${s}"]').click(); true`); await sleep(250);
      ok(await visivel(`.cfg-sec[data-sec="${s}"]`) > 10, `Configurações: ${s}`);
    }
    limpo('Configurações'); await fechar();

    for (const g of await ui(`cfg.games.map((x) => x.id)`)) {
      await ui(`selectGame('${g}'); true`); await sleep(400);
      for (const b of ['btn-lives', 'btn-hunt', 'btn-rmt', 'btn-obj', 'btn-avisos', 'btn-eco']) {
        if (!(await ui(`(() => { const b = document.getElementById('${b}'); if (!b || b.hidden) return false; b.click(); return true; })()`))) continue;
        await sleep(350);
        if (b === 'btn-hunt') for (const t of await ui(`[...document.querySelectorAll('#hunt-tabs [data-tab]')].map((x) => x.dataset.tab)`)) { await ui(`document.querySelector('#hunt-tabs [data-tab="${t}"]')?.click(); true`); await sleep(150); }
        if (b === 'btn-eco' || b === 'btn-obj') await ui(`document.getElementById('${b}').click(); true`);
        await fechar();
      }
      limpo(`Botões de ${g}`);
    }
    await ui(`selectGame('all'); document.getElementById('btn-manage').click(); true`); await sleep(300); await fechar();
    await ui(`document.getElementById('btn-add').click(); true`); await sleep(300); await fechar();
    await ui(`document.getElementById('btn-add-game').click(); true`); await sleep(300); await fechar();
    limpo('Gerenciar e adicionar');
  } catch (e) { ok(false, `erro: ${e.stack}`); limpo('Até o erro'); }
  console.log(`RESULTADO ${falhas ? 'FALHOU' : 'OK'}`);
  quit();
};
