import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { fileURLToPath } from "node:url";
import test from "node:test";

test("MCP stdio returns verified signatures without access to a game installation", { timeout: 30000 }, async t => {
  const dir = await mkdtemp(join(tmpdir(), "devkit-stdio-"));
  const log = join(dir, "test.log");
  await writeFile(log, "");
  const child = spawn(process.execPath, ["--import", "tsx", fileURLToPath(new URL("../src/index.ts", import.meta.url)), "--no-bridge"], {
    env: { ...process.env, MELONITY_LOG_PATH: log, MELONITY_BRIDGE_SCRIPT_PATH: join(dir, "unused.js") }
  });
  const lines = createInterface({ input: child.stdout });
  const iterator = lines[Symbol.asyncIterator]();
  let diagnostics = "";
  child.stderr.setEncoding("utf8").on("data", chunk => { diagnostics += chunk; });
  t.after(async () => {
    lines.close();
    if (child.exitCode === null && child.signalCode === null) {
      const closed = once(child, "close");
      child.kill();
      await closed;
    }
    await rm(dir, { recursive: true, force: true });
  });
  const send = (method: string, params: object, id?: number) =>
    child.stdin.write(JSON.stringify({ jsonrpc: "2.0", method, params, id }) + "\n");
  async function response(id: number) {
    for (;;) {
      const next = await iterator.next();
      assert.equal(next.done, false, diagnostics);
      const message = JSON.parse(next.value);
      assert.equal(message.jsonrpc, "2.0");
      if (message.id !== id) continue; // list_changed notifications can arrive during startup
      assert.equal(message.error, undefined, JSON.stringify(message.error));
      return message.result;
    }
  }

  send("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } }, 1);
  const manifest = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8"));
  assert.equal((await response(1)).serverInfo.version, manifest.version);
  send("notifications/initialized", {});
  send("tools/list", {}, 2);
  const listed = (await response(2)).tools;
  assert.ok(!listed.some((t: { name: string }) => ["reload_scripts", "consume_logs", "bridge_status"].includes(t.name)));
  const tool = listed.find((item: { name: string }) => item.name === "search_melonity_api_catalog");
  assert.equal(tool.annotations.readOnlyHint, true);
  assert.equal(tool.annotations.openWorldHint, false);
  send("tools/call", { name: tool.name, arguments: { query: "Menu.AddMultiSelect", maxResults: 1 } }, 3);
  const result = await response(3);
  assert.ok(!result.isError);
  const data = JSON.parse(result.content[0].text);
  assert.equal(data.results.length, 1);
  assert.match(data.results[0].signature, /MenuOption<boolean\[\]>$/);
  send("tools/call", { name: tool.name, arguments: { query: "Enum.MatchGroup.WestUS", scope: "api" } }, 4);
  assert.equal(JSON.parse((await response(4)).content[0].text).results[0].kind, "enumMember");

  const config = JSON.stringify({ extends: "./base.json", files: ["sample.ts"] });
  await writeFile(join(dir, "tsconfig.json"), config);
  await writeFile(join(dir, "base.json"), JSON.stringify({
    compilerOptions: { strict: false, noCheck: true, noImplicitAny: false, strictNullChecks: false,
      incremental: true, target: "ES2022", lib: ["ES2022"], types: [] }
  }));
  const args = { name: "check_melonity_types", arguments: { projectPath: dir, strict: true } };
  await writeFile(join(dir, "sample.ts"), "function echo(x) { return x }\nconst label: string = null;");
  send("tools/call", args, 5);
  const failure = JSON.parse((await response(5)).content[0].text);
  assert.equal(failure.status, "failed");
  assert.deepEqual(failure.diagnostics.map((d: { code: string }) => d.code), ["TS7006", "TS2322"]);
  assert.equal(failure.diagnostics[0].file, "sample.ts");
  assert.equal(failure.diagnostics[1].line, 2);
  await writeFile(join(dir, "sample.ts"), "function echo(x: string) { return x }");
  send("tools/call", args, 6);
  assert.equal(JSON.parse((await response(6)).content[0].text).status, "passed");
  let id = 6;
  async function call(name: string, args: object) {
    send("tools/call", { name, arguments: args }, ++id);
    const result = await response(id);
    assert.ok(!result.isError, name + " " + result.content[0].text.slice(0, 160));
    return JSON.parse(result.content[0].text);
  }
  assert.equal((await call("get_api_signature", { symbol: "Hero.GetHealth" })).declaredAs, "Entity.GetHealth");
  assert.ok((await call("get_class_hierarchy", { name: "NPC" })).children.includes("Hero"));
  assert.equal((await call("find_api_examples", { symbol: "Menu.AddToggle" })).results.length, 1);
  assert.equal((await call("find_similar_methods", { symbol: "Menu.AddToggl" })).candidates[0].name, "Menu.AddToggle");
  assert.equal((await call("suggest_api_fix", { symbol: "Menu.AddToggl" })).replacement, "Menu.AddToggle");
  const path = "declarations/menu.d.ts";
  const page = await call("generate_type_definitions", { path, length: 48000 });
  assert.equal(page.nextOffset, null);
  assert.equal((await call("compare_api_versions", { path, declarations: page.source })).total, 0);
  assert.equal((await call("analyze_script", { source: "EntitySystem.GetLocalHero().GetHealth()" })).issues[0].code, "TS2531");
  await writeFile(join(dir, "sample.ts"), "const hero = EntitySystem.GetLocalHero(); hero?.GetHealth();");
  for (const name of ["check_api_compatibility", "validate_melonity_api_usage"]) {
    const report = await call(name, { projectPath: dir });
    assert.equal(report.status, "passed");
    assert.equal(report.callsChecked, 2);
  }
  const projectPath = dir;
  const symbol = "Entity.GetHealth";
  assert.equal((await call("generate_test_cases", { symbol })).verified, true);
  assert.equal((await call("explain_api_usage", { symbol })).ranges[0].min, 0);
  assert.equal((await call("get_api_usage_stats", { projectPath, symbol })).results[0].calls, 1);
  assert.equal((await call("get_project_health", { projectPath })).errors, 0);
  assert.equal((await call("get_call_graph", { projectPath, limit: 1 })).nextOffset, 1);
  for (const name of ["analyze_project", "find_dead_code", "analyze_performance", "find_event_leaks"]) {
    assert.equal((await call(name, { projectPath })).total, 0);
  }
  const input = { path, declarations: page.source.replace("function AddToggle(", "function RenamedToggle(") };
  assert.equal((await call("detect_breaking_changes", input)).results[0].symbol, "Menu.AddToggle");
  await writeFile(join(dir, "sample.ts"), 'Menu.AddToggle([], "A", true);');
  assert.equal((await call("generate_migration_plan", { projectPath, ...input })).newDiagnostics, 1);
  const original = 'Menu.AddToggl([], "A", true);';
  await writeFile(join(dir, "sample.ts"), original);
  assert.equal((await call("preview_code_fix", { projectPath })).results[0].after, "AddToggle");
  assert.equal(await readFile(join(dir, "sample.ts"), "utf8"), original);
  const last = await call("analyze_script", { source: "Menu.AddToggle();".repeat(250), offset: 200 });
  assert.equal(last.issues.length, 50);
  assert.equal(last.observations.length, 50);
  assert.equal(await readFile(join(dir, "tsconfig.json"), "utf8"), config);
  assert.deepEqual((await readdir(dir)).sort(), ["base.json", "sample.ts", "test.log", "tsconfig.json"]);
  await mkdir(join(dir, ".devkit"));
  await writeFile(join(dir, ".devkit", "usage.json"), JSON.stringify({
    format: 1, modules: 1, calls: 1, resolved: 1, modulesWithEvidence: 1,
    data: [{ symbol, calls: 1, modules: 1, arity: { 0: 1 }, next: [], inferredArguments: [] }]
  }));
  const stats = await call("get_api_usage_stats", { projectPath, localReport: true });
  assert.equal(stats.results[0].declaredAs, symbol);
  assert.equal(stats.compared, 1);
});
