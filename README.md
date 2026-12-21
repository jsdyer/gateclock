# Gate Clock

By Jeffrey Dyer

[Calculate airport time](https://coolcode.ca/gateclock/)

<!-- coolcode:guide -->
Try Halifax in the Canadian checkpoint planner. A sample 15–20 minute wait puts you at the gate at 09:15–09:20. At the long end, a 09:40 deadline leaves five minutes beyond your 15-minute reserve. Test another 15 minutes in line, then replace the example with the wait from your CATSA checkpoint. In the general calculator, start with a checked bag and change the security queue from 25 to 45 minutes. That uses the remaining 20 minutes beyond your reserve. Switch to Past midnight to see the clock roll over. For Stockholm Arlanda, use the optional departure board to find your scheduled departure, then enter the number of minutes your airline requires you at the gate beforehand. Meeting someone at Amsterdam Schiphol? Look up their flight on its scheduled Amsterdam date. The first bag estimate and landing time describe different steps in the journey.
<!-- /coolcode:guide -->

## Canadian checkpoints

Start with a [checked bag in Halifax](https://coolcode.ca/gateclock/canada/#YHZ), [U.S. preclearance at Pearson Terminal 1](https://coolcode.ca/gateclock/canada/#YYZ) or a [midnight crossing in Vancouver](https://coolcode.ca/gateclock/canada/#YVR). The times, waits and deadlines in the examples are fictional. Use your airline’s arrival guidance, check-in and bag cutoffs, scheduled departure and gate deadline. Check which lines are open for your flight.

Choose the exact line and open its airport page at the [Canadian Air Transport Security Authority](https://www.catsa-acsta.gc.ca/en/current-wait-times). Type the wait or paste one row, such as `Domestic/International 10–15 min`. The calculator treats unavailable and closed lines as missing. Changing a line clears the previous wait. The optional “I checked just now” timestamp records your own check. After two minutes a reminder suggests a refresh. After 15 minutes the planner hides that estimate until you recheck or switch back to hypothetical timing. A reading now cannot predict conditions later.

Enter the terminal arrival time and departure in airport local time. Tick the previous-day option if arriving the night before. The calculation uses actual elapsed minutes across midnight and seasonal clock changes. It rejects skipped or ambiguous local inputs and handles [B.C.’s March 2026 change](https://news.gov.bc.ca/releases/2026AG0013-000209) even on devices with older time zone data. The queue ends at individual screening. Account separately for check-in and bags, screening itself, preclearance or other checks and walking. The longer wait drives the timeline, reserve and extra delay comparison. The bag cutoff applies at completion of check-in and bag drop.

All Canadian planning inputs stay in this tab. The page does not fetch or store wait readings. The official links open CATSA’s site. Copying a sample link shares only an airport code. The Flight Weather shortcut passes only the matching ICAO code where reports are available. Terminal Pulse links to airport traffic or comparative screening totals.

## General calculator

Use local 24-hour times with a constant UTC offset. Select next day explicitly if crossing midnight. The estimate adds check-in, the queue, screening and walking to the terminal arrival time. Extra time is a separate reserve. The maximum queue equals the interval before the gate deadline minus the other activities and reserve. A negative result means a zero-minute wait cannot meet that plan. The terminal-to-gate total excludes your reserve. Under “What if the queue changes?”, compare the original plan with no wait or an extra 15, 30 or 60 minutes. These alternatives use the current queue as their starting point, update as you edit the plan and never overwrite your estimates. Examples are illustrative and independent of any airport feed. Allow for all other steps and confirm separate deadlines with your airline.

## Optional Arlanda board and privacy

No account, geolocation, saved inputs or scheduled imports. The manual calculator stays in the tab. Check Arlanda sends only the airport ARN and the chosen UTC date to the mobility Worker for [Swedavia](https://www.swedavia.com/arlanda/) AirportInfo, FlightInfo and WaitTime. Flight filtering and gate calculations stay local. A query covers one UTC day. Select the previous date when the early local flight is on the preceding UTC day. The board converts timestamps with Europe/Stockholm, including summer time. Gate timing uses the scheduled departure and a visitor-supplied lead time. It never changes the manual plan automatically. The board selects the next eligible scheduled flight when available. Cancelled, deleted, closed, departed and past flights remain searchable without a deadline calculator. An elapsed gate deadline is flagged. Partial lists may omit flights, so check official departures if a flight is missing.

Each source shows a separate retrieval time or failure. The Worker caches readings briefly. [Queue guidance](https://www.swedavia.com/arlanda/security-control/) makes the current estimate unsuitable for deciding when to leave home. The panel suppresses overflow, absent or aged estimates and reports the observation time separately. Read [official departures](https://www.swedavia.com/arlanda/departures/) for updates.

## Amsterdam Schiphol

The [Schiphol panel](https://coolcode.ca/gateclock/#schiphol) is for your own flight or a pickup. Enter a two-character airline code followed by the flight number. Select the scheduled Amsterdam date from yesterday through two days ahead. The lookup shows up to four matching flights from [Schiphol Public Flight API v4](https://developer.schiphol.nl/apis/schiphol-public-flight-api-4-public-prd/docs/getting-started). Check the operating airline's flight number if a codeshare does not appear.

Times include the Amsterdam UTC offset. A date appears beside any time outside the scheduled day. The expected gate closing time is an estimate. A delayed departure does not change the boarding deadline in the calculator. For arrivals, the first bag estimate refers to the baggage belt. Confirm pickup arrangements with the traveller. Check [the airport](https://www.schiphol.nl/en/arrivals/) and the [status definitions](https://developer.schiphol.nl/apis/schiphol-public-flight-api-4-public-prd/docs/flight-statuses).

Only Check flight sends the flight number and date through the mobility Worker to Schiphol. Leave booking references and personal details out. The Worker skips the result cache. The page stores no search history, makes no automatic flight requests and removes the result after five minutes, on a change to either input or on leaving the page. Printing excludes the Schiphol panel.

## Expand or customize

For Canada, compare the linked CATSA directory and each airport board with `web/canada.json`. Add or revise the three-letter `code`, display `city`, IANA `zone`, CATSA airport URL slug in `board` and the exact `checkpoints` in board order. Verify the matching `icao` against the [Flight Weather picker](https://coolcode.ca/flightweather/data/picker.json) and its airport reports. Use null if unsupported. Update `dateChecked` after verifying the directory. Use `refreshMinutes` for the board interval and keep `expiryMinutes` at or below 15. To add a sample, copy one entry in `examples`, choose a unique listed airport and valid checkpoint, then edit the label, arrival and flight clocks, previous-day flag, wait and durations in minutes. The first example supplies starting values for other airports. The build validates the directory in `scripts/canada_page.py` and embeds the names, counts, links and review date offline.

After editing the Canadian social preview, run `python3 -m playwright screenshot --viewport-size "1200,630" "file://$PWD/scripts/terminal.html" web/terminal.png`. Follow the tests and publication steps below, push the reviewed files to main, and check the Canadian page and airport links on the published site.

To add another example to the general calculator, append a unique id, label in name, HH:MM arrival and deadline, next boolean and five minute counts to samples in web/config.mjs. That file also sets the Worker URL, timeout, step limit and maximum queue reading age. Keep the validity window at or below 15 minutes. Changing airport or service requires matching support and terms review in the mobility Worker. Configure SWEDAVIA_AIRPORTINFO_KEY, SWEDAVIA_FLIGHTINFO_KEY and SWEDAVIA_WAITTIME_KEY there only. Use Check Arlanda to retrieve updated observations after the cache expires. For Schiphol, set SCHIPHOL_CLIENT_ID and SCHIPHOL_CLIENT_SECRET in the mobility Worker only. Use Check flight again to retrieve a fresh result. To shorten the display window, lower amsDisplayMinutes in web/config.mjs and update the notice in web/index.html. Keep the lookup trip-specific and review [Schiphol’s terms](https://www.schiphol.nl/en/developer-center/terms-and-conditions-developer-center/) before changing the use or retention policy. No credentials belong on GitHub Pages.

## Build and publish

Use Python 3.12 and Node 24. Run `node --test tests/*.test.mjs`, `python3 -m unittest discover -s tests -v` and `python3 scripts/build.py`. Serve dist/ with `python3 -m http.server 8000 --directory dist`. Install the browser test dependencies with `python3 -m pip install -r tests/browser-requirements.txt` and `python3 -m playwright install chromium`. Run `python3 tests/browser_smoke.py` for four viewport checks with fixture responses. A tested main push publishes through GitHub Pages. Run Browser tool in Actions to redeploy.
