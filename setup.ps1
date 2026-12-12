# Melonity MCP Development Kit - Automatic Setup
# Автоматическая установка и настройка

$ErrorActionPreference = "Stop"

Write-Host "==================================" -ForegroundColor Cyan
Write-Host " Melonity MCP Dev Kit Setup" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

# 1. Проверка Melonity
Write-Host "[1/7] Проверка Melonity..." -ForegroundColor Yellow
$melonityPath = "C:\Melonity\launcher_files\melonity_dota2"
$scriptsPath = "$melonityPath\scripts"

if (!(Test-Path $melonityPath)) {
    Write-Host "ОШИБКА: Melonity не найден по пути $melonityPath" -ForegroundColor Red
    Write-Host "Установите Melonity и повторите установку" -ForegroundColor Red
    exit 1
}
Write-Host "✓ Melonity найден" -ForegroundColor Green

# 2. Проверка Node.js
Write-Host "[2/7] Проверка Node.js..." -ForegroundColor Yellow
try {
    $nodeVersion = node --version
    Write-Host "✓ Node.js установлен: $nodeVersion" -ForegroundColor Green
} catch {
    Write-Host "ОШИБКА: Node.js не найден" -ForegroundColor Red
    Write-Host "Скачайте Node.js с https://nodejs.org/" -ForegroundColor Red
    exit 1
}

# 3. Установка зависимостей MCP server
Write-Host "[3/7] Установка зависимостей..." -ForegroundColor Yellow
$serverPath = "$PSScriptRoot\MCP\server"
Push-Location $serverPath
try {
    if (!(Test-Path "node_modules")) {
        npm install | Out-Null
        Write-Host "✓ Зависимости установлены" -ForegroundColor Green
    } else {
        Write-Host "✓ Зависимости уже установлены" -ForegroundColor Green
    }
} catch {
    Write-Host "ОШИБКА при установке зависимостей: $_" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# 4. Сборка MCP server
Write-Host "[4/7] Сборка MCP server..." -ForegroundColor Yellow
Push-Location $serverPath
try {
    npm run build | Out-Null
    Write-Host "✓ MCP server собран" -ForegroundColor Green
} catch {
    Write-Host "ОШИБКА при сборке: $_" -ForegroundColor Red
    Pop-Location
    exit 1
}
Pop-Location

# 5. Копирование runtime bridge
Write-Host "[5/7] Установка runtime bridge..." -ForegroundColor Yellow
$bridgeSource = "$PSScriptRoot\MCP\runtime\melonity-bridge.js"
$bridgeDest = "$scriptsPath\melonity-bridge.js"

# Создаем backup если файл существует
if (Test-Path $bridgeDest) {
    $backupName = "melonity-bridge.js.backup-$(Get-Date -Format 'yyyyMMdd-HHmmss')"
    Copy-Item $bridgeDest "$scriptsPath\$backupName" -Force
    Write-Host "  Создан backup: $backupName" -ForegroundColor Gray
}

Copy-Item $bridgeSource $bridgeDest -Force
Write-Host "✓ Runtime bridge установлен" -ForegroundColor Green

# 6. Настройка Claude Code
Write-Host "[6/7] Настройка Claude Code..." -ForegroundColor Yellow
$claudeConfigPath = "$env:USERPROFILE\.claude.json"

if (!(Test-Path $claudeConfigPath)) {
    Write-Host "⚠ .claude.json не найден" -ForegroundColor Yellow
    Write-Host "  Создайте конфигурацию вручную или используйте Claude Code" -ForegroundColor Gray
} else {
    try {
        $config = Get-Content $claudeConfigPath -Raw | ConvertFrom-Json

        # Проверяем есть ли уже melonity MCP server
        if ($config.mcpServers -and $config.mcpServers.melonity) {
            Write-Host "✓ MCP server уже настроен в Claude Code" -ForegroundColor Green
        } else {
            Write-Host "⚠ Нужно добавить MCP server в .claude.json вручную" -ForegroundColor Yellow
            Write-Host ""
            Write-Host "Добавьте в секцию mcpServers:" -ForegroundColor Cyan
            Write-Host @"
  "melonity": {
    "type": "stdio",
    "command": "C:\\Program Files\\nodejs\\node.exe",
    "args": [
      "$($PSScriptRoot.Replace('\', '\\'))\\MCP\\server\\dist\\index.js"
    ]
  }
"@ -ForegroundColor Gray
        }
    } catch {
        Write-Host "⚠ Не удалось прочитать .claude.json" -ForegroundColor Yellow
    }
}

# 7. Финальная проверка
Write-Host "[7/7] Финальная проверка..." -ForegroundColor Yellow

$allGood = $true

# Проверка файлов
if (!(Test-Path "$serverPath\dist\index.js")) {
    Write-Host "✗ MCP server не собран" -ForegroundColor Red
    $allGood = $false
}

if (!(Test-Path $bridgeDest)) {
    Write-Host "✗ Runtime bridge не установлен" -ForegroundColor Red
    $allGood = $false
}

if ($allGood) {
    Write-Host "✓ Все файлы на месте" -ForegroundColor Green
}

Write-Host ""
Write-Host "==================================" -ForegroundColor Cyan
Write-Host " Установка завершена!" -ForegroundColor Cyan
Write-Host "==================================" -ForegroundColor Cyan
Write-Host ""

Write-Host "Следующие шаги:" -ForegroundColor Yellow
Write-Host "1. Перезапусти Claude Code (полностью закрыть и открыть)" -ForegroundColor White
Write-Host "2. В Melonity/Dota 2 нажми 'Reload Scripts'" -ForegroundColor White
Write-Host "3. В Claude Code напиши: 'Проверь статус Melonity bridge'" -ForegroundColor White
Write-Host ""
Write-Host "Документация:" -ForegroundColor Yellow
Write-Host "- README.md - быстрый старт" -ForegroundColor White
Write-Host "- CLAUDE.md - полная документация для AI" -ForegroundColor White
Write-Host "- docs/ - примеры и руководства" -ForegroundColor White
Write-Host ""

if (!$allGood) {
    Write-Host "⚠ Установка завершена с предупреждениями" -ForegroundColor Yellow
    exit 1
}
