# Would this early warning have been early?

Rough version. 67 FDA reports on Philips Respironics mention foam before the company announced a foam risk on April 26, 2021. The page winds the clock back to April 25 and shows which reports had no later follow-up.

**Real:** every report, date and quote (openFDA, saved in `evidence/`), and the live check, which calls the FDA from your browser. Contact names and phone numbers were removed.
**Drawn:** the nightstand and machine. It is a sketch, not a product diagram.
**Not known:** the FDA record doesn't say which sentence came with which follow-up, so a report with a later follow-up is "can't tell", not "wrong".

`evidence/reading.json` holds the calls made by reading the reports. The page doesn't guess at meaning.

    python scripts/fetch.py            # pull the records again
    python scripts/build.py            # check every number, write data.js
    python -m http.server 6100         # open http://localhost:6100
