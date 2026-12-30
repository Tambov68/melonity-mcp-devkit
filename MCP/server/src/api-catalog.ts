import { commit, loadEntries, repository, type CatalogScope, type Entry } from "./api-catalog.generated.js";

function prepare(entry: Entry) {
  const { owner, name, signature } = entry;
  const symbol = owner ? owner + "." + name : name;
  return {
    entry, symbol, key: symbol.toLowerCase(), name: name.toLowerCase(), owner: owner.toLowerCase(),
    text: (symbol + " " + signature).toLowerCase()
  };
}

type Item = ReturnType<typeof prepare>;
const cache = new Map<CatalogScope, Item[]>();
function index(scope: CatalogScope) {
  if (!cache.has(scope)) cache.set(scope, loadEntries(scope).map(prepare));
  return cache.get(scope)!;
}

export function searchApiCatalog(query: string, maxResults = 8, scope: CatalogScope | "all" = "all", offset = 0) {
  const key = query.trim().toLowerCase().replace(/\(\)$/, "").replace(/\s*\.\s*/g, ".");
  const terms = key.split(/\s+/);
  const hits: { score: number; item: Item }[] = [];
  const scopes: CatalogScope[] = scope === "all" ? ["api", "protobuf"] : [scope];
  if (key) for (const part of scopes) {
    for (const item of index(part)) {
      if (!terms.every(term => item.text.includes(term))) continue;
      const score = item.key === key ? 6 : item.name === key ? 5 : item.owner === key ? 4 :
        item.key.startsWith(key) ? 3 : item.name.startsWith(key) ? 2 :
        terms.includes(item.name) || terms.includes(item.key) ? 1.5 : item.key.includes(key) ? 1 : 0;
      hits.push({ score, item });
    }
  }
  hits.sort((a, b) => b.score - a.score || a.item.symbol.localeCompare(b.item.symbol, "en")
    || a.item.entry.line - b.item.entry.line);
  const results = hits.slice(offset, offset + Math.min(20, Math.max(1, maxResults))).map(({ item }) => {
    const { entry, symbol } = item;
    const { path, line, signature } = entry;
    const truncated = signature.length > 1200;
    return {
      ...entry, symbol, status: entry.deprecated ? "Deprecated" : "Verified", truncated, signature: truncated ? signature.slice(0, 1199) + "…" : signature,
      url: `https://github.com/${repository}/blob/${commit}/${path}#L${line}`
    };
  });
  const nextOffset = offset + results.length < hits.length ? offset + results.length : null;
  return { repository, commit, scope, total: hits.length, offset, nextOffset, results };
}
