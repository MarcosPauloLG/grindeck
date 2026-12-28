# Prova manual (internet + extensão oficial): powershell -File test/run-ronin-prova.ps1 -Dir <pasta da extensão descompactada>
param([Parameter(Mandatory)][string]$Dir)
$Out = Join-Path $env:TEMP 'multiidle-ronin'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
$shots = Join-Path $Out 'shots'
New-Item -ItemType Directory -Force $data, $shots | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"games":[{"id":"ricochet","name":"Farm Ricochet","url":"https://farmricochet.com/play","color":"#b45309"}],"gamesSeeded":true,"panels":[{"id":"r1","name":"Ricochet 1","gameId":"ricochet","url":"https://farmricochet.com/play","partition":"persist:painel-r1","muted":true,"zoom":1},{"id":"r2","name":"Outra","gameId":"ricochet","url":"https://nao-existe.invalid/","partition":"persist:painel-r2","muted":true,"zoom":1}],"layout":{"cols":2,"rows":1},"settings":{"tema":"lua","novidadesVistas":"9.9.9"},"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1400,"height":900}}')
$root = Split-Path $PSScriptRoot
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = $shots
$env:RONIN_DIR = $Dir
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'ronin-prova.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
if (-not $p.WaitForExit(90000)) { Stop-Process -Id $p.Id -Force; Write-Host 'FAIL  passou do tempo' }
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|janela|jogo|^\s+at ' }
Get-Content (Join-Path $Out 'err.txt') -Encoding UTF8 | Select-String 'rror' | Where-Object { $_ -notmatch 'nao-existe' } | Select-Object -First 6
