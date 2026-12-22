// The one rule on this page: a report's text is only safe to use for a past date
// if the FDA received no follow-up to it after that date.
export const isLater = (followups, date) => followups.some(d => d > date);

// The FDA writes follow-up dates as 03/29/2022;04/01/2022.
export const followupDates = s => (s || "").split(";").filter(Boolean).map(d => `${d.slice(6)}-${d.slice(0, 2)}-${d.slice(3, 5)}`);

const EVENT = "https://api.fda.gov/device/event.json";
const FIELD = "device.manufacturer_d_name";
export const LIMIT = 500;

export function windowStart(date) {            // first day of the month, 15 months earlier
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 15);
  return d.toISOString().slice(0, 10);
}

// The FDA's search rejects accents: Dräger has to be sent as Drager.
export const plainName = s => s.trim().normalize("NFD").replace(/[\u0300-\u036f]/g, "");

export function query(maker, word, date) {
  const plain = s => s.replaceAll("-", "");
  return `${FIELD}:"${maker.replace(/["\\]/g, " ")}" AND mdr_text.text:"${word}" AND date_received:[${plain(windowStart(date))} TO ${plain(date)}]`;
}

export function read(record, word, date) {
  const has = t => t.toLowerCase().includes(word.toLowerCase()), notes = record.mdr_text || [];
  return { key: record.mdr_report_key, later: isLater(followupDates(record.suppl_dates_fda_received), date),
    inEvent: notes.some(t => (t.text_type_code || "").startsWith("Description") && has(t.text)), text: notes.map(t => t.text).find(has) };
}

async function page(params) {
  const res = await fetch(`${EVENT}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return { meta: { results: { total: 0 } }, results: [] };   // the FDA's "no matches"
  if (!res.ok) throw new Error(res.status === 429 ? "The FDA is limiting requests right now. Try again in a minute." : "The FDA's service couldn't answer that. Try again, or change the maker or word.");
  return res.json();
}

export async function ask(maker, word, date) {
  const search = query(maker, word, date), first = await page({ search, limit: 100 }), total = first.meta.results.total;
  const skips = [];
  for (let skip = 100; skip < Math.min(total, LIMIT); skip += 100) skips.push(skip);
  const rest = await Promise.all(skips.map(skip => page({ search, limit: 100, skip })));
  return { total, reports: [first, ...rest].flatMap(p => p.results).map(r => read(r, word, date)) };
}

export async function makers(prefix) {
  const out = await page({ search: `${FIELD}:${prefix}*`, count: `${FIELD}.exact`, limit: 8 });
  return out.results.map(r => r.term).filter(Boolean);
}
