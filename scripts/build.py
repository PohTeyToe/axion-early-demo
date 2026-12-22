"""Turn evidence/ into data.js and check every number the page shows."""
import collections, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
load = lambda n: json.loads((ROOT / "evidence" / f"{n}.json").read_text(encoding="utf-8"))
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
    return out[:2]

main, reading, article = load("respironics_foam"), load("reading"), load("article")
rows = sorted(main["results"], key=lambda r: (r["date_received"], r["mdr_report_key"]))
by_key = {r["mdr_report_key"]: r for r in rows}
groups = {g: [k for k, r in by_key.items() if group(r) == g] for g in ("batch", "lead", "other", "filter")}

assert len(rows) == len(by_key) == main["total"] == 67
assert all("FOAM" in " ".join(texts(r)).upper() for r in rows)
assert all(r["event_date_initiated"] == RECALL for r in load("recall")["results"])
assert {g: len(k) for g, k in groups.items()} == {"batch": 55, "lead": 2, "other": 8, "filter": 2}
assert set(groups["filter"]) == set(reading["filter"]) and set(groups["lead"]) == set(reading["leads"])
assert all(any(p in q for q in article["quotes"]) for p in article["used_on_page"])
for k, q in reading["filter"].items():
    assert " ".join(texts(by_key[k])).upper().count("FOAM") == 1 and any(q in t for t in texts(by_key[k])), k
for k, q in reading["leads"].items():
    assert q in event_text(by_key[k]) and "SERVICE CENTER" in event_text(by_key[k]), k
    assert any(q in t and "PREVIOUSLY REPORTED" in t for t in texts(by_key[k])), k
odd = by_key["11344896"]  # says foam was "previously reported", but the event is a circuit board
assert any("PREVIOUSLY REPORTED" in t and "FOAM" in t for t in texts(odd)) and "FOAM" not in event_text(odd) and "BOARD" in event_text(odd)
assert any("SENT IN ERROR" in t for t in texts(by_key["11453354"]))

after_recall = [first_after(r, "2021-06-13") for r in rows]
assert sum(map(bool, after_recall)) == sum(bool(first_after(r)) for r in rows) == 65  # same 65 by either date
months = collections.Counter(d[:7] for d in after_recall if d)
between = load("respironics_foam_between")
burst = [r for r in between["results"] if r["date_received"] in ("20210525", "20210526")]
burst_later = sum(bool(first_after(r, "2021-05-26")) for r in burst)

def compare(name):
    d = load(name)
    assert d["total"] == len({r["mdr_report_key"] for r in d["results"]})
    return {"total": d["total"], "last": sorted(f[-1] for r in d["results"] if (f := followups(r)))}

for k, q in reading["shortened"].items():
    assert any(q in t for t in texts(by_key[k])), k
quotes = {**reading["filter"], **reading["leads"], **{k: q + "…" for k, q in reading["shortened"].items()}}
data = {
    "lastUpdated": main["last_updated"], "fetched": main["fetched_at"][:10], "recall": RECALL, "cutoff": CUTOFF,
    "burst": len(burst), "burstLater": burst_later,
    "reports": [{"key": k, "received": day(r["date_received"]), "device": r["device"][0]["brand_name"].title(),
                 "group": group(r), "followups": followups(r),
                 "lines": [quotes[k]] if k in quotes else foam_lines(r), "note": reading["notes"].get(k)} for k, r in by_key.items()],
    "compare": {n: compare(n) for n in ("respironics_foam", "smith_nephew_foam", "respironics_battery")},
}
(ROOT / "data.js").write_text("export default " + json.dumps(data, ensure_ascii=False) + ";\n", encoding="utf-8", newline="\n")
print("reports", len(rows), "| follow-up after the recall:", 65, "| first one by month", dict(sorted(months.items())))
print("groups", {g: len(k) for g, k in groups.items()}, "| batch sentence in", len(groups["batch"]) + len(groups["lead"]))
print("batch group without another foam line:", sum(not foam_lines(by_key[k]) for k in groups["batch"]))
print("other:", groups["other"])
print("May 25 and 26, 2021:", len(burst), "| of those with a later follow-up:", burst_later, "| April 26 to June 13:", between["total"])
for n, c in data["compare"].items():
    print(n, sum(d > CUTOFF for d in c["last"]), "of", c["total"])
