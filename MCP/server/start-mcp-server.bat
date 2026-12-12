@echo off
REM Melonity MCP Server Wrapper
REM Sets required environment variables before starting the MCP server

set MELONITY_BRIDGE_TOKEN=d2a400cbf55a65e118cc3995727b26cddacb57742e72396a84cae34114db6d4c
set MELONITY_BRIDGE_PORT=4000

"%ProgramFiles%\nodejs\node.exe" "%~dp0dist\index.js" %*
