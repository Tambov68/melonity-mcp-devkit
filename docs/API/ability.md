# Ability API

Класс для работы со способностями героев.

## Overview

`Ability` представляет способность (skill) героя. Получить способности можно через:
- `hero.GetAbilities()` - все способности
- `hero.GetAbilityByName(name)` - конкретная способность

---

## Properties

### GetName(): string

Возвращает внутреннее имя способности.

```typescript
const ability = hero.GetAbilityByName("lina_laguna_blade");
console.log(ability.GetName());  // "lina_laguna_blade"
```

### GetLevel(): number

Текущий уровень прокачки способности (0 = не прокачана).

```typescript
const blink = hero.GetAbilityByName("antimage_blink");
const level = blink.GetLevel();

if (level === 0) {
    console.log("Ability not learned yet");
}
```

### GetMaxLevel(): number

Максимальный уровень способности (обычно 4, для ультов может быть 3).

```typescript
const ulti = hero.GetAbilityByName("lina_laguna_blade");
console.log(`${ulti.GetLevel()}/${ulti.GetMaxLevel()}`);  // "2/3"
```

---

## Cooldown & Mana

### GetCooldown(): number

Возвращает оставшееся время перезарядки в секундах.

**Returns:** `0` если способность готова, иначе время до готовности.

```typescript
const cd = ability.GetCooldown();

if (cd > 0) {
    console.log(`On cooldown: ${cd.toFixed(1)}s`);
} else {
    console.log("Ready!");
}
```

### GetManaCost(): number

Стоимость маны для использования.

```typescript
const manaCost = ability.GetManaCost();
const heroMana = hero.GetMana();

if (heroMana < manaCost) {
    console.log("Not enough mana!");
}
```

---

## State Checks

### CanCast(): boolean

Проверяет можно ли использовать способность ПРЯМО СЕЙЧАС.

Учитывает:
- Уровень способности (прокачана ли)
- Перезарядка
- Мана
- Состояние героя (stun, silence, etc.)

```typescript
const ability = hero.GetAbilityByName("lina_dragon_slave");

if (ability && ability.CanCast()) {
    ability.CastPosition(targetPos);
} else {
    console.log("Cannot cast - on CD, no mana, or hero is disabled");
}
```

**Important:** Всегда проверяйте `CanCast()` перед кастованием!

### IsReady(): boolean

Проверяет готова ли способность (не на перезарядке и достаточно маны).

```typescript
if (ability.IsReady()) {
    console.log("Ability is ready");
}
```

### IsHidden(): boolean

Скрыта ли способность (например, невидимые пассивки).

### IsPassive(): boolean

Является ли способность пассивной.

```typescript
const abilities = hero.GetAbilities();
const activeAbilities = abilities.filter(a => !a.IsPassive());
```

---

## Casting

### CastNoTarget(): void

Использовать способность без цели (self-cast, toggle).

```typescript
// Примеры: BKB, Blade Fury, Phase Boots
const bkb = hero.GetItemByName("item_black_king_bar");
if (bkb && bkb.CanCast()) {
    bkb.CastNoTarget();
}

const bladeFury = hero.GetAbilityByName("juggernaut_blade_fury");
if (bladeFury && bladeFury.CanCast()) {
    bladeFury.CastNoTarget();
}
```

### CastTarget(target: NPC): void

Использовать способность на цель (unit target).

```typescript
// Примеры: Laguna Blade, Finger of Death, Duel
const laguna = hero.GetAbilityByName("lina_laguna_blade");
const enemy = findClosestEnemy();

if (laguna && laguna.CanCast() && enemy) {
    laguna.CastTarget(enemy);
}
```

### CastPosition(position: Vector): void

Использовать способность на позицию (ground target, AOE).

```typescript
// Примеры: Light Strike Array, Echo Slam, Fissure
const lsa = hero.GetAbilityByName("lina_light_strike_array");
const targetPos = enemy.GetAbsOrigin();

if (lsa && lsa.CanCast()) {
    lsa.CastPosition(targetPos);
}
```

### CastToggle(): void

Переключить toggle-способность.

```typescript
// Примеры: Armlet, Rot, Inner Fire
const armlet = hero.GetItemByName("item_armlet");
if (armlet) {
    armlet.CastToggle();  // Вкл/выкл
}
```

---

## Range & Radius

### GetCastRange(): number

Дальность использования способности.

```typescript
const castRange = ability.GetCastRange();
const distance = hero.GetDistance2DToEntity(enemy);

if (distance <= castRange) {
    console.log("Enemy in cast range!");
}
```

### GetAOERadius(): number

Радиус действия AOE способности (если применимо).

```typescript
const radius = ability.GetAOERadius();

// Показать радиус AOE на экране
OnDraw() {
    const cursorPos = Input.GetWorldCursorPos();
    Renderer.DrawCircle(cursorPos, radius, [255, 255, 0, 150]);
}
```

---

## Common Patterns

### Auto-cast ability когда враг в радиусе

```typescript
function autoCastOnEnemy(hero: Hero, abilityName: string, maxRange: number) {
    const ability = hero.GetAbilityByName(abilityName);
    if (!ability || !ability.CanCast()) return;
    
    // Находим ближайшего врага
    const enemies = hero.GetHeroesInRadius(maxRange, Enum.TeamType.Enemy);
    const validEnemies = enemies.filter(e => !e.IsDormant() && e.IsAlive());
    
    if (validEnemies.length === 0) return;
    
    // Сортируем по расстоянию
    validEnemies.sort((a, b) => {
        return hero.GetDistance2DToEntity(a) - hero.GetDistance2DToEntity(b);
    });
    
    const target = validEnemies[0];
    
    // Кастуем
    ability.CastTarget(target);
    console.log(`Cast ${abilityName} on ${target.GetUnitName()}`);
}

OnUpdate() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    // Auto Orchid на ближайшего врага в радиусе 900
    autoCastOnEnemy(hero, "orchid_malevolence", 900);
}
```

### Комбо способностей с задержками

```typescript
interface ComboStep {
    abilityName: string;
    delay: number;
    castType: "target" | "position" | "noTarget";
}

const COMBO: ComboStep[] = [
    { abilityName: "lina_dragon_slave", delay: 0, castType: "position" },
    { abilityName: "lina_light_strike_array", delay: 100, castType: "position" },
    { abilityName: "lina_laguna_blade", delay: 100, castType: "target" }
];

let comboIndex = 0;
let lastCastTime = 0;
let comboTarget: Hero | null = null;

function executeCombo(hero: Hero, target: Hero) {
    const now = Date.now();
    
    if (comboIndex >= COMBO.length) {
        console.log("Combo finished!");
        comboIndex = 0;
        return;
    }
    
    const step = COMBO[comboIndex];
    
    if (now - lastCastTime < step.delay) {
        return;  // Ждем задержку
    }
    
    const ability = hero.GetAbilityByName(step.abilityName);
    if (!ability || !ability.CanCast()) {
        console.log(`Cannot cast ${step.abilityName}, skipping`);
        comboIndex++;
        lastCastTime = now;
        return;
    }
    
    // Кастуем
    if (step.castType === "target") {
        ability.CastTarget(target);
    } else if (step.castType === "position") {
        ability.CastPosition(target.GetAbsOrigin());
    } else {
        ability.CastNoTarget();
    }
    
    console.log(`Cast ${step.abilityName}`);
    comboIndex++;
    lastCastTime = now;
}

OnUpdate() {
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        const hero = EntitySystem.GetLocalHero();
        if (!hero) return;
        
        if (comboIndex === 0) {
            // Начинаем комбо
            comboTarget = findClosestEnemy();
            if (comboTarget) {
                console.log("Starting combo!");
            }
        }
    }
    
    if (comboTarget && comboIndex > 0) {
        executeCombo(hero, comboTarget);
    }
}
```

### Smart positioning для AOE abilities

```typescript
function findBestAOEPosition(hero: Hero, radius: number): Vector | null {
    const enemies = hero.GetHeroesInRadius(1500, Enum.TeamType.Enemy);
    const validEnemies = enemies.filter(e => !e.IsDormant() && e.IsAlive());
    
    if (validEnemies.length === 0) return null;
    
    let bestPos: Vector | null = null;
    let maxHits = 0;
    
    // Проверяем позицию каждого врага
    for (const enemy of validEnemies) {
        const pos = enemy.GetAbsOrigin();
        
        // Считаем сколько врагов попадет в радиус от этой точки
        let hits = 0;
        for (const other of validEnemies) {
            const distance = other.GetDistance(pos);
            if (distance <= radius) {
                hits++;
            }
        }
        
        if (hits > maxHits) {
            maxHits = hits;
            bestPos = pos;
        }
    }
    
    return maxHits >= 2 ? bestPos : null;  // Минимум 2 цели
}

OnUpdate() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const echoSlam = hero.GetAbilityByName("earthshaker_echo_slam");
    if (!echoSlam || !echoSlam.CanCast()) return;
    
    const bestPos = findBestAOEPosition(hero, 600);
    if (bestPos && Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        echoSlam.CastPosition(bestPos);
        console.log("Cast Echo Slam on optimal position!");
    }
}
```

### Ability cooldown tracker

```typescript
interface AbilityCD {
    name: string;
    cooldown: number;
    maxCooldown: number;
}

function getAbilityCooldowns(hero: Hero): AbilityCD[] {
    const abilities = hero.GetAbilities();
    const result: AbilityCD[] = [];
    
    for (const ability of abilities) {
        if (ability.IsPassive() || ability.IsHidden()) continue;
        
        const cd = ability.GetCooldown();
        if (cd === 0) continue;  // Только те что на CD
        
        result.push({
            name: ability.GetName(),
            cooldown: cd,
            maxCooldown: 0  // TODO: получить макс CD
        });
    }
    
    return result;
}

OnDraw() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const cooldowns = getAbilityCooldowns(hero);
    
    let y = 100;
    for (const cd of cooldowns) {
        const displayName = cd.name.replace(/^.*_/, "");  // Убираем префикс
        Renderer.DrawText(
            [10, y],
            `${displayName}: ${cd.cooldown.toFixed(1)}s`,
            [255, 200, 100, 255]
        );
        y += 20;
    }
}
```

### Cast point prediction

```typescript
function predictEnemyPosition(enemy: Hero, castPoint: number): Vector {
    // Простое предсказание: куда враг переместится за время cast point
    const currentPos = enemy.GetAbsOrigin();
    
    if (!enemy.IsMoving()) {
        return currentPos;  // Стоит на месте
    }
    
    const moveSpeed = enemy.GetMoveSpeed();
    const distance = moveSpeed * castPoint;
    
    // Направление движения (упрощенно - нужен velocity vector)
    // TODO: получить реальный вектор движения
    
    return currentPos;  // Пока возвращаем текущую позицию
}

OnUpdate() {
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    const lsa = hero.GetAbilityByName("lina_light_strike_array");
    if (!lsa || !lsa.CanCast()) return;
    
    const enemy = findClosestEnemy();
    if (!enemy) return;
    
    const castPoint = 0.4;  // Cast point LSA
    const predictedPos = predictEnemyPosition(enemy, castPoint);
    
    if (Input.IsKeyDown(Enum.ButtonCode.KEY_T)) {
        lsa.CastPosition(predictedPos);
    }
}
```

---

## Tips & Best Practices

1. **Always check CanCast():**
```typescript
// Плохо - может crashить
ability.CastTarget(enemy);

// Хорошо
if (ability && ability.CanCast()) {
    ability.CastTarget(enemy);
}
```

2. **Cache ability references:**
```typescript
// Плохо - ищем каждый кадр
OnUpdate() {
    const blink = hero.GetAbilityByName("antimage_blink");
}

// Хорошо - кешируем
let cachedBlink: Ability | undefined;

OnUpdate() {
    if (!cachedBlink) {
        cachedBlink = hero.GetAbilityByName("antimage_blink");
    }
    
    if (cachedBlink && cachedBlink.CanCast()) {
        // ...
    }
}
```

3. **Respect cast point & backswing:**
```typescript
// После каста нужно подождать cast point перед следующим
let lastCastTime = 0;

OnUpdate() {
    const now = Date.now();
    
    if (now - lastCastTime < 500) {  // Минимум 500ms между кастами
        return;
    }
    
    if (ability.CanCast()) {
        ability.CastPosition(pos);
        lastCastTime = now;
    }
}
```

---

## Common Ability Names

```typescript
// Anti-Mage
"antimage_blink"
"antimage_mana_break"
"antimage_counterspell"
"antimage_mana_void"

// Lina
"lina_dragon_slave"
"lina_light_strike_array"
"lina_fiery_soul"
"lina_laguna_blade"

// Invoker
"invoker_quas"
"invoker_wex"
"invoker_exort"
"invoker_invoke"

// Pudge
"pudge_meat_hook"
"pudge_rot"
"pudge_flesh_heap"
"pudge_dismember"
```

---

## See Also
- [Item API](./item.md) - работа с предметами (аналогично способностям)
- [Hero API](./hero.md) - получение списка способностей
- [Entity API](./entity.md) - базовые методы NPC
