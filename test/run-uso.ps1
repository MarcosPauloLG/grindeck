# Contador anonimo de uso na ponte local (wrangler dev).
$root = Split-Path $PSScriptRoot
$Out = Join-Path $env:TEMP 'grindeck-uso'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'; $shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
$ps = foreach ($g in 'pokeafk','pokeidle','pokemoon') { $u = if ($g -eq 'pokeafk') { 'http://127.0.0.1:47994/' } else { 'https://nao-existe.invalid/' }; '{"id":"t-' + $g + '","name":"Teste ' + $g + '","gameId":"' + $g + '","url":"' + $u + '","partition":"persist:painel-t' + $g + '","muted":true,"zoom":1,"cpu":"normal"}' }
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[' + ($ps -join ',') + '],"settings":{"novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":100,"y":60,"width":1300,"height":900}}')
$env:MULTIIDLE_DATA = $data; $env:MULTIIDLE_SHOTS = $shots
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'uso-check.js'
$log = Join-Path $Out 'log.txt'
# Ponte local (caminho curto por causa do limite de 260 letras do Windows).
$nuvem = Join-Path $root 'nuvem'
subst W: /D 2>$null | Out-Null
subst W: $nuvem
$st = Join-Path $Out 'wrst'; New-Item -ItemType Directory -Force $st | Out-Null
$wr = Start-Process cmd.exe -ArgumentList '/c',"npx.cmd wrangler dev --var USO_CHAVE:senha-de-teste-ção --port 47996 --ip 127.0.0.1 --persist-to `"$st`"" -WorkingDirectory 'W:\' -RedirectStandardOutput (Join-Path $Out 'wr.txt') -RedirectStandardError (Join-Path $Out 'wr-err.txt') -PassThru -WindowStyle Hidden
$pronta = $false
for ($i = 0; $i -lt 40 -and -not $pronta; $i++) { Start-Sleep -Milliseconds 700; try { $pronta = (Invoke-WebRequest http://127.0.0.1:47996/ -UseBasicParsing -TimeoutSec 2).StatusCode -eq 200 } catch {} }
if (-not $pronta) { 'FAIL  ponte local nao subiu' }
$env:GRINDECK_NUVEM = 'http://127.0.0.1:47996'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`" --disable-features=CalculateNativeWinOcclusion" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(120000) | Out-Null
if (-not $p.HasExited) { $p.Kill(); 'FAIL  nao terminou' }
taskkill /PID $wr.Id /T /F 2>$null | Out-Null
subst W: /D 2>$null | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at |apareceu|aovivo' }
