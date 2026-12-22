"""Pull the FDA records this page uses. No key needed. Writes evidence/*.json.

Manufacturer contact names and phone numbers are dropped before saving.
"""
import concurrent.futures as cf, datetime, hashlib, json, pathlib, re, time, urllib.error, urllib.parse, urllib.request

OUT = pathlib.Path(__file__).resolve().parent.parent / "evidence"
EVENT = "https://api.fda.gov/device/event.json"
BEFORE = "20200101 TO 20210425"  # up to the day before Philips first told the public about the foam
LINE = 247210261  # lowest text number found among reports received on the day of the announcement
SEARCHES = {"respironics_foam": ("respironics", "foam", BEFORE, True),
            "smith_nephew_foam": ("smith & nephew", "foam", BEFORE, False),
            "respironics_battery": ("respironics", "battery", BEFORE, False)}
SLIM = ("mdr_report_key", "report_number", "date_received", "suppl_dates_fda_received")

def get(url):
    for wait in (1, 3, 0):
        try:
            return urllib.request.urlopen(url, timeout=25).read()
        except urllib.error.HTTPError as e:
            if e.code == 404:
                raise
            err = e
            time.sleep(wait)
        except OSError as e:
            err = e
            time.sleep(wait)
    raise err

def search(name, maker, word, dates, full):
    q = f'device.manufacturer_d_name:"{maker}" AND mdr_text.text:{word} AND date_received:[{dates}]'
    url = lambda skip: EVENT + "?" + urllib.parse.urlencode({"search": q, "limit": 100, "skip": skip})
    first = get(url(0))
    total = json.loads(first)["meta"]["results"]["total"]
    with cf.ThreadPoolExecutor(4) as pool:
        raw = [first, *pool.map(get, map(url, range(100, total, 100)))]
    rows = [r for page in raw for r in json.loads(page)["results"]]
    if full:
        rows = [{k: v for k, v in r.items() if not k.startswith("manufacturer_contact")} for r in rows]
    else:
        said = lambda t: bool(re.search(rf"\b{word}\b", t["text"], re.I))
        rows = [{**{k: r.get(k, "") for k in SLIM}, "blocks": [[int(t["mdr_text_key"]), said(t)] for t in r["mdr_text"]]} for r in rows]
    save(name, {"url": url(0), "sha256": [hashlib.sha256(p).hexdigest() for p in raw],
                "last_updated": json.loads(first)["meta"]["last_updated"], "total": total, "results": rows})

def save(name, body):
    body = {"fetched_at": datetime.datetime.now(datetime.timezone.utc).isoformat(timespec="seconds"), **body}
    (OUT / f"{name}.json").write_text(json.dumps(body, indent=1, ensure_ascii=False), encoding="utf-8", newline="\n")
    print(name, body.get("total", ""))

def count(q):
    try:
        return json.loads(get(EVENT + "?" + urllib.parse.urlencode({"search": q, "limit": 1})))["meta"]["results"]["total"]
    except urllib.error.HTTPError as e:
        if e.code == 404:  # the FDA's "no matches"
            return 0
        raise

def number_order():
    """The FDA numbers each block of report text. Does a low number ever turn up on a report received later?"""
    tests = []
    for name, top, day in (("lead 10541636", 207175659, "20200916"), ("lead 10788432", 214752604, "20201104"), ("announcement", LINE - 1, "20210425")):
        span = f"mdr_text.mdr_text_key:[173878555 TO {top}]"  # from the first numbers seen in January 2020
        tests.append({"name": name, "top": top, "day": day, "reports": count(span),
                      "received_after_that_day": count(f"{span} AND date_received:[{int(day) + 1} TO 20991231]"),
                      "received_over_a_day_after": count(f"{span} AND date_received:[{int(day) + 2} TO 20991231]")})
    # Where the numbers stood when the archived files were built: skip the lowest tenth, as check.js does.
    q = urllib.parse.urlencode({"search": "date_received:[20230111 TO 20230117]", "sort": "date_received:asc", "limit": 100})
    firsts = sorted(min(int(t["mdr_text_key"]) for t in r["mdr_text"]) for r in json.loads(get(f"{EVENT}?{q}"))["results"] if r.get("mdr_text"))
    save("number_order", {"line": LINE, "line_archive": firsts[len(firsts) // 10], "tests": tests})

def recall():
    url = "https://api.fda.gov/device/recall.json?search=res_event_number:88058+res_event_number:88071&limit=100"
    keep = ("res_event_number", "event_date_initiated", "recalling_firm", "product_description", "reason_for_recall")
    save("recall", {"url": url, "results": [{k: r.get(k) for k in keep} for r in json.loads(get(url))["results"]]})

if __name__ == "__main__":
    OUT.mkdir(exist_ok=True)
    recall()
    save("older", {"total": count('device.manufacturer_d_name:"respironics" AND mdr_text.text:foam AND date_received:[19900101 TO 20191231]')})
    number_order()
    for name, args in SEARCHES.items():
        search(name, *args)
