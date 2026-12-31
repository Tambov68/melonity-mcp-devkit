import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { commit, loadEntries, manifest, repository } from "../dist/api-catalog.generated.js";

const dir = new URL("../dist/gpt/", import.meta.url);
mkdirSync(dir, { recursive: true });
for (const name of ["INSTRUCTIONS.md", "README.md"]) {
  const content = readFileSync(new URL("../../../GPT/" + name, import.meta.url), "utf8");
  writeFileSync(new URL(name, dir), content.replaceAll("](../MCP/", "](https://github.com/Tambov68/melonity-mcp-devkit/blob/main/MCP/"));
}
for (const [scope, filename] of [["api", "API.txt"], ["protobuf", "Protobuf"]]) {
  const rows = loadEntries(scope);
  const expected = manifest.files.filter(f => f.scope === scope).reduce((n, f) => n + f.count, 0);
  if (!rows.length || rows.length !== expected) throw new Error("Catalog mismatch: " + scope);
  const chunks = scope === "api" ? 1 : 4;
  const lines = rows.map(e => {
    const symbol = e.owner ? e.owner + "." + e.name : e.name;
    return "L" + e.line + " | " + symbol + " | " + e.kind + " | " + e.signature + (e.deprecated ? " @deprecated" : "");
  });
  const target = lines.reduce((total, line) => total + Buffer.byteLength(line), 0) / chunks;
  let index = 0, bytes = 0;
  for (let part = 1; part <= chunks; part++) {
    const file = chunks === 1 ? filename : filename + "-" + part + ".txt";
    const content = ["Melonity | " + scope + " | " + commit, "Source link = FILE URL + #L<number>.", ""];
    let path;
    const start = index;
    while (index < rows.length && (part === chunks || bytes < part * target)) {
      if (path !== rows[index].path) {
        path = rows[index].path;
        content.push("", "FILE https://github.com/" + repository + "/blob/" + commit + "/" + path);
      }
      bytes += Buffer.byteLength(lines[index]);
      content.push(lines[index++]);
    }
    writeFileSync(new URL(file, dir), content.join("\n") + "\n");
    console.log(file, index - start);
  }
}
