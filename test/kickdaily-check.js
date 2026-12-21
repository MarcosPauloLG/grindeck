'use strict';
// Baú diário da Kick: com a resposta da Kick simulada, confere quando abre, resgata e espera.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true).catch((e) => 'ERR ' + e.message);
  let ok = 0, n = 0;
  const check = (c, nome) => { n++; if (c) ok++; console.log((c ? 'PASS' : 'FAIL') + '  ' + nome); };
  await sleep(4000);
  const r = await ui(`(async () => {
    const p = { id: 'kx', name: 'Conta K', lives: { chest: true } };
    const lv = { site: 'kick', p, el: document.createElement('div') };
    lv.el.innerHTML = '<span class="info"></span>';
    const out = {};
    let resp = { ok: true, status: 'in_progress', min: 20, alvo: 60 }; let chamadas = 0;
    const antigo = window.runIn; runIn = async (x, code) => { chamadas++; out.codigoCerto = code.includes('/gamification') && code.includes('/claim'); return resp; };
    out.semAntes = dailyDue(lv);
    await claimKickDaily(lv); out.prog = lv.kickDaily; out.esperaDepois = !dailyDue(lv);
    kickDaily.get('kx').proxima = 0; resp = { ok: true, status: 'resgatado', raridade: 'rare' };
    out.voltaAChecar = dailyDue(lv);
    await claimKickDaily(lv); out.resgatou = lv.kickDaily; out.paraNoDia = !dailyDue(lv);
    out.twitchNao = !dailyDue({ site: 'twitch', p });
    out.desligado = !dailyDue({ site: 'kick', p: { id: 'ky', lives: { chest: false } } });
    out.chamadas = chamadas; runIn = antigo;
    return out; })()`);
  console.log(JSON.stringify(r));
  check(r.semAntes, 'Conta Kick com baú ligado confere o baú diário');
  check(r.codigoCerto, 'Usa o desafio diário e o resgate da Kick');
  check(r.prog === 'baú diário: 20/60 min', 'Mostra o progresso (20/60 min)');
  check(r.esperaDepois, 'Ainda travado: espera antes de olhar de novo');
  check(r.voltaAChecar, 'Passado o tempo, confere de novo');
  check(r.resgatou === 'baú diário resgatado', 'Liberado: resgata');
  check(r.paraNoDia, 'Depois de resgatar, não abre mais no mesmo dia');
  check(r.twitchNao, 'Live da Twitch não usa o baú diário da Kick');
  check(r.desligado, 'Com o baú desligado na conta, não mexe');
  check(r.chamadas === 2, 'Só abriu a página 2 vezes');
  console.log(`RESULTADO: ${ok}/${n} passaram`);
  quit();
};
