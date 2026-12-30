# Melonity Full MCP

Локальный MCP-сервер для разработки Melonity-скриптов. Он объединяет поиск по официальной документации и шаблону, безопасные инструменты анализа локального проекта и опциональный Runtime Bridge для работающего локального клиента.

## Требования

- Node.js 20 или новее.
- npm.
- Codex CLI, Codex IDE extension или Codex Desktop с поддержкой локальных STDIO MCP-серверов.
- Интернет для поиска по `docs.melonity.gg` и публичному GitHub-репозиторию.
- Локальный проект должен содержать `tsconfig.json` и локальный `typescript`, если нужна проверка типов.

## Установка

Открой терминал в этой папке:

```powershell
npm install
npm run build
```

Проверить вспомогательные функции:

```powershell
npm test
```

Запустить сервер вручную:

```powershell
npm start
```

При ручном запуске процесс будет ждать MCP-сообщения через STDIO. Это нормально; обычный текстовый вывод в stdout не используется.

## Подключение к Codex

Из этой папки можно зарегистрировать сервер командой:

```powershell
codex mcp add melonity -- node "$((Resolve-Path .).Path)\dist\index.js"
```

Если команда с PowerShell-подстановкой неудобна, используй абсолютный путь:

```powershell
codex mcp add melonity -- node "C:\path\to\melonity-script-developer\MCP\server\dist\index.js"
```

Альтернатива — добавить в `%USERPROFILE%\.codex\config.toml`:

```toml
[mcp_servers.melonity]
command = "node"
args = ["C:\\path\\to\\melonity-script-developer\\MCP\\server\\dist\\index.js"]
startup_timeout_sec = 20
tool_timeout_sec = 60
```

После подключения перезапусти Codex или обнови список MCP-инструментов. Проверь наличие сервера через `codex mcp list` или `/mcp`.

## Runtime Bridge (опционально)

Runtime Bridge повторяет архитектурный принцип qMCP: клиент Melonity публикует manifest инструментов, MCP-сервер динамически добавляет их в список MCP tools, вызовы попадают в очередь, выполняются в `OnUpdate`, а результат возвращается в MCP.

1. Сгенерируй токен для этой установки: `node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"`.
2. Установи его как `MELONITY_BRIDGE_TOKEN` в окружении MCP-сервера или сохрани в локальном `MCP/server/bridge-token.txt`. Переменная окружения имеет приоритет.
3. Скопируй `MCP/runtime/melonity-bridge.ts` в `src/` официального Melonity template, собери и загрузи локальный скрипт. В самом файле токена нет: укажи его в меню скрипта, опция `Melonity MCP > Runtime Bridge > Bridge token`. Значение сохраняется в локальной конфигурации клиента.
4. В Codex config добавь `env = { MELONITY_BRIDGE_TOKEN = "..." }` в секцию `[mcp_servers.melonity]`.
5. Перезапусти MCP и проверь `bridge_status`.

Сервер слушает только `127.0.0.1:14000` (изменяется `MELONITY_BRIDGE_PORT`), требует Bearer token, отклоняет browser Origin и тела запросов больше 1 MB. Токен сравнивается по SHA-256-отпечатку через `timingSafeEqual`. Сервер не запускает bridge, если токен отсутствует, короче 32 символов, содержит пробелы или совпадает с выведенным общим токеном 3.0.0. Не выставляй порт наружу. Встроенные runtime-инструменты чтения игрового состояния read-only; `reload_scripts` перезагружает локальные скрипты. В этой версии нет встроенных инструментов отправки игровых приказов. Подробности: [`../../references/runtime-bridge.md`](../../references/runtime-bridge.md) (в Skill bundle — `references/runtime-bridge.md`).

Проверить клиентский bridge sample на test-only объявлениях официального API можно командой `npx tsc --noEmit -p ../runtime/tsconfig.test.json`. Эти объявления не заменяют `declarations/` установленного Melonity template.

## Инструменты

<a id="api-catalog"></a>

### Встроенный справочник

`search_melonity_api_catalog` ищет по сигнатурам из выбранных публичных объявлений. Пример запроса — `{"query":"MenuOption.OnChange","maxResults":3}`. Этот инструмент работает локально. [Имена, типы и ограничения поиска](../../docs/API/verified.md) описаны в руководстве.

Для проверки из каталога `MCP/server` используйте команды

```powershell
npm ci
npm run check:types
npm run build
npm test
```

Для сверки с источником понадобится локальная копия [официального шаблона](https://github.com/melonity-public/template-custom-scripts) с коммитом, указанным в генераторе.

```powershell
npm run catalog -- C:/path/to/template-custom-scripts --check
```

Генератор использует Git и TypeScript из зависимостей разработки. Он читает файлы объявлений из заданного коммита, без незакоммиченных изменений. Обычная сборка работает с готовым индексом. Для смены версии обновите SHA в `scripts/generate-api-catalog.mjs`, выполните ту же команду без `--check`, сверьте изменения сигнатур и ссылок в документации, затем повторите проверки.

### Документация и официальный шаблон

- `search_melonity_docs` — поиск по официальным страницам `docs.melonity.gg/en/`.
- `get_melonity_doc` — чтение конкретной официальной страницы документации.
- `search_official_melonity_template` — поиск по официальному TypeScript-шаблону, декларациям и примерам.
- `get_melonity_api_declaration` — получение точного `.d.ts` из `declarations/` официального шаблона.

### Локальная разработка

- `inspect_melonity_project` — структура проекта, package.json, tsconfig и локальные объявления.
- `search_melonity_project` — поиск по исходникам проекта.
- `read_melonity_project_file` — чтение файла внутри указанной папки проекта.
- `check_melonity_types` — запуск локального `tsc --noEmit`; npm scripts и игровой код не запускаются.
- `validate_melonity_api_usage` — эвристическая сверка вызовов `Namespace.Method()` с актуальными официальными декларациями.
- `diagnose_melonity_error` — классификация ошибок компиляции и runtime-логов.

## Переменные окружения

- `MELONITY_BRIDGE_TOKEN` — общий bearer token для включения Runtime Bridge; минимум 32 символа, обязателен уникальный для каждой установки. Общий токен версии 3.0.0 выведен из обращения и отвергается.
- `MELONITY_BRIDGE_PORT` — необязательный localhost HTTP порт; по умолчанию `14000`.

- `GITHUB_TOKEN` — необязательный GitHub token для увеличения лимита GitHub API. Достаточно read-only доступа к публичным данным.
- `MELONITY_TEMPLATE_REF` — необязательная ветка или tag официального репозитория шаблона; по умолчанию `main`.

Не передавай токены в аргументах MCP-инструментов. Bridge token задаётся в меню клиентского bridge-скрипта и в окружении MCP-сервера; не публикуй и не коммить эти значения.

## Границы безопасности и точности

- Сервер читает только публичные официальные страницы Melonity и публичный официальный шаблон.
- Для локальных файлов указывай абсолютный путь к корню проекта. Символьные ссылки и скрытые папки пропускаются; traversal за пределы проекта блокируется. Чтение типовых секретных файлов (`.env`, `.npmrc`, ключи и credentials) запрещено.
- Инструменты анализа проекта и документации объявлены read-only. Runtime tools вызывают только handlers, явно зарегистрированные локальным bridge-скриптом; встроенные tools читают игровое состояние, а `reload_scripts` перезагружает локальные скрипты. Сервер не редактирует файлы и не запускает пользовательские npm scripts, webpack или Dota 2.
- `check_melonity_types` запускает только локальный TypeScript compiler с `--noEmit`.
- Runtime Bridge — отдельный канал; его фактическая доступность проверяется в установленном клиенте. Наличие HTTP declarations само по себе не доказывает, что конкретная версия клиента разрешает все localhost-запросы.
- `validate_melonity_api_usage` — эвристика для вызовов namespace/class контейнеров, а не полный TypeScript type checker.
- Официальная ветка `main` может отличаться от API установленной версии клиента. В результатах указывается commit SHA.
- `umbrella-lua` не используется как источник Melonity API. Он остаётся справочником алгоритмов и исходной логики.

## Сведения о проверках

Тесты `tests/core.test.ts` проверяют HTML extraction, поиск, извлечение API-членов, блокировку path traversal и диагностику. Полная сборка MCP-сервера требует установки зависимостей через `npm install`.
