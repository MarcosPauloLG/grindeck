'use strict';
// Avisos e "O que mudou".
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const fase = process.env.AV_FASE || '1';
  try {
    await sleep(4500);
    if (fase === '2') {
      check('Reabrindo: "O que mudou" não aparece de novo', !(await ui(`document.getElementById('dlg-novidades').open`)));
      check('Avisos continuam salvos depois de reabrir', await ui(`avisosLer().lista.length`) >= 3);
      return;
    }
    check('"O que mudou" aparece depois de atualizar', await ui(`document.getElementById('dlg-novidades').open`));
    const corpo = await ui(`document.getElementById('novidades-corpo').textContent`);
    check('Mostra só o que é novo (0.5.4, não a 0.5.3 já vista)', /Versão 0\.5\.4/.test(corpo) && !/Versão 0\.5\.3/.test(corpo), corpo.slice(0, 60));
    check('Marca como visto', await ui(`cfg.settings.novidadesVistas`) === require('../package.json').version);
    fs.writeFileSync(path.join(out, 'novidades.png'), (await win.capturePage()).toPNG());
    await ui(`document.getElementById('dlg-novidades').close(); true`);
    // Página que não abre (endereço inexistente) vira aviso de conta.
    await sleep(3000);
    const a1 = await ui(`avisosLer().lista.map((x) => x.tipo + ':' + x.texto).join(' | ')`);
    check('Conta com página que não abre vira aviso', /conta:Quebrada .*a página não abriu/.test(a1), a1.slice(0, 160));
    // Internet caiu e voltou (evento como o monitor manda).
    win.webContents.send('net:status', { online: false });
    await sleep(300);
    win.webContents.send('net:status', { online: true, foraMs: 5 * 60000 });
    await sleep(300);
    const a2 = await ui(`avisosLer().lista.slice(0, 2).map((x) => x.texto).join(' | ')`);
    check('Internet caiu e voltou aparecem', /internet voltou \(ficou fora por cerca de 5 min\)/.test(a2) && /internet caiu/.test(a2), a2);
    await ui(`log('Conta 1 (PokeAFK): resgatou bônus de XP na Twitch'); true`);
    await sleep(200);
    check('Lives e bônus também entram nos avisos', await ui(`avisosLer().lista[0].tipo === 'lives'`));
    const badge = await ui(`document.querySelector('#btn-avisos .aviso-n') ? document.querySelector('#btn-avisos .aviso-n').textContent : ''`);
    check('Botão mostra quantos avisos novos', Number(badge) >= 4, badge);
    check('Avisos graves ficam vermelhos no número', await ui(`document.querySelector('#btn-avisos .aviso-n').classList.contains('grave')`));
    await ui(`document.getElementById('btn-avisos').click(); true`);
    await sleep(400);
    check('Abrir os avisos zera o número', !(await ui(`!!document.querySelector('#btn-avisos .aviso-n')`)));
    fs.writeFileSync(path.join(out, 'avisos.png'), (await win.capturePage()).toPNG());
    await ui(`document.querySelector('#avisos-filtros [data-f="net"]').click(); true`);
    await sleep(200);
    check('Filtro Internet mostra só internet', await ui(`[...document.querySelectorAll('#avisos-lista li')].every((li) => li.querySelector('.aviso-ico').textContent === '🌐')`));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
