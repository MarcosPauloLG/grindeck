'use strict';
// Botão "Liberar RAM" do painel de Consumo: sem contas e sem abrir jogos.
// Enche a memória da janela com lixo, aperta o botão e confere que caiu.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n) => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}`); if (!c) falhas++; };
  const js = (s) => win.webContents.executeJavaScript(s, true);
  try {
    await sleep(4000);
    // lixo: ~300 MB que ficam soltos (sem referência) até alguém recolher
    await js('(() => { let a = []; for (let i = 0; i < 300; i++) a.push(new Array(1 << 17).fill(i)); a = null; return 1; })()');
    await sleep(1500);
    ok(await js('!!document.querySelector("#consumo-liberar")'), 'botão existe no painel de Consumo');
    await js('document.querySelector("#btn-consumo").click()');
    const t0 = Date.now();
    await js('document.querySelector("#consumo-liberar").click()');
    await sleep(300);
    ok(await js('document.querySelector("#consumo-liberar").disabled'), 'botão fica travado enquanto libera');
    let toast = '';
    for (let i = 0; i < 60; i++) {
      await sleep(500);
      if (!(await js('document.querySelector("#consumo-liberar").disabled'))) {
        toast = await js('document.querySelector("#toast").textContent');
        break;
      }
    }
    console.log(`  aviso: "${toast}" em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
    ok(/RAM liberada/.test(toast), 'avisa quanto liberou');
    const m = toast.match(/(\d[\d.,]*) (MB|GB) → (\d[\d.,]*) (MB|GB)/);
    const mb = (n, u) => parseFloat(n.replace(',', '.')) * (u === 'GB' ? 1024 : 1);
    if (m) ok(mb(m[3], m[4]) < mb(m[1], m[2]) * 0.8, 'memória caiu pelo menos 20%');
    ok(!win.webContents.debugger.isAttached(), 'depurador solto no fim');
    const r = await js('window.api.freeRam()');
    ok(r && r.depois > 0, `segunda vez também responde (${r && r.antes} → ${r && r.depois} MB)`);
  } catch (e) { ok(false, `erro: ${e.message}`); }
  console.log(`RESULTADO ${falhas ? 'FALHOU' : 'OK'}`);
  quit();
};
