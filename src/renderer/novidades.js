'use strict';

// "O que mudou": aparece uma vez ao abrir depois de atualizar.
// Para cada versão nova, adicione a lista aqui (a mais nova primeiro).
const NOVIDADES = [
  {
    versao: '1.0.2',
    itens: [
      '⚠️ **PokeIdle, regra nova:** desde 27/12/2026 o jogo proíbe automação de fora. Por isso saíram do Grindeck a compra de itens, o passe diário e o modo sem navegador. O Eco não aperta mais nada no jogo, e as horas de bônus são contadas pelos resgates. O Espelhar continua, com um aviso sobre a regra.',
      '🎮 **Jogos novos no catálogo:** Valor Idle, PokeHunt, Farm Ricochet e Naruto Idle Online.',
      '🌿 **Eco em qualquer jogo**, até nos que você adiciona: cartão com o uso do PC no lugar da tela e desenho a 1 quadro por segundo. PokeHunt, Grand Line, Farm Ricochet e Valor Idle mostram também os números do jogo.',
      '🎁 **Lives do Naruto e do Farm Ricochet:** o Grindeck lê a lista de streamers do próprio jogo e resgata os bônus. No Farm, você escolhe os boosts.',
      '🔀 **Divisão das vagas de live:** a Twitch e a Kick só dão pontos em 2 lives por login. Se você usa o mesmo login em vários jogos, o Grindeck divide as vagas sozinho, com o XP do PokeIdle na frente. Veja quem está com cada vaga em Lives.',
      '⭐ **Bônus do PokeIdle:** o XP fica sempre na frente e, com ele garantido, os outros são ligados junto. Na Kick, uma Captura a cada 8h de XP.',
      '🌐 **Links no seu navegador:** o que você clica dentro do jogo (votação, Discord, wiki) abre no navegador padrão, no perfil daquela conta. No Valor Idle, o login com o Google também.',
      '👛 **Ronin Wallet:** instale em Extensões e entre nos jogos com a sua carteira.',
      '🗂️ **Contas em abas e tema Preto:** a barra da esquerda ficou só com os ícones dos jogos, e as contas ficam em abas em cima.',
      '🧠 **Menos memória:** as contas fora da tela devolvem ao Windows a memória parada, sem parar o jogo.',
      '🌙 **A tela volta a apagar de noite:** nenhum jogo segura mais o monitor ligado.',
      '🖱️ **Cliques que se perdiam** com muitas contas abertas: corrigido.',
    ],
  },
  {
    versao: '1.0.0',
    itens: [
      '📱 **Grindeck Celular (Android):** em Configurações › Celular, baixe o app pelo QR e conecte com um PIN. Veja as contas, pause, ponha em Eco, resgate e abra o jogo **ao vivo**, em casa ou fora. Ele também avisa quando uma conta trava.',
      '🌿 **Eco igual em todos os jogos:** a conta mostra um cartão com XP/h, ouro, capturas e gráficos no lugar do jogo, e o jogo continua caçando gastando bem menos.',
      '🧰 **Aba Ferramentas em cada jogo**, com **presets em 1 clique**: AFK noite, Jogar e Pausar tudo. No PokeIdle tem também o Guia de hunt, que mede qual caçada rende mais nas suas contas.',
      '🏠 **Início novo:** curvas de cada conta, botões direto no cartão, eventos recentes e as lives assistidas agora.',
      '🎨 **Temas por elemento** (Fogo, Água, Planta, Elétrico, Gelo e Aço), com a sua imagem de fundo se quiser.',
      '🧩 **Layouts novos** (Destaque, Painel + Jogo e Só Painel) e o **Mini-HUD**, uma janelinha sempre por cima com o resumo das contas.',
      '🗡️ **Huntera com resumo:** EXP/h, saldo/h, abates e gasto no Início e no Eco.',
      '🌎 **Português, inglês e espanhol.**',
      '🔔 **Alertas:** escolha som, aviso do Windows e aviso no celular para cada tipo. O app também pode impedir o PC de suspender enquanto farma.',
      '🎁 **Baú diário da Kick** resgatado sozinho.',
      '🔒 **Mais segurança:** cada conta só abre o site do jogo e as páginas de login, e o app só instala atualização assinada.',
      '📊 **Medidor de CPU corrigido:** o Início e o Consumo mostravam menos CPU do que o real. O número agora parece maior, mas o app não ficou mais pesado.',
    ],
  },
  {
    versao: '0.7.8',
    itens: [
      '🔥 **Combos do Hardmode (Idle Pokemoon):** em Caçadas, a aba nova **Combos Hardmode** mostra todos os ciclos de 6 tipos de TM AoE com os tipos que você escolher, na ordem do time e com o efeito de cada combo. Dá para permitir ou não o Normal e os tipos que podem pegar imunidade, e escolher o tipo da hunt para ver quem é imune.',
    ],
  },
  {
    versao: '0.7.7',
    itens: [
      '🪞 **Escolha quais telas espelhar:** com o Espelhar ligado, cada tela ganha um botão 🪞 na barra de cima. Clique nele para deixar aquela tela de fora (ela fica cinza) e espelhe só as que quiser, por exemplo a 3 e a 4. A escolha fica guardada.',
    ],
  },
  {
    versao: '0.7.6',
    itens: [
      '🧹 **Botão Liberar RAM** no painel 📊 Consumo: recolhe a memória que o app e os jogos não estão usando e devolve ao Windows. A memória volta a subir aos poucos conforme os jogos precisam, então dá para apertar de novo quando quiser.',
    ],
  },
  {
    versao: '0.7.5',
    itens: [
      '🗳️ **Votar abre no seu navegador padrão** (Chrome, Edge, Brave, Firefox, Opera ou Vivaldi), não só no Brave. Cada conta continua com o seu perfil, onde o login do Google fica guardado.',
      '📐 A janela de votação agora abre menor: metade da largura da tela, no meio.',
    ],
  },
  {
    versao: '0.7.4',
    itens: [
      '⏳ **Canal sem o bônus de 1h:** alguns canais só têm bônus de 3h para cima. Agora o Grindeck pega o mesmo bônus na menor duração que o canal tiver (ex.: XP de 3h) e soma as 3h no banco de horas. Vale para os 3 bônus, no PokeIdle e no PokeAFK.',
    ],
  },
  {
    versao: '0.7.3',
    itens: [
      '🗡️ **Huntera no catálogo:** o MMORPG de navegador estilo Tibia, com caça automática, já aparece na lista de jogos. É só adicionar uma conta.',
    ],
  },
  {
    versao: '0.7.2',
    itens: [
      '⏱️ **PokeAFK também usa as horas do jogo.** O Grindeck lê "Seus bônus guardados" na janela "Bônus de live" e segue a regra 24h / 12h / 12h: com o XP acima de 24h, resgata Drop até 12h, depois Captura até 12h.',
      '🛟 **Nenhum bônus desliga:** qualquer bônus com menos de 1h passa na frente. E com tudo cheio, em vez de guardar os pontos, continua resgatando XP (no PokeAFK, até o máximo de 48h do jogo).',
    ],
  },
  {
    versao: '0.7.1',
    itens: [
      '⏱️ **PokeIdle: horas de bônus do próprio jogo.** O Grindeck lê nas janelas "Bônus Twitch" e "Bônus na Kick" quanto falta de XP, Capture e Shiny, e resgata com base nisso. Veja em "Mostrar lives" da conta.',
      '📋 **Regra nova dos bônus:** o 1º (XP) vai até 24h; enquanto ele desce para 12h, o 2º vai até 12h e depois o 3º até 12h. XP abaixo de 12h, volta para o XP. Tudo cheio: guarda os pontos.',
    ],
  },
  {
    versao: '0.7.0',
    itens: [
      '⚙️ **O MultiIdle agora se chama Grindeck!** Nome novo, ícone novo (a engrenagem com as suas contas) e um tema novo nas cores dele. Suas contas, logins e configurações continuam todos aqui.',
      '🎨 O tema **Grindeck** virou o padrão. Prefere o de antes? É só trocar em Configurações → Aparência.',
      '🎁 **Configurações → Criar conta**: links de indicação para quem ainda não tem conta nos jogos, e o PIX foi para **Configurações → Apoiar**.',
    ],
  },
  {
    versao: '0.6.3',
    itens: [
      '🗂️ **Layout por jogo**: cada jogo (e Todas as contas) guarda o seu layout. Mudar num não muda mais nos outros.',
      '🖼 **Papel de parede consertado**: agora aparece em todos os temas (e no modo LITE), atrás das barras e no Início, e aceita também JFIF e AVIF.',
      '🪞 **Espelhar** (antigo botão Eco): o que você faz numa conta acontece igual nas outras do mesmo jogo, com qualquer número de telas. O clique acerta o mesmo botão mesmo com contas de tamanhos ou zoom diferentes, e dá para ligar também em Todas as contas.',
    ],
  },
  {
    versao: '0.6.2',
    itens: [
      'ℹ️ **Configurações → Sobre**: o MultiIdle é grátis e de código aberto, os créditos e o aviso de uso.',
    ],
  },
  {
    versao: '0.6.1',
    itens: [
      '💎 **Precificar** (só no PokeIdle): no jogo, clique em "Copiar p/ ChatGPT" na ficha do Pokémon e depois em "Precificar o que copiei". Mostra o preço justo em Gemas pelas vendas reais do mercado. Precificador feito pelo **Briaoale** (briaoale.github.io).',
      '📊 **Barra de consumo** em todas as abas: o botão 📊 lá em cima mostra CPU, RAM e as contas que mais gastam, igual ao Início.',
      '⚙️ **Configurações novas**: separadas por seção, com chaves de liga/desliga e uma explicação curta em cada opção.',
      '🟪 Instalador com o ícone do MultiIdle.',
    ],
  },
  {
    versao: '0.6.0',
    itens: [
      '🏠 **Início**: resumo de todas as contas (Idle Pokemoon, PokeIdle, PokeAFK e Tibidle com XP/h, ouro, drops e capturas) e o Farming separado por jogo e conta.',
      '⚙️ **Opções das lives** embaixo do Farming: farmar pontos, pegar baú sozinho, lives ao mesmo tempo e resgatar bônus, liga e desliga quando quiser.',
      '📋 **Objetivos**: aba ao lado das contas (botão 📋) com tarefas diárias e semanais de cada jogo; você escolhe em qual jogo ela aparece.',
      '🧩 **Extensões**: página própria, e cada extensão pode ser ligada ou desligada em cada conta.',
      '✨ Visual novo e a barra de cima arrumada para caber em telas menores.',
    ],
  },
  {
    versao: '0.5.9',
    itens: [
      '🔁 **Botão Eco** na barra de cima: o que você faz numa conta (cliques, rolagem e teclas) acontece igual em todas as contas do mesmo jogo. Clique de novo para desligar.',
      '♻️ **Contas salvas**: remover uma conta não apaga mais o login. Ela fica em "+ Adicionar conta" para colocar de volta do jeito que estava.',
      '🟢 **Resgate na Kick** mais firme: não depende mais do painel de pontos abrir, e a mesma conta não resgata duas vezes seguidas.',
      '🪶 **Modo econômico sem recarregar** no PokeAFK, PokeIdle, Idle Pokemoon e Grand Line: troca na hora pelo próprio jogo.',
      '🔗 **Links novos** do Idle Pokemoon e do Tibidle (as contas já salvas mudam sozinhas) e limite de contas por jogo, conforme a regra de cada um.',
    ],
  },
  {
    versao: '0.5.6',
    itens: [
      '🪶 **Modo econômico no Tibidle**: em Eco a tela do jogo é coberta por um resumo (nível, ouro, EXP/h, lucro/h, sessão) e quase não desenha; o personagem continua caçando. Também liga o Modo economia do jogo, 10 jogadores na tela e tira os Gráficos HD.',
      '📋 **Botão Resumo / Ver jogo** no Idle Pokemoon e no Tibidle: fica no topo de cada conta, no lugar do botão de modo. O "Modo" lá em cima liga ou tira o resumo de todas.',
      '🪶 **Modo econômico no Grand Line IdleVerse**: em Eco liga o Modo light do próprio jogo.',
      '↕ **Barra de rolagem** no lugar das páginas: com mais contas do que cabem, é só rolar para baixo. As contas fora da vista continuam no Eco automático.',
    ],
  },
  {
    versao: '0.5.5',
    itens: [
      '⬆ **Atualização pelo botão corrigida**: clicar em "Reiniciar e atualizar" agora instala a versão nova de verdade.',
    ],
  },
  {
    versao: '0.5.4',
    itens: [
      '🔔 **Avisos** na barra de cima: tudo que acontece fica registrado com o horário (internet caiu e voltou, conta travou, página não abriu, lives e bônus, compras automáticas e atualizações). O número mostra quantos avisos novos você ainda não viu.',
      '📰 Esta janela: depois de cada atualização, ela mostra uma vez o que mudou.',
    ],
  },
  {
    versao: '0.5.3',
    itens: [
      '⬆ **Atualização automática**: quando sair uma versão nova, aparece o botão "Atualizar" lá em cima. Suas contas e logins continuam.',
      '🪶 **Modo LITE** para PC fraco (Configurações > Modo LITE): bem menos RAM e CPU.',
      '🖼 **Papel de parede seu** (Configurações > Aparência).',
    ],
  },
];

// Compara "0.5.10" com "0.5.4" do jeito certo.
function versaoMaior(a, b) {
  const x = String(a).split('.').map(Number); const y = String(b).split('.').map(Number);
  for (let i = 0; i < Math.max(x.length, y.length); i++) { if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0); }
  return false;
}

// Texto simples com **negrito** (sem HTML vindo de fora).
const novMd = (s) => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');

async function mostrarNovidades() {
  const st = await api.updateState().catch(() => null);
  const atual = st && st.current;
  if (!atual) return;
  const visto = cfg.settings && cfg.settings.novidadesVistas;
  const marcar = () => { cfg.settings = { ...cfg.settings, novidadesVistas: atual }; save(); };
  // Instalação nova (sem contas ainda): não tem "o que mudou" para mostrar.
  if (!visto && !(cfg.panels && cfg.panels.length)) { marcar(); return; }
  if (visto === atual) return;
  const lista = NOVIDADES.filter((n) => !versaoMaior(n.versao, atual) && (!visto || versaoMaior(n.versao, visto)));
  marcar();
  if (!lista.length) return;
  $('#novidades-titulo').textContent = `O Grindeck foi atualizado para a versão ${atual}`;
  $('#novidades-corpo').innerHTML = lista.map((n) => `<h3>Versão ${esc(n.versao)}</h3><ul>${n.itens.map((i) => `<li>${novMd(i)}</li>`).join('')}</ul>`).join('');
  $('#dlg-novidades').showModal();
  if (typeof aviso === 'function') aviso('app', `Grindeck atualizado para a versão ${atual}.`);
}
