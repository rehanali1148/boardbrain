/**
 * BM25 keyword search shared by the past-paper and textbook retrieval (the "R" in the Guru's RAG).
 * Callers tokenise (see tokens() in pastRetrieval.ts), then add their own boosts and cut-offs.
 */

export interface Bm25Index<T> {
  docs: { item: T; tf: Map<string, number>; len: number }[];
  df: Map<string, number>;
  avgLen: number;
}

export function buildBm25<T>(items: T[], tokensOf: (item: T) => string[]): Bm25Index<T> {
  const df = new Map<string, number>();
  const docs = items.map((item) => {
    const toks = tokensOf(item);
    const tf = new Map<string, number>();
    for (const t of toks) tf.set(t, (tf.get(t) || 0) + 1);
    tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1));
    return { item, tf, len: toks.length };
  });
  return { docs, df, avgLen: docs.reduce((s, d) => s + d.len, 0) / Math.max(docs.length, 1) };
}

/**
 * Every document that covers at least `minCoverage` of the question's meaning (each word weighted by how distinctive
 * it is), with its BM25 score and how many question words it contains. Unsorted.
 * A question word that never occurs in the collection (e.g. "chatelier") still counts against coverage, with a fixed
 * moderate weight because it may also be a Roman Urdu filler we do not list; so "Le Chatelier's principle" does not
 * match everything that contains "principle".
 */
export function searchBm25<T>(idx: Bm25Index<T>, qToks: string[], minCoverage = 0.5): { item: T; score: number; hit: number }[] {
  const { docs, df, avgLen } = idx;
  const N = docs.length, k1 = 1.4, b = 0.75;
  const idfOf = (t: string) => {
    const n = df.get(t) || 0;
    return Math.log(1 + (N - n + 0.5) / (n + 0.5));
  };
  const knownToks = qToks.filter((t) => df.has(t));
  if (!knownToks.length) return [];
  const idfTotal = qToks.reduce((s, t) => s + (df.has(t) ? idfOf(t) : 3), 0);

  const out: { item: T; score: number; hit: number }[] = [];
  for (const d of docs) {
    let covered = 0, score = 0, hit = 0;
    for (const t of knownToks) {
      const f = d.tf.get(t);
      if (!f) continue;
      const idf = idfOf(t);
      hit++;
      covered += idf;
      score += idf * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avgLen)));
    }
    if (hit && covered / idfTotal >= minCoverage) out.push({ item: d.item, score, hit });
  }
  return out;
}
