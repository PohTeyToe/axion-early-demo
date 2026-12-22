"""Turn evidence/ into data.js and check every number the page shows."""
import collections, json, pathlib, re

ROOT = pathlib.Path(__file__).resolve().parent.parent
load = lambda n: json.loads((ROOT / "evidence" / f"{n}.json").read_text(encoding="utf-8"))
RECALL = "2021-06-14"
CUTOFF = "2021-04-25"  # the day before Philips first told the public about the foam
LATER_WORDS = r"RECALL|FSN|FIELD SAFETY|RETROSPECTIVE|FIELD COMM"

def day(s):  # the FDA uses 20200131 for reports and 01/31/2020 for follow-ups
    return f"{s[6:]}-{s[:2]}-{s[3:5]}" if "/" in s else f"{s[:4]}-{s[4:6]}-{s[6:]}"

def followups(r):
    return sorted(day(s) for s in (r.get("suppl_dates_fda_received") or "").split(";") if s)

def first_after(r, cutoff=CUTOFF):
    return next((d for d in followups(r) if d > cutoff), None)

def texts(r):
    return [t["text"] for t in r["mdr_text"]]

main, reading, article = load("respironics_foam"), load("reading"), load("article")
rows = sorted(main["results"], key=lambda r: (r["date_received"], r["mdr_report_key"]))
by_key = {r["mdr_report_key"]: r for r in rows}
left = {k for k, r in by_key.items() if not first_after(r)}

assert len(rows) == len(by_key) == main["total"] == 67
assert all("FOAM" in " ".join(texts(r)).upper() for r in rows)
assert all(r["event_date_initiated"] == RECALL for r in load("recall")["results"])
assert left == set(reading["filter"]) and len(left) == 2
assert article["used_on_page"] in article["quote"]
for k, q in reading["filter"].items():
    assert any(q in t for t in texts(by_key[k])), k
for k, q in reading["previously_reported"].items():
    assert first_after(by_key[k])
    assert any(q in t and "PREVIOUSLY REPORTED" in t for t in texts(by_key[k])), k

after_recall = [first_after(r, "2021-06-13") for r in rows]
assert sum(map(bool, after_recall)) == len(rows) - len(left) == 65  # same 65 by either date
months = collections.Counter(d[:7] for d in after_recall if d)
between = load("respironics_foam_between")
burst = sum(r["date_received"] in ("20210525", "20210526") for r in between["results"])
worded = sum(bool(re.search(LATER_WORDS, " ".join(texts(r)).upper())) for r in rows)
out_of_scope = sum("NOT IN SCOPE" in " ".join(texts(r)).upper() for r in rows)

def compare(name):
    d = load(name)
    assert d["total"] == len({r["mdr_report_key"] for r in d["results"]})
    return {"total": d["total"], "later": sum(bool(first_after(r)) for r in d["results"])}

quotes = {**reading["filter"], **reading["previously_reported"]}
data = {
    "lastUpdated": main["last_updated"], "fetched": main["fetched_at"][:10], "recall": RECALL, "cutoff": CUTOFF,
    "march2022": months["2022-03"], "between": between["total"], "burst": burst,
    "reports": [{"key": r["mdr_report_key"], "received": day(r["date_received"]), "device": r["device"][0]["brand_name"].title(),
                 "followups": followups(r), "quote": quotes.get(r["mdr_report_key"]),
                 "kind": "filter" if r["mdr_report_key"] in reading["filter"] else
                         "before" if r["mdr_report_key"] in reading["previously_reported"] else None} for r in rows],
    "compare": {n: compare(n) for n in ("respironics_foam", "smith_nephew_foam", "respironics_battery")},
}
(ROOT / "data.js").write_text("export default " + json.dumps(data, ensure_ascii=False, indent=1) + ";\n", encoding="utf-8")
print("reports", len(rows), "| follow-up after recall", len(rows) - len(left), "| first one by month", dict(sorted(months.items())))
print("mention a recall, field notice or later review:", worded, "| later marked not in scope of the recall:", out_of_scope)
print("received by month", dict(collections.Counter(day(r["date_received"])[:7] for r in rows)))
print("compare", data["compare"])
print("received April 26 to June 13, 2021:", between["total"], "| on May 25 and 26:", burst)
