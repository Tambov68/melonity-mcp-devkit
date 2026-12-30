<div align="center">

# Melonity DevKit для GPT и Codex

**DevKit 2.7 · Локальный анализ TypeScript и справочник публичного API**

![MCP server](https://img.shields.io/badge/MCP_server-3.4.0-176c55)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9.3-3178c6)
![Node](https://img.shields.io/badge/Node.js-20%2B-43853d)
[![License](https://img.shields.io/badge/license-MIT-666)](LICENSE)

[Установка](#установка) · [ChatGPT](GPT/README.md) · [Codex](#codex) · [Инструменты](docs/analysis.md) · [Пример](docs/examples/verified.ts)

</div>

DevKit помогает проверить сигнатуру, найти объявление унаследованного метода и понять, что сломается при обновлении API. Для статической проверки игра не нужна.

| Где вы работаете | С чего начать |
| --- | --- |
| ChatGPT | [Подготовьте справочники и инструкции](GPT/README.md). Для ответа по файлам достаточно текстовой выгрузки. |
| Codex | [Подключите MCP](#codex), откройте проект и попросите проверить его типы. |
| Терминал или CI | [Соберите сервер](MCP/server/README.md) и запустите проверку типов и тесты. |

## Установка

На Windows установите Node.js 20+ с npm. Для локального MCP потребуется Codex CLI. В PowerShell из корня проекта выполните

```powershell
.\setup.ps1
```

Команда устанавливает зависимости из lock-файла, проверяет типы, собирает сервер, запускает тесты и создаёт файлы в `MCP/server/dist/gpt`. Без флага регистрации настройки Codex остаются прежними. Игровые файлы не затрагиваются.

<details>
<summary>Ручная сборка с npm</summary>

```sh
cd MCP/server
npm ci --ignore-scripts
npm run check:types
npm run build
npm test
npm run gpt
```

</details>

## Codex

Для установки и регистрации одной командой используйте `.\setup.ps1 -RegisterCodex`. Если уже прошли установку, можно зарегистрировать собранный сервер из корня проекта

```powershell
codex mcp add melonity -- node (Resolve-Path .\MCP\server\dist\index.js).Path --no-bridge
codex mcp list
```

Флаг `--no-bridge` отключает игровой мост и чтение его логов. [Справочник по подключению MCP](https://developers.openai.com/codex/mcp/). В репозитории есть [инструкции для Codex](AGENTS.md) и [навык melonity-api](.agents/skills/melonity-api/SKILL.md).

Попробуйте запрос

> $melonity-api Проверь выражение `EntitySystem.GetLocalHero().GetHealth()` через analyze_script. Объясни ошибку и найди исходное объявление GetHealth.

В закреплённой версии `GetLocalHero()` возвращает `Hero | null`. Унаследованный метод [GetHealth объявлен в Entity](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/entity.d.ts#L97). Безопасный доступ сохраняет возможность отсутствия значения.

```ts
const hero = EntitySystem.GetLocalHero();
const health: number | undefined = hero?.GetHealth();
```

## Что проверяет DevKit

| Задача | Инструменты MCP |
| --- | --- |
| Разобрать проект | `analyze_project`, `get_project_health`, `get_call_graph` |
| Найти места для правки | `find_dead_code`, `analyze_performance`, `find_event_leaks`, `preview_code_fix` |
| Сравнить версии | `compare_api_versions`, `detect_breaking_changes`, `generate_migration_plan` |
| Разобраться в API | `explain_api_usage`, `get_api_usage_stats`, `generate_test_cases` |

[Описание инструментов и примеры запросов](docs/analysis.md) · [Проверенные сигнатуры](docs/API/verified.md) · [Все разделы документации](docs/README.md)

## Данные и границы проверки

В [снимке публичного шаблона](MCP/server/catalog/manifest.json) 69 файлов и 26 890 записей, включая 5 581 запись API и 21 309 записей protobuf. Для сборки конкретного проекта сверяйтесь с его `tsconfig.json` и установленными объявлениями через `check_melonity_types`.

Восстановление исходников не завершено. Скрипт Meepo в Dota 2 не проверялся. Результаты типизации и статические наблюдения не подтверждают работоспособность в игре. Архив восстановления и его HTML-превью исключены из текущей версии. Локальная статистика не входит в справочники GPT.

[Участие в проекте](CONTRIBUTING.md) · [Лицензия](LICENSE)
