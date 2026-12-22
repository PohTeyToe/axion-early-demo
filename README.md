# Was the early warning really early?

Live: https://axion-early-demo.vercel.app

[Axion argues](https://www.axion.com/news/beyond-compliance-why-your-competitors-failures-are-your-most-valuable-early-warning-system) that device makers should treat the FDA's public reports as an early warning system. This page tests one case, and then lets you test your own.

Today, 67 Respironics reports received from January 2020 to April 25, 2021 mention foam. Philips announced a foam risk the next day. How many of the 67 said so at the time?

## What the evidence shows

**1. The FDA's own file from January 10, 2023.** The FDA overwrites its yearly text files. The Internet Archive kept the 2020 and 2021 files, captured on January 13, 2023. All 67 reports are in them. Four mention foam: two name damaged foam, and in two "foam" means the air filter. The other 63 have no mention of foam in that copy. All 70 blocks of text those files hold for the 67 read the same today.

**2. The FDA's numbering.** Each block of text has a number that rises as text enters the public file. Both damaged-foam lines sit in date order among reports received in September and November 2020. The other 63 foam notes are numbered far above the level of about April 26, 2021.

**3. The later notes.** 55 of the 63 now say they are part of "a batch submission of previously closed complaints that were reassessed as reportable foam degradation complaints". The page shows one, 10338181. In January 2023 it was only about a damaged screen. The note added since also says foam was replaced during that same evaluation, "due to preventive maintenance", and the page quotes that line. In 12 of the 55, a later note says the device wasn't part of the recall: 11 say it is "not in scope of the sound abatement foam recall", and 10483465 says reporting it as a recalled device in the batch submission "was incorrect". The 55 counts reports that hold the reassessment note, including these 12. The FDA received its follow-up on March 29, 2022, but the January 2023 file doesn't have that text.

## What it doesn't prove

- The earliest copy we can check is from January 10, 2023, well after the announcement. We found none from before it.
- A number shows about when text entered the public file, not when it was written. The FDA loads text in batches, and follow-ups received in March 2022 are numbered with reports from November 2023.
- Text can change under the same number. Of the 3,041,923 blocks in the January 2023 copy of the 2020 file, 644 read differently in the FDA's copy from August 26, 2025. None of those gained the word "foam". One example is report 9541069, block 173542411. That says nothing about changes before 2023.

So the page says two 2020 reports describe damaged foam. It doesn't say the words were there in 2020.

| In the January 2023 file | Said the word |
|-|-|
| Respironics, "foam" | 4 of 67 |
| Respironics, "battery" | 1,265 of 1,369 |
| Smith & Nephew, "foam" | 104 of 111 |

Report 11344896 has a note saying foam was "previously reported", but its event is a circuit board fault and the note is about a different kind of machine. The 2023 file has no foam in it.

The window starts in January 2020 by choice. 143 older Respironics reports that mention foam aren't covered.

## The live check: how much was added later?

Pick a maker and a word. The page asks the FDA for matching reports received from January 1, 2020 to April 25, 2021, the same window as the 67. It sorts each one by a fact inside it:

- **In the first text.** The word is in the text of the first submission.
- **Only in later text.** The word is only in text a follow-up added.
- **Can't tell.** The record doesn't show whether the text with this word came first.

| January 2020 to April 25, 2021 | Reports | First text | Later only | Can't tell |
|-|-|-|-|-|
| Respironics, "foam" | 67 | 3 | 64 | 0 |
| Respironics, "battery" | 1,369 | 1,247 | 105 | 17 |
| Smith & Nephew, "foam" | 111 | 96 | 7 | 8 |

How it tells them apart: text sent together gets neighbouring numbers, and in this window a follow-up's text is numbered far higher. The first text must hold the event description, and the next number must be more than 100,000 above it. Anything else goes under "Can't tell", and so does a report with no recorded follow-up when the word is only in a note numbered far above the rest, like 11220037.

We checked the order two ways. All 1,346 reports that the rule puts under "first text" in the table already had the word in the January 2023 file. And in a one-off sample of 3,195 clear reports from this window, not kept here, none had a first number well below those of other reports received that day. We only checked for numbers that were too low. A first text can also be numbered well after its report arrived, even after the follow-up did, as in report 9545473. So the search sorts text by its order inside a report and makes no claim about dates.

The window is fixed because the order isn't reliable everywhere. Many reports from before 2010 are numbered out of order, and the 11-digit numbers used since August 2026 don't run in order inside a report.

It reads today's text, so it can't show what a report said on a past day. In the 67, "foam" is in 3 first texts, not 4. The fourth, report 9672716, got its air filter line in a follow-up received in April 2020. The live check reads up to 1,500 reports and stores nothing.

## Real and drawn

**Real:** every report, date, quote and count, from [openFDA](https://open.fda.gov/apis/device/event/) on December 22, 2026 and the Internet Archive, saved in `evidence/`.
**Drawn:** the clock and machine. The machine is a sketch, not a product diagram.
**Read by hand:** the quotes and notes in `evidence/reading.json`. The build fails if a quote isn't in its record.
**Removed:** manufacturer contact names and phone numbers.

Not affiliated with Axion, Philips or the FDA. A report doesn't prove a device caused harm.

## Run it

    python -m http.server 6100         # then open http://localhost:6100
    python scripts/build.py            # recheck every number and rewrite data.js
    npm test                           # the rule, the counts, the wording
    python scripts/fetch.py            # pull the FDA records again (counts may change)
    python scripts/archive.py FOLDER   # reread the archived files and recount the changes (763 MB)

`tests/page.flow.js` holds the browser checks. Its first lines say how to run it.

No dependencies. Python 3.11+, Node 20.3+. Fonts are Zilla Slab and Atkinson Hyperlegible, both under the SIL Open Font License.
