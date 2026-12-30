<div align="center">

# 🎮 Melonity MCP Development Kit

**DevKit 2.4 · TypeScript reference and MCP tools for Melonity**

[![Version](https://img.shields.io/badge/MCP-3.3.0-blue.svg)](https://github.com/Tambov68/melonity-mcp-devkit/blob/main/MCP/server/package.json)
[![License](https://img.shields.io/badge/license-MIT-green.svg)](LICENSE)
[![Platform](https://img.shields.io/badge/platform-Windows-blue.svg)](https://www.microsoft.com/windows)
[![Node](https://img.shields.io/badge/node-%3E%3D20-brightgreen.svg)](https://nodejs.org)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Dota 2](https://img.shields.io/badge/Dota%202-Melonity-red.svg)](https://melonity.dev)

[Features](#-features) • [Quick Start](#-quick-start) • [Documentation](#-documentation) • [Examples](#-examples) • [Contributing](#-contributing)

---

</div>

## 📖 Overview

The kit combines a local MCP server, a searchable API reference and a test contract for the runtime bridge. The [verified API guide](docs/API/verified.md) covers common type and nullability mistakes.

### Offline API search

After building the server, call `search_melonity_api_catalog` with `{"query":"EntitySystem.GetLocalHero"}`. The top result shows `GetLocalHero(): Hero | null` and links to the exact declaration on GitHub. The 2.4 snapshot covers all 69 official declaration files. Its 26,890 entries include 5,581 API symbols and 21,309 protobuf symbols. Use `scope` to narrow the results to `api` or `protobuf`. The [manifest](MCP/server/catalog/manifest.json) records the current revision and per-file counts. It works without a running game or a network connection.

### Offline analysis in DevKit 2.4

Call `analyze_script` with `{"source":"EntitySystem.GetLocalHero().GetHealth()"}` to see the nullable receiver diagnostic. Use `get_api_signature` with `{"symbol":"Hero.GetHealth"}` to find the declaration on `Entity`. The [nine new tools](docs/API/verified.md#анализ-скриптов-в-devkit-24) also cover hierarchy, examples, spelling suggestions, project checks, declaration generation and version comparison.

For the server alone, use Node.js 20+ and npm from the repository root.

```powershell
cd MCP/server
npm ci
npm run check:types
npm run build
npm test
npm start
```

See the [server guide](MCP/server/README.md) for MCP client configuration. The optional in-game bridge uses a separate setup.

**Perfect for:**
- 🎯 Beginners — automated setup, clear examples
- 🤖 AI Assistants — comprehensive documentation, no questions needed
- 🚀 Experienced Developers — advanced examples, full API reference

---

## Codex and type checks

Open the repository in Codex to use [AGENTS.md](AGENTS.md) and the [melonity-api skill](.agents/skills/melonity-api/SKILL.md). After [registering the MCP server](MCP/server/README.md#подключение-к-codex), try `$melonity-api Check the type of ScriptDescription.OnUpdate and show its source.`

For diagnostics, call `check_melonity_types` with an absolute `projectPath` and `strict: true`. DevKit checks the project with its pinned TypeScript compiler without editing tsconfig or writing build output. Omit the flag to use the project's installed compiler and configuration.

[Checks](.github/workflows/devkit.yml) run on pull requests and pushes to main. The [weekly sync](.github/workflows/sync-catalog.yml) compares the public declaration tree and proposes verified changes for review. It does not merge them automatically.

## ✨ Features

<table>
<tr>
<td width="50%">

### 🎯 For Users

- ⚡ **Automatic Installation** via PowerShell script
- 📦 **Self-Contained** — everything in one package
- 🔄 **Auto-Reload** — scripts reload automatically in Melonity
- 🎨 **5 Ready Examples** — from healthbars to combo executors
- 📖 **API guides** — verified signatures and usage examples

</td>
<td width="50%">

### 🤖 For AI Assistants

- 📚 **8000+ Words** of structured documentation
- 🎯 **API reference** — linked signatures and examples
- 💡 **Common Patterns** — best practices included
- 🔍 **MCP tools** — offline lookup, project checks and runtime bridge
- ⚙️ **Claude Code Skill** — fast access via `/melonity`

</td>
</tr>
</table>

---

## 🚀 Quick Start

### Prerequisites

- Windows 10/11
- [Melonity](https://melonity.dev) installed
- Node.js 20+ and npm
- PowerShell

### Installation

**3 simple steps:**

```powershell
# 1. Download and extract
# Download the repository ZIP from GitHub and extract it

# 2. Run setup
cd path/to/melonity-mcp-devkit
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

Use `bridge_status` to check the connection. Available runtime tools depend on the bridge.

---

## 📚 Documentation

### API Reference

Start with the verified catalog. Older guides include version-specific examples.

| File | Description |
|------|-------------|
| [verified.md](docs/API/verified.md) | Offline API search, typed options and nullable lookups |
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
- `bridge_status` and `consume_logs` — inspect the bridge and read logs
- `ping` — verify connection
- `get_heroes` — get hero information
- `get_entity_list` — list all entities
- `get_entities_name` — get entity names
- `get_entities_position` — get positions
- `reload_scripts` — reload Melonity scripts

**Documentation tools**
- `search_melonity_api_catalog` — search pinned signatures offline, including overloads
- `get_melonity_doc` — read an official documentation page
- `search_melonity_docs` — search official docs
- `get_melonity_api_declaration` — get .d.ts files
- `search_official_melonity_template` — search template

**Project Tools**:
- `inspect_melonity_project` — analyze project structure
- `search_melonity_project` and `read_melonity_project_file` — browse a local project
- `diagnose_melonity_error` — explain common errors
- `check_melonity_types` — validate TypeScript
- `validate_melonity_api_usage` — offline alias for `check_api_compatibility`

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
- 🐛 **Issues**: [GitHub Issues](https://github.com/Tambov68/melonity-mcp-devkit/issues)
- 💬 **Discussions**: [GitHub Discussions](https://github.com/Tambov68/melonity-mcp-devkit/discussions)
- 🌐 **Melonity**: https://melonity.dev

---

<div align="center">

**Made with ❤️ for the Dota 2 scripting community**

[⬆ Back to Top](#-melonity-mcp-development-kit)

</div>