import { execFileSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { brotliCompressSync, brotliDecompressSync, constants } from "node:zlib";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import ts from "typescript";

const repository = "melonity-public/template-custom-scripts";
const [root, mode] = process.argv.slice(2);
if (!root || ![undefined, "--check", "--update"].includes(mode)) {
  throw new Error("Usage: npm run catalog -- <template clone> [--check | --update]");
}
const out = new URL("../catalog/", import.meta.url);
const target = new URL("manifest.json", out);
const current = JSON.parse(readFileSync(target, "utf8"));
const git = (...args) => execFileSync("git", ["-C", root, ...args], {
  encoding: "utf8", maxBuffer: 32 * 1024 * 1024
});
const commit = mode === "--update" ? git("rev-parse", "HEAD").trim() : current.commit;
if (!/^[0-9a-f]{40}$/.test(commit)) throw new Error("Expected an immutable source revision");
const tree = git("rev-parse", commit + ":declarations").trim();
if (mode === "--update" && tree === current.tree) {
  console.log("The declaration tree is unchanged.");
  process.exit(0);
}
const paths = git("ls-tree", "-r", "--name-only", "-z", commit, "--", "declarations/")
  .split("\0").filter(file => file.endsWith(".d.ts"));
if (!paths.length) throw new Error("Empty declaration tree");
const groups = { api: [], protobuf: [] };
const files = [];
const declarations = new Map();
const printer = ts.createPrinter({ removeComments: true });
const header = (sf, node) => {
  const title = node.getText(sf).split("{", 1)[0].replace(/\s+/g, " ").trim();
  return title.replace(/^(?:export |declare )+/, "");
};

for (const path of paths) {
  if (!/^declarations\/[\w./-]+\.d\.ts$/.test(path) || path.includes("..")) throw new Error("Unexpected path " + path);
  const scope = path.startsWith("declarations/protobufs/") ? "protobuf" : "api";
  const list = groups[scope];
  const start = list.length;
  const source = git("show", commit + ":" + path);
  if (mode === "--check") declarations.set(resolve(root, path), source);
  const sf = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  if (sf.parseDiagnostics.length) throw new Error("Could not parse " + path);
  function add(owner, name, node, kind, text) {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const value = (text ?? printer.printNode(ts.EmitHint.Unspecified, node, sf))
      .replace(/\s+/g, " ").trim().replace(/^(?:export |declare )*(?:function )?/, "").replace(/;$/, "");
    list.push([files.length, line, owner, name, kind, value]);
  }
  function visit(node, owner = "") {
    if (ts.getCombinedModifierFlags(node) & (ts.ModifierFlags.Private | ts.ModifierFlags.Protected)) return;
    if (ts.isVariableStatement(node)) {
      for (const d of node.declarationList.declarations) visit(d, owner);
      return;
    }
    const name = node.name?.getText(sf).replace(/^["']|["']$/g, "");
    const full = owner ? owner + "." + name : name;
    if (ts.isModuleDeclaration(node)) {
      add(owner, name, node, "namespace", "namespace " + name);
      if (node.body && ts.isModuleBlock(node.body)) {
        for (const child of node.body.statements) visit(child, full);
      } else if (node.body) visit(node.body, full);
    } else if (ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node) || ts.isEnumDeclaration(node)) {
      const kind = ts.isClassDeclaration(node) ? "class" : ts.isInterfaceDeclaration(node) ? "interface" : "enum";
      add(owner, name, node, kind, header(sf, node));
      for (const member of node.members) visit(member, full);
    } else if (ts.isConstructorDeclaration(node) || ts.isConstructSignatureDeclaration(node)) {
      add(owner, "constructor", node, "constructor");
    } else if (ts.isCallSignatureDeclaration(node) || ts.isIndexSignatureDeclaration(node)) {
      add(owner, ts.isCallSignatureDeclaration(node) ? "(call)" : "[index]", node, "signature");
    } else if (name && !ts.isPrivateIdentifier(node.name)) {
      if (ts.isEnumMember(node)) add(owner, name, node, "enumMember");
      else if (ts.isFunctionDeclaration(node)) add(owner, name, node, "function");
      else if (ts.isMethodSignature(node) || ts.isMethodDeclaration(node)) add(owner, name, node, "method");
      else if (ts.isTypeAliasDeclaration(node) || ts.isVariableDeclaration(node) ||
               ts.isPropertyDeclaration(node) || ts.isPropertySignature(node) || ts.isAccessor(node)) {
        const kind = ts.isTypeAliasDeclaration(node) ? "type" : ts.isVariableDeclaration(node) ? "variable" : "property";
        if (node.type && ts.isTypeLiteralNode(node.type)) {
          add(owner, name, node, kind, header(sf, node) + " { … }");
          for (const member of node.type.members) visit(member, full);
        } else add(owner, name, node, kind);
      }
    }
  }
  for (const node of sf.statements) visit(node);
  files.push({ path, scope, count: list.length - start });
}
const manifest = { repository, commit, tree, files };
mkdirSync(out, { recursive: true });
for (const [scope, entries] of Object.entries(groups)) {
  const file = new URL(scope + ".br", out);
  const data = Buffer.from(JSON.stringify(entries));
  if (mode === "--check") {
    if (!brotliDecompressSync(readFileSync(file)).equals(data)) throw new Error("Stale catalog " + scope);
  } else {
    writeFileSync(file, brotliCompressSync(data, { params: { [constants.BROTLI_PARAM_QUALITY]: 6 } }));
  }
  console.log(scope, entries.length);
}
if (mode === "--check") {
  if (JSON.stringify(manifest) !== JSON.stringify(current)) throw new Error("Stale catalog manifest");

  // Test the same fixture against the pinned source, independent of the bridge stub.
  const options = { strict: true, noEmit: true, types: [], lib: ["lib.es2022.d.ts"],
    target: ts.ScriptTarget.ES2022, skipLibCheck: true };
  const host = ts.createCompilerHost(options);
  const read = host.readFile;
  host.readFile = file => declarations.get(resolve(file)) ?? read(file);
  const fixture = fileURLToPath(new URL("../../runtime/tests/verified-api.types.ts", import.meta.url));
  const program = ts.createProgram([...declarations.keys(), fixture], options, host);
  const diagnostics = ts.getPreEmitDiagnostics(program);
  if (diagnostics.length) {
    throw new Error(ts.formatDiagnostics(diagnostics, host));
  }
  console.log("Public template type fixture passed.");
} else writeFileSync(target, JSON.stringify(manifest, null, 2) + "\n");
console.log(files.length + " declaration files at " + commit);
