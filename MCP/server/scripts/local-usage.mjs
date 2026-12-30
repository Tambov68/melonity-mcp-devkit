// Run explicitly on a trusted local project. No script evaluation or file writes.
import path from "node:path";
import ts from "typescript";
import { aggregate, usageReport } from "../dist/usage.js";

const [config, reference, mode] = process.argv.slice(2);
if (!config || !reference || (mode && mode !== "--report"))
  throw new Error("Usage: node scripts/local-usage.mjs <tsconfig.json> <interface.d.ts> [--report]");
const root = path.dirname(path.resolve(config));
const read = ts.readConfigFile(config, ts.sys.readFile);
if (read.error) throw new Error(ts.flattenDiagnosticMessageText(read.error.messageText, "\n"));
const parsed = ts.parseJsonConfigFileContent(read.config, ts.sys, root, {}, path.resolve(config));
if (parsed.errors.length) throw new Error(ts.flattenDiagnosticMessageText(parsed.errors[0].messageText, "\n"));
const program = ts.createProgram(parsed.fileNames, { ...parsed.options, noEmit: true });
const file = program.getSourceFile(path.resolve(reference));
if (!file?.isDeclarationFile) throw new Error("Reference must be a declaration file included in the project");
const scripts = program.getSourceFiles().filter(f => !f.isDeclarationFile && /\.[jt]sx?$/.test(f.fileName) && parsed.fileNames.includes(f.fileName));
const data = aggregate({ checker: program.getTypeChecker(), scripts }, file.fileName.replace(/\\/g, "/"));
const result = mode === "--report" ? usageReport(data, undefined, 0, data.data.length) : data;
process.stdout.write(JSON.stringify(result, null, 2) + "\n");
