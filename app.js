import data from "./data.js";
import { ask, LIMIT, makers } from "./check.js";

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia("(prefers-reduced-motion: reduce)"), phone = matchMedia("(max-width:960px)");
const show = (s, o) => new Date(s).toLocaleDateString("en-US", { timeZone: "UTC", ...o });
const nice = s => show(s, { month: "long", day: "numeric", year: "numeric" }), count = n => n.toLocaleString("en-US");
const calm = s => s.toLowerCase().replace(/(^|[.!?…]\s+)([a-z])/g, m => m.toUpperCase()).replace(/\b(fda|cpap|bipap|fsn|icu|lcd|mdr|[bh]\d)\b/g, c => c.toUpperCase());
const record = key => el("a", { href: `https://api.fda.gov/device/event.json?search=mdr_report_key:${key}`, textContent: "FDA data" });

const { reports } = data;
const rank = r => (r.group === "lead" ? 0 : 2) + (r.key === "9672716" ? 1 : 0);   // damaged foam first, the report of a death last
const four = reports.filter(r => r.group === "lead" || r.group === "filter").sort((a, b) => rank(a) - rank(b));
const rest = reports.filter(r => !four.includes(r));
const FILTER = "Here, “foam” means the air filter";

// today: which of the two copies is shown. Count, tiles, switch and clock date all follow it. at: the clock hands, 0 at January 2023, 1 at today.
let step = "ask", today = true, at = 1, paused = false, run = 0, opener;

const slips = new Map(reports.map(r => [r, el("div", { className: "slip", onclick: () => step === "four" && openCard(r, $("traybtn")) })]));
$("slips").append(...slips.values());
const months = Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toISOString().slice(0, 7));
const monthName = m => show(m, { month: "short" }) + " ’" + m.slice(2, 4);
$("months").append(...months.map((m, i) => el("span", { textContent: i === 15 ? "received" : i % 6 ? "" : monthName(m) })));

function place() {
  $("traylabel").textContent = `No “foam” in 2023: ${rest.length}`; $("normal").hidden = step === "ask"; if ($("why")) $("why").hidden = step !== "ask"; $("traybtn").hidden = step !== "four";
  const small = phone.matches, board = $("board"), spot = new Map();
  const acts = $("acts"), last = small && step === "pair", home = document.querySelector(last ? ".room" : ".say");       // on a phone, read both copies before the buttons
  if (acts.parentNode !== home) last ? board.after(acts) : home.append(acts);       // moving it drops focus, so only when it must
  board.classList.toggle("pair", step === "pair"); board.classList.toggle("four", step === "four"); board.classList.toggle("empty", step === "ask"); $("then").checked = !today; $("today").checked = today; $("count").firstChild.textContent = today ? reports.length : four.length; $("filtertag").style.display = step === "ask" ? "none" : "";
  $("cal").style.height = "";
  let w = small ? 16 : 30, h = small ? step === "ask" ? 12 : 13 : 24;
  if (step === "pair") board.style.height = "auto";
  else {
    if (small) { const four = step === "four", cal = four ? $("notes").offsetHeight + 54 : 222; $("cal").style.height = `${cal}px`; board.style.height = `${cal + 14 + (four ? 160 : 0)}px`; }
    else board.style.height = step === "four" ? `${$("notes").offsetHeight + 74}px` : "";
    const cal = $("cal"), tray = $("tray"), pitch = (cal.clientWidth - 24) / 16, tw = small ? 17 : 24, per = Math.floor((tray.clientWidth - 22) / (tw + 4)), height = {};
    if (step !== "four") { if (!small) { h = Math.min(32, (cal.clientHeight - 98) / 9 - 4); w = h * 1.3; } w = Math.min(w, pitch - 3); }   // nine reports in the tallest month, under the switch
    [...$("months").children].forEach((s, i) => s.style.left = `${12 + pitch * (i + .5)}px`);
    const top = small ? 60 : $("traylabel").offsetTop + $("traylabel").offsetHeight + 12, room = tray.clientHeight - top - (small ? 8 : $("traybtn").offsetHeight + 24), row = Math.min(h + 6, (room - h) / Math.max(1, Math.ceil(rest.length / per) - 1));
    for (const r of reports) {
      const i = rest.indexOf(r);
      if (step === "four" && i >= 0) spot.set(r, [tray.offsetLeft + 12 + i % per * (tw + 4), tray.offsetTop + top + Math.floor(i / per) * row]);
      else if (step === "four") { const n = $("notes").children[four.indexOf(r)]; spot.set(r, [cal.offsetLeft + n.offsetLeft + n.offsetWidth - w - 8, cal.offsetTop + n.offsetTop - 5]); }
      else { const m = months.indexOf(r.received.slice(0, 7)), n = height[m] = (height[m] || 0) + 1; spot.set(r, [cal.offsetLeft + 12 + pitch * (m + .5) - w / 2, cal.offsetTop + cal.clientHeight - 32 - n * (h + (small ? 2 : 4))]); }
    }
  }
  if (step !== "pair") {
    $("slips").style.setProperty("--w", `${w}px`); $("slips").style.setProperty("--h", `${h}px`);
    for (const [r, s] of slips) {
      s.style.transform = `translate(${spot.get(r)[0]}px,${spot.get(r)[1]}px)`;
      for (const [c, on] of Object.entries({ none: step === "four" && rest.includes(r) || step === "ask" && today && rest.includes(r), had: step === "ask" && four.includes(r), lead: step === "four" && r.group === "lead", filter: step === "four" && r.group === "filter", can: step === "four", top: four.includes(r) })) s.classList.toggle(c, on);
    }
  }
  drawClock();
}

// The clock names a date only once it stands on the copy being shown. On the way there it shows its hands.
function drawClock() {
  const day = at !== +today ? "" : today ? data.fetched : data.archive;
  $("clock").classList.toggle("running", !day); $("day").textContent = day && show(day, { month: "short", day: "numeric" }); $("year").textContent = day.slice(0, 4);
  $("hour").style.transform = `rotate(${305 + 90 * at}deg)`; $("minute").style.transform = `rotate(${60 + 1080 * at}deg)`;
}

function say(head, text, ...buttons) {
  $("card").hidden = true;            // a new step never leaves an old card open
  $("head").textContent = head; $("text").replaceChildren(...[text].flat());
  $("acts").replaceChildren(...buttons.map(([label, fn, cls = ""]) => el("button", { type: "button", textContent: label, onclick: fn, className: cls })));
}
// Every step starts at its headline, so bring it back if the reader has scrolled past it.
const focusHead = () => { $("head").focus({ preventScroll: true }); if ($("head").getBoundingClientRect().top < 0) document.querySelector(".room").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); };
const light = part => { $("filter").classList.toggle("lit", part === "filter"); $("foam").classList.toggle("lit", part === "foam"); };

// Turns the clock to one of the two dates. Pause holds it, and the next step or a restart cancels it.
function wind(to, ms, hold = 0) {
  const id = ++run, from = at; let f = 0, last = performance.now();
  if (still.matches) { at = to; drawClock(); return Promise.resolve(true); }
  return new Promise(done => requestAnimationFrame(function tick(t) {
    if (id !== run) return done(false);
    if (!paused) f = Math.min(1, f + Math.min(50, Math.max(0, t - last)) / ms);
    last = t; at = from + (to - from) * Math.max(0, (f - hold) / (1 - hold)); drawClock();
    f < 1 ? requestAnimationFrame(tick) : done(true);
  }));
}

// The January 2023 copy, then the clock runs to today. The count and all 63 tiles change together when it
// arrives: there is no copy from in between, so the page has nothing true to show there.
async function open() {
  today = false; at = 0; $("pause").hidden = still.matches; place();
  if (await wind(1, 3200, .28)) { today = true; settle(); place(); }
}
function setPaused(on) { paused = on; $("pause").textContent = on ? "Play" : "Pause"; document.body.classList.toggle("paused", on); }

function settle() { setPaused(false); $("pause").hidden = true; }       // the opening is over, whatever it was doing

// The switch: only the two dates we have a copy for. Tiles and count change at once, and the clock follows.
function look(now) { settle(); today = now; place(); wind(+now, 600); }

function showFour() {
  settle(); step = "four"; today = false; wind(0, 900);      // the text these four are quoted from
  $("drawer").textContent = `${nice(data.archive)}: the FDA's own files, kept by the Internet Archive. ${data.older} reports from before 2020 aren't shown.`;
  $("callabel").textContent = "Said “foam” in 2023: 4";
  $("notes").replaceChildren(...four.map(r => el("button", { type: "button", className: `note ${r.group}`, onclick: e => openCard(r, e.currentTarget) },
    el("b", { textContent: r.group === "lead" ? "Damaged foam" : FILTER }), ...marked(calm(r.then)), el("small", { textContent: `Received ${nice(r.received)}` }))));
  say("Two of the 4 name damaged foam.", `A service center found both. That's the “field data” Axion also says to read. The other two mean the air filter. Sorting them is a job for the “Market Signal Miner” it suggests. The other ${rest.length} had no mention of foam in the January 2023 copy.`, [`How did 4 become ${reports.length}?`, showPair]);
  place(); focusHead();
}

// One of the 63, as it read in each copy.
function showPair() {
  step = "pair"; today = true; wind(1, 900); const { example: x, changed } = data, sheet = (cls, name, text, ...kids) => el("article", { className: `half ${cls}` }, el("h3", { textContent: name }), el("p", { textContent: text }), ...kids);
  $("pair").replaceChildren(sheet("first", "January 2023", `“${calm(x.then)}”`), sheet("later", "Today", "The same text, plus this note:", el("p", { className: "new" }, ...marked(calm(`${x.added}… ${x.also}`)))));
  $("drawer").replaceChildren(`Report ${x.key}, received ${nice(x.received)}. `, record(x.key));
  say("A report of a damaged screen now mentions foam.", [
    `The added note says foam was replaced in that same service, as preventive maintenance. ${data.batch} of the ${rest.length} now have a note calling them reassessed foam complaints; none did in the January 2023 copy. ${data.outside} of the ${data.batch} also say the device wasn't part of the recall.`,
    el("p", {}, "We have no copy from before Philips' notice, so we can't be sure the two damaged-foam reports said it in 2020. ", el("b", { textContent: "Save each report the day it appears, and you can." })),
    el("details", {}, el("summary", { textContent: "Evidence" }),
      el("p", { textContent: "The two look early because the FDA numbers text as it enters the public file. Both damaged-foam lines are numbered among reports from September and November 2020." }),
      el("p", { textContent: `Text can still change under its number. In the FDA's 2020 file, ${count(changed.changed)} of ${count(changed.blocks_2023)} entries did after January 2023. None gained the word “foam”.` }),
      el("p", { textContent: `The FDA received the follow-up shown here on ${nice(x.followup)}, but its text isn't in the ${nice(data.archive)} file.` }))],
    ["Try another maker", () => { document.querySelector(".try").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" }); $("form").maker.focus({ preventScroll: true }); }], ["Start over", restart, "alt"]);
  place(); focusHead();
}

function restart() {
  run++; step = "ask"; today = true; at = 1; settle(); light(); clearAnswer();
  $("notes").replaceChildren(); $("drawer").textContent = opening.drawer;
  say(opening.head, opening.text, go); place(); focusHead();
}

const marked = line => `“${line}”`.split(/\b(foam(?: filter)?)\b/i).map((t, i) => i % 2 ? el("mark", { textContent: t }) : t);

function openCard(r, from) {
  opener = from; light(r.group === "filter" ? "filter" : r.group === "lead" ? "foam" : "");
  const list = four.includes(r) ? four : rest, at = list.indexOf(r), dates = r.followups.map(nice);
  const today = r.group === "filter" ? ["The same text."] : r.group === "other" ? ["Adds: ", ...marked(calm(r.added))]
    : ["Adds a note calling it one of the ", ...marked("previously closed complaints that were reassessed as reportable foam degradation complaints"), ".", ...(r.added ? [" The added text also says: ", ...marked(calm(r.added))] : [])];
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
const go = ["Show me the 4", showFour];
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
say(opening.head, opening.text, go); $("then").onclick = () => look(false); $("today").onclick = () => look(true); open();   // click, not change: the selected side answers too
document.fonts.ready.then(place);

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
function clearAnswer() { asked++; stop?.abort(); btn.disabled = false; out.replaceChildren(); }
form.oninput = clearAnswer;   // an old answer never sits under new input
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
      ...(word.toLowerCase() === "foam" && c.first === 3 && four.every(f => reports.some(r => r.key === f.key)) ? [el("p", { className: "small", id: "why", hidden: !$("normal").hidden, textContent: $("three").textContent })] : []),   // the headline says 4; place() hides this while the rows that explain it are open
      ...(total > LIMIT ? [el("p", { textContent: `The FDA has ${count(total)}. This read the first ${count(LIMIT)} it received.` })] : []),
      ...(c.unsure ? [el("p", { className: "small", textContent: "Can't tell: the record doesn't show whether the text with this word came first." })] : []), ...quotes);
  } catch (err) {
    if (id !== asked) return;
    out.textContent = err.name === "TimeoutError" ? "The FDA's service took too long. Try again." : err instanceof TypeError ? "Couldn't reach the FDA's service. Check your connection and try again." : err.message;
  } finally { if (id === asked) btn.disabled = false; }
};
