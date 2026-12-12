# Melonity MCP Server PowerShell Wrapper
# Sets required environment variables before starting the MCP server

$env:MELONITY_BRIDGE_TOKEN = "d2a400cbf55a65e118cc3995727b26cddacb57742e72396a84cae34114db6d4c"
$env:MELONITY_BRIDGE_PORT = "4000"

$nodeExe = "C:\Program Files\nodejs\node.exe"
$serverScript = Join-Path $PSScriptRoot "dist\index.js"

& $nodeExe $serverScript $args
