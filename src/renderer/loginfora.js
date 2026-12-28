'use strict';
/* global views, setOverlay, toast, gameById, $ */
// Entrar com o Google pelo navegador da pessoa: o que aparece no painel enquanto isso.
// Quem abre o navegador e traz o login é o src/loginfora.js. Nomes começam com "loginFora".

function loginForaPorAqui(v) {
  api.loginForaCancelar(v.p.id);
  setOverlay(v, null);
  toast('Clique de novo em entrar com o Google: agora abre a janela do Grindeck.');
}

api.onLoginFora(({ painel, estado, navegador }) => {
  const v = views.get(painel);
  if (!v) return;
  const g = gameById(v.p.gameId);
  const msg = (t) => { const el = $('.overlay .msg', v.el); if (v.overlay === 'navegador' && el) el.textContent = t; };
  const sair = () => { if (v.overlay === 'navegador') setOverlay(v, null); };
  if (estado === 'abriu') {
    setOverlay(v, 'navegador');
    $('.overlay .title', v.el).textContent = `🌐 Entre pelo ${navegador}`;
  } else if (estado === 'trazendo') {
    msg('Login feito. Trazendo para cá…');
  } else if (estado === 'feche') {
    msg(`Login feito. Feche a janela do ${navegador} para terminar.`);
  } else if (estado === 'pronto') {
    sair();
    v.wv.loadURL(v.p.url).catch(() => {});
    toast(`${v.p.name} (${g ? g.name : 'jogo'}) entrou pelo ${navegador}.`);
  } else if (estado === 'sem-login') {
    sair();
    toast('A janela fechou antes de entrar no jogo. Para tentar de novo, clique em entrar com o Google.');
  } else if (estado === 'ocupado') {
    toast(`O ${navegador} de ${v.p.name} já está aberto (votação ou outro jogo). Feche essa janela e tente de novo.`);
  } else if (estado === 'falhou') {
    sair();
    toast(`Não deu para trazer o login do ${navegador}. Clique de novo em entrar com o Google: agora abre a janela do Grindeck.`);
  }
});
