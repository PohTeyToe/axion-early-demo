import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import data from "../data.js";
import { ask, findWord, query, read, sentence, sortReport, spellings } from "../check.js";

const file = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const saved = name => JSON.parse(file(`evidence/${name}.json`));
const archive = saved("archive_2023"), page = file("index.html") + file("app.js"), readme = file("README.md");
const blocks = r => r.blocks || r.mdr_text.map(t => [+t.mdr_text_key, t.text_type_code[0], !!findWord(t.text, "foam")]);
const NAMES = ["respironics_foam", "respironics_battery", "smith_nephew_foam"];
const where = r => sortReport(blocks(r), r.suppl_dates_fda_received);

test("the page's rule gives the numbers on the comparison rows", () => {
  NAMES.forEach((name, i) => { const n = { first: 0, later: 0, unsure: 0 }; for (const r of saved(name).results) n[where(r)]++;
    const { maker, word, total, ...c } = data.compare[i]; assert.deepEqual(n, c, name); assert.equal(n.first + n.later + n.unsure, total); assert.ok(readme.includes(`| ${maker}, "${word}" | ${total.toLocaleString("en-US")} | ${c.first.toLocaleString("en-US")} | ${c.later} | ${c.unsure} |`), name); });
});
test("every word the rule puts in a first text was already in the FDA's January 2023 file", () => {
  let n = 0; for (const name of NAMES) { const said = new Set(archive.words[name].said_it); for (const r of saved(name).results) if (where(r) === "first") { n++; assert.ok(said.has(r.mdr_report_key), r.mdr_report_key); } }
  assert.equal(n, 1346); assert.ok(readme.includes("All 1,346"));
});
test("both leads have foam in the first text, and one filter report doesn't", () => {
  const at = k => where(saved("respironics_foam").results.find(r => r.mdr_report_key === k));
  assert.deepEqual(["10541636", "10788432", "11474719", "9672716"].map(at), ["first", "first", "first", "later"]);
  assert.match(page, /Foam is 3 here, not 4, because one air filter line came in a follow-up in April 2020/); assert.equal(data.reports.find(r => r.key === "9672716").followups[0].slice(0, 7), "2020-04");
});
test("four of the 67 have foam text numbered before the announcement", () => {
  const line = saved("text_numbers").announcement; assert.equal(saved("respironics_foam").results.filter(r => blocks(r).some(([n, , said]) => said && n < line)).length, 4);
});
test("the before-and-after report: no foam in the 2023 file, the note in today's record", () => {
  const { key, then, added, also } = data.example, today = saved("respironics_foam").results.find(r => r.mdr_report_key === key).mdr_text.map(t => t.text);
  assert.deepEqual(archive.reports[key].map(b => b.text), [then]); assert.equal(findWord(then, "foam"), null); assert.ok(findWord(added, "foam")); assert.ok(today.includes(then) && today.some(t => t.startsWith(added) && t.endsWith(also))); assert.match(also, /FOAM WERE REPLACED DUE TO PREVENTIVE MAINTENANCE/); assert.match(page, /The added note says foam was replaced in that same service/);
  assert.doesNotMatch(page, /carry this note/);
  assert.equal(data.example.received.slice(0, 7), "2020-07"); assert.ok(!Object.values(archive.reports).flat().some(b => b.text.includes("REASSESSED AS REPORTABLE FOAM")));
});
test("the page says what the January 2023 copy holds, not when the word came", () => {
  assert.match(page, /had no mention of foam in the January 2023 copy/); assert.doesNotMatch(page, /word came after|added since|Is that an alarm/);
});
test("no card leaves out what its added text says about foam or the recall", () => {
  const short = saved("reading").shortened; let outside = 0;
  for (const r of saved("respironics_foam").results) {
    const key = r.mdr_report_key, had = new Set(archive.reports[key].map(b => b.key)), card = data.reports.find(x => x.key === key).added ?? "";
    for (const t of r.mdr_text.filter(t => !had.has(t.mdr_text_key)))
      for (const s of t.text.replace(/\s+/g, " ").split(/(?<=[.;])\s*(?=[A-Z0-9])/).filter(s => /FOAM|RECALL|SCOPE|FIELD SAFETY|FSN/.test(s) && !s.includes("REASSESSED AS REPORTABLE")))
        assert.ok(card.includes(short[key] && s.startsWith(short[key]) ? short[key] : s), `${key}: ${s}`);
    const own = t => t.split(/(?<=[.;])/).some(s => /RECALL|SCOPE/.test(s) && !s.includes("RECALL NOTIFICATION RELATED TO THE SOUND ABATEMENT FOAM IN CERTAIN"));   // about this device, in any words
    assert.equal(own(card), r.mdr_text.some(t => own(t.text)), key); assert.equal(own(card), saved("reading").outside.includes(key), key); outside += own(card);
  }
  for (const r of data.reports.filter(r => r.group === "batch" || r.group === "other")) assert.equal(r.then, archive.reports[r.key].find(b => b.type === "D").text.replace(/\s+/g, " ").trim());   // nor cuts the 2023 text short
  assert.equal(outside, 12); assert.equal(data.outside, 12); assert.match(page, /also say the device wasn't part of the recall/);
  assert.doesNotMatch(file("app.js"), /\/\/.*document\.fonts/);
});
test("the switch has only the two dates we have a copy for, and one way on", () => {
  assert.equal(page.match(/type="radio"/g).length, 2); assert.match(page, /Show me the 4/); assert.doesNotMatch(page, /Keep watching|You waited|You raised/);
});
test("the four groups cover all 67 once", () => {
  const n = g => data.reports.filter(r => r.group === g).length;
  assert.deepEqual([n("batch"), n("lead"), n("other"), n("filter"), new Set(data.reports.map(r => r.key)).size, data.batch], [55, 2, 8, 2, 67, 55]);
});
test("numbers typed into page text match the data", () => {
  for (const s of [`${data.reports.length} FDA reports mention foam today.\nIn January 2023, 4&nbsp;did.`, `<span>${data.reports.length}</span><span> mention foam`, "Two of the 4 name damaged foam", "The other two mean the air filter", "Said “foam” in 2023: 4"]) assert.ok(page.includes(s), s);
  assert.equal(archive.words.respironics_foam.said_it.length, 4); assert.equal(data.older, 143); assert.match(page, /\$\{data\.older\} reports from before 2020/);
});

test("the opening states the finding in under 12 words, and doesn't say when in between the word was added", () => {
  const head = /<h1[^>]*>([^<]+)</.exec(file("index.html"))[1]; assert.ok(head.split(/\s+|&nbsp;/).length < 12, head);
  assert.doesNotMatch(head, /2020|early|only/); assert.match(page, /there is no copy from in between/);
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
  const r = read({ mdr_report_key: "1", mdr_text: [{ mdr_text_key: "5", text: "No harm" }, { mdr_text_key: "50", text: "The arm" }] }, "arm");
  assert.deepEqual([r.place, r.text, r.at], ["first", "The arm", 4]);
});
test("blocker 5: every record links to the FDA's data by report number", () => assert.match(page, /api\.fda\.gov\/device\/event\.json\?search=mdr_report_key:\$\{key\}/));
test("blocker 6: nothing loops forever", () => assert.doesNotMatch(file("style.css"), /infinite/));
test("blocker 7: the ending leads with the two reports, and keeps the limit beside it", () => {
  assert.ok(page.indexOf("now mentions foam.") < page.indexOf("We have no copy from before")); assert.doesNotMatch(page, /no proof|real leads/i);
});

// And one per blocker from the second. Cases are the reviewers' own.
test("round 2, blocker 1: the ending claims no more than the record, and prints the recount", () => {
  assert.doesNotMatch(page, /months early|strong evidence/); assert.match(page, /so we can't be sure the two damaged-foam reports said it in 2020/); assert.match(page, /Text can still change under its number/);
  assert.equal(archive.changed.blocks_2023, data.changed.blocks_2023); assert.equal(archive.changed.changed, data.changed.changed);
  assert.equal(archive.changed.gained_foam, 0); assert.deepEqual([archive.changed.changed, archive.changed.blocks_2023], [644, 3041923]); assert.ok(readme.includes("3,041,923 blocks") && readme.includes("644 read differently")); assert.ok(archive.changed.examples.some(([report, number]) => report === "9541069" && number === "173542411"));
});
test("round 2, blockers 2 and 3: numbers mean entering the public file, and the 4.1 million count is gone", () => {
  assert.match(page, /numbers text as it enters the public file/); assert.doesNotMatch(page, /million reports/); assert.equal(data.checked, undefined);
});

// Round 3. The live check sorts by a fact inside each report. It says nothing about what was public on a day.
const D = "D", A = "A";
test("round 3, live check: no date to pick, and no claim about one", () => {
  assert.doesNotMatch(page, /type="date"|Pretend today|already said|form\.date/); assert.match(page, /It can't show what a report said back then/);
});
test("round 3, live check: first text, later text, can't tell", () => {
  assert.equal(sortReport([[5, D, false]], 0), null);
  assert.equal(sortReport([[802447, D, false], [7948017, A, true]], 0), "unsure", "no follow-up recorded, but the word is only in a note numbered far above the rest");
  assert.equal(sortReport([[802447, D, true], [7948017, A, false]], 0), "first");
  assert.equal(sortReport([[202200435, A, true], [202200436, D, false], [320780635, A, true]], 1), "first");
  assert.equal(sortReport([[202200435, A, false], [202200436, D, false], [320780635, A, true]], 1), "later");
  assert.equal(sortReport([[195227260, A, true], [195227261, D, false]], 1), "unsure", "a follow-up is recorded but left no separate text");
});
test("round 3, live check: when the order inside a report is unclear, it says so", () => {
  assert.equal(sortReport([[192292160, A, true], [204961152, A, false], [204961193, D, false]], 1), "unsure", "Insulet 10001343: the follow-up is numbered below the first report");
  assert.equal(sortReport([[189092345, A, false], [189092346, D, false], [189092413, A, true]], 1), "unsure", "9562139: the follow-up is numbered too close to tell apart");
  assert.equal(sortReport([[15387099618, D, true], [15887099619, A, false]], 2), "unsure", "50087437: 11-digit numbers");
  assert.equal(sortReport([[207742916, A, false], [207742917, D, true], [15463907928, D, true]], 2), "first", "10560693: a 2020 report with an 11-digit follow-up");
});
test("round 3, excerpts: the whole sentence, so a negation is never cut off", () => {
  const text = "THE PUMP WAS RETURNED. THE INVESTIGATION DOES NOT INDICATE THAT THE DEVICE (MODEL NO. 5) WAS RELEASED AS NON-CONFORMING OR WAS A COUNTERFEIT. NO FURTHER ACTION.";
  const s = sentence(text, text.indexOf("COUNTERFEIT")); assert.equal(s.text, "THE INVESTIGATION DOES NOT INDICATE THAT THE DEVICE (MODEL NO. 5) WAS RELEASED AS NON-CONFORMING OR WAS A COUNTERFEIT."); assert.equal(s.text.slice(s.at, s.at + 11), "COUNTERFEIT");
  assert.deepEqual(sentence("Foam", 0), { text: "Foam", at: 0 });
});
test("the search window, accents and quotes", () => {
  assert.ok(query("Respironics", "foam").endsWith("date_received:[20200101 TO 20210425]")); assert.equal(data.cutoff, "2021-04-25");
  assert.deepEqual(spellings(" Dräger "), ["Drager", "Draeger"]); assert.deepEqual(spellings("ResMed"), ["ResMed"]); assert.equal(query('a" OR b', "foam").split('"').length, 5);
});
// Applies each box's pattern as a browser does: to the whole value, with the v flag. The browser's own message is not tested here.
test("a space before or after the maker or word is allowed, and nothing else new is", () => {
  const html = file("index.html"), pattern = name => new RegExp(` name="${name}"[^>]* pattern="([^"]+)"`).exec(html)[1].replaceAll("&amp;", "&");
  const allowed = (name, values) => values.filter(v => new RegExp(`^(?:${pattern(name)})$`, "v").test(v));
  const words = ["foam", "foam ", " foam", " foam\u00a0"], makers = ["Respironics", "Respironics ", " Respironics", "\u00a0RESPIRONICS, INC. "];
  assert.deepEqual(allowed("word", words), words); assert.deepEqual(allowed("maker", makers), makers);
  assert.deepEqual(allowed("word", ["", "   ", "ab", " ab ", "two words", " two words ", "foam2"]), []);
  assert.deepEqual(allowed("maker", ["", "   ", 'ab"c', "<b>x", ", INC", " , INC"]), []);
});
test("sharing tags and footer links", () => {
  const live = "https://axion-early-demo.vercel.app"; for (const t of ["og:title", "og:description", `og:image" content="${live}/og.png`, 'twitter:card" content="summary_large_image', "https://github.com/PohTeyToe/axion-early-demo", "https://abdallah-safi.vercel.app"]) assert.ok(page.includes(t), t);
  const png = readFileSync(new URL("../og.png", import.meta.url)); assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]); assert.ok(readme.includes(`Live: ${live}`));
  assert.doesNotMatch(page + readme, /mailto:|tel:|[\w.]+@[\w.]+\.\w/);
});
test("no matches is an empty result, other failures are errors", async t => {
  const real = globalThis.fetch, reply = status => async () => new Response("{}", { status }); t.after(() => { globalThis.fetch = real; });
  globalThis.fetch = reply(404); assert.deepEqual(await ask("x", "foam"), { total: 0, reports: [] });
  globalThis.fetch = reply(429); await assert.rejects(ask("x", "foam"), /limiting requests/);
  globalThis.fetch = reply(500); await assert.rejects(ask("x", "foam"), /couldn't answer/);
});
