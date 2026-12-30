# Проверенные сигнатуры Melonity

Локальный поиск использует [объявления официального шаблона на коммите b8a7fa9](https://github.com/melonity-public/template-custom-scripts/tree/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations). Он доступен сразу после сборки MCP-сервера. Игра и подключение к интернету для запроса не требуются.

## Поиск через MCP

Вызовите `search_melonity_api_catalog` с аргументами

```json
{ "query": "Menu.AddMultiSelect", "maxResults": 3 }
```

Можно искать по полному имени, отдельному члену или нескольким словам, например `GetLocalHero`, `MenuOptionChange.newValue` или `AddMultiSelect boolean[]`. Регистр не важен. Точное имя идёт первым. Для `Renderer.SetDrawColor` видны обе перегрузки. По умолчанию возвращается до 8 результатов, допустимый предел от 1 до 20.

В ответе есть репозиторий, коммит, общее число совпадений и список результатов. У каждой записи есть имя владельца, имя члена, сигнатура, файл, номер строки и ссылка на исходное объявление. Строка указывает на начало объявления, в том числе для многострочных методов.

В срезе 626 записей по 18 именам. Классы перечислены с собственными членами. Унаследованный метод ищите по имени без класса или по его базовому классу.

| Файл | Имена |
| --- | --- |
| [menu.d.ts](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/menu.d.ts) | Menu, MenuOption, MenuOptionChange, MenuOptionChangeCallback |
| [renderer.d.ts](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/renderer.d.ts) | Renderer, Image, Font |
| entity_system.d.ts | EntitySystem |
| entity.d.ts | Entity, NPC, Hero, Ability, Item |
| vector.d.ts | Vector, Vector2 |
| color.d.ts | Color |
| input.d.ts | Input |
| game_rules.d.ts | GameRules |

## Типы значений меню

| Метод | Параметры после пути и имени | Результат |
| --- | --- | --- |
| `Menu.AddToggle` | `defaultValue: boolean` | `MenuOption<boolean>` |
| `Menu.AddSlider` | `minValue: number, maxValue: number, defaultValue: number, step?: number` | `MenuOption<number>` |
| `Menu.AddComboBox` | `values: string[], defaultValueIndex: number` | `MenuOption<number>` |
| `Menu.AddMultiSelect` | `images: string[], defaultState: boolean[] \| boolean, reservedSlots?: number` | `MenuOption<boolean[]>` |
| `Menu.AddInputBox` | `defaultValue: string` | `MenuOption<string>` |

У `Menu.AddToggleBlock` второй аргумент — массив имён. Метод возвращает `MenuOption<boolean[]>`. Для нескольких вариантов результат содержит флаги по позициям. У `AddComboBox` значение представляет индекс.

```ts
const option = Menu.AddToggle(["DevKit"], "Show labels", true);
option.OnChange(({ oldValue, newValue, index }) => {
  // Оба значения имеют тип boolean. index указывает на саму опцию.
  if (oldValue !== newValue) index.SetTip(newValue ? "Visible" : "Hidden");
});
```

Параметр обработчика `OnChange` имеет тип `MenuOptionChange<T>`. Его поля описаны в [menu.d.ts](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/menu.d.ts#L1). Необязательный аргумент `initCall` задаёт начальный вызов. Для `Menu.GetOption<T>` тип результата включает `null`. При пропуске `T` в этом срезе по умолчанию используется `any`.

## Проверка значений

- [EntitySystem.GetLocalHero()](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/entity_system.d.ts#L163) возвращает `Hero | null`. У `GetByIndex<T>` и `GetByHandle<T>` тоже возможен `null`. Аргумент типа не проверяет класс объекта во время выполнения.
- [Renderer.LoadImage](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/renderer.d.ts#L393) возвращает `Image`. Проверку готовности даёт `image.IsLoaded()`. У `image.GetSize()` и `Renderer.GetScreenSize()` результат представляет пару чисел.
- `MenuOption.SetImage` принимает строку пути. `MenuOption.SetOrdering` принимает число. Оба метода возвращают текущий объект.

## Если нет совпадений

Срез охватывает выбранные части шаблона. При расхождениях сверьте объявления в своём проекте. Для просмотра другой версии доступны сетевые инструменты `get_melonity_api_declaration` и `search_official_melonity_template`. Переменная `MELONITY_TEMPLATE_REF` влияет на сетевые запросы. Версия встроенного справочника фиксирована при сборке.

[Проверка и обновление справочника](../../MCP/server/README.md#api-catalog)
