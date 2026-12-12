# Entity API

Базовый класс для всех игровых объектов в Dota 2.

## Hierarchy
```
Entity
  └─ ModelEntity
      └─ NPC
          └─ Hero
```

## Class: Entity

Базовый класс, представляющий любой объект в игровом мире.

### Properties

#### GetIndex(): number
Возвращает уникальный индекс entity.

```typescript
const index = entity.GetIndex();
```

#### GetClassName(): string
Возвращает имя класса entity (например, "C_DOTA_Unit_Hero_Lina").

#### GetTeamNum(): number
Возвращает номер команды (2 = Radiant, 3 = Dire).

```typescript
const team = hero.GetTeamNum();
if (team === 2) {
    console.log("Radiant hero");
}
```

---

## Class: ModelEntity extends Entity

Класс для объектов с визуальной моделью.

### Methods

#### GetAbsOrigin(): Vector
Возвращает 3D позицию объекта в мире.

```typescript
const pos = hero.GetAbsOrigin();
console.log(`Position: ${pos[0]}, ${pos[1]}, ${pos[2]}`);
```

#### GetRotation(): QAngle
Возвращает вращение объекта.

#### WorldToScreen(): [number, number, boolean]
Конвертирует мировые координаты объекта в экранные.

**Returns:** `[x, y, visible]`
- `x`, `y` - экранные координаты
- `visible` - true если объект видим на экране

```typescript
const [screenX, screenY, onScreen] = hero.WorldToScreen();
if (onScreen) {
    Renderer.DrawText([screenX, screenY], "Hero here!", [255, 255, 255, 255]);
}
```

#### IsDormant(): boolean
Возвращает true если entity спит (не в зоне видимости).

**Important:** Всегда проверяйте IsDormant() перед работой с entity!

```typescript
if (hero.IsDormant()) {
    return; // Не обрабатываем невидимых
}
```

---

## Class: NPC extends ModelEntity

Класс для всех юнитов (героев, крипов, нейтралов).

### Health & Mana

#### GetHealth(): number
Текущее здоровье юнита.

#### GetMaxHealth(): number
Максимальное здоровье юнита.

#### GetHealthRegeneration(): number
Скорость регенерации HP в секунду.

#### GetMana(): number
Текущая мана юнита.

#### GetMaxMana(): number
Максимальная мана юнита.

#### GetManaRegeneration(): number
Скорость регенерации маны в секунду.

```typescript
const hpPercent = hero.GetHealth() / hero.GetMaxHealth();
if (hpPercent < 0.3) {
    console.log("Low HP!");
}
```

### Attributes

#### GetStrength(): number
Значение силы (STR).

#### GetAgility(): number
Значение ловкости (AGI).

#### GetIntellect(): number
Значение интеллекта (INT).

### Combat Stats

#### GetMinDamage(): number
#### GetMaxDamage(): number
Минимальный и максимальный урон атаки.

#### GetAttackRange(): number
Дальность атаки.

#### GetAttackSpeed(): number
Скорость атаки (базовая).

#### GetAttacksPerSecond(): number
Количество атак в секунду.

```typescript
const dps = (hero.GetMinDamage() + hero.GetMaxDamage()) / 2 * hero.GetAttacksPerSecond();
console.log(`DPS: ${dps.toFixed(1)}`);
```

#### GetPhysicalArmorValue(): number
Значение физической брони.

#### GetMagicalArmorValue(): number
Магическая защита (0.25 = 25% resistance).

#### GetMoveSpeed(): number
Текущая скорость передвижения.

### Status Checks

#### IsAlive(): boolean
Жив ли юнит.

#### IsStunned(): boolean
Застанен ли юнит.

#### IsSilenced(): boolean
Под ли юнит под сайленсом.

#### IsInvisible(): boolean
Невидим ли юнит.

#### IsMoving(): boolean
Двигается ли юнит.

#### IsAttacking(): boolean
Атакует ли юнит в данный момент.

#### IsChannellingAbility(): boolean
Использует ли юнит channeling способность.

```typescript
if (hero.IsStunned() || hero.IsSilenced()) {
    return; // Не можем использовать способности
}
```

### Abilities & Items

#### GetAbilities(): Ability[]
Возвращает массив всех способностей юнита.

#### GetAbilityByName(name: string): Ability | undefined
Получить способность по имени.

```typescript
const blink = hero.GetAbilityByName("antimage_blink");
if (blink && blink.CanCast()) {
    // Можем использовать Blink
}
```

#### GetItems(): Item[]
Возвращает массив всех предметов в инвентаре.

#### GetItemByName(name: string): Item | undefined
Получить предмет по имени.

```typescript
const bkb = hero.GetItemByName("item_black_king_bar");
if (bkb && bkb.GetCooldown() === 0) {
    bkb.CastNoTarget();
}
```

### Modifiers

#### GetModifiers(): Modifier[]
Возвращает все активные модификаторы на юните.

#### GetModifierByName(name: string): Modifier | undefined
Получить модификатор по имени.

```typescript
const stunned = hero.GetModifierByName("modifier_stunned");
if (stunned) {
    const duration = stunned.GetRemainingTime();
    console.log(`Stunned for ${duration.toFixed(1)}s`);
}
```

### Distance & Position

#### GetDistance(pos: Vector): number
Возвращает расстояние до точки в 3D пространстве.

#### GetDistance2D(pos: Vector): number
Возвращает расстояние до точки в 2D (игнорируя высоту).

#### GetDistance2DToEntity(entity: Entity): number
Расстояние до другого entity в 2D.

```typescript
const distance = hero.GetDistance2DToEntity(enemy);
if (distance <= 1200) {
    console.log("Enemy in range!");
}
```

### Search Functions

#### GetUnitsInRadius(radius: number, teamType: TeamType): NPC[]
Получить всех юнитов в радиусе.

**TeamType:**
- `Enum.TeamType.Both` - все юниты
- `Enum.TeamType.Ally` - союзники
- `Enum.TeamType.Enemy` - враги

```typescript
const enemies = hero.GetUnitsInRadius(600, Enum.TeamType.Enemy);
console.log(`${enemies.length} enemies nearby`);
```

#### GetHeroesInRadius(radius: number, teamType: TeamType): Hero[]
Получить всех героев в радиусе.

```typescript
const nearbyAllies = hero.GetHeroesInRadius(1000, Enum.TeamType.Ally);
// Включает самого героя!
```

### Misc

#### GetUnitName(): string
Внутреннее имя юнита (например, "npc_dota_hero_lina").

```typescript
const name = hero.GetUnitName().replace("npc_dota_hero_", "");
console.log(`Hero: ${name}`);
```

#### GetCurrentLevel(): number
Текущий уровень героя (1-30).

#### GetCurrentXP(): number
Текущий опыт героя.

---

## Common Patterns

### Проверка видимости и состояния
```typescript
if (hero.IsDormant() || !hero.IsAlive()) {
    return; // Пропускаем
}
```

### Поиск ближайшего врага
```typescript
const enemies = localHero.GetHeroesInRadius(1500, Enum.TeamType.Enemy);
const validEnemies = enemies.filter(e => !e.IsDormant() && e.IsAlive());

if (validEnemies.length > 0) {
    // Сортируем по расстоянию
    validEnemies.sort((a, b) => {
        const distA = localHero.GetDistance2DToEntity(a);
        const distB = localHero.GetDistance2DToEntity(b);
        return distA - distB;
    });
    
    const closest = validEnemies[0];
    // Работаем с ближайшим врагом
}
```

### Проверка можно ли кастовать
```typescript
function canCastCombo(hero: Hero): boolean {
    if (!hero.IsAlive() || hero.IsStunned() || hero.IsSilenced()) {
        return false;
    }
    
    const mana = hero.GetMana();
    const requiredMana = 200; // Пример
    
    return mana >= requiredMana;
}
```

---

## See Also
- [Hero API](./hero.md) - расширенные методы для героев
- [Ability API](./ability.md) - работа со способностями
- [Item API](./item.md) - работа с предметами
