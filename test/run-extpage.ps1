$Out = Join-Path $env:TEMP 'multiidle-extpage'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
$ext = Join-Path $data 'extensions\pasta-teste_1.0'
New-Item -ItemType Directory -Force $data, $shots, $ext | Out-Null
[IO.File]::WriteAllText((Join-Path $ext 'manifest.json'), '{"manifest_version":3,"name":"Extensao Teste","version":"1.0","content_scripts":[{"matches":["<all_urls>"],"js":["c.js"]}]}')
[IO.File]::WriteAllText((Join-Path $ext 'c.js'), 'document.documentElement.dataset.extTeste = "1";')
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[{"id":"a1","name":"Conta Moon","gameId":"pokemoon","url":"https://nao-existe.invalid/","partition":"persist:painel-a1","muted":true,"zoom":1},{"id":"a2","name":"Moon 2","gameId":"pokemoon","url":"https://nao-existe.invalid/","partition":"persist:painel-a2","muted":true,"zoom":1},{"id":"a3","name":"Conta Tibia","gameId":"tibidle","url":"https://nao-existe.invalid/","partition":"persist:painel-a3","muted":true,"zoom":1},{"id":"a4","name":"Afk 1","gameId":"pokeafk","url":"https://nao-existe.invalid/","partition":"persist:painel-a4","muted":true,"zoom":1}],"extensions":[{"key":"pasta-teste","name":"Extensao Teste","version":"1.0","folder":"pasta-teste_1.0","on":true,"from":"pasta"}],"layout":{"cols":2,"rows":2},"settings":{"tema":"lua","novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1400,"height":900}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'extpage-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(60000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'rror' | Where-Object { $_ -notmatch 'nao-existe' } | Select-Object -First 5
