<div align="center">

# 🎮 Melonity MCP Development Kit

**Autonomous AI-Powered Scripting for Dota 2**

[![Version](https://img.shields.io/badge/version-1.0.0-blue.svg)](https://github.com/yourusername/melonity-mcp-devkit/releases)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-blue.svg)](https://www.microsoft.com/windows)
[![Node](https://img.shields.io/badge/node-%3E%3D18-brightgreen.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.0-blue.svg)](https://www.typescriptlang.org/)
[![Dota 2](https://img.shields.io/badge/Dota%202-Melonity-red.svg)](https://melonity.dev)

[Features](#-features) • [Quick Start](#-quick-start) • [Documentation](#-documentation) • [Examples](#-examples) • [Contributing](#-contributing)

---

</div>

## 📖 Overview

**Melonity MCP Development Kit** is a complete, autonomous package for developing Dota 2 scripts using AI assistants. Unlike other solutions that require manual setup and reading through scattered documentation, this kit provides everything in one place with **one-click installation**.

### Why This Kit?

- 🚀 **One-Click Setup** — `setup.ps1` installs everything automatically
- 🤖 **AI-Ready** — Claude Code & any AI assistant instantly understand Melonity API
- 📚 **Complete Documentation** — 7 API references + 8000+ words of guides
- 💡 **Working Examples** — 5 scripts from simple to advanced
- 🌍 **Bilingual** — Russian API docs + English main documentation
- 🔧 **13 MCP Tools** — Ready-to-use tools for runtime interaction

**Perfect for:**
- 🎯 Beginners — automated setup, clear examples
- 🤖 AI Assistants — comprehensive documentation, no questions needed
- 🚀 Experienced Developers — advanced examples, full API reference

---

## ✨ Features

<table>
<tr>
<td width="50%">

### 🎯 For Users

- ⚡ **Automatic Installation** via PowerShell script
- 📦 **Self-Contained** — everything in one package
- 🔄 **Auto-Reload** — scripts reload automatically in Melonity
- 🎨 **5 Ready Examples** — from healthbars to combo executors
- 📖 **7 API Docs** — complete reference for all classes

</td>
<td width="50%">

### 🤖 For AI Assistants

- 📚 **8000+ Words** of structured documentation
- 🎯 **Clear API Reference** — all methods with examples
- 💡 **Common Patterns** — best practices included
- 🔍 **13 MCP Tools** — runtime bridge + documentation search
- ⚙️ **Claude Code Skill** — fast access via `/melonity`

</td>
</tr>
</table>

---

## 🚀 Quick Start

### Prerequisites

- Windows 10/11
- [Melonity](https://melonity.dev) installed
- Node.js 18+ (checked by setup script)
- PowerShell

### Installation

**3 simple steps:**

```powershell
# 1. Download and extract
# Download Melonity-MCP-DevKit-v1.0.zip from Releases

# 2. Run setup
cd path/to/mcp-server
.\setup.ps1

# 3. Restart Claude Code
# Close and reopen Claude Code
```

**That's it!** 🎉

The setup script automatically:
- ✅ Installs Node.js dependencies
- ✅ Builds MCP server
- ✅ Configures `.claude.json`
- ✅ Copies runtime bridge to Melonity
- ✅ Verifies everything works

### Verify Installation

In Claude Code, type:
```
Check Melonity bridge status
```

You should see: **"Bridge online with 13 available tools"** ✅

---

## 📚 Documentation

### API Reference

Complete documentation in `docs/API/`:

| File | Description |
|------|-------------|
| [entitysystem.md](docs/API/entitysystem.md) | Get heroes, creeps, runes, towers |
| [entity.md](docs/API/entity.md) | Entity/NPC base classes |
| [renderer.md](docs/API/renderer.md) | Drawing on screen |
| [input.md](docs/API/input.md) | Keyboard & mouse |
| [ability.md](docs/API/ability.md) | Hero abilities |
| [item.md](docs/API/item.md) | Inventory items |
| [game.md](docs/API/game.md) | Game time & state |

**[📖 Full Documentation Index](docs/README.md)**

### For AI Assistants

- **[CLAUDE.md](CLAUDE.md)** — 8000+ words comprehensive guide
- **[.claude/SKILL.md](.claude/SKILL.md)** — Quick reference for Claude Code
- Type `/melonity` in Claude Code for instant access

---

## 💡 Examples

5 working example scripts in `docs/examples/`:

### Basic Examples

**[01-simple-healthbar.ts](docs/examples/01-simple-healthbar.ts)**
```typescript
// Shows HP above all heroes with color indicators
// Green > 70%, Yellow 30-70%, Red < 30%
```

**[02-enemy-detector.ts](docs/examples/02-enemy-detector.ts)**
```typescript
// Alert when enemies within 1200 radius
// Shows names, distance, HP
```

**[03-hero-info.ts](docs/examples/03-hero-info.ts)**
```typescript
// Detailed info about your hero
// HP/Mana, attributes, items with cooldowns
```

### Advanced Examples

**[04-lasthit-helper.ts](docs/examples/04-lasthit-helper.ts)**
```typescript
// Last hit assistant for creeps
// Shows when creep dies from one hit
// Accounts for armor & projectile travel time
```

**[05-combo-executor.ts](docs/examples/05-combo-executor.ts)**
```typescript
// Auto combo execution (Lina example)
// Eul's → LSA → Dragon Slave → Laguna
// Hotkey activation (T on cursor target)
```

---

## 🛠️ MCP Tools

**Runtime Tools** (execute in-game):
- `ping` — verify connection
- `get_heroes` — get hero information
- `get_entity_list` — list all entities
- `get_entities_name` — get entity names
- `get_entities_position` — get positions
- `reload_scripts` — reload Melonity scripts

**Documentation Tools**:
- `search_melonity_docs` — search official docs
- `get_melonity_api_declaration` — get .d.ts files
- `search_official_melonity_template` — search template

**Project Tools**:
- `inspect_melonity_project` — analyze project structure
- `check_melonity_types` — validate TypeScript
- `validate_melonity_api_usage` — check API calls

---

## 🎯 Usage Examples

### Ask AI to Create Scripts

```
Create a script that shows HP above all heroes
```

AI will:
1. Read API documentation
2. Create TypeScript file
3. Compile to JavaScript
4. Copy to Melonity scripts folder
5. Test functionality

### Get Hero Information

```
Get list of all heroes in the game
```

AI calls `get_heroes` tool and shows formatted results.

### Debug Your Code

```
Check why my script isn't working
```

AI will:
1. Read your code
2. Run `check_melonity_types`
3. Validate API usage
4. Point out errors

---

## 🏗️ Architecture

```
Claude Code (AI)
    ↓ MCP Protocol (stdio)
MCP Server (Node.js)
    ↓ Embedded Commands (file-based IPC)
Runtime Bridge (JavaScript in Melonity)
    ↓ Melonity API
Dota 2 Game
```

### How It Works

1. AI makes request via MCP tool (e.g., `get_heroes`)
2. MCP Server embeds command in `melonity-bridge.js`
3. Melonity auto-reloads script (~3-5 sec)
4. Runtime Bridge executes command, writes result to log
5. MCP Server reads result from log
6. AI receives data

**Latency:** ~3-5 seconds per command (due to reload time)

---

## 🎓 Getting Started Guide

### For Beginners

1. **Install** using setup.ps1
2. **Read** [docs/README.md](docs/README.md)
3. **Study** example scripts in `docs/examples/`
4. **Ask AI** to explain or create scripts

### For AI Assistants

1. **Load** skill via `/melonity` command
2. **Read** [CLAUDE.md](CLAUDE.md) for complete instructions
3. **Use** MCP tools to interact with Melonity
4. **Reference** API docs in `docs/API/`

### Creating Your First Script

**Ask Claude Code:**
```
Create a script that shows enemy count nearby
```

**Or manually:**

```typescript
let MyScript: ScriptDescription = {};

MyScript.OnScriptLoad = () => {
    console.log("[my-script] loaded");
};

MyScript.OnUpdate = () => {
    if (!Engine.IsInGame()) return;
    
    const hero = EntitySystem.GetLocalHero();
    if (!hero) return;
    
    // Your logic here
};

MyScript.OnDraw = () => {
    // Draw on screen
};

RegisterScript(MyScript, "My Script");
```

**Compile & Deploy:**
```bash
tsc your-script.ts
# Copy to C:\Melonity\launcher_files\melonity_dota2\scripts\
```

---

## ⚠️ Known Limitations

**Latency:**
- Each command takes ~3-5 seconds (reload time)
- Not suitable for real-time combat loops
- Good for: development, testing, information gathering

**HTTP Blocking:**
- Melonity blocks HTTP requests to localhost
- Uses file-based IPC instead (embedded commands)

**Workarounds included** ✅

---

## 🤝 Contributing

Contributions are welcome! See [CONTRIBUTING.md](CONTRIBUTING.md) for guidelines.

**Ways to contribute:**
- 🐛 Report bugs
- 💡 Suggest features
- 📝 Improve documentation
- 🎨 Add example scripts
- 🌍 Translate documentation

---

## 📄 License

This project is licensed under the MIT License - see [LICENSE](LICENSE) file for details.

---

## 🙏 Acknowledgments

- **Melonity Team** — for the scripting platform
- **Anthropic** — for MCP Protocol and Claude
- **Umbrella Team** — for inspiration

---

## 📞 Support

- 📖 **Documentation**: [docs/README.md](docs/README.md)
- 🐛 **Issues**: [GitHub Issues](https://github.com/yourusername/melonity-mcp-devkit/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/yourusername/melonity-mcp-devkit/discussions)
- 🌐 **Melonity**: https://melonity.dev

---

<div align="center">

**Made with ❤️ for the Dota 2 scripting community**

[⬆ Back to Top](#-melonity-mcp-development-kit)

</div>