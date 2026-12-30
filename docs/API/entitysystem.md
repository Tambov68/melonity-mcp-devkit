# EntitySystem API

Глобальный объект для получения списков entities в игре.

## Overview

`EntitySystem` предоставляет методы для получения различных типов объектов в игре: героев, крипов, курьеров, рун и т.д.

## Проверка версии

[Справочник сигнатур](./verified.md) основан на [entity_system.d.ts](https://github.com/melonity-public/template-custom-scripts/blob/b8a7fa99feb34d9ce219c888e9047fb08a5306d4/declarations/entity_system.d.ts). В этом срезе есть `GetNPCsList()` и `GetEntitiesList()`. Для снарядов объявлены отдельные `GetTargetProjectileList()` и `GetLinearProjectileList()`. Примеры ниже с `GetCreepsList`, `GetTowersList`, `GetBarracksList`, `GetShopsList` и `GetProjectilesList` зависят от версии и отсутствуют в этом файле объявлений.

## Methods

### GetLocalHero(): Hero | null

Возвращает вашего героя (локального игрока).

**Returns:** `Hero` или `null` если не в игре.

```typescript
const localHero = EntitySystem.GetLocalHero();
if (!localHero) {
    console.log("Not in game");
    return;
}

console.log("My hero:", localHero.GetUnitName());
```

**Important:** Всегда проверяйте результат на null перед использованием!

---

### GetHeroesList(): Hero[]

Возвращает массив ВСЕХ героев в игре (союзников и врагов).

```typescript
const allHeroes = EntitySystem.GetHeroesList();

for (const hero of allHeroes) {
    if (hero.IsDormant()) continue;
    
    const name = hero.GetUnitName().replace("npc_dota_hero_", "");
    const hp = hero.GetHealth();
    console.log(`${name}: ${hp} HP`);
}
```

**Filtering by team:**
```typescript
const localHero = EntitySystem.GetLocalHero();
if (!localHero) return;
const myTeam = localHero.GetTeamNum();

const allies = allHeroes.filter(h => h.GetTeamNum() === myTeam);
const enemies = allHeroes.filter(h => h.GetTeamNum() !== myTeam);
```

---

### GetCreepsList(): NPC[]

Возвращает всех крипов на карте (lane creeps, neutral creeps, summoned units).

```typescript
const creeps = EntitySystem.GetCreepsList();

// Только вражеские lane creeps рядом
const localHero = EntitySystem.GetLocalHero();
if (!localHero) return;
const nearbyEnemyCreeps = creeps.filter(creep => {
    if (!creep.IsAlive() || creep.IsDormant()) return false;
    if (creep.GetTeamNum() === localHero.GetTeamNum()) return false;
    
    const distance = localHero.GetDistance2DToEntity(creep);
    return distance <= 1000;
});

console.log(`${nearbyEnemyCreeps.length} enemy creeps nearby`);
```

**Use cases:**
- Last hit helper
- Lane push detector
- Farming scripts
- Creep aggro management

---

### GetCouriersList(): Courier[]

Возвращает всех курьеров в игре.

```typescript
const couriers = EntitySystem.GetCouriersList();
const myCourier = couriers.find(c => c.GetTeamNum() === localHero.GetTeamNum());

if (myCourier) {
    const [x, y, z] = myCourier.GetAbsOrigin();
    console.log(`Courier at: ${x.toFixed(0)}, ${y.toFixed(0)}`);
}
```

---

### GetRunesList(): Rune[]

Возвращает все руны на карте (bounty runes, power runes).

```typescript
const runes = EntitySystem.GetRunesList();

for (const rune of runes) {
    const runeName = rune.GetUnitName(); // "dota_item_rune_doubledamage", etc.
    const distance = localHero.GetDistance2DToEntity(rune);
    
    console.log(`Rune: ${runeName}, distance: ${distance.toFixed(0)}`);
}
```

**Example - Rune timer/notifier:**
```typescript
const RUNE_SPAWNS = [
    [-2273, 1800, 0],  // Top rune
    [2200, -1800, 0]   // Bottom rune
];

for (const spawnPos of RUNE_SPAWNS) {
    const runeHere = runes.find(r => r.GetDistance(spawnPos) < 100);
    if (runeHere) {
        const [screenX, screenY, visible] = runeHere.WorldToScreen();
        if (visible) {
            Renderer.DrawText([screenX, screenY], "RUNE!", [255, 255, 0, 255]);
        }
    }
}
```

---

### GetTowersList(): NPC[]

Возвращает все башни на карте.

```typescript
const towers = EntitySystem.GetTowersList();

// Вражеские башни
const enemyTowers = towers.filter(t => {
    return t.IsAlive() && t.GetTeamNum() !== localHero.GetTeamNum();
});

console.log(`${enemyTowers.length} enemy towers standing`);
```

**Tower range check:**
```typescript
const TOWER_ATTACK_RANGE = 700;

function isInTowerRange(hero: Hero): boolean {
    const towers = EntitySystem.GetTowersList();
    const enemyTowers = towers.filter(t => {
        return t.IsAlive() && 
               !t.IsDormant() && 
               t.GetTeamNum() !== hero.GetTeamNum();
    });
    
    for (const tower of enemyTowers) {
        const distance = hero.GetDistance2DToEntity(tower);
        if (distance <= TOWER_ATTACK_RANGE) {
            return true;
        }
    }
    
    return false;
}
```

---

### GetBarracksList(): NPC[]

Возвращает все бараки на карте.

```typescript
const barracks = EntitySystem.GetBarracksList();

for (const barrack of barracks) {
    const name = barrack.GetUnitName();
    const isAlive = barrack.IsAlive();
    
    console.log(`${name}: ${isAlive ? "alive" : "destroyed"}`);
}
```

---

### GetShopsList(): Entity[]

Возвращает все магазины на карте (base shop, side shop, secret shop).

```typescript
const shops = EntitySystem.GetShopsList();

// Найти ближайший магазин
let closestShop = null;
let minDistance = Infinity;

for (const shop of shops) {
    const distance = localHero.GetDistance2DToEntity(shop);
    if (distance < minDistance) {
        minDistance = distance;
        closestShop = shop;
    }
}

if (closestShop && minDistance <= 500) {
    console.log("In shop range!");
}
```

---

### GetProjectilesList(): LinearProjectile[]

Возвращает все летящие снаряды (projectiles).

```typescript
const projectiles = EntitySystem.GetProjectilesList();

for (const proj of projectiles) {
    const source = proj.GetSource();
    const target = proj.GetTarget();
    
    // Проверяем летит ли снаряд в нас
    if (target && target.GetIndex() === localHero.GetIndex()) {
        console.log("Incoming projectile!");
        
        // Можно попытаться уклониться
        // dodgeProjectile(proj);
    }
}
```

**Use cases:**
- Auto-dodge scripts
- Projectile prediction
- Disjoint detection

---

### GetEntitiesList(): Entity[]

Возвращает ВСЕ entities в игре (редко нужно).

**Warning:** Очень большой список, используйте осторожно!

```typescript
const allEntities = EntitySystem.GetEntitiesList();
console.log(`Total entities: ${allEntities.length}`);

// Фильтруем нужные
const wards = allEntities.filter(e => {
    const name = e.GetClassName();
    return name.includes("npc_dota_observer_wards");
});
```

---

## Common Patterns

### Получение локального героя безопасно
```typescript
function getLocalHero(): Hero | null {
    if (!Engine.IsInGame()) return null;
    
    const hero = EntitySystem.GetLocalHero();
    if (!hero || !hero.IsAlive()) return null;
    
    return hero;
}

// Использование
const hero = getLocalHero();
if (!hero) return;
```

### Поиск ближайшего врага из всех героев
```typescript
function findClosestEnemy(hero: Hero): Hero | null {
    const allHeroes = EntitySystem.GetHeroesList();
    
    const enemies = allHeroes.filter(h => {
        if (h.GetIndex() === hero.GetIndex()) return false;  // Не себя
        if (h.GetTeamNum() === hero.GetTeamNum()) return false;  // Не союзников
        if (!h.IsAlive() || h.IsDormant()) return false;  // Только живые и видимые
        return true;
    });
    
    if (enemies.length === 0) return null;
    
    // Сортируем по расстоянию
    enemies.sort((a, b) => {
        return hero.GetDistance2DToEntity(a) - hero.GetDistance2DToEntity(b);
    });
    
    return enemies[0];
}
```

### Подсчет живых героев каждой команды
```typescript
function getTeamAliveCount(): { radiant: number; dire: number } {
    const heroes = EntitySystem.GetHeroesList();
    
    let radiant = 0;
    let dire = 0;
    
    for (const hero of heroes) {
        if (!hero.IsAlive()) continue;
        
        if (hero.GetTeamNum() === 2) {
            radiant++;
        } else if (hero.GetTeamNum() === 3) {
            dire++;
        }
    }
    
    return { radiant, dire };
}
```

### Поиск enemies в fog of war
```typescript
// EntitySystem возвращает ВСЕХ героев, даже в fog
const allEnemies = EntitySystem.GetHeroesList().filter(h => {
    return h.GetTeamNum() !== localHero.GetTeamNum();
});

// Видимые враги (не в тумане)
const visibleEnemies = allEnemies.filter(h => !h.IsDormant() && h.IsAlive());

// Враги в тумане (известны но не видны)
const hiddenEnemies = allEnemies.filter(h => h.IsDormant() && h.IsAlive());

console.log(`Visible: ${visibleEnemies.length}, Hidden: ${hiddenEnemies.length}`);
```

---

## Performance Tips

1. **Cache results when possible:**
```typescript
// Bad - вызывается каждый кадр
OnDraw() {
    const heroes = EntitySystem.GetHeroesList();  // Expensive!
    // ...
}

// Good - кешируем на некоторое время
let cachedHeroes: Hero[] = [];
let lastCacheTime = 0;
const CACHE_DURATION = 1000;  // 1 секунда

function getHeroesCached(): Hero[] {
    const now = Date.now();
    if (now - lastCacheTime > CACHE_DURATION) {
        cachedHeroes = EntitySystem.GetHeroesList();
        lastCacheTime = now;
    }
    return cachedHeroes;
}
```

2. **Filter early:**
```typescript
// Фильтруем как можно раньше чтобы не обрабатывать лишнее
const validHeroes = EntitySystem.GetHeroesList()
    .filter(h => !h.IsDormant() && h.IsAlive());

for (const hero of validHeroes) {
    // Работаем только с видимыми и живыми
}
```

3. **Don't call in tight loops:**
```typescript
// Bad
for (let i = 0; i < 100; i++) {
    const heroes = EntitySystem.GetHeroesList();  // 100 вызовов!
}

// Good
const heroes = EntitySystem.GetHeroesList();
for (let i = 0; i < 100; i++) {
    // Используем один результат
}
```

---

## See Also
- [Entity API](./entity.md) - методы Entity, NPC, Hero
- [Hero API](./hero.md) - специфичные методы героев
