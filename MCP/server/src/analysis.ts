import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, posix } from "node:path";
import ts from "typescript";
import { commit, manifest, repository } from "./api-catalog.generated.js";
import { containers, signature, snapshot, suggest } from "./knowledge.js";

const options: ts.CompilerOptions = {
  noUnusedLocals: true, noUnusedParameters: true, strict: true, noEmit: true, skipLibCheck: true, allowJs: true, checkJs: true, types: [],
  target: ts.ScriptTarget.ES2022, lib: ["lib.es2022.d.ts"], module: ts.ModuleKind.CommonJS,
  moduleResolution: ts.ModuleResolutionKind.Node10, jsx: ts.JsxEmit.Preserve
};

const api = "/declarations/";
const project = "/project/";
const cache = new Map<string, ts.SourceFile>();
const builtin = new Map<string, string>();

type Session = { root: string; builder: ts.SemanticDiagnosticsBuilderProgram };
let last: Session | undefined;
let serial = 0;
let expire: NodeJS.Timeout | undefined;

export function session(files: Map<string, string>, root?: string, override?: { path: string; declarations: string }) {
  if (!files.size) throw new Error("No script files found");
  const previous = root && last?.root === root && !override ? last.builder : undefined;
  let reused = 0;
  // Only preload the trusted TypeScript libraries. Resolution never falls back to disk.
  if (!builtin.size) {
    const lib = dirname(ts.getDefaultLibFilePath(options));
    for (const name of readdirSync(lib)) {
      if (/^lib[.\w-]*\.d\.ts$/.test(name)) builtin.set("/lib/" + name, readFileSync(join(lib, name), "utf8"));
    }
    manifest.files.forEach((f, index) => builtin.set("/" + f.path, snapshot()[index]));
  }
  const sources = new Map(builtin);
  for (const [file, text] of files) {
    if (!file || file.split("/").includes("..") || posix.normalize(file) !== file || file.startsWith("/") || file.includes("\\")) throw new Error("Invalid input path");
    sources.set(project + file, text);
  }
  if (override) {
    if (!manifest.files.some(f => f.path === override.path)) throw new Error("Unknown catalog path");
    sources.set("/" + override.path, override.declarations);
  }
  const host: ts.CompilerHost = {
    fileExists: file => sources.has(file),
    readFile: file => sources.get(file),
    getSourceFile(file, target) {
      const text = sources.get(file);
      if (text === undefined) return;
      const fixed = builtin.has(file) && file !== "/" + override?.path;
      if (fixed && cache.has(file)) return cache.get(file);
      const old = previous?.getSourceFile(file);
      if (old && old.text === text) {
        if (file.startsWith(project)) reused++;
        return old;
      }
      const source = ts.createSourceFile(file, text, target, true);
      Object.assign(source, { version: String(++serial) });
      if (fixed) cache.set(file, source);
      return source;
    },
    getDefaultLibFileName: () => "/lib/lib.es2022.d.ts",
    getCurrentDirectory: () => "/",
    getCanonicalFileName: name => name,
    useCaseSensitiveFileNames: () => true,
    getNewLine: () => "\n",
    writeFile: () => { throw new Error("Static analysis cannot emit files"); }
  };
  const builder = ts.createSemanticDiagnosticsBuilderProgram(
    [...sources.keys()].filter(f => !f.startsWith("/lib/")), options, host, previous);
  // Drain affected files before reading per-file results, including unchanged importers.
  if (root && !override) {
    while (builder.getSemanticDiagnosticsOfNextAffectedFile()) { /* cached by the builder */ }
    last = { root, builder };
    clearTimeout(expire);
    expire = setTimeout(() => { last = undefined; }, 120_000).unref();
  }
  const program = builder.getProgram();
  const scripts = [...files.keys()].map(path => {
    const file = program.getSourceFile(project + path);
    if (!file) throw new Error("Cannot load script " + path);
    return file;
  });
  return { builder, program, scripts, checker: program.getTypeChecker(), reused };
}

export type AnalysisSession = ReturnType<typeof session>;
export function unused(d: ts.Diagnostic) {
  return [6133, 6138, 6192, 6196, 6198, 6199].includes(d.code);
}

export function diagnostics(context: AnalysisSession, file: ts.SourceFile) {
  return [...context.builder.getSyntacticDiagnostics(file), ...context.builder.getSemanticDiagnostics(file)];
}

export function location(file: ts.SourceFile, start: number) {
  const pos = file.getLineAndCharacterOfPosition(start);
  return { path: file.fileName.slice(project.length), line: pos.line + 1, column: pos.character + 1 };
}

export function qualifiedName(declaration: ts.Declaration) {
  const parts: string[] = [];
  for (let node: ts.Node = declaration; !ts.isSourceFile(node); node = node.parent) {
    const name = ts.getNameOfDeclaration(node as ts.Declaration);
    if (name) parts.unshift(name.getText().replace(/^["']|["']$/g, ""));
  }
  return parts.join(".");
}

export function analyze(files: Map<string, string>, offset = 0, limit = 100, root?: string) {
  const context = session(files, root);
  const { checker, scripts, reused } = context;
  type Position = ReturnType<typeof location>;
  const issues = [];
  let issueCount = 0;
  const observations: (Position & {
    symbol: string; status: "Observed"; inferred: { arguments: string[]; returns: string };
    declarations: ReturnType<typeof signature>["overloads"];
  })[] = [];
  const reviews: (Position & { reason: string; detail?: unknown })[] = [];
  let callsChecked = 0, reviewCount = 0, unresolvedCalls = 0, observationCount = 0;
  const show = (i: number) => i >= offset && i < offset + limit;
  for (const file of scripts) {
    for (const d of diagnostics(context, file)) {
      if (unused(d) || !show(issueCount++)) continue;
      const start = d.start ?? 0;
      const pos = location(file, start);
      issues.push({ ...pos, code: "TS" + d.code, status: "Conflict",
        call: file.text.slice(start, start + Math.min(d.length ?? 0, 100)),
        message: ts.flattenDiagnosticMessageText(d.messageText, "\n").slice(0, 1000) });
    }
    const review = (node: ts.Node, reason: string, detail?: unknown) => {
      if (show(reviewCount++)) reviews.push({ ...location(file, node.getStart()), reason, detail });
    };
    const visit = (node: ts.Node) => {
      if (node.kind === ts.SyntaxKind.AnyKeyword) review(node, "explicit-any");
      if (ts.isNonNullExpression(node)) review(node, "non-null-assertion");
      if ((ts.isAsExpression(node) || ts.isTypeAssertionExpression(node)) && node.type.getText() !== "const")
        review(node, "type-assertion");
      if (ts.isCallExpression(node) || ts.isNewExpression(node)) {
        const resolved = checker.getResolvedSignature(node);
        const decl = resolved?.declaration;
        if (decl && decl.getSourceFile().fileName.startsWith(api)) {
          const symbol = qualifiedName(decl);
          callsChecked++;
          if (ts.getJSDocDeprecatedTag(decl)) review(node, "Deprecated", signature(symbol));
          if (show(observationCount++)) observations.push({
            ...location(file, node.getStart()), symbol, status: "Observed",
            inferred: { arguments: node.arguments?.slice(0, 20).map(a => checker.typeToString(checker.getTypeAtLocation(a)).slice(0, 160)) ?? [],
              returns: checker.typeToString(checker.getTypeAtLocation(node)).slice(0, 160) },
            declarations: signature(symbol).overloads
          });
        } else if (!decl) {
          unresolvedCalls++;
          const access = node.expression;
          if (ts.isPropertyAccessExpression(access) && !checker.getSymbolAtLocation(access.name)) {
            const receiver = checker.getNonNullableType(checker.getTypeAtLocation(access.expression)).getSymbol();
            const parent = receiver?.declarations?.find(d => d.getSourceFile().fileName.startsWith(api));
            if (parent) {
              callsChecked++;
              if (show(reviewCount)) review(access, "unknown-member",
                suggest(qualifiedName(parent) + "." + access.name.text.slice(0, 120)));
              else reviewCount++;
            }
          }
        }
      }
      ts.forEachChild(node, visit);
    };
    visit(file);
  }
  return { source: "https://github.com/" + repository, branch: "pinned", commit, sourceFilesScanned: files.size,
    declarationsRead: manifest.files.length, recognizedContainers: containers, callsChecked, unresolvedCalls,
    status: issueCount ? "failed" : "passed", issueCount, issues,
    issuesTruncated: issueCount > issues.length, reviewCount, reviews, observationCount, observations,
    offset, limit, nextOffset: offset + limit < Math.max(issueCount, reviewCount, observationCount) ? offset + limit : null,
    reusedSourceFiles: reused,
    limitations: ["Pinned declarations, strict ES2022, no project tsconfig, dependencies or local .d.ts files.",
      "Observed calls can have type errors. Dynamic targets may be unresolved. Page offsets apply to each list. Up to 20 argument types per call."] };
}
