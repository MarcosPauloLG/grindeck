'use strict';

/* global cfg, save, api, I18N_ES, I18N_PADROES_ES */

// ---------------------------------------------------------------------------
// Idioma (PT-BR / EN) ao vivo, sem reiniciar.
// O código continua escrevendo em português; aqui trocamos o que aparece na
// tela pelo texto em inglês (dicionário + padrões com números). Um observador
// traduz o que for aparecendo. Voltar para PT restaura os textos originais.
// O que não estiver no dicionário fica em português (tradução por etapas).
// ---------------------------------------------------------------------------

/* eslint-disable max-len */
const I18N_EN = {
  // Barra lateral e topo
  'Recolher a barra lateral': 'Collapse the sidebar',
  'Início: resumo de todas as contas, lives e monitor': 'Home: summary of all accounts, streams and monitor',
  'Início': 'Home',
  'Extensões: ligar e desligar por conta, catálogo': 'Extensions: turn on and off per account, catalog',
  'Extensões': 'Extensions',
  'Mini-HUD: janelinha sempre por cima com o resumo das contas': 'Mini-HUD: small always-on-top window with the accounts summary',
  'Ver todas as contas': 'See all accounts',
  'Todas as contas': 'All accounts',
  'Jogos abertos': 'Open games',
  'Nenhum jogo aberto. Escolha um em "Meus jogos".': 'No game open. Pick one in "My games".',
  'Meus jogos': 'My games',
  'Editar ou remover jogos': 'Edit or remove games',
  'Gerenciar': 'Manage',
  'Apoiar o Grindeck (PIX ou cartão)': 'Support Grindeck (PIX or card)',
  '💜 Apoiar o Grindeck': '💜 Support Grindeck',
  'Cadastrar um jogo uma vez só (nome e endereço)': 'Register a game once (name and address)',
  '+ Adicionar jogo': '+ Add game',
  'Adicionar conta (Ctrl+N)': 'Add account (Ctrl+N)',
  '+ Adicionar conta': '+ Add account',
  'Abrir a votação deste jogo': 'Open this game\'s voting page',
  'Lives da Twitch e da Kick deste jogo': 'Twitch and Kick streams for this game',
  'Espelhar: o que você fizer numa conta acontece igual nas outras contas do mesmo jogo, com qualquer número de telas.': 'Mirror: whatever you do in one account happens the same in the other accounts of the same game, with any number of screens.',
  'Espelhar': 'Mirror',
  'Melhores caçadas para o seu nível': 'Best hunts for your level',
  'Quanto vale um Pokémon no mercado do PokeIdle': 'How much a Pokémon is worth on the PokeIdle market',
  'Quanto de dinheiro real as contas do Pokemoon fazem por hora': 'How much real money the Pokemoon accounts make per hour',
  'Layout': 'Layout',
  'Automático': 'Automatic',
  'Destaque (1 grande)': 'Spotlight (1 big)',
  'Painel + Jogo': 'Panel + Game',
  'Só Painel': 'Panel only',
  'Muda as contas do jogo selecionado (em Todas as contas, muda todas). Cada conta também tem o seu botão. Normal: jogos aparecendo como sempre. Eco: PokeAFK em economia de bateria e os outros jogos com resumo no lugar da tela (gasta bem menos CPU; os jogos continuam rodando).': 'Changes the accounts of the selected game (in All accounts, changes all). Each account also has its own button. Normal: games shown as usual. Eco: PokeAFK in battery saver and the other games with a summary instead of the screen (uses much less CPU; the games keep running).',
  'Modo': 'Mode',
  'Normal': 'Normal',
  'Eco (pouca CPU)': 'Eco (low CPU)',
  'Pausado': 'Paused',
  'Misto': 'Mixed',
  'Página anterior': 'Previous page',
  'Próxima página': 'Next page',
  'Mostrar ou esconder a aba de objetivos deste jogo': 'Show or hide this game\'s goals tab',
  'Apoiar': 'Support',
  'Avisos': 'Alerts',
  'Uso total do Grindeck': 'Grindeck total usage',
  'Mutar tudo': 'Mute all',
  'Desmutar tudo': 'Unmute all',
  'Todas ▾': 'All ▾',
  'Consumo: CPU e memória do app e das contas': 'Usage: CPU and memory of the app and accounts',
  'Configurações': 'Settings',
  'Esconder na bandeja': 'Hide to tray',
  'Consumo': 'Usage',
  '📊 Consumo': '📊 Usage',
  'ao vivo': 'live',
  'Recolhe a memória que o app e os jogos não estão usando e devolve ao Windows. Ela volta a subir aos poucos conforme os jogos precisam.': 'Reclaims memory the app and games are not using and gives it back to Windows. It grows back slowly as the games need it.',
  '🧹 Liberar RAM': '🧹 Free RAM',
  'Fechar': 'Close',

  // Painéis
  'Arraste para trocar de lugar': 'Drag to swap places',
  'Tocando som': 'Playing sound',
  'Voltar': 'Back',
  'Recarregar (F5)': 'Reload (F5)',
  'Recarregar': 'Reload',
  'Voltar ao endereço do jogo': 'Go back to the game address',
  'Diminuir zoom': 'Zoom out',
  'Zoom (clique para voltar a 100%)': 'Zoom (click to go back to 100%)',
  'Aumentar zoom': 'Zoom in',
  'Esta tela está no espelho. Clique para deixar esta de fora.': 'This screen is mirrored. Click to leave it out.',
  'Desmutar este painel': 'Unmute this panel',
  'Mutar este painel': 'Mute this panel',
  'Modo resumo: cobre o jogo com o resumo e economiza CPU': 'Summary mode: covers the game with the summary and saves CPU',
  '📋 Resumo': '📋 Summary',
  'Maximizar': 'Maximize',
  'Mais opções': 'More options',
  'Falha ao carregar': 'Failed to load',
  'Tentar de novo': 'Try again',
  'Nenhuma conta ainda': 'No accounts yet',
  'Escolha um jogo em "Meus jogos", na barra lateral, para abrir a primeira conta. Cada painel tem login próprio.': 'Pick a game in "My games", in the sidebar, to open the first account. Each panel has its own login.',

  // Diálogos comuns
  'Cancelar': 'Cancel',
  'Salvar': 'Save',
  'OK': 'OK',
  'Entendi': 'Got it',
  'Limpar': 'Clear',
  'Adicionar': 'Add',
  'Remover': 'Remove',
  'Instalar': 'Install',
  '🔔 Avisos': '🔔 Alerts',
  'Internet, contas, lives e atualizações': 'Internet, accounts, streams and updates',
  '📰 O que mudou': '📰 What\'s new',
  'Novidades': 'What\'s new',
  'Nova conta': 'New account',
  'Jogo': 'Game',
  'Nome da conta': 'Account name',
  'Ex.: Conta principal': 'E.g.: Main account',
  'Cor': 'Color',
  'O painel abre com uma sessão nova e vazia: faça o login da conta dentro dele.': 'The panel opens with a new, empty session: log in to the account inside it.',
  'Contas salvas': 'Saved accounts',
  '(removidas, com o login guardado)': '(removed, with the login kept)',
  'Adicionar jogo': 'Add game',
  'Nome do jogo': 'Game name',
  'Ex.: Meu jogo idle': 'E.g.: My idle game',
  'Endereço': 'Address',
  'Link de votação': 'Voting link',
  '(opcional, usado pelo botão "Votar")': '(optional, used by the "Vote" button)',
  'Você cadastra o endereço uma vez só. Depois é só clicar no jogo para abrir contas.': 'You register the address only once. Then just click the game to open accounts.',
  'Gerenciar jogos': 'Manage games',
  'Coloca de volta os jogos padrão que foram removidos': 'Brings back the default games that were removed',
  'Restaurar jogos padrão': 'Restore default games',

  // Lives
  'Lives': 'Streams',
  'Abre a Twitch com o login desta conta': 'Opens Twitch with this account\'s login',
  'Entrar na Twitch': 'Log in to Twitch',
  'Abre a Kick com o login desta conta': 'Opens Kick with this account\'s login',
  'Entrar na Kick': 'Log in to Kick',
  'Seguir lives': 'Follow streams',
  'Verificar agora': 'Check now',
  'Registro': 'Log',
  'Canais da Twitch': 'Twitch channels',
  'Canais da Kick': 'Kick channels',
  'Prioridade dos bônus': 'Bonus priority',
  'Ordem na Twitch': 'Order on Twitch',
  'Ordem na Kick': 'Order on Kick',
  'Por conta': 'Per account',
  'Ativar': 'Enable',
  'Conta': 'Account',
  'Baú': 'Chest',
  'Bônus na Twitch': 'Twitch bonus',
  'Bônus na Kick': 'Kick bonus',
  'Login Twitch/Kick': 'Twitch/Kick login',
  'Esperar no mínimo': 'Wait at least',
  'minutos entre um resgate e outro na mesma conta': 'minutes between redemptions on the same account',
  'Registro das lives': 'Streams log',
  'Caçadas': 'Hunts',
  '↻ Atualizar': '↻ Refresh',

  // Configurações
  'Buscar em todas as seções (Ctrl+F)': 'Search all sections (Ctrl+F)',
  'Buscar opção…': 'Search setting…',
  'Buscar nas configurações': 'Search settings',
  'Geral': 'General',
  'Aparência': 'Appearance',
  'Janela e bandeja': 'Window and tray',
  'Desempenho': 'Performance',
  'Contas e conexões': 'Accounts and connections',
  'Celular': 'Phone',
  'Segurança': 'Security',
  'Seus dados': 'Your data',
  'App': 'App',
  'Atualizações': 'Updates',
  'Sobre': 'About',
  'Comunidade': 'Community',
  'Criar conta': 'Create account',
  'Nenhuma opção encontrada. Tente outra palavra.': 'No setting found. Try another word.',
  'Tema das cores e papel de parede do app.': 'Color theme and wallpaper of the app.',
  'Idioma': 'Language',
  'Tema': 'Theme',
  '🌙 Noite de Lua': '🌙 Moon Night',
  '🔴 Pokédex Vermelha': '🔴 Red Pokédex',
  '🌿 Floresta Safari': '🌿 Safari Forest',
  '🔥 Fogo': '🔥 Fire',
  '💧 Água': '💧 Water',
  '🍃 Planta': '🍃 Grass',
  '⚡ Elétrico': '⚡ Electric',
  '❄️ Gelo': '❄️ Ice',
  '⚙️ Aço': '⚙️ Steel',
  '🖼 Imagem deste tema…': '🖼 Image for this theme…',
  'Tirar imagem': 'Remove image',
  'Sem imagem: usa o fundo do tema.': 'No image: uses the theme background.',
  'Papel de parede': 'Wallpaper',
  '🖼 Escolher imagem…': '🖼 Choose image…',
  'Quanto aparece:': 'How visible:',
  'Gaste menos CPU e memória com várias contas abertas.': 'Use less CPU and memory with many accounts open.',
  'Modo LITE (PC fraco)': 'LITE mode (weak PC)',
  'Ligar o Modo LITE': 'Turn on LITE mode',
  'Desliga a aceleração de vídeo ao reiniciar, visual sem efeitos, todas as contas em Eco 10×, Pokemoon com resumo no lugar da tela e menos leituras em segundo plano. Desligado, tudo volta como estava.': 'Turns off video acceleration on restart, no visual effects, all accounts in Eco 10×, Pokemoon with a summary instead of the screen and fewer background reads. Turned off, everything goes back as it was.',
  'Fechar as contas dos outros jogos': 'Close the accounts of other games',
  'Ao abrir um jogo, libera RAM fechando as contas dos outros. Elas reabrem logadas quando você volta; em "Todas as contas" nada fecha. O Idle Pokemoon continua caçando fechado; outros jogos podem parar.': 'When you open a game, frees RAM by closing the accounts of the others. They reopen logged in when you come back; in "All accounts" nothing closes. Idle Pokemoon keeps hunting while closed; other games may stop.',
  'Economia de CPU': 'CPU saving',
  'Modo leve dos jogos nas contas em Eco': 'Light game mode for accounts in Eco',
  'PokeAFK em economia de bateria e os outros jogos com a tela coberta e um resumo no lugar. O jogo continua rodando; contas em Normal ficam com a tela completa.': 'PokeAFK in battery saver and the other games with the screen covered and a summary instead. The game keeps running; accounts in Normal keep the full screen.',
  'Eco com a janela escondida': 'Eco when the window is hidden',
  'Todas as contas em eco quando a janela estiver escondida ou minimizada.': 'All accounts in eco when the window is hidden or minimized.',
  'Eco fora da tela': 'Eco off screen',
  'Devolver a memória parada': 'Give back idle memory',
  'Contas fora da tela devolvem ao Windows a RAM que não estão usando. O jogo continua rodando.': 'Off-screen accounts give Windows back the RAM they are not using. The game keeps running.',
  'Painéis que não estão na tela (outro jogo ou outra página) ficam em eco.': 'Panels that are not on screen (another game or page) go to eco.',
  'Força do modo eco': 'Eco mode strength',
  'mais lento': 'slower',
  'Avançado': 'Advanced',
  'Manter os jogos rodando em segundo plano': 'Keep games running in the background',
  'Desligado, o Chromium reduz os timers dos painéis escondidos.': 'When off, Chromium slows down the timers of hidden panels.',
  'Aceleração de hardware (GPU)': 'Hardware acceleration (GPU)',
  'Precisa reiniciar o app.': 'Needs an app restart.',
  'Como o Grindeck abre e fecha.': 'How Grindeck opens and closes.',
  'Fechar esconde na bandeja': 'Closing hides to the tray',
  'Fechar a janela esconde o app perto do relógio; os jogos continuam.': 'Closing the window hides the app near the clock; the games keep going.',
  'Iniciar escondido na bandeja': 'Start hidden in the tray',
  'O app abre direto na bandeja, sem mostrar a janela.': 'The app opens straight to the tray, without showing the window.',
  'Abrir junto com o Windows': 'Open with Windows',
  'Só na versão instalada.': 'Installed version only.',
  'O Grindeck se atualiza sozinho.': 'Grindeck updates itself.',
  'Procurar atualização': 'Check for updates',
  'Ele procura ao abrir e a cada 4 horas, baixa em segundo plano e instala quando você clicar em "Atualizar" (ou ao sair). Suas contas e logins continuam.': 'It checks when opening and every 4 hours, downloads in the background and installs when you click "Update" (or on exit). Your accounts and logins stay.',
  'Contas e logins guardados neste PC.': 'Accounts and logins stored on this PC.',
  'Abrir pasta dados': 'Open data folder',
  'Salva uma cópia da pasta dados (com os logins) onde você escolher': 'Saves a copy of the data folder (with the logins) where you choose',
  '⬆ Exportar dados': '⬆ Export data',
  'Escolha uma pasta dados para usar no lugar desta': 'Choose a data folder to use instead of this one',
  '⬇ Importar dados': '⬇ Import data',
  '↻ Reiniciar': '↻ Restart',
  'Os dados ficam nesta pasta deste PC. Use Exportar/Importar para levar a outro PC.': 'The data stays in this folder on this PC. Use Export/Import to take it to another PC.',
  'Extensões do Chrome': 'Chrome extensions',
  'Valem para todas as contas.': 'They apply to all accounts.',
  'Funcionam as que mexem na página do jogo (ex.: "/hunt for PokeIdle"); janelinhas de botão da barra não aparecem. Depois de instalar, recarregue os jogos.': 'Extensions that change the game page work (e.g. "/hunt for PokeIdle"); toolbar button popups do not show. After installing, reload the games.',
  'Cole o link da Chrome Web Store (chromewebstore.google.com/detail/...)': 'Paste the Chrome Web Store link (chromewebstore.google.com/detail/...)',
  'Extensão descompactada (pasta com manifest.json)': 'Unpacked extension (folder with manifest.json)',
  'Escolher pasta…': 'Choose folder…',
  'Nenhuma extensão instalada.': 'No extensions installed.',
  'Ainda não tem conta?': 'Don\'t have an account yet?',
  'Crie pelo link do criador do Grindeck e ajude o projeto.': 'Create one with the Grindeck creator\'s link and help the project.',
  'Se você ainda não joga algum destes jogos, crie a sua conta pelo link de indicação do criador do Grindeck. Não custa nada para você e ajuda a manter o app grátis. 💜 Já tem conta? Não precisa fazer nada: é só entrar normalmente.': 'If you don\'t play one of these games yet, create your account with the Grindeck creator\'s <b>referral link</b>. It costs you nothing and helps keep the app free. 💜<br><span class="muted">Already have an account? Nothing to do: just log in as usual.</span>',
  'Links de indicação': 'Referral links',
  '"Criar conta" abre uma conta nova do jogo aqui no Grindeck, já na página do link. "Copiar" é para abrir no navegador ou mandar para um amigo.': '"Create account" opens a new game account here in Grindeck, already on the link page. "Copy" is for opening in the browser or sending to a friend.',

  // Apoiar
  'Apoiar o Grindeck': 'Support Grindeck',
  'O Grindeck é grátis, sem anúncio e sem nada bloqueado, e vai continuar assim. Se ele te ajuda a farmar, uma doação ajuda a manter o projeto e a trazer novidades.': 'Grindeck is free, with no ads and nothing locked, and it will stay that way. If it helps you farm, a donation helps keep the project going and bring new features.',
  'Doar': 'Donate',
  'Qualquer valor': 'Any amount',
  'Abra o app do seu banco, escolha Pagar com PIX → Ler QR code e aponte para a tela.': 'Open your bank app, choose <b>Pay with PIX → Scan QR code</b> and point it at the screen. (PIX works with Brazilian banks.)',
  'Cartão': 'Card',
  'Crédito, débito ou saldo do Mercado Pago. Abre a página segura do Mercado Pago no seu navegador.': 'Credit, debit or Mercado Pago balance. Opens the secure Mercado Pago page in your browser.',
  '💳 Doar com cartão': '💳 Donate by card',
  'A doação não libera nada a mais: todo mundo tem o app completo. Obrigado! 💜': 'Donating unlocks nothing extra: everyone gets the full app. Thank you! 💜',
  'Outras formas de ajudar (grátis)': 'Other ways to help (free)',
  'Criar conta pelo link': 'Create an account with the link',
  'Ainda não joga algum jogo? Crie pelo link de indicação.': 'Not playing a game yet? Create it with the referral link.',
  'Estrela no GitHub': 'Star on GitHub',
  'Ajuda mais gente a encontrar o projeto.': 'Helps more people find the project.',
  'Contar para os amigos': 'Tell your friends',
  'Copia o link do Grindeck para mandar.': 'Copies the Grindeck link to send.',
  'Link copiado! É só colar para os amigos.': 'Link copied! Just paste it to your friends.',
  'Abrindo no seu navegador…': 'Opening in your browser…',
  'Não deu para abrir o link.': 'Could not open the link.',

  // Celular, segurança, sobre
  'Veja e controle as suas contas pelo app Grindeck Celular, na mesma rede Wi-Fi.': 'See and control your accounts with the Grindeck Celular app, on the same Wi-Fi network.',
  'PIN atual': 'Current PIN',
  'PIN novo': 'New PIN',
  'Salvar PIN': 'Save PIN',
  'O celular pede este PIN para parear. Quem confere é este PC. Depois de 5 erros, bloqueia por 5 minutos.': 'The phone asks for this PIN to pair. This PC checks it. After 5 mistakes, it locks for 5 minutes.',
  'Conectar um celular': 'Connect a phone',
  '📱 Conectar celular': '📱 Connect phone',
  'No celular: abra o app Grindeck Celular, toque em Escanear QR e digite o PIN.': '<b>On the phone:</b> open the Grindeck Celular app, tap <b>Scan QR</b> and type the PIN.',
  'Celulares conectados': 'Connected phones',
  'Cada conta só abre o site do jogo dela e as páginas de login (Google, Discord, Twitch, Kick e outras).': 'Each account only opens its game site and login pages (Google, Discord, Twitch, Kick and others).',
  'Sites liberados por você': 'Sites you allowed',
  'Quando uma conta tenta abrir outro site, aparece o aviso "Site bloqueado" com o botão "Permitir este site". O que você permitir aparece aqui.': 'When an account tries to open another site, a "Site blocked" notice shows with an "Allow this site" button. What you allow shows here.',
  'Sobre o Grindeck': 'About Grindeck',
  'Projeto independente da comunidade, grátis e de código aberto. Até a versão 0.6.4 se chamava MultiIdle.': 'Independent community project, free and open source. Until version 0.6.4 it was called MultiIdle.',
  '100% grátis': '100% free',
  'Sem assinatura, sem versão paga, sem anúncio e sem nada bloqueado. A doação pelo PIX ou cartão (aba Apoiar) é opcional e não libera nada a mais.': 'No subscription, no paid version, no ads and nothing locked. Donating by PIX or card (<b>Support</b> tab) is optional and unlocks nothing extra.',
  'Aviso importante': 'Important notice',
  'O Grindeck não tem ligação oficial com os jogos, nem com a Twitch ou a Kick. Os nomes pertencem aos seus donos.': 'Grindeck has <b>no official connection</b> with the games, nor with Twitch or Kick. The names belong to their owners.',
  'Cada jogo tem as suas regras (por exemplo, quantas contas cada pessoa pode ter). Na dúvida, confira as regras do jogo que você usa.': '<b>Each game has its own rules</b> (for example, how many accounts each person may have). When in doubt, check the rules of the game you play.',
  'Twitch e Kick também têm as suas regras. O farm de lives funciona como outras ferramentas parecidas que a comunidade já usa; mesmo assim, use seguindo as regras de cada plataforma.': '<b>Twitch and Kick also have their own rules.</b> Stream farming works like other similar tools the community already uses; even so, use it following each platform\'s rules.',
  'O uso é por sua conta e risco. O app é oferecido como está, sem garantia, e o autor não se responsabiliza por contas suspensas ou banidas, nem por perda de itens, pontos ou progresso.': 'Use it <b>at your own risk</b>. The app is provided as is, without warranty, and the author is not responsible for suspended or banned accounts, nor for loss of items, points or progress.',
  'Créditos': 'Credits',
  'Precificador de Pokémon (PokeIdle): feito pelo Briaoale (briaoale.github.io).': 'Pokémon pricer (PokeIdle): made by <b>Briaoale</b> (briaoale.github.io).',
  'Guia rápido': 'Quick guide',
  'Os passos básicos: jogos, contas, lives, Eco, Mini-HUD e celular.': 'The basic steps: games, accounts, streams, Eco, Mini-HUD and phone.',
  '👋 Ver o guia de novo': '👋 See the guide again',
  'Código aberto': 'Open source',
  'Licença MIT. Todo o código está em github.com/MarcosPauloLG/grindeck.': 'MIT license. All the code is at <b>github.com/MarcosPauloLG/grindeck</b>.',

  // Início
  'Tudo rodando': 'All running',
  'Bem-vindo ao Grindeck': 'Welcome to Grindeck',
  'Escolha um jogo em "Meus jogos" para abrir a primeira conta.': 'Pick a game in "My games" to open the first account.',
  'Contas': 'Accounts',
  'rodando agora': 'running now',
  'Twitch': 'Twitch',
  'Kick': 'Kick',
  'Eco automático': 'Auto eco',
  'Eco': 'Eco',
  'Rodando': 'Running',
  'Travou': 'Crashed',
  'Fechada (LITE)': 'Closed (LITE)',
  'Pausado (LITE)': 'Paused (LITE)',
  'Eco (LITE)': 'Eco (LITE)',
  'No celular': 'On the phone',
  'Entre no jogo para ver o resumo': 'Enter the game to see the summary',
  'Abrindo o jogo…': 'Opening the game…',
  'Lendo o jogo…': 'Reading the game…',
  'Ponha a conta em Eco para ver o relatório da sessão': 'Put the account in Eco to see the session report',
  'Comece uma caçada para ver o resumo': 'Start a hunt to see the summary',
  'Clique em Play no jogo para ver o resumo': 'Click Play in the game to see the summary',
  'Abra o Hunt Analyzer no jogo para ver o resumo': 'Open the Hunt Analyzer in the game to see the summary',
  'O Hunt Analyzer do Huntera precisa do Premium': 'Huntera\'s Hunt Analyzer needs Premium',
  'Faça o login: clique em "Ver jogo"': 'Log in: click "See game"',
  '⏸ Pausar': '⏸ Pause',
  '▶ Retomar': '▶ Resume',
  '🌿 Eco': '🌿 Eco',
  '👁 Mostrar jogo': '👁 Show game',
  'Nenhum evento ainda': 'No events yet',
  'sem uso medido': 'no usage measured',
  'Contas e Lives': 'Accounts and Streams',
  'Farming': 'Farming',
  'pontos hoje': 'points today',
  'Nenhuma live farmando agora.': 'No streams farming now.',
  'Farmar pontos': 'Farm points',
  'Assiste as lives das contas com lives ligadas e junta os pontos': 'Watches streams for accounts with streams on and collects the points',
  'Pegar baú sozinho': 'Grab chest automatically',
  'Clica no baú de pontos da Twitch quando ele aparece': 'Clicks the Twitch points chest when it shows up',
  'Lives em modo leve': 'Streams in light mode',
  'Assiste sem vídeo (mais leve que 160p); sempre ligado': 'Watches without video (lighter than 160p); always on',
  'Lives ao mesmo tempo': 'Streams at the same time',
  'Desligado: só 1 live por site em cada conta': 'Off: only 1 stream per site on each account',
  'Resgatar bônus do jogo': 'Redeem game bonus',
  'Troca os pontos pelo prêmio escolhido em cada conta': 'Trades the points for the chosen reward on each account',
  'Mostrar o jogo (sai do modo resumo)': 'Show the game (leaves summary mode)',
  '🎮 Ver jogo': '🎮 See game',
  'Eventos recentes': 'Recent events',
  'O jogo continua rodando; a tela quase não desenha. Atualiza a cada 5 s.': 'The game keeps running; the screen barely draws. Updates every 5 s.',
  'Resumo das contas': 'Accounts summary',
  'Monitor': 'Monitor',
  'você liga o que quiser': 'turn on what you want',
  'XP/h': 'XP/h',
  'Ouro/h': 'Gold/h',
  'Saldo/h': 'Balance/h',
  'Lucro/h': 'Profit/h',
  'Abates': 'Kills',
  'Abates/h': 'Kills/h',
  'Capturas': 'Catches',
  'Capturas/h': 'Catches/h',
  'Capturas por abate': 'Catches per kill',
  'Shinies pegos': 'Shinies caught',
  'Sessão': 'Session',
  'Ouro': 'Gold',
  'Gasto/h': 'Spent/h',
  'Saldo': 'Balance',

  // Guia
  'Pular guia': 'Skip guide',
  '← Voltar': '← Back',
  'Bem-vindo ao Grindeck!': 'Welcome to Grindeck!',
  'Aqui você deixa várias contas de jogos idle rodando lado a lado, cada uma com o seu login. Em 5 passos rápidos você já começa a farmar.': 'Here you keep many idle game accounts running side by side, each with its own login. In 5 quick steps you are already farming.',
  'Mostrar como': 'Show me how',
  'Próximo →': 'Next →',
  'Começar a usar': 'Start using it',
  'Escolha os seus jogos': 'Pick your games',
  'Na barra da esquerda, em Meus jogos, ficam PokeIdle, PokeAFK, Idle Pokemoon, Tibidle, Huntera e outros. Clique num jogo para abrir. Seu jogo não está na lista? Use + Adicionar jogo com o nome e o endereço do site.': 'In the left bar, under <b>My games</b>, you have PokeIdle, PokeAFK, Idle Pokemoon, Tibidle, Huntera and others. Click a game to open it. Your game is not listed? Use <b>+ Add game</b> with the site name and address.',
  'Adicione as suas contas': 'Add your accounts',
  'Clique em + Adicionar conta (ou Ctrl+N), escolha o jogo e faça o login dentro do painel. Cada conta tem o login separado, então dá para ter várias do mesmo jogo.': 'Click <b>+ Add account</b> (or Ctrl+N), choose the game and log in inside the panel. Each account has a separate login, so you can have several of the same game.',
  '+ Adicionar conta agora': '+ Add account now',
  'Farm de lives (Twitch e Kick)': 'Stream farming (Twitch and Kick)',
  'Com um jogo aberto, o botão Lives do topo assiste às lives daquele jogo para você, mudas, juntando pontos e bônus. Escolha os canais e deixe rodando.': 'With a game open, the top <b>Streams</b> button watches that game\'s streams for you, muted, collecting points and bonuses. Pick the channels and let it run.',
  'Modo Eco e Mini-HUD': 'Eco mode and Mini-HUD',
  'O Eco deixa a conta mais lenta para gastar pouco PC, mostrando um resumo com XP/h e lucro/h no lugar do jogo. O Mini-HUD é uma janelinha sempre por cima com o resumo de todas as contas.': '<b>Eco</b> slows the account down to use little PC, showing a summary with XP/h and profit/h instead of the game. The <b>Mini-HUD</b> is a small always-on-top window with the summary of all accounts.',
  '▣ Abrir o Mini-HUD': '▣ Open the Mini-HUD',
  'Acompanhe pelo celular': 'Follow on your phone',
  'Com o app Grindeck Celular, você vê as contas, a tela ao vivo e manda comandos pelo celular. Conecte em Configurações → Celular com um QR code e um PIN.': 'With the <b>Grindeck Celular</b> app, you see the accounts, the live screen and send commands from your phone. Connect in <b>Settings → Phone</b> with a QR code and a PIN.',
  'Faça o login': 'Log in',
  'Clique em Play no jogo': 'Click Play in the game',
  'Comece uma caçada': 'Start a hunt',
  'Ponha em Eco para ver os números': 'Put it in Eco to see the numbers',
  'Sem números ainda': 'No numbers yet',
  'Capt./abate': 'Catch/kill',
};
/* eslint-enable max-len */

// Textos com números ou nomes no meio.
const I18N_PADROES = [
  [/^(\d+) conta\(s\)$/, (m) => `${m[1]} account(s)`],
  [/^(\d+) conta\(s\) · (\d+) live\(s\) farmando(?: · (\d+) extensão\(ões\) ligada\(s\))?$/, (m) => `${m[1]} account(s) · ${m[2]} stream(s) farming${m[3] != null ? ` · ${m[3]} extension(s) on` : ''}`],
  [/^(\d+) conta\(s\) travada\(s\)$/, (m) => `${m[1]} account(s) crashed`],
  [/^Passo (\d+) de (\d+)$/, (m) => `Step ${m[1]} of ${m[2]}`],
  [/^Passo (\d+)$/, (m) => `Step ${m[1]}`],
  [/^(\d+) aviso\(s\) novo\(s\)$/, (m) => `${m[1]} new alert(s)`],
  [/^novo\(s\)$/, () => 'new'],
  [/^ligada\(s\)$/, () => 'on'],
  [/^live\(s\) · \+?(-?[\d.,]+) pts hoje$/, (m) => `stream(s) · +${m[1]} pts today`],
  [/^ao vivo · a cada (\d+) s$/, (m) => `live · every ${m[1]} s`],
  [/^de (\d+) núcleos$/, (m) => `of ${m[1]} cores`],
  [/^([\d.,]+%) de ([\d.,]+ [GM]B)$/, (m) => `${m[1]} of ${m[2]}`],
  [/^Versão (\S+) \(atualização automática só na versão instalada\)$/, (m) => `Version ${m[1]} (automatic updates only in the installed version)`],
  [/^Versão (\S+)$/, (m) => `Version ${m[1]}`],
  [/^(.+) — (.+) \(clique duplo para renomear\)$/, (m) => `${m[1]} — ${m[2]} (double-click to rename)`],
  [/^Abrir (.+) \(cria a primeira conta\)$/, (m) => `Open ${m[1]} (creates the first account)`],
  [/^Abrir (Conta .+)$/, (m) => `Open ${m[1]}`],
  [/^(.+) · modo Eco$/, (m) => `${m[1]} · Eco mode`],
  [/^Não foi possível abrir a página \((.+)\)\.$/, (m) => `Could not open the page (${m[1]}).`],
  [/^sessão (.+)$/, (m) => `session ${m[1]}`],
  [/^(\d+) travada\(s\) · (\d+) rodando$/, (m) => `${m[1]} crashed · ${m[2]} running`],
  [/^(\d+) de (\d+) rodando$/, (m) => `${m[1]} of ${m[2]} running`],
];

let i18nLang = 'pt';
const I18N_DIC = () => (i18nLang === 'es' ? { d: I18N_ES, p: I18N_PADROES_ES } : { d: I18N_EN, p: I18N_PADROES });
const i18nTexto = new Map(); // nó de texto -> original
const i18nAttr = new Map(); // elemento -> { attr: original }
const i18nRico = new Map(); // elemento -> innerHTML original
const I18N_ATTRS = ['title', 'placeholder', 'aria-label'];
const I18N_INLINE = new Set(['B', 'I', 'SPAN', 'SMALL', 'STRONG', 'EM', 'KBD', 'CODE', 'BR']);
const i18nNorm = (t) => t.replace(/\s+/g, ' ').trim();

// Traduz um texto (null se não souber).
function t(pt) {
  if (i18nLang === 'pt' || pt == null) return pt;
  const k = i18nNorm(String(pt));
  if (!k) return pt;
  const en = i18nAchar(k);
  return en == null ? pt : en;
}
function i18nAchar(k) {
  if (i18nLang === 'pt') return null;
  const { d, p } = I18N_DIC();
  if (Object.prototype.hasOwnProperty.call(d, k)) return d[k];
  for (const [re, fn] of p) { const m = k.match(re); if (m) return fn(m); }
  return null;
}

// Texto da frase com <br> virando espaço (igual às chaves do dicionário).
function i18nTextoFrase(el) {
  return i18nNorm([...el.childNodes].map((n) => (n.nodeName === 'BR' ? ' ' : n.textContent)).join(''));
}

// Frase quebrada por <b>/<span>: traduz o elemento inteiro (o valor pode ter HTML do dicionário).
function i18nEhFrase(el) {
  const fs = [...el.childNodes];
  if (fs.length < 2 || !fs.some((n) => n.nodeType === 3 && /[A-Za-zÀ-ú]{2}/.test(n.textContent))) return false;
  return fs.every((n) => n.nodeType === 3 || (n.nodeType === 1 && I18N_INLINE.has(n.tagName) && !n.id && [...n.childNodes].every((m) => m.nodeType === 3)));
}

function i18nNo(n) {
  const orig = i18nTexto.has(n) ? i18nTexto.get(n) : n.textContent;
  // Se o código trocou o texto depois de traduzido, o novo vira o original.
  const atual = n.textContent;
  const base = i18nTexto.has(n) && atual !== t(orig) ? atual : orig;
  const k = i18nNorm(base);
  if (!k || !/[A-Za-zÀ-ú]/.test(k)) return;
  const en = i18nAchar(k);
  if (en == null) { i18nTexto.delete(n); return; }
  i18nTexto.set(n, base);
  // Com espaços duplos no meio, a chave (normalizada) não aparece igual no texto: troca tudo, mantendo as pontas.
  const novo = base.includes(k) ? base.replace(k, en) : base.match(/^\s*/)[0] + en + base.match(/\s*$/)[0];
  if (n.textContent !== novo) n.textContent = novo;
}

function i18nEl(el) {
  if (el.nodeType !== 1 || el.tagName === 'SCRIPT' || el.tagName === 'STYLE' || el.tagName === 'WEBVIEW' || el.closest('[data-sem-traducao]')) return;
  for (const a of I18N_ATTRS) {
    const v = el.getAttribute(a);
    if (!v) continue;
    const salvo = i18nAttr.get(el) || {};
    const base = salvo[a] != null && v === i18nAchar(i18nNorm(salvo[a])) ? salvo[a] : v;
    const en = i18nAchar(i18nNorm(base));
    if (en != null) { salvo[a] = base; i18nAttr.set(el, salvo); if (v !== en) el.setAttribute(a, en); }
  }
  if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') return;
  if (i18nRico.has(el)) return; // já traduzido inteiro
  if (i18nEhFrase(el)) {
    const en = i18nAchar(i18nTextoFrase(el));
    if (en != null) { i18nRico.set(el, el.innerHTML); el.innerHTML = en; return; }
  }
  for (const n of [...el.childNodes]) {
    if (n.nodeType === 3) i18nNo(n);
    else if (n.nodeType === 1) i18nEl(n);
  }
}

function i18nRestaurar() {
  for (const [el, html] of i18nRico) if (el.isConnected) el.innerHTML = html;
  i18nRico.clear();
  for (const [n, orig] of i18nTexto) if (n.isConnected) n.textContent = orig;
  i18nTexto.clear();
  for (const [el, at] of i18nAttr) if (el.isConnected) for (const [a, v] of Object.entries(at)) el.setAttribute(a, v);
  i18nAttr.clear();
}

let i18nObs = null;
let i18nFila = new Set();
let i18nAgendado = false;
function i18nProcessar() {
  i18nAgendado = false;
  if (i18nLang === 'pt') { i18nFila.clear(); return; }
  const fila = [...i18nFila];
  i18nFila = new Set();
  i18nObs.disconnect();
  try {
    for (const x of fila) {
      if (!x.isConnected) continue;
      // Um elemento traduzido inteiro que o código reescreveu: volta a ser "não traduzido".
      if (x.nodeType === 1 && i18nRico.has(x) && x.innerHTML !== i18nAchar(i18nTextoFrase(x))) i18nRico.delete(x);
      if (x.nodeType === 3) { const p = x.parentElement; if (p && i18nRico.has(p)) continue; i18nNo(x); } else i18nEl(x);
    }
  } finally { i18nObservar(); }
}
function i18nObservar() {
  i18nObs.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: I18N_ATTRS });
}
function i18nIniciarObs() {
  i18nObs = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') { for (const n of m.addedNodes) i18nFila.add(n); if (m.target.nodeType === 1 && i18nRico.has(m.target)) i18nFila.add(m.target); } else if (m.type === 'characterData') i18nFila.add(m.target);
      else i18nFila.add(m.target);
    }
    if (!i18nAgendado && i18nFila.size) { i18nAgendado = true; requestAnimationFrame(i18nProcessar); setTimeout(() => { if (i18nAgendado) i18nProcessar(); }, 120); }
  });
}

function i18nAplicar(lang) {
  if (!i18nObs) i18nIniciarObs();
  i18nObs.disconnect();
  i18nRestaurar(); // sempre volta ao português antes de trocar
  i18nLang = ['en', 'es'].includes(lang) ? lang : 'pt';
  document.documentElement.lang = i18nLang === 'pt' ? 'pt-BR' : i18nLang;
  if (i18nLang !== 'pt') { i18nEl(document.body); i18nObservar(); }
  const sel = document.getElementById('idioma-select');
  if (sel && sel.value !== i18nLang) sel.value = i18nLang;
  if (api && api.idioma) api.idioma(i18nLang);
}

function initI18n() {
  const sel = document.getElementById('idioma-select');
  if (sel) {
    sel.addEventListener('change', () => {
      cfg.settings = { ...cfg.settings, idioma: sel.value };
      save();
      i18nAplicar(sel.value);
    });
  }
  // Espera a configuração carregar.
  const esperar = setInterval(() => {
    if (typeof cfg === 'undefined' || !cfg || !cfg.settings) return;
    clearInterval(esperar);
    i18nAplicar(cfg.settings.idioma || 'pt');
  }, 100);
}

initI18n();
