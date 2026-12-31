---
name: melonity
description: Melonity (Dota 2) scripting development with MCP
trigger: manual
---

# Melonity Development Skill

> Historical client-specific notes. For GPT and Codex use [AGENTS.md](../AGENTS.md) and [the current setup](../README.md). Check API names against the pinned catalog before use.

**Quick reference for AI assistants working with Melonity scripting**

## System Overview

- **Platform:** Melonity (Dota 2 cheat/script platform)
- **Language:** TypeScript/JavaScript
- **MCP Server:** `C:\Melonity\dev\mcp-server\MCP\server\`
- **Scripts:** `C:\Melonity\launcher_files\melonity_dota2\scripts\`
- **Latency:** ~3-5 seconds per command (embedded reload)

## Available MCP Tools

**Runtime (in-game):**
- `ping` - check connection
- `get_heroes` - all heroes data
- `get_entity_list` - entity indexes
- `get_entities_name` - entity names
- `get_entities_position` - entity positions
- `reload_scripts` - reload Melonity scripts

**Documentation:**
- `search_melonity_docs` - search official docs
- `search_official_melonity_template` - search template code
- `get_melonity_api_declaration` - get .d.ts files

## Key API Classes

```typescript
// Get local hero
const hero = EntitySystem.GetLocalHero();

// Get all heroes
const heroes = EntitySystem.GetHeroesList();

// Find enemies nearby
const enemies = hero.GetHeroesInRadius(1000, Enum.TeamType.Enemy);

// Use ability
const ability = hero.GetAbility("ability_name");
if (ability && ability.CanCast()) {
    ability.CastTarget(target);
}

// Draw on screen
const [x, y, onScreen] = hero.WorldToScreen();
if (onScreen) {
    Renderer.DrawText([x, y], "Text", [255, 255, 255, 255]);
}
```

## Script Template

```typescript
let MyScript: ScriptDescription = {};

MyScript.OnScriptLoad = () => {
    console.log("[my-script] loaded");
};

MyScript.OnUpdate = () => {
    if (!Engine.IsInGame()) return;
    // Game logic here
};

MyScript.OnDraw = () => {
    if (!Engine.IsInGame()) return;
    // Rendering here
};

RegisterScript(MyScript, "My Script Name");
```

## Workflow

1. **Understand** user request → break down requirements
2. **Check API** → use `search_official_melonity_template` to verify methods exist
3. **Write TypeScript** → use template above
4. **Compile** → webpack or tsc
5. **Deploy** → copy to scripts folder
6. **Test** → user reloads scripts, test with runtime tools

## Important Limitations

- ❌ HTTP to localhost is BLOCKED
- ❌ 3-5 sec latency (not for real-time combat)
- ❌ No SetInterval/setTimeout (use OnUpdate)
- ✅ Use for: data gathering, testing, rare commands

## Common Patterns

**Check game state:**
```typescript
if (!Engine.IsInGame()) return;
```

**Null safety:**
```typescript
const hero = EntitySystem.GetLocalHero();
if (!hero) return;
```

**Performance:**
```typescript
// Don't do heavy work every frame
let lastCheck = 0;
if (Date.now() - lastCheck < 1000) return;
lastCheck = Date.now();
```

## Documentation

**Full guide:** Read `CLAUDE.md` in project root for comprehensive documentation

**Examples:** See `docs/examples/` for working code samples

**API Reference:** Use `get_melonity_api_declaration("declarations/entity.d.ts")` for complete API

## Quick Commands

**Check status:**
```
Check Melonity bridge status
```

**Get game data:**
```
Get current heroes in game
```

**Create script:**
```
Create a script that shows enemy HP
```

---

**When to use this skill:** Activate when user mentions Melonity, Dota 2 scripting, or needs to work with the MCP server.
