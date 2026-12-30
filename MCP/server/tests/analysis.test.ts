import assert from "node:assert/strict";
import test from "node:test";
import { analyze } from "../src/analysis.js";
import { manifest, commit } from "../src/api-catalog.generated.js";
import { compareVersions, examples, findExamples, generateDefinitions, hierarchy, signature,
  similar, snapshot, suggest } from "../src/knowledge.js";

const check = (text: string) => analyze(new Map([["main.ts", text]]));

test("compiler follows aliases, generics and inheritance, ignores strings, comments and shadowing", () => {
  const result = analyze(new Map([
    ["src/helper.ts", "export const lookup = EntitySystem.GetByIndex;"],
    ["src/app.ts", [
      'import { lookup } from "./helper";',
      'const label = "Menu.Bad()"; // RegisterScript()',
      'function local(Menu: { Bad(): void }) { Menu.Bad(); }',
      'function RegisterScript() {} RegisterScript();',
      'const hero = lookup<Hero>(\n  0\n);',
      'hero?.GetHealth();'
    ].join("\n")]
  ]));
  assert.deepEqual(result.issues, []);
  assert.equal(result.callsChecked, 2);
  assert.deepEqual(result.observations.map(o => o.symbol), ["EntitySystem.GetByIndex", "Entity.GetHealth"]);
});

test("strict compiler reports arity, argument and nullability errors with locations", () => {
  const r = check('export {};\nRegisterScript({});\nMenu.AddToggle([], "A", 3);\nEntitySystem.GetLocalHero().GetHealth();\nfunction f(x) {}');
  assert.deepEqual(r.issues.map(i => [i.line, i.code]), [[2, "TS2554"], [3, "TS2345"], [4, "TS2531"], [5, "TS7006"]]);
  assert.equal(r.status, "failed");
  assert.ok(r.issues.every(i => i.column > 0 && i.path === "main.ts"));
});

test("overload resolution, misspelling hints, deprecated calls and explicit escape hatches", () => {
  const r = check('Renderer.SetDrawColor(1,2);\nMenu.AddToggl();\nconst x: any = null; x! as string; const n = 1 as const;\nMenu.IsKeyDownOnce(1);');
  assert.ok(r.issues.some(i => i.code === "TS2575"));
  assert.deepEqual(r.reviews.map(o => o.reason),
    ["unknown-member", "explicit-any", "type-assertion", "non-null-assertion", "Deprecated"]);
  assert.match(JSON.stringify(r.reviews[0]), /"replacement":"Menu.AddToggle"/);
});

test("only virtual scripts and trusted declarations participate; repeated calls are independent", () => {
  assert.throws(() => analyze(new Map([["../bad.ts", ""]])), /Invalid/);
  const a = check('/// <reference path="../../outside.d.ts" />\nconst localOnly = 1;');
  assert.ok(a.issues.some(i => i.code === "TS6053"));
  assert.ok(check("localOnly;").issues.some(i => i.code === "TS2304"));
  const js = analyze(new Map([["app.js", 'Menu.AddToggle([], "Test", 2)']]));
  assert.equal(js.issues[0].code, "TS2345");
});

test("declarations, ancestors, overloads and candidate spellings are traceable", () => {
  assert.equal(signature("Hero.GetHealth").declaredAs, "Entity.GetHealth");
  assert.equal(signature("Renderer.SetDrawColor").overloads.length, 2);
  assert.ok(signature("Menu.AddToggle").overloads[0].url.includes(commit));
  assert.equal(signature("Menu.IsKeyDownOnce").overloads[0].status, "Deprecated");
  assert.ok(hierarchy("NPC").children.includes("Hero"));
  assert.ok(hierarchy("Hero").members.some(m => m.owner === "Entity" && m.names.includes("GetHealth")));
  assert.throws(() => hierarchy("BadName"));
  assert.equal(similar("Menu.AddToggl").candidates[0].name, "Menu.AddToggle");
  assert.equal(suggest("Hero.GetHealt").replacement, "Hero.GetHealth");
  assert.equal(suggest("Menu.NotEvenClose").replacement, undefined);
});

test("all curated examples compile with the snapshot and resolve to the intended API", () => {
  const result = analyze(new Map(examples.map((e, i) => [i + ".ts", "export {};\n" + e.source])));
  assert.deepEqual(result.issues, []);
  for (const [i, e] of examples.entries()) assert.ok(result.observations.some(o =>
    o.path === i + ".ts" && o.symbol === e.symbol), e.symbol);
  assert.equal(findExamples("Hero.GetHealth").results.length, 1);
});

test("every printed declaration file round-trips through the public symbol index", () => {
  for (const [i, f] of manifest.files.entries()) {
    assert.equal(compareVersions(f.path, snapshot()[i]).total, 0, f.path);
  }
  assert.throws(() => generateDefinitions("../secret"));
  const path = "declarations/menu.d.ts";
  const first = generateDefinitions(path, 0, 20);
  assert.equal(first.nextOffset, 20);
  const rest = generateDefinitions(path, 20, 100000);
  assert.equal(rest.nextOffset, null);
  const candidate = first.source + rest.source + "\ndeclare function Added(): void;";
  assert.deepEqual(compareVersions(path, candidate).changes.map(c => c.change), ["added"]);
  assert.throws(() => compareVersions(path, "declare class {"));
  const changed = compareVersions(path, candidate.replace("defaultValue: boolean", "defaultValue: number"));
  assert.ok(changed.changes.some(c => c.change === "changed" && c.status === "Conflict"));
  assert.ok(compareVersions(path, "").changes.every(c => c.change === "removed"));
});
