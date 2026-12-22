"""Read the FDA's report text as it stood on January 10, 2023. Writes evidence/archive_2023.json.

The FDA publishes report text in one large file per year and overwrites it. These are the
oldest copies of the 2020 and 2021 files the Internet Archive lists. Together they are a
421 MB download, so this script only needs running once. It also fetches today's 2020 file
(342 MB) and counts the blocks whose text changed under the same number.

    python scripts/archive.py FOLDER    # downloads into FOLDER, or uses the zips already there
"""
import hashlib, json, pathlib, re, shutil, sys, urllib.request, zipfile

EVIDENCE = pathlib.Path(__file__).resolve().parent.parent / "evidence"
FILE = "https://www.accessdata.fda.gov/MAUDE/ftparea/foitext{year}.zip"
CAPTURES = {"2020": "20230113181307", "2021": "20230113181448"}
WORDS = {"respironics_foam": "foam", "smith_nephew_foam": "foam", "respironics_battery": "battery"}

def blocks_of(path):
    """Yields the text number and the text, with case and spacing evened out."""
    with zipfile.ZipFile(path) as z, z.open(z.infolist()[0]) as lines:
        next(lines)
        for line in lines:
            c = line.decode("latin-1").rstrip("\r\n").split("|", 5)
            if len(c) == 6 and c[0].isdigit() and c[1].isdigit():
                yield c[0], c[1], " ".join(c[5].upper().split())

def changed(folder):
    """Same number, different text: the 2020 file as archived against the FDA's current one."""
    path, foam = folder / "now2020.zip", re.compile(r"\bFOAM\b")
    if not path.exists():
        request = urllib.request.Request(FILE.format(year="2020"), headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(request) as src, open(path, "wb") as dst:
            shutil.copyfileobj(src, dst)
    old = {number: (hashlib.md5(text.encode()).digest(), bool(foam.search(text))) for _, number, text in blocks_of(folder / "a2020.zip")}
    n, seen = {"blocks_2023": len(old), "still_there": 0, "changed": 0, "gained_foam": 0, "examples": []}, set()
    for report, number, text in blocks_of(path):
        if number not in old or number in seen:
            continue
        seen.add(number)
        n["still_there"] += 1
        if old[number][0] != hashlib.md5(text.encode()).digest():
            n["changed"] += 1
            n["gained_foam"] += bool(foam.search(text)) and not old[number][1]
            n["examples"] += [[report, number]] if len(n["examples"]) < 5 or number == "173542411" else []
    with zipfile.ZipFile(path) as z:
        n["compared_with"] = "%04d-%02d-%02d" % z.infolist()[0].date_time[:3]
    return n

def main(folder):
    keys = {name: {r["mdr_report_key"] for r in json.loads((EVIDENCE / f"{name}.json").read_text("utf-8"))["results"]} for name in WORDS}
    wanted, blocks, sources = set().union(*keys.values()), {}, []
    for year, stamp in CAPTURES.items():
        url, path = f"https://web.archive.org/web/{stamp}id_/{FILE.format(year=year)}", folder / f"a{year}.zip"
        if not path.exists():
            urllib.request.urlretrieve(url, path)
        with zipfile.ZipFile(path) as z:
            info = z.infolist()[0]
            sources.append({"url": url, "captured": stamp[:8], "built": "%04d-%02d-%02d" % info.date_time[:3],
                            "sha256": hashlib.sha256(path.read_bytes()).hexdigest()})
            with z.open(info) as lines:
                next(lines)
                for line in lines:
                    c = line.decode("latin-1").rstrip("\r\n").split("|", 5)
                    if len(c) == 6 and c[0] in wanted:
                        blocks.setdefault(c[0], []).append({"key": c[1], "type": c[2], "text": c[5]})
    out = {"sources": sources, "reports": {k: blocks.get(k, []) for k in sorted(keys["respironics_foam"])}, "words": {}}
    for name, word in WORDS.items():
        said = lambda k: any(re.search(rf"\b{word}\b", b["text"], re.I) for b in blocks.get(k, []))
        out["words"][name] = {"in_file": sorted(k for k in keys[name] if k in blocks), "said_it": sorted(k for k in keys[name] if said(k))}
        print(name, len(keys[name]), "| in the 2023 file", len(out["words"][name]["in_file"]), "| said the word", len(out["words"][name]["said_it"]))
    out["changed"] = changed(folder)
    print(out["changed"])
    (EVIDENCE / "archive_2023.json").write_text(json.dumps(out, indent=1, ensure_ascii=False), encoding="utf-8", newline="\n")

if __name__ == "__main__":
    main(pathlib.Path(sys.argv[1]))
