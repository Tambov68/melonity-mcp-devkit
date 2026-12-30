import { classify, inheritedMember } from "./compatibility.js";
import ts from "typescript";
import { extract } from "../scripts/symbols.mjs";
import { commit, loadDefinitions, loadEntries, manifest, repository, type Entry } from "./api-catalog.generated.js";

const full = (e: Entry) => e.owner ? e.owner + "." + e.name : e.name;
const entries = loadEntries("api");
const parents = new Map<string, string[]>();
const byName = new Map<string, Entry[]>();
for (const item of entries) {
  const name = full(item);
  const variants = byName.get(name) ?? [];
  variants.push(item);
  byName.set(name, variants);
  if (item.kind !== "class" && item.kind !== "interface") continue;
  const file = ts.createSourceFile("header.ts", item.signature + " {}", ts.ScriptTarget.Latest);
  const node = file.statements[0];
  if (!node || !(ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node))) continue;
  const bases = node.heritageClauses?.find(h => h.token === ts.SyntaxKind.ExtendsKeyword)?.types ?? [];
  parents.set(name, [...(parents.get(name) ?? []), ...bases.map(t => t.expression.getText(file))]);
}

export const containers = [...new Set(entries.map(e => e.owner).filter(Boolean))].sort();

function ancestors(name: string) {
  const seen = new Set([name]);
  for (const owner of seen) for (const base of parents.get(owner) ?? []) seen.add(base);
  return [...seen].slice(1);
}

function fact(e: Entry) {
  return { symbol: full(e), kind: e.kind, signature: e.signature, status: e.deprecated ? "Deprecated" : "Verified",
    url: "https://github.com/" + repository + "/blob/" + commit + "/" + e.path + "#L" + e.line };
}

export function signature(symbol: string) {
  const dot = symbol.lastIndexOf(".");
  const candidates = dot < 0 || symbol.endsWith(".constructor") ? [symbol] : [symbol, ...ancestors(symbol.slice(0, dot)).map(p => p + symbol.slice(dot))];
  const found = candidates.find(name => byName.has(name));
  return { commit, symbol, declaredAs: found, overloads: (found ? byName.get(found)! : []).map(fact) };
}

export function hierarchy(name: string) {
  if (!parents.has(name)) throw new Error("Unknown API class or interface: " + name);
  const bases = ancestors(name);
  return { commit, name, ancestors: bases.map(base => signature(base).overloads[0] ?? { symbol: base }),
    children: [...parents].filter(([, p]) => p.includes(name)).map(([child]) => child),
    members: [name, ...bases].map(owner => ({ owner,
      names: [...new Set(entries.filter(e => e.owner === owner && (owner === name || e.kind !== "constructor")).map(e => e.name))] })) };
}

function distance(a: string, b: string) {
  const costs = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = costs[0];
    costs[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = costs[j];
      costs[j] = Math.min(old + 1, costs[j - 1] + 1, prev + Number(a[i - 1] !== b[j - 1]));
      prev = old;
    }
  }
  return costs[b.length];
}

export function similar(symbol: string, limit = 5) {
  const dot = symbol.lastIndexOf(".");
  const owner = dot < 0 ? "" : symbol.slice(0, dot);
  const key = symbol.slice(dot + 1).toLowerCase();
  const owners = new Set([owner, ...ancestors(owner)]);
  const names = new Set(entries.filter(e => (!owner || owners.has(e.owner)) &&
    (e.kind === "method" || e.kind === "function")).map(full));
  const ranked = [...names].map(name => ({
    name, distance: distance(key, name.slice(name.lastIndexOf(".") + 1).toLowerCase())
  })).sort((a, b) => a.distance - b.distance || a.name.localeCompare(b.name));
  return { commit, status: "Inferred", candidates: ranked.slice(0, limit).map(r => ({
    ...r, overloads: signature(r.name).overloads
  })) };
}

export function suggest(symbol: string) {
  const exact = signature(symbol);
  if (exact.overloads.length) return { ...exact, action: "Check argument types, overload and nullability before changing the name." };
  const { candidates } = similar(symbol, 3);
  const close = candidates.filter(c => c.distance <= 2);
  return { commit, symbol, status: "Inferred", candidates: close,
    replacement: close.length && close[0].distance < (close[1]?.distance ?? Infinity) ?
      symbol.slice(0, symbol.lastIndexOf(".") + 1) + close[0].name.split(".").at(-1) : undefined };
}

export const examples = [
  { symbol: "Menu.AddToggle", source: 'const enabled = Menu.AddToggle(["Demo"], "Visible", true);\nconst visible: boolean = enabled.GetValue();' },
  { symbol: "Menu.AddSlider", source: 'const size = Menu.AddSlider(["Demo"], "Size", 1, 10, 4, 1);' },
  { symbol: "MenuOption.OnChange", source: 'const option = Menu.AddToggle(["Demo"], "Visible", false);\noption.OnChange(({ newValue }) => { const value: boolean = newValue; });' },
  { symbol: "Renderer.GetScreenSize", source: "const [width, height] = Renderer.GetScreenSize();" },
  { symbol: "Renderer.SetDrawColor", source: "Renderer.SetDrawColor(255, 255, 255, 255);" },
  { symbol: "EntitySystem.GetLocalHero", source: "const hero: Hero | null = EntitySystem.GetLocalHero();" },
  { symbol: "Entity.GetHealth", source: "declare const entity: Entity | null;\nconst health = entity?.GetHealth();" },
  { symbol: "EntitySystem.GetByIndex", source: "const found = EntitySystem.GetByIndex<Hero>(0);" }
];

export function findExamples(symbol: string) {
  const target = signature(symbol).declaredAs ?? symbol;
  return { commit, origin: "DevKit type-checked examples", results: examples.filter(e =>
    e.symbol === target || e.symbol.startsWith(target + ".") || e.symbol.endsWith("." + target))
    .map(e => ({ ...e, declarations: signature(e.symbol).overloads })) };
}

let definitions: string[] | undefined;
export function snapshot() {
  return definitions ??= loadDefinitions();
}

function fileIndex(path: string) {
  const index = manifest.files.findIndex(f => f.path === path);
  if (index < 0) throw new Error("Expected an exact declaration path from the catalog manifest.");
  return index;
}

export function generateDefinitions(path: string, offset = 0, length = 24000) {
  const text = snapshot()[fileIndex(path)];
  if (offset > text.length) throw new Error("Offset exceeds declaration length");
  const source = text.slice(offset, offset + length);
  const end = offset + source.length;
  return { path, commit, status: "Verified", offset, source, nextOffset: end < text.length ? end : null,
    total: text.length, url: "https://github.com/" + repository + "/blob/" + commit + "/" + path };
}

export function versionChanges(path: string, declarations: string) {
  const scope = manifest.files[fileIndex(path)].scope;
  const baseline = (scope === "api" ? entries : loadEntries(scope)).filter(e => e.path === path);
  const candidate = extract(path, declarations).entries.map(([, line, owner, name, kind, signature, deprecated]) =>
    ({ path, line, owner, name, kind, signature, deprecated }));
  function group(items: Entry[]) {
    const groups = new Map<string, string[]>();
    for (const e of items) {
      const key = full(e);
      const values = groups.get(key) ?? [];
      values.push(e.kind + " " + e.signature + (e.deprecated ? " @deprecated" : ""));
      groups.set(key, values);
    }
    return groups;
  }
  const before = group(baseline), after = group(candidate);
  const symbols = new Set([...before.keys(), ...after.keys()]);
  if (scope === "api") {
    for (const [key, values] of group(entries.filter(e => e.path !== path))) {
      if (!after.has(key) && !before.has(key)) after.set(key, values);
    }
  }
  const changes = [];
  for (const symbol of symbols) {
    const from = before.get(symbol) ?? [], to = after.get(symbol) ?? [];
    if (JSON.stringify(from) === JSON.stringify(to)) continue;
    changes.push({ symbol, change: !from.length ? "added" : !to.length ? "removed" : "changed",
      ...classify(from, to, !to.length ? inheritedMember(symbol, after) : undefined), from, to });
  }
  return changes;
}

export function compareVersions(path: string, declarations: string, offset = 0) {
  const changes = versionChanges(path, declarations);
  return { commit, path, total: changes.length, offset, nextOffset: offset + 50 < changes.length ? offset + 50 : null,
    changes: changes.slice(offset, offset + 50) };
}
