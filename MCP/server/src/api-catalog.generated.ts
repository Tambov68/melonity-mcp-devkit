// Reader for the generated catalog. The data files are loaded independently.
import { readFileSync } from "node:fs";
import { brotliDecompressSync } from "node:zlib";

export type CatalogScope = "api" | "protobuf";
export type Entry = {
  owner: string; name: string; signature: string; path: string; line: number; kind: string; deprecated?: boolean;
};
type Row = [file: number, line: number, owner: string, name: string, kind: string, signature: string, deprecated?: boolean];
type Manifest = {
  repository: string;
  commit: string;
  tree: string;
  files: { path: string; scope: CatalogScope; count: number }[];
};

const dir = new URL("../catalog/", import.meta.url);
export const manifest: Manifest = JSON.parse(readFileSync(new URL("manifest.json", dir), "utf8"));
export const { repository, commit } = manifest;

export function loadEntries(scope: CatalogScope): Entry[] {
  const file = new URL(scope === "api" ? "api.br" : "protobuf.br", dir);
  const rows: Row[] = JSON.parse(brotliDecompressSync(readFileSync(file)).toString("utf8"));
  return rows.map(([index, line, owner, name, kind, signature, deprecated]) => ({
    owner, name, signature, kind, line, deprecated, path: manifest.files[index].path
  }));
}

export function loadDefinitions(): string[] {
  return JSON.parse(brotliDecompressSync(readFileSync(new URL("types.br", dir))).toString("utf8"));
}
