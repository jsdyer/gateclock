# Gate Clock

By Jeffrey Dyer

[Calculate airport time](https://coolcode.ca/gateclock/)

<!-- coolcode:guide -->
Start with a checked bag and change the security queue from 25 to 45 minutes. That uses the remaining 20 minutes beyond your reserve. Switch to Past midnight to see the clock roll over. For Stockholm Arlanda, use the optional departure board to find your scheduled departure, then enter the number of minutes your airline requires you at the gate beforehand.
<!-- /coolcode:guide -->

## Calculation

Use local 24-hour times with a constant UTC offset. Select next day explicitly if crossing midnight. The estimate adds check-in, the queue, screening and walking to the terminal arrival time. Extra time is a separate reserve. The maximum queue equals the interval before the gate deadline minus the other activities and reserve. A negative result means a zero-minute wait cannot meet that plan. Compare a further 15-minute delay. Examples are illustrative and independent of any airport feed. Allow for all other steps and confirm separate deadlines with your airline.

## Optional board and privacy

No account, geolocation, saved inputs or scheduled imports. The manual calculator stays in the tab. Check Arlanda sends only the airport ARN and the chosen UTC date to the mobility Worker for [Swedavia](https://www.swedavia.com/arlanda/) AirportInfo, FlightInfo and WaitTime. Flight filtering and gate calculations stay local. A query covers one UTC day. Select the previous date when the early local flight is on the preceding UTC day. The board converts timestamps with Europe/Stockholm, including summer time. Gate timing uses the scheduled departure and a visitor-supplied lead time. It never changes the manual plan automatically. The board selects the next eligible scheduled flight when available. Cancelled, deleted, closed, departed and past flights remain searchable without a deadline calculator. An elapsed gate deadline is flagged. Partial lists may omit flights, so check official departures if a flight is missing.

Each source shows a separate retrieval time or failure. The Worker caches readings briefly. [Queue guidance](https://www.swedavia.com/arlanda/security-control/) makes the current estimate unsuitable for deciding when to leave home. The panel suppresses overflow, absent or aged estimates and reports the observation time separately. Read [official departures](https://www.swedavia.com/arlanda/departures/) for updates.

## Expand or customize

To add another example, append a unique id, label in name, HH:MM arrival and deadline, next boolean and five minute counts to samples in web/config.mjs. That file also sets the Worker URL, timeout, step limit and maximum queue reading age. Keep the validity window at or below 15 minutes. Changing airport or service requires matching support and terms review in the mobility Worker. Configure SWEDAVIA_AIRPORTINFO_KEY, SWEDAVIA_FLIGHTINFO_KEY and SWEDAVIA_WAITTIME_KEY there only. Use Check Arlanda to retrieve updated observations after the cache expires. No credentials belong on GitHub Pages.

## Build and publish

Use Python 3.12 and Node 24. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve dist/ with `python3 -m http.server 8000 --directory dist`. Install the browser test dependencies with `python3 -m pip install -r tests/browser-requirements.txt` and `python3 -m playwright install chromium`. Run `python3 tests/browser_smoke.py` for four viewport checks with fixture responses. A tested main push publishes through GitHub Pages. Run Browser tool in Actions to redeploy.
