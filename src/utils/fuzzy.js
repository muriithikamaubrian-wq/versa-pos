// Fuzzy product matching for the barcode scanner.
//
// When a scanned code isn't an exact hit, we look for products whose code
// (or name) is close enough to what was scanned — a misprint, a damaged
// sticker, or a digit transposition — and offer "Did you mean…?" instead
// of a dead end.
//
// Similarity = 1 - (editDistance / maxLengthOfTheTwo), i.e. 80% means at
// most ~20% of the characters differ. Comparisons are case-insensitive and
// ignore spaces/hyphens, since barcode scanners rarely reproduce those.

function normalize(s) {
  return String(s || '').toLowerCase().replace(/[\s-]+/g, '');
}

export function similarity(a, b) {
  const x = normalize(a);
  const y = normalize(b);
  if (!x.length && !y.length) return 1;
  if (!x.length || !y.length) return 0;

  // Classic Levenshtein DP — product codes are short so this is cheap.
  const m = x.length;
  const n = y.length;
  let prev = new Array(n + 1);
  let curr = new Array(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = x[i - 1] === y[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  const dist = prev[n];
  return 1 - dist / Math.max(m, n);
}

// Returns products matching `code` with >= threshold similarity, best first.
// A product's score is the higher of its code-similarity and name-similarity,
// so scanning "Fanta 500ml" (a QR someone printed as text) still matches by name.
export function findSimilarProducts(products, code, threshold = 0.8, limit = 3) {
  const scanned = normalize(code);
  if (!scanned) return [];
  return products
    .map((p) => {
      const byCode = similarity(scanned, p.code);
      const byName = similarity(scanned, p.name);
      return { product: p, score: Math.max(byCode, byName), by: byCode >= byName ? 'code' : 'name' };
    })
    .filter((r) => r.score >= threshold)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
