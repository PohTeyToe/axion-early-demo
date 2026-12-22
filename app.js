import data from "./data.js";
import { ask, isLater, LIMIT, makers, windowStart } from "./check.js";

const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const still = matchMedia("(prefers-reduced-motion: reduce)");
const DAY = 864e5, toDay = s => Math.round(Date.parse(s) / DAY), toIso = n => new Date(n * DAY).toISOString().slice(0, 10);
const nice = s => new Date(s).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const START = toDay(data.cutoff), TODAY = toDay(data.fetched);
const record = key => `https://www.accessdata.fda.gov/scripts/cdrh/cfdocs/cfmaude/detail.cfm?mdrfoi__id=${key}`;
let now = TODAY, step = "ask", seen = new Set(), paused = false;

const slips = data.reports.map(r => { const b = el("button", { className: "slip off", tabIndex: -1 }); b.setAttribute("aria-hidden", "true"); b.onclick = () => openCard(r); $("slips").append(b); return b; });
const months = [...new Set(Array.from({ length: 16 }, (_, i) => new Date(Date.UTC(2020, i, 1)).toISOString().slice(0, 7)))];
$("months").append(...months.map((m, i) => el("span", { textContent: i % 3 || i === 15 ? "" : new Date(m).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }).replace(" ", " ’") })));

function place() {
  const c = $("cal"), t = $("tray"), narrow = innerWidth <= 800, w = narrow ? 17 : Math.min(32, c.clientWidth / 16 - 8), h = narrow ? 15 : 24;
  $("slips").style.cssText = `--w:${w}px;--h:${h}px`;
  const pitch = (c.clientWidth - 24) / 16, height = {}, perRow = Math.floor((t.clientWidth - 20) / (w * (narrow ? 1 : .8) + 3));
  [...$("months").children].forEach((s, i) => s.style.left = `${12 + pitch * (i + .5)}px`);
  let n = 0;
  data.reports.forEach((r, i) => {
    const later = isLater(r.followups, toIso(now)), m = months.indexOf(r.received.slice(0, 7));
    const moved = later && step !== "ask";
    if (!moved) height[m] = (height[m] || 0) + 1;
    let x = c.offsetLeft + 12 + pitch * (m + .5) - w / 2, y = c.clientHeight - 32 - height[m] * (h + 3);
    if (moved) { x = t.offsetLeft + 10 + (n % perRow) * (w * (narrow ? 1 : .8) + 3); y = t.offsetTop + 40 + Math.floor(n / perRow) * (narrow ? 17 : h + 5); n++; }
    const canOpen = (step === "two" && r.kind === "filter") || (step === "before" && r.kind === "before");
    const s = slips[i];
    s.style.transform = `translate(${x}px,${y}px)`;
    s.classList.toggle("later", moved);
    s.classList.toggle("open", canOpen); s.classList.toggle("seen", canOpen && seen.has(r.key));
    s.tabIndex = canOpen ? 0 : -1; s.toggleAttribute("aria-hidden", !canOpen); if (!canOpen) s.setAttribute("aria-hidden", "true");
    s.ariaLabel = canOpen ? `Open the report received ${nice(r.received)}` : null;
  });
  $("tray").firstChild.textContent = n ? `Added to later: ${n}` : "Added to later";
  const d = new Date(now * DAY), f = o => d.toLocaleDateString("en-US", { timeZone: "UTC", ...o });
  $("day").textContent = f({ month: "short", day: "numeric" }); $("year").textContent = d.getUTCFullYear();
  $("hour").style.transform = `rotate(${now * 5}deg)`; $("minute").style.transform = `rotate(${now * 60}deg)`;
  $("date").value = now; $("out").textContent = `${nice(toIso(now))}: ${slips.length - n} of ${slips.length} unchanged since`;
}

function say(head, text, ...buttons) {
  $("head").textContent = head; $("text").replaceChildren(...[text].flat());
  $("acts").replaceChildren(...buttons.map(([label, fn, cls]) => el("button", { textContent: label, onclick: fn, className: cls || "" })));
}

function windBack(raised) {
  step = "winding"; $("wind").hidden = false; $("pause").hidden = still.matches;
  if (raised) $("clock").classList.add("ring");
  say("Now wind the clock back.", `To ${nice(data.cutoff)}, the day before Philips announced the foam risk. What did the FDA have by then?`);
  if (still.matches) { now = START; return twoLeft(); }
  let done = 0, last = performance.now();
  requestAnimationFrame(function tick(t) {
    if (step !== "winding") return;
    if (!paused) done = Math.min(1, done + Math.min(50, t - last) / 5200);
    last = t; now = Math.round(TODAY + (START - TODAY) * done); place();
    done < 1 ? requestAnimationFrame(tick) : twoLeft();
  });
}

function twoLeft() {
  step = "two"; $("pause").hidden = true; place();
  say("65 of the 67 were added to after the recall.", "The FDA shows today's wording and doesn't date the sentences. So you can't tell what those 65 said back then. Two are left. Open them.",
    ...data.reports.filter(r => r.kind === "filter").map((r, i) => [`Open ${i ? "the second" : "the first"}`, () => openCard(r), i ? "alt" : ""]));
}

function openCard(r) {
  if (!r.kind) return;
  seen.add(r.key);
  const filter = r.kind === "filter", word = r.quote.toLowerCase().replace(/^./, c => c.toUpperCase());
  const [a, b, c] = word.split(filter ? /(gray foam filter)/ : /(foam)/);
  $("filter").classList.toggle("lit", filter); $("foam").classList.toggle("lit", !filter);
  $("card").replaceChildren(el("p", { className: "small", id: "cardhead", textContent: `${r.device}, received ${nice(r.received)}` }),
    el("blockquote", {}, `“${a}`, el("mark", { textContent: b }), `${c}”`),
    el("p", { textContent: filter ? "Its only mention of foam is this line from the manual, about the air filter. Not the foam that was recalled." : "A later follow-up says this was “previously reported”. A strong clue, though the record can't prove what the first version said." }),
    el("p", { className: "acts" }, el("button", { textContent: "Close", onclick: closeCard }), el("a", { className: "small", href: record(r.key), textContent: "FDA record" })));
  $("card").hidden = false; $("card").querySelector("button").focus(); place();
}

function closeCard() {
  $("card").hidden = true;
  const all = kind => data.reports.filter(r => r.kind === kind).every(r => seen.has(r.key));
  if (step === "two" && all("filter")) say("Both are about the air filter.", "So a date check leaves nothing. But it's too blunt: two of the 65 deserve a second look.", ["Find those two", () => {
    step = "before"; place();
    say("Two in the pile stand out.", "Open them.", ...data.reports.filter(r => r.kind === "before").map((r, i) => [`Open ${i ? "the second" : "the first"}`, () => openCard(r), i ? "alt" : ""]));
  }]);
  else if (step === "before" && all("before")) {
    step = "end"; place();
    say("67 matches. Two real leads.", [`Today's record can't settle the other ${slips.length - 4}. Then ${data.burst} foam reports reached the FDA on May 25 and 26, 2021, a month after `, el("a", { href: "https://www.philips.com/about/news-and-insights/results-press-release/philips-first-quarter-results-2021", textContent: "Philips announced the risk" }), ". To trust an early warning, test it on what was there that day."], ["Try another maker", () => document.querySelector(".try").scrollIntoView({ behavior: still.matches ? "auto" : "smooth" })], ["Start over", restart, "alt"]);
  }
}

function restart() {
  step = "ask"; now = TODAY; seen.clear(); $("wind").hidden = true; $("clock").classList.remove("ring");
  $("filter").classList.remove("lit"); $("foam").classList.remove("lit"); say(...opening); place();
}
const opening = [$("head").textContent, $("text").textContent, ["Raise the alarm", () => windBack(true)], ["Keep watching", () => windBack(false), "alt"]];

Object.assign($("date"), { min: START, max: TODAY, step: 1, oninput: e => { if (step === "winding") { step = "two"; twoLeft(); } now = +e.target.value; place(); } });
$("pause").onclick = e => { paused = !paused; e.target.textContent = paused ? "Play" : "Pause"; };
addEventListener("resize", place); addEventListener("keydown", e => { if (e.key === "Escape" && !$("card").hidden) closeCard(); });
say(...opening); place();
slips.forEach((s, i) => still.matches ? s.classList.remove("off") : setTimeout(() => s.classList.remove("off"), 200 + i * 28));

$("compare").append(...[["Philips Respironics, “foam”", "respironics_foam"], ["Same maker, “battery”", "respironics_battery"], ["Smith & Nephew wound care, “foam”", "smith_nephew_foam"]].map(([name, key]) => {
  const { later, total } = data.compare[key], i = el("i"); i.style.width = `${100 * later / total}%`;
  return el("div", { className: "row" }, el("span", { textContent: name }), el("div", { className: "bar" }, i, el("b", { textContent: `${later.toLocaleString()} of ${total.toLocaleString()}` })));
}));

let wait;
$("form").maker.oninput = e => { clearTimeout(wait); const p = e.target.value.trim().split(/\s/)[0]; if (/^[a-z0-9]{3,}$/i.test(p)) wait = setTimeout(async () => { try { $("makers").replaceChildren(...(await makers(p.toLowerCase())).map(value => el("option", { value }))); } catch { /* suggestions are optional */ } }, 400); };
$("form").onsubmit = async e => {
  e.preventDefault();
  const f = e.target, maker = f.maker.value.trim(), word = f.word.value.trim(), date = f.date.value, out = $("result"), btn = f.querySelector("button");
  btn.disabled = true; out.textContent = "Asking the FDA…";
  try {
    const { total, reports } = await ask(maker, word, date), kept = reports.filter(r => !r.later);
    if (!total) return out.replaceChildren(el("p", { textContent: `No ${maker} reports mention “${word}” from ${nice(windowStart(date))} to ${nice(date)}.` }));
    const bit = r => { const t = r.texts.find(t => t.toLowerCase().includes(word.toLowerCase())); if (!t) return null; const at = t.toLowerCase().indexOf(word.toLowerCase()); return el("p", {}, `…${t.slice(Math.max(0, at - 90), at).toLowerCase()}`, el("mark", { textContent: t.slice(at, at + word.length).toLowerCase() }), `${t.slice(at + word.length, at + 110).toLowerCase()}… `, el("a", { className: "small", href: record(r.key), textContent: "FDA record" })); };
    out.replaceChildren(el("h3", { textContent: `${kept.length} of ${reports.length} had no later follow-up.` }),
      el("div", { className: "mini" }, ...reports.map(r => el("i", { className: r.later ? "later" : "" }))),
      ...(total > LIMIT ? [el("p", { className: "small", textContent: `The FDA has ${total.toLocaleString()} matches. This checked the first ${LIMIT}.` })] : []),
      el("p", { textContent: kept.length ? "Now read them. A match isn't a warning yet:" : "Today's text can't show what any of them said that day." }), ...kept.map(bit).filter(Boolean).slice(0, 3));
  } catch (err) { out.textContent = err.name === "TimeoutError" ? "The FDA's service took too long. Try again." : err instanceof TypeError ? "Couldn't reach the FDA's service. Check your connection." : err.message; }
  finally { btn.disabled = false; }
};
