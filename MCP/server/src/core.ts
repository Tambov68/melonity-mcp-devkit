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
