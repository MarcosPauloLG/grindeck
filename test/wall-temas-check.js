'use strict';
// Papel de parede aparece em todos os temas.
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const foto = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  try {
    await sleep(5000);
    await ui(`document.getElementById('dlg-novidades').open && document.getElementById('dlg-novidades').close(); true`);
    check('Carregou a imagem', await ui(`!!wallUrl && document.body.classList.contains('wall')`));
    for (const t of ['grindeck', 'lua', 'pokedex', 'floresta']) {
      await ui(`aplicarTema('${t}'); true`); await sleep(800);
      const st = await ui(`(() => { const el = document.querySelector('.wall-bg'); const s = getComputedStyle(el); const r = el.getBoundingClientRect(); return { d: s.display, bg: s.backgroundImage.slice(0, 30), op: s.opacity, w: r.width, bar: getComputedStyle(document.querySelector('.toolbar')).backgroundColor }; })()`);
      check(`Tema ${t}: imagem no fundo`, st.d === 'block' && st.bg.startsWith('url(') && st.w > 500 && /rgba|color\(/.test(st.bar), JSON.stringify(st));
      await foto(`wall-${t}.png`);
    }
    await ui(`cfg.settings.liteMode = true; document.body.classList.add('lite'); true`); await sleep(500);
    check('Aparece no modo LITE', await ui(`getComputedStyle(document.querySelector('.wall-bg')).display === 'block'`));
    await foto('wall-lite.png');
    await ui(`document.body.classList.remove('lite'); cfg.settings.liteMode = false; abrirInicio && abrirInicio(); true`).catch(() => {}); await sleep(1200);
    await foto('wall-inicio.png');
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
