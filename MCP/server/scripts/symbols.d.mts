export function extract(path: string, source: string, index?: number): {
  entries: [number, number, string, string, string, string, boolean?][];
  definition: string;
};
