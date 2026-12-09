# Jogos padrão novos: config antiga (gamesSeeded=true, sem Tibidle), Huntera já removido, e app novo.
$root = Split-Path $PSScriptRoot
$casos = @{
  antigo   = '{"panels":[],"gamesSeeded":true,"games":[{"id":"pokeafk","name":"PokeAFK","url":"https://pokeafk.io/","color":"#10b981"}],"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1200,"height":800}}'
  removido = '{"panels":[],"gamesSeeded":["pokeafk","pokeidle","pokemoon","tibidle","grandline","huntera"],"games":[{"id":"pokeafk","name":"PokeAFK","url":"https://pokeafk.io/","color":"#10b981"}],"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1200,"height":800}}'
  novo     = '{"panels":[],"trayHintShown":true,"window":{"x":-3000,"y":0,"width":1200,"height":800}}'
}
foreach ($caso in 'antigo', 'removido', 'novo') {
  $Out = Join-Path $env:TEMP "grindeck-jogos-$caso"
  Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
  $data = Join-Path $Out 'dados'
  New-Item -ItemType Directory -Force $data | Out-Null
  [IO.File]::WriteAllText((Join-Path $data 'config.json'), $casos[$caso])
  $env:MULTIIDLE_DATA = $data
  $env:CASO = $caso
  $env:MULTIIDLE_SELFTEST = Join-Path $PSScriptRoot 'jogos-check.js'
  $log = Join-Path $Out 'log.txt'
  $p = Start-Process (Join-Path $root 'node_modules\electron\dist\electron.exe') -ArgumentList "`"$root`"" -RedirectStandardOutput $log -RedirectStandardError (Join-Path $Out 'err.txt') -PassThru -WindowStyle Hidden
  $p.WaitForExit(60000) | Out-Null
  if (-not $p.HasExited) { $p.Kill() }
  "== $caso =="
  Get-Content $log -Encoding UTF8 | Where-Object { $_ -match 'PASS|FAIL|RESULTADO' }
  Remove-Item -LiteralPath $Out -Recurse -Force -ErrorAction SilentlyContinue
}
Remove-Item Env:CASO -ErrorAction SilentlyContinue
