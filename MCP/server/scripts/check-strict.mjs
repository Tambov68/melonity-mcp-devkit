import path from "node:path";
import ts from "typescript";

// Run in a separate process. Never emit output, even for incremental projects.
const config = path.resolve(process.argv[2]);
const root = path.dirname(config);
const read = ts.readConfigFile(config, ts.sys.readFile);
const diagnostics = [];
if (read.error) {
  diagnostics.push(read.error);
} else {
  const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, root, {}, config);
  diagnostics.push(...parsed.errors);
  if (!parsed.errors.length) {
    // Explicit false values in extends chains can override the umbrella strict flag.
    const options = { ...parsed.options, noEmit: true, noCheck: false, strict: true, skipLibCheck: false };
    for (const flag of ts.optionDeclarations) {
      if (flag.strictFlag) options[flag.name] = true;
    }
    const program = ts.createProgram({
      rootNames: parsed.fileNames, options, projectReferences: parsed.projectReferences
    });
    diagnostics.push(...ts.getPreEmitDiagnostics(program));
  }
}

const limit = 100;
const errors = diagnostics.filter(d => d.category === ts.DiagnosticCategory.Error);
const result = {
  status: errors.length ? "failed" : "passed",
  compiler: ts.version,
  strict: true,
  errorCount: errors.length,
  truncated: errors.length > limit,
  diagnostics: errors.slice(0, limit).map(d => {
    const position = d.file && d.start !== undefined ? d.file.getLineAndCharacterOfPosition(d.start) : undefined;
    return {
      code: "TS" + d.code,
      file: d.file ? path.relative(root, d.file.fileName).split(path.sep).join("/") : undefined,
      line: position ? position.line + 1 : undefined,
      column: position ? position.character + 1 : undefined,
      message: ts.flattenDiagnosticMessageText(d.messageText, "\n").slice(0, 1000)
    };
  })
};
process.stdout.write(JSON.stringify(result));
