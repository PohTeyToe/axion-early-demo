# Was the early warning really early?

[Axion argues](https://www.axion.com/news/beyond-compliance-why-your-competitors-failures-are-your-most-valuable-early-warning-system) that device makers should treat the FDA's public reports as an early warning system. This page tests one case, and then lets you test your own.

Today, 67 Respironics reports received from January 2020 to April 25, 2021 mention foam. Philips announced a foam risk the next day. How many of the 67 said so at the time?

## What the evidence shows

**1. The FDA's own file from January 10, 2023.** The FDA overwrites its yearly text files. The Internet Archive kept the 2020 and 2021 files, captured on January 13, 2023. All 67 reports are in them. Four mention foam: two name damaged foam, and in two "foam" means the air filter. All 70 blocks of text those files hold for the 67 read the same today.

**2. The FDA's numbering.** Each block of text has a number, and numbers rise as text is added. Of 4.1 million reports with text numbered below the level reached on April 26, 2021, none was received after that day. The same four foam lines are below that level. The other 63 are above it.

**3. The later notes.** 55 of the 63 now say they are part of "a batch submission of previously closed complaints that were reassessed as reportable foam degradation complaints".

**The limit:** we found no copy of the files from before the announcement. The numbering is strong evidence that the two damaged-foam lines were there in September and November 2020. It is not a copy from those days.

| In the January 2023 file | Said the word |
|-|-|
| Respironics, "foam" | 4 of 67 |
| Respironics, "battery" | 1,265 of 1,369 |
| Smith & Nephew, "foam" | 104 of 111 |

Report 11344896 has a note saying foam was "previously reported", but its event is a circuit board fault and the note is about a different kind of machine. The 2023 file has no foam in it.

The window starts in January 2020 by choice. 143 older Respironics reports that mention foam aren't covered.

## The live check

It asks the FDA for reports matching your maker and word, then counts those whose text was numbered by your date. Set to the date of the archived files, the rule agrees with them on all 1,547 reports in the table. It looks back 15 months, reads up to 500 reports and stores nothing.

## Real and drawn

**Real:** every report, date, quote and count, from [openFDA](https://open.fda.gov/apis/device/event/) on December 22, 2026 and the Internet Archive, saved in `evidence/`.
**Drawn:** the clock and machine. The machine is a sketch, not a product diagram.
**Read by hand:** the quotes and notes in `evidence/reading.json`. The build fails if a quote isn't in its record.
**Removed:** manufacturer contact names and phone numbers.

Not affiliated with Axion, Philips or the FDA. A report doesn't prove a device caused harm.

## Run it

    python -m http.server 6100         # then open http://localhost:6100
    python scripts/build.py            # recheck every number and rewrite data.js
    npm test                           # the rule against the archive, the counts, the wording
    python scripts/fetch.py            # pull the FDA records again (counts may change)
    python scripts/archive.py FOLDER   # reread the archived files (421 MB)

`tests/page.flow.js` holds the browser checks. Its first lines say how to run it.

No dependencies. Python 3.11+, Node 20.3+. Fonts are Zilla Slab and Atkinson Hyperlegible, both under the SIL Open Font License.
