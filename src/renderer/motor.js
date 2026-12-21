'use strict';

// Rodar sem navegador (PokeIdle): o painel fecha a página e a conta segue
// pelo motor do processo principal. "Ver jogo" volta para o navegador.
const MOTOR_MOTIVOS = {
  tomada: 'a conta foi aberta em outro lugar',
  captcha: 'o jogo pediu a verificação de humano',
  bloqueio: 'o jogo recusou a conexão',
  rede: 'a conexão caiu várias vezes',
};

const fmtNum = (n) => (n == null ? '—' : Math.abs(n) >= 1e9 ? `${(n / 1e9).toFixed(2)} bi` : Math.abs(n) >= 1e6 ? `${(n / 1e6).toFixed(1)} mi` : Math.abs(n) >= 1e3 ? `${(n / 1e3).toFixed(1)} mil` : String(n));

// Rotina do passe diário: ligada por padrão; desliga no menu da conta.
const motorPasseLigado = (v) => !(v.p.motor && v.p.motor.passe === false);
function motorPasseAlternar(v) {
  v.p.motor = { ...(v.p.motor || {}), passe: !motorPasseLigado(v) };
  save();
  if (v.semNavegador) api.motorOpcoes(v.p.id, { passe: motorPasseLigado(v) });
  toast(motorPasseLigado(v) ? 'Passe diário: o motor resgata sozinho.' : 'Passe diário: resgate automático desligado.');
}

async function motorLigar(v) {
  if (v.semNavegador) return;
  if (!v.ready) { toast('Espere a conta carregar para rodar sem navegador.'); return; }
  let d;
  try {
    d = await v.wv.executeJavaScript(`(() => { let s = null; try { s = JSON.parse(localStorage.getItem('sessao') || 'null'); } catch {} return { nick: s && s.nick, token: s && s.token, disp: localStorage.getItem('id-dispositivo'), ua: navigator.userAgent }; })()`);
  } catch { d = null; }
  if (!d || !d.nick || !d.token) { toast('Entre na conta do PokeIdle primeiro: o motor usa o login salvo do painel.'); return; }
  d.opcoes = { passe: motorPasseLigado(v) };
  const r = await api.motorIniciar(v.p.id, d);
  if (!r || !r.ok) { toast('Não deu para ligar o motor.'); return; }
  v.semNavegador = true;
  if (!v.unloaded) descarregar(v);
  setOverlay(v, 'motor');
  motorPintar(v, { conectado: false });
  scheduleSidebar();
  toast(`${v.p.name} rodando sem navegador.`);
}

function motorVoltar(v, token) {
  v.semNavegador = false;
  setOverlay(v, null);
  recarregar(v);
  if (token) {
    // O servidor pode ter trocado o código da sessão: grava o novo e recarrega uma vez.
    const aoCarregar = async () => {
      v.wv.removeEventListener('dom-ready', aoCarregar);
      try {
        const mudou = await v.wv.executeJavaScript(`(() => { try { const s = JSON.parse(localStorage.getItem('sessao') || 'null'); if (!s || s.token === ${JSON.stringify(token)}) return false; s.token = ${JSON.stringify(token)}; localStorage.setItem('sessao', JSON.stringify(s)); return true; } catch { return false; } })()`);
        if (mudou) v.wv.reload();
      } catch { /* segue */ }
    };
    v.wv.addEventListener('dom-ready', aoCarregar);
  }
  scheduleSidebar();
}

async function motorVerJogo(v) {
  const r = await api.motorParar(v.p.id);
  motorVoltar(v, r && r.token);
}

function motorPintar(v, e) {
  if (v.overlay !== 'motor') return;
  const ov = $('.overlay', v.el);
  const msg = e.conectado
    ? `Conectado ao servidor. XP ${fmtNum(e.xp)} · ouro ${fmtNum(e.ouro)}${e.xpH != null ? ` · +${fmtNum(e.xpH)} XP/h · +${fmtNum(e.ouroH)} ouro/h` : ''}`
    : 'Conectando ao servidor do jogo…';
  $('.msg', ov).textContent = msg;
}

api.onMotorEstado((e) => {
  const v = views.get(e.id);
  if (!v || !v.semNavegador) return;
  if (e.rotina === 'passe') aviso('conta', `${v.p.name}: passe diário resgatado.`);
  if (e.fim) {
    motorVoltar(v, e.token);
    if (e.fim !== 'parado') aviso('conta', `${v.p.name} voltou para o navegador: ${MOTOR_MOTIVOS[e.fim] || e.fim}.`, true);
    return;
  }
  motorPintar(v, e);
});
