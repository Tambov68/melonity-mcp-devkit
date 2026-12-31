$ErrorActionPreference = 'Stop'
$serverScript = Join-Path $PSScriptRoot 'dist/index.js'
& node $serverScript --no-bridge @args
exit $LASTEXITCODE
