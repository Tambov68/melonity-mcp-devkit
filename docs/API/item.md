# Item API

Класс для работы с предметами (items) в инвентаре героя.

## Overview

`Item` представляет предмет в инвентаре. API очень похож на Ability API.

Получить предметы можно через:
- `hero.GetItems()` - все предметы
- `hero.GetItemByName(name)` - конкретный предмет

---

## Properties

### GetName(): string

Возвращает внутреннее имя предмета.

```typescript
const item = hero.GetItemByName("item_blink");
console.log(item.GetName());  // "item_blink"
```

### GetCurrentCharges(): number

Возвращает количество зарядов предмета.

```typescript
const wards = hero.GetItemByName("item_ward_observer");
if (wards) {
    const charges = wards.GetCurrentCharges();
    console.log(`Observer wards: ${charges}`);
}
```

**Items with charges:**
- `item_ward_observer` / `item_ward_sentry`
- `item_tango`
- `item_clarity` / `item_enchanted_mango`
- `item_magic_stick` / `item_magic_wand`
- `item_smoke_of_deceit`
- `item_diffusal_blade`

---

## Cooldown & Mana

### GetCooldown(): number

Оставшееся время перезарядки в секундах.

```typescript
const blink = hero.GetItemByName("item_blink");
if (blink) {
    const cd = blink.GetCooldown();
    if (cd > 0) {
        console.log(`Blink CD: ${cd.toFixed(1)}s`);
    } else {
        console.log("Blink ready!");
    }
}
```

### GetManaCost(): number

Стоимость маны для использования.

```typescript
const item = hero.GetItemByName("item_dagon");
const manaCost = item.GetManaCost();
const heroMana = hero.GetMana();

if (heroMana >= manaCost) {
    console.log("Can use Dagon");
}
```

---

## State Checks

### CanCast(): boolean

Проверяет можно ли использовать предмет прямо сейчас.

Учитывает:
- Перезарядку
- Ману
- Состояние героя (stun, silence для некоторых предметов)

```typescript
const bkb = hero.GetItemByName("item_black_king_bar");
if (bkb && bkb.CanCast()) {
    bkb.CastNoTarget();
}
```

---

## Casting

Те же методы что и у Ability:

### CastNoTarget(): void

Использовать предмет без цели.

```typescript
// Примеры: BKB, Phase Boots, Manta Style
const bkb = hero.GetItemByName("item_black_king_bar");
if (bkb && bkb.CanCast()) {
    bkb.CastNoTarget();
}

const manta = hero.GetItemByName("item_manta");
if (manta && manta.CanCast()) {
    manta.CastNoTarget();
}
```

### CastTarget(target: NPC): void

Использовать предмет на цель.

```typescript
// Примеры: Orchid, Hex, Dagon, Halberd
const orchid = hero.GetItemByName("item_orchid");
const enemy = findClosestEnemy();

if (orchid && orchid.CanCast() && enemy) {
    orchid.CastTarget(enemy);
}
```

### CastPosition(position: Vector): void

Использовать предмет на позицию.

```typescript
// Примеры: Blink, Force Staff (на союзника можно как target)
const blink = hero.GetItemByName("item_blink");
const targetPos = Input.GetWorldCursorPos();

if (blink && blink.CanCast()) {
    blink.CastPosition(targetPos);
}
```

### CastToggle(): void

Переключить toggle-предмет.

```typescript
// Примеры: Armlet, Radiance
const armlet = hero.GetItemByName("item_armlet");
if (armlet) {
    armlet.CastToggle();
}
```

---

## Common Patterns

### Auto-use defensive items

```typescript
function autoDefensiveItems(hero: Hero) {
    const hp = hero.GetHealth();
    const maxHp = hero.GetMaxHealth();
    const hpPercent = hp / maxHp;
    
    // BKB когда HP < 30%
    if (hpPercent < 0.3) {
        const bkb = hero.GetItemByName("item_black_king_bar");
        if (bkb && bkb.CanCast()) {
            bkb.CastNoTarget();
            console.log("Auto BKB!");
            return true;
        }
    }
    
    // Manta для снятия дебаффов
    if (hero.IsSilenced() || hero.IsRooted()) {
        const manta = hero.GetItemByName("item_manta");
        if (manta && manta.CanCast()) {
            manta.CastNoTarget();
            console.log("Auto Manta to dispel!");
            return true;
        }
    }
    
    return false;
}

OnUpdate() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    autoDefensiveItems(hero);
}
```

### Auto-Orchid/Hex combo

```typescript
function autoDisableItems(hero: Hero, range: number) {
    const enemies = hero.GetHeroesInRadius(range, Enum.TeamType.Enemy);
    const validEnemies = enemies.filter(e => {
        return !e.IsDormant() && 
               e.IsAlive() && 
               !e.IsStunned() &&  // Не тратим на уже застаненных
               !e.IsSilenced();    // Не тратим на уже засайленсенных
    });
    
    if (validEnemies.length === 0) return;
    
    // Сортируем по расстоянию
    validEnemies.sort((a, b) => {
        return hero.GetDistance2DToEntity(a) - hero.GetDistance2DToEntity(b);
    });
    
    const target = validEnemies[0];
    
    // Пытаемся Orchid
    const orchid = hero.GetItemByName("item_orchid");
    if (orchid && orchid.CanCast()) {
        orchid.CastTarget(target);
        console.log("Auto Orchid on", target.GetUnitName());
        return;
    }
    
    // Пытаемся Hex
    const hex = hero.GetItemByName("item_sheepstick");
    if (hex && hex.CanCast()) {
        hex.CastTarget(target);
        console.log("Auto Hex on", target.GetUnitName());
        return;
    }
}

OnUpdate() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero || !Input.IsKeyDown(Enum.ButtonCode.KEY_T)) return;
    
    autoDisableItems(hero, 900);
}
```

### Smart Blink positioning

```typescript
function smartBlink(hero: Hero, maxRange: number = 1200) {
    const blink = hero.GetItemByName("item_blink");
    if (!blink || !blink.CanCast()) return;
    
    const cursorPos = Input.GetWorldCursorPos();
    const distance = hero.GetDistance(cursorPos);
    
    // Blink имеет ограничение 1200 units
    // Если дистанция > 1200, то blink на 960 (penalty)
    if (distance > maxRange) {
        // Вычисляем направление
        const heroPos = hero.GetAbsOrigin();
        const dirX = (cursorPos[0] - heroPos[0]) / distance;
        const dirY = (cursorPos[1] - heroPos[1]) / distance;
        
        // Blink на максимальную дистанцию
        const blinkPos: Vector = [
            heroPos[0] + dirX * maxRange,
            heroPos[1] + dirY * maxRange,
            cursorPos[2]
        ];
        
        blink.CastPosition(blinkPos);
    } else {
        blink.CastPosition(cursorPos);
    }
}

OnUpdate() {
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        const hero = EntitySystem.GetLocalHero();
        if (!hero) return;
        
        smartBlink(hero);
    }
}
```

### Item slot tracker

```typescript
OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const items = hero.GetItems();
    
    let x = 10;
    const y = 500;
    
    for (let i = 0; i < items.length; i++) {
        const item = items[i];
        const name = item.GetName().replace("item_", "");
        const cd = item.GetCooldown();
        const charges = item.GetCurrentCharges();
        
        // Цвет в зависимости от CD
        let color: Color;
        if (cd > 0) {
            color = [150, 150, 150, 255];  // Серый если на CD
        } else {
            color = [100, 255, 100, 255];  // Зеленый если готов
        }
        
        // Текст
        let text = `[${i}] ${name}`;
        if (charges > 0) {
            text += ` (${charges})`;
        }
        if (cd > 0) {
            text += ` ${cd.toFixed(1)}s`;
        }
        
        Renderer.DrawText([x, y + i * 20], text, color, 10);
    }
}
```

### Magic Wand auto-use

```typescript
function autoWand(hero: Hero, hpThreshold: number = 0.3) {
    const hp = hero.GetHealth();
    const maxHp = hero.GetMaxHealth();
    const hpPercent = hp / maxHp;
    
    if (hpPercent > hpThreshold) return;  // HP еще нормальный
    
    // Пытаемся Magic Wand
    const wand = hero.GetItemByName("item_magic_wand");
    if (wand) {
        const charges = wand.GetCurrentCharges();
        if (charges >= 5 && wand.CanCast()) {  // Минимум 5 зарядов
            wand.CastNoTarget();
            console.log(`Auto Wand (${charges} charges)`);
            return;
        }
    }
    
    // Пытаемся Magic Stick
    const stick = hero.GetItemByName("item_magic_stick");
    if (stick) {
        const charges = stick.GetCurrentCharges();
        if (charges >= 3 && stick.CanCast()) {
            stick.CastNoTarget();
            console.log(`Auto Stick (${charges} charges)`);
            return;
        }
    }
}

OnUpdate() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    autoWand(hero, 0.3);  // Auto-use при HP < 30%
}
```

### Consumables tracker

```typescript
interface Consumable {
    name: string;
    charges: number;
}

function getConsumables(hero: Hero): Consumable[] {
    const items = hero.GetItems();
    const consumables: Consumable[] = [];
    
    const consumableNames = [
        "item_tango",
        "item_clarity",
        "item_enchanted_mango",
        "item_ward_observer",
        "item_ward_sentry",
        "item_smoke_of_deceit",
        "item_dust"
    ];
    
    for (const item of items) {
        const name = item.GetName();
        if (consumableNames.includes(name)) {
            consumables.push({
                name: name.replace("item_", ""),
                charges: item.GetCurrentCharges()
            });
        }
    }
    
    return consumables;
}

OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const consumables = getConsumables(hero);
    
    if (consumables.length === 0) return;
    
    let y = 400;
    Renderer.DrawText([10, y], "Consumables:", [200, 200, 255, 255]);
    y += 20;
    
    for (const item of consumables) {
        Renderer.DrawText(
            [10, y],
            `  ${item.name}: ${item.charges}`,
            [255, 255, 255, 255]
        );
        y += 18;
    }
}
```

---

## Common Item Names

```typescript
// Core items
"item_blink"
"item_black_king_bar"
"item_manta"
"item_boots"
"item_power_treads"
"item_phase_boots"
"item_travel_boots"

// Disable items
"item_orchid"
"item_bloodthorn"
"item_sheepstick"  // Hex / Scythe
"item_abyssal_blade"
"item_heavens_halberd"

// Damage items
"item_dagon"
"item_dagon_2"
"item_dagon_3"
"item_dagon_4"
"item_dagon_5"
"item_ethereal_blade"

// Defensive items
"item_linkens_sphere"
"item_lotus_orb"
"item_blade_mail"
"item_ghost"  // Ghost Scepter
"item_glimmer_cape"

// Regen items
"item_magic_stick"
"item_magic_wand"
"item_bottle"
"item_soul_ring"

// Consumables
"item_tango"
"item_clarity"
"item_enchanted_mango"
"item_faerie_fire"
"item_flask"  // Healing Salve

// Support items
"item_ward_observer"
"item_ward_sentry"
"item_smoke_of_deceit"
"item_dust"
"item_gem"

// Neutrals (примеры)
"item_possessed_mask"
"item_grove_bow"
"item_philosophers_stone"
```

---

## Item Slots

Инвентарь состоит из 9 слотов:
- 0-5: основной инвентарь (6 слотов)
- 6-8: backpack (3 слота)
- 9: neutral item slot

```typescript
const items = hero.GetItems();

// items[0-5] - main inventory
// items[6-8] - backpack
// items[9] - neutral item (если есть)

console.log(`Total items: ${items.length}`);
```

**Note:** Предметы в backpack имеют повышенное время перезарядки!

---

## Tips & Best Practices

1. **Check CanCast() before using:**
```typescript
if (item && item.CanCast()) {
    item.CastTarget(enemy);
}
```

2. **Cache item references:**
```typescript
let cachedBlink: Item | undefined;

OnUpdate() {
    if (!cachedBlink) {
        cachedBlink = hero.GetItemByName("item_blink");
    }
}
```

3. **Priority system for multiple items:**
```typescript
const disableItems = [
    "item_abyssal_blade",
    "item_sheepstick",
    "item_orchid"
];

for (const itemName of disableItems) {
    const item = hero.GetItemByName(itemName);
    if (item && item.CanCast()) {
        item.CastTarget(enemy);
        break;  // Используем только один
    }
}
```

4. **Don't spam consumables:**
```typescript
let lastTangoUse = 0;

OnUpdate() {
    const now = Date.now();
    
    if (now - lastTangoUse < 10000) {  // Cooldown 10 sec
        return;
    }
    
    const tango = hero.GetItemByName("item_tango");
    if (tango && tango.GetCurrentCharges() > 0) {
        // Use tango
        lastTangoUse = now;
    }
}
```

---

## See Also
- [Ability API](./ability.md) - работа со способностями (аналогичный API)
- [Hero API](./hero.md) - получение списка предметов
