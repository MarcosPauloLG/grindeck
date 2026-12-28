'use strict';
// Regra do PokeIdle de 27/12/2026: programa de fora não pode clicar nem jogar no lugar da pessoa.
// Uma página de mentira com os botões do jogo anota todo clique e toda mudança nas opções.
// O Eco, o preset AFK e a leitura dos bônus têm que passar sem nenhum. O Espelhar continua, com aviso.
const { session } = require('electron');
const fs = require('fs');
const path = require('path');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
const check = (n, ok, d = '') => { res.push(!!ok); console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}${d !== '' ? `  (${d})` : ''}`); };
const PAGINA = `<!doctype html><meta charset=utf-8><title>Poke Idle</title><style>button{display:block;width:240px;height:40px}</style>
<button id="hunt-eco">Economia</button><button id="eco-sair">Sair da economia</button><button id="btn-config">Config</button><button id="cfg-ultra">Ultra</button><button id="ultra-sair">Sair do Ultra</button>
<button id="b-tw">Bônus Twitch</button><button id="b-kk">Kick ao vivo</button><button id="atacar">Atacar</button>
<script>window.cliques=[];window.teclas=0;window.q=0;window.tk=0;
if(!localStorage.getItem('teste')){localStorage.setItem('teste','1');localStorage.setItem('sessao-hunt:main',JSON.stringify({ms:3600000,xpTreinador:9e8,gold:3e7,abates:100}));
localStorage.setItem('cfg-ultra','1');localStorage.setItem('cfg-economia','1');localStorage.setItem('multiidle.liteDone','1');localStorage.setItem('multiidle.liteBackup',JSON.stringify({'cfg-ultra':null,'cfg-economia':'0'}));}
document.addEventListener('click',(e)=>cliques.push(e.target.id||e.target.tagName),true);document.addEventListener('keydown',()=>teclas++,true);
setInterval(()=>tk++,100);(function f(){q++;requestAnimationFrame(f)})();</script>`;
module.exports = async function ({ win, quit }) {
  const ui = (js) => win.webContents.executeJavaScript(js, true);
  const pag = (id, js) => ui(`views.get('${id}').wv.executeJavaScript(${JSON.stringify(js)})`);
  const ids = ['a1', 'a2'];
  const OPC = "[localStorage.getItem('cfg-ultra'), localStorage.getItem('cfg-economia'), localStorage.getItem('multiidle.liteBackup')].join()";
  const toques = async () => (await Promise.all(ids.map((id) => pag(id, "cliques.join('+') + (teclas || '')")))).join('|');
  const ritmo = async (id) => { const L = '({ q, tk })'; const a = await pag(id, L); const t = Date.now(); await sleep(4000); const b = await pag(id, L); const s = (Date.now() - t) / 1000; return { q: +((b.q - a.q) / s).toFixed(1), tk: +((b.tk - a.tk) / s).toFixed(1) }; };
  try {
    for (const id of ids) session.fromPartition(`persist:painel-${id}`).protocol.handle('https', () => new Response(PAGINA, { headers: { 'content-type': 'text/html; charset=utf-8' } }));
    await sleep(3000);
    await ui(`appHidden = false; cfg.inicio = false; selectGame('pokeidle'); for (const v of views.values()) { v.ready = false; v.wv.loadURL('https://pokeidle.io/app'); } true`);
    await sleep(6000);
    check('Opções que o Grindeck antigo ligou voltam como a pessoa deixou', (await pag('a1', OPC)) === ',0,', await pag('a1', OPC));
    check('Sem o modo sem navegador', await ui(`typeof motorLigar === 'undefined' && !api.motorIniciar && !api.motorLista`));
    const menu = await ui(`(() => { const v = views.get('a1'); openPanelMenu(v, v.el.querySelector('[data-act=menu]')); const t = document.body.innerText; closeMenu(); return t; })()`);
    check('Menu da conta sem "sem navegador", compra ou passe', /Abrir outra conta deste jogo/.test(menu) && !/sem navegador|Compra autom|passe di/i.test(menu));
    const n = await ritmo('a1');
    check('Normal: desenha à vontade', n.q > 20, JSON.stringify(n));

    await ui(`aplicarPreset('pokeidle', 'afk').then(() => true)`);
    await sleep(7000);
    check('AFK noite: Eco, mudo e com o jogo aberto', await ui(`cfg.panels.every((p) => p.cpu === 'eco' && p.muted && !views.get(p.id).unloaded)`));
    check('Eco: o cartão cobre a tela', await ui(`cfg.panels.every((p) => views.get(p.id).el.classList.contains('gs-on'))`));
    const e = await ritmo('a1');
    check('Eco: 1 quadro por segundo, com os contadores do jogo na velocidade normal', e.q > 0.4 && e.q < 2 && e.tk > 8, JSON.stringify(e));
    await ui(`for (const v of views.values()) { v.bjDesde = 1; v.bjEm = 0; } bonusJogoTick(); true`);
    await sleep(3000);
    check('Eco e leitura dos bônus: nenhum clique nem tecla no jogo', (await toques()) === '|', await toques());
    check('Eco não mexe nas opções do jogo', (await pag('a1', OPC)) === ',0,' && (await pag('a2', OPC)) === ',0,', await pag('a2', OPC));
    await ui(`toggleResumo(views.get('a1')); true`);
    await sleep(1500);
    const vj = await ritmo('a1');
    check('Ver jogo: volta à velocidade normal', vj.q > 20, JSON.stringify(vj));
    await ui(`aplicarPreset('pokeidle', 'jogar').then(() => true)`);
    await sleep(2000);
    check('Voltar ao normal também não clica', (await toques()) === '|', await toques());

    // Espelhar: continua no PokeIdle, com o aviso da regra.
    const av = () => ui(`(() => { const el = document.getElementById('espelho-aviso'); return el.hidden ? '' : el.innerText.replace(/\\s+/g, ' '); })()`);
    check('Espelho desligado: sem aviso', (await av()) === '');
    await ui(`document.getElementById('btn-eco').click(); true`);
    await sleep(700);
    const t = await av();
    check('Espelho ligado no PokeIdle: aviso da regra', /regra nova do jogo .*ambígua/.test(t) && /não cita o espelho/.test(t) && /Ver a regra/.test(t), t);
    fs.writeFileSync(path.join(process.env.MULTIIDLE_SHOTS, 'espelho-aviso.png'), (await win.capturePage()).toPNG());
    const xy = await pag('a1', "(() => { const r = document.getElementById('atacar').getBoundingClientRect(); return [r.left + 20, r.top + 10]; })()");
    await ui(`(() => { const wv = views.get('a1').wv; const z = wv.getZoomFactor() || 1; const x = Math.round(${xy[0]} * z), y = Math.round(${xy[1]} * z); wv.sendInputEvent({ type: 'mouseDown', x, y, button: 'left', clickCount: 1 }); wv.sendInputEvent({ type: 'mouseUp', x, y, button: 'left', clickCount: 1 }); return true; })()`);
    await sleep(1500);
    check('O espelho continua funcionando', (await toques()) === 'atacar|atacar', await toques());
    await ui(`selectGame('pokeafk'); true`); await sleep(400);
    check('Em outro jogo o aviso não aparece', (await av()) === '');
    await ui(`selectGame('all'); true`); await sleep(400);
    check('Espelho só do PokeIdle, em Todas: aviso aparece', (await av()) !== '');
    for (const [l, re] of [['en', /Mirror in PokeIdle.*ambiguous.*See the rule.*Got it/], ['es', /Reflejo en PokeIdle.*ambigua.*Ver la regla.*Entendido/]]) {
      await ui(`(() => { const s = document.getElementById('idioma-select'); s.value = '${l}'; s.dispatchEvent(new Event('change')); return true; })()`).catch(() => {}); await sleep(700);
      const x = await av(); check(`Aviso traduzido: ${l}`, re.test(x), x);
    }
    await ui(`(() => { const s = document.getElementById('idioma-select'); s.value = 'pt'; s.dispatchEvent(new Event('change')); return true; })()`).catch(() => {}); await sleep(400);
    await ui(`document.getElementById('espelho-ok').click(); selectGame('pokeidle'); true`); await sleep(400);
    check('Entendi: o aviso some e não volta', (await av()) === '' && await ui(`document.getElementById('btn-eco').classList.contains('on')`));
  } catch (err) { check('Erro', false, err.stack); } finally { console.log(`RESULTADO: ${res.filter(Boolean).length}/${res.length} passaram`); quit(); }
};
