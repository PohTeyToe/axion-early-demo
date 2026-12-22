import data from "./data.js";
import { ask, isLater, LIMIT, makers, plainName, windowStart } from "./check.js";

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width:860px)");
const DAY = 864e5, toDay = s => Math.round(Date.parse(s) / DAY), toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
const show = (s, o) => new Date(s).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
const nice = s => show(s, { month: "long", day: "numeric", year: "numeric" });
const calm = s => s.toLowerCase().replace(/^./, c => c.toUpperCase()).replace(/\b(fda|cpap|bipap|fsn)\b/g, c => c.toUpperCase());
const fdaRecord = key => el("a", { className: "small", href: `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfmaude/detail.cfm?mdrfoi__id=${key}`, textContent: "Read the FDA record" });

const reports = data.reports, START = toDay(data.cutoff), TODAY = toDay(data.fetched), RECALL = toDay(data.recall);
const inGroup = g => reports.filter(r => r.group === g);
// The filter report about a serious event opens second, never first.
const filters = inGroup("filter").sort((a, b) => !!a.note - !!b.note), leads = inGroup("lead");
const GROUPS = [["batch", "say they were closed complaints, “reassessed as reportable foam degradation complaints”"], ["lead", "leads: foam damage is in the event itself"], ["other", "others: foam mentioned, date unknown"], ["filter", "about the air filter"]]
  .map(([id, label]) => ({ id, label, count: inGroup(id).length }));

let step, now, choice, paused = false, seen = new Set(), run = 0, opener;

const slips = new Map(reports.map(r => [r, el("button", { className: "slip off", type: "button", onclick: e => openCard(r, e.currentTarget) })]));
$("slips").append(...slips.values());
const months = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toISOString().slice(0, 7));
$("months").append(...months.map((m, i) => el("span", { textContent: i % 3 || i === 15 ? "" : show(m, { month: "short" }) + " ’" + m.slice(2, 4) })));
$("burst").append(`May 25 and 26, 2021: ${data.burst} more foam reports`, el("div", {}, ...Array.from({ length: data.burst }, (_, i) => { const t = el("i"); t.style.setProperty("--i", i); return t; })));

const openable = r => step === "two" ? r.group === "filter" : step === "sorted" || step === "end";

function place() {
  const small = phone.matches, sorted = step === "sorted" || step === "end", W = $("board").clientWidth;
  $("board").classList.toggle("sorted", sorted);
  const cal = $("cal"), tray = $("tray"), pitch = (cal.clientWidth - 24) / 16;
  const w = small ? (sorted ? 24 : 16) : 30, h = small ? (sorted ? 24 : 14) : 24;
  $("slips").style.setProperty("--w", `${w}px`); $("slips").style.setProperty("--h", `${h}px`);
  [...$("months").children].forEach((s, i) => s.style.left = `${12 + pitch * (i + .5)}px`);
  const spot = new Map(); let moved = 0;
  $("board").style.height = "";
  if (sorted) {                          // one column on a phone, two otherwise; tiles start under each measured label
    const gap = small ? 26 : 30, mid = small ? 12 : W * .57, top = small ? 10 : 20, next = { left: top, right: top };
    $("labels").replaceChildren();
    for (const g of GROUPS) {
      const side = small || g.id === "batch" ? "left" : "right", x = side === "right" ? mid : small ? 12 : 22;
      const wide = (small || side === "right" ? W : mid) - x - (side === "left" && !small ? 46 : 12), y = next[side], per = Math.floor((wide + 5) / (w + 5));
      const label = el("p", {}, el("b", { textContent: g.count }), g.label); label.style.cssText = `left:${x}px;top:${y}px;width:${wide}px`; $("labels").append(label);
      const start = y + label.offsetHeight + 10; let end = start;
      inGroup(g.id).forEach((r, i) => { const ty = start + Math.floor(i / per) * (h + 5); end = ty + h; spot.set(r, [x + i % per * (w + 5), ty]); });
      next[side] = end + gap;
    }
    $("board").style.height = `${Math.max(small ? 0 : 404, next.left + 14, next.right + 14)}px`;
  } else {
    $("labels").replaceChildren();
    const height = {}, tw = small ? 16 : 24, per = Math.floor((tray.clientWidth - 20) / (tw + 4));
    const late = reports.filter(r => isLater(r.followups, toIso(now))).length, top = small ? 38 : 46;
    const row = Math.min(h + (small ? 4 : 6), (tray.clientHeight - top - h - 8) / Math.max(1, Math.ceil(late / per) - 1));
    for (const r of reports) {
      if (step !== "ask" && isLater(r.followups, toIso(now))) { spot.set(r, [tray.offsetLeft + 12 + moved % per * (tw + 4), tray.offsetTop + top + Math.floor(moved / per) * row]); moved++; continue; }
      const m = months.indexOf(r.received.slice(0, 7)), n = height[m] = (height[m] || 0) + 1;
      spot.set(r, [cal.offsetLeft + 12 + pitch * (m + .5) - w / 2, cal.offsetTop + cal.clientHeight - 32 - n * (h + (small ? 2 : 4))]);
    }
  }
  const firstOf = new Set();
  for (const [r, s] of slips) {
    const can = openable(r), late = step !== "ask" && (sorted ? r.group !== "filter" : isLater(r.followups, toIso(now)));
    const hot = can && (step === "two" || r.group === "lead");
    s.style.transform = `translate(${spot.get(r)[0]}px,${spot.get(r)[1]}px)`;
    for (const [c, on] of Object.entries({ later: late, can, open: hot, seen: seen.has(r), filter: r.group === "filter" && step !== "ask" && step !== "wind" && (sorted || seen.has(r)) })) s.classList.toggle(c, on);
    s.tabIndex = can && !firstOf.has(r.group) ? 0 : -1; if (can) firstOf.add(r.group);
    s.toggleAttribute("inert", !can);
    s.ariaLabel = can ? `Report received ${nice(r.received)}, ${r.device}` : "";
  }
  $("traylabel").textContent = moved ? `Added to later: ${moved}` : "Added to later";
  clock(); if (step !== "ask") $("out").textContent = `${nice(toIso(now))}: ${reports.length - (sorted ? reports.filter(r => isLater(r.followups, toIso(now))).length : moved)} of ${reports.length} unchanged since`;
}

function clock() {
  const s = toIso(now);
  $("day").textContent = show(s, { month: "short", day: "numeric" }); $("year").textContent = s.slice(0, 4);
  $("hour").style.transform = `rotate(${now * 5}deg)`; $("minute").style.transform = `rotate(${now * 60}deg)`; $("date").value = now;
}

function say(head, text, ...buttons) {
  $("head").textContent = head; $("text").replaceChildren(...[text].flat());
  $("acts").replaceChildren(...buttons.map(([label, fn, cls = ""]) => el("button", { type: "button", textContent: label, onclick: fn, className: cls })));
}
const focusHead = () => $("head").focus({ preventScroll: true });
const light = part => { $("filter").classList.toggle("lit", part === "filter"); $("foam").classList.toggle("lit", part === "foam"); };

// Turns the clock to a day. Pause holds it; a newer turn or a restart cancels it.
function turn(to, ms, each) {
  const id = ++run, from = now;
  $("wind").hidden = false; $("date").disabled = true; $("pause").hidden = still.matches;
  const step1 = f => { now = Math.round(from + (to - from) * f); each?.(now); place(); };
  if (still.matches) { step1(1); return Promise.resolve(true); }
  return new Promise(done => {
    let f = 0, last = performance.now();
    requestAnimationFrame(function tick(t) {
      if (id !== run) return done(false);
      if (!paused) f = Math.min(1, f + Math.min(50, t - last) / ms);
      last = t; step1(f);
      f < 1 ? requestAnimationFrame(tick) : done(true);
    });
  });
}
function rest() { $("pause").hidden = true; $("date").disabled = false; setPaused(false); }
function setPaused(on) { paused = on; $("pause").textContent = on ? "Play" : "Pause"; document.body.classList.toggle("paused", on); }

async function decide(raise) {
  choice = raise ? "raise" : "wait"; step = "wind";
  $("clock").classList.toggle("ring", raise);
  say(raise ? "You rang the bell. Now test it." : "You waited. Now test that.", `The clock turns to ${nice(data.cutoff)}, the day before Philips announced the foam risk.`); focusHead();
  if (!await turn(START, 5200)) return;
  if (raise) return twoLeft("You rang on 67. Two are unchanged since.");
  await waiting();
}

async function waiting() {
  step = "wind"; light(); say("You waited. What came next?", `April 26, 2021: Philips announces the foam risk.`); focusHead();
  if (!await turn(RECALL, 4600, d => {
    if (d >= toDay("2021-05-25") && $("burst").hidden) { $("burst").hidden = false; $("text").textContent = `May 25 and 26: ${data.burst} more foam reports reach the FDA.`; }
  })) return;
  twoLeft(`You waited. ${data.burst} more came after the announcement.`);
}

function twoLeft(head) {
  step = "two"; rest(); place();
  const raised = choice === "raise";
  say(head, raised ? "The other 65 got follow-ups after the recall. The FDA shows only today's wording, so you can't tell what they said that day. Open the two." :
    [el("a", { href: "https://www.philips.com/about/news-and-insights/results-press-release/philips-first-quarter-results-2021", textContent: "Philips spoke first" }), `. All ${data.burst} got later follow-ups, and so did 65 of your 67. The FDA shows only today's wording. Open the two left as they were.`],
    ...filters.map((r, i) => [i ? "Open the second" : "Open the first", e => openCard(r, e.currentTarget), i ? "alt" : ""])); focusHead();
}

function sortTray() {
  step = "sorted"; $("wind").hidden = true; $("burst").hidden = true; light(); place();
  say("55 say they were closed complaints, reassessed for foam.", "Their notes call it “a retrospective remediation review”. Two in that same batch also describe foam damage in the event itself. Open those, or any other.",
    ...leads.map((r, i) => [`Open lead ${i + 1}`, e => openCard(r, e.currentTarget), i ? "alt" : ""])); focusHead();
}

function finish() {
  step = "end"; place();
  const odd = reports.find(r => r.key === "11344896"), link = el("button", { type: "button", className: "link", textContent: "one about a circuit board", onclick: e => openCard(odd, e.currentTarget) });
  say("67 matches, two leads, and no proof they were early.", [
    "Both were noticed during service: the “field data” Axion also says to read. Their notes say “previously reported”, but so does ", link, ".",
    el("p", {}, el("b", { textContent: "Save each report the day it appears. " }), "Then a “Failure Simulation” like Axion's runs on what was there, not on hindsight.")],
    ["Try another maker", () => { document.querySelector(".try").scrollIntoView({ behavior: "smooth" }); $("form").maker.focus({ preventScroll: true }); }],
    choice === "raise" ? ["What if I'd waited?", () => { choice = "wait"; seen.clear(); now = START; step = "two"; place(); waiting(); }, "alt"] : ["Start over", restart, "alt"]); focusHead();
}

function marked(line) {
  const at = line.toLowerCase().indexOf("foam"), end = /^foam filter/i.test(line.slice(at)) ? at + 11 : at + 4;
  return ["“" + line.slice(0, at), el("mark", { textContent: line.slice(at, end) }), line.slice(end) + "”"];
}

function openCard(r, from) {
  if (!openable(r)) return;
  seen.add(r); opener = from; light(r.group === "filter" ? "filter" : "foam");
  const dates = r.followups.map(nice), why = {
    batch: "Its notes call it one of the “previously closed complaints that were reassessed as reportable foam degradation complaints”. The event description doesn't mention foam.",
    lead: "Seen at the maker's service center. Another note says this was “previously reported”. The record can't show the first version.",
    other: "Nothing dates this wording.", filter: "That's the air filter, not the foam that was recalled." }[r.group];
  $("card").replaceChildren(el("p", { className: "small", id: "cardhead", textContent: `${r.device}, received ${nice(r.received)}. ${dates.length ? (dates.length > 1 ? "Follow-ups: " : "Follow-up: ") + dates.join("; ") : "No follow-ups"}.` }),
    ...r.lines.map(l => el("blockquote", {}, ...marked(calm(l)))), el("p", { textContent: why }), ...(r.note ? [el("p", { textContent: r.note })] : []),
    el("div", { className: "acts" }, el("button", { type: "button", textContent: "Close", onclick: closeCard }), fdaRecord(r.key)));
  $("card").hidden = false; $("card").scrollTop = 0; $("card").querySelector("button").focus({ preventScroll: true });
  if (phone.matches) $("card").scrollIntoView({ block: "nearest", behavior: still.matches ? "auto" : "smooth" });
  place();
}

function closeCard() {
  if ($("card").hidden) return;
  $("card").hidden = true;
  const all = list => list.every(r => seen.has(r));
  if (step === "two" && all(filters)) { say("Both are about the air filter.", "Not the foam that was recalled. So a date check alone leaves nothing. What's in the tray?", ["Sort the tray", sortTray]); focusHead(); }
  else if (step === "sorted" && all(leads)) finish();
  else if (opener?.isConnected) opener.focus({ preventScroll: true });
  place();
}

function restart() {
  run++; step = "ask"; now = TODAY; choice = null; seen.clear(); rest(); $("wind").hidden = true; $("burst").hidden = true; $("clock").classList.remove("ring"); light();
  say(...opening); place(); focusHead();
}
const opening = [$("head").textContent, $("text").textContent, ["Raise the alarm", () => decide(true)], ["Keep watching", () => decide(false), "alt"]];

Object.assign($("date"), { min: START, max: TODAY, step: 1, oninput: e => { now = +e.target.value; $("burst").hidden = true; place(); } });
$("pause").onclick = () => setPaused(!paused);
addEventListener("resize", place);
addEventListener("keydown", e => {
  if (e.key === "Escape") return closeCard();
  if (e.key === "Tab" && !$("card").hidden) {            // keep Tab inside the open card
    const stops = [...$("card").querySelectorAll("a,button")], i = stops.indexOf(document.activeElement);
    e.preventDefault(); return stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
  }
  const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key], r = move && [...slips].find(([, s]) => s === document.activeElement)?.[0];
  if (r) { const g = inGroup(r.group); e.preventDefault(); slips.get(g[(g.indexOf(r) + move + g.length) % g.length]).focus(); }
});
step = "ask"; now = TODAY; say(...opening); place(); document.fonts.ready.then(place);
[...slips.values()].forEach((s, i) => still.matches ? s.classList.remove("off") : setTimeout(() => s.classList.remove("off"), 200 + i * 25));

const bars = [["Respironics, “foam”", "respironics_foam"], ["Respironics, “battery”", "respironics_battery"], ["Smith & Nephew, “foam”", "smith_nephew_foam"]].map(([name, key]) => {
  const c = data.compare[key], fill = el("i"), text = el("b");
  $("compare").append(el("div", { className: "row" }, el("span", { textContent: name }), el("div", { className: "bar" }, fill, text)));
  return date => { const n = c.last.filter(d => d > date).length; fill.style.clipPath = `inset(0 ${100 - 100 * n / c.total}% 0 0)`; text.textContent = `${n.toLocaleString("en-US")} of ${c.total.toLocaleString("en-US")}`; };
});
const compare = () => { const d = toIso(+$("asof").value); bars.forEach(b => b(d)); $("asoflabel").textContent = `Follow-up after ${nice(d)}`; };
Object.assign($("asof"), { min: START, max: toDay("2023-12-31"), step: 1, value: START, oninput: compare }); compare();

const form = $("form"); let typing; form.date.max = new Date().toISOString().slice(0, 10);
form.maker.oninput = () => {
  clearTimeout(typing); const p = form.maker.value.trim().split(/\s/)[0];
  if (/^[a-z0-9]{3,}$/i.test(p)) typing = setTimeout(async () => { try { $("makers").replaceChildren(...(await makers(p.toLowerCase())).map(value => el("option", { value }))); } catch { /* suggestions are optional */ } }, 400);
};
form.onsubmit = async e => {
  e.preventDefault();
  const maker = plainName(form.maker.value), word = form.word.value.trim(), date = form.date.value, out = $("result"), btn = form.querySelector("button");
  btn.disabled = true; out.textContent = "Asking the FDA…";
  try {
    const { total, reports } = await ask(maker, word, date), kept = reports.filter(r => !r.later);
    const span = `received ${nice(windowStart(date))} to ${nice(date)}`;
    if (!total) return out.replaceChildren(el("p", { textContent: `No reports for “${maker}” mention “${word}”, ${span}. Try a shorter maker name.` }));
    const bit = r => { const t = r.text, at = t.toLowerCase().indexOf(word.toLowerCase()), end = at + word.length;
      return el("p", {}, `…${t.slice(Math.max(0, at - 90), at).toLowerCase()}`, el("mark", { textContent: t.slice(at, end).toLowerCase() }), `${t.slice(end, end + 100).toLowerCase()}… `, fdaRecord(r.key)); };
    out.replaceChildren(el("h3", { textContent: `${kept.length} of ${reports.length} ${kept.length === 1 ? "is" : "are"} unchanged since.` }),
      el("p", { textContent: `Reports ${span}. ${reports.filter(r => r.inEvent).length} use “${word}” in the event itself.${total > LIMIT ? ` The FDA has ${total.toLocaleString("en-US")}. This checked the first ${LIMIT}.` : ""}` }),
      el("div", { className: "mini", ariaHidden: "true" }, ...reports.map(r => el("i", { className: r.later ? "later" : "" }))),
      el("p", { textContent: kept.length ? "Now read them. A match isn't a warning yet." : "Today's wording can't show what any of them said that day." }), ...kept.filter(r => r.text).slice(0, 3).map(bit));
  } catch (err) { out.textContent = err.name === "TimeoutError" ? "The FDA's service took too long. Try again." : err instanceof TypeError ? "Couldn't reach the FDA's service. Check your connection and try again." : err.message; }
  finally { btn.disabled = false; }
};
