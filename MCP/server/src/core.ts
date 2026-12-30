export const IGNORED_DIRS = new Set([
  ".git", ".hg", ".svn", "node_modules", "dist", "build", "coverage",
  ".next", ".cache", ".turbo", ".webpack"
]);

export function htmlToText(html: string): string {
  return html
    .replace(/<script\b[\s\S]*?<\/script>/gi, " ")
    .replace(/<style\b[\s\S]*?<\/style>/gi, " ")
    .replace(/<svg\b[\s\S]*?<\/svg>/gi, " ")
    .replace(/<(br|\/p|\/div|\/li|\/h[1-6]|\/section|\/article|\/tr)\b[^>]*>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/[ \t\f\v]+/g, " ")
    .replace(/\n\s*/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function tokenize(query: string): string[] {
  return [...new Set(
    query.toLowerCase().match(/[a-z0-9_$-]{2,}|[\u0400-\u04ff]{2,}/g) ?? []
  )];
}

export function scoreSearch(query: string, text: string): number {
  const tokens = tokenize(query);
  if (!tokens.length) return 0;
  const haystack = text.toLowerCase();
  let score = 0;
  for (const token of tokens) {
    let count = 0;
    let at = 0;
    while ((at = haystack.indexOf(token, at)) !== -1 && count < 8) {
      count++;
      at += token.length;
    }
    score += Math.min(count, 4);
  }
  return score;
}

export function safeRelativePath(input: string): string {
  const normalized = input.replace(/\\/g, "/");
  if (!normalized || normalized.startsWith("/") || /^[a-zA-Z]:/.test(normalized)) {
    throw new Error("Путь должен быть относительным путём внутри проекта.");
  }
  const parts = normalized.split("/");
  if (parts.some((part) => part === ".." || part === "." || part === "")) {
    throw new Error("Путь содержит недопустимый сегмент.");
  }
  return parts.join("/");
}

function findMatchingBrace(source: string, openIndex: number): number {
  let depth = 0;
  let quote: "'" | '"' | "`" | null = null;
  let lineComment = false;
  let blockComment = false;
  let escaped = false;

  for (let i = openIndex; i < source.length; i++) {
    const ch = source[i];
    const next = source[i + 1];

    if (lineComment) {
      if (ch === "\n") lineComment = false;
      continue;
    }
    if (blockComment) {
      if (ch === "*" && next === "/") {
        blockComment = false;
        i++;
      }
      continue;
    }
    if (quote) {
      if (escaped) {
        escaped = false;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        continue;
      }
      if (ch === quote) quote = null;
      continue;
    }
    if (ch === "/" && next === "/") {
      lineComment = true;
      i++;
      continue;
    }
    if (ch === "/" && next === "*") {
      blockComment = true;
      i++;
      continue;
    }
    if (ch === "'" || ch === '"' || ch === "`") {
      quote = ch;
      continue;
    }
    if (ch === "{") depth++;
    if (ch === "}") {
      depth--;
      if (depth === 0) return i;
    }
  }
  return -1;
}

function collectBlocks(source: string, pattern: RegExp): Map<string, Set<string>> {
  const result = new Map<string, Set<string>>();
  let match: RegExpExecArray | null;

  while ((match = pattern.exec(source)) !== null) {
    const name = match[1];
    const open = source.indexOf("{", match.index + match[0].length - 1);
    const close = findMatchingBrace(source, open);
    if (open < 0 || close < 0) continue;

    const body = source.slice(open + 1, close);
    const members = result.get(name) ?? new Set<string>();
    for (const fn of body.matchAll(/\bfunction\s+([A-Za-z_$][\w$]*)\s*(?:<[^<>\r\n]+>\s*)?\(/g)) {
      members.add(fn[1]);
    }
    for (const method of body.matchAll(/^\s*(?:public\s+|static\s+|readonly\s+|abstract\s+)*(?:get\s+|set\s+)?([A-Za-z_$][\w$]*)\s*(?:<[^<>\r\n]+>\s*)?\([^;\n]*\)\s*:/gm)) {
      members.add(method[1]);
    }
    result.set(name, members);
    pattern.lastIndex = close + 1;
  }
  return result;
}

// The validator is line-based. More complex call expressions require check_melonity_types.
export function apiCallsOnLine(line: string) {
  return line.matchAll(/\b([A-Z][A-Za-z0-9_$]*)\.([A-Za-z_$][\w$]*)\s*(?:<[^<>\r\n]+>\s*)?\(/g);
}

export function extractApiMembers(source: string): Map<string, Set<string>> {
  const namespaces = collectBlocks(
    source,
    /(?:declare\s+)?namespace\s+([A-Za-z_$][\w$]*)\s*\{/g
  );
  const classes = collectBlocks(
    source,
    /(?:declare\s+)?class\s+([A-Za-z_$][\w$]*)[^{]*\{/g
  );
  for (const [name, members] of classes) {
    if (!namespaces.has(name)) namespaces.set(name, members);
  }
  return namespaces;
}

export function extractGlobalFunctions(source: string): Set<string> {
  const names = new Set<string>();
  for (const match of source.matchAll(/(?:declare\s+)?function\s+([A-Za-z_$][\w$]*)\s*\(/g)) {
    names.add(match[1]);
  }
  return names;
}

export function diagnoseError(errorText: string): string[] {
  const notes: string[] = [];
  const rules: Array<[RegExp, string]> = [
    [/TS2304|Cannot find name/i, "Неизвестный идентификатор. Проверь импорт, глобальные объявления Melonity и подключение актуальных declarations/*.d.ts."],
    [/TS2339|Property .* does not exist/i, "Свойство или метод не найден в типе. Сверь объект, имя и сигнатуру с .d.ts той версии официального шаблона, на которую ориентирован проект."],
    [/TS2345|Argument of type .* is not assignable/i, "Несовместимый аргумент. Проверь порядок параметров, допустимые enum-значения, nullability и тип возвращаемого значения."],
    [/TS7006|implicitly has an 'any' type/i, "Параметр имеет неявный any. Добавь тип из актуальных деклараций или выведи тип из документированного API."],
    [/TS2307|Cannot find module/i, "Модуль не разрешается. Проверь package.json, зависимости, module/moduleResolution и фактический путь импорта."],
    [/TS1005|TS1109|TS1128|SyntaxError/i, "Похоже на синтаксическую ошибку. Начни с первой ошибки компилятора: последующие сообщения могут быть каскадными."],
    [/Cannot read propert(y|ies)|undefined|null/i, "Возможен доступ к null/undefined. Проверь жизненный цикл объекта, callback и ранние выходы; не считай объект существующим без проверки."],
    [/RegisterScript|OnUpdate|OnDraw/i, "Проверь точку входа, однократную регистрацию RegisterScript и то, что используемые callback действительно присутствуют в ScriptDescription выбранной версии."]
  ];

  for (const [pattern, message] of rules) {
    if (pattern.test(errorText)) notes.push(message);
  }
  if (!notes.length) {
    notes.push("Автоматическая классификация не нашла надёжного совпадения. Сохрани полный stack trace, первую ошибку компилятора и минимальный воспроизводимый фрагмент.");
  }
  notes.push("Это диагностические подсказки, а не подтверждённая причина. Не добавляй неподтверждённые методы API как способ убрать ошибку.");
  return notes;
}

export function makeSnippet(text: string, terms: string[], radius = 180): string {
  const lower = text.toLowerCase();
  let first = -1;
  for (const term of terms) {
    const at = lower.indexOf(term.toLowerCase());
    if (at >= 0 && (first < 0 || at < first)) first = at;
  }
  if (first < 0) return text.slice(0, radius * 2);
  const start = Math.max(0, first - radius);
  const end = Math.min(text.length, first + radius);
  return `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
}
