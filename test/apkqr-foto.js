const fs = require('fs'); const path = require('path');
module.exports = async ({ win, quit }) => { const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message); await new Promise((r) => setTimeout(r, 5000));
  const r = await ui(`(async () => { openSettings(); cfgSecao('celular'); celApkPintar(await api.celApkAbrir()); await new Promise((r) => setTimeout(r, 600)); return !document.getElementById('cel-apk-qr').hidden; })()`);
  fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'celular-apk-qr.png'), (await win.capturePage()).toPNG());
  await ui(`api.celApkFechar()`);
  console.log((r === true ? 'PASS' : 'FAIL') + '  QR do APK aparece nas Configurações'); console.log('RESULTADO: ' + (r === true ? 1 : 0) + '/1 passaram'); quit(); };
