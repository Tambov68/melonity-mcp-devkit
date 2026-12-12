# Game & Engine API

Глобальные объекты для получения информации об игре и её состоянии.

---

## Engine

Глобальный объект `Engine` предоставляет базовую информацию о клиенте.

### IsInGame(): boolean

Проверяет находится ли игрок в игре (не в меню).

**Returns:** `true` если в матче.

```typescript
OnUpdate() {
    if (!Engine.IsInGame()) {
        return;  // Выходим если не в игре
    }
    
    // Код скрипта для игры
}
```

**Important:** Всегда проверяйте `Engine.IsInGame()` в начале `OnUpdate()` и `OnDraw()`!

### GetCurrentTime(): number

Возвращает текущее время клиента в секундах.

```typescript
const time = Engine.GetCurrentTime();
console.log(`Client time: ${time.toFixed(2)}s`);
```

---

## GameRules

Глобальный объект `GameRules` предоставляет информацию о правилах и состоянии матча.

### GetGameTime(): number

Возвращает игровое время в секундах (с начала матча).

**Note:** Начинается с -90 (pre-horn time), 0:00 это когда крипы спавнятся.

```typescript
const gameTime = GameRules.GetGameTime();
const minutes = Math.floor(gameTime / 60);
const seconds = Math.floor(gameTime % 60);

console.log(`Game time: ${minutes}:${seconds.toString().padStart(2, '0')}`);
```

### GetGameState(): GameState

Возвращает текущее состояние игры.

**GameState values:**
- `Enum.GameState.Init` - инициализация
- `Enum.GameState.WaitForPlayers` - ожидание игроков
- `Enum.GameState.StrategyTime` - время стратегии
- `Enum.GameState.PreGame` - до начала игры (-90s to 0:00)
- `Enum.GameState.Game` - игра идет
- `Enum.GameState.PostGame` - игра закончена

```typescript
const state = GameRules.GetGameState();

if (state === Enum.GameState.PreGame) {
    console.log("Game starting soon...");
} else if (state === Enum.GameState.Game) {
    console.log("Game in progress");
}
```

### IsDayTime(): boolean

Проверяет дневное ли сейчас время.

```typescript
if (GameRules.IsDayTime()) {
    console.log("Day time - better vision");
} else {
    console.log("Night time - reduced vision");
}
```

**Day/Night cycle:**
- Day: 0:00-5:00
- Night: 5:00-10:00
- Цикл повторяется каждые 10 минут

### GetDOTATime(): [number, boolean]

Возвращает игровое время и флаг дня/ночи.

**Returns:** `[time, isDayTime]`

```typescript
const [time, isDay] = GameRules.GetDOTATime();
console.log(`Time: ${time.toFixed(0)}, ${isDay ? "Day" : "Night"}`);
```

---

## Common Patterns

### Game time display

```typescript
OnDraw() {
    if (!Engine.IsInGame()) return;
    
    const gameTime = GameRules.GetGameTime();
    
    // Форматирование времени
    const isNegative = gameTime < 0;
    const absTime = Math.abs(gameTime);
    const minutes = Math.floor(absTime / 60);
    const seconds = Math.floor(absTime % 60);
    
    const sign = isNegative ? "-" : "";
    const timeStr = `${sign}${minutes}:${seconds.toString().padStart(2, '0')}`;
    
    // Цвет в зависимости от дня/ночи
    const color: Color = GameRules.IsDayTime() 
        ? [255, 255, 100, 255]  // Желтый (день)
        : [100, 100, 255, 255]; // Синий (ночь)
    
    const [screenWidth] = Renderer.GetScreenSize();
    Renderer.DrawText([screenWidth / 2 - 50, 10], timeStr, color, 16);
}
```

### Time-based events

```typescript
let runeSpawnNotified = false;

OnUpdate() {
    if (!Engine.IsInGame()) return;
    
    const gameTime = GameRules.GetGameTime();
    
    // Руны спавнятся в 0:00, 2:00, 4:00, ...
    const nextRuneTime = Math.ceil(gameTime / 120) * 120;
    const timeToRune = nextRuneTime - gameTime;
    
    // Уведомление за 10 секунд
    if (timeToRune <= 10 && timeToRune > 9 && !runeSpawnNotified) {
        console.log("Runes spawning in 10 seconds!");
        runeSpawnNotified = true;
    }
    
    if (timeToRune > 10) {
        runeSpawnNotified = false;  // Сбрасываем для следующего спавна
    }
}

OnDraw() {
    if (!Engine.IsInGame()) return;
    
    const gameTime = GameRules.GetGameTime();
    const nextRuneTime = Math.ceil(gameTime / 120) * 120;
    const timeToRune = nextRuneTime - gameTime;
    
    if (timeToRune <= 30) {
        Renderer.DrawText(
            [10, 150],
            `Runes in: ${Math.floor(timeToRune)}s`,
            [255, 255, 0, 255]
        );
    }
}
```

### Roshan timer

```typescript
let roshanDeathTime = 0;

// Вызывать когда Roshan убит
function onRoshanKilled() {
    roshanDeathTime = GameRules.GetGameTime();
    console.log("Roshan killed at", roshanDeathTime);
}

OnDraw() {
    if (!Engine.IsInGame() || roshanDeathTime === 0) return;
    
    const gameTime = GameRules.GetGameTime();
    const timeSinceDeath = gameTime - roshanDeathTime;
    
    // Roshan respawn: 8-11 минут (480-660 seconds)
    const minRespawn = 480;
    const maxRespawn = 660;
    
    if (timeSinceDeath < minRespawn) {
        const timeLeft = minRespawn - timeSinceDeath;
        Renderer.DrawText(
            [10, 180],
            `Roshan respawn: ${Math.floor(timeLeft)}s minimum`,
            [255, 100, 100, 255]
        );
    } else if (timeSinceDeath < maxRespawn) {
        const timeLeft = maxRespawn - timeSinceDeath;
        Renderer.DrawText(
            [10, 180],
            `Roshan UP! (max in ${Math.floor(timeLeft)}s)`,
            [255, 255, 0, 255]
        );
    } else {
        Renderer.DrawText(
            [10, 180],
            `Roshan is UP!`,
            [0, 255, 0, 255]
        );
    }
}
```

### Stack timer

```typescript
OnDraw() {
    if (!Engine.IsInGame()) return;
    
    const gameTime = GameRules.GetGameTime();
    
    // Стаки делаются каждую минуту на :53 секунде
    const secondsInMinute = gameTime % 60;
    const timeToStack = 53 - secondsInMinute;
    
    // Показываем за 10 секунд до стака
    if (timeToStack >= 0 && timeToStack <= 10) {
        const color: Color = timeToStack <= 3 
            ? [255, 0, 0, 255]      // Красный (скоро!)
            : [255, 255, 0, 255];   // Желтый
        
        Renderer.DrawText(
            [10, 210],
            `Stack in: ${Math.floor(timeToStack)}s`,
            color
        );
    }
}
```

### Game phase detection

```typescript
function getGamePhase(): string {
    const gameTime = GameRules.GetGameTime();
    const state = GameRules.GetGameState();
    
    if (state !== Enum.GameState.Game) {
        return "Not in game";
    }
    
    if (gameTime < 0) {
        return "Pre-game";
    } else if (gameTime < 600) {  // 0-10 минут
        return "Early game";
    } else if (gameTime < 1800) {  // 10-30 минут
        return "Mid game";
    } else {
        return "Late game";
    }
}

OnDraw() {
    if (!Engine.IsInGame()) return;
    
    const phase = getGamePhase();
    Renderer.DrawText([10, 240], `Phase: ${phase}`, [200, 200, 200, 255]);
}
```

### Day/Night awareness

```typescript
OnUpdate() {
    if (!Engine.IsInGame()) return;
    
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const isDay = GameRules.IsDayTime();
    
    // Разные стратегии для дня и ночи
    if (!isDay) {
        // Ночью - более осторожная игра
        // Например, держаться ближе к башням
        const towers = EntitySystem.GetTowersList()
            .filter(t => t.IsAlive() && t.GetTeamNum() === hero.GetTeamNum());
        
        if (towers.length > 0) {
            const nearestTower = towers[0];
            const distance = hero.GetDistance2DToEntity(nearestTower);
            
            if (distance > 2000) {
                console.log("Warning: Far from tower during night!");
            }
        }
    }
}

OnDraw() {
    if (!Engine.IsInGame()) return;
    
    // Индикатор дня/ночи
    const isDay = GameRules.IsDayTime();
    const icon = isDay ? "☀" : "🌙";
    const color: Color = isDay ? [255, 255, 100, 255] : [100, 150, 255, 255];
    
    Renderer.DrawText([10, 270], `${icon} ${isDay ? "Day" : "Night"}`, color);
}
```

### Time-based ability usage

```typescript
OnUpdate() {
    if (!Engine.IsInGame()) return;
    
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const gameTime = GameRules.GetGameTime();
    
    // В начале игры (первые 5 минут) - фокус на фарме
    if (gameTime < 300) {
        // Не используем ультимейт на крипах
        // ...
    }
    
    // После 20 минут - более агрессивная игра
    if (gameTime > 1200) {
        // Автоматическое использование offensive items
        // ...
    }
}
```

### Client FPS / Performance monitoring

```typescript
let lastFrameTime = 0;
let fps = 0;

OnDraw() {
    const currentTime = Engine.GetCurrentTime();
    const deltaTime = currentTime - lastFrameTime;
    
    if (deltaTime > 0) {
        fps = 1 / deltaTime;
    }
    
    lastFrameTime = currentTime;
    
    // Показываем FPS
    Renderer.DrawText(
        [10, 300],
        `FPS: ${Math.floor(fps)}`,
        [200, 200, 200, 255]
    );
    
    // Предупреждение при низком FPS
    if (fps < 30) {
        Renderer.DrawText(
            [10, 320],
            `⚠ Low FPS!`,
            [255, 100, 100, 255]
        );
    }
}
```

---

## Tips & Best Practices

1. **Always check Engine.IsInGame() first:**
```typescript
OnUpdate() {
    if (!Engine.IsInGame()) return;
    // Остальной код
}
```

2. **Cache game state when possible:**
```typescript
// Плохо - вызываем каждый кадр
OnDraw() {
    if (GameRules.IsDayTime()) { ... }
    if (GameRules.IsDayTime()) { ... }
    if (GameRules.IsDayTime()) { ... }
}

// Хорошо - кешируем
OnDraw() {
    const isDay = GameRules.IsDayTime();
    if (isDay) { ... }
    if (isDay) { ... }
    if (isDay) { ... }
}
```

3. **Use game time for timers, not Date.now():**
```typescript
// Плохо - Date.now() не паузится когда игра на паузе
const realTime = Date.now();

// Хорошо - GameRules.GetGameTime() учитывает паузу
const gameTime = GameRules.GetGameTime();
```

4. **Adjust behavior based on game phase:**
```typescript
const gameTime = GameRules.GetGameTime();

if (gameTime < 600) {
    // Early game - фокус на фарме
} else if (gameTime < 1800) {
    // Mid game - групповые файты
} else {
    // Late game - осторожная игра
}
```

---

## Common Game Timings

```typescript
// Pre-game
// -90s to 0:00 - стратегия, покупка предметов

// 0:00 - крипы спавнятся
// 0:30 - первый крип встречается на лайне

// Руны
// 0:00 - bounty runes
// 2:00 - bounty + power runes
// 4:00, 6:00, ... - bounty + power runes каждые 2 минуты

// Стаки нейтралов - каждую минуту на :53 секунде

// День/ночь цикл
// 0:00-5:00 - день
// 5:00-10:00 - ночь
// Повторяется каждые 10 минут

// Roshan respawn: 8-11 минут после смерти
```

---

## See Also
- [EntitySystem API](./entitysystem.md) - получение объектов в игре
- [Entity API](./entity.md) - работа с entities
