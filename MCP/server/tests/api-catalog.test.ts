import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import { searchApiCatalog } from "../src/api-catalog.js";
import { loadEntries, manifest, commit } from "../src/api-catalog.generated.js";
import { apiCallsOnLine, extractApiMembers } from "../src/core.js";

test("exact symbol wins over a longer name and links to a pinned source line", () => {
  const { results, total } = searchApiCatalog(" entitysystem . getlocalhero() ", 1);
  assert.ok(total >= 2);
  assert.equal(results.length, 1);
  assert.equal(results[0].signature, "GetLocalHero(): Hero | null");
  assert.match(commit, /^[a-f0-9]{40}$/);
  assert.equal(results[0].url, "https://github.com/melonity-public/template-custom-scripts/blob/" +
    commit + "/declarations/entity_system.d.ts#L" + results[0].line);
});

test("supports overloads, property names and signature tokens", () => {
  const { results } = searchApiCatalog("Renderer.SetDrawColor");
  assert.equal(results.filter(r => r.symbol === "Renderer.SetDrawColor").length, 2);
  assert.equal(searchApiCatalog("MenuOptionChange.newValue").results[0].signature, "newValue: T");
  assert.equal(searchApiCatalog("AddMultiSelect boolean[]").results[0].symbol, "Menu.AddMultiSelect");
  assert.equal(searchApiCatalog("MenuOptionChangeCallback").results[0].name, "MenuOptionChangeCallback");
});

test("bounded results, literal search and no matches", () => {
  assert.equal(searchApiCatalog("Menu", 50).results.length, 20);
  assert.equal(searchApiCatalog("Menu").results.length, 8);
  assert.deepEqual(searchApiCatalog("   ").results, []);
  assert.equal(searchApiCatalog(".*").total, 0);
  assert.equal(searchApiCatalog("noSuchApiSymbol").total, 0);
});

test("simple generic calls and merged namespaces are recognized by the validator", () => {
  const declarations = [
    "declare namespace Lookup { function Get<T = Entity>(key: number): T | null; }",
    "declare namespace Lookup { function Count(): number; }"
  ].join("\n");
  assert.deepEqual([...extractApiMembers(declarations).get("Lookup")!], ["Get", "Count"]);
  const calls = [...apiCallsOnLine("Lookup.Get<Hero>(1); Lookup.Count();")];
  assert.deepEqual(calls.map(m => m.slice(1, 3)), [["Lookup", "Get"], ["Lookup", "Count"]]);
});

test("test-only contracts match the pinned public signatures", () => {
  const entries = loadEntries("api");
  const src = readFileSync(new URL("../../runtime/tests/melonity-api-contract.d.ts", import.meta.url), "utf8");
  const file = ts.createSourceFile("api.d.ts", src, ts.ScriptTarget.Latest, true);
  const printer = ts.createPrinter({ removeComments: true });
  const owners = new Set(["Menu", "MenuOption", "MenuOptionChange", "EntitySystem", "Renderer"]);
  const checked = new Set<string>();
  for (const node of file.statements) {
    if (!ts.isClassDeclaration(node) && !ts.isModuleDeclaration(node) && !ts.isInterfaceDeclaration(node)) continue;
    const owner = node.name?.getText(file);
    if (!owner || !owners.has(owner)) continue;
    const members = ts.isModuleDeclaration(node)
      ? node.body && ts.isModuleBlock(node.body) ? node.body.statements : []
      : node.members;
    for (const member of members) {
      const signature = printer.printNode(ts.EmitHint.Unspecified, member, file)
        .replace(/\s+/g, " ").trim().replace(/^function /, "").replace(/;$/, "")
        .replace(/\bMenuLocale\b/g, "LocaleVariant");
      assert.ok(entries.some(e => e.owner === owner && e.signature === signature), owner + "." + signature);
      checked.add(owner);
    }
  }
  assert.deepEqual(checked, owners);
});

test("every declared file has indexed symbols and a consistent scope", () => {
  const paths = new Set(manifest.files.map(f => f.path));
  assert.equal(paths.size, manifest.files.length);
  for (const scope of ["api", "protobuf"] as const) {
    const counts = new Map<string, number>();
    for (const item of loadEntries(scope)) {
      assert.ok(item.name && item.kind && item.line > 0);
      assert.ok(paths.has(item.path));
      assert.equal(item.path.startsWith("declarations/protobufs/"), scope === "protobuf");
      counts.set(item.path, (counts.get(item.path) ?? 0) + 1);
    }
    for (const file of manifest.files.filter(f => f.scope === scope)) {
      assert.ok(file.count > 0, file.path);
      assert.equal(counts.get(file.path), file.count);
    }
  }
});

test("global declarations, callbacks, nested enums and protobuf members are searchable", () => {
  const register = searchApiCatalog("RegisterScript").results[0];
  assert.equal(register.symbol, "RegisterScript");
  assert.match(register.signature, /scriptName: string/);
  assert.equal(searchApiCatalog("ScriptDescription.OnUpdate").results[0].kind, "property");
  assert.equal(searchApiCatalog("Enum.MatchGroup.WestUS").results[0].kind, "enumMember");
  const field = "CMsgClientSuspended.time_end";
  assert.equal(searchApiCatalog(field, 3, "api").total, 0);
  assert.equal(searchApiCatalog(field, 3, "protobuf").results[0].signature, "time_end: number");
  assert.equal(searchApiCatalog(field).results[0].symbol, field);
});

test("pagination keeps overloads in source order", () => {
  const query = "Renderer.SetDrawColor";
  const first = searchApiCatalog(query, 1, "api");
  assert.equal(first.nextOffset, 1);
  const second = searchApiCatalog(query, 1, "api", first.nextOffset);
  assert.equal(second.nextOffset, null);
  assert.ok(first.results[0].line < second.results[0].line);
  assert.deepEqual(searchApiCatalog(query, 1, "api", 999).results, []);
});
