// The one rule on this page: a report's text is only safe to use for a past date
// if the FDA received no follow-up to it after that date.
export const isLater = (followups, date) => followups.some(d => d > date);

// The FDA writes follow-up dates as 03/29/2022;04/01/2022.
export const followupDates = s => (s || "").split(";").filter(Boolean).map(d => `${d.slice(6)}-${d.slice(0, 2)}-${d.slice(3, 5)}`);

const EVENT = "https://api.fda.gov/device/event.json";
export const LIMIT = 500;

export function windowStart(date) {            // first day of the month, 15 months earlier
  const d = new Date(`${date.slice(0, 7)}-01T00:00:00Z`);
  d.setUTCMonth(d.getUTCMonth() - 15);
  return d.toISOString().slice(0, 10);
}

async function page(params) {
  const res = await fetch(`${EVENT}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(20000) });
  if (res.status === 404) return { meta: { results: { total: 0 } }, results: [] };   // the FDA's "no matches"
  if (!res.ok) throw new Error(res.status === 429 ? "The FDA is limiting requests right now. Try again in a minute." : "The FDA's service didn't answer. Try again.");
  return res.json();
}

export async function ask(maker, word, date) {
  const plain = s => s.replaceAll("-", "");
  const search = `device.manufacturer_d_name:"${maker}" AND mdr_text.text:"${word}" AND date_received:[${plain(windowStart(date))} TO ${plain(date)}]`;
  const first = await page({ search, limit: 100 });
  const total = first.meta.results.total;
  const skips = [];
  for (let skip = 100; skip < Math.min(total, LIMIT); skip += 100) skips.push(skip);
  const rest = await Promise.all(skips.map(skip => page({ search, limit: 100, skip })));
  return { total, reports: [first, ...rest].flatMap(p => p.results).map(r => ({
    key: r.mdr_report_key, texts: (r.mdr_text || []).map(t => t.text), later: isLater(followupDates(r.suppl_dates_fda_received), date) })) };
}

export async function makers(prefix) {
  const field = "device.manufacturer_d_name";
  const out = await page({ search: `${field}:${prefix}*`, count: `${field}.exact`, limit: 8 });
  return out.results.map(r => r.term).filter(Boolean);
}
