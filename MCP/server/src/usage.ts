import ts from "typescript";
import { z } from "zod/v4";
import { analyze, qualifiedName, type AnalysisSession } from "./analysis.js";
import { commit } from "./api-catalog.generated.js";
import { findExamples, signature } from "./knowledge.js";
import { page } from "./project.js";

function bounds(symbol: string) {
  const limits: { min: number; max: number | null }[] = [];
  for (const f of signature(symbol).overloads) {
    if (!["function", "method"].includes(f.kind)) continue;
    const source = ts.createSourceFile("bounds.ts", "interface X { " + f.signature + " }", ts.ScriptTarget.Latest, true);
    const node = source.statements[0];
    const member = ts.isInterfaceDeclaration(node) && node.members[0];
    if (!member || !ts.isMethodSignature(member)) continue;
    const params = member.parameters.filter(p => p.name.getText() !== "this");
    limits.push({ min: params.filter(p => !p.questionToken && !p.dotDotDotToken && !p.initializer).length,
      max: params.some(p => p.dotDotDotToken) ? null : params.length });
  }
  return limits;
}

const count = z.number().int().nonnegative();
const name = z.string().regex(/^[\w$.]{1,200}$/);
const histogram = z.record(z.string().regex(/^(\d+|spread)$/), count);
const row = z.object({
  symbol: name, calls: count, modules: count, arity: histogram,
  next: z.array(z.object({ symbol: name, count })).max(5),
  inferredArguments: z.array(z.partialRecord(z.enum(["any", "unknown", "number", "string", "boolean", "null", "undefined",
    "never", "object", "function", "union", "array", "other"]), count)).max(20)
});
const schema = z.object({ format: z.literal(1), modules: count, calls: count, resolved: count, modulesWithEvidence: count,
  data: z.array(row).max(50000) });
type Usage = z.infer<typeof schema>;

export function parseUsage(json: string): Usage {
  const input = schema.safeParse(JSON.parse(json));
  if (!input.success) throw new Error("Invalid aggregate report format");
  return input.data;
}

export function aggregate(ctx: Pick<AnalysisSession, "checker" | "scripts">, localDeclaration?: string): Usage {
  const { checker, scripts } = ctx;
  const items = new Map<string, Omit<Usage["data"][number], "modules" | "next"> &
    { files: Set<string>; following: Map<string, number> }>();
  let calls = 0, resolved = 0, modulesWithEvidence = 0;
  function category(a: ts.Expression) {
    const t = checker.getBaseTypeOfLiteralType(checker.getTypeAtLocation(a));
    if (checker.isArrayType(t) || checker.isTupleType(t)) return "array";
    if (t.getCallSignatures().length) return "function";
    for (const key of ["Any", "Unknown", "NumberLike", "StringLike", "BooleanLike", "Null", "Undefined",
      "Never", "Object", "Union"] as const) {
      if (t.flags & ts.TypeFlags[key]) return key.replace("Like", "").toLowerCase();
    }
    return "other";
  }
  for (const file of scripts) {
    const before = resolved;
    const last = new Map<ts.Node, string>();
    function visit(node: ts.Node, scope: ts.Node) {
      if (ts.isFunctionLike(node)) scope = node;
      ts.forEachChild(node, child => visit(child, scope));
      if (!ts.isCallExpression(node)) return;
      calls++;
      const decl = checker.getResolvedSignature(node)?.declaration;
      if (!decl) return;
      const path = decl.getSourceFile().fileName.replace(/\\/g, "/");
      if (localDeclaration ? path !== localDeclaration : !path.startsWith("/declarations/")) return;
      let symbol = qualifiedName(decl);
      if (localDeclaration && !(ts.isInterfaceDeclaration(decl.parent) || ts.isClassDeclaration(decl.parent))) return;
      if (localDeclaration)
        symbol = symbol.split(".").slice(-2).join(".");
      if (!name.safeParse(symbol).success) return;
      const item = items.get(symbol) ?? { symbol, calls: 0, files: new Set<string>(), arity: {} as Record<string, number>,
        following: new Map<string, number>(), inferredArguments: [] as Record<string, number>[] };
      items.set(symbol, item);
      item.files.add(file.fileName);
      item.calls++;
      resolved++;
      const n = node.arguments.some(ts.isSpreadElement) ? "spread" : String(node.arguments.length);
      item.arity[n] = (item.arity[n] ?? 0) + 1;
      node.arguments.slice(0, 20).forEach((a, i) => {
        const bin = (item.inferredArguments[i] ??= {}) as Record<string, number>;
        const k = category(a);
        bin[k] = (bin[k] ?? 0) + 1;
      });
      const previous = items.get(last.get(scope) ?? "");
      if (previous) previous.following.set(symbol, (previous.following.get(symbol) ?? 0) + 1);
      last.set(scope, symbol);
    }
    visit(file, file);
    if (resolved > before) modulesWithEvidence++;
  }
  const data = [...items.values()].map(({ files, following, ...rest }) => ({ ...rest, modules: files.size,
    next: [...following].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([symbol, count]) => ({ symbol, count })) }));
  return { format: 1, modules: scripts.length, calls, resolved, modulesWithEvidence, data: data.sort((a, b) => b.calls - a.calls) };
}

export function usageReport(input: Usage, filter?: string, offset = 0, limit = 50) {
  const { data, ...summary } = input;
  let compared = 0, mismatches = 0;
  const rows = data.filter(x => !filter || x.symbol === filter || x.symbol.startsWith(filter + ".")).map(item => {
    const declaredAs = signature(item.symbol).declaredAs;
    const ranges = bounds(item.symbol);
    let conflicts = 0;
    for (const [size, n] of Object.entries(item.arity)) {
      if (!ranges.length || size === "spread") continue;
      compared += n;
      if (!ranges.some(r => +size >= r.min && (r.max === null || +size <= r.max))) conflicts += n;
    }
    mismatches += conflicts;
    const uncertain = item.inferredArguments.some(bin => bin.any || bin.unknown || bin.never);
    const evidence = conflicts ? "arity-conflict" : !ranges.length ? "unmatched" :
      uncertain || item.arity.spread ? "partial" : "arity-only";
    return { ...item, declaredAs, evidence, conflicts };
  });
  return { commit, summary, compared, mismatches,
    note: "Counts are static observations. Arity does not verify types. Next means AST order within one function, not runtime order.",
    ...page(rows, offset, limit) };
}

export function explain(symbol: string) {
  const entry = signature(symbol);
  return { ...entry, ranges: bounds(symbol), examples: findExamples(symbol).results,
    nullableOverloads: entry.overloads.filter(f => /\b(null|undefined)\b/.test(f.signature.split("):").at(-1)!)).length,
    deprecated: entry.overloads.some(f => f.status === "Deprecated") };
}

export function generateTests(symbol: string) {
  const info = signature(symbol);
  if (!info.declaredAs || !info.overloads.every(o => o.kind === "method" || o.kind === "function"))
    throw new Error("Expected an exact public method or function");
  const parts = info.declaredAs.split(".");
  const member = parts.pop()!;
  const owner = parts.join(".");
  const type = signature(owner).overloads[0];
  const generic = type?.signature.match(/^[\w ]+<([\w, ]+)>/)?.[1];
  const params = generic ? "<" + generic + ">" : "";
  const signatures = info.overloads.map(o => "  " + o.signature + ";").join("\n");
  const actual = !owner ? "{ " + member + ": typeof " + member + " }" :
    type?.kind === "namespace" ? "typeof " + owner : owner + params;
  const source = "interface Expected" + params + " {\n" + signatures + "\n}\n" +
    "type Assert<T extends true> = T;\nexport type Check" + params + " = Assert<" +
    actual + " extends Expected" + params + " ? true : false>;\n";
  const report = analyze(new Map([["contract.ts", source]]));
  if (report.issueCount) throw new Error("Cannot generate a verified contract for this declaration");
  return { commit, symbol, source, kind: "compile-only", verified: true };
}
