# Gate Clock

By Jeffrey Dyer

[Calculate airport time](https://coolcode.ca/gateclock/)

<!-- coolcode:guide -->
Start with a checked bag and change the security queue from 25 to 45 minutes. That uses the remaining 20 minutes beyond your reserve. Switch to Past midnight to see the clock roll over. For Stockholm Arlanda, use the optional departure board to find your scheduled departure, then enter the number of minutes your airline requires you at the gate beforehand. Meeting someone at Amsterdam Schiphol? Look up their flight on its scheduled Amsterdam date. The first bag estimate and landing time describe different steps in the journey.
<!-- /coolcode:guide -->

## Calculation

Use local 24-hour times with a constant UTC offset. Select next day explicitly if crossing midnight. The estimate adds check-in, the queue, screening and walking to the terminal arrival time. Extra time is a separate reserve. The maximum queue equals the interval before the gate deadline minus the other activities and reserve. A negative result means a zero-minute wait cannot meet that plan. The terminal-to-gate total excludes your reserve. Under “What if the queue changes?”, compare the original plan with no wait or an extra 15, 30 or 60 minutes. These alternatives use the current queue as their starting point, update as you edit the plan and never overwrite your estimates. Examples are illustrative and independent of any airport feed. Allow for all other steps and confirm separate deadlines with your airline.

## Optional Arlanda board and privacy

No account, geolocation, saved inputs or scheduled imports. The manual calculator stays in the tab. Check Arlanda sends only the airport ARN and the chosen UTC date to the mobility Worker for [Swedavia](https://www.swedavia.com/arlanda/) AirportInfo, FlightInfo and WaitTime. Flight filtering and gate calculations stay local. A query covers one UTC day. Select the previous date when the early local flight is on the preceding UTC day. The board converts timestamps with Europe/Stockholm, including summer time. Gate timing uses the scheduled departure and a visitor-supplied lead time. It never changes the manual plan automatically. The board selects the next eligible scheduled flight when available. Cancelled, deleted, closed, departed and past flights remain searchable without a deadline calculator. An elapsed gate deadline is flagged. Partial lists may omit flights, so check official departures if a flight is missing.

Each source shows a separate retrieval time or failure. The Worker caches readings briefly. [Queue guidance](https://www.swedavia.com/arlanda/security-control/) makes the current estimate unsuitable for deciding when to leave home. The panel suppresses overflow, absent or aged estimates and reports the observation time separately. Read [official departures](https://www.swedavia.com/arlanda/departures/) for updates.

## Amsterdam Schiphol

The [Schiphol panel](https://coolcode.ca/gateclock/#schiphol) is for your own flight or a pickup. Enter a two-character airline code followed by the flight number. Select the scheduled Amsterdam date from yesterday through two days ahead. The lookup shows up to four matching flights from [Schiphol Public Flight API v4](https://developer.schiphol.nl/apis/schiphol-public-flight-api-4-public-prd/docs/getting-started). Check the operating airline's flight number if a codeshare does not appear.

Times include the Amsterdam UTC offset. A date appears beside any time outside the scheduled day. The expected gate closing time is an estimate. A delayed departure does not change the boarding deadline in the calculator. For arrivals, the first bag estimate refers to the baggage belt. Confirm pickup arrangements with the traveller. Check [the airport](https://www.schiphol.nl/en/arrivals/) and the [status definitions](https://developer.schiphol.nl/apis/schiphol-public-flight-api-4-public-prd/docs/flight-statuses).

Only Check flight sends the flight number and date through the mobility Worker to Schiphol. Leave booking references and personal details out. The Worker skips the result cache. The page stores no search history, makes no automatic flight requests and removes the result after five minutes, on a change to either input or on leaving the page. Printing excludes the Schiphol panel.

## Expand or customize

To add another example, append a unique id, label in name, HH:MM arrival and deadline, next boolean and five minute counts to samples in web/config.mjs. That file also sets the Worker URL, timeout, step limit and maximum queue reading age. Keep the validity window at or below 15 minutes. Changing airport or service requires matching support and terms review in the mobility Worker. Configure SWEDAVIA_AIRPORTINFO_KEY, SWEDAVIA_FLIGHTINFO_KEY and SWEDAVIA_WAITTIME_KEY there only. Use Check Arlanda to retrieve updated observations after the cache expires. For Schiphol, set SCHIPHOL_CLIENT_ID and SCHIPHOL_CLIENT_SECRET in the mobility Worker only. Use Check flight again to retrieve a fresh result. To shorten the display window, lower amsDisplayMinutes in web/config.mjs and update the notice in web/index.html. Keep the lookup trip-specific and review [Schiphol’s terms](https://www.schiphol.nl/en/developer-center/terms-and-conditions-developer-center/) before changing the use or retention policy. No credentials belong on GitHub Pages.

## Build and publish

Use Python 3.12 and Node 24. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve dist/ with `python3 -m http.server 8000 --directory dist`. Install the browser test dependencies with `python3 -m pip install -r tests/browser-requirements.txt` and `python3 -m playwright install chromium`. Run `python3 tests/browser_smoke.py` for four viewport checks with fixture responses. A tested main push publishes through GitHub Pages. Run Browser tool in Actions to redeploy.
