import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import data from "../data.js";
import { ask, EARLIEST, findWord, followupDates, LATEST, lineFrom, query, read, spellings, thereBy, windowStart } from "../check.js";

const file = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const saved = name => JSON.parse(file(`evidence/${name}.json`));
const archive = saved("archive_2023"), numbers = saved("text_numbers"), page = file("index.html") + file("app.js");
const blocks = r => r.blocks || r.mdr_text.map(t => [+t.mdr_text_key, !!findWord(t.text, "foam")]);

test("the live rule matches the archived FDA file on every saved report", () => {
  let checked = 0;
  for (const [name, words] of Object.entries(archive.words)) {
    const said = new Set(words.said_it);
    for (const r of saved(name).results) { checked++; assert.equal(thereBy(blocks(r), followupDates(r.suppl_dates_fda_received), "2023-01-10", numbers.archive), said.has(r.mdr_report_key), `${name} ${r.mdr_report_key}`); }
  }
  assert.equal(checked, 1547); assert.ok(file("README.md").includes("all 1,547 reports"));
});
test("four of the 67 have foam text numbered before the announcement", () => {
  const there = saved("respironics_foam").results.filter(r => thereBy(blocks(r), followupDates(r.suppl_dates_fda_received), data.cutoff, numbers.announcement)).map(r => r.mdr_report_key).sort();
  assert.deepEqual(there, ["10541636", "10788432", "11474719", "9672716"]);
  assert.equal(data.reports.filter(r => r.foam < data.line).length, 4);
});
test("the four groups cover all 67 once", () => {
  const n = g => data.reports.filter(r => r.group === g).length;
  assert.deepEqual([n("batch"), n("lead"), n("other"), n("filter"), new Set(data.reports.map(r => r.key)).size, data.batch], [55, 2, 8, 2, 67, 55]);
});
test("numbers typed into page text match the data", () => {
  for (const s of [`${data.reports.length} FDA reports mention foam`, "Of your 67 reports, only 4", "Two of the 67", `${data.older} older foam reports`, "Is 4 of 67 normal"]) assert.ok(page.includes(s), s);
  assert.deepEqual(data.compare.respironics_foam, { total: 67, then: 4 });
});

// One test per blocker from the first December 22 review. The ones that need a browser are in page.flow.js.
test("blocker 1: no claim that a record is unchanged", () => {
  assert.doesNotMatch(page, /unchanged|left as they were|never changed/i); assert.match(page, /No recorded follow-up after/);
});
test("blocker 2: the filter reports are described by the word, and the death is stated plainly", () => {
  assert.doesNotMatch(page, /about the air filter/i); assert.match(page, /“foam” means the air filter/);
  assert.match(data.reports.find(r => r.key === "9672716").note, /The patient died\./);
});
test("blocker 3: whole words only", () => {
  assert.equal(findWord("NO HARM OR ALARM", "arm"), null); assert.equal(findWord("THE ARM BROKE", "arm").index, 4);
  assert.equal(findWord("FOAM-LIKE", "foam").index, 0); assert.equal(findWord("éfoam", "foam"), null);
  const r = read({ mdr_report_key: "1", mdr_text: [{ mdr_text_key: "5", text: "No harm" }, { mdr_text_key: "50", text: "The arm" }] }, "arm", "2021-04-25", 10);
  assert.deepEqual([r.said, r.there, r.text, r.at], [true, true, "The arm", 4]);
});
test("blocker 5: every record links to the FDA's data by report number", () => assert.match(page, /api\.fda\.gov\/device\/event\.json\?search=mdr_report_key:\$\{key\}/));
test("blocker 6: nothing loops forever", () => assert.doesNotMatch(file("style.css"), /infinite/));
test("blocker 7: the ending leads with the two reports, and keeps the limit beside it", () => {
  assert.ok(page.indexOf("Two 2020 service reports describe damaged foam.") < page.indexOf("The earliest copy we can check")); assert.doesNotMatch(page, /no proof|real leads/i);
});

// And one per blocker from the second. Cases are the reviewers' own.
test("round 2, blocker 1: the ending claims no more than the record, and prints the recount", () => {
  assert.doesNotMatch(page, /months early|strong evidence/); assert.match(page, /text can change under the same number/);
  assert.equal(archive.changed.blocks_2023, data.changed.blocks_2023); assert.equal(archive.changed.changed, data.changed.changed);
  assert.equal(archive.changed.gained_foam, 0); assert.deepEqual([archive.changed.changed, archive.changed.blocks_2023], [644, 3041923]); assert.ok(file("README.md").includes("3,041,923 blocks") && file("README.md").includes("644 read differently")); assert.ok(archive.changed.examples.some(([report, number]) => report === "9541069" && number === "173542411"));
});
test("round 2, blockers 2 and 3: numbers mean entering the public file, and the 4.1 million count is gone", () => {
  assert.match(page, /entered the public file later/); assert.doesNotMatch(page, /added later|million reports/); assert.equal(data.checked, undefined);
});
test("round 2, blocker 4: a report with no follow-up counts, whatever its number (Stryker, screw, 2012)", () => assert.equal(thereBy([[999999999, true]], [], "2016-06-30", 10), true));
test("round 2, blocker 4: dates stop where the numbering changes, and results are called estimates", () => {
  assert.deepEqual([EARLIEST, LATEST], ["2016-01-01", "2026-06-30"]); assert.ok(page.includes(`min="${EARLIEST}" max="${LATEST}"`)); assert.match(page, /Results are estimates/);
});
test("round 2, blocker 5: a follow-up received the next day doesn't count (Datascope 10945264)", () => {
  const text = [[247210003, true], [247210004, false], [219483834, false], [219483835, false]];
  assert.equal(thereBy(text, ["2021-04-26"], "2021-04-25", 247211135), false); assert.equal(thereBy(text, ["2021-04-26"], "2021-04-26", 247211135), true);
});
test("round 2, blocker 5: each lead counts from the day it was received, not the day before", () => {
  for (const [key, day] of [["10541636", "2020-09-16"], ["10788432", "2020-11-04"]]) {
    const r = saved("respironics_foam").results.find(r => r.mdr_report_key === key);
    assert.equal(r.date_received, day.replaceAll("-", "")); assert.equal(read(r, "foam", day, 0).there, true);
    assert.ok(query("Respironics", "foam", day).endsWith(`TO ${r.date_received}]`));
  }
});

test("the line skips one odd low number, and is open when nothing came later", () => {
  assert.equal(lineFrom(Array.from({ length: 20 }, (_, i) => ({ mdr_text: [{ mdr_text_key: String(i ? 1000 + i : 3) }] }))), 1002);
  assert.equal(lineFrom([]), Infinity);
});
test("the search window, accents and quotes", () => {
  assert.equal(windowStart("2021-04-25"), "2020-01-01"); assert.equal(windowStart("2022-03-31"), "2020-12-01");
  assert.deepEqual(spellings(" Dräger "), ["Drager", "Draeger"]); assert.deepEqual(spellings("ResMed"), ["ResMed"]); assert.equal(query('a" OR b', "foam", "2021-04-25").split('"').length, 5);
});
test("no matches is an empty result, other failures are errors", async t => {
  const real = globalThis.fetch, reply = status => async () => new Response("{}", { status }); t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = reply(404); assert.deepEqual(await ask("x", "foam", data.cutoff), { total: 0, reports: [] });
  globalThis.fetch = reply(429); await assert.rejects(ask("x", "foam", data.cutoff), /limiting requests/);
  globalThis.fetch = reply(500); await assert.rejects(ask("x", "foam", data.cutoff), /couldn't answer/);
});
