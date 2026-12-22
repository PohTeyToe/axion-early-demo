# Was the early warning really early?

[Axion argues](https://www.axion.com/news/beyond-compliance-why-your-competitors-failures-are-your-most-valuable-early-warning-system) that device makers should treat the FDA's public reports as an early warning system. This page tests what it takes to trust one, using 67 reports that mention foam from before Philips announced a foam risk on April 26, 2021.

Raise the alarm or keep watching. The clock turns back to April 25, the reports with later follow-ups move to a tray, and you open what's left. Then try any device maker, word and date.

## What the 67 say

| Reports | Rule |
|-|-|
| 65 | The FDA received a follow-up after April 25, 2021. The same 65 also got one after the June 14 recall |
| 2 | No follow-up since. "Foam" appears once in each, in a line about the air filter |
| 55 | A note says the report is part of "a batch submission of previously closed complaints that were reassessed as reportable foam degradation complaints". The event description doesn't mention foam |
| 2 leads | The same batch note, and the event description does mention damaged foam |
| 8 others | Foam appears in other wording. Report 11344896 says foam was "previously reported", but its event is a circuit board fault, so that phrase alone proves nothing |

The FDA record doesn't say which sentence came with which follow-up. The page never says when something was written, or that an original report lacked a warning.

After the announcement, 104 more foam reports arrived by June 13, 80 of them on May 25 and 26. All 80 have later follow-ups, so the same limit applies.

## Real and drawn

**Real:** every report, date, quote and count, from [openFDA](https://open.fda.gov/apis/device/event/), saved in `evidence/` on December 22, 2026. The live check calls the FDA from your browser and reads up to 500 reports. Nothing is stored.
**Drawn:** the clock and machine. The machine is a sketch, not a product diagram.
**Read by hand:** the quotes in `evidence/reading.json`. The build fails if one isn't in its record.
**Removed:** manufacturer contact names and phone numbers.

Not affiliated with Axion, Philips or the FDA. A report doesn't prove a device caused harm.

## Run it

    python -m http.server 6100    # then open http://localhost:6100
    python scripts/build.py       # recheck every number and rewrite data.js
    npm test                      # the date rule, the groups, the live search
    python scripts/fetch.py       # pull the FDA records again (counts may change)

No dependencies. Python 3.11+, Node 20+. Fonts are Zilla Slab and Atkinson Hyperlegible, both under the SIL Open Font License.
