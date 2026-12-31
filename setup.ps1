# Local static analysis. Only -RegisterCodex changes the user's Codex settings.
[CmdletBinding()]
param(
    [switch]$RegisterCodex,
    [switch]$SkipInstall,
    [string]$NpmCli
)
$ErrorActionPreference = 'Stop'
$server = Join-Path $PSScriptRoot 'MCP/server'
$node = (Get-Command node -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
if ($NpmCli) {
    $NpmCli = (Resolve-Path -LiteralPath $NpmCli).Path
} else {
    $npm = (Get-Command npm.cmd -CommandType Application -ErrorAction Stop | Select-Object -First 1).Source
}
if ([int](& $node -p "process.versions.node.split('.')[0]") -lt 20) {
    throw 'Install Node.js 20 or newer.'
}

function Invoke-DevKitNpm {
    param([string[]]$Arguments)
    if ($NpmCli) { & $node $NpmCli @Arguments } else { & $npm @Arguments }
    if ($LASTEXITCODE -ne 0) { throw "npm $($Arguments -join ' ') failed ($LASTEXITCODE)" }
}

Push-Location -LiteralPath $server
try {
    if (-not $SkipInstall) { Invoke-DevKitNpm -Arguments @('ci', '--ignore-scripts') }
    Invoke-DevKitNpm -Arguments @('run', 'check:types')
    Invoke-DevKitNpm -Arguments @('run', 'build')
    Invoke-DevKitNpm -Arguments @('test')
    Invoke-DevKitNpm -Arguments @('run', 'gpt')
    $entry = (Resolve-Path -LiteralPath 'dist/index.js').Path
    Write-Host "ChatGPT reference files: $server/dist/gpt"
    if ($RegisterCodex) {
        & codex mcp add melonity -- $node $entry --no-bridge
        if ($LASTEXITCODE -ne 0) { throw 'Codex registration failed.' }
    } else {
        Write-Host "Optional Codex registration:"
        Write-Host ('codex mcp add melonity -- "{0}" "{1}" --no-bridge' -f $node, $entry)
    }
} finally {
    Pop-Location
}
