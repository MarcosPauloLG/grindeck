'use strict';
// Medidor de CPU (Início e Consumo): põe carga na janela e compara o número da
// tela com o tempo de CPU que o Windows contou para os mesmos processos.
const { app, BrowserWindow } = require('electron');
const { execFile } = require('child_process');
const os = require('os');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const cpuWindows = () => new Promise((res) => {
  const ids = app.getAppMetrics().map((m) => m.pid).join(',');
  execFile('powershell', ['-NoProfile', '-Command', `$s=(Get-Process -Id ${ids} -ErrorAction SilentlyContinue | ForEach-Object { $_.TotalProcessorTime.TotalMilliseconds } | Measure-Object -Sum).Sum; "$([long]$s) $([DateTimeOffset]::Now.ToUnixTimeMilliseconds())"`], (e, o) => res(String(o).trim().split(' ').map(Number)));
});
module.exports = async function ({ win, quit }) {
  let ok = 0, n = 0;
  const cargas = [];
  const check = (c, nome) => { n++; if (c) ok++; console.log(`${c ? 'PASS' : 'FAIL'}  ${nome}`); };
  const js = (s) => win.webContents.executeJavaScript(s, true);
  try {
    await sleep(4000);
    await js("appHidden = false; document.querySelector('#btn-consumo').click()"); // a janela do teste abre oculta, e oculta o app não mede
    // duas janelas ocultas em laço sem fim: 2 núcleos cheios
    for (let i = 0; i < 2; i++) {
      const w = new BrowserWindow({ show: false, webPreferences: { partition: 'carga' + i } });
      await w.loadURL('data:text/html,carga');
      w.webContents.executeJavaScript('setTimeout(() => { for (;;); }, 50); 1').catch(() => {});
      cargas.push(w);
    }
    await sleep(4000);
    const a = await cpuWindows();
    const lidos = [];
    for (let i = 0; i < 12; i++) {
      await sleep(1000);
      lidos.push(await js(`parseFloat(document.querySelector('#consumo-corpo .ini-gauges').textContent)`));
    }
    const b = await cpuWindows();
    const real = ((b[0] - a[0]) / (b[1] - a[1]) / os.cpus().length) * 100;
    const tela = lidos.reduce((s, x) => s + x, 0) / lidos.length;
    console.log(`  tela ${tela.toFixed(1)}% · Windows ${real.toFixed(1)}% · ${os.cpus().length} núcleos`);
    check(real > 60 / os.cpus().length, 'a carga do teste pegou');
    check(tela > real * 0.7 && tela < real * 1.3, 'CPU do Consumo bate com o Windows');
    check(Math.abs(await js('parseFloat(monitorHtml().match(/([\\d.]+)%/)[1]) - ultimaMetrica.total.cpu')) < 0.06, 'Monitor do Início usa o mesmo número');
  } catch (e) { console.log('FAIL  erro: ' + e.message); n++; }
  for (const w of cargas) w.destroy();
  console.log(`RESULTADO: ${ok}/${n} passaram`);
  quit();
};
