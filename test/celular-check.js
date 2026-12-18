'use strict';
// Etapa 1 do celular: pareamento (QR + PIN), lista, comandos e segurança.
// Um "celular falso" (o mesmo código de criptografia do app) conversa com o app
// de verdade pela rede local. Contas falsas, sem acessar os jogos.
const fs = require('fs');
const path = require('path');
const P = require('../src/celular-proto');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
module.exports = async function ({ win, quit }) {
  let falhas = 0;
  const ok = (c, n, d = '') => { console.log(`${c ? 'PASS' : 'FAIL'}  ${n}${d ? `  (${d})` : ''}`); if (!c) falhas++; };
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const erros = [];
  win.webContents.on('console-message', (e) => {
    if ((e.level === 'error' || e.level === 3) && /SyntaxError|ReferenceError|TypeError|Uncaught|already been declared|is not defined/.test(e.message)) erros.push(`${e.message} @${path.basename(e.sourceId || '')}:${e.lineNumber}`);
  });
  const foto = async (n) => fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, n), (await win.capturePage()).toPNG());
  const qrArq = path.join(process.env.MULTIIDLE_SHOTS, 'celular-qr.txt');
  const lerQrArq = () => P.lerQr(fs.readFileSync(qrArq, 'utf8'));

  // ---- celular falso
  let base = '';
  const post = async (rota, corpo) => {
    try {
      const r = await fetch(base + rota, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(corpo) });
      return { status: r.status, corpo: JSON.parse(await r.text()) };
    } catch (e) { return { status: 0, corpo: { erro: String(e.cause && e.cause.code || e.message) } }; }
  };
  async function abrirSessao(par, extra, pcPub, segredo) {
    const np = P.aleatorio(16);
    const r = await post('/v1/ola', { pub: P.paraB64(par.pub), np: P.paraB64(np), ...extra });
    if (r.status !== 200) return { status: r.status, erro: r.corpo.erro };
    // Sem a chave guardada: confere a do PC com a impressão digital do QR.
    if (!pcPub) { if ((await P.resumoPub(P.deB64(r.corpo.pub))) !== extra.h) return { status: -1, erro: 'impressao' }; pcPub = r.corpo.pub; }
    const chave = await P.chaveSessao(par.priv, P.deB64(pcPub), np, P.deB64(r.corpo.nc), segredo || '');
    const s = { sid: r.corpo.sid, chave, n: 0, status: 200, pub: pcPub };
    s.pedir = async (obj, mexer) => {
      s.n += 1;
      const n = s.n;
      let ct = await P.cifrar(s.chave, 0, n, s.sid, obj);
      if (mexer === 'adulterar') ct = (ct[0] === 'A' ? 'B' : 'A') + ct.slice(1);
      const rr = await post('/v1/msg', { sid: s.sid, n: mexer === 'repetir' ? n - 1 : n, ct });
      if (rr.status !== 200) return { http: rr.status, erro: rr.corpo.erro };
      return P.decifrar(s.chave, 1, mexer === 'repetir' ? n - 1 : n, s.sid, rr.corpo.ct);
    };
    return s;
  }

  try {
    await sleep(3000);
    await ui(`for (const d of document.querySelectorAll('dialog[open]')) d.close(); true`);
    await ui(`document.getElementById('btn-settings').click(); true`); await sleep(400);
    await ui(`document.querySelector('.cfg-tab[data-sec="celular"]').click(); true`); await sleep(500);
    ok(await ui(`document.getElementById('cel-sec').getBoundingClientRect().height > 100`), 'Configurações > Celular abre');
    ok(await ui(`document.getElementById('cel-conectar').disabled`), 'Sem PIN, "Conectar celular" fica bloqueado');
    let est = await ui('api.celEstado()');
    ok(est && !est.ativo, 'Sem PIN, nenhuma porta aberta', JSON.stringify({ ativo: est && est.ativo }));

    await ui(`document.getElementById('cel-pin').value = '123'; document.getElementById('cel-pin-salvar').click(); true`); await sleep(400);
    ok(/6 a 12/.test(await ui(`document.getElementById('cel-msg').textContent`)), 'PIN curto é recusado');
    await ui(`document.getElementById('cel-pin').value = '246810'; document.getElementById('cel-pin-salvar').click(); true`); await sleep(800);
    est = await ui('api.celEstado()');
    ok(est.temPin && !est.ativo, 'PIN salvo e a porta continua fechada');
    const salvo = fs.readFileSync(path.join(process.env.MULTIIDLE_DATA, 'celular.json'), 'utf8');
    ok(!salvo.includes('246810'), 'O PIN não fica escrito no arquivo (só o resumo)');

    await ui(`document.getElementById('cel-conectar').click(); true`); await sleep(1500);
    ok(await ui(`!document.getElementById('cel-qr').hidden && document.getElementById('cel-qr-img').naturalWidth > 100`), 'QR code aparece');
    ok(/Vale por [45]:\d\d/.test(await ui(`document.getElementById('cel-qr-tempo').textContent`)), 'QR mostra a validade de 5 minutos');
    await foto('celular-qr.png');
    const txtQr = fs.readFileSync(qrArq, 'utf8');
    const q = lerQrArq();
    ok(q && q.ips.length > 0 && q.porta >= 47910, 'Conteúdo do QR', txtQr.replace(/:[A-Za-z0-9_-]{22}:/, ':<segredo>:'));
    ok(txtQr.length < 130, 'QR curto (fácil de ler)', `${txtQr.length} letras`);
    base = `http://127.0.0.1:${q.porta}`;

    const par = await P.gerarPar(false);
    q.pub = (await abrirSessao(par, { qr: q.qr, h: q.h }, null, 'so-para-pegar-a-chave')).pub; // chave do PC, conferida com a impressão digital
    // Celular que não escaneou o QR: não entra.
    ok((await abrirSessao(par, { qr: 'inventado' }, q.pub, q.s)).status === 403, 'Sem o QR certo, não conecta');
    // Quem tem o id do QR mas não o segredo: a chave não bate.
    const semSegredo = await abrirSessao(par, { qr: q.qr }, q.pub, 'chute');
    const r0 = await semSegredo.pedir({ t: 'parear', pin: '246810', nome: 'Intruso' });
    ok(r0.http === 400, 'Sem o segredo do QR, o PC não entende nada', JSON.stringify(r0));

    const s = await abrirSessao(par, { qr: q.qr, h: q.h }, null, q.s);
    ok(s.status === 200 && s.pub, 'Chave do PC confere com a impressão digital do QR');
    q.pub = s.pub;
    ok((await abrirSessao(par, { qr: q.qr, h: 'A'.repeat(22) }, null, q.s)).erro === 'impressao', 'Impressão digital diferente: o celular não confia no PC');
    ok(s.status === 200, 'Celular com o QR abre a sessão');
    ok((await s.pedir({ t: 'lista' })).erro === 'nao-pareado', 'Antes do PIN, não vê as contas');
    const e1 = await s.pedir({ t: 'parear', pin: '000000', nome: 'Celular teste' });
    ok(e1.erro === 'pin' && e1.restantes === 4, 'PIN errado é recusado (restam 4)', JSON.stringify(e1));
    const p1 = await s.pedir({ t: 'parear', pin: '246810', nome: 'Celular <b>teste</b>' });
    ok(p1.ok && typeof p1.dev === 'string', 'PIN certo pareia', JSON.stringify(p1).slice(0, 80));
    await sleep(600);
    ok(/Celular novo conectado/.test(await ui(`document.getElementById('toast')?.textContent || document.body.innerText`)), 'Aviso de celular novo aparece no PC');

    const l = await s.pedir({ t: 'lista' });
    ok(l.contas && l.contas.length === 3 && l.jogos.length === 3, 'Lista de jogos e contas', `${l.jogos && l.jogos.map((j) => j.nome).join(', ')}`);
    ok(l.contas && l.contas.every((c) => c.rotulo), 'Cada conta tem status', l.contas && l.contas.map((c) => c.rotulo).join(', '));

    const antes = await ui(`cfg.panels.find((p) => p.id === 't-pokeafk').muted`);
    const m = await s.pedir({ t: 'cmd', conta: 't-pokeafk', acao: 'mutar' });
    const depois = await ui(`cfg.panels.find((p) => p.id === 't-pokeafk').muted`);
    ok(m.ok && antes === true && depois === false && m.mutado === false, 'Mutar pelo celular muda o painel no PC', `${antes} -> ${depois}`);
    ok((await s.pedir({ t: 'cmd', conta: 't-pokeidle', acao: 'recarregar' })).ok, 'Recarregar pelo celular');
    ok((await s.pedir({ t: 'cmd', conta: 't-pokemoon', acao: 'reabrir' })).ok, 'Reabrir pelo celular');
    ok((await s.pedir({ t: 'cmd', conta: 'nao-existe', acao: 'recarregar' })).erro === 'conta', 'Conta inventada é recusada');
    for (const acao of ['abrir-arquivo', 'executar', 'navegar', 'devtools', 'apagar']) {
      ok((await s.pedir({ t: 'cmd', conta: 't-pokeafk', acao, url: 'https://exemplo.invalid', arquivo: 'C:\\Windows\\notepad.exe' })).erro === 'comando', `Comando fora da lista é recusado: ${acao}`);
    }
    ok((await s.pedir({ t: 'navegar', url: 'https://exemplo.invalid' })).erro === 'comando', 'Pedido de outro tipo é recusado');
    ok((await s.pedir({ t: 'ping' }, 'repetir')).http === 400, 'Mensagem repetida (replay) é recusada');
    ok((await s.pedir({ t: 'ping' }, 'adulterar')).http === 400, 'Mensagem alterada é recusada');
    ok((await s.pedir({ t: 'ping' })).ok, 'Depois disso a sessão continua funcionando');

    ok((await abrirSessao(par, { qr: q.qr }, q.pub, q.s)).status === 403, 'O mesmo QR não serve para outro celular');
    const s2 = await abrirSessao(par, { dev: p1.dev }, q.pub, '');
    ok(s2.status === 200 && (await s2.pedir({ t: 'lista' })).contas?.length === 3, 'Celular pareado volta sem QR (reconectar)');
    const outro = await P.gerarPar(false);
    ok((await abrirSessao(outro, { dev: p1.dev }, q.pub, '')).status === 403, 'Outro aparelho com o mesmo id não entra');

    await sleep(300);
    const nomes = await ui(`document.getElementById('cel-lista').innerText`);
    ok(/Celular bteste\/b/.test(nomes) && !(await ui(`!!document.querySelector('#cel-lista b b')`)), 'Celular aparece na lista do PC (nome sem HTML)', nomes.slice(0, 60));
    await foto('celular-lista.png');

    // Força bruta: 5 erros bloqueiam (até o PIN certo).
    await ui(`document.getElementById('cel-conectar').click(); true`); await sleep(1200);
    const q2 = lerQrArq();
    q2.pub = q.pub;
    const par2 = await P.gerarPar(false);
    const s3 = await abrirSessao(par2, { qr: q2.qr }, q2.pub, q2.s);
    let ult = null;
    for (let i = 0; i < 5; i++) ult = await s3.pedir({ t: 'parear', pin: `11111${i}`, nome: 'Força bruta' });
    ok(ult.erro === 'bloqueado' && ult.segundos >= 290, '5 PINs errados bloqueiam por 5 minutos', JSON.stringify(ult));
    const certoBloq = await s3.pedir({ t: 'parear', pin: '246810', nome: 'Força bruta' });
    ok(certoBloq.erro === 'bloqueado', 'Bloqueado, nem o PIN certo entra');
    await sleep(300);
    ok(!(await ui(`document.getElementById('cel-bloq').hidden`)), 'O PC mostra que o PIN está bloqueado');
    await ui(`document.getElementById('cel-qr-fechar').click(); true`); await sleep(400);

    // Remover o celular: ele perde o acesso na hora.
    await ui(`document.querySelector('#cel-lista button').click(); true`); await sleep(800);
    const rem = await s2.pedir({ t: 'lista' });
    ok(!rem.contas && (rem.http === 401 || rem.http === 0 || rem.erro === 'removido'), 'Celular removido perde o acesso na hora', JSON.stringify(rem));
    est = await ui('api.celEstado()');
    ok(est.dispositivos.length === 0 && !est.ativo, 'Sem celular e sem QR, a porta fecha', JSON.stringify({ n: est.dispositivos.length, ativo: est.ativo }));
    const fechada = await post('/v1/ola', {});
    ok(fechada.status === 0, 'Porta fechada de verdade', JSON.stringify(fechada));

    ok(!erros.length, 'Sem erro de script', erros.slice(0, 3).join(' / '));
  } catch (e) {
    ok(false, 'Erro no teste', e.stack);
  }
  console.log(`RESULTADO: ${falhas ? `${falhas} falha(s)` : 'OK'}`);
  quit();
};
