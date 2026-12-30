import { commit, entries, repository } from "./api-catalog.generated.js";

const index = entries.map(entry => {
  const { owner, name, signature, path, line } = entry;
  const symbol = name === owner ? name : owner + "." + name;
  return {
    symbol: symbol.toLowerCase(),
    name: name.toLowerCase(),
    owner: owner.toLowerCase(),
    text: (symbol + " " + signature).toLowerCase(),
    result: { ...entry, symbol, url: `https://github.com/${repository}/blob/${commit}/${path}#L${line}` }
  };
});

export function searchApiCatalog(query: string, maxResults = 8) {
  const key = query.trim().toLowerCase().replace(/\(\)$/, "").replace(/\s*\.\s*/g, ".");
  const terms = key.split(/\s+/);
  const hits = index.flatMap(item => {
    if (!key || !terms.every(term => item.text.includes(term))) return [];
    const score = item.symbol === key ? 6 : item.name === key ? 5 : item.owner === key ? 4 :
      item.symbol.startsWith(key) ? 3 : item.name.startsWith(key) ? 2 : item.symbol.includes(key) ? 1 : 0;
    return [{ score, result: item.result }];
  });
  hits.sort((a, b) => b.score - a.score || a.result.symbol.localeCompare(b.result.symbol, "en")
    || a.result.line - b.result.line);
  return {
    repository, commit, scope: "selected public declarations", total: hits.length,
    results: hits.slice(0, Math.min(20, Math.max(1, maxResults))).map(hit => hit.result)
  };
}
