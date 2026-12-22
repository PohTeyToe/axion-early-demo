const EVENT = "https://api.fda.gov/device/event.json";
const FIELD = "device.manufacturer_d_name";
export const LIMIT = 500;
export const EARLIEST = "2016-01-01", LATEST = "2026-06-30";   // outside these the numbering changes and the estimate fails

export function windowStart(date) {            // first day of the month, 15 months earlier
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 15);
  return d.toISOString().slice(0, 10);
}

// The FDA's search rejects accents. Makers with an umlaut appear both ways, so Dräger is asked for as Drager and Draeger.
export function spellings(maker) {
  const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/["\\]/g, " ").trim();
  const spelled = maker.normalize("NFC").replace(/[äöü]/gi, c => ({ ä: "ae", ö: "oe", ü: "ue" })[c.toLowerCase()]);
  return [...new Set([plain(maker), plain(spelled)])];
}

export function query(maker, word, date) {
  const plain = s => s.replaceAll("-", ""), names = spellings(maker).map(n => `${FIELD}:"${n}"`).join(" OR ");
  return `(${names}) AND mdr_text.text:"${word}" AND date_received:[${plain(windowStart(date))} TO ${plain(date)}]`;
}

// Whole words only: "arm" must not match "harm".
export const findWord = (text, word) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[^\p{L}\p{N}]/gu, "")}(?![\\p{L}\\p{N}])`, "iu").exec(text || "");

// The FDA numbers each block of text as it enters the public file, in batches that can cover several days.
// The line for a date is about where the numbers of reports received just after it begin.
// The lowest tenth is skipped, so one odd record can't move the line.
export function lineFrom(records) {
  const firsts = records.map(r => Math.min(...(r.mdr_text || []).map(t => +t.mdr_text_key))).filter(Number.isFinite).sort((a, b) => a - b);
  return firsts.length ? firsts[Math.floor(firsts.length / 10)] : Infinity;
}

// An estimate of whether the word was in the report by the date. Blocks are [number, says the word].
// A report's first text came with the report. Later text needs a follow-up received by the date and a number below the line.
export function thereBy(blocks, followups, date, line) {
  const first = Math.min(...blocks.map(([number]) => number)), answered = followups.some(d => d <= date);
  return blocks.some(([number, said]) => said && (!followups.length || number - first <= 10 || (answered && number < line)));
}

// The FDA writes follow-up dates as 03/29/2022;04/01/2022.
export const followupDates = s => (s || "").split(";").filter(Boolean).map(d => `${d.slice(6)}-${d.slice(0, 2)}-${d.slice(3, 5)}`);

export function read(record, word, date, line) {
  const notes = (record.mdr_text || []).map(t => ({ number: +t.mdr_text_key, text: t.text, hit: findWord(t.text, word) })).sort((a, b) => a.number - b.number);
  const first = notes.find(t => t.hit);
  return { key: record.mdr_report_key, text: first?.text, at: first?.hit.index, said: !!first,
    there: thereBy(notes.map(t => [t.number, !!t.hit]), followupDates(record.suppl_dates_fda_received), date, line) };
}

async function page(params, signal) {
  const res = await fetch(`${EVENT}?${new URLSearchParams(params)}`, { signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]) });
  if (res.status === 404) return { meta: { results: { total: 0 } }, results: [] };   // the FDA's "no matches"
  if (!res.ok) throw new Error(res.status === 429 ? "The FDA is limiting requests right now. Try again in a minute." : "The FDA's service couldn't answer that. Try again, or change the maker or word.");
  return res.json();
}

export async function lineAfter(date, signal) {
  const next = days => new Date(Date.parse(date) + days * 864e5).toISOString().slice(0, 10).replaceAll("-", "");
  return lineFrom((await page({ search: `date_received:[${next(1)} TO ${next(7)}]`, sort: "date_received:asc", limit: 100 }, signal)).results);
}

export async function ask(maker, word, date, signal) {
  const search = query(maker, word, date);
  const [first, line] = await Promise.all([page({ search, limit: 100 }, signal), lineAfter(date, signal)]), total = first.meta.results.total;
  const skips = [];
  for (let skip = 100; skip < Math.min(total, LIMIT); skip += 100) skips.push(skip);
  const rest = await Promise.all(skips.map(skip => page({ search, limit: 100, skip }, signal)));
  return { total, reports: [first, ...rest].flatMap(p => p.results).map(r => read(r, word, date, line)).filter(r => r.said) };
}

export async function makers(prefix) {
  const out = await page({ search: `${FIELD}:${prefix}*`, count: `${FIELD}.exact`, limit: 8 });
  return out.results.map(r => r.term).filter(Boolean);
}
