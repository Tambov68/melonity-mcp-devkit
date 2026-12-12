# Input API

Глобальный объект для работы с клавиатурой, мышью и игровым курсором.

## Overview

`Input` предоставляет методы для:
- Проверки нажатия клавиш
- Получения позиции курсора (в мире и на экране)
- Эмуляции нажатий клавиш/кликов

**Important:** Используйте Input только в `OnUpdate()` или `OnDraw()` callbacks!

---

## Keyboard

### IsKeyDown(keyCode: ButtonCode): boolean

Проверяет нажата ли клавиша в данный момент.

**Parameters:**
- `keyCode` - код клавиши из `Enum.ButtonCode`

**Returns:** `true` если клавиша нажата.

```typescript
OnUpdate() {
    // Проверка одной клавиши
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        console.log("T is pressed!");
    }
    
    // Combo hotkey (Ctrl + Space)
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_LCONTROL) && 
        Input.IsKeyDown(Enum.ButtonCode.KEY_SPACE)) {
        executeCombo();
    }
}
```

### Common Key Codes

```typescript
// Letters
Enum.ButtonCode.KEY_A
Enum.ButtonCode.KEY_B
// ... KEY_Z

// Numbers
Enum.ButtonCode.KEY_0
Enum.ButtonCode.KEY_1
// ... KEY_9

// Modifiers
Enum.ButtonCode.KEY_LSHIFT
Enum.ButtonCode.KEY_RSHIFT
Enum.ButtonCode.KEY_LCONTROL
Enum.ButtonCode.KEY_RCONTROL
Enum.ButtonCode.KEY_LALT
Enum.ButtonCode.KEY_RALT

// Special
Enum.ButtonCode.KEY_SPACE
Enum.ButtonCode.KEY_ESCAPE
Enum.ButtonCode.KEY_ENTER
Enum.ButtonCode.KEY_TAB
Enum.ButtonCode.KEY_BACKSPACE

// Function keys
Enum.ButtonCode.KEY_F1
// ... KEY_F12

// Arrow keys
Enum.ButtonCode.KEY_UP
Enum.ButtonCode.KEY_DOWN
Enum.ButtonCode.KEY_LEFT
Enum.ButtonCode.KEY_RIGHT

// Mouse buttons
Enum.ButtonCode.MOUSE_LEFT
Enum.ButtonCode.MOUSE_RIGHT
Enum.ButtonCode.MOUSE_MIDDLE
```

---

## Mouse Position

### GetCursorPosition(): [number, number]

Возвращает позицию курсора на экране в пикселях.

**Returns:** `[x, y]` координаты курсора.

```typescript
const [cursorX, cursorY] = Input.GetCursorPosition();
console.log(`Cursor at: ${cursorX}, ${cursorY}`);

// Проверка что курсор в определенной области
const [screenWidth, screenHeight] = Renderer.GetScreenSize();
if (cursorX < screenWidth / 2) {
    console.log("Cursor on left side");
}
```

### GetWorldCursorPos(): Vector

Возвращает позицию курсора в МИРОВЫХ координатах (на земле в игре).

**Returns:** `[x, y, z]` позиция в мире.

```typescript
const cursorPos = Input.GetWorldCursorPos();
console.log(`World position: ${cursorPos[0]}, ${cursorPos[1]}, ${cursorPos[2]}`);

// Пример: кастовать способность на позицию курсора
const ability = hero.GetAbilityByName("lina_light_strike_array");
if (ability && ability.CanCast() && Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
    ability.CastPosition(cursorPos);
}
```

---

## Input Emulation

### PressKey(keyCode: ButtonCode): void

Эмулирует нажатие клавиши.

**Warning:** Используйте осторожно! Может конфликтовать с ручным управлением.

```typescript
// Нажать Space (остановить героя)
Input.PressKey(Enum.ButtonCode.KEY_SPACE);

// Использовать quickcast hotkey
Input.PressKey(Enum.ButtonCode.KEY_Q);
```

---

## Common Patterns

### Hotkey for scripts

```typescript
let scriptEnabled = false;
const TOGGLE_KEY = Enum.ButtonCode.KEY_F5;
let wasKeyDown = false;

OnUpdate() {
    const isKeyDown = Input.IsKeyDown(TOGGLE_KEY);
    
    // Toggle on key press (не hold!)
    if (isKeyDown && !wasKeyDown) {
        scriptEnabled = !scriptEnabled;
        console.log(`Script ${scriptEnabled ? "enabled" : "disabled"}`);
    }
    
    wasKeyDown = isKeyDown;
    
    if (scriptEnabled) {
        // Логика скрипта
    }
}

OnDraw() {
    const status = scriptEnabled ? "ON" : "OFF";
    const color: Color = scriptEnabled ? [0, 255, 0, 255] : [255, 0, 0, 255];
    Renderer.DrawText([10, 50], `Script: ${status} (F5)`, color);
}
```

### Modifier keys (Ctrl/Shift/Alt)

```typescript
function isModifierPressed(): boolean {
    return Input.IsKeyDown(Enum.ButtonCode.KEY_LCONTROL) ||
           Input.IsKeyDown(Enum.ButtonCode.KEY_RCONTROL) ||
           Input.IsKeyDown(Enum.ButtonCode.KEY_LSHIFT) ||
           Input.IsKeyDown(Enum.ButtonCode.KEY_RSHIFT);
}

OnUpdate() {
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        if (isModifierPressed()) {
            // Ctrl+T / Shift+T - расширенное действие
            console.log("Modified hotkey");
        } else {
            // Просто T
            console.log("Simple hotkey");
        }
    }
}
```

### Click on world position

```typescript
OnUpdate() {
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        const cursorPos = Input.GetWorldCursorPos();
        
        // Найти врага под курсором
        const heroes = EntitySystem.GetHeroesList();
        for (const hero of heroes) {
            if (hero.IsDormant() || !hero.IsAlive()) continue;
            if (hero.GetTeamNum() === localHero.GetTeamNum()) continue;
            
            const distance = hero.GetDistance(cursorPos);
            if (distance <= 150) {  // В радиусе 150 от курсора
                console.log("Clicked on", hero.GetUnitName());
                // Атаковать или кастовать на него
                break;
            }
        }
    }
}
```

### Cast ability on cursor

```typescript
const CAST_KEY = Enum.ButtonCode.KEY_T;
let lastCastTime = 0;
const CAST_COOLDOWN = 500;  // Защита от спама

OnUpdate() {
    const now = Date.now();
    
    if (Input.IsKeyDown(CAST_KEY) && now - lastCastTime > CAST_COOLDOWN) {
        const hero = EntitySystem.GetLocalHero();
        if (!hero) return;
        
        const ability = hero.GetAbilityByName("lina_light_strike_array");
        if (!ability || !ability.CanCast()) return;
        
        const cursorPos = Input.GetWorldCursorPos();
        ability.CastPosition(cursorPos);
        
        lastCastTime = now;
        console.log("Cast at cursor position");
    }
}
```

### Drag selection / area marking

```typescript
let isDragging = false;
let dragStart: Vector2D | null = null;
let dragEnd: Vector2D | null = null;

OnUpdate() {
    const isMouseDown = Input.IsKeyDown(Enum.ButtonCode.MOUSE_LEFT);
    
    if (isMouseDown && !isDragging) {
        // Начало перетаскивания
        isDragging = true;
        dragStart = Input.GetCursorPosition();
    } else if (!isMouseDown && isDragging) {
        // Конец перетаскивания
        isDragging = false;
        dragEnd = Input.GetCursorPosition();
        
        if (dragStart && dragEnd) {
            console.log(`Selected area: ${dragStart} to ${dragEnd}`);
            // Обработать выбранную область
        }
    }
    
    if (isDragging) {
        dragEnd = Input.GetCursorPosition();
    }
}

OnDraw() {
    if (isDragging && dragStart && dragEnd) {
        // Рисуем прямоугольник выделения
        const x = Math.min(dragStart[0], dragEnd[0]);
        const y = Math.min(dragStart[1], dragEnd[1]);
        const w = Math.abs(dragEnd[0] - dragStart[0]);
        const h = Math.abs(dragEnd[1] - dragStart[1]);
        
        Renderer.DrawRectOutline([x, y], [w, h], [255, 255, 0, 200], 2);
    }
}
```

### Distance from cursor

```typescript
OnDraw() {
    const cursorPos = Input.GetWorldCursorPos();
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const distance = hero.GetDistance(cursorPos);
    
    // Показываем расстояние до курсора
    const [cursorScreenX, cursorScreenY] = Input.GetCursorPosition();
    Renderer.DrawText(
        [cursorScreenX + 20, cursorScreenY],
        `${Math.floor(distance)} units`,
        [255, 255, 255, 255]
    );
    
    // Линия от героя до курсора
    const [heroScreenX, heroScreenY, visible] = hero.WorldToScreen();
    if (visible) {
        Renderer.DrawLine(
            [heroScreenX, heroScreenY],
            [cursorScreenX, cursorScreenY],
            [100, 255, 100, 150]
        );
    }
}
```

### Smart cast with range check

```typescript
function smartCast(abilityName: string, range: number, castKey: ButtonCode) {
    if (!Input.IsKeyDown(castKey)) return;
    
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const ability = hero.GetAbilityByName(abilityName);
    if (!ability || !ability.CanCast()) return;
    
    const cursorPos = Input.GetWorldCursorPos();
    const distance = hero.GetDistance(cursorPos);
    
    if (distance > range) {
        console.log("Out of range!");
        return;
    }
    
    ability.CastPosition(cursorPos);
}

OnUpdate() {
    // Smart cast LSA on T
    smartCast("lina_light_strike_array", 625, Enum.ButtonCode.KEY_T);
}
```

---

## Debouncing / Preventing Spam

### Key press debounce

```typescript
class KeyDebouncer {
    private lastPressTime = 0;
    private debounceMs: number;
    
    constructor(debounceMs: number = 200) {
        this.debounceMs = debounceMs;
    }
    
    isPressed(keyCode: ButtonCode): boolean {
        if (!Input.IsKeyDown(keyCode)) return false;
        
        const now = Date.now();
        if (now - this.lastPressTime < this.debounceMs) {
            return false;
        }
        
        this.lastPressTime = now;
        return true;
    }
}

// Использование
const toggleDebouncer = new KeyDebouncer(300);

OnUpdate() {
    if (toggleDebouncer.isPressed(Enum.ButtonCode.KEY_F5)) {
        scriptEnabled = !scriptEnabled;
    }
}
```

### Toggle state

```typescript
class KeyToggle {
    private state = false;
    private wasDown = false;
    
    update(keyCode: ButtonCode): boolean {
        const isDown = Input.IsKeyDown(keyCode);
        
        // Toggle on key press (not hold)
        if (isDown && !this.wasDown) {
            this.state = !this.state;
        }
        
        this.wasDown = isDown;
        return this.state;
    }
    
    getState(): boolean {
        return this.state;
    }
}

// Использование
const scriptToggle = new KeyToggle();

OnUpdate() {
    const enabled = scriptToggle.update(Enum.ButtonCode.KEY_F5);
    
    if (enabled) {
        // Скрипт работает
    }
}
```

---

## Multi-key Combinations

```typescript
interface KeyCombo {
    keys: ButtonCode[];
    callback: () => void;
}

const combos: KeyCombo[] = [
    {
        keys: [Enum.ButtonCode.KEY_LCONTROL, Enum.ButtonCode.KEY_T],
        callback: () => console.log("Ctrl+T pressed")
    },
    {
        keys: [Enum.ButtonCode.KEY_LSHIFT, Enum.ButtonCode.KEY_T],
        callback: () => console.log("Shift+T pressed")
    }
];

function checkCombos() {
    for (const combo of combos) {
        const allPressed = combo.keys.every(key => Input.IsKeyDown(key));
        if (allPressed) {
            combo.callback();
            break;  // Только одно комбо за раз
        }
    }
}

OnUpdate() {
    checkCombos();
}
```

---

## Tips & Best Practices

1. **Always check if in game:**
```typescript
OnUpdate() {
    if (!Engine.IsInGame()) return;
    
    // Теперь безопасно использовать Input
}
```

2. **Use key state tracking:**
```typescript
// Плохо - срабатывает каждый кадр пока нажато
if (Input.IsKeyDown(KEY)) {
    action();  // Вызовется 60+ раз в секунду!
}

// Хорошо - срабатывает один раз на нажатие
let wasPressed = false;
if (Input.IsKeyDown(KEY) && !wasPressed) {
    action();
    wasPressed = true;
} else if (!Input.IsKeyDown(KEY)) {
    wasPressed = false;
}
```

3. **Don't spam PressKey:**
```typescript
// Плохо
OnUpdate() {
    Input.PressKey(KEY);  // 60+ раз в секунду!
}

// Хорошо
let lastPress = 0;
OnUpdate() {
    const now = Date.now();
    if (now - lastPress > 1000) {  // Раз в секунду
        Input.PressKey(KEY);
        lastPress = now;
    }
}
```

4. **Cursor position is expensive:**
```typescript
// Плохо - 3 вызова
OnUpdate() {
    const pos1 = Input.GetWorldCursorPos();
    // ... some code ...
    const pos2 = Input.GetWorldCursorPos();
    // ... more code ...
    const pos3 = Input.GetWorldCursorPos();
}

// Хорошо - 1 вызов
OnUpdate() {
    const cursorPos = Input.GetWorldCursorPos();
    // Используем cursorPos везде
}
```

---

## See Also
- [Renderer API](./renderer.md) - отрисовка курсора и UI
- [Ability API](./ability.md) - кастование способностей
