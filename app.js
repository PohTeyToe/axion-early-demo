import data from "./data.js";
import { ask, findWord, LIMIT, makers, windowStart } from "./check.js";

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width:960px)");
const DAY = 864e5, toDay = s => Math.round(Date.parse(s) / DAY), toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
const show = (s, o) => new Date(s).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
const nice = s => show(s, { month: "long", day: "numeric", year: "numeric" }), count = n => n.toLocaleString("en-US");
const calm = s => s.toLowerCase().replace(/(^|[.!?]\s+)([a-z])/g, m => m.toUpperCase()).replace(/\b(fda|cpap|bipap|fsn|icu)\b/g, c => c.toUpperCase());
const record = key => el("a", { href: `https://api.fda.gov/device/event.json?search=mdr_report_key:${key}`, textContent: "FDA data" });

const TODAY = toDay(data.fetched), THEN = toDay(data.archive), { reports } = data;
const rank = r => (r.group === "lead" ? 0 : 2) + (r.key === "9672716" ? 1 : 0);   // damaged foam first, the report of a death last
const four = reports.filter(r => r.group === "lead" || r.group === "filter").sort((a, b) => rank(a) - rank(b));
const rest = reports.filter(r => !four.includes(r)), leads = four.slice(0, 2);
const FILTER = "Here, “foam” means the air filter";

let step = "ask", now = TODAY, paused = false, run = 0, opener;

const slips = new Map(reports.map(r => [r, el("div", { className: "slip off", onclick: () => step === "four" && openCard(r, $("traybtn")) })]));
$("slips").append(...slips.values());
const months = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toISOString().slice(0, 7));
const monthName = m => show(m, { month: "short" }) + " ’" + m.slice(2, 4);
$("months").append(...months.map((m, i) => el("span", { textContent: i % 3 || i === 15 ? "" : monthName(m) })));

function place() {
  $("traylabel").textContent = step === "four" ? `No “foam” in 2023: ${rest.length}` : "Set aside"; $("normal").hidden = step === "ask" || step === "wind"; $("traybtn").hidden = step !== "four";
  const small = phone.matches, board = $("board"), W = board.clientWidth, spot = new Map();
  board.classList.toggle("chart", step === "proof"); board.classList.toggle("four", step === "four");
  $("cal").style.height = "";
  let w = small ? 16 : 30, h = small ? 13 : 24;
  if (step === "proof") { [w, h] = [11, 9]; board.style.height = `${small ? 430 : 404}px`; drawChart(spot, W, small ? 416 : 390); }
  else {
    $("chart").replaceChildren();
    if (small) { const cal = step === "four" ? $("notes").offsetHeight + 54 : 222; $("cal").style.height = `${cal}px`; board.style.height = `${cal + 12 + 148 + 14}px`; }
    else board.style.height = step === "four" ? `${Math.max(404, $("notes").offsetHeight + 74)}px` : "";
    const cal = $("cal"), tray = $("tray"), pitch = (cal.clientWidth - 24) / 16, tw = small ? 17 : 24, per = Math.floor((tray.clientWidth - 22) / (tw + 4)), height = {};
    [...$("months").children].forEach((s, i) => s.style.left = `${12 + pitch * (i + .5)}px`);
    const top = small ? 60 : $("traylabel").offsetTop + $("traylabel").offsetHeight + 12, room = tray.clientHeight - top - (small ? 8 : $("traybtn").offsetHeight + 24), row = Math.min(h + 6, (room - h) / Math.max(1, Math.ceil(rest.length / per) - 1));
    for (const r of reports) {
      const i = rest.indexOf(r);
      if (step === "four" && i >= 0) spot.set(r, [tray.offsetLeft + 12 + i % per * (tw + 4), tray.offsetTop + top + Math.floor(i / per) * row]);
      else if (step === "four") { const n = $("notes").children[four.indexOf(r)]; spot.set(r, [cal.offsetLeft + n.offsetLeft + n.offsetWidth - w - 8, cal.offsetTop + n.offsetTop - 5]); }
      else { const m = months.indexOf(r.received.slice(0, 7)), n = height[m] = (height[m] || 0) + 1; spot.set(r, [cal.offsetLeft + 12 + pitch * (m + .5) - w / 2, cal.offsetTop + cal.clientHeight - 32 - n * (h + (small ? 2 : 4))]); }
    }
  }
  $("slips").style.setProperty("--w", `${w}px`); $("slips").style.setProperty("--h", `${h}px`);
  for (const [r, s] of slips) {
    s.style.transform = `translate(${spot.get(r)[0]}px,${spot.get(r)[1]}px)`;
    const told = step === "four" || step === "proof";
    for (const [c, on] of Object.entries({ none: step === "four" && rest.includes(r), lead: told && r.group === "lead", filter: r.key === "11474719" && told || r.group === "filter" && step === "four", can: step === "four", top: four.includes(r) })) s.classList.toggle(c, on);
  }
  const day = toIso(now);
  $("day").textContent = show(day, { month: "short", day: "numeric" }); $("year").textContent = day.slice(0, 4);
  $("hour").style.transform = `rotate(${now * 5}deg)`; $("minute").style.transform = `rotate(${now * 60}deg)`;
}

// Every block of text sits at the day its report arrived and the number the FDA gave it.
function drawChart(spot, W, H) {
  const small = phone.matches, left = 14, right = W - 16, bottom = H - 34, low = 170e6, high = 345e6, start = toDay("2020-01-01"), end = toDay("2021-05-01");
  const x = r => left + (toDay(r.received) - start) / (end - start) * (right - left), y = n => bottom - (n - low) / (high - low) * (bottom - 62), line = y(data.line);
  for (const r of reports) spot.set(r, [x(r) - 5.5, y(r.first) - 4.5]);
  const late = reports.filter(r => r.foam !== r.first).map(r => `<rect class="late" ${r.foam < data.line ? 'style="fill:#7faec2"' : ""} x="${x(r) - 5}" y="${y(r.foam) - 4}" width="10" height="8" rx="1"/>`).join("");
  const tick = months.map((m, i) => i % (small ? 5 : 3) || i > 14 ? "" : `<text x="${left + (toDay(m + "-01") - start) / (end - start) * (right - left)}" y="${H - 12}">${monthName(m)}</text>`).join("");
  const names = leads.map((r, i) => { const px = x(r), py = y(r.first); return `<text class="strong" style="fill:#bd3a1a" x="${px + (i ? 6 : -4)}" y="${py + (i ? 25 : -13)}" text-anchor="${i ? "start" : "end"}">Lead ${i + 1}</text>`; }).join("")
    + four.filter(r => r.foam !== r.first).map(r => `<text x="${x(r) + 10}" y="${y(r.foam) + 5}">Air filter</text>`).join("");
  $("chart").innerHTML = `<svg role="img" aria-label="Chart of the FDA's text numbers. In 63 reports the foam text is numbered above the April 26, 2021 line. In four, including both leads, it is below."><text class="strong" x="${left}" y="28">Higher number: entered the public file later</text>
    <text x="${left}" y="${y(338.5e6) - 12}">Foam text in the other 63</text>${tick}<path class="axis" d="M${left} ${bottom + 8}H${right}"/><path class="rule" d="M${left} ${line}H${right}"/><text class="strong" x="${left}" y="${line - 9}">About April 26, 2021: Philips announces</text>${late}${names}
    <text x="${right}" y="${bottom - 4}" text-anchor="end">Each report's first text</text></svg>`;
}

function say(head, text, ...buttons) {
  $("card").hidden = true;            // a new step never leaves an old card open
  $("head").textContent = head; $("text").replaceChildren(...[text].flat());
  $("acts").replaceChildren(...buttons.map(([label, fn, cls = ""]) => el("button", { type: "button", textContent: label, onclick: fn, className: cls })));
}
const focusHead = () => $("head").focus({ preventScroll: true });
const light = part => { $("filter").classList.toggle("lit", part === "filter"); $("foam").classList.toggle("lit", part === "foam"); };

// Turns the clock. Pause holds it; a restart cancels it.
function turn(to, ms) {
  const id = ++run, from = now;
  if (still.matches) { now = to; return Promise.resolve(true); }
  $("pause").hidden = false;
  return new Promise(done => {
    let f = 0, last = performance.now();
    requestAnimationFrame(function tick(t) {
      if (id !== run) return done(false);
      if (!paused) f = Math.min(1, f + Math.min(50, t - last) / ms);
      last = t; now = Math.round(from + (to - from) * f); place();
      f < 1 ? requestAnimationFrame(tick) : done(true);
    });
  });
}
function setPaused(on) { paused = on; $("pause").textContent = on ? "Play" : "Pause"; document.body.classList.toggle("paused", on); }

async function decide(raise) {
  step = "wind"; $("clock").classList.toggle("ring", raise);
  $("drawer").textContent = `Turning back to ${nice(data.archive)}, the oldest copy of these FDA files we found.`;
  say(raise ? "You rang the bell. Now check it." : "You waited. Now check that.", "The FDA's site shows today's wording. What did these reports say before?"); place(); focusHead();
  if (!await turn(THEN, 3200)) return;
  $("pause").hidden = true; setPaused(false); step = "four";
  $("drawer").textContent = `${nice(data.archive)}: the FDA's own files, kept by the Internet Archive.`;
  $("callabel").textContent = "Said “foam” in 2023: 4";
  $("notes").replaceChildren(...four.map(r => el("button", { type: "button", className: `note ${r.group}`, onclick: e => openCard(r, e.currentTarget) },
    el("b", { textContent: r.group === "lead" ? "Damaged foam" : FILTER }), ...marked(calm(r.then)), el("small", { textContent: `Received ${nice(r.received)}` }))));
  const others = ` In the other ${rest.length} the word came later. ${data.batch} now say they were closed complaints, “reassessed as reportable foam degradation complaints”.`;
  if (raise) say("Of your 67 reports, only 4 said “foam” in 2023.", `That's the FDA's own file from January 2023. Two of the 4 mean the air filter. Two name damaged foam.${others}`, ["When was that written?", proof]);
  else say("You waited. Two of the 67 named damaged foam.", `In the FDA's January 2023 file only 4 said “foam”, and two of those mean the air filter.${others}`, ["When was that written?", proof]);
  place(); focusHead();
}

function proof() {
  step = "proof"; light("foam");
  $("drawer").textContent = "Each square is a block of text, placed by the day its report arrived.";
  say("Two 2020 service reports describe damaged foam.", [
    "Axion also says to read “field data”, and service is where both were noticed. Their text numbers sit among reports from September and November 2020, months before the announcement.",
    el("p", { textContent: `The earliest copy we can check is from ${nice(data.archive)}, and text can change under the same number. In the FDA's 2020 file, ${count(data.changed.changed)} of ${count(data.changed.blocks_2023)} blocks later did.` }),
    el("p", {}, el("b", { textContent: "Save each report the day it appears." }), " Then you can test an alert on what was really there.")],
    ["Try another maker", () => { document.querySelector(".try").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); $("form").maker.focus({ preventScroll: true }); }], ["Start over", restart, "alt"]);
  place(); focusHead();
}

function restart() {
  run++; step = "ask"; now = TODAY; setPaused(false); light(); $("pause").hidden = true; $("clock").classList.remove("ring");
  $("notes").replaceChildren(); $("callabel").textContent = opening.label; $("drawer").textContent = opening.drawer;
  say(opening.head, opening.text, ...choices); place(); focusHead();
}

function marked(line) {
  const hit = findWord(line, "foam"); if (!hit) return [`“${line}”`];
  const end = hit.index + (/^foam filter/i.test(line.slice(hit.index)) ? 11 : 4);
  return ["“" + line.slice(0, hit.index), el("mark", { textContent: line.slice(hit.index, end) }), line.slice(end) + "”"];
}

function openCard(r, from) {
  opener = from; light(r.group === "filter" ? "filter" : r.group === "lead" ? "foam" : "");
  const list = four.includes(r) ? four : rest, at = list.indexOf(r), dates = r.followups.map(nice);
  const today = { filter: ["The same text."], lead: ["The same text, plus a note calling it one of the “previously closed complaints that were reassessed as reportable foam degradation complaints”."],
    batch: ["Adds a note calling it one of the “previously closed complaints that were reassessed as reportable ", el("mark", { textContent: "foam" }), " degradation complaints”."] }[r.group] || ["Adds: ", ...marked(calm(r.added))];
  const next = el("button", { type: "button", className: "alt", textContent: "Next", onclick: () => { openCard(list[(at + 1) % list.length], opener); $("card").querySelector(".alt").focus({ preventScroll: true }); } });
  $("card").replaceChildren(el("p", { className: "small", id: "cardhead", textContent: `${at + 1} of ${list.length}. ${r.device}, received ${nice(r.received)}. ${r.group === "filter" ? `No recorded follow-up after ${dates.at(-1) || nice(r.received)}.` : `Follow-up received ${dates.join("; ")}.`}` }),
    ...(r.group === "filter" ? [el("h3", { textContent: FILTER + "." })] : []),
    el("div", { className: "two" }, el("div", {}, el("h3", { textContent: "In the January 2023 file" }), el("blockquote", {}, ...marked(calm(r.then)))), el("div", {}, el("h3", { textContent: "On the FDA's site today" }), el("p", {}, ...today))),
    ...(r.note ? [el("p", { textContent: r.note })] : []),
    el("div", { className: "acts" }, el("button", { type: "button", textContent: "Close", onclick: closeCard }), next, record(r.key)));
  $("card").hidden = false; $("card").scrollTop = 0; $("card").querySelector("button").focus({ preventScroll: true });
  if (phone.matches) $("card").scrollIntoView({ block: "start", behavior: still.matches ? "auto" : "smooth" });
}
function closeCard() {
  if ($("card").hidden) return;
  $("card").hidden = true; light(); if (opener?.isConnected) opener.focus({ preventScroll: true });
}

const opening = { head: $("head").textContent, text: $("text").textContent, label: $("callabel").textContent, drawer: $("drawer").textContent };
const choices = [["Raise the alarm", () => decide(true)], ["Keep watching", () => decide(false), "alt"]];
const plain = rest.find(r => r.group === "batch" && /service center/i.test(r.then));       // start with a routine service report
$("traybtn").onclick = e => openCard(plain, e.currentTarget);
$("pause").onclick = () => setPaused(!paused);
addEventListener("resize", place);
addEventListener("keydown", e => {
  if (e.key === "Escape") return closeCard();
  if (e.key !== "Tab" || $("card").hidden) return;       // keep Tab inside the open card
  const stops = [...$("card").querySelectorAll("a,button")], i = stops.indexOf(document.activeElement);
  e.preventDefault(); stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
});
say(opening.head, opening.text, ...choices); place(); document.fonts.ready.then(place);
[...slips.values()].forEach((s, i) => still.matches ? s.classList.remove("off") : setTimeout(() => s.classList.remove("off"), 200 + i * 25));

for (const [maker, word, key] of [["Respironics", "foam", "respironics_foam"], ["Respironics", "battery", "respironics_battery"], ["Smith & Nephew", "foam", "smith_nephew_foam"]]) {
  const c = data.compare[key], fill = el("i"); fill.style.clipPath = `inset(0 ${100 - 100 * c.then / c.total}% 0 0)`;
  $("compare").append(el("button", { type: "button", className: "row", onclick: () => {
    const f = $("form"); f.maker.value = maker; f.word.value = word; f.date.value = data.cutoff; f.requestSubmit(); f.scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
  } }, el("u", { textContent: `${maker}, “${word}”` }), el("span", { className: "bar" }, fill, el("b", { textContent: `${count(c.then)} of ${count(c.total)}` }))));
}

const form = $("form"), out = $("result"), btn = form.querySelector("button"); let typing, asked = 0, stop;
form.oninput = () => { asked++; stop?.abort(); btn.disabled = false; out.replaceChildren(); };   // an old answer never sits under new input
form.maker.oninput = () => {
  clearTimeout(typing); const p = form.maker.value.trim().split(/\s/)[0];
  if (/^[a-z0-9]{3,}$/i.test(p)) typing = setTimeout(async () => { try { $("makers").replaceChildren(...(await makers(p.toLowerCase())).map(value => el("option", { value }))); } catch { /* suggestions are optional */ } }, 400);
};
form.onsubmit = async e => {
  e.preventDefault();
  const maker = form.maker.value.trim(), word = form.word.value.trim(), date = form.date.value, id = ++asked;
  stop?.abort(); stop = new AbortController(); btn.disabled = true; out.textContent = "Asking the FDA…";
  try {
    const { total, reports } = await ask(maker, word, date, stop.signal);
    if (id !== asked) return;
    const had = reports.filter(r => r.there), span = `received ${nice(windowStart(date))} to ${nice(date)}`;
    if (!reports.length) return out.replaceChildren(el("p", { textContent: `No reports for “${maker}” mention “${word}”, ${span}. Try a shorter maker name.` }));
    const bit = r => el("p", {}, `…${r.text.slice(Math.max(0, r.at - 90), r.at).toLowerCase()}`, el("mark", { textContent: r.text.slice(r.at, r.at + word.length).toLowerCase() }), `${r.text.slice(r.at + word.length, r.at + word.length + 100).toLowerCase()}… `, record(r.key));
    out.replaceChildren(el("h3", { textContent: `About ${count(had.length)} of ${count(reports.length)} already said “${word}” on ${nice(date)}.` }),
      el("p", { textContent: `Reports ${span}.${total > LIMIT ? ` The FDA has ${count(total)}. This checked the first ${LIMIT}.` : ""}${had.length < reports.length ? " In the rest, the word seems to have come later." : ""}` }),
      el("div", { className: "mini", ariaHidden: "true" }, ...reports.map(r => el("i", { className: r.there ? "there" : "" }))),
      ...(had.length ? [el("p", { textContent: "Now read them. A match isn't a warning yet." }), ...had.slice(0, 3).map(bit)] : []));
  } catch (err) {
    if (id !== asked) return;
    out.textContent = err.name === "TimeoutError" ? "The FDA's service took too long. Try again." : err instanceof TypeError ? "Couldn't reach the FDA's service. Check your connection and try again." : err.message;
  } finally { if (id === asked) btn.disabled = false; }
};
