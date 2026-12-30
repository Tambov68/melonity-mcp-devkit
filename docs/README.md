# Melonity Development Kit - Documentation

Добро пожаловать в документацию для разработки скриптов Melonity (Dota 2).

## Быстрые ссылки

- 📖 **[API Reference](./API/)** - справочник и примеры
- 💡 **[Examples](./examples/)** - готовые примеры скриптов
- 🤖 **[CLAUDE.md](../CLAUDE.md)** - инструкции для AI
- ⚡ **[README.md](../README.md)** - установка и quick start

---

## 📚 API Documentation

Начните с [проверенных сигнатур и локального поиска](./API/verified.md). Остальные руководства могут содержать примеры для других версий API.

| Файл | Описание |
|------|----------|
| [entitysystem.md](./API/entitysystem.md) | Получение объектов в игре (GetLocalHero, GetHeroesList, GetCreepsList, etc.) |
| [entity.md](./API/entity.md) | Базовые классы Entity/ModelEntity/NPC (позиция, здоровье, атрибуты, способности) |
| [renderer.md](./API/renderer.md) | Отрисовка на экране (текст, линии, прямоугольники, круги) |
| [input.md](./API/input.md) | Клавиатура и мышь (IsKeyDown, GetCursorPosition, GetWorldCursorPos) |
| [ability.md](./API/ability.md) | Способности героев (CanCast, GetCooldown, CastTarget, CastPosition) |
| [item.md](./API/item.md) | Предметы в инвентаре (аналогично ability + GetCurrentCharges) |
| [game.md](./API/game.md) | Игровое время и состояние (GetGameTime, IsDayTime, GetGameState) |

---

## 💡 Examples

Готовые рабочие примеры скриптов:

### Простые примеры (для начинающих)

**[01-simple-healthbar.ts](./examples/01-simple-healthbar.ts)**
- Показывает HP над всеми героями
- Цветовая индикация (зеленый/желтый/красный)
- Отображает имя героя и уровень

**[02-enemy-detector.ts](./examples/02-enemy-detector.ts)**
- Детектор врагов в радиусе 1200 units
- Алерт при обнаружении врагов
- Список с именами, дистанцией и HP

**[03-hero-info.ts](./examples/03-hero-info.ts)**
- Детальная информация о своем герое
- HP/Mana, атрибуты, боевые характеристики
- Список предметов с cooldown и зарядами

### Продвинутые примеры

**[04-lasthit-helper.ts](./examples/04-lasthit-helper.ts)**
- Помощник для добивания крипов
- Показывает когда крип умрет от одного удара
- Учитывает броню и время полета снаряда
- HP бары с порогом добивания

**[05-combo-executor.ts](./examples/05-combo-executor.ts)**
- Автоматическое выполнение комбо способностей
- Пример: Lina combo (Eul's → LSA → Dragon Slave → Laguna)
- Hotkey активация (T на цель под курсором)
- Показывает статус выполнения

---

## 🚀 Как использовать

### Для AI ассистентов (Claude, ChatGPT, etc.)

1. **Прочитай [CLAUDE.md](../CLAUDE.md)** - полные инструкции по работе с Melonity
2. **Изучи API Reference** в папке API/
3. **Посмотри Examples** чтобы понять паттерны
4. **Создай скрипт** используя полученные знания

### Для разработчиков

1. **Установи** через `setup.ps1` (см. [README.md](../README.md))
2. **Изучи примеры** в папке examples/
3. **Используй API Reference** при написании кода
4. **Компилируй TypeScript** → JavaScript для Melonity

---

## 📖 Основные концепции

### Script Structure

Каждый Melonity скрипт имеет структуру:

```typescript
let MyScript: ScriptDescription = {};

MyScript.OnScriptLoad = () => {
    // Инициализация (вызывается один раз)
};

MyScript.OnUpdate = () => {
    // Вызывается каждый кадр (~60 FPS)
    // Используй для логики, проверок, автоматических действий
};

MyScript.OnDraw = () => {
    // Вызывается каждый кадр для отрисовки
    // Используй Renderer здесь
};

RegisterScript(MyScript, "My Script Name");
```

### Иерархия классов

```
Entity                    // Базовый класс для всех объектов
  └─ ModelEntity          // Объекты с визуальной моделью
      └─ NPC              // Юниты (крипы, герои, нейтралы)
          └─ Hero         // Герои игроков
```

### Типичный workflow

1. **Получить объекты**: `EntitySystem.GetLocalHero()`, `EntitySystem.GetHeroesList()`
2. **Проверить состояние**: `hero.IsAlive()`, `hero.IsDormant()`, `ability.CanCast()`
3. **Выполнить действие**: `ability.CastTarget(enemy)`, `item.CastNoTarget()`
4. **Отрисовать UI**: `Renderer.DrawText()`, `Renderer.DrawCircle()`

### Важные проверки

```typescript
OnUpdate() {
    // 1. Проверка что мы в игре
    if (!Engine.IsInGame()) return;
    
    // 2. Получение локального героя
    const hero = EntitySystem.GetLocalHero();
    if (!hero || !hero.IsAlive()) return;
    
    // 3. Проверка объектов на dormant (вне зоны видимости)
    if (enemy.IsDormant()) return;
    
    // 4. Проверка возможности использования способности
    if (ability && ability.CanCast()) {
        ability.CastTarget(target);
    }
}
```

---

## 🔧 Troubleshooting

**Скрипт не загружается:**
- Проверь console.log в melonity.log
- Убедись что RegisterScript вызывается
- Проверь синтаксис TypeScript

**Способности не кастуются:**
- Всегда проверяй `ability.CanCast()` перед использованием
- Проверь что герой не застанен/засайленсен
- Убедись что достаточно маны

**Низкий FPS:**
- Не делай тяжелые операции в OnDraw
- Кешируй результаты GetHeroesList, GetCreepsList
- Используй фильтры (IsDormant, IsAlive) рано

**Entity не видны:**
- Проверь `entity.IsDormant()` - true если в тумане войны
- Используй WorldToScreen и проверяй результат `onScreen`

---

## 🎯 Best Practices

1. **Всегда проверяй `Engine.IsInGame()`** в начале OnUpdate/OnDraw
2. **Проверяй `IsDormant()`** перед работой с entity
3. **Используй `CanCast()`** перед использованием ability/item
4. **Кешируй результаты** тяжелых операций (GetHeroesList, etc.)
5. **Не спамь команды** - используй debounce/throttle для hotkeys
6. **Пиши комментарии** для сложной логики
7. **Тестируй в игре** - не все работает как ожидается

---

## 📝 TypeScript Tips

```typescript
// 1. Используй типы
const hero: Hero = EntitySystem.GetLocalHero();
const abilities: Ability[] = hero.GetAbilities();

// 2. Проверяй на null/undefined
if (!hero) return;
if (!ability) return;

// 3. Фильтруй массивы
const enemies = heroes.filter(h => {
    return h.GetTeamNum() !== myTeam && 
           !h.IsDormant() && 
           h.IsAlive();
});

// 4. Сортируй по критерию
enemies.sort((a, b) => {
    return hero.GetDistance2DToEntity(a) - hero.GetDistance2DToEntity(b);
});

// 5. Используй constants
const DETECTION_RADIUS = 1200;
const HP_THRESHOLD = 0.3;
const CAST_KEY = Enum.ButtonCode.KEY_T;
```

---

## 🔗 Полезные ссылки

- **Melonity Official Template**: https://github.com/melonity-public/template-custom-scripts
- **Melonity Documentation**: https://melonity.dev/docs
- **MCP Protocol**: https://github.com/anthropics/anthropic-sdk-python/tree/main/mcp

---

**Версия документации:** 1.0.0  
**Последнее обновление:** 2026-12-12  
**Для:** Melonity Dota 2 scripting platform
