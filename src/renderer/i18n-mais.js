'use strict';

/* global I18N_EN, I18N_ES, I18N_PADROES, I18N_PADROES_ES */

// ---------------------------------------------------------------------------
// 2ª etapa da tradução: janelas de Lives, Caçadas, Precificador, RMT, Compra
// automática, objetivos, avisos, menus, Extensões e mensagens do app.
// Cada linha: [português, inglês, espanhol]. Entra nos dicionários de i18n.js.
// ---------------------------------------------------------------------------

/* eslint-disable max-len */
const I18N_MAIS = [
  // Lives
  ['Abre cada live que esta conta está assistindo agora, com o login dela, para você clicar em Seguir', 'Opens each stream this account is watching now, with its login, so you can click Follow', 'Abre cada directo que esta cuenta está viendo ahora, con su sesión, para que hagas clic en Seguir'],
  ['Confere agora quem está ao vivo, coleta baús e tenta resgatar', 'Checks now who is live, collects chests and tries to redeem', 'Comprueba ahora quién está en vivo, recoge cofres e intenta canjear'],
  ['Um canal por linha, do mais importante para o menos. O Grindeck abre os primeiros que estiverem ao vivo; quando uma live acaba, abre o próximo da lista.', 'One channel per line, from most to least important. Grindeck opens the first ones that are live; when a stream ends, it opens the next one on the list.', 'Un canal por línea, del más importante al menos. Grindeck abre los primeros que estén en vivo; cuando un directo termina, abre el siguiente de la lista.'],
  ['Resgatar pela prioridade (resgata o 1º até ter 24h; enquanto ele desce de 24h para 12h, resgata o 2º até 12h; com o 2º em 12h, vai o 3º até 12h. Quando o 1º cai abaixo de 12h, volta para ele. Bônus com menos de 1h passa na frente, para nenhum desligar. Tudo cheio: continua no 1º. No PokeIdle e no PokeAFK usa as horas do próprio jogo)', 'Redeem by priority <span class="muted">(redeems the 1st until it has 24h; while it drops from 24h to 12h, redeems the 2nd up to 12h; with the 2nd at 12h, the 3rd goes up to 12h. When the 1st drops below 12h, it goes back to it. A bonus with less than 1h jumps ahead, so none turns off. All full: stays on the 1st. In PokeIdle and PokeAFK it uses the game\'s own hours)</span>', 'Canjear por prioridad <span class="muted">(canjea el 1º hasta tener 24h; mientras baja de 24h a 12h, canjea el 2º hasta 12h; con el 2º en 12h, va el 3º hasta 12h. Cuando el 1º baja de 12h, vuelve a él. Un bono con menos de 1h pasa adelante, para que ninguno se apague. Todo lleno: sigue en el 1º. En PokeIdle y PokeAFK usa las horas del propio juego)</span>'],
  ['Twitch e Kick dão o mesmo bônus no jogo (soma as horas dos dois juntas; ex.: PokeAFK. Desmarcado: cada site tem as suas horas; ex.: PokeIdle)', 'Twitch and Kick give the same in-game bonus <span class="muted">(adds the hours of both together; e.g. PokeAFK. Unchecked: each site has its own hours; e.g. PokeIdle)</span>', 'Twitch y Kick dan el mismo bono en el juego <span class="muted">(suma las horas de los dos juntas; ej.: PokeAFK. Desmarcado: cada sitio tiene sus horas; ej.: PokeIdle)</span>'],
  ['As horas de cada conta aparecem em "Mostrar lives" da conta.', 'Each account\'s hours show in the account\'s "Show streams".', 'Las horas de cada cuenta aparecen en "Mostrar directos" de la cuenta.'],
  ['Quantas lives da Twitch abrir', 'How many Twitch streams to open', 'Cuántos directos de Twitch abrir'],
  ['Quantas lives da Kick abrir', 'How many Kick streams to open', 'Cuántos directos de Kick abrir'],
  ['Coletar o baú de bônus da Twitch sozinho', 'Collect the Twitch bonus chest automatically', 'Recoger el cofre de bono de Twitch solo'],
  ['Bônus de 1h a resgatar com os pontos do canal na Twitch. ★ = XP (o preferido).', '1h bonus to redeem with channel points on Twitch. ★ = XP (the preferred one).', 'Bono de 1h a canjear con los puntos del canal en Twitch. ★ = XP (el preferido).'],
  ['Bônus de 1h a resgatar com os pontos do canal na Kick. ★ = XP (o preferido).', '1h bonus to redeem with channel points on Kick. ★ = XP (the preferred one).', 'Bono de 1h a canjear con los puntos del canal en Kick. ★ = XP (el preferido).'],
  ['De qual conta usar o login da Twitch e da Kick. Quem usa o mesmo e-mail em vários jogos entra uma vez só.', 'Which account\'s Twitch and Kick login to use. If you use the same e-mail in several games, you log in only once.', 'De qué cuenta usar la sesión de Twitch y Kick. Si usas el mismo correo en varios juegos, entras una sola vez.'],
  ['A conta da Twitch/Kick usada é a que você entrar em "Mostrar lives" de cada conta, e ela precisa estar vinculada à conta do jogo. O dono do canal não ganha pontos no próprio canal.', 'The Twitch/Kick account used is the one you log in to in each account\'s "Show streams", and it must be linked to the game account. The channel owner does not earn points on their own channel.', 'La cuenta de Twitch/Kick usada es la que inicies en "Mostrar directos" de cada cuenta, y debe estar vinculada a la cuenta del juego. El dueño del canal no gana puntos en su propio canal.'],
  ['— nenhum —', '— none —', '— ninguno —'],
  ['nome do prêmio; vários: A | B', 'reward name; several: A | B', 'nombre del premio; varios: A | B'],
  ['Próprio (desta conta)', 'Own (this account)', 'Propio (de esta cuenta)'],
  ['Mostrar lives', 'Show streams', 'Mostrar directos'],
  ['Mostrar lives desta conta', 'Show this account\'s streams', 'Mostrar directos de esta cuenta'],
  ['Lives e bônus', 'Streams and bonuses', 'Directos y bonos'],
  ['📺 Lives e bônus', '📺 Streams and bonuses', '📺 Directos y bonos'],
  ['Coletar o baú de bônus da Twitch e o baú diário da Kick sozinho', 'Collect the Twitch bonus chest and the Kick daily chest automatically', 'Recoger solo el cofre de bono de Twitch y el cofre diario de Kick'],
  ['Clica no baú de pontos da Twitch quando ele aparece e resgata o baú diário da Kick', 'Clicks the Twitch points chest when it shows up and claims the Kick daily chest', 'Hace clic en el cofre de puntos de Twitch cuando aparece y canjea el cofre diario de Kick'],
  ['📺 Lives assistidas agora', '📺 Streams watched now', '📺 Directos que ve ahora'],
  ['Nenhum canal da lista está ao vivo agora.', 'No channel on the list is live now.', 'Ningún canal de la lista está en vivo ahora.'],
  ['sem login', 'not logged in', 'sin sesión'],
  ['Bônus de live', 'Stream bonus', 'Bono de directo'],
  ['Seus bônus guardados', 'Your saved bonuses', 'Tus bonos guardados'],
  ['Bônus Twitch', 'Twitch bonus', 'Bono Twitch'],

  // Caçadas e Precificador
  ['Baixar de novo os dados do jogo e reler a conta', 'Download the game data again and re-read the account', 'Descargar de nuevo los datos del juego y releer la cuenta'],
  ['PokeIdle · Precificador de Pokémon (briaoale.github.io)', 'PokeIdle · Pokémon pricer (briaoale.github.io)', 'PokeIdle · Tasador de Pokémon (briaoale.github.io)'],
  ['Precificar', 'Price', 'Tasar'],
  ['No jogo, abra a ficha do Pokémon e clique em "Copiar p/ ChatGPT"; depois clique aqui', 'In the game, open the Pokémon sheet and click "Copiar p/ ChatGPT"; then click here', 'En el juego, abre la ficha del Pokémon y haz clic en "Copiar p/ ChatGPT"; después haz clic aquí'],
  ['📋 Precificar o que copiei', '📋 Price what I copied', '📋 Tasar lo que copié'],
  ['Voltar para a página inicial do precificador', 'Go back to the pricer home page', 'Volver a la página inicial del tasador'],
  ['↺ Início', '↺ Home', '↺ Inicio'],
  ['No jogo, abra a ficha do Pokémon, clique em "Copiar p/ ChatGPT" e depois em "Precificar o que copiei". Também dá para colar a ficha direto na página abaixo.', 'In the game, open the Pokémon sheet, click "Copiar p/ ChatGPT" and then "Price what I copied". You can also paste the sheet straight into the page below.', 'En el juego, abre la ficha del Pokémon, haz clic en "Copiar p/ ChatGPT" y después en "Tasar lo que copié". También puedes pegar la ficha directo en la página de abajo.'],
  ['Caçadas boas para o meu nível…', 'Good hunts for my level…', 'Buenas cacerías para mi nivel…'],

  // RMT
  ['💰 Dinheiro real (RMT)', '💰 Real money (RMT)', '💰 Dinero real (RMT)'],
  ['Pokemoon · atualiza sozinho', 'Pokemoon · updates by itself', 'Pokemoon · se actualiza solo'],
  ['Saldo por hora ×', 'Balance per hour ×', 'Saldo por hora ×'],
  ['Saldo por hora', 'Balance per hour', 'Saldo por hora'],
  ['por', 'per', 'por'],
  ['1 de ouro', '1 gold', '1 de oro'],
  ['1 mil de ouro', '1 thousand gold', '1 mil de oro'],
  ['1 milhão de ouro', '1 million gold', '1 millón de oro'],
  ['R$/mês', 'R$/month', 'R$/mes'],
  ['entre no jogo (Jogar)', 'enter the game (Play)', 'entra al juego (Jugar)'],

  // Compra automática
  ['Compra automática', 'Auto purchase', 'Compra automática'],
  ['Quando a conta tiver menos que o mínimo, compra na loja do PokeIdle até chegar no alvo (até 9.999 por vez, uma vez por minuto). Funciona com o jogo aberto, em Normal ou Eco.', 'When the account has less than the minimum, it buys at the PokeIdle shop until it reaches the target (up to 9,999 at a time, once a minute). Works with the game open, in Normal or Eco.', 'Cuando la cuenta tenga menos del mínimo, compra en la tienda de PokeIdle hasta llegar al objetivo (hasta 9.999 por vez, una vez por minuto). Funciona con el juego abierto, en Normal o Eco.'],
  ['Ligar a compra automática nesta conta', 'Turn on auto purchase on this account', 'Activar la compra automática en esta cuenta'],
  ['Item', 'Item', 'Objeto'],
  ['Comprar quando tiver menos de', 'Buy when it has less than', 'Comprar cuando tenga menos de'],
  ['Até ter', 'Up to', 'Hasta tener'],
  ['Comprar Potion primeiro (quando o ouro não der para tudo)', 'Buy Potion first <span class="muted">(when gold is not enough for everything)</span>', 'Comprar Potion primero <span class="muted">(cuando el oro no alcance para todo)</span>'],
  ['Não gastar se o ouro ficar abaixo de', 'Don\'t spend if gold drops below', 'No gastar si el oro queda por debajo de'],
  ['Salva estas opções em todas as contas do PokeIdle', 'Saves these options on all PokeIdle accounts', 'Guarda estas opciones en todas las cuentas de PokeIdle'],
  ['Usar em todas do PokeIdle', 'Use on all PokeIdle accounts', 'Usar en todas las de PokeIdle'],
  ['Desligada nesta conta.', 'Off on this account.', 'Desactivada en esta cuenta.'],
  ['Compra automática (Pokébola, Potion, Revive)…', 'Auto purchase (Poké Ball, Potion, Revive)…', 'Compra automática (Poké Ball, Potion, Revive)…'],

  // Início (números dos jogos)
  ['XP Poké/h', 'Poké XP/h', 'XP Poké/h'],
  ['XP do treinador', 'Trainer XP', 'XP del entrenador'],
  ['XP do Pokémon', 'Pokémon XP', 'XP del Pokémon'],
  ['XP Poké', 'Poké XP', 'XP Poké'],
  ['Shinies vistos', 'Shinies seen', 'Shinies vistos'],
  ['Drops raros', 'Rare drops', 'Drops raros'],
  ['Caçando', 'Hunting', 'Cazando'],
  ['Pausada', 'Paused', 'Pausada'],
  ['EXP/h', 'EXP/h', 'EXP/h'],
  ['Ouro', 'Gold', 'Oro'],
  ['₽ saldo', '₽ balance', '₽ saldo'],
  ['₽/h', '₽/h', '₽/h'],

  // Extensões (página)
  ['Cada conta do Grindeck é um navegador separado, com o login dela. Uma extensão instalada aqui entra dentro desses navegadores, igual no Chrome, e você escolhe se ela fica ligada em todas as contas ou só em algumas.', 'Each Grindeck account is a separate browser, with its own login. An extension installed here goes inside those browsers, just like in Chrome, and you choose whether it stays on in all accounts or only in some.', 'Cada cuenta de Grindeck es un navegador aparte, con su sesión. Una extensión instalada aquí entra en esos navegadores, igual que en Chrome, y eliges si queda activada en todas las cuentas o solo en algunas.'],
  ['1. Instale a extensão', '1. Install the extension', '1. Instala la extensión'],
  ['Pelo link da Chrome Web Store ou por uma pasta, logo abaixo.', 'With the Chrome Web Store link or a folder, right below.', 'Con el enlace de la Chrome Web Store o una carpeta, justo abajo.'],
  ['2. Escolha as contas', '2. Choose the accounts', '2. Elige las cuentas'],
  ['A chave liga em todas. Clique nas contas para deixar só em algumas.', 'The switch turns it on in all. Click the accounts to keep it only in some.', 'El interruptor la activa en todas. Haz clic en las cuentas para dejarla solo en algunas.'],
  ['3. Recarregue o jogo', '3. Reload the game', '3. Recarga el juego'],
  ['A extensão começa a valer quando a página da conta recarrega.', 'The extension starts working when the account page reloads.', 'La extensión empieza a funcionar cuando la página de la cuenta se recarga.'],
  ['Funcionam as que mexem na página (scripts, bloqueio de anúncio, tema escuro). O botão da barra do Chrome (janelinha) não aparece. Uma extensão consegue ler as páginas das contas: instale só de quem você confia.', 'Extensions that change the page work (scripts, ad blocking, dark theme). The Chrome toolbar button (popup) does not show. An extension can read the account pages: only install from people you trust.', 'Funcionan las que cambian la página (scripts, bloqueo de anuncios, tema oscuro). El botón de la barra de Chrome (ventanita) no aparece. Una extensión puede leer las páginas de las cuentas: instala solo de quien confíes.'],
  ['Instaladas', 'Installed', 'Instaladas'],
  ['Nenhuma extensão instalada ainda.', 'No extensions installed yet.', 'Aún no hay extensiones instaladas.'],
  ['Adicionar extensão', 'Add extension', 'Añadir extensión'],
  ['Outra extensão', 'Another extension', 'Otra extensión'],
  ['pelo link ou por uma pasta', 'by link or folder', 'por enlace o carpeta'],
  ['Link da Chrome Web Store', 'Chrome Web Store link', 'Enlace de la Chrome Web Store'],
  ['Clique numa conta para ligar ou desligar só nela.', 'Click an account to turn it on or off only there.', 'Haz clic en una cuenta para activarla o desactivarla solo en ella.'],
  ['Extensão removida.', 'Extension removed.', 'Extensión quitada.'],
  ['Cole o link da extensão na Chrome Web Store.', 'Paste the extension link from the Chrome Web Store.', 'Pega el enlace de la extensión en la Chrome Web Store.'],
  ['Nenhuma conta aberta.', 'No accounts open.', 'Ninguna cuenta abierta.'],

  // Grade, painéis e menus
  ['Clique para ir até o painel. Clique duplo para maximizar. Botão direito para mais opções.', 'Click to go to the panel. Double-click to maximize. Right-click for more options.', 'Haz clic para ir al panel. Doble clic para maximizar. Clic derecho para más opciones.'],
  ['+ Outra conta deste jogo', '+ Another account of this game', '+ Otra cuenta de este juego'],
  ['Renomear ou mudar a cor…', 'Rename or change color…', 'Renombrar o cambiar el color…'],
  ['Abrir outra conta deste jogo', 'Open another account of this game', 'Abrir otra cuenta de este juego'],
  ['Abrir ferramentas do desenvolvedor (F12)', 'Open developer tools (F12)', 'Abrir herramientas de desarrollador (F12)'],
  ['Sair da conta (apagar login deste painel)…', 'Log out (erase this panel\'s login)…', 'Cerrar sesión (borrar la sesión de este panel)…'],
  ['Remover conta…', 'Remove account…', 'Quitar cuenta…'],
  ['Remover conta', 'Remove account', 'Quitar cuenta'],
  ['Editar jogo…', 'Edit game…', 'Editar juego…'],
  ['Remover jogo…', 'Remove game…', 'Quitar juego…'],
  ['Mudar o link de votação…', 'Change the voting link…', 'Cambiar el enlace de votación…'],
  ['Editar conta', 'Edit account', 'Editar cuenta'],
  ['O login salvo desta conta continua o mesmo.', 'This account\'s saved login stays the same.', 'La sesión guardada de esta cuenta sigue igual.'],
  ['Editar jogo', 'Edit game', 'Editar juego'],
  ['Ver jogo', 'See game', 'Ver juego'],
  ['Voltar para a grade', 'Back to the grid', 'Volver a la cuadrícula'],
  ['Modo de CPU: Normal → Eco → Pausado', 'CPU mode: Normal → Eco → Paused', 'Modo de CPU: Normal → Eco → Pausado'],
  ['O jogo está congelado e quase não usa CPU. Ao retomar, ele continua de onde parou.', 'The game is frozen and barely uses CPU. When resumed, it continues where it stopped.', 'El juego está congelado y casi no usa CPU. Al reanudar, sigue donde se quedó.'],
  ['A página parou de responder ou ficou sem memória.', 'The page stopped responding or ran out of memory.', 'La página dejó de responder o se quedó sin memoria.'],
  ['📱 Aberta no celular', '📱 Open on the phone', '📱 Abierta en el móvil'],
  ['Esta conta está sendo usada pelo celular agora. Ela volta para cá sozinha quando fechar lá.', 'This account is being used by the phone now. It comes back here by itself when closed there.', 'Esta cuenta se está usando desde el móvil ahora. Vuelve aquí sola cuando se cierre allá.'],
  ['Trazer de volta', 'Bring back', 'Traer de vuelta'],
  ['Tudo está mutado. Use o botão de som no topo.', 'Everything is muted. Use the sound button at the top.', 'Todo está silenciado. Usa el botón de sonido de arriba.'],
  ['Tudo está mutado (botão no topo)', 'Everything is muted (button at the top)', 'Todo está silenciado (botón de arriba)'],
  ['Abra uma conta e faça o login dentro do painel. Cada painel tem login próprio.', 'Open an account and log in inside the panel. Each panel has its own login.', 'Abre una cuenta e inicia sesión dentro del panel. Cada panel tiene su propia sesión.'],
  ['Cadastre um jogo primeiro em "+ Adicionar jogo".', 'Register a game first in "+ Add game".', 'Registra un juego primero en "+ Añadir juego".'],
  ['Colocar de volta', 'Put back', 'Volver a poner'],
  ['O jogo desta conta não está mais cadastrado.', 'This account\'s game is no longer registered.', 'El juego de esta cuenta ya no está registrado.'],
  ['Apaga o login e os dados desta conta. Não dá para voltar.', 'Erases this account\'s login and data. It cannot be undone.', 'Borra la sesión y los datos de esta cuenta. No se puede deshacer.'],
  ['Conta salva', 'Account saved', 'Cuenta guardada'],
  ['O novo endereço vale para o botão "início" das contas deste jogo. Os logins continuam salvos.', 'The new address applies to the "home" button of this game\'s accounts. The logins stay saved.', 'La nueva dirección vale para el botón "inicio" de las cuentas de este juego. Las sesiones siguen guardadas.'],
  ['Digite um endereço válido, como https://exemplo.com', 'Type a valid address, like https://example.com', 'Escribe una dirección válida, como https://ejemplo.com'],
  ['Nenhum jogo cadastrado.', 'No games registered.', 'Ningún juego registrado.'],
  ['O jogo sai do catálogo. Dá para cadastrar de novo quando quiser.', 'The game leaves the catalog. You can register it again whenever you want.', 'El juego sale del catálogo. Puedes registrarlo de nuevo cuando quieras.'],
  ['Apagar também os logins salvos dessas contas', 'Also erase these accounts\' saved logins', 'Borrar también las sesiones guardadas de esas cuentas'],
  ['Todos os jogos padrão já estão no catálogo.', 'All default games are already in the catalog.', 'Todos los juegos predeterminados ya están en el catálogo.'],
  ['O painel desta conta é fechado. Ela fica em "Contas salvas" (no "+ Adicionar conta") para colocar de volta com o mesmo login.', 'This account\'s panel is closed. It stays in "Saved accounts" (in "+ Add account") to be put back with the same login.', 'El panel de esta cuenta se cierra. Queda en "Cuentas guardadas" (en "+ Añadir cuenta") para volver a ponerla con la misma sesión.'],
  ['Apagar de vez o login e os dados desta conta (não dá para voltar)', 'Permanently erase this account\'s login and data (cannot be undone)', 'Borrar para siempre la sesión y los datos de esta cuenta (no se puede deshacer)'],
  ['Apaga cookies, armazenamento e cache deste painel. Você vai precisar fazer login de novo. Os outros painéis não são afetados.', 'Erases this panel\'s cookies, storage and cache. You will need to log in again. Other panels are not affected.', 'Borra las cookies, el almacenamiento y la caché de este panel. Tendrás que iniciar sesión de nuevo. Los otros paneles no se ven afectados.'],
  ['Dados do painel apagados.', 'Panel data erased.', 'Datos del panel borrados.'],
  ['Abrir a barra lateral', 'Open the sidebar', 'Abrir la barra lateral'],
  ['Votar dentro do app', 'Vote inside the app', 'Votar dentro de la app'],
  ['Abrir a votação', 'Open the voting page', 'Abrir la votación'],

  // Atualização, dados, LITE
  ['Tudo fica nesta pasta. Para levar a outro PC: clique em Exportar dados, leve a pasta salva e, no outro PC, clique em Importar dados e depois em Reiniciar. Atenção: essa pasta dá acesso às suas contas; trate-a como uma senha.', 'Everything stays in this folder. To take it to another PC: click Export data, take the saved folder and, on the other PC, click Import data and then Restart. Warning: this folder gives access to your accounts; treat it like a password.', 'Todo queda en esta carpeta. Para llevarlo a otro PC: haz clic en Exportar datos, lleva la carpeta guardada y, en el otro PC, haz clic en Importar datos y luego en Reiniciar. Atención: esta carpeta da acceso a tus cuentas; trátala como una contraseña.'],
  ['Baixando a nova versão em segundo plano', 'Downloading the new version in the background', 'Descargando la nueva versión en segundo plano'],
  ['Fecha, instala a nova versão e abre de novo (contas e logins continuam)', 'Closes, installs the new version and opens again (accounts and logins stay)', 'Cierra, instala la nueva versión y abre de nuevo (cuentas y sesiones se mantienen)'],
  ['O app fecha, instala a nova versão e abre de novo sozinho. Suas contas e logins continuam.', 'The app closes, installs the new version and opens again by itself. Your accounts and logins stay.', 'La app se cierra, instala la nueva versión y abre de nuevo sola. Tus cuentas y sesiones se mantienen.'],
  ['A imagem aparece atrás das contas, escurecida na cor do tema.', 'The image shows behind the accounts, darkened in the theme color.', 'La imagen aparece detrás de las cuentas, oscurecida con el color del tema.'],
  ['A imagem fica nos espaços entre as contas e atrás das barras.', 'The image stays in the gaps between accounts and behind the bars.', 'La imagen queda en los espacios entre las cuentas y detrás de las barras.'],
  ['O Modo LITE já está valendo. Reiniciando, ele também desliga a aceleração de vídeo, que é o que mais economiza RAM (cerca de 400 MB). Os logins continuam salvos.', 'LITE mode is already on. On restart, it also turns off video acceleration, which saves the most RAM (about 400 MB). The logins stay saved.', 'El modo LITE ya está activo. Al reiniciar, también desactiva la aceleración de video, que es lo que más RAM ahorra (unos 400 MB). Las sesiones siguen guardadas.'],
  ['Reiniciando, a aceleração de vídeo volta a ligar. Os logins continuam salvos.', 'On restart, video acceleration turns back on. The logins stay saved.', 'Al reiniciar, la aceleración de video vuelve a activarse. Las sesiones siguen guardadas.'],
  ['A mudança na aceleração de hardware só vale depois de reiniciar. Os logins continuam salvos.', 'The hardware acceleration change only applies after restarting. The logins stay saved.', 'El cambio en la aceleración por hardware solo vale después de reiniciar. Las sesiones siguen guardadas.'],
  ['Modo eco em todas', 'Eco mode on all', 'Modo eco en todas'],
  ['Voltar todas ao normal', 'All back to normal', 'Todas a normal'],
  ['Pausar todas', 'Pause all', 'Pausar todas'],
  ['Recarregar todas', 'Reload all', 'Recargar todas'],
  ['A internet caiu. Os jogos podem parar até voltar.', 'The internet is down. The games may stop until it comes back.', 'Se cayó internet. Los juegos pueden detenerse hasta que vuelva.'],
  ['A memória já estava enxuta.', 'Memory was already lean.', 'La memoria ya estaba ajustada.'],
  ['Não foi possível liberar a RAM agora.', 'Could not free RAM now.', 'No se pudo liberar la RAM ahora.'],
  ['Contas que mais gastam', 'Accounts using the most', 'Cuentas que más gastan'],
  ['Ir para esta conta', 'Go to this account', 'Ir a esta cuenta'],
  ['Conexão fechada.', 'Connection closed.', 'Conexión cerrada.'],
  ['Não deu certo.', 'It did not work.', 'No funcionó.'],
  ['Defina um PIN (6 a 12 números)', 'Set a PIN (6 to 12 digits)', 'Define un PIN (6 a 12 números)'],
  ['Defina o PIN acima para liberar.', 'Set the PIN above to unlock.', 'Define el PIN de arriba para habilitar.'],
  ['O celular precisa estar no mesmo Wi-Fi deste PC. Endereço:', 'The phone must be on the same Wi-Fi as this PC. Address:', 'El móvil debe estar en la misma Wi-Fi que este PC. Dirección:'],

  // Espelhar
  ['Use o 🪞 de cada tela para deixar alguma de fora.', 'Use each screen\'s 🪞 to leave one out.', 'Usa el 🪞 de cada pantalla para dejar alguna fuera.'],
  ['Espelhar ligado: o que você fizer numa conta acontece igual nas outras contas do mesmo jogo.', 'Mirror on: whatever you do in one account happens the same in the other accounts of the same game.', 'Reflejar activado: lo que hagas en una cuenta pasa igual en las otras cuentas del mismo juego.'],
  ['Esta tela está fora do espelho. Clique para colocar de volta.', 'This screen is out of the mirror. Click to put it back.', 'Esta pantalla está fuera del reflejo. Haz clic para volver a ponerla.'],

  // Avisos
  ['Avisos: internet, contas, lives e atualizações', 'Alerts: internet, accounts, streams and updates', 'Avisos: internet, cuentas, directos y actualizaciones'],
  ['🎮 Contas', '🎮 Accounts', '🎮 Cuentas'],
  ['Todos', 'All', 'Todos'],
  ['🌐 Internet', '🌐 Internet', '🌐 Internet'],
  ['🔄 App', '🔄 App', '🔄 App'],
  ['Nenhum aviso.', 'No alerts.', 'Ningún aviso.'],

  // Objetivos
  ['Diários', 'Daily', 'Diarios'],
  ['Votar no TopIdle', 'Vote on TopIdle', 'Votar en TopIdle'],
  ['Pegar a recompensa diária', 'Claim the daily reward', 'Recoger la recompensa diaria'],
  ['Próximos resets', 'Next resets', 'Próximos reinicios'],
  ['Virada diária', 'Daily reset', 'Reinicio diario'],
  ['Metas do Grindeck', 'Grindeck goals', 'Metas de Grindeck'],
  ['Tempo com pelo menos uma conta rodando', 'Time with at least one account running', 'Tiempo con al menos una cuenta funcionando'],
  ['Farmar 4 horas', 'Farm 4 hours', 'Farmear 4 horas'],
  ['Somando o tempo de todas as contas', 'Adding up the time of all accounts', 'Sumando el tiempo de todas las cuentas'],
  ['12 horas de conta', '12 account hours', '12 horas de cuenta'],
  ['Pontos de canal ganhos hoje', 'Channel points earned today', 'Puntos de canal ganados hoy'],
  ['1.000 pontos na Twitch', '1,000 points on Twitch', '1.000 puntos en Twitch'],
  ['300 pontos na Kick', '300 points on Kick', '300 puntos en Kick'],
  ['Baús de pontos da Twitch', 'Twitch points chests', 'Cofres de puntos de Twitch'],
  ['Pegar 10 baús', 'Grab 10 chests', 'Recoger 10 cofres'],
  ['Objetivos', 'Goals', 'Objetivos'],

  // Eco do jogo / modo leve
  ['Modo leve: o personagem continua caçando no servidor; a tela quase não desenha.', 'Light mode: the character keeps hunting on the server; the screen barely draws.', 'Modo ligero: el personaje sigue cazando en el servidor; la pantalla casi no dibuja.'],
  ['Modo leve: o jogo continua caçando sem desenhar a tela.', 'Light mode: the game keeps hunting without drawing the screen.', 'Modo ligero: el juego sigue cazando sin dibujar la pantalla.'],
  ['Entre no jogo (Jogar) para ver o resumo', 'Enter the game (Play) to see the summary', 'Entra al juego (Jugar) para ver el resumen'],
  ['Faça o login: clique em "Ver jogo" no topo da conta', 'Log in: click "See game" at the top of the account', 'Inicia sesión: haz clic en "Ver juego" arriba de la cuenta'],
  ['Abra o Analyzer no jogo para ver EXP/h e lucro', 'Open the Analyzer in the game to see EXP/h and profit', 'Abre el Analyzer en el juego para ver EXP/h y ganancia'],
  ['Sem boost de XP ativo', 'No XP boost active', 'Sin boost de XP activo'],
  ['Sem buff de XP ativo', 'No XP buff active', 'Sin buff de XP activo'],
  ['Aguardando Pokémon', 'Waiting for Pokémon', 'Esperando Pokémon'],
  ['Drops da caçada', 'Hunt drops', 'Drops de la cacería'],
  ['Voltar ao jogo', 'Back to the game', 'Volver al juego'],
  ['VOLTAR AO JOGO', 'BACK TO THE GAME', 'VOLVER AL JUEGO'],
  ['Economia de bateria', 'Battery saver', 'Ahorro de batería'],
  ['🗺️ Última hunt', '🗺️ Last hunt', '🗺️ Última hunt'],
  ['Nível —', 'Level —', 'Nivel —'],
  ['Nível', 'Level', 'Nivel'],
];

// Textos com números ou nomes no meio: [regex, inglês, espanhol]
// Nomes dos bônus ("Bônus +15% XP…") NÃO são traduzidos: vêm da própria live e ficam como o canal escreve.
const I18N_MAIS_PADROES = [
  [/^Lives de (.+)$/, (m) => `${m[1]} streams`, (m) => `Directos de ${m[1]}`],
  [/^Igual a (.+)$/, (m) => `Same as ${m[1]}`, (m) => `Igual a ${m[1]}`],
  [/^Compra automática · (.+)$/, (m) => `Auto purchase · ${m[1]}`, (m) => `Compra automática · ${m[1]}`],
  [/^(.+) \(([\d.,]+) de ouro\)$/, (m) => `${m[1]} (${m[2]} gold)`, (m) => `${m[1]} (${m[2]} de oro)`],
  [/^(.+) \((\d+) contas?\)$/, (m) => `${m[1]} (${m[2]} account${m[2] === '1' ? '' : 's'})`, (m) => `${m[1]} (${m[2]} cuenta${m[2] === '1' ? '' : 's'})`],
  [/^(.+) · (\d+) contas?$/, (m) => `${m[1]} · ${m[2]} account${m[2] === '1' ? '' : 's'}`, (m) => `${m[1]} · ${m[2]} cuenta${m[2] === '1' ? '' : 's'}`],
  [/^Painel (\d+) · (.+)$/, (m) => `Panel ${m[1]} · ${m[2]}`, (m) => `Panel ${m[1]} · ${m[2]}`],
  [/^Abrir a votação de (.+)$/, (m) => `Open ${m[1]}'s voting page`, (m) => `Abrir la votación de ${m[1]}`],
  [/^Abrir conta de (.+)$/, (m) => `Open ${m[1]} account`, (m) => `Abrir cuenta de ${m[1]}`],
  [/^\+ Abrir conta de (.+)$/, (m) => `+ Open ${m[1]} account`, (m) => `+ Abrir cuenta de ${m[1]}`],
  [/^Nenhuma conta de (.+)$/, (m) => `No ${m[1]} accounts`, (m) => `Ninguna cuenta de ${m[1]}`],
  [/^Espelhar: o que você fizer numa conta acontece igual nas outras contas de (.+), com qualquer número de telas\.$/, (m) => `Mirror: whatever you do in one account happens the same in the other ${m[1]} accounts, with any number of screens.`, (m) => `Reflejar: lo que hagas en una cuenta pasa igual en las otras cuentas de ${m[1]}, con cualquier número de pantallas.`],
  [/^Votar com todas \((.+), uma janela por conta\)$/, (m) => `Vote with all (${m[1]}, one window per account)`, (m) => `Votar con todas (${m[1]}, una ventana por cuenta)`],
  [/^Votar com (.+) \(dentro do app\)$/, (m) => `Vote with ${m[1]} (inside the app)`, (m) => `Votar con ${m[1]} (dentro de la app)`],
  [/^Votar com (.+) \((.+)\)$/, (m) => `Vote with ${m[1]} (${m[2]})`, (m) => `Votar con ${m[1]} (${m[2]})`],
  [/^(.+) \((.+)\): a página não abriu \((.+)\)\.$/, (m) => `${m[1]} (${m[2]}): the page did not open (${m[3]}).`, (m) => `${m[1]} (${m[2]}): la página no abrió (${m[3]}).`],
  [/^(.+) \((.+)\) travou\. Clique em Recarregar no painel dela\.$/, (m) => `${m[1]} (${m[2]}) crashed. Click Reload on its panel.`, (m) => `${m[1]} (${m[2]}) se colgó. Haz clic en Recargar en su panel.`],
  [/^Grindeck atualizado para a versão (.+)\.$/, (m) => `Grindeck updated to version ${m[1]}.`, (m) => `Grindeck actualizado a la versión ${m[1]}.`],
  [/^O Grindeck foi atualizado para a versão (.+)$/, (m) => `Grindeck was updated to version ${m[1]}`, (m) => `Grindeck se actualizó a la versión ${m[1]}`],
  [/^Caçando · (.+)$/, (m) => `Hunting · ${m[1]}`, (m) => `Cazando · ${m[1]}`],
  [/^Pausada · (.+)$/, (m) => `Paused · ${m[1]}`, (m) => `Pausada · ${m[1]}`],
  [/^(.+) · caçando · sessão (.+)$/, (m) => `${m[1]} · hunting · session ${m[2]}`, (m) => `${m[1]} · cazando · sesión ${m[2]}`],
  [/^(.*?) ?· ?nível (\d+)(.*)$/, (m) => `${m[1]} · level ${m[2]}${m[3]}`, (m) => `${m[1]} · nivel ${m[2]}${m[3]}`],
  [/^Nível (\S+)(.*)$/, (m) => `Level ${m[1]}${m[2]}`, (m) => `Nivel ${m[1]}${m[2]}`],
  [/^([\d.,]+) de ([\d.,]+)$/, (m) => `${m[1]} of ${m[2]}`, (m) => `${m[1]} de ${m[2]}`],
  [/^(XP Poké\/h|XP do treinador|Shinies pegos|Sessão|XP\/h|Ouro\/h|Saldo\/h|Lucro\/h|Abates|Capturas|EXP\/h): (.+)$/, null, null], // preenchido abaixo
  [/^(\d+) extensão\(ões\)$/, (m) => `${m[1]} extension(s)`, (m) => `${m[1]} extensión(es)`],
  [/^Instaladas(\d+) extensão\(ões\)$/, (m) => `Installed${m[1]} extension(s)`, (m) => `Instaladas${m[1]} extensión(es)`],
  [/^Memória do PC quase cheia \((\d+) MB livres\)\. Pause ou feche alguma conta para não travar\.$/, (m) => `PC memory almost full (${m[1]} MB free). Pause or close an account to avoid freezing.`, (m) => `Memoria del PC casi llena (${m[1]} MB libres). Pausa o cierra alguna cuenta para no colgarse.`],
  [/^A internet voltou \(ficou fora por cerca de (.+)\)\.?$/, (m) => `The internet is back (it was down for about ${m[1]}).`, (m) => `Volvió internet (estuvo caída cerca de ${m[1]}).`],
  [/^⬆ Atualizar para (.+)$/, (m) => `⬆ Update to ${m[1]}`, (m) => `⬆ Actualizar a ${m[1]}`],
];
/* eslint-enable max-len */

(function juntar() {
  for (const [pt, en, es] of I18N_MAIS) {
    if (!Object.prototype.hasOwnProperty.call(I18N_EN, pt)) I18N_EN[pt] = en;
    if (!Object.prototype.hasOwnProperty.call(I18N_ES, pt)) I18N_ES[pt] = es;
  }
  // "Rótulo: valor" das dicas dos números: traduz o rótulo.
  const rot = I18N_MAIS_PADROES.find((p) => p[1] === null);
  rot[1] = (m) => `${I18N_EN[m[1]] || m[1]}: ${m[2].replace(/^([\d.,]+) de ([\d.,]+)$/, '$1 of $2')}`;
  rot[2] = (m) => `${I18N_ES[m[1]] || m[1]}: ${m[2]}`;
  for (const [re, en, es] of I18N_MAIS_PADROES) {
    I18N_PADROES.push([re, en]);
    I18N_PADROES_ES.push([re, es]);
  }
}());
