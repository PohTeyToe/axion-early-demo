import data from "./data.js";
import { ask, findWord, LIMIT, makers } from "./check.js";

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

let step = "ask", now = TODAY, added = rest.length, paused = false, run = 0, opener;

const slips = new Map(reports.map(r => [r, el("div", { className: "slip", onclick: () => step === "four" && openCard(r, $("traybtn")) })]));
$("slips").append(...slips.values());
const months = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toISOString().slice(0, 7));
const monthName = m => show(m, { month: "short" }) + " ’" + m.slice(2, 4);
$("months").append(...months.map((m, i) => el("span", { textContent: i === 15 ? "received" : i % 3 ? "" : monthName(m) })));

function place() {
  $("traylabel").textContent = `No “foam” in 2023: ${rest.length}`; $("normal").hidden = step === "ask"; $("traybtn").hidden = step !== "four";
  const small = phone.matches, board = $("board"), W = board.clientWidth, spot = new Map();
  board.classList.toggle("chart", step === "proof"); board.classList.toggle("four", step === "four"); board.classList.toggle("empty", step === "ask"); board.classList.toggle("before", step === "ask" && !added); $("filtertag").style.display = step === "ask" ? "none" : "";
  $("cal").style.height = "";
  let w = small ? 16 : 30, h = small ? step === "ask" ? 12 : 13 : 24;
  if (step === "proof") { [w, h] = [11, 9]; if (small) board.style.height = "430px"; else board.style.height = ""; drawChart(spot, W, board.clientHeight - 14); }
  else {
    $("chart").replaceChildren();
    if (small) { const four = step === "four", cal = four ? $("notes").offsetHeight + 54 : 196; $("cal").style.height = `${cal}px`; board.style.height = `${cal + 14 + (four ? 160 : 0)}px`; }
    else board.style.height = step === "four" ? `${$("notes").offsetHeight + 74}px` : "";
    const cal = $("cal"), tray = $("tray"), pitch = (cal.clientWidth - 24) / 16, tw = small ? 17 : 24, per = Math.floor((tray.clientWidth - 22) / (tw + 4)), height = {};
    if (step !== "four") { w = Math.min(w, pitch - 3); if (!small) h = Math.min(h, (cal.clientHeight - 78) / 9 - 4); }   // nine reports in the tallest month, under the key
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
    for (const [c, on] of Object.entries({ none: step === "four" && rest.includes(r) || step === "ask" && rest.includes(r) && rest.indexOf(r) < added, had: step === "ask" && four.includes(r), lead: told && r.group === "lead", filter: r.key === "11474719" && told || r.group === "filter" && step === "four", can: step === "four", top: four.includes(r) })) s.classList.toggle(c, on);
  }
  const day = toIso(now);
  $("day").textContent = show(day, { month: "short", day: "numeric" }); $("year").textContent = day.slice(0, 4);
  $("hour").style.transform = `rotate(${now * 5}deg)`; $("minute").style.transform = `rotate(${now * 60}deg)`;
}

// Every piece of text sits at the day its report arrived and the number the FDA gave it.
function drawChart(spot, W, H) {
  const small = phone.matches, left = 14, right = W - 16, bottom = H - 34, low = 170e6, high = 345e6, start = toDay("2020-01-01"), end = toDay("2021-05-01");
  const x = r => left + (toDay(r.received) - start) / (end - start) * (right - left), y = n => bottom - (n - low) / (high - low) * (bottom - 62), line = y(data.line);
  for (const r of reports) spot.set(r, [x(r) - 5.5, y(r.first) - 4.5]);
  const late = reports.filter(r => r.foam !== r.first).map(r => `<rect class="late" ${r.foam < data.line ? 'style="fill:#7faec2"' : ""} x="${x(r) - 5}" y="${y(r.foam) - 4}" width="10" height="8" rx="1"/>`).join("");
  const tick = months.map((m, i) => i % (small ? 5 : 3) || i > 14 ? "" : `<text x="${left + (toDay(m + "-01") - start) / (end - start) * (right - left)}" y="${H - 12}">${monthName(m)}</text>`).join("");
  const names = leads.map((r, i) => { const px = x(r), py = y(r.first); return `<text class="strong" style="fill:#bd3a1a" x="${px + (i ? 6 : -4)}" y="${py + (i ? 25 : -13)}" text-anchor="${i ? "start" : "end"}">Lead ${i + 1}</text>`; }).join("")
    + four.filter(r => r.foam !== r.first).map(r => `<text x="${x(r) + 10}" y="${y(r.foam) + 5}">Air filter</text>`).join("");
  $("chart").innerHTML = `<svg role="img" aria-label="Chart of when text entered the FDA's public file. In 63 reports the foam text came in well after Philips announced the risk on April 26, 2021. In four, including both leads, it is among reports from before."><text class="strong" x="${left}" y="28">Higher: entered the FDA's public file later</text>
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

// Runs one motion: draw gets 0 to 1. Pause holds it, and the next step or a restart cancels it.
function play(ms, draw) {
  const id = ++run; let f = 0, last = performance.now();
  if (still.matches) { draw(1); return Promise.resolve(true); }
  draw(0);
  return new Promise(done => requestAnimationFrame(function tick(t) {
    if (id !== run) return done(false);
    if (!paused) f = Math.min(1, f + Math.min(50, Math.max(0, t - last)) / ms);
    last = t; draw(f); place();
    f < 1 ? requestAnimationFrame(tick) : done(true);
  }));
}
const part = (f, a, b) => Math.min(1, Math.max(0, (f - a) / (b - a)));

// The FDA's January 2023 text, then the clock runs to today, then the word shows up in the other 63.
// They change together after the clock stops, because the record doesn't say when each one did.
async function open() {
  $("pause").hidden = still.matches;
  if (await play(4400, f => { now = Math.round(THEN + (TODAY - THEN) * part(f, .2, .72)); added = Math.round(rest.length * part(f, .76, 1)); })) $("pause").hidden = true;
}
function setPaused(on) { paused = on; $("pause").textContent = on ? "Play" : "Pause"; document.body.classList.toggle("paused", on); }

function decide(raise) {
  const from = now;
  setPaused(false); $("pause").hidden = true; step = "four"; $("clock").classList.toggle("ring", raise);
  play(900, f => { now = Math.round(from + (THEN - from) * f); });      // back to the text these four are quoted from
  $("drawer").textContent = `${nice(data.archive)}: the FDA's own files, kept by the Internet Archive. ${data.older} reports from before 2020 aren't shown.`;
  $("callabel").textContent = "Said “foam” in 2023: 4";
  $("notes").replaceChildren(...four.map(r => el("button", { type: "button", className: `note ${r.group}`, onclick: e => openCard(r, e.currentTarget) },
    el("b", { textContent: r.group === "lead" ? "Damaged foam" : FILTER }), ...marked(calm(r.then)), el("small", { textContent: `Received ${nice(r.received)}` }))));
  say(raise ? "You raised the alarm. Two of the 4 name damaged foam." : "You waited. Two of the 4 name damaged foam.",
    `The other two mean the air filter. In the remaining ${rest.length} the word came after January 2023. ${data.batch} now say they were closed complaints, “reassessed as reportable foam degradation complaints”.`, ["When was that written?", proof]);
  place(); focusHead();
}

function proof() {
  step = "proof"; light("foam");
  $("drawer").textContent = "Each square is a piece of text, placed by the day its report arrived.";
  say("Two 2020 service reports describe damaged foam.", [
    `Axion also says to read “field data”. Both findings came from there: a service center found damaged foam in two machines. The FDA received the reports in September and November 2020, and the foam line is in each one's first text.`,
    el("p", {}, `The oldest copy we can check is from ${nice(data.archive)}, so we can't be sure they said it in 2020. `, el("b", { textContent: "Save each report the day it appears, and you can." })),
    el("details", {}, el("summary", { textContent: "Evidence" }),
      el("p", { textContent: "The FDA numbers text as it enters the public file. Both foam lines are numbered among reports from those two months. The later notes sit far higher on the chart." }),
      el("p", { textContent: `Text can still change under its number. In the FDA's 2020 file, ${count(data.changed.changed)} of ${count(data.changed.blocks_2023)} entries did after January 2023. None gained the word “foam”.` }))],
    ["Try another maker", () => { document.querySelector(".try").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); $("form").maker.focus({ preventScroll: true }); }], ["Start over", restart, "alt"]);
  place(); focusHead();
}

function restart() {
  run++; step = "ask"; now = TODAY; added = rest.length; setPaused(false); light(); $("pause").hidden = true; $("clock").classList.remove("ring");
  $("notes").replaceChildren(); $("drawer").textContent = opening.drawer;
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

const opening = { head: $("head").textContent, text: $("text").textContent, drawer: $("drawer").textContent };
const choices = [["Raise the alarm", () => decide(true)], ["Keep watching", () => decide(false), "alt"]];
const routine = rest.find(r => r.group === "batch" && /service center/i.test(r.then));       // start with a routine service report
$("traybtn").onclick = e => openCard(routine, e.currentTarget);
$("pause").onclick = () => setPaused(!paused);
addEventListener("resize", place);
addEventListener("keydown", e => {
  if (e.key === "Escape") return closeCard();
  if (e.key !== "Tab" || $("card").hidden) return;       // keep Tab inside the open card
  const stops = [...$("card").querySelectorAll("a,button")], i = stops.indexOf(document.activeElement);
  e.preventDefault(); stops[(i + (e.shiftKey ? -1 : 1) + stops.length) % stops.length].focus();
});
say(opening.head, opening.text, ...choices); open(); place(); document.fonts.ready.then(place);

// One bar for every answer: first text, later text, can't tell.
const PLACES = [["first", "In the first text"], ["later", "Only in later text"], ["unsure", "Can't tell"]];
const bar = (c, label) => el("span", { className: "bar" }, ...PLACES.map(([k]) => el("i", { className: k, style: `flex:${c[k]}` })), ...(label ? [el("b", { textContent: label })] : []));
const legend = c => el("ul", { className: "legend" }, ...PLACES.map(([k, name]) => el("li", { className: k, textContent: c ? `${name}: ${count(c[k])}` : name })));
$("compare").append(legend());
for (const { maker, word, ...c } of data.compare) $("compare").append(el("button", { type: "button", className: "row", onclick: () => {
  form.maker.value = maker; form.word.value = word; form.requestSubmit(); form.scrollIntoView({ behavior: still.matches ? "auto" : "smooth" });
} }, el("u", { textContent: `${maker}, “${word}”` }), bar(c, `${count(c.first)} of ${count(c.total)}`)));

// The sentence from its start through the word. The rest of a long one is behind a button, never the part in front.
function quote(r, word) {
  const text = calm(r.text), end = r.at + word.length, stop = text.length <= 320 ? text.length : text.indexOf(" ", Math.max(280, end + 60));
  const tail = el("span", { textContent: stop < 0 ? text.slice(end) : text.slice(end, stop) }), p = el("p", { className: "quote" }, "“" + text.slice(0, r.at), el("mark", { textContent: text.slice(r.at, end) }), tail);
  if (stop > 0 && stop < text.length) { const more = el("button", { type: "button", className: "plain", textContent: "Show the whole sentence", onclick: () => { tail.textContent = text.slice(end) + "”"; more.remove(); } }); tail.append("… "); p.append(more, " "); }
  else tail.append("”");
  p.append(" ", record(r.key)); return p;
}

const form = $("form"), out = $("result"), btn = form.querySelector("button"); let typing, asked = 0, stop;
form.oninput = () => { asked++; stop?.abort(); btn.disabled = false; out.replaceChildren(); };   // an old answer never sits under new input
form.maker.oninput = () => {
  clearTimeout(typing); const p = form.maker.value.trim().split(/\s/)[0];
  if (/^[a-z0-9]{3,}$/i.test(p)) typing = setTimeout(async () => { try { $("makers").replaceChildren(...(await makers(p.toLowerCase())).map(value => el("option", { value }))); } catch { /* suggestions are optional */ } }, 400);
};
form.onsubmit = async e => {
  e.preventDefault();
  const maker = form.maker.value.trim(), word = form.word.value.trim(), id = ++asked;
  stop?.abort(); stop = new AbortController(); btn.disabled = true; out.textContent = "Asking the FDA…";
  try {
    const { total, reports } = await ask(maker, word, stop.signal);
    if (id !== asked) return;
    if (!reports.length) return out.replaceChildren(el("p", { textContent: `No reports for “${maker}” mention “${word}” in this window. Try a shorter maker name.` }));
    const at = k => reports.filter(r => r.place === k), c = Object.fromEntries(PLACES.map(([k]) => [k, at(k).length]));
    const quotes = PLACES.slice(0, 2).flatMap(([k, name]) => {               // two different sentences from each
      const some = [...new Map(at(k).map(r => [r.text.toLowerCase().replace(/[^a-z0-9]+/g, " "), r])).values()].slice(0, 2);
      return some.length ? [el("h4", { textContent: name }), ...some.map(r => quote(r, word))] : [];
    });
    out.replaceChildren(el("h3", { textContent: `“${word}” is in the first text of ${count(c.first)} of ${count(reports.length)} reports.` }), bar(c), legend(c),
      ...(total > LIMIT ? [el("p", { textContent: `The FDA has ${count(total)}. This read the first ${count(LIMIT)} it received.` })] : []),
      ...(c.unsure ? [el("p", { className: "small", textContent: "Can't tell: the record doesn't show whether the text with this word came first." })] : []), ...quotes);
  } catch (err) {
    if (id !== asked) return;
    out.textContent = err.name === "TimeoutError" ? "The FDA's service took too long. Try again." : err instanceof TypeError ? "Couldn't reach the FDA's service. Check your connection and try again." : err.message;
  } finally { if (id === asked) btn.disabled = false; }
};
