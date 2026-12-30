import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import ts from "typescript";

// Read the pinned Git objects, never the worktree or user scripts.
const repository = "melonity-public/template-custom-scripts";
const commit = "b8a7fa99feb34d9ce219c888e9047fb08a5306d4";
const root = process.argv[2];
if (!root) throw new Error("Pass the path to a clone of " + repository);
const scopes = {
  color: ["Color"],
  entity: ["Entity", "NPC", "Hero", "Ability", "Item"],
  entity_system: ["EntitySystem"],
  game_rules: ["GameRules"],
  input: ["Input"],
  menu: ["Menu", "MenuOption", "MenuOptionChange", "MenuOptionChangeCallback"],
  renderer: ["Renderer", "Image", "Font"],
  vector: ["Vector", "Vector2"]
};

const entries = [];
const printer = ts.createPrinter({ removeComments: true });
for (const [file, names] of Object.entries(scopes)) {
  const path = "declarations/" + file + ".d.ts";
  const source = execFileSync("git", ["-C", root, "show", commit + ":" + path], { encoding: "utf8" });
  const sf = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  if (sf.parseDiagnostics.length) throw new Error("Could not parse " + path);
  const add = (owner, name, node) => {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const signature = printer.printNode(ts.EmitHint.Unspecified, node, sf)
      .replace(/\s+/g, " ").trim().replace(/^(?:declare )?(?:function )?/, "").replace(/;$/, "");
    entries.push({ owner, name, signature, path, line });
  };
  for (const node of sf.statements) {
    const owner = node.name?.getText(sf);
    if (!names.includes(owner)) continue;
    if (ts.isTypeAliasDeclaration(node)) {
      add(owner, owner, node);
      continue;
    }
    const members = ts.isModuleDeclaration(node) && node.body && ts.isModuleBlock(node.body)
      ? node.body.statements : node.members;
    for (const member of members ?? []) {
      if (!member.name || !ts.isIdentifier(member.name)) continue;
      if (ts.getCombinedModifierFlags(member) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) continue;
      if (ts.isMethodDeclaration(member) || ts.isMethodSignature(member) || ts.isFunctionDeclaration(member)
          || ts.isPropertySignature(member) || ts.isPropertyDeclaration(member)) {
        add(owner, member.name.text, member);
      }
    }
  }
  for (const owner of names) {
    if (!entries.some(e => e.owner === owner)) throw new Error("No entries for " + owner);
  }
}
const target = new URL("../src/api-catalog.generated.ts", import.meta.url);
const result = [
  "// Generated from public declarations with npm run catalog. Do not edit by hand.",
  "export const repository = " + JSON.stringify(repository) + ";",
  "export const commit = " + JSON.stringify(commit) + ";",
  "export const entries = [",
  ...entries.map(entry => "  " + JSON.stringify(entry) + ","),
  "];", ""
].join("\n");
if (process.argv.includes("--check")) {
  if (readFileSync(target, "utf8").replace(/\r\n/g, "\n") !== result) throw new Error("Stale API catalog");
} else {
  writeFileSync(target, result);
}
console.log(entries.length + " signatures verified against " + commit);
