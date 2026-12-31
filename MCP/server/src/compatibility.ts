import ts from "typescript";

// The catalog stores normalized display signatures with a leading kind in the diff.
function shape(text: string) {
  const match = /^(function|method) (.+)$/.exec(text);
  if (!match) return;
  const sf = ts.createSourceFile("member.d.ts", "interface X { " + match[2].replace(/ @deprecated$/, "") + " }",
    ts.ScriptTarget.Latest, true);
  const owner = sf.statements[0];
  if (!owner || !ts.isInterfaceDeclaration(owner) || owner.members.length !== 1) return;
  const node = owner.members[0];
  if (!ts.isMethodSignature(node) || !node.type) return;
  return {
    kind: match[1], modifiers: node.modifiers?.map(m => m.getText()) ?? [],
    optional: !!node.questionToken, generic: node.typeParameters?.map(t => t.getText()) ?? [],
    args: node.parameters.map(p => ({
      type: p.type?.getText(), optional: !!p.questionToken, rest: !!p.dotDotDotToken,
      self: ts.isIdentifier(p.name) && p.name.text === "this"
    })), result: node.type.getText(),
    nullable: ts.isUnionTypeNode(node.type) && node.type.types.some(t => ["null", "undefined"].includes(t.getText()))
  };
}

const same = (left: unknown, right: unknown) => JSON.stringify(left) === JSON.stringify(right);

export function classify(from: string[], to: string[], inheritedFrom?: string) {
  const result = (compatibility: "compatible" | "breaking" | "review", reason: string) =>
    ({ compatibility, reason, status: compatibility === "compatible" ? "Compatible" : "Conflict" });
  if (!from.length && to.some(s => s.startsWith("property "))) return result("review", "new-property");
  if (!from.length) return { ...result("compatible", "added"), status: "Observed" };
  if (!to.length) return inheritedFrom ? { ...result("review", "now-inherited"), inheritedFrom }
    : result("breaking", "removed");
  if (from.length !== to.length) return result("review", "overload-count");
  if (from.some((s, i) => s.endsWith(" @deprecated") !== to[i]?.endsWith(" @deprecated")))
    return result("review", "deprecation-or-overload-change");
  let extra = false;
  for (let i = 0; i < from.length; i++) {
    if (from[i] === to[i]) continue;
    const a = shape(from[i]), b = shape(to[i]);
    if (!a || !b || a.kind !== b.kind || !same(a.modifiers, b.modifiers) ||
        !same(a.generic, b.generic) || a.optional !== b.optional) return result("review", "declaration-changed");
    if (a.result !== b.result) return result("review", !a.nullable && b.nullable ? "nullable-return" : "return-type");
    if (from.length === 1 && (b.args.length < a.args.length && !b.args.some(p => p.rest) ||
      b.args.filter(p => !p.optional && !p.rest).length > a.args.filter(p => !p.optional && !p.rest).length))
      return result("breaking", "arity");
    if (!same(a.args, b.args.slice(0, a.args.length))) return result("review", "parameter-or-overload-change");
    const tail = b.args.slice(a.args.length);
    if (tail.some(p => !p.optional) || (tail.length && from.length > 1)) return result("review", "overload-change");
    extra ||= tail.length > 0;
  }
  return result("compatible", extra ? "optional-parameter" : "parameter-name");
}

export function inheritedMember(symbol: string, groups: Map<string, string[]>) {
  const dot = symbol.lastIndexOf(".");
  if (dot < 0 || symbol.endsWith(".constructor")) return;
  const owners = new Set([symbol.slice(0, dot)]);
  for (const owner of owners) {
    for (const header of groups.get(owner) ?? []) {
      if (!/^(class|interface) /.test(header)) continue;
      const sf = ts.createSourceFile("type.ts", header.slice(header.indexOf(" ") + 1) + " {}", ts.ScriptTarget.Latest);
      const node = sf.statements[0];
      if (!node || !(ts.isClassDeclaration(node) || ts.isInterfaceDeclaration(node))) continue;
      for (const clause of node.heritageClauses ?? []) {
        if (clause.token !== ts.SyntaxKind.ExtendsKeyword) continue;
        for (const parent of clause.types) {
          const base = parent.expression.getText(sf);
          const member = base + symbol.slice(dot);
          if (groups.has(member)) return member;
          owners.add(base);
        }
      }
    }
  }
}
