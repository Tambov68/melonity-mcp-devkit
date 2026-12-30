# Renderer API

Глобальный объект для рисования на экране.

## Проверка версии

В [официальном срезе](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/renderer.d.ts#L381) метод `Renderer.DrawText` принимает `font, x, y, text`. У `Renderer.SetDrawColor` две перегрузки. Примеры ниже с другими аргументами относятся к иным версиям или обёрткам. Для проверки имени и типов используйте [локальный справочник](./verified.md).

## Overview

`Renderer` предоставляет функции для отрисовки текста, линий, прямоугольников, кругов и других фигур.

**Important:** Все Renderer функции должны вызываться ТОЛЬКО в `OnDraw()` callback!

## Screen Info

### GetScreenSize(): [number, number]

Возвращает размер экрана в пикселях.

**Returns:** `[width, height]`

```typescript
const [screenWidth, screenHeight] = Renderer.GetScreenSize();
console.log(`Resolution: ${screenWidth}x${screenHeight}`);

// Центр экрана
const centerX = screenWidth / 2;
const centerY = screenHeight / 2;
```

---

## Drawing Functions

### DrawText

#### DrawText(position: Vector2D, text: string, color: Color, size?: number): void

Рисует текст в указанной позиции.

**Parameters:**
- `position` - `[x, y]` позиция в пикселях (левый верхний угол текста)
- `text` - строка для отображения
- `color` - `[r, g, b, a]` где каждое значение 0-255
- `size` - размер шрифта (опционально, по умолчанию ~12)

```typescript
// Простой текст
Renderer.DrawText([100, 100], "Hello World!", [255, 255, 255, 255]);

// Больший размер
Renderer.DrawText([100, 150], "BIG TEXT", [255, 100, 100, 255], 20);

// Полупрозрачный
Renderer.DrawText([100, 200], "Faded", [255, 255, 255, 128], 14);
```

**Common colors:**
```typescript
const WHITE: Color = [255, 255, 255, 255];
const RED: Color = [255, 0, 0, 255];
const GREEN: Color = [0, 255, 0, 255];
const BLUE: Color = [0, 0, 255, 255];
const YELLOW: Color = [255, 255, 0, 255];
const TRANSPARENT: Color = [255, 255, 255, 0];
```

---

### DrawLine

#### DrawLine(start: Vector2D, end: Vector2D, color: Color, thickness?: number): void

Рисует линию между двумя точками.

**Parameters:**
- `start` - `[x, y]` начальная точка
- `end` - `[x, y]` конечная точка
- `color` - цвет линии
- `thickness` - толщина в пикселях (опционально)

```typescript
// Горизонтальная линия
Renderer.DrawLine([100, 300], [400, 300], [255, 0, 0, 255]);

// Толстая линия
Renderer.DrawLine([100, 350], [400, 350], [0, 255, 0, 255], 3);

// Крестик
const centerX = 200;
const centerY = 200;
const size = 20;
Renderer.DrawLine(
    [centerX - size, centerY - size],
    [centerX + size, centerY + size],
    [255, 255, 0, 255], 2
);
Renderer.DrawLine(
    [centerX + size, centerY - size],
    [centerX - size, centerY + size],
    [255, 255, 0, 255], 2
);
```

---

### DrawRect

#### DrawRect(position: Vector2D, size: Vector2D, color: Color): void

Рисует заполненный прямоугольник.

**Parameters:**
- `position` - `[x, y]` левый верхний угол
- `size` - `[width, height]` размер
- `color` - цвет заливки

```typescript
// Простой прямоугольник
Renderer.DrawRect([100, 100], [200, 50], [100, 100, 255, 200]);

// HP bar example
const hp = hero.GetHealth();
const maxHp = hero.GetMaxHealth();
const barWidth = 200;
const barHeight = 20;
const hpPercent = hp / maxHp;

// Фон (черный)
Renderer.DrawRect([100, 400], [barWidth, barHeight], [0, 0, 0, 200]);

// HP (зеленый)
Renderer.DrawRect(
    [100, 400],
    [barWidth * hpPercent, barHeight],
    [0, 255, 0, 255]
);
```

#### DrawRectOutline(position: Vector2D, size: Vector2D, color: Color, thickness?: number): void

Рисует контур прямоугольника.

```typescript
// Рамка вокруг области
Renderer.DrawRectOutline([100, 100], [200, 150], [255, 255, 255, 255], 2);
```

---

### DrawCircle

#### DrawCircle(position: Vector, radius: number, color: Color): void

Рисует круг в МИРОВЫХ координатах (не экранных!).

**Parameters:**
- `position` - `[x, y, z]` 3D позиция в мире
- `radius` - радиус в игровых единицах
- `color` - цвет

```typescript
// Круг вокруг героя
const heroPos = hero.GetAbsOrigin();
Renderer.DrawCircle(heroPos, 500, [255, 0, 0, 100]);

// Radius indicator для способности
const abilityRange = 1200;
Renderer.DrawCircle(
    localHero.GetAbsOrigin(),
    abilityRange,
    [100, 150, 255, 150]
);
```

**Use cases:**
- Attack/ability range indicators
- Detection radius visualization
- AOE spell preview

---

### DrawCircleOnMinimap

#### DrawCircleOnMinimap(position: Vector, radius: number, color: Color): void

Рисует круг на миникарте.

```typescript
// Пинг на миникарте
Renderer.DrawCircleOnMinimap(hero.GetAbsOrigin(), 300, [255, 0, 0, 200]);
```

---

### DrawPolygon

#### DrawPolygon(points: Vector[], color: Color): void

Рисует многоугольник по точкам в мировых координатах.

```typescript
// Треугольник
const point1: Vector = [0, 0, 0];
const point2: Vector = [100, 0, 0];
const point3: Vector = [50, 100, 0];

Renderer.DrawPolygon([point1, point2, point3], [255, 255, 0, 150]);
```

---

## World to Screen Conversion

Объекты в игре имеют метод `WorldToScreen()`, но можно конвертировать любую точку:

```typescript
// Через entity
const [screenX, screenY, visible] = hero.WorldToScreen();

// Произвольная точка в мире
const worldPos: Vector = [1000, 2000, 128];
// Renderer не имеет WorldToScreen для произвольных точек,
// используйте entity.WorldToScreen()
```

---

## Common Patterns

### Отрисовка информации над объектом

```typescript
OnDraw() {
    const heroes = EntitySystem.GetHeroesList();
    
    for (const hero of heroes) {
        if (hero.IsDormant()) continue;
        
        const [x, y, visible] = hero.WorldToScreen();
        if (!visible) continue;
        
        // HP над героем
        const hp = hero.GetHealth();
        const maxHp = hero.GetMaxHealth();
        Renderer.DrawText(
            [x, y - 50],
            `${hp}/${maxHp}`,
            [255, 255, 255, 255]
        );
    }
}
```

### HP/Mana bars

```typescript
function drawHealthBar(hero: Hero, x: number, y: number) {
    const hp = hero.GetHealth();
    const maxHp = hero.GetMaxHealth();
    const percent = hp / maxHp;
    
    const barWidth = 100;
    const barHeight = 8;
    
    // Background
    Renderer.DrawRect([x, y], [barWidth, barHeight], [0, 0, 0, 200]);
    
    // HP fill
    const color: Color = percent > 0.5 
        ? [0, 255, 0, 255] 
        : [255, 100, 100, 255];
    
    Renderer.DrawRect(
        [x, y],
        [barWidth * percent, barHeight],
        color
    );
    
    // Border
    Renderer.DrawRectOutline([x, y], [barWidth, barHeight], [255, 255, 255, 150], 1);
}

// Usage
OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const [screenWidth, screenHeight] = Renderer.GetScreenSize();
    drawHealthBar(hero, screenWidth - 150, 50);
}
```

### Range indicator

```typescript
function drawRangeIndicator(hero: Hero, range: number, color: Color) {
    const pos = hero.GetAbsOrigin();
    Renderer.DrawCircle(pos, range, color);
}

OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    // Attack range (зеленый)
    drawRangeIndicator(hero, hero.GetAttackRange(), [0, 255, 0, 80]);
    
    // Blink range (синий)
    const blink = hero.GetItemByName("item_blink");
    if (blink) {
        drawRangeIndicator(hero, 1200, [100, 150, 255, 80]);
    }
}
```

### Info panel

```typescript
OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const panelX = 10;
    let panelY = 50;
    const lineHeight = 20;
    
    // Background panel
    Renderer.DrawRect([panelX - 5, panelY - 5], [250, 150], [0, 0, 0, 180]);
    
    // Title
    Renderer.DrawText([panelX, panelY], "Hero Info", [100, 200, 255, 255], 14);
    panelY += lineHeight + 5;
    
    // Stats
    const drawStat = (label: string, value: string | number) => {
        Renderer.DrawText(
            [panelX, panelY],
            `${label}: ${value}`,
            [255, 255, 255, 255]
        );
        panelY += lineHeight;
    };
    
    drawStat("HP", `${hero.GetHealth()}/${hero.GetMaxHealth()}`);
    drawStat("Mana", `${Math.floor(hero.GetMana())}/${Math.floor(hero.GetMaxMana())}`);
    drawStat("Level", hero.GetCurrentLevel());
    drawStat("MS", hero.GetMoveSpeed());
    drawStat("Armor", hero.GetPhysicalArmorValue().toFixed(1));
}
```

### Warnings and alerts

```typescript
function drawAlert(message: string, duration: number) {
    const [screenWidth, screenHeight] = Renderer.GetScreenSize();
    const centerX = screenWidth / 2;
    const alertY = screenHeight / 3;
    
    // Пульсирующий эффект
    const alpha = Math.floor(128 + 127 * Math.sin(Date.now() / 200));
    
    // Shadow/outline effect
    for (let offsetX = -2; offsetX <= 2; offsetX += 2) {
        for (let offsetY = -2; offsetY <= 2; offsetY += 2) {
            if (offsetX === 0 && offsetY === 0) continue;
            Renderer.DrawText(
                [centerX + offsetX, alertY + offsetY],
                message,
                [0, 0, 0, alpha],
                20
            );
        }
    }
    
    // Main text
    Renderer.DrawText(
        [centerX, alertY],
        message,
        [255, 50, 50, alpha],
        20
    );
}

OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    // Проверка low HP
    const hpPercent = hero.GetHealth() / hero.GetMaxHealth();
    if (hpPercent < 0.2) {
        drawAlert("⚠ LOW HEALTH ⚠", 0);
    }
}
```

---

## Performance Tips

1. **Don't draw invisible objects:**
```typescript
const [x, y, visible] = hero.WorldToScreen();
if (!visible) return;  // Не на экране - не рисуем
```

2. **Cache calculations:**
```typescript
// Bad
OnDraw() {
    for (const hero of heroes) {
        Renderer.DrawText([x, y], hero.GetUnitName().replace("npc_dota_hero_", ""), ...);
    }
}

// Good
const shortNames = new Map<number, string>();

OnDraw() {
    for (const hero of heroes) {
        let name = shortNames.get(hero.GetIndex());
        if (!name) {
            name = hero.GetUnitName().replace("npc_dota_hero_", "");
            shortNames.set(hero.GetIndex(), name);
        }
        Renderer.DrawText([x, y], name, ...);
    }
}
```

3. **Limit text length:**
```typescript
// Длинный текст может замедлить отрисовку
const text = someVeryLongString.substring(0, 50);  // Обрезаем
```

---

## Color Reference

```typescript
// Basic colors
const BLACK: Color = [0, 0, 0, 255];
const WHITE: Color = [255, 255, 255, 255];
const RED: Color = [255, 0, 0, 255];
const GREEN: Color = [0, 255, 0, 255];
const BLUE: Color = [0, 0, 255, 255];
const YELLOW: Color = [255, 255, 0, 255];
const CYAN: Color = [0, 255, 255, 255];
const MAGENTA: Color = [255, 0, 255, 255];

// Team colors
const RADIANT: Color = [100, 255, 100, 255];
const DIRE: Color = [255, 100, 100, 255];

// Status colors
const HP_HIGH: Color = [0, 255, 0, 255];      // >70%
const HP_MED: Color = [255, 255, 0, 255];     // 30-70%
const HP_LOW: Color = [255, 100, 100, 255];   // <30%
const HP_CRITICAL: Color = [255, 0, 0, 255];  // <10%

// UI colors
const BG_DARK: Color = [0, 0, 0, 180];
const BG_LIGHT: Color = [255, 255, 255, 50];
const BORDER: Color = [200, 200, 200, 200];
```

---

## See Also
- [Input API](./input.md) - работа с клавиатурой и мышью
- [Entity API](./entity.md) - WorldToScreen() метод
