import ts from "typescript";

const printer = ts.createPrinter({ removeComments: true });
const header = (sf, node) => {
  const title = node.getText(sf).split("{", 1)[0].replace(/\s+/g, " ").trim();
  return title.replace(/^(?:export |declare )+/, "");
};

export function extract(path, source, index = 0) {
  const list = [];
  const sf = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true);
  if (sf.parseDiagnostics.length) throw new Error("Could not parse " + path);
  const deprecatedNodes = [];
  function add(owner, name, node, kind, text) {
    const line = sf.getLineAndCharacterOfPosition(node.getStart(sf)).line + 1;
    const value = (text ?? printer.printNode(ts.EmitHint.Unspecified, node, sf))
      .replace(/\s+/g, " ").trim().replace(/^(?:export |declare )*(?:function )?/, "").replace(/;$/, "");
    if (ts.getJSDocDeprecatedTag(node)) deprecatedNodes.push(node);
    list.push([index, line, owner, name, kind, value, ...(ts.getJSDocDeprecatedTag(node) ? [true] : [])]);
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
  // Preserve deprecations without copying documentation into the compiler snapshot.
  let definition = printer.printFile(sf);
  if (deprecatedNodes.length) {
    const clean = ts.createSourceFile(path, definition, ts.ScriptTarget.Latest, true);
    const positions = [];
    function pair(original, printed) {
      if (original.kind !== printed?.kind) throw new Error("Unstable AST for " + path);
      if (deprecatedNodes.includes(original)) positions.push(printed.getStart(clean));
      const children = [];
      ts.forEachChild(printed, child => { children.push(child); });
      let i = 0;
      ts.forEachChild(original, child => pair(child, children[i++]));
    }
    pair(sf, clean);
    for (const pos of positions.reverse()) {
      definition = definition.slice(0, pos) + "/** @deprecated */ " + definition.slice(pos);
    }
  }
  return { entries: list, definition };
}
