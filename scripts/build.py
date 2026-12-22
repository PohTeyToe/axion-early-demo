"""Turn evidence/ into data.js and check every number the page shows."""
import collections, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
load = lambda n: json.loads((ROOT / "evidence" / f"{n}.json").read_text(encoding="utf-8"))
FOAM = re.compile(r"\bfoam\b", re.I)
ABOUT = re.compile("FOAM|RECALL|FIELD SAFETY|FSN")
GENERAL = "RECALL NOTIFICATION RELATED TO THE SOUND ABATEMENT FOAM IN CERTAIN"  # tells the reader about the recall, says nothing about this device
RECALL = "2021-06-14"
CUTOFF = "2021-04-25"  # the day before Philips first told the public about the foam
BATCH = "BATCH SUBMISSION OF PREVIOUSLY CLOSED COMPLAINTS THAT WERE REASSESSED AS REPORTABLE FOAM DEGRADATION COMPLAINTS"

def day(s):  # the FDA uses 20200131 for reports and 01/31/2020 for follow-ups
    return f"{s[6:]}-{s[:2]}-{s[3:5]}" if "/" in s else f"{s[:4]}-{s[4:6]}-{s[6:]}"

def followups(r):
    return sorted(day(s) for s in (r.get("suppl_dates_fda_received") or "").split(";") if s)

def first_after(r, cutoff=CUTOFF):
    return next((d for d in followups(r) if d > cutoff), None)

def texts(r):
    return [t["text"] for t in r["mdr_text"]]

def event_text(r):
    return " ".join(t["text"] for t in r["mdr_text"] if t["text_type_code"].startswith("Description")).upper()

def group(r):
    batch, in_event = any(BATCH in t for t in texts(r)), "FOAM" in event_text(r)
    if not first_after(r):
        return "filter"
    if batch:
        return "lead" if in_event else "batch"
    return "other"

def note(r, had):
    """What the text added since 2023 says about foam or the recall: every such sentence, in order, "…" where
    something is skipped. The shared batch sentence is left out because the page quotes it separately."""
    out, last = "", None
    for t in sorted((t for t in r["mdr_text"] if t["mdr_text_key"] not in had), key=lambda t: int(t["mdr_text_key"])):
        for i, s in enumerate(re.split(r"(?<=[.;])\s*(?=[A-Z0-9])", " ".join(t["text"].split()))):
            if ABOUT.search(s) and "REASSESSED AS REPORTABLE" not in s:
                short = reading["shortened"].get(r["mdr_report_key"])
                out += ("" if not out else " " if last == (t["mdr_text_key"], i - 1) else " … ") + (short + "…" if short and s.startswith(short) else s)
                last = t["mdr_text_key"], i
    return out

main, reading, article, archive, numbers = (load(n) for n in ("respironics_foam", "reading", "article", "archive_2023", "text_numbers"))
rows = sorted(main["results"], key=lambda r: (r["date_received"], r["mdr_report_key"]))
by_key = {r["mdr_report_key"]: r for r in rows}
groups = {g: [k for k, r in by_key.items() if group(r) == g] for g in ("batch", "lead", "other", "filter")}
FOUR = set(groups["lead"] + groups["filter"])

assert len(rows) == len(by_key) == main["total"] == 67
assert all(FOAM.search(" ".join(texts(r))) for r in rows)
assert all(r["event_date_initiated"] == RECALL for r in load("recall")["results"])
assert {g: len(k) for g, k in groups.items()} == {"batch": 55, "lead": 2, "other": 8, "filter": 2}
assert set(groups["filter"]) == set(reading["filter"]) and set(groups["lead"]) == set(reading["leads"])
assert all(any(p in q for q in article["quotes"]) for p in article["used_on_page"])
for k, q in {**reading["filter"], **reading["leads"], **reading["shortened"]}.items():
    assert any(q in t for t in texts(by_key[k])), k
for k in groups["filter"]:  # "foam" appears once, in the line about the filter
    assert len(FOAM.findall(" ".join(texts(by_key[k])))) == 1, k
for k, q in reading["leads"].items():
    assert q in event_text(by_key[k]) and "SERVICE CENTER" in event_text(by_key[k]), k
assert "THE PATIENT EXPIRED" in event_text(by_key["9672716"])
assert any("SENT IN ERROR" in t for t in texts(by_key["11453354"]))

# The FDA's file from January 10, 2023: every report is there, four mention foam, and no block it holds has changed since.
then = archive["reports"]
assert all(s["built"] == "2023-01-10" for s in archive["sources"])
assert set(then) == set(by_key) and all(then.values())
assert {k for k, blocks in then.items() if any(FOAM.search(b["text"]) for b in blocks)} == FOUR
same = [" ".join(b["text"].split()) == " ".join(next(t["text"] for t in by_key[k]["mdr_text"] if t["mdr_text_key"] == b["key"]).split()) for k, blocks in then.items() for b in blocks]
assert all(same)
assert all({t["mdr_text_key"] for t in by_key[k]["mdr_text"]} == {b["key"] for b in then[k]} for k in groups["filter"])  # nothing added to these two

# The four foam lines, and no others, are numbered below about April 26, 2021.
LINE = numbers["announcement"]
first = {k: min(int(t["mdr_text_key"]) for t in r["mdr_text"]) for k, r in by_key.items()}
foam = {k: min(int(t["mdr_text_key"]) for t in r["mdr_text"] if FOAM.search(t["text"])) for k, r in by_key.items()}
assert {k for k in foam if foam[k] < LINE} == FOUR and max(first.values()) < LINE
# Both leads' foam lines sit in date order among the other reports' first texts.
for k in groups["lead"]:
    assert foam[k] == first[k]
    assert all((first[o] < first[k]) == (r["date_received"] < by_key[k]["date_received"]) for o, r in by_key.items() if r["date_received"] != by_key[k]["date_received"]), k

# Where in each report is the word? The same rule as sortReport in check.js. The tests hold the two together.
def place(blocks, followups):
    if not followups:
        return "first"
    blocks = sorted(blocks)
    n = next((i for i in range(1, len(blocks)) if blocks[i][0] - blocks[i - 1][0] > 10), len(blocks))
    first, later = blocks[:n], blocks[n:]
    if not later or later[0][0] - first[-1][0] <= 100_000 or first[0][0] >= 10**9 or not any(kind == "D" for _, kind, _ in first):
        return "unsure"
    return "first" if any(said for *_, said in first) else "later"

def compare(maker, word, name):
    saved, words = load(name), archive["words"][name]
    assert saved["total"] == len(saved["results"]) and set(words["in_file"]) == {r["mdr_report_key"] for r in saved["results"]}
    n = collections.Counter()
    for r in saved["results"]:
        blocks = r.get("blocks") or [[int(t["mdr_text_key"]), t["text_type_code"][0], bool(FOAM.search(t["text"]))] for t in r["mdr_text"]]
        spot = place(blocks, bool(r["suppl_dates_fda_received"]))
        assert spot != "first" or r["mdr_report_key"] in words["said_it"], r["mdr_report_key"]  # a word in a first text must be in the 2023 file too
        n[spot] += 1
    return {"maker": maker, "word": word, "total": saved["total"], **{k: n[k] for k in ("first", "later", "unsure")}}

quotes = {**reading["filter"], **reading["leads"]}
event = lambda k: next(b["text"] for b in then[k] if b["type"] == "D")
added = {k: note(r, {b["key"] for b in then[k]}) for k, r in by_key.items()}
# Any other sentence about the recall is about the device itself. In all 12 it says the device was outside the recall,
# read by hand. The list doesn't depend on a phrase, so a new wording, or a new report, fails here until someone reads it.
outside = [k for k, r in by_key.items() if any(re.search("RECALL|SCOPE", s) and GENERAL not in s for t in texts(r) for s in re.split(r"(?<=[.;])", t))]
assert sorted(outside) == sorted(reading["outside"]) and len(outside) == 12 and set(outside) <= set(groups["batch"])
# The one report shown before and after: the 2023 file holds only its event, which still reads the same today.
x = reading["example"]["key"]
assert [b["text"] for b in then[x]] == [event(x)] and event(x) in texts(by_key[x]) and "PHYSICAL DAMAGE TO THE DEVICE'S LCD SCREEN" in event(x) and x in groups["batch"]
assert any(t.startswith(reading["example"]["added"]) and t.endswith(reading["example"]["also"]) for t in texts(by_key[x])) and len(followups(by_key[x])) == 1
assert not any(BATCH in b["text"] for blocks in then.values() for b in blocks)  # no report had this note in the 2023 file
example = {"key": x, "received": day(by_key[x]["date_received"]), "followup": followups(by_key[x])[0], "then": event(x), "added": reading["example"]["added"], "also": reading["example"]["also"]}
data = {
    "fetched": main["fetched_at"][:10], "cutoff": CUTOFF, "archive": archive["sources"][0]["built"], "example": example,
    "changed": {k: archive["changed"][k] for k in ("blocks_2023", "changed", "gained_foam")}, "older": load("older")["total"], "batch": len(groups["batch"]), "outside": len(outside),
    "reports": [{"key": k, "received": day(r["date_received"]), "device": " ".join(r["device"][0]["brand_name"].title().replace(" ,", ",").split()),
                 "group": group(r), "followups": followups(r),
                 "then": quotes.get(k) or " ".join(event(k).split()), "added": added[k] or None,
                 "note": reading["notes"].get(k)} for k, r in by_key.items()],
    "compare": [compare("Respironics", "foam", "respironics_foam"), compare("Respironics", "battery", "respironics_battery"), compare("Smith & Nephew", "foam", "smith_nephew_foam")],
}
(ROOT / "data.js").write_text("export default " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")
print("reports", len(rows), "| recorded follow-up after April 25, 2021:", sum(bool(first_after(r)) for r in rows))
print("mention foam in the January 2023 file:", len(FOUR), sorted(FOUR), "| text blocks unchanged since:", len(same))
print("today:", {g: len(k) for g, k in groups.items()}, "| later said to be outside the recall:", len(outside))
print("2020 file, January 2023 against", archive["changed"]["compared_with"], archive["changed"])
print("Respironics foam reports before 2020:", data["older"])
for name, words in archive["words"].items():
    print(name, len(words["said_it"]), "of", len(words["in_file"]), "said the word in the 2023 file")
for c in data["compare"]:
    print(*c.values(), "(maker, word, total, in the first text, only in later text, can't tell)")
