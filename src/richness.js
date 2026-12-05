// Day 0: how much a starting point offers to mine. Not a filter: a thin subject can be rich in absences.
// The score informs the one rejection, sets the first move, and is filed so 12 seasons can show whether it predicted anything.
export function richness(roll) {
  const text = [roll.item?.summary || "", roll.primary?.text || ""].join(" ");
  const raw = JSON.stringify(roll.item?.raw || {});
  const names = new Set((text.match(/\b([A-Z][a-z'’-]+(?:\s+(?:of|de|la|van|von|the|and)?\s*[A-Z][a-z'’-]+)+)\b/g) || []).map(s => s.trim()));
  const years = new Set(text.match(/\b(1[0-9]{3}|20[0-2][0-9])\b/g) || []);
  const numbers = (text.match(/\b\d[\d,.]*\b/g) || []).length;
  const ids = (raw.match(/\b(Q\d{3,}|[A-Z]{1,4}[.\-/]\d{2,}[\w.\-/]*|doi|isbn|accession|reference_number|resources)\b/gi) || []).length;
  const fields = Object.keys(roll.item?.raw || {}).length;
  const words = text.split(/\s+/).filter(Boolean).length;
  const stub = words < 400;
  const parts = {
    names: Math.min(3, names.size / 6),
    dates: Math.min(2, years.size / 4),
    numbers: Math.min(1, numbers / 20),
    records: Math.min(2, (ids + fields / 4) / 4),
    length: Math.min(2, words / 1200)
  };
  const score = +Object.values(parts).reduce((a, b) => a + b, 0).toFixed(1);
  const kind = score >= 6 ? "rich" : score >= 3 ? "moderate" : "thin";
  const first_move = kind === "rich" ? "name everyone" : kind === "moderate" ? "catalogue first" : "what vanished";
  return { score, of: 10, kind, stub, first_move, counts: { names: names.size, years: years.size, numbers, record_ids: ids, raw_fields: fields, words }, sample_names: [...names].slice(0, 12) };
}
