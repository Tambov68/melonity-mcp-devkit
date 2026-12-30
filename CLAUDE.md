# Melonity Development Kit - AI Instructions

> Historical client-specific notes. For GPT and Codex use [AGENTS.md](AGENTS.md) and [the current setup](README.md). Check API names against the pinned catalog before use.

**Comprehensive guide for AI assistants working with Melonity (Dota 2) scripting**

## Table of Contents

1. [System Overview](#system-overview)
2. [Available Tools](#available-tools)
3. [API Quick Reference](#api-quick-reference)
4. [Script Development Workflow](#script-development-workflow)
5. [Common Patterns](#common-patterns)
6. [Examples](#examples)
7. [Troubleshooting](#troubleshooting)
8. [Platform Limitations](#platform-limitations)

---

## System Overview

### What is Melonity?

Melonity is a premium cheat platform for Dota 2 with TypeScript/JavaScript scripting capability. Scripts run inside the game client with access to game entities, rendering, and input.

### Architecture

```
You (AI Assistant)
    ↓ MCP Protocol
MCP Server (Node.js, stdio)
    ↓ Embedded Commands (file modification + reload)
Runtime Bridge (melonity-bridge.js in game)
    ↓ Melonity API
Dota 2 Game Client
```

**Key Points:**
- MCP Server runs locally on user's machine
- Communication uses embedded commands (NOT HTTP - localhost is blocked)
- Commands take ~3-5 seconds to execute (reload time)
- All game data accessed through Melonity API classes

### File Locations

- **MCP Server:** `C:\Melonity\dev\mcp-server\MCP\server\`
- **Runtime Bridge:** `C:\Melonity\launcher_files\melonity_dota2\scripts\melonity-bridge.js`
- **Game Log:** `C:\Melonity\launcher_files\melonity_dota2\melonity.log`
- **User Scripts:** `C:\Melonity\launcher_files\melonity_dota2\scripts\*.js`

---

## Available Tools

### Runtime Tools (Execute in Game)

**`ping`** - Check bridge connection
```javascript
// Returns: { alive: true, time: number, tick: number, in_game: boolean }
```

**`get_heroes`** - Get all heroes information
```javascript
// Returns array of:
{
  index: number,
  name: string,          // "npc_dota_hero_pudge"
  team: number,          // 2 = Radiant, 3 = Dire
  level: number,
  alive: boolean,
  health: number,
  max_health: number,
  mana: number,
  max_mana: number,
  position: { x, y, z },
  is_local: boolean      // true if player's hero
}
```

**`get_entity_list`** - Get entity indexes by class
```javascript
// Args: { class_name?: string }  // e.g. "C_DOTA_BaseNPC_Hero"
// Returns: number[]  // entity indexes
```

**`get_entities_name`** - Get names for entity indexes
```javascript
// Args: { indexes: number[] }
// Returns array of: { index, unit_name, class_name }
```

**`get_entities_position`** - Get positions for entity indexes
```javascript
// Args: { indexes: number[] }
// Returns array of: { index, position: {x,y,z} | null }
```

**`reload_scripts`** - Reload Melonity scripts
```javascript
// Triggers script reload in game
```

### Documentation Tools

**`search_melonity_docs(query, maxResults?)`** - Search official docs

**`get_melonity_doc(url)`** - Get specific doc page

**`search_official_melonity_template(query, maxResults?)`** - Search template code

**`get_melonity_api_declaration(path)`** - Get .d.ts file (e.g. "declarations/entity.d.ts")

### Project Tools

**`inspect_melonity_project(projectPath)`** - Analyze project structure

**`read_melonity_project_file(projectPath, relativePath)`** - Read file

**`check_melonity_types(projectPath)`** - Run TypeScript type check

---

## API Quick Reference

### Core Classes Hierarchy

```
MemoryAccessor
  └─ Entity
      ├─ ModelEntity
      │   └─ NPC
      │       ├─ Hero
      │       ├─ Courier
      │       └─ Tower
      ├─ Player
      ├─ Ability
      │   └─ Item
      └─ Modifier
```

### Entity (Base Class)

**Common Methods:**
```typescript
GetIndex(): number                    // Entity index
GetClassName(): string                // "C_DOTA_BaseNPC_Hero"
GetAbsOrigin(): Vector               // {x, y, z} position
GetTeamNum(): number                 // 2=Radiant, 3=Dire
GetHealth(): number
GetMaxHealth(): number
IsAlive(): boolean
IsDormant(): boolean
GetDistance(point: Vector): number
GetDistance2D(point: Vector): number

// Type checks
IsNPC(): this is NPC
IsHero(): this is Hero
IsPlayer(): this is Player
IsAbility(): this is Ability
IsItem(): this is Item
```

### NPC (Units, Heroes, Creeps)

**Additional Methods:**
```typescript
GetCurrentLevel(): number
GetMana(): number
GetMaxMana(): number
GetUnitName(): string                // "npc_dota_hero_pudge"
GetMoveSpeed(): number
IsMoving(): boolean
GetAttackRange(): number
GetPhysicalArmorValue(): number

// Items & Abilities
GetItems(inRealInventory?: boolean): Item[]
GetItem(itemName: string): Item | null
HasItem(itemName: string): boolean
GetAbilities(): Ability[]
GetAbility(abilityName: string): Ability | null

// Modifiers
GetModifiers(): Modifier[]
GetModifier(modifierName: string): Modifier | null
HasModifier(modifierName: string): boolean

// State
IsStunned(): boolean
IsSilenced(): boolean
IsIllusion(): boolean
IsVisible(): boolean
IsChannellingAbility(): boolean
```

### Hero (Playable Heroes)

**Additional Methods:**
```typescript
GetPlayerID(): number
GetCurrentXP(): number
GetAbilityPoints(): number
GetRespawnTime(): number
GetStrength(): number
GetAgility(): number
GetIntellect(): number
GetPrimaryAttribute(): Enum.Attributes
GetRecentDamage(): number
```

### Ability & Item

**Ability Methods:**
```typescript
GetName(): string                    // "pudge_meat_hook"
GetLevel(): number
GetCooldown(): number               // Remaining cooldown
GetCooldownLength(): number         // Total cooldown
GetManaCost(): number
CanCast(): boolean                  // Can use right now
GetCastRange(): number
IsPassive(): boolean
IsUltimate(): boolean
IsChannelling(): boolean

// Casting
CastTarget(target: Entity, queue?: boolean): void
CastNoTarget(queue?: boolean): void
CastPosition(position: Vector, queue?: boolean): void
Toggle(queue?: boolean): void
```

**Item Additional:**
```typescript
GetCurrentCharges(): number
GetCost(): number
IsPurchasable(): boolean
```

### EntitySystem (Namespace)

```typescript
EntitySystem.GetEntitiesList(): Entity[]
EntitySystem.GetHeroesList(): Hero[]
EntitySystem.GetByIndex<T>(index: number): T | null
EntitySystem.GetLocalHero(): Hero | null
```

### GameRules (Namespace)

```typescript
GameRules.GetTickCount(): number
GameRules.GetGameTime(): number
GameRules.GetGameState(): number
GameRules.IsDaytime(): boolean
GameRules.GetTeamKills(team: number): number
```

### Engine (Namespace)

```typescript
Engine.IsInGame(): boolean
Engine.ReloadScripts(): void
```

### Renderer (Namespace)

```typescript
Renderer.DrawText(pos: Vector, text: string, color?: Color): void
Renderer.DrawLine(from: Vector, to: Vector, color?: Color): void
Renderer.DrawCircle(center: Vector, radius: number, color?: Color): void
Renderer.WorldToScreen(pos: Vector): [number, number, boolean]
```

### Input (Namespace)

```typescript
Input.GetWorldCursorPos(): Vector
Input.IsKeyDown(key: Enum.ButtonCode): boolean
Input.IsKeyDownOnce(key: Enum.ButtonCode): boolean
```

### Menu (Namespace)

```typescript
Menu.AddToggle(path: string[], label: string, defaultValue: boolean): MenuToggle
Menu.AddSlider(path: string[], label: string, min: number, max: number, default: number): MenuSlider
Menu.AddInputBox(path: string[], label: string, default: string): MenuInputBox

// Menu items have .GetValue() and .SetValue() methods
```

---

## Script Development Workflow

### 1. Understand Requirements

User request → Break down into:
- What game data needed? (heroes, entities, game state)
- What actions to perform? (draw, cast abilities, move)
- When to execute? (every frame, on event, conditional)

### 2. Check API Availability

Before writing code:
- Use `search_official_melonity_template` to find similar code
- Use `get_melonity_api_declaration` to verify method signatures
- Check if required methods exist in API

### 3. Create TypeScript File

**Template:**
```typescript
let ScriptName: ScriptDescription = {};

ScriptName.OnScriptLoad = () => {
    console.log("[script-name] loaded");
};

ScriptName.OnUpdate = () => {
    // Called every frame
    if (!Engine.IsInGame()) return;
    
    // Your logic here
};

ScriptName.OnDraw = () => {
    // Called every frame for rendering
    if (!Engine.IsInGame()) return;
    
    // Your rendering here
};

RegisterScript(ScriptName, "Script Display Name");
```

**Callbacks Available:**
- `OnScriptLoad` - Called once when script loads
- `OnScriptUnload` - Called when script unloads
- `OnUpdate` - Called every frame (game logic)
- `OnDraw` - Called every frame (rendering)
- `OnPrepareUnitOrders` - Before player command sent
- `OnGameEvent` - On game events

### 4. Common Patterns

**Get Local Hero:**
```typescript
const localHero = EntitySystem.GetLocalHero();
if (!localHero || !localHero.IsAlive()) return;
```

**Find Enemies in Radius:**
```typescript
const enemies = localHero.GetHeroesInRadius(1000, Enum.TeamType.Enemy);
for (const enemy of enemies) {
    if (enemy.IsAlive() && !enemy.IsDormant()) {
        // Do something with enemy
    }
}
```

**Use Ability:**
```typescript
const ability = localHero.GetAbility("pudge_meat_hook");
if (ability && ability.CanCast()) {
    ability.CastPosition(target.GetAbsOrigin());
}
```

**Draw on Screen:**
```typescript
const [screenX, screenY, onScreen] = hero.WorldToScreen();
if (onScreen) {
    Renderer.DrawText([screenX, screenY], `HP: ${hero.GetHealth()}`, [255, 255, 255, 255]);
}
```

### 5. Compile & Deploy

**Manual:**
```powershell
cd C:\path\to\project
npx webpack --config webpack.config.js
copy dist\script.js C:\Melonity\launcher_files\melonity_dota2\scripts\
```

**Then:** User reloads scripts in Melonity

### 6. Test

Use `get_heroes` or other runtime tools to verify script behavior.

---

## Common Patterns

### Pattern: Health Bar Above Heroes

```typescript
ScriptName.OnDraw = () => {
    if (!Engine.IsInGame()) return;
    
    const heroes = EntitySystem.GetHeroesList();
    for (const hero of heroes) {
        if (hero.IsDormant()) continue;
        
        const [x, y, onScreen] = hero.WorldToScreen();
        if (!onScreen) continue;
        
        const hpPercent = hero.GetHealth() / hero.GetMaxHealth();
        const color: Color = hpPercent > 0.5 ? [0, 255, 0, 255] : [255, 0, 0, 255];
        
        const text = `${hero.GetUnitName()}: ${hero.GetHealth()}/${hero.GetMaxHealth()}`;
        Renderer.DrawText([x, y - 30], text, color);
    }
};
```

### Pattern: Auto-Cast Ability When Enemy in Range

```typescript
ScriptName.OnUpdate = () => {
    if (!Engine.IsInGame()) return;
    
    const localHero = EntitySystem.GetLocalHero();
    if (!localHero || !localHero.IsAlive()) return;
    
    const ability = localHero.GetAbility("pudge_meat_hook");
    if (!ability || !ability.CanCast()) return;
    
    const enemies = localHero.GetHeroesInRadius(1000, Enum.TeamType.Enemy);
    for (const enemy of enemies) {
        if (enemy.IsAlive() && !enemy.IsDormant()) {
            ability.CastPosition(enemy.GetAbsOrigin());
            break;
        }
    }
};
```

### Pattern: Track Enemy Cooldowns

```typescript
const cooldownTracker = new Map<number, Map<string, number>>();

ScriptName.OnUpdate = () => {
    if (!Engine.IsInGame()) return;
    
    const enemies = EntitySystem.GetHeroesList().filter(h => 
        h.GetTeamNum() !== EntitySystem.GetLocalHero()?.GetTeamNum()
    );
    
    for (const enemy of enemies) {
        const heroIndex = enemy.GetIndex();
        if (!cooldownTracker.has(heroIndex)) {
            cooldownTracker.set(heroIndex, new Map());
        }
        
        const abilities = enemy.GetAbilities();
        for (const ability of abilities) {
            if (ability.IsUltimate()) {
                const cd = ability.GetCooldown();
                cooldownTracker.get(heroIndex)!.set(ability.GetName(), cd);
            }
        }
    }
};
```

---

## Examples

See `docs/examples/` for complete working examples:
- **basic/simple-healthbar.ts** - Draw HP above heroes
- **basic/enemy-detector.ts** - Alert when enemy nearby
- **advanced/combo-executor.ts** - Execute ability combos
- **advanced/dodge-projectiles.ts** - Auto-dodge incoming projectiles

---

## Troubleshooting

### "Command timed out"

**Cause:** Bridge script not loaded or not responding.

**Solution:**
1. Check bridge status with `mcp__melonity__bridge_status`
2. If offline, user needs to reload scripts in Melonity
3. Verify `melonity-bridge.js` exists in scripts folder

### "Unknown method"

**Cause:** Tool name incorrect or not registered.

**Solution:**
- Check tool name spelling
- Verify bridge is online
- Use `bridge_status` to see available tools

### TypeScript Errors

**Cause:** API method doesn't exist or wrong signature.

**Solution:**
1. Use `get_melonity_api_declaration` to check actual API
2. Search official template for correct usage
3. Update code to match real API

### Script Doesn't Load

**Cause:** Syntax error, runtime error, or wrong RegisterScript call.

**Solution:**
1. Check game log for errors
2. Verify RegisterScript is called with correct arguments
3. Ensure OnScriptLoad callback exists

---

## Platform Limitations

### HTTP Request Blocking

**Limitation:** Melonity blocks ALL HTTP requests to localhost/local IPs.

**Impact:** Cannot use HTTP-based IPC for real-time communication.

**Workaround:** Current system uses embedded commands (file modification + reload).

### High Latency

**Limitation:** Each command takes ~3-5 seconds (reload time).

**Impact:** Not suitable for real-time combat decisions or high-frequency operations.

**Use Cases:**
- ✅ Getting game information for analysis
- ✅ Testing/debugging scripts
- ✅ Rare commands (reload, check status)
- ❌ Real-time combat automation
- ❌ Frame-by-frame decision making

### No SetInterval/setTimeout

**Limitation:** Standard JavaScript timers don't exist in Melonity environment.

**Workaround:** Use `OnUpdate` callback with manual timing:
```typescript
let lastTime = 0;
ScriptName.OnUpdate = () => {
    const now = Date.now();
    if (now - lastTime < 1000) return;  // Every 1 second
    lastTime = now;
    
    // Your code
};
```

### File System API Different

**Limitation:** `FileSystem` API is Melonity-specific, not standard Node.js.

**Methods:**
```typescript
FileSystem.ReadFile(path: string): string | null
FileSystem.WriteFile(path: string, content: string): void
FileSystem.FileExists(path: string): boolean
```

---

## Development Best Practices

### Always Check Game State

```typescript
if (!Engine.IsInGame()) return;
```

### Null Checks

```typescript
const hero = EntitySystem.GetLocalHero();
if (!hero) return;

const ability = hero.GetAbility("ability_name");
if (!ability) return;
```

### Performance

- Don't do heavy computation every frame
- Cache results when possible
- Use early returns to skip unnecessary work

### Error Handling

```typescript
try {
    // Your code
} catch (error) {
    console.log(`[script-name] error: ${error}`);
}
```

---

## When to Use Which Tool

**Need game data NOW?** → Use runtime tools (`get_heroes`, etc.)

**Need API documentation?** → Use `search_official_melonity_template` or `get_melonity_api_declaration`

**Creating new script?** → Start with template, check API, write code, compile

**Script not working?** → Use `check_melonity_types`, read game log

**Need examples?** → Search template or look in `docs/examples/`

---

## Final Notes

- **Be patient:** 3-5 sec latency is normal
- **Verify API:** Always check official declarations before using methods
- **Test incrementally:** Start simple, add complexity
- **Read logs:** Game log has valuable error information
- **Ask user to reload:** Scripts need reload to take effect

---

**Version:** 1.0.0  
**Last Updated:** 2026-12-12  
**For:** AI Assistants working with Melonity/Dota 2
