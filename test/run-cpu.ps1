# Medidor de CPU: compara a tela com o Windows (sem contas, dados falsos em pasta temporária).
$root = Split-Path $PSScriptRoot
$Out = Join-Path $env:TEMP 'grindeck-cpu'
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
$data = Join-Path $Out 'dados'
New-Item -ItemType Directory -Force $data | Out-Null
[IO.File]::WriteAllText((Join-Path $data 'config.json'), '{"panels":[],"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1200,"height":800}}')
$env:MULTIIDLE_DATA = $data
$env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'cpu-check.js'
$log = Join-Path $Out 'log.txt'
$p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
$p.WaitForExit(90000) | Out-Null
if (-not $p.HasExited) { $p.Kill() }
Get-Content $log -Encoding UTF8
Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
