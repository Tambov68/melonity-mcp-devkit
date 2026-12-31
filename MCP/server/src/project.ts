import ts from "typescript";
import { diagnostics, location, qualifiedName, session, unused, type AnalysisSession } from "./analysis.js";
import { commit } from "./api-catalog.generated.js";
import { signature, suggest, versionChanges } from "./knowledge.js";

type Position = ReturnType<typeof location>;
type Finding = Position & { reason: string; detail: string };
type Edge = Position & { caller: string; target: string; kind: "api" | "project" | "import" };
type Edit = Position & { before: string; after: string; start: number; end: number };

export function page<T>(items: T[], offset = 0, limit = 50) {
  return { total: items.length, offset, nextOffset: offset + limit < items.length ? offset + limit : null,
    results: items.slice(offset, offset + limit) };
}

function label(node: ts.Node) {
  const pos = location(node.getSourceFile(), node.getStart());
  const name = ts.getNameOfDeclaration(node as ts.Declaration) ??
    (ts.isVariableDeclaration(node.parent) ? node.parent.name : undefined);
  return pos.path + ":" + pos.line + ":" + pos.column + "#" + (name?.getText() ?? "anonymous");
}

export function inspect(ctx: AnalysisSession) {
  const graph: Edge[] = [], dead: Finding[] = [], performance: Finding[] = [], leaks: Finding[] = [], fixes: Edit[] = [];
  const registrations = new Map<string, Position[]>(), removals = new Set<string>();
  const { checker, scripts } = ctx;
  let errors = 0, unresolved = 0;
  function declarationOf(node: ts.Node) {
    const symbol = checker.getSymbolAtLocation(node);
    if (!symbol) return;
    return (symbol.flags & ts.SymbolFlags.Alias ? checker.getAliasedSymbol(symbol) : symbol).declarations?.[0];
  }
  for (const file of scripts) {
    const at = (node: ts.Node) => location(file, node.getStart());
    const diagnosticsHere = diagnostics(ctx, file);
    const typoPositions = new Set<number>();
    for (const d of diagnosticsHere) {
      if (unused(d)) dead.push({ ...location(file, d.start ?? 0), reason: "unused",
        detail: ts.flattenDiagnosticMessageText(d.messageText, "\n").slice(0, 300) });
      else errors++;
      if ((d.code === 2339 || d.code === 2551) && d.start !== undefined) typoPositions.add(d.start);
    }
    const seen = new Map<string, Set<string>>();
    function visit(node: ts.Node, caller: string, loop: boolean) {
      if (ts.isFunctionLike(node)) {
        caller = label(node);
        loop = false;
      }
      if (ts.isIterationStatement(node, false)) loop = true;
      if (ts.isImportDeclaration(node) || ts.isExportDeclaration(node)) {
        const target = node.moduleSpecifier && declarationOf(node.moduleSpecifier)?.getSourceFile();
        if (target?.fileName.startsWith("/project/")) graph.push({ ...at(node), caller,
          kind: "import", target: location(target, 0).path });
      }
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const decl = checker.getResolvedSignature(node)?.declaration;
        const path = decl?.getSourceFile().fileName;
        if (decl && path?.startsWith("/project/")) graph.push({ ...at(node), caller, target: label(decl), kind: "project" });
        if (!decl) unresolved++;
        if (decl && path?.startsWith("/declarations/")) {
          const target = qualifiedName(decl);
          graph.push({ ...at(node), caller, kind: "api", target });
          if (node.arguments?.length === 0 && /^(Get|Is|Has)[A-Z]/.test(target.split(".").at(-1)!)) {
            const calls = seen.get(caller) ?? new Set<string>();
            seen.set(caller, calls);
            const key = node.expression.getText();
            if (loop || calls.has(key)) performance.push({ ...at(node),
              reason: loop ? "getter-in-loop" : "repeated-getter", detail: target });
            calls.add(key);
          }
          if (target === "RegisterFunction" || target === "UnregisterFunction") {
            const [event, fn] = node.arguments ?? [];
            if (event && fn && ts.isStringLiteralLike(event)) {
              const handler = ts.isIdentifier(fn) ? declarationOf(fn) : undefined;
              const key = JSON.stringify([event.text, handler ? label(handler) : label(fn)]);
              if (target === "RegisterFunction") {
                const list = registrations.get(key) ?? [];
                list.push(at(node));
                registrations.set(key, list);
              } else removals.add(key);
            }
          }
        }
      }
      if (ts.isPropertyAccessExpression(node) && typoPositions.has(node.name.getStart())) {
        const owner = checker.getNonNullableType(checker.getTypeAtLocation(node.expression)).getSymbol()
          ?.declarations?.find(d => d.getSourceFile().fileName.startsWith("/declarations/"));
        if (owner) {
          const before = node.name.text;
          const hint = suggest(qualifiedName(owner) + "." + before.slice(0, 120));
          const after = hint.replacement?.split(".").at(-1);
          if (after && after !== before) fixes.push({ ...at(node.name), before, after,
            start: node.name.getStart(), end: node.name.getEnd() });
        }
      }
      ts.forEachChild(node, child => visit(child, caller, loop));
    }
    visit(file, location(file, 0).path, false);
  }
  for (const [key, list] of registrations) {
    for (const [i, pos] of list.entries()) {
      if (i || !removals.has(key)) leaks.push({ ...pos, reason: i ? "duplicate-registration" : "no-matching-unregister",
        detail: JSON.parse(key)[0] });
    }
  }
  const health = { commit, files: scripts.length, reusedSourceFiles: ctx.reused, errors, unresolved,
    edges: graph.length, unused: dead.length, performanceHints: performance.length, eventWarnings: leaks.length, fixes: fixes.length };
  return { health, graph, dead, performance, leaks, fixes };
}

export function projectReport(name: string, ctx: AnalysisSession, offset = 0, limit = 50) {
  const { health, graph, dead, performance, leaks, fixes } = inspect(ctx);
  const warnings = "Static candidates only. Getters may change value. Event matching covers direct named handlers and literal events.";
  switch (name) {
    case "get_project_health": return { ...health, warnings };
    case "get_call_graph": return { health, ...page(graph, offset, limit) };
    case "find_dead_code": return { health, ...page(dead, offset, limit) };
    case "analyze_performance": return { health, warnings, ...page(performance, offset, limit) };
    case "find_event_leaks": return { health, warnings, ...page(leaks, offset, limit) };
    case "preview_code_fix": return { health, applied: false, units: "UTF-16 offsets, end exclusive", ...page(fixes, offset, limit) };
    case "analyze_project": return { health, warnings, ...page([...dead, ...performance, ...leaks], offset, limit) };
    default: throw new Error("Unknown analysis");
  }
}

function problems(context: AnalysisSession) {
  return context.scripts.flatMap(file => diagnostics(context, file).filter(d => !unused(d)).map(d => ({
    ...location(file, d.start ?? 0), code: "TS" + d.code,
    message: ts.flattenDiagnosticMessageText(d.messageText, "\n").slice(0, 500)
  })));
}

export function migration(files: Map<string, string>, root: string, path: string, declarations: string, offset = 0, limit = 50) {
  const changes = versionChanges(path, declarations);
  const baseline = session(files, root);
  const calls = inspect(baseline).graph.filter(e => e.kind === "api");
  const existing = new Set(problems(baseline).map(d => JSON.stringify(d)));
  const candidate = session(files, undefined, { path, declarations });
  const added = problems(candidate).filter(d => !existing.has(JSON.stringify(d)));
  const affected = new Set(added.map(d => d.path));
  const relevant = new Set(changes.filter(c => c.compatibility !== "compatible").map(c => c.symbol));
  const steps = calls.filter(c => relevant.has(c.target)).map(c => {
    affected.add(c.path);
    return { ...c, action: "Review changed signature", before: signature(c.target).overloads };
  });
  return { commit, path, changes: changes.length, affectedFiles: [...affected].sort(), newDiagnostics: added.length,
    reviewSites: steps.length, ...page([...added.map(d => ({ ...d, action: "Resolve diagnostic" })), ...steps], offset, limit) };
}
