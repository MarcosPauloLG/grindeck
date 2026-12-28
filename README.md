<div align="center">

<img src="src/renderer/logo.svg" alt="" width="96">

# Grindeck

**Todas as suas contas de jogos idle numa janela só. Leve, seguro e de código aberto.**


[![Baixar](https://img.shields.io/github/v/release/MarcosPauloLG/grindeck?label=Baixar&style=for-the-badge&color=ffb020)](https://github.com/MarcosPauloLG/grindeck/releases/latest)
![Windows](https://img.shields.io/badge/Windows-10%20%7C%2011-0078d6?style=for-the-badge)
![Código aberto](https://img.shields.io/badge/c%C3%B3digo-aberto-10b981?style=for-the-badge)

<br>

<img src="docs/img/contas.png" alt="Grindeck com contas de PokeIdle, PokeAFK, Idle Pokemoon e Grand Line abertas lado a lado" width="900">

</div>

---

## ⬇️ Como instalar

1. Abra a **[página da última versão](https://github.com/MarcosPauloLG/grindeck/releases/latest)**.
2. Clique em **`Instalar-Grindeck-….exe`** para baixar.
3. Abra o arquivo baixado e siga o instalador.

Pronto: o Grindeck **se atualiza sozinho** depois disso. Quando sai uma versão nova, aparece o botão **⬆ Atualizar** lá em cima; suas contas e logins continuam onde estavam.

> O Windows pode mostrar o aviso "O Windows protegeu o computador" porque o instalador não tem uma assinatura paga. Clique em **Mais informações → Executar assim mesmo**. Se quiser conferir antes, todo o código está aqui no GitHub.

---

## 🎮 Vários jogos idle ao mesmo tempo

Abra várias contas, de vários jogos diferentes, lado a lado. Cada conta tem o **seu próprio login**, então dá para ter 2, 3, 4 contas do mesmo jogo abertas juntas.

Já vem pronto para:

| Jogo | |
|---|---|
| 🟢 **PokeAFK** | modo bateria sem recarregar, caçadas |
| 🔴 **PokeIdle** | resumo da caçada (XP/h, ouro/h, capturas), **Precificar** |
| 🟣 **Idle Pokemoon** | resumo de XP/h e ouro, caçadas, RMT por hora |
| 🟠 **Tibidle** | resumo do personagem no modo econômico |
| 🔵 **Grand Line IdleVerse** | modo light automático |
| 🗡️ **Huntera** | resumo da caçada (EXP/h, saldo/h, abates) |
| ⚔️ **Valor Idle** | resumo da batalha (XP/h, ouro/h, DPS, baús), entrar com o Google pelo seu navegador |
| 🎯 **PokeHunt** | resumo da caçada (XP/h, saldo/h, abates, drops) |
| 🌾 **Farm Ricochet** | recursos por hora, entrar com a Ronin Wallet |
| 🍥 **Naruto Idle Online** | caça ninjas no automático, no painel |

E qualquer outro jogo de navegador: é só clicar em **+ Adicionar jogo** e colar o endereço.

---

## ⚡ Consumo muito baixo

O Grindeck foi feito para deixar várias contas e lives rodando o dia todo **gastando muito pouco** de CPU e memória:

- **Modo Eco**: deixa a conta mais lenta no processador (de 2× a 20×) e liga o modo leve do próprio jogo. O jogo continua rodando, só gasta bem menos.
- **Eco automático**: as contas que não estão na tela, ou com a janela minimizada, entram em Eco sozinhas.
- **Pausado**: congela a conta quase a zero de CPU. Ao voltar, o jogo continua de onde parou.
- **Lives sem vídeo**: o farm da Twitch e da Kick não abre o site nem baixa a transmissão, então várias lives ligadas gastam quase nada de CPU, memória e internet.
- **Modo LITE** para PC fraco: tira os efeitos visuais e economiza ainda mais memória.
- **📊 Barra de consumo**: em qualquer aba, o botão 📊 mostra quanto de CPU e RAM o app está usando e quais contas gastam mais.

<p align="center"><img src="docs/img/consumo.png" alt="Barra de consumo com CPU, RAM e as contas que mais gastam" width="800"></p>

---

## ✨ Recursos

<p align="center"><img src="docs/img/inicio.png" alt="Tela Início com o resumo das contas e o monitor de CPU e RAM" width="800"></p>

- 🏠 **Início**: resumo de todas as contas numa tela só (XP/h, ouro, drops, capturas) e o monitor de CPU e RAM.
- 📺 **Lives da Twitch e da Kick**: fica farmando pontos e resgata os bônus dos jogos sozinho, sem vídeo ([veja como funciona](#-lives-da-twitch-e-da-kick-farm-e-resgate-automáticos)).
- 🪞 **Espelhar**: o que você faz numa conta (cliques, rolagem, teclas) acontece igual nas outras contas do mesmo jogo, com qualquer número de telas. O clique acerta o mesmo botão mesmo com contas de tamanhos diferentes.
- 📋 **Objetivos**: tarefas diárias e semanais de cada jogo ao lado das contas.
- 🧩 **Extensões do Chrome**: instale pela Chrome Web Store e ligue ou desligue em cada conta.
- 🎯 **Caçadas**: as melhores áreas para o seu nível (PokeAFK e Idle Pokemoon).
- ♻️ **Contas salvas**: remover uma conta não apaga o login; dá para colocar de volta quando quiser.
- 🗂️ **Layouts em grade** de 1×1 até 4×4, separados por jogo, arrastar para trocar contas de lugar, zoom por conta.
- 📱 **Grindeck Celular (Android)**: veja e comande as contas pelo celular, abra o jogo ao vivo e receba avisos, em casa ou fora. O app do celular é baixado pelo QR em ⚙️ **Configurações → Celular**.
- 🧰 **Ferramentas por jogo**: presets em 1 clique (AFK noite, Jogar, Pausar tudo) e, no PokeIdle, o Guia de hunt, que mede qual caçada rende mais nas suas contas.
- 🖥️ **Mini-HUD**: janelinha sempre por cima com o resumo das contas.
- 🔔 **Alertas** com som, aviso do Windows e no celular, escolhidos por tipo.
- 🎨 **Temas por elemento** e papel de parede seu.
- 🌎 **Português, inglês e espanhol**.
- 🪟 **Bandeja**: fechou a janela, os jogos continuam rodando perto do relógio.

---

## 📺 Lives da Twitch e da Kick: farm e resgate automáticos

Muitos jogos idle dão **bônus para quem assiste as lives** dos streamers parceiros (ex.: +15% de XP, Capture Boost ou Shiny Boost por 1 hora), pagos com os **pontos de canal** da Twitch e da Kick. O Grindeck cuida disso sozinho, para cada conta:

1. **Assiste as lives**: você escolhe os canais de cada jogo e quantas lives cada conta assiste (no botão **Lives**, lá em cima). O app fica "assistindo" os que estiverem ao vivo e, quando uma live acaba, passa para o próximo canal da lista.
2. **Junta os pontos**: os pontos de canal entram na sua conta da Twitch/Kick como se você estivesse assistindo.
3. **Pega o baú**: na Twitch, clica no baú de pontos bônus quando ele aparece.
4. **Resgata o bônus do jogo**: quando os pontos dão, troca pelo prêmio que você escolheu para aquela conta. A mesma conta não resgata duas vezes seguidas por engano.
5. **Mostra tudo**: no Início você vê o Farming de cada jogo e conta, os pontos ganhos hoje, e o registro de cada resgate com o horário.

Cada conta usa o **seu próprio login** da Twitch e da Kick (você entra uma vez, pela página da própria Twitch/Kick, dentro do app). Dá para ligar e desligar cada parte quando quiser: farmar pontos, pegar baú, várias lives ao mesmo tempo e resgatar bônus.

**Botões da tela de Lives** (botão **Lives** lá em cima, com uma conta escolhida):

| Botão | O que faz |
|---|---|
| **Entrar na Twitch** / **Entrar na Kick** | abre o site com a sessão daquela conta, para você fazer o login dela uma vez |
| **Seguir lives** | abre, cada uma numa janela (sem som), as lives que aquela conta está assistindo agora, já com o login dela. Aí é só clicar em **Seguir** no canal. O app **não segue ninguém sozinho**: ele só deixa tudo aberto na conta certa para você decidir |
| **Verificar agora** | confere na hora quem está ao vivo, pega os baús e tenta resgatar, sem esperar a próxima volta automática |
| **Registro** | mostra tudo o que aconteceu com o horário: lives abertas, baús, resgates e erros |

**E quase não gasta nada:** as lives rodam em **modo leve, sem vídeo**. O app não abre o site nem baixa a transmissão: ele só avisa a Twitch/Kick que você está assistindo e lê o seu saldo de pontos, o que é mais leve até do que assistir em 160p. A página só é aberta por alguns segundos na hora de pegar o baú ou resgatar, e fecha em seguida. Ou seja: várias lives farmando o dia todo, em várias contas, sem pesar o PC nem a internet.

---

## 💎 Precificar (PokeIdle)

Quanto vale o seu Pokémon? No PokeIdle, abra a ficha do Pokémon, clique em **"Copiar p/ ChatGPT"** e depois em **💎 Precificar → Precificar o que copiei**. Aparece o **preço justo em Gemas**, a faixa de preço e as vendas parecidas, tudo com base nas vendas reais do mercado do jogo.

> 🙌 **Créditos:** o precificador é do **[Briaoale](https://briaoale.github.io/tools/precificador-pokemon/)**: todo o cálculo e os dados de vendas são dele. O Grindeck só abre a página dele dentro do app, numa área separada das suas contas, e passa a ficha que você copiou. Valeu, Briaoale!

---

## 🔒 É seguro?

Sim, e você pode conferir:

- **Código aberto**: tudo o que o Grindeck faz está aqui neste repositório, para qualquer pessoa ler.
- **Suas senhas não passam pelo Grindeck**: você entra na conta pela própria página do jogo, como no navegador. O app não pede, não guarda à parte e não envia sua senha para lugar nenhum.
- **Seus dados ficam no seu PC**: contas, configurações e logins ficam na pasta `dados`, ao lado do programa. Seus logins nunca são enviados para um servidor do Grindeck.
- **Contagem anônima, só se você aceitar**: o app pergunta uma vez se pode contar o seu uso. Se aceitar, ele envia 1 vez por dia um código aleatório e a versão do app, só para saber quantas pessoas usam. Os registros são apagados depois de cerca de um mês. Dá para desligar em Configurações > Janela e bandeja.
- **Grindeck Celular fora de casa**: se você usar, os recados passam criptografados por uma ponte na Cloudflare. Os avisos no celular passam por essa ponte e pelo Firebase, do Google, com o texto do aviso.
- **Cada conta separada**: cada conta tem a sua própria sessão, isolada das outras. Páginas de fora (como o precificador) abrem numa área à parte, sem acesso às suas contas.
- **Atualizações daqui do GitHub**: o app só baixa versões novas publicadas nesta página e, a partir da 1.0, só instala se tiverem a nossa assinatura digital.

> ⚠️ A pasta `dados` guarda os seus logins, como um navegador faz. Não mande essa pasta para ninguém.

---

## 🖥️ Um aplicativo que roda no seu PC

O Grindeck é um programa que roda **no seu computador**, como um navegador feito só para jogos idle. Não tem conta no Grindeck nem cadastro: ele abre os sites dos jogos direto, igual você abriria no Chrome. A internet só é usada para falar com os próprios jogos, com a Twitch e a Kick (lives), com o precificador e com o GitHub (atualizações). O único servidor nosso é a ponte do celular, usada só se você conectar um celular ou aceitar a contagem anônima.

## 📁 A pasta `dados`

É onde fica **tudo o que é seu** no Grindeck. Ela fica ao lado do programa instalado (em ⚙️ **Configurações → Seus dados → Abrir pasta dados** você vê onde está).

| Dentro dela | O que é |
|---|---|
| `config.json` | suas contas, jogos, layout, lives e configurações |
| `Partitions/` | os logins e o armazenamento de cada conta (como os cookies de um navegador, uma pasta por conta) |
| `logins.json` e `portatil.json` | cópia dos logins (salva a cada 2 minutos e ao sair), para a pasta funcionar também em outro PC |
| demais arquivos | cache dos jogos e dados de apoio do app |

- **Atualizar ou reinstalar nunca apaga a pasta `dados`**. Ao desinstalar, o Grindeck pergunta se você quer apagar; o padrão é **não**.
- Apagar a pasta `dados` é como começar do zero: o app volta sem contas e sem logins.
- Ela dá acesso às suas contas dos jogos. **Trate como uma senha:** não envie para ninguém.

---

## 💾 Levar para outro PC

Em **⚙️ Configurações → Seus dados**:

1. Clique em **⬆ Exportar dados** e salve a cópia num pendrive ou na nuvem.
2. No outro PC, instale o Grindeck, clique em **⬇ Importar dados**, escolha a cópia e depois em **↻ Reiniciar**.

Tudo volta como estava: contas, jogos, configurações e logins.

---

## 🎁 Ainda não tem conta? Use o meu link

Se você ainda não joga algum destes jogos, **crie a sua conta pelo meu link de indicação**. Não custa nada para você e ajuda a manter o Grindeck grátis. Valeu! 💜

| Jogo | Link de indicação |
|---|---|
| 🔴 **PokeIdle** | [pokeidle.io/?ref=U82MTFW](https://pokeidle.io/?ref=U82MTFW) |
| 🟢 **PokeAFK** | [pokeafk.io/r/25c859b85c](https://pokeafk.io/r/25c859b85c) |
| 🟣 **Idle Pokemoon** | [idlepokemoon.com.br/login?ref=HSBRPXC](https://idlepokemoon.com.br/login?ref=HSBRPXC) |
| 🔵 **Grand Line IdleVerse** | [grandline.idleverse.online/play?ref=CXRX-PTAQ](https://grandline.idleverse.online/play?ref=CXRX-PTAQ) |
| 🟡 **Valor Idle** | [valoridle.com.br/?ref=QVQLGEY](https://valoridle.com.br/?ref=QVQLGEY) |
| 🎯 **PokeHunt** | [pokehunt.com.br/?r=LoboMarz](https://pokehunt.com.br/?r=LoboMarz) |
| 🍥 **Naruto Idle Online** | [narutoidleonline.com/?ref=lobomarz](https://narutoidleonline.com/?ref=lobomarz) |

No app também tem: em ⚙️ **Configurações → 🎁 Criar conta**, o botão **Criar conta** abre uma conta nova do jogo já no link. Já tem conta? Não precisa fazer nada.

<p align="center"><img src="docs/img/criar-conta.png" alt="Configurações, aba Criar conta, com os links de indicação" width="700"></p>

---

## 💜 100% grátis

O Grindeck é **totalmente grátis**: sem assinatura, sem versão paga, sem anúncio e sem nenhuma função bloqueada. Se ele te ajudou e você quiser apoiar, qualquer doação pelo **PIX** é bem-vinda. É só ler o QR code abaixo com o app do seu banco (no app ele fica em ⚙️ **Configurações → 💜 Apoiar**). É opcional e não libera nada a mais: todo mundo tem o app completo.

<p align="center"><img src="src/renderer/doar-pix.jpg" alt="QR code PIX para doação" width="240"></p>

---

## ⚠️ Aviso importante

- O Grindeck é um projeto independente da comunidade. **Não tem ligação oficial** com nenhum dos jogos (PokeAFK, PokeIdle, Idle Pokemoon, Tibidle, Grand Line IdleVerse ou outros), nem com a Twitch ou a Kick. Os nomes dos jogos e das plataformas pertencem aos seus donos.
- **Cada jogo tem as suas regras** (por exemplo, quantas contas cada pessoa pode ter). Na dúvida, confira as regras do jogo que você usa.
- **Twitch e Kick também têm as suas regras.** O farm de lives funciona como outras ferramentas parecidas que a comunidade já usa; mesmo assim, use seguindo as regras de cada plataforma.
- O uso é **por sua conta e risco**. O app é oferecido como está, sem garantia, e o autor não se responsabiliza por contas suspensas, banidas ou por perda de itens, pontos ou progresso.
- Se você é dono de um dos jogos ou de uma das ferramentas citadas e quer que algo mude ou seja retirado, é só abrir uma [issue aqui no GitHub](https://github.com/MarcosPauloLG/grindeck/issues).

---

## 📄 Licença

Código aberto sob a licença [MIT](LICENSE): qualquer pessoa pode ler, usar e modificar.

---

<div align="center">

Feito com 💜 para quem joga idle.<br>
Gostou? Deixe uma ⭐ aqui no GitHub.

</div>
