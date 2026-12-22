"""Turn evidence/ into data.js and check every number the page shows."""
import json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
load = lambda n: json.loads((ROOT / "evidence" / f"{n}.json").read_text(encoding="utf-8"))
FOAM = re.compile(r"\bfoam\b", re.I)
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

def foam_lines(r):
    """Sentences that mention foam, without the shared batch sentence. Never the page's own wording."""
    out = []
    for text in texts(r):
        for s in re.split(r"(?<=[.;])\s*(?=[A-Z0-9])", text):
            if "FOAM" in s.upper() and "REASSESSED AS REPORTABLE" not in s and s.strip() not in out:
                out.append(s.strip())
    return out

def clip(text, size):
    text = " ".join(text.split())
    return text if len(text) <= size else text[:size].rsplit(" ", 1)[0].rstrip(",.;") + "…"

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

def compare(name):
    keys = {r["mdr_report_key"] for r in load(name)["results"]}
    words = archive["words"][name]
    assert load(name)["total"] == len(keys) and set(words["in_file"]) == keys
    return {"total": len(keys), "then": len(words["said_it"])}

quotes = {**reading["filter"], **reading["leads"]}
event = lambda k: next(b["text"] for b in then[k] if b["type"] == "D")
added = lambda k: reading["shortened"].get(k, foam_lines(by_key[k])[0]) + ("…" if k in reading["shortened"] else "")
data = {
    "fetched": main["fetched_at"][:10], "cutoff": CUTOFF, "archive": archive["sources"][0]["built"], "line": LINE,
    "changed": {k: archive["changed"][k] for k in ("blocks_2023", "changed", "gained_foam")}, "older": load("older")["total"], "batch": len(groups["batch"]),
    "reports": [{"key": k, "received": day(r["date_received"]), "device": " ".join(r["device"][0]["brand_name"].title().replace(" ,", ",").split()),
                 "group": group(r), "followups": followups(r), "first": first[k], "foam": foam[k],
                 "then": quotes.get(k) or clip(event(k), 300), "added": clip(added(k), 220) if group(r) == "other" else None,
                 "note": reading["notes"].get(k)} for k, r in by_key.items()],
    "compare": {n: compare(n) for n in ("respironics_foam", "respironics_battery", "smith_nephew_foam")},
}
(ROOT / "data.js").write_text("export default " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")
print("reports", len(rows), "| recorded follow-up after April 25, 2021:", sum(bool(first_after(r)) for r in rows))
print("mention foam in the January 2023 file:", len(FOUR), sorted(FOUR), "| text blocks unchanged since:", len(same))
print("today:", {g: len(k) for g, k in groups.items()})
print("2020 file, January 2023 against", archive["changed"]["compared_with"], archive["changed"])
print("Respironics foam reports before 2020:", data["older"])
for n, c in data["compare"].items():
    print(n, c["then"], "of", c["total"], "said the word in the 2023 file")
