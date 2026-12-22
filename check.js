const EVENT = "https://api.fda.gov/device/event.json", FIELD = "device.manufacturer_d_name";
const PAGE = 500;                                                  // the most the FDA sends at once
export const LIMIT = 1500, FROM = "2020-01-01", TO = "2021-04-25"; // the same window as the 67

// The FDA's search rejects accents. Makers with an umlaut appear both ways, so Dräger is asked for as Drager and Draeger.
export function spellings(maker) {
  const plain = s => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/["\\]/g, " ").trim();
  const spelled = maker.normalize("NFC").replace(/[äöü]/gi, c => ({ ä: "ae", ö: "oe", ü: "ue" })[c.toLowerCase()]);
  return [...new Set([plain(maker), plain(spelled)])];
}

export function query(maker, word) {
  const names = spellings(maker).map(n => `${FIELD}:"${n}"`).join(" OR ");
  return `(${names}) AND mdr_text.text:"${word}" AND date_received:[${FROM.replaceAll("-", "")} TO ${TO.replaceAll("-", "")}]`;
}

// Whole words only: "arm" must not match "harm".
export const findWord = (text, word) => new RegExp(`(?<![\\p{L}\\p{N}])${word.replace(/[^\p{L}\p{N}]/gu, "")}(?![\\p{L}\\p{N}])`, "iu").exec(text || "");

// Where in the report is the word: its "first" text, only in "later" text, or "unsure"?
// Texts are [number, "D" for the event description or "A" for a maker's note, says the word].
// Text sent together gets neighbouring numbers. A follow-up's text is numbered far higher.
export function sortReport(texts, followups) {
  if (!texts.some(t => t[2])) return null;
  if (!followups) {                                                // one submission, but a stray note can be numbered far above it
    const low = Math.min(...texts.map(t => t[0]));
    return texts.some(t => t[2] && t[0] - low <= 1e5) ? "first" : "unsure";
  }
  const all = texts.toSorted((a, b) => a[0] - b[0]);
  let n = 1; while (n < all.length && all[n][0] - all[n - 1][0] <= 10) n++;
  const first = all.slice(0, n), later = all.slice(n);
  const clear = first.some(t => t[1] === "D")                      // every first report describes the event
    && later.length > 0 && later[0][0] - first.at(-1)[0] > 1e5     // and the follow-up's text is plainly apart from it
    && first[0][0] < 1e9;                                          // 11-digit numbers, used since August 2026, don't run in order
  return !clear ? "unsure" : first.some(t => t[2]) ? "first" : "later";
}

// The whole sentence around the word, so a "not" in front of it is never cut off. When unsure where it ends, take more.
export function sentence(text, at) {
  const short = /(?:^|[\s(])(?:dr|mrs?|ms|no|nos|vs|approx|inc|corp|ltd|co|fig|st|mfr|mfg|pt|ref|e\.g|i\.e|[a-z])\.$/i;
  let start = 0, end = text.length;
  for (const m of text.matchAll(/[.!?]["”')\]]*\s+/g)) {
    if (short.test(text.slice(0, m.index + 1))) continue;
    if (m.index < at) start = m.index + m[0].length; else { end = m.index + m[0].trimEnd().length; break; }
  }
  return { text: text.slice(start, end).trimEnd(), at: at - start };
}

export function read(record, word) {
  const texts = (record.mdr_text || []).map(t => ({ number: +t.mdr_text_key, kind: t.text_type_code?.[0], text: t.text, hit: findWord(t.text, word) })).sort((a, b) => a.number - b.number);
  const said = texts.find(t => t.hit), followups = (record.suppl_dates_fda_received || "").split(";").filter(Boolean).length;
  return { key: record.mdr_report_key, place: sortReport(texts.map(t => [t.number, t.kind, !!t.hit]), followups), ...(said && sentence(said.text, said.hit.index)) };
}

async function page(params, signal) {
  const res = await fetch(`${EVENT}?${new URLSearchParams(params)}`, { signal: AbortSignal.any([AbortSignal.timeout(20000), ...(signal ? [signal] : [])]) });
  if (res.status === 404) return { meta: { results: { total: 0 } }, results: [] };   // the FDA's "no matches"
  if (!res.ok) throw new Error(res.status === 429 ? "The FDA is limiting requests right now. Try again in a minute." : "The FDA's service couldn't answer that. Try again, or change the maker or word.");
  return res.json();
}

export async function ask(maker, word, signal) {
  const get = skip => page({ search: query(maker, word), sort: "date_received:asc", limit: PAGE, skip }, signal);
  const first = await get(0), total = first.meta.results.total, skips = [];
  for (let skip = PAGE; skip < Math.min(total, LIMIT); skip += PAGE) skips.push(skip);
  const rest = await Promise.all(skips.map(get));
  return { total, reports: [first, ...rest].flatMap(p => p.results).map(r => read(r, word)).filter(r => r.place) };
}

export async function makers(prefix) {
  const out = await page({ search: `${FIELD}:${prefix}*`, count: `${FIELD}.exact`, limit: 8 });
  return out.results.map(r => r.term).filter(Boolean);
}
