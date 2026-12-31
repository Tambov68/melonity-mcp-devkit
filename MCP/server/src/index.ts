import { migration, page, projectReport } from "./project.js";
import { aggregate, explain, generateTests, parseUsage, usageReport } from "./usage.js";
import { analyze, session } from "./analysis.js";
import { versionChanges, compareVersions, findExamples, generateDefinitions, hierarchy, signature, similar, suggest } from "./knowledge.js";
import { McpServer } from "@modelcontextprotocol/server";
import { StdioServerTransport } from "@modelcontextprotocol/server/stdio";
import * as z from "zod/v4";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fileURLToPath } from "node:url";
import { type RuntimeToolSpec } from "./runtime-bridge.js";
import { EmbeddedBridgeAdapter } from "./embedded-bridge-adapter.js";
import { searchApiCatalog } from "./api-catalog.js";
import * as fs from "node:fs/promises";
import * as path from "node:path";
import {
  IGNORED_DIRS,
  diagnoseError,
  htmlToText,
  makeSnippet,
  safeRelativePath,
  scoreSearch,
  tokenize
} from "./core.js";

const execFileAsync = promisify(execFile);
const SERVER_VERSION = "3.4.0";
const USER_AGENT = "melonity-script-developer-mcp/" + SERVER_VERSION;
const DOCS_ORIGIN = "https://docs.melonity.gg";
const DOCS_FALLBACK = [
  `${DOCS_ORIGIN}/en/`,
  `${DOCS_ORIGIN}/en/guide/description`,
  `${DOCS_ORIGIN}/en/guide/prep-env`,
  `${DOCS_ORIGIN}/en/guide/first-script`,
  `${DOCS_ORIGIN}/en/guide/classes/callbacks/`,
  `${DOCS_ORIGIN}/en/guide/classes/menu/`,
  `${DOCS_ORIGIN}/en/guide/classes/renderer/`
];
const GITHUB_API = "https://api.github.com";
const TEMPLATE_REPO = "melonity-public/template-custom-scripts";
const TEMPLATE_BRANCH = process.env.MELONITY_TEMPLATE_REF || "main";
const MAX_TEXT = 48_000;
const MAX_FILE = 256_000;
const MAX_PROJECT_FILES = 1_000;
const cache = new Map<string, { expires: number; value: unknown }>();

function cached<T>(key: string): T | undefined {
  const item = cache.get(key);
  if (!item || item.expires < Date.now()) {
    cache.delete(key);
    return undefined;
  }
  return item.value as T;
}

function putCache<T>(key: string, value: T, ttlMs = 10 * 60_000): T {
  cache.set(key, { value, expires: Date.now() + ttlMs });
  return value;
}

async function fetchText(url: string, maxBytes = 2_000_000): Promise<{ text: string; url: string }> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    signal: AbortSignal.timeout(15_000),
    redirect: "follow"
  });
  if (!response.ok) throw new Error(`HTTP ${response.status} при запросе ${url}`);
  const finalUrl = new URL(response.url);
  const declaredLength = Number(response.headers.get("content-length") || 0);
  if (declaredLength > maxBytes) throw new Error(`Ответ слишком большой: ${declaredLength} байт`);
  const text = await response.text();
  if (Buffer.byteLength(text, "utf8") > maxBytes) throw new Error(`Ответ превышает лимит ${maxBytes} байт`);
  return { text, url: finalUrl.toString() };
}

function assertOfficialDocsUrl(input: string): URL {
  const url = new URL(input);
  if (url.protocol !== "https:" || url.hostname !== "docs.melonity.gg" || url.port !== "" ||
      url.username !== "" || url.password !== "" || !url.pathname.startsWith("/en/")) {
    throw new Error("Разрешены только HTTPS-страницы docs.melonity.gg/en/.");
  }
  return url;
}

async function docsIndex(): Promise<string[]> {
  const existing = cached<string[]>("docs:index");
  if (existing) return existing;

  const urls = new Set<string>(DOCS_FALLBACK);
  for (const sitemap of [`${DOCS_ORIGIN}/sitemap.xml`, `${DOCS_ORIGIN}/sitemap_index.xml`]) {
    try {
      const { text } = await fetchText(sitemap, 1_000_000);
      for (const match of text.matchAll(/<loc>\s*([^<]+)\s*<\/loc>/gi)) {
        try {
          const url = assertOfficialDocsUrl(match[1].trim());
          urls.add(url.toString());
        } catch { /* ignore non-document URLs */ }
      }
      if (urls.size > DOCS_FALLBACK.length) break;
    } catch { /* use fallback and homepage links */ }
  }

  try {
    const { text } = await fetchText(`${DOCS_ORIGIN}/en/`, 1_000_000);
    for (const match of text.matchAll(/\bhref=["']([^"']+)["']/gi)) {
      try {
        const url = assertOfficialDocsUrl(new URL(match[1], DOCS_ORIGIN).toString());
        urls.add(url.toString());
      } catch { /* ignore external links */ }
    }
  } catch { /* fallback pages remain available */ }

  return putCache("docs:index", [...urls].slice(0, 500), 30 * 60_000);
}

async function getDocPage(input: string): Promise<{ url: string; title: string; text: string }> {
  const url = assertOfficialDocsUrl(input).toString();
  const key = `docs:page:${url}`;
  const old = cached<{ url: string; title: string; text: string }>(key);
  if (old) return old;

  const fetched = await fetchText(url, 2_000_000);
  const finalUrl = assertOfficialDocsUrl(fetched.url).toString();
  const title = fetched.text.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1]
    ?? fetched.text.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]
    ?? url;
  const result = {
    url: finalUrl,
    title: htmlToText(title).slice(0, 180),
    text: htmlToText(fetched.text).slice(0, MAX_TEXT)
  };
  return putCache(key, result, 15 * 60_000);
}

type GitTree = { sha: string; paths: string[] };

async function githubJson(url: string): Promise<any> {
  const headers: Record<string, string> = {
    "Accept": "application/vnd.github+json",
    "User-Agent": USER_AGENT,
    "X-GitHub-Api-Version": "2022-11-28"
  };
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  const response = await fetch(url, { headers, signal: AbortSignal.timeout(15_000) });
  if (!response.ok) throw new Error(`GitHub API вернул HTTP ${response.status}. При необходимости задай GITHUB_TOKEN.`);
  return response.json();
}

async function templateTree(): Promise<GitTree> {
  const key = `github:tree:${TEMPLATE_BRANCH}`;
  const old = cached<GitTree>(key);
  if (old) return old;
  const data = await githubJson(`${GITHUB_API}/repos/${TEMPLATE_REPO}/git/trees/${encodeURIComponent(TEMPLATE_BRANCH)}?recursive=1`);
  if (!Array.isArray(data.tree)) throw new Error("GitHub не вернул дерево официального шаблона.");
  const tree = { sha: String(data.sha || "unknown"), paths: data.tree.filter((item: any) => item.type === "blob").map((item: any) => String(item.path)) };
  return putCache(key, tree, 15 * 60_000);
}

async function getTemplateFile(filePath: string): Promise<string> {
  const tree = await templateTree();
  if (!tree.paths.includes(filePath)) throw new Error("Файл отсутствует в текущем дереве официального шаблона.");
  const key = `github:file:${TEMPLATE_BRANCH}:${filePath}`;
  const old = cached<string>(key);
  if (old) return old;
  const rawUrl = `https://raw.githubusercontent.com/${TEMPLATE_REPO}/${encodeURIComponent(TEMPLATE_BRANCH)}/${filePath.split("/").map(encodeURIComponent).join("/")}`;
  const fetched = await fetchText(rawUrl, 3_000_000);
  if (new URL(fetched.url).hostname !== "raw.githubusercontent.com") {
    throw new Error("Официальный шаблон перенаправил запрос на неожиданный домен.");
  }
  return putCache(key, fetched.text, 15 * 60_000);
}

async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = [];
  let cursor = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await fn(items[index]);
    }
  });
  await Promise.all(workers);
  return results;
}

async function projectRoot(input: string): Promise<string> {
  if (!path.isAbsolute(input)) throw new Error("Укажи абсолютный путь к локальному проекту.");
  const root = await fs.realpath(input);
  const stat = await fs.stat(root);
  if (!stat.isDirectory()) throw new Error("Указанный путь не является папкой.");
  return root;
}

async function walkProject(root: string): Promise<string[]> {
  const found: string[] = [];
  async function visit(dir: string, depth: number): Promise<void> {
    if (depth > 12 || found.length >= MAX_PROJECT_FILES) return;
    let entries;
    try { entries = await fs.readdir(dir, { withFileTypes: true }); } catch { return; }
    for (const entry of entries) {
      if (found.length >= MAX_PROJECT_FILES) break;
      if (entry.isSymbolicLink()) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!IGNORED_DIRS.has(entry.name) && !entry.name.startsWith(".")) {
          await visit(full, depth + 1);
        }
      } else if (entry.isFile()) {
        found.push(path.relative(root, full).split(path.sep).join("/"));
      }
    }
  }
  await visit(root, 0);
  return found.sort();
}

function isSensitiveProjectPath(relative: string): boolean {
  const name = path.posix.basename(relative).toLowerCase();
  return name === ".env" || name.startsWith(".env.") ||
    name === ".npmrc" || name === ".pypirc" ||
    name === "credentials" || name === "credentials.json" ||
    name === "secrets.json" || name === "id_rsa" || name === "id_ed25519" ||
    name.endsWith(".pem") || name.endsWith(".key");
}

async function readProjectFile(root: string, relativeInput: string, maxBytes = MAX_FILE): Promise<string> {
  const relative = safeRelativePath(relativeInput);
  if (isSensitiveProjectPath(relative)) {
    throw new Error("Чтение потенциально секретного файла заблокировано.");
  }
  const full = path.resolve(root, ...relative.split("/"));
  let cursor = root;
  for (const segment of relative.split("/")) {
    cursor = path.join(cursor, segment);
    const component = await fs.lstat(cursor);
    if (component.isSymbolicLink()) {
      throw new Error("Чтение через символические ссылки запрещено.");
    }
  }
  const resolved = await fs.realpath(full);
  const rel = path.relative(root, resolved);
  if (rel.startsWith("..") || path.isAbsolute(rel)) throw new Error("Запрошенный файл находится вне корня проекта.");
  const stat = await fs.stat(resolved);
  if (!stat.isFile()) throw new Error("Путь не является файлом.");
  if (stat.size > maxBytes) throw new Error(`Файл превышает лимит ${maxBytes} байт.`);
  return fs.readFile(resolved, "utf8");
}

function textResponse(value: unknown) {
  return { content: [{ type: "text" as const, text: typeof value === "string" ? value : (JSON.stringify(value, null, 2) ?? String(value)) }] };
}

function errorResponse(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return { isError: true, content: [{ type: "text" as const, text: `Ошибка: ${message}` }] };
}

const server = new McpServer({
  name: "melonity-script-developer",
  version: SERVER_VERSION,
  description: "Read-only Melonity documentation and local JavaScript/TypeScript project analysis tools."
});

server.registerTool(
  "search_melonity_docs",
  {
    description: "Ищет по официальной документации Melonity. Возвращает заголовки, ссылки и релевантные фрагменты; не заменяет проверку сигнатуры в официальных .d.ts.",
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: z.object({
      query: z.string().min(2).max(200),
      maxResults: z.number().int().min(1).max(8).optional()
    })
  },
  async ({ query, maxResults }) => {
    try {
      const urls = await docsIndex();
      const ranked = urls
        .map((url) => ({ url, score: scoreSearch(query, url) }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 18);
      const pages = await mapLimit(ranked, 5, async (item) => {
        try {
          const page = await getDocPage(item.url);
          return { ...page, score: scoreSearch(query, `${page.title}\n${page.url}\n${page.text}`) + item.score };
        } catch { return null; }
      });
      const results = pages
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .sort((a, b) => b.score - a.score)
        .slice(0, maxResults ?? 5)
        .map(({ url, title, score, text }) => ({
          title, url, score,
          excerpt: makeSnippet(text, tokenize(query), 240)
        }));
      return textResponse({
        source: "Официальная документация Melonity",
        results,
        note: "Если вопрос касается сигнатуры, дополнительно проверь актуальные declarations/*.d.ts в официальном шаблоне."
      });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "get_melonity_doc",
  {
    description: "Получает текст конкретной страницы официальной документации Melonity. Принимает только HTTPS URL docs.melonity.gg/en/.",
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: z.object({ url: z.string().url() })
  },
  async ({ url }) => {
    try {
      const page = await getDocPage(url);
      return textResponse({ source: "Melonity Docs", ...page });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "search_official_melonity_template",
  {
    description: "Ищет символы и примеры в официальном TypeScript-шаблоне Melonity, включая declarations/*.d.ts и src/**/*.ts.",
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: z.object({
      query: z.string().min(2).max(200),
      maxResults: z.number().int().min(1).max(10).optional()
    })
  },
  async ({ query, maxResults }) => {
    try {
      const tree = await templateTree();
      const candidates = tree.paths.filter((p) =>
        (p.startsWith("declarations/") && p.endsWith(".d.ts")) ||
        (p.startsWith("src/") && p.endsWith(".ts")) ||
        p === "package.json"
      ).slice(0, 120);
      const contents = await mapLimit(candidates, 8, async (filePath) => {
        try {
          const content = await getTemplateFile(filePath);
          return { path: filePath, content, score: scoreSearch(query, `${filePath}\n${content}`) };
        } catch { return null; }
      });
      const results = contents
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .filter((item) => item.score > 0)
        .sort((a, b) => b.score - a.score)
        .slice(0, maxResults ?? 6)
        .map((item) => ({
          path: item.path,
          score: item.score,
          excerpt: makeSnippet(item.content, tokenize(query), 260),
          rawUrl: `https://raw.githubusercontent.com/${TEMPLATE_REPO}/${TEMPLATE_BRANCH}/${item.path}`
        }));
      return textResponse({
        source: `Официальный шаблон ${TEMPLATE_REPO}`,
        branch: TEMPLATE_BRANCH,
        commit: tree.sha,
        results,
        note: "Совместимость относится к текущей ветке шаблона. Она может отличаться от установленной у пользователя версии клиента."
      });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "search_melonity_api_catalog",
  {
    description: "Локальный поиск по официальным объявлениям Melonity. Имена, поля, методы, перечисления и protobuf. Примеры запросов — Menu.AddToggle, ScriptDescription.OnUpdate, Enum.MatchGroup. Результат содержит коммит и строку.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.object({
      query: z.string().trim().min(1).max(200),
      maxResults: z.number().int().min(1).max(20).optional(),
      scope: z.enum(["api", "protobuf", "all"]).optional(),
      offset: z.number().int().min(0).optional()
    })
  },
  async ({ query, maxResults, scope, offset }) => textResponse(searchApiCatalog(query, maxResults, scope, offset))
);

server.registerTool(
  "get_melonity_api_declaration",
  {
    description: "Загружает один конкретный .d.ts из папки declarations официального шаблона Melonity.",
    annotations: { readOnlyHint: true, openWorldHint: true },
    inputSchema: z.object({ path: z.string().min(1).max(240), offset: z.number().int().min(0).optional() })
  },
  async ({ path: filePath, offset = 0 }) => {
    try {
      if (!filePath.startsWith("declarations/") || !filePath.endsWith(".d.ts") || filePath.includes("..")) {
        throw new Error("Разрешены только .d.ts внутри declarations/.");
      }
      const tree = await templateTree();
      const content = await getTemplateFile(filePath);
      return textResponse({
        source: `Официальный шаблон ${TEMPLATE_REPO}`,
        branch: TEMPLATE_BRANCH,
        commit: tree.sha,
        path: filePath,
        offset,
        nextOffset: offset + MAX_TEXT < content.length ? offset + MAX_TEXT : null,
        content: content.slice(offset, offset + MAX_TEXT)
      });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "inspect_melonity_project",
  {
    description: "Безопасно просматривает структуру локального JS/TS-проекта Melonity, package.json, tsconfig и локальные объявления. Ничего не изменяет и не запускает.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.object({ projectPath: z.string().min(1).max(1000) })
  },
  async ({ projectPath }) => {
    try {
      const root = await projectRoot(projectPath);
      const files = await walkProject(root);
      const readOptional = async (name: string) => {
        try { return (await readProjectFile(root, name, 32_000)).slice(0, 12_000); }
        catch { return null; }
      };
      const [packageJson, tsconfig] = await Promise.all([
        readOptional("package.json"),
        readOptional("tsconfig.json")
      ]);
      return textResponse({
        root,
        filesScanned: files.length,
        truncated: files.length >= MAX_PROJECT_FILES,
        sourceFiles: files.filter((p) => /\.(?:ts|tsx|js|jsx)$/i.test(p)).slice(0, 250),
        declarationFiles: files.filter((p) => p.endsWith(".d.ts")).slice(0, 150),
        packageJson,
        tsconfig,
        ignoredDirectories: [...IGNORED_DIRS],
        safety: "Чтение без запуска кода проекта; символьные ссылки пропускаются."
      });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "search_melonity_project",
  {
    description: "Ищет текст в исходниках локального проекта. Не читает node_modules, .git, dist, build и символьные ссылки.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.object({
      projectPath: z.string().min(1).max(1000),
      query: z.string().min(2).max(200),
      maxResults: z.number().int().min(1).max(30).optional()
    })
  },
  async ({ projectPath, query, maxResults }) => {
    try {
      const root = await projectRoot(projectPath);
      const files = (await walkProject(root))
        .filter((p) => /\.(?:ts|tsx|js|jsx|json|md)$/i.test(p) && !isSensitiveProjectPath(p))
        .slice(0, 400);
      const terms = tokenize(query);
      const hits: Array<{ path: string; score: number; excerpt: string }> = [];
      let totalBytes = 0;
      for (const file of files) {
        if (totalBytes >= 20_000_000) break;
        try {
          const content = await readProjectFile(root, file, 180_000);
          totalBytes += Buffer.byteLength(content, "utf8");
          const score = scoreSearch(query, content);
          if (score > 0) hits.push({ path: file, score, excerpt: makeSnippet(content, terms, 200) });
        } catch { /* skip unreadable, sensitive or oversized files */ }
      }
      hits.sort((a, b) => b.score - a.score);
      return textResponse({ root, query, results: hits.slice(0, maxResults ?? 10) });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "read_melonity_project_file",
  {
    description: "Читает один файл внутри локального проекта по относительному пути. Блокирует traversal и чтение за пределами проекта.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.object({
      projectPath: z.string().min(1).max(1000),
      relativePath: z.string().min(1).max(500)
    })
  },
  async ({ projectPath, relativePath }) => {
    try {
      const root = await projectRoot(projectPath);
      const content = await readProjectFile(root, relativePath);
      return textResponse({ root, path: safeRelativePath(relativePath), content });
    } catch (error) { return errorResponse(error); }
  }
);

server.registerTool(
  "check_melonity_types",
  {
    description: "Проверяет типы без выпуска JavaScript. По умолчанию использует tsc проекта. strict=true включает строгую проверку компилятором DevKit с диагностикой по файлам и строкам.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.object({ projectPath: z.string().min(1).max(1000), strict: z.boolean().optional() })
  },
  async ({ projectPath, strict = false }) => {
    try {
      const root = await projectRoot(projectPath);
      const tsconfig = path.join(root, "tsconfig.json");
      try { await fs.access(tsconfig); } catch { throw new Error("В корне проекта не найден tsconfig.json."); }
      if (strict) {
        const runner = fileURLToPath(new URL("../scripts/check-strict.mjs", import.meta.url));
        const { stdout } = await execFileAsync(process.execPath, [runner, tsconfig], {
          cwd: root, timeout: 60_000, maxBuffer: 2 * 1024 * 1024, windowsHide: true
        });
        return textResponse(JSON.parse(stdout));
      }

      const tsc = path.join(root, "node_modules", "typescript", "bin", "tsc");
      try { await fs.access(tsc); } catch { throw new Error("Локальный TypeScript не установлен. Установи TypeScript в проекте: npm install --save-dev typescript."); }

      try {
        const result = await execFileAsync(process.execPath, [tsc, "--noEmit", "--pretty", "false", "--project", tsconfig], {
          cwd: root,
          timeout: 60_000,
          maxBuffer: 2 * 1024 * 1024,
          windowsHide: true
        });
        return textResponse({
          status: "passed",
          command: "node node_modules/typescript/bin/tsc --noEmit --pretty false --project tsconfig.json",
          stdout: result.stdout.slice(0, MAX_TEXT),
          stderr: result.stderr.slice(0, MAX_TEXT),
          note: "Проверка типов не доказывает, что API доступен в запущенном клиенте Melonity."
        });
      } catch (error: any) {
        return textResponse({
          status: error?.killed ? "timeout" : "failed",
          exitCode: error?.code ?? null,
          stdout: String(error?.stdout ?? "").slice(0, MAX_TEXT),
          stderr: String(error?.stderr ?? "").slice(0, MAX_TEXT),
          note: "Запускались только локальный tsc и режим --noEmit; package.json scripts не запускались."
        });
      }
    } catch (error) { return errorResponse(error); }
  }
);

const readOnly = { readOnlyHint: true, openWorldHint: false };
const symbolInput = z.object({ symbol: z.string().trim().min(1).max(160) });
const declarationPath = z.string().min(1).max(240);
const offset = z.number().int().min(0).optional();
const paging = { offset, limit: z.number().int().min(1).max(200).optional() };
const projectInput = z.object({ projectPath: z.string().min(1).max(1000), ...paging });
const comparison = { path: declarationPath, declarations: z.string().max(8000000) };

function offline<T>(fn: () => T) {
  try { return textResponse(fn()); } catch (error) { return errorResponse(error); }
}

server.registerTool("get_api_signature", {
  description: "Exact API symbol, inherited declaration, overloads, provenance and deprecation. Example Hero.GetHealth.",
  annotations: readOnly, inputSchema: symbolInput
}, async ({ symbol }) => offline(() => signature(symbol)));

server.registerTool("get_class_hierarchy", {
  description: "Show API ancestors, direct children, and members grouped by declaring class or interface.",
  annotations: readOnly, inputSchema: z.object({ name: z.string().trim().min(1).max(160) })
}, async ({ name }) => offline(() => hierarchy(name)));

server.registerTool("find_api_examples", {
  description: "Find type-tested DevKit examples by API symbol, owner or member name.",
  annotations: readOnly, inputSchema: symbolInput
}, async ({ symbol }) => offline(() => findExamples(symbol)));

server.registerTool("find_similar_methods", {
  description: "Rank public method and function names by edit distance, optionally qualified by owner.",
  annotations: readOnly, inputSchema: symbolInput.extend({ limit: z.number().int().min(1).max(10).optional() })
}, async ({ symbol, limit }) => offline(() => similar(symbol, limit)));

server.registerTool("suggest_api_fix", {
  description: "Suggest a close API spelling, or show verified overloads to check an existing call. No edits.",
  annotations: readOnly, inputSchema: symbolInput
}, async ({ symbol }) => offline(() => suggest(symbol)));

server.registerTool("generate_type_definitions", {
  description: "Return a page of normalized .d.ts text. Use a catalog path such as declarations/menu.d.ts and follow nextOffset.",
  annotations: readOnly, inputSchema: z.object({ path: declarationPath, offset, length: z.number().int().min(1).max(48000).optional() })
}, async input => offline(() => generateDefinitions(input.path, input.offset, input.length)));

server.registerTool("compare_api_versions", {
  description: "Compare one complete supplied .d.ts file against its pinned catalog path. Returns 50 grouped symbol changes per page.",
  annotations: readOnly, inputSchema: z.object({ ...comparison, offset })
}, async input => offline(() => compareVersions(input.path, input.declarations, input.offset)));

server.registerTool("analyze_script", {
  description: "Strict offline AST analysis of a script against the pinned API. Includes type diagnostics, observed calls and assertions.",
  annotations: readOnly, inputSchema: z.object({ ...paging, source: z.string().min(1).max(200000), language: z.enum(["ts", "tsx", "js", "jsx"]).default("ts") })
}, async ({ source, language, offset, limit }) => offline(() => analyze(new Map([["script." + language, source]]), offset, limit)));

async function loadScripts(root: string) {
  const paths = await walkProject(root);
  if (paths.length >= MAX_PROJECT_FILES) throw new Error("Project scan limit reached. Select a smaller source folder.");
  const files = new Map<string, string>();
  let bytes = 0;
  for (const path of paths.filter(p => /\.(?:ts|tsx|js|jsx)$/i.test(p) && !/\.d\.ts$/i.test(p))) {
    const text = await readProjectFile(root, path, 1024000);
    bytes += Buffer.byteLength(text);
    if (bytes > 24000000) throw new Error("Project exceeds 24 MB. Select a smaller source folder.");
    files.set(path, text);
  }
  return files;
}

const projectTools = {
  check_api_compatibility: "Check scripts against the pinned API with strict TypeScript. Ignores local declarations and tsconfig.",
  validate_melonity_api_usage: "Alias for check_api_compatibility. Resolve API calls using strict TypeScript.",
  analyze_project: "Project health and paginated unused code, performance and callback findings.",
  get_project_health: "Count diagnostics, unresolved calls, unused code, possible event issues and suggested edits.",
  get_call_graph: "List statically resolved local imports, project calls and public API call sites.",
  find_dead_code: "Find unused declarations and parameters using TypeScript diagnostics.",
  analyze_performance: "List potential repeated getters or getter calls in loops for manual review.",
  find_event_leaks: "Find possible unmatched or repeated RegisterFunction calls. Static hints only.",
  preview_code_fix: "Preview unambiguous API spelling edits at diagnostic positions. Does not write files."
};
for (const [name, description] of Object.entries(projectTools)) {
  server.registerTool(name, { description, annotations: readOnly, inputSchema: projectInput },
    async ({ projectPath, offset, limit }) => {
      try {
        const root = await projectRoot(projectPath);
        const files = await loadScripts(root);
        if (name === "check_api_compatibility" || name === "validate_melonity_api_usage")
          return textResponse({ projectRoot: root, ...analyze(files, offset, limit, root) });
        return textResponse(projectReport(name, session(files, root), offset, limit));
      } catch (error) { return errorResponse(error); }
    });
}

server.registerTool("detect_breaking_changes", {
  description: "Classify changes to one complete declaration file. Includes review candidates by default.",
  annotations: readOnly, inputSchema: z.object({ ...comparison, ...paging, includeReview: z.boolean().default(true) })
}, async ({ path, declarations, offset, limit, includeReview }) => offline(() => {
  const relevant = versionChanges(path, declarations).filter(c =>
    c.compatibility === "breaking" || includeReview && c.compatibility === "review");
  return { path, ...page(relevant, offset, limit) };
}));

server.registerTool("generate_migration_plan", {
  description: "Recheck local scripts against one supplied replacement .d.ts. List new errors and affected API call sites.",
  annotations: readOnly, inputSchema: projectInput.extend(comparison)
}, async ({ projectPath, path, declarations, offset, limit }) => {
  try {
    const root = await projectRoot(projectPath);
    return textResponse(migration(await loadScripts(root), root, path, declarations, offset, limit));
  } catch (error) { return errorResponse(error); }
});

server.registerTool("get_api_usage_stats", {
  description: "Aggregate resolved calls in a project. With localReport=true read only .devkit/usage.json in the selected folder.",
  annotations: readOnly, inputSchema: projectInput.extend({
    symbol: z.string().trim().min(1).max(160).optional(), localReport: z.boolean().default(false)
  })
}, async ({ projectPath, localReport, symbol, offset, limit }) => {
  try {
    const root = await projectRoot(projectPath);
    const data = localReport ? parseUsage(await readProjectFile(root, ".devkit/usage.json", 8000000))
      : aggregate(session(await loadScripts(root), root));
    return textResponse({ localReport, ...usageReport(data, symbol, offset, limit) });
  } catch (error) { return errorResponse(error); }
});

server.registerTool("explain_api_usage", {
  description: "Explain a public signature with its arity bounds, deprecation, nullability and available examples.",
  annotations: readOnly, inputSchema: symbolInput
}, async ({ symbol }) => offline(() => explain(symbol)));

server.registerTool("generate_test_cases", {
  description: "Generate and type-check a compile-only method or function contract against the public snapshot.",
  annotations: readOnly, inputSchema: symbolInput
}, async ({ symbol }) => offline(() => generateTests(symbol)));

server.registerTool(
  "diagnose_melonity_error",
  {
    description: "Классифицирует TypeScript/JavaScript ошибки и логи Melonity, предлагает проверяемые направления диагностики без выдумывания API.",
    annotations: { readOnlyHint: true, openWorldHint: false },
    inputSchema: z.object({ errorText: z.string().min(3).max(20_000) })
  },
  async ({ errorText }) => textResponse({
    notes: diagnoseError(errorText),
    original: errorText.slice(0, 12_000)
  })
);

const runtimeBridge = new EmbeddedBridgeAdapter(
  process.env.MELONITY_BRIDGE_SCRIPT_PATH || 'C:\\Melonity\\launcher_files\\melonity_dota2\\scripts\\melonity-bridge.js',
  process.env.MELONITY_LOG_PATH || 'C:\\Melonity\\launcher_files\\melonity_dota2\\melonity.log'
);
const runtimeToolHandles = new Map<string, { remove: () => void }>();
const runtimeToolSignatures = new Map<string, string>();

function zodRuntimeType(type: string): any {
  if (type.endsWith("[]")) return z.array(zodRuntimeType(type.slice(0, -2)));
  switch (type) {
    case "string": return z.string();
    case "number": return z.number();
    case "integer": return z.number().int();
    case "boolean": return z.boolean();
    case "object": return z.record(z.string(), z.unknown());
    case "array": return z.array(z.unknown());
    default: return z.unknown();
  }
}

function runtimeInputSchema(spec: RuntimeToolSpec): any {
  const shape: Record<string, any> = {};
  for (const param of spec.params) {
    let schema = zodRuntimeType(param.type);
    if (param.description) schema = schema.describe(param.description);
    if (param.optional) schema = schema.optional();
    shape[param.name] = schema;
  }
  return z.object(shape).strict();
}

function syncRuntimeTools(specs: RuntimeToolSpec[]): void {
  const next = new Map<string, RuntimeToolSpec>(
    specs.filter((spec) => spec.name !== "reload_scripts").map((spec): [string, RuntimeToolSpec] => [spec.name, spec])
  );

  for (const [name, handle] of runtimeToolHandles) {
    const nextSpec = next.get(name);
    const nextSignature = nextSpec ? JSON.stringify(nextSpec) : undefined;
    if (!nextSpec || runtimeToolSignatures.get(name) !== nextSignature) {
      handle.remove();
      runtimeToolHandles.delete(name);
      runtimeToolSignatures.delete(name);
    }
  }

  for (const [name, spec] of next) {
    if (runtimeToolHandles.has(name)) continue;
    try {
      const handle = server.registerTool(
        name,
        {
          description: `[Melonity runtime] ${spec.description}`,
          inputSchema: runtimeInputSchema(spec),
          annotations: { openWorldHint: false }
        },
        async (args: Record<string, unknown>) => {
          try {
            const result = await runtimeBridge.dispatch(name, args as Record<string, unknown>, spec.timeout ?? 10);
            return textResponse(result);
          } catch (error) {
            return errorResponse(error);
          }
        }
      );
      runtimeToolHandles.set(name, handle);
      runtimeToolSignatures.set(name, JSON.stringify(spec));
    } catch (error) {
      console.error(`[melonity-mcp] cannot register runtime tool ${name}:`, error);
    }
  }
}

const bridgeEnabled = !process.argv.includes("--no-bridge");
if (bridgeEnabled) {
  runtimeBridge.onToolsChanged = syncRuntimeTools;

  server.registerTool(
    "bridge_status",
    {
      description: "Shows whether the local Melonity runtime bridge is connected, its registered tools, pending commands, and reload state.",
      annotations: { readOnlyHint: true, openWorldHint: false },
      inputSchema: z.object({})
    },
    async () => textResponse(runtimeBridge.status())
  );

  server.registerTool(
    "consume_logs",
    {
      description: "Returns and clears the runtime logs collected from the Melonity bridge since the previous call.",
      inputSchema: z.object({})
    },
    async () => textResponse(runtimeBridge.consumeLogs())
  );

  server.registerTool(
    "reload_scripts",
    {
      description: "Asks the connected Melonity client to reload local scripts and waits for the bridge to register again.",
      inputSchema: z.object({})
    },
    async () => {
      try {
        return textResponse(await runtimeBridge.reloadScripts());
      } catch (error) {
        return errorResponse(error);
      }
    }
  );
}

async function main(): Promise<void> {
  const transport = new StdioServerTransport();
  let transportClosed = false;

  server.server.onclose = () => {
    transportClosed = true;
    if (bridgeEnabled) runtimeBridge.stop();
  };

  console.error("[melonity-mcp] connecting stdio MCP transport...");
  await server.connect(transport);
  if (transportClosed || !bridgeEnabled) return;

  console.error("[melonity-mcp] stdio MCP connected, starting embedded bridge...");
  runtimeBridge.start();

  if (transportClosed) {
    runtimeBridge.stop();
    return;
  }
  console.error("[melonity-mcp] initialization complete (embedded bridge mode)");
}

main().catch((error) => {
  // STDIO is the MCP transport: diagnostics must go to stderr, never stdout.
  console.error("[melonity-mcp] fatal:", error);
  process.exitCode = 1;
});
