// Ranking for the search box. Every word must match somewhere; a match in the title counts most.
export function rank(index, query, limit = 10) {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const whole = words.join(' ');
  const hits = [];
  for (const e of index) {
    const t = e.t.toLowerCase();
    const h = (e.h ?? '').toLowerCase(), s = (e.s ?? '').toLowerCase(), x = (e.x ?? '').toLowerCase();
    let score = 0;
    for (const w of words) {
      const n = (t.includes(w) ? 10 : 0) + (t.split(/[^a-z0-9]+/).some((p) => p.startsWith(w)) ? 4 : 0) + (h.includes(w) ? 4 : 0) + (s.includes(w) ? 2 : 0) + (x.includes(w) ? 1 : 0);
      if (!n) { score = 0; break; }
      score += n;
    }
    if (!score) continue;
    if (t === whole) score += 30;
    if (e.d) score -= 5; // an outline is rarely the answer
    hits.push([score, e]);
  }
  return hits.sort((a, b) => b[0] - a[0] || a[1].t.length - b[1].t.length).slice(0, limit).map(([, e]) => e);
}
