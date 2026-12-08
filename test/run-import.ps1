# Depois do run-export.ps1: importa a pasta exportada numa pasta nova e abre.
$Out = Join-Path $env:TEMP 'multiidle-export'
$src = Get-ChildItem (Join-Path $Out 'destino') -Directory | Where-Object { $_.Name -notmatch '\(2\)' } | Select-Object -First 1
$data = Join-Path $Out 'outro-pc\dados'
New-Item -ItemType Directory -Force $data | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[],"trayHintShown":true}')
$root = Split-Path $PSScriptRoot
# Prepara como o botão Importar faz.
node (Join-Path $PSScriptRoot 'stage-import.js') $data $src.FullName
# Janela fora da tela no teste.
$cfgPath = Join-Path "$data-importar" 'config.json'
$c = Get-Content $cfgPath -Raw | ConvertFrom-Json
$c | Add-Member -Force window ([pscustomobject]@{ x = -3000; y = 0; width = 1300; height = 900 })
[IO.File]::WriteAllText($cfgPath, ($c | ConvertTo-Json -Depth 20))
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SHOTS = Join-Path $Out 'shots'
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'import-check.js'
$log = Join-Path $Out 'log-import.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err-import.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(90000) | Out-Null
Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO|^\s+at ' }
