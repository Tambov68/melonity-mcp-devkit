---
name: melonity-api
description: Look up public Melonity TypeScript declarations, resolve version mismatches, and diagnose type errors in a Melonity project or the DevKit catalog. Use for API contracts, callback signatures, and catalog maintenance.
---

# Melonity declarations and type checks

Use the project's own declarations for its build. For an API question, look up a qualified name with `search_melonity_api_catalog`. Use `scope: "api"` for game types and `scope: "protobuf"` for generated messages. Search for the unqualified method or the base class when an inherited member is missing. Follow `nextOffset` for additional matches.

Quote the relevant signature and link the returned URL. Check the commit, overloads and possible null values. A truncated signature needs the full declaration. To check a different revision, use `get_melonity_api_declaration` with its relative path and compare the reported commit. Template examples can target a different revision.

For a type error, read the reported file and its tsconfig. Use `check_melonity_types` with an absolute project path and `strict: true` for a no-emit diagnostic run with the DevKit compiler. Compare with the project's configured compiler if the result differs. Diagnose the first error at the declaration or use site. Preserve null checks and generic value types. Confirm a change with a repeat check. Report the compiler version and any remaining errors.

If the MCP server is unavailable, the DevKit repository contains the same offline index. From `MCP/server` after building, use `node --input-type=module -e "import {searchApiCatalog} from './dist/api-catalog.js'; console.log(searchApiCatalog('Menu.AddToggle'))"`. Use `node scripts/check-strict.mjs /absolute/path/to/tsconfig.json` for structured diagnostics. Read the returned status even when the process exits normally.

For catalog changes, see the repository's `AGENTS.md` and `MCP/server/README.md`. A declaration lookup or compiler check does not require the game, live bridge commands, or uploading the user's project.
