'use strict';
// Papel de parede: escolher (janela respondida pelo teste), ajustar, remover e manter ao reabrir.
const fs = require('fs');
const path = require('path');
const { dialog, app } = require('electron');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (name, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${d ? `  (${d})` : ''}`); };
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const out = process.env.MULTIIDLE_SHOTS;
  const fase = process.env.WALL_FASE || '1';
  try {
    await sleep(3000);
    if (fase === '2') {
      check('Ao reabrir, o papel de parede continua', await ui(`document.body.classList.contains('wall') && getComputedStyle(document.body).getPropertyValue('--wall').startsWith('url("data:image/')`));
      check('Ao reabrir, mantém o quanto aparece (40%)', await ui(`getComputedStyle(document.body).getPropertyValue('--wall-op').trim()`) === '0.4');
      fs.writeFileSync(path.join(out, 'wall-reaberto.png'), (await win.capturePage()).toPNG());
      await ui(`openSettings(); true`);
      await sleep(400);
      await ui(`document.getElementById('btn-wall-remove').click(); true`);
      await sleep(500);
      check('Remover volta ao fundo do tema', await ui(`!document.body.classList.contains('wall')`));
      check('Remover apaga a imagem da pasta dados', !fs.readdirSync(app.getPath('userData')).some((n) => n.startsWith('papel-de-parede')));
      return;
    }
    // Imagem de teste: um gradiente colorido gerado aqui.
    const img = path.join(path.dirname(out), 'fundo-teste.png');
    const { nativeImage } = require('electron');
    const w = 320; const h = 180; const buf = Buffer.alloc(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (y * w + x) * 4; buf[i] = 255 * x / w; buf[i + 1] = 80; buf[i + 2] = 255 * y / h; buf[i + 3] = 255; }
    fs.writeFileSync(img, nativeImage.createFromBitmap(buf, { width: w, height: h }).toPNG());
    let pedido = null;
    dialog.showOpenDialog = async (_w, o) => { pedido = o; return { canceled: false, filePaths: [img] }; };
    await ui(`openSettings(); true`);
    await sleep(400);
    check('Sem imagem: só "Escolher imagem…"', await ui(`document.getElementById('btn-wall-remove').hidden && document.getElementById('wall-op-row').hidden`));
    await ui(`document.getElementById('btn-wall-pick').click(); true`);
    await sleep(800);
    check('Abre o Explorer só com imagens', pedido && pedido.filters[0].extensions.includes('jpg') && pedido.filters[0].extensions.includes('png'));
    check('Papel de parede aplicado', await ui(`document.body.classList.contains('wall')`));
    check('Imagem copiada para a pasta dados', fs.existsSync(path.join(app.getPath('userData'), 'papel-de-parede.png')));
    check('Prévia e botão Remover aparecem', await ui(`!document.getElementById('btn-wall-remove').hidden && document.getElementById('wall-thumb').style.backgroundImage.startsWith('url(')`));
    await ui(`(() => { const s = document.getElementById('wall-op'); s.value = 40; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); return true; })()`);
    await sleep(300);
    check('Barra "Quanto aparece" muda e salva', await ui(`getComputedStyle(document.body).getPropertyValue('--wall-op').trim() === '0.4' && cfg.settings.wallOp === 40`));
    await ui(`document.getElementById('wall-op-row').scrollIntoView({ block: 'center' }); true`);
    await sleep(300);
    fs.writeFileSync(path.join(out, 'wall-config.png'), (await win.capturePage()).toPNG());
    await ui(`document.getElementById('dlg-settings').close(); true`);
    await sleep(300);
    fs.writeFileSync(path.join(out, 'wall-tela.png'), (await win.capturePage()).toPNG());
    // Arquivo que não é imagem é recusado.
    const txt = path.join(path.dirname(out), 'nao-e-imagem.txt');
    fs.writeFileSync(txt, 'x');
    dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [txt] });
    await ui(`document.getElementById('btn-wall-pick').click(); true`);
    await sleep(600);
    check('Recusa arquivo que não é imagem (mantém a atual)', await ui(`document.body.classList.contains('wall')`) && fs.existsSync(path.join(app.getPath('userData'), 'papel-de-parede.png')));
  } catch (e) { check('Erro', false, e.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
