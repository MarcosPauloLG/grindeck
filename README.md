# MultiIdle

App Electron para Windows que mostra várias contas de jogos idle em painéis lado a lado.

## ⬇️ Baixar

**[Baixar a última versão](https://github.com/MarcosPauloLG/multiidle/releases/latest)**: abra a página, clique em `Instalar-MultiIdle-….exe` e depois abra o arquivo baixado.
Se o MultiIdle já estiver instalado, ele atualiza por cima e mantém suas contas e logins (pasta `dados`).

A partir da versão 0.5.3 o MultiIdle **se atualiza sozinho**: procura ao abrir e a cada 4 horas, baixa em segundo plano e mostra o botão **⬆ Atualizar** na barra de cima (ou instala ao sair). Para publicar uma versão nova, a release no GitHub precisa ter o `Instalar-MultiIdle-<versão>.exe`, o `.blockmap` e o `latest.yml` gerados em `dist/`.

## Recursos

- **Login separado por painel**: cada conta tem sua própria sessão (cookies e armazenamento). Dá para abrir várias contas do mesmo jogo ao mesmo tempo.
- **Controles por painel**: voltar, recarregar (F5), página inicial, zoom (25% a 200%), mudo, modo de CPU, maximizar, DevTools (F12), sair da conta e remover.
- **Layouts em grade**: de 1×1 até 4×4. Quando há mais contas que espaços na grade, aparece uma barra de rolagem para baixo (Ctrl+PageUp e Ctrl+PageDown rolam uma tela). Para trocar dois painéis de lugar, arraste um pelo cabeçalho até o outro.
- **Bandeja**: fechar a janela esconde o app na bandeja e os jogos continuam rodando. O menu da bandeja tem mutar tudo, eco, pausar, recarregar e sair.
- **Economia de CPU**:
  - *Eco*: limita a CPU do painel (de 2× a 20× mais lento, ajustável).
  - *Pausado*: congela a página, que quase não usa CPU. Ao retomar, o jogo continua de onde parou.
  - *Eco automático*: entra quando a janela está escondida ou minimizada, e nos painéis que estão em outra página.
  - O uso de CPU e memória de cada painel aparece no cabeçalho dele.

## Rodar em modo de desenvolvimento

```powershell
npm install
npm start
```

## Gerar o instalador (.exe)

```powershell
npm run dist
```

O instalador fica na pasta `dist/`.

Se a pasta do projeto tiver um caminho muito longo (mais de 260 caracteres), o NSIS não acha os próprios arquivos. Nesse caso, gere o instalador a partir de uma letra de unidade temporária:

```powershell
subst M: .
cd M:\
npm run dist
cd C:\
subst M: /D
```

## Teste automático

```powershell
.\test\run-selftest.ps1
```

Abre o app com uma pasta de dados temporária e quatro painéis de teste, clica nos controles e confere: login isolado, mudo, zoom, eco, pausa (inclusive dentro de iframes), layouts, páginas, maximizar, bandeja, novo painel e config salva.

As configurações e os logins ficam em `%APPDATA%\MultiIdle`.

## Instalador e pasta dados

O instalador (`npm run dist`) cria a pasta `dados` ao lado do `MultiIdle.exe`.
Contas, configuração e logins ficam nela. Reinstalar ou atualizar nunca apaga
essa pasta. Ao desinstalar, o app pergunta se quer apagá-la (o padrão é não).
Em Configurações, o botão "Abrir pasta dados" mostra onde ela está. Para levar
tudo a outro PC, feche o MultiIdle, copie a pasta `dados` e cole por cima da
pasta `dados` do MultiIdle instalado no outro PC.

## Versão portátil (levar para outro PC)

Se existir a pasta `dados` ao lado do `MultiIdle.exe`, o app guarda tudo nela:
contas, configuração, dados dos jogos e logins da Twitch/Kick. Copie a pasta
inteira para outro PC e abra o `MultiIdle.exe`: tudo continua configurado e
logado, sem instalar nada.

Como funciona: o Windows criptografa os cookies (logins) com uma chave que só
vale no PC/usuário onde foram criados. No modo portátil o app guarda também
`dados/logins.json` (a cada 2 minutos e ao sair). Quando percebe que está em
outro PC (`dados/portatil.json`), descarta os cookies ilegíveis e restaura os
logins dessa cópia. `src/portable.js` faz isso.

Montar a pasta portátil (depois de `npm run dist`):

```powershell
npm run portatil -- "C:\caminho\MultiIdle Portatil"                    # começa do zero
npm run portatil -- "C:\caminho\MultiIdle Portatil" --com-meus-dados   # leva os dados do MultiIdle instalado
```

**Atenção:** `dados/logins.json` dá acesso às contas. Trate a pasta como uma senha.

Teste de troca de PC: `test/portable-check.js` com `MULTIIDLE_MACHINE` diferente
simula outro PC (apaga os cookies e restaura de `logins.json`).
