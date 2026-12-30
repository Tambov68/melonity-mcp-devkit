import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { analyze, session } from "../src/analysis.js";
import { classify } from "../src/compatibility.js";
import { compareVersions, generateDefinitions } from "../src/knowledge.js";
import { inspect, migration } from "../src/project.js";
import { aggregate, explain, generateTests, parseUsage, usageReport } from "../src/usage.js";

const one = (text: string) => new Map([["demo.ts", text]]);
const menu = "declarations/menu.d.ts";
const original = generateDefinitions(menu, 0, 48000).source;

test("paging preserves totals, positions and failure status on empty pages", () => {
  const files = one("Menu.AddToggle(); var a: any = null;\n".repeat(250));
  const pages = [0, 100, 200, 300].map(offset => analyze(files, offset));
  for (const key of ["issues", "observations", "reviews"] as const) {
    assert.deepEqual(pages.map(p => p[key].length), [100, 100, 50, 0]);
    assert.deepEqual(pages.flatMap(p => p[key].map(v => v.line)), Array.from({ length: 250 }, (_, i) => i + 1));
  }
  assert.deepEqual(pages.map(p => p.nextOffset), [100, 200, null, null]);
  assert.ok(pages.every(p => p.status === "failed" && p.issueCount === 250));
});

test("incremental builder rechecks importers and isolates unrelated project roots", () => {
  const files = new Map([["a.ts", "export function read(){ return 1 }"],
    ["b.ts", 'import { read } from "./a"; export const b: number = read();']]);
  const first = session(files, "root");
  assert.deepEqual(inspect(first).graph.map(g => g.kind), ["import", "project"]);
  files.set("a.ts", "export function read(){ return true }");
  const second = analyze(files, 0, 100, "root");
  assert.equal(second.reusedSourceFiles, 1);
  assert.equal(second.issues[0].path, "b.ts");
  assert.equal(second.issues[0].code, "TS2322");
  assert.equal(session(files, "other").reused, 0);
  files.delete("a.ts");
  assert.equal(analyze(files, 0, 100, "other").issues[0].code, "TS2307");
});

test("suggestions are limited to actual API calls and include exact edit offsets", () => {
  const source = [
    "export {}; const unused = 123;",
    "function handler() {}",
    'RegisterFunction("Example", handler);',
    'RegisterFunction("Other", handler); UnregisterFunction("Other", handler);',
    "for (let i=0;i<2;i++) Renderer.GetScreenSize();",
    'Menu.AddToggl([], "A", true);',
    'function local(Menu: { AddToggl(): void }) { Menu.AddToggl(); }',
    "local({ AddToggl() {} });"
  ].join("\n");
  const r = inspect(session(one(source)));
  assert.equal(r.leaks.length, 1);
  assert.equal(r.leaks[0].detail, "Example");
  assert.equal(r.dead.length, 1);
  assert.equal(r.performance[0].reason, "getter-in-loop");
  assert.equal(r.fixes.length, 1);
  const edit = r.fixes[0];
  assert.equal(source.slice(edit.start, edit.end), "AddToggl");
  assert.equal(analyze(one(source.slice(0, edit.start) + edit.after + source.slice(edit.end))).issueCount, 0);
});

test("version comparison distinguishes names, optional parameters, return types and overloads", () => {
  const renamed = original.replace("function AddToggle(whereAt:", "function AddToggle(path:");
  const diff = compareVersions(menu, renamed);
  assert.equal(diff.changes[0].status, "Compatible");
  assert.equal(diff.changes[0].reason, "parameter-name");
  const api = ["function Get(x: string): number"];
  assert.equal(classify(api, ["function Get(y: string, z?: number): number"]).compatibility, "compatible");
  assert.equal(classify(api, ["function Get(x: string, z: number): number"]).compatibility, "breaking");
  assert.equal(classify(api, ["function Get(x: string): number | null"]).reason, "nullable-return");
  assert.equal(classify(api, ["function Get(x: string): boolean"]).reason, "return-type");
  assert.equal(classify(api, []).compatibility, "breaking");
  assert.equal(classify(api, [], "Base.Get").reason, "now-inherited");
  assert.equal(classify(api, [...api, "function Get(x: number): number"]).compatibility, "review");
});

test("migration detects actual errors beyond the first page, excludes old errors and leaves pinned types intact", () => {
  const files = one("missing();\n" + 'Menu.AddToggle([], "A", true);\n'.repeat(101));
  const renamed = original.replace("function AddToggle(", "function RenamedToggle(");
  const plan = migration(files, "migration", menu, renamed, 100, 10);
  assert.equal(plan.newDiagnostics, 101);
  assert.equal(plan.reviewSites, 101);
  assert.deepEqual(plan.affectedFiles, ["demo.ts"]);
  assert.equal(plan.results.length, 10);
  assert.equal(analyze(files).issueCount, 1);
});

test("usage reports aggregate without paths, literals or source; dynamic arity stays uncertain", () => {
  const files = one('Menu.AddToggle([], "not-in-output", true); Renderer.GetScreenSize(); Menu.AddToggle();');
  const data = aggregate(session(files));
  const json = JSON.stringify(data);
  assert.doesNotMatch(json, /demo\.ts|not-in-output/);
  const report = usageReport(parseUsage(json));
  assert.equal(report.mismatches, 1);
  assert.equal(report.results[0].next[0].symbol, "Renderer.GetScreenSize");
  assert.equal(report.results[0].evidence, "arity-conflict");
  assert.throws(() => parseUsage('{"format": 99}'));
  assert.equal(explain("EntitySystem.GetLocalHero").nullableOverloads, 1);
});

test("generated contracts compile for generic classes, overloads, globals and inherited members", () => {
  for (const symbol of ["MenuOption.GetValue", "Renderer.SetDrawColor", "RegisterScript", "Hero.GetHealth"]) {
    assert.equal(generateTests(symbol).verified, true);
  }
  assert.throws(() => generateTests("Menu.Missing"));
});

test("documented example type-checks against the public snapshot", () => {
  const source = readFileSync(new URL("../../../docs/examples/verified.ts", import.meta.url), "utf8");
  assert.deepEqual(analyze(one(source)).issues, []);
});

test("Windows starters default to static mode and never supply a shared token", () => {
  for (const ext of ["ps1", "bat"]) {
    const script = readFileSync(new URL("../start-mcp-server." + ext, import.meta.url), "utf8");
    assert.match(script, /--no-bridge/);
    assert.doesNotMatch(script, /MELONITY_BRIDGE_TOKEN|[0-9a-f]{64}/i);
  }
});
