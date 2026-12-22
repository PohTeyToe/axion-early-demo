import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import data from "../data.js";
import { ask, followupDates, isLater, plainName, query, read, windowStart } from "../check.js";

const file = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const evidence = JSON.parse(file("evidence/respironics_foam.json")).results;
const reply = (status, body) => async () => new Response(JSON.stringify(body), { status });

test("a follow-up on the day itself was already there; one the next day was not", () => {
  assert.equal(isLater(["2021-04-25"], "2021-04-25"), false);
  assert.equal(isLater(["2021-04-26"], "2021-04-25"), true);
  assert.equal(isLater([], "2021-04-25"), false);
});
test("FDA follow-up dates", () => {
  assert.deepEqual(followupDates("03/29/2022;04/01/2022"), ["2022-03-29", "2022-04-01"]);
  assert.deepEqual(followupDates(undefined), []);
});
test("the search window matches the saved one, across a year end", () => {
  assert.equal(windowStart("2021-04-25"), "2020-01-01");
  assert.equal(windowStart("2022-03-31"), "2020-12-01");
});
test("accents are dropped for the FDA", () => assert.equal(plainName(" Dräger "), "Drager"));
test("quotes can't break out of the search", () => assert.equal(query('a" OR b', "foam", "2021-04-25").split('"').length, 5));
test("the live rule gives the page's 65 and 2 on the saved records", () => {
  const live = evidence.map(r => read(r, "foam", data.cutoff));
  assert.equal(live.filter(r => r.later).length, 65);
  assert.equal(live.filter(r => r.inEvent).length, 4);
  assert.equal(data.reports.filter(r => isLater(r.followups, data.cutoff)).length, 65);
});
test("the four groups cover all 67 once", () => {
  const n = g => data.reports.filter(r => r.group === g).length;
  assert.deepEqual([n("batch"), n("lead"), n("other"), n("filter"), new Set(data.reports.map(r => r.key)).size], [55, 2, 8, 2, 67]);
});
test("numbers typed into page text match the data", () => {
  const page = file("index.html") + file("app.js");
  for (const s of [`${data.reports.length} FDA reports mention foam`, "The other 65 got", "65 of your 67", "55 say they were", "67 matches, two leads"]) assert.ok(page.includes(s), s);
  assert.equal(data.burst, 80); assert.equal(data.burstLater, data.burst);
});
test("no matches is an empty result, other failures are errors", async t => {
  const real = globalThis.fetch; t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = reply(404, {}); assert.deepEqual(await ask("x", "foam", data.cutoff), { total: 0, reports: [] });
  globalThis.fetch = reply(429, {}); await assert.rejects(ask("x", "foam", data.cutoff), /limiting requests/);
  globalThis.fetch = reply(500, {}); await assert.rejects(ask("x", "foam", data.cutoff), /couldn't answer/);
});
