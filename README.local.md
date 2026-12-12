# Melonity MCP Development Kit

**Автономный пакет для разработки скриптов Melonity (Dota 2) с помощью AI**

## Что это?

Полный набор инструментов для работы с Melonity через MCP (Model Context Protocol):
- ✅ **MCP Server** - готовый к использованию сервер для AI
- ✅ **Runtime Bridge** - связь между AI и игрой
- ✅ **Полная документация API** - все классы, методы, примеры
- ✅ **Примеры скриптов** - от простых до продвинутых
- ✅ **Автоматическая установка** - один скрипт setup

## Быстрый старт

### 1. Установка (автоматически)

```powershell
cd C:\Melonity\dev\mcp-server
.\setup.ps1
```

Скрипт автоматически:
- Скопирует MCP server в правильное место
- Настроит `.claude.json` для Claude Code
- Установит runtime bridge в Melonity scripts
- Проверит работоспособность

### 2. Перезапустить Claude Code

Закрыть и открыть Claude Code заново.

### 3. Проверить статус

В Claude Code напиши:
```
Проверь статус Melonity bridge
```

AI должен ответить что bridge online с 6 доступными tools.

## Структура проекта

```
mcp-server/
├── docs/
│   ├── API/                        # Полная документация Melonity API
│   │   ├── entitysystem.md         # EntitySystem - получение объектов
│   │   ├── entity.md               # Entity, NPC классы
│   │   ├── renderer.md             # Renderer - отрисовка
│   │   ├── input.md                # Input - клавиатура/мышь
│   │   ├── ability.md              # Ability - способности героев
│   │   ├── item.md                 # Item - предметы
│   │   └── game.md                 # GameRules, Engine
│   └── examples/                   # Примеры скриптов
│       ├── 01-simple-healthbar.ts  # Простой HP бар над героями
│       ├── 02-enemy-detector.ts    # Детектор врагов в радиусе
│       ├── 03-hero-info.ts         # Информация о своем герое
│       ├── 04-lasthit-helper.ts    # Помощник для добивания крипов
│       └── 05-combo-executor.ts    # Автоматическое выполнение комбо
├── MCP/
│   ├── server/                     # MCP server (Node.js)
│   └── runtime/                    # Runtime bridge (TypeScript source)
├── .claude/
│   └── SKILL.md                    # Claude Code skill для быстрого доступа
├── CLAUDE.md                       # Инструкции для AI (главный файл)
├── README.md                       # Этот файл
└── setup.ps1                       # Автоматическая установка
```

## Для разработчиков

### Создание нового скрипта

AI знает как создавать скрипты. Просто скажи:
```
Создай скрипт для автоматического использования abilities когда враг в радиусе
```

AI:
1. Прочитает документацию API
2. Создаст TypeScript файл
3. Скомпилирует его
4. Скопирует в Melonity scripts
5. Протестирует работоспособность

### Доступные MCP Tools

**Runtime Tools** (выполняются в игре):
- `ping` - проверка соединения
- `get_heroes` - информация о героях
- `get_entity_list` - список entities
- `get_entities_name` - имена entities
- `get_entities_position` - позиции
- `reload_scripts` - перезагрузка скриптов

**Documentation Tools** (поиск в документации):
- `search_melonity_docs` - поиск в официальной документации
- `get_melonity_doc` - получить страницу документации
- `search_official_melonity_template` - поиск в official template
- `get_melonity_api_declaration` - получить declaration файл

**Project Tools** (работа с кодом):
- `inspect_melonity_project` - анализ структуры проекта
- `read_melonity_project_file` - чтение файла
- `search_melonity_project` - поиск в проекте
- `check_melonity_types` - проверка TypeScript типов
- `validate_melonity_api_usage` - проверка API вызовов

## Технические детали

### Архитектура

```
Claude Code (AI)
    ↓ MCP Protocol (stdio)
MCP Server (Node.js)
    ↓ Embedded Commands
Runtime Bridge (JavaScript в Melonity)
    ↓ Melonity API
Dota 2 Game
```

### Как это работает

1. **AI делает запрос** через MCP tool (например, `get_heroes`)
2. **MCP Server** встраивает команду в `melonity-bridge.js`
3. **Melonity автоматически перезагружает** скрипт (~3-5 сек)
4. **Runtime Bridge выполняет** команду и пишет результат в лог
5. **MCP Server читает** результат из лога
6. **AI получает** данные и использует их

### Latency

- **Текущий:** ~3-5 секунд на команду (reload time)
- **Ограничение:** Melonity блокирует HTTP к localhost
- **Решение:** Embedded commands approach (работает но медленный)

## Известные проблемы

### HTTP Request блокировка

**Проблема:** Melonity блокирует все HTTP запросы к localhost/локальным IP.

**Решение:** Используется file-based IPC через embedded commands.

### Latency

**Проблема:** Каждая команда требует ~3-5 сек (reload time).

**Workaround:** Не подходит для high-frequency операций. Используй для:
- Получения информации
- Редких команд
- Разработки/тестирования

**Не используй для:** real-time combat, быстрых decision loops.

## Примеры скриптов

Готовые примеры в `docs/examples/`:

### Простые примеры

**01-simple-healthbar.ts** - показывает HP над всеми героями с цветовой индикацией
```typescript
// Зеленый > 70% HP, желтый 30-70%, красный < 30%
// Показывает имя героя, HP и уровень
```

**02-enemy-detector.ts** - алерт когда враги в радиусе 1200
```typescript
// Показывает количество врагов, их имена, дистанцию и HP
// Рисует круг радиуса детекции
```

**03-hero-info.ts** - детальная информация о своем герое
```typescript
// HP/Mana, атрибуты, боевые характеристики, защита
// Статусы (stunned, silenced, moving, attacking)
// Список предметов с cooldown и зарядами
```

### Продвинутые примеры

**04-lasthit-helper.ts** - помощник для добивания крипов
```typescript
// Показывает когда крипа можно убить одним ударом
// Учитывает броню и предсказывает время полета снаряда
// HP бары с порогом добивания
```

**05-combo-executor.ts** - автоматическое выполнение комбо (Lina)
```typescript
// Eul's -> Light Strike Array -> Dragon Slave -> Laguna Blade
// Показывает статус выполнения и доступность способностей
// Hotkey активация (T на цель под курсором)
```

## API Документация

Полная документация в `docs/API/`:

- **entitysystem.md** - получение героев, крипов, рун, башен (GetLocalHero, GetHeroesList, etc.)
- **entity.md** - базовые классы Entity/NPC (GetHealth, GetAbilities, GetItems, IsStunned, etc.)
- **renderer.md** - рисование на экране (DrawText, DrawLine, DrawRect, DrawCircle)
- **input.md** - клавиатура/мышь (IsKeyDown, GetCursorPosition, GetWorldCursorPos)
- **ability.md** - способности (CanCast, GetCooldown, CastTarget, CastPosition)
- **item.md** - предметы (аналогично ability, GetCurrentCharges)
- **game.md** - игра и время (GetGameTime, IsDayTime, GetGameState)

## Примеры использования

### Простой запрос в AI

```
Получи список всех героев в игре
```

AI автоматически:
1. Вызовет `get_heroes` tool
2. Получит данные
3. Покажет форматированный результат

### Создание скрипта

```
Создай скрипт который показывает HP всех героев на экране
```

AI:
1. Изучит Entity/Hero API из docs/API/
2. Посмотрит пример 01-simple-healthbar.ts
3. Создаст TypeScript файл с OnDraw callback
4. Использует Renderer для отрисовки
5. Скомпилирует и установит

### Отладка

```
Проверь почему мой скрипт не работает
```

AI:
1. Прочитает твой код
2. Запустит `check_melonity_types`
3. Проверит API usage против документации
4. Укажет на ошибки

## Поддержка

**Документация API:** `docs/API/` - 7 файлов с полным описанием всех классов и методов

**Примеры скриптов:** `docs/examples/` - 5 рабочих примеров от простых до продвинутых

**Инструкции для AI:** `CLAUDE.md` - полное руководство для AI по работе с Melonity

**Claude Code Skill:** Набери `/melonity` в Claude Code для быстрого доступа к документации

**GitHub:** https://github.com/melonity-public/template-custom-scripts

## Автор

Разработано для того чтобы AI мог нормально работать с Melonity без постоянных вопросов "а как это сделать?".

**Основано на:**
- Melonity official template
- MCP Protocol (Anthropic)
- Claude Code

---

**Версия:** 1.0.0  
**Дата:** 2026-12-12  
**Игра:** #dota2
