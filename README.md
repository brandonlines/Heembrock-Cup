# James Heembrock Cup

## Game Day · Drama

Open your submitted card and select **Game Day → Drama**. No additional SQL is required beyond the Phase 3 and 4 installation. Cup Wrapped summarizes graded picks. Heartbreak and comeback rankings use the largest chronological drops and rises in the last 100 available forecasts, including shared firsts. Changes to the field can move these percentages.

Chaos samples 64 hypothetical finishes using coin flips and a random unknown title total from 20 to 90. It displays the largest sum of absolute visible rank changes. It never saves a scenario or changes scores. The graveyard waits for lockout and verified elimination. With eight or fewer games left and all entries visible, the clinch panel checks every remaining bracket for single-game guarantees, including ties. With private cards it uses the server’s full-field bounds and verified path when available. These conclusions assume the current field, unchanged official results and no future voids.


[Open the Cup](https://www.heembrock-cup.ca/) for the 2026–27 bowl season. GitHub Pages serves the site. Supabase Postgres stores registrations, profiles, sealed entries, results, settings and past standings.

## Phases 3 and 4

Run the updated [game-day.sql](supabase/game-day.sql) once, including if Phase 2 is installed. It preserves submissions, consent and history. The additional private job `cup-insights-2026` runs once a minute after the regular forecast is ready and skips unchanged inputs. Allow about three minutes. Check both jobs in Supabase Cron. All five tabs require an active submitted card.

- **Herald** summarizes visible picks and results. **Trophies** computes awards from visible cards, up to 100 forecasts and official results. Scorecard PNGs are generated locally. Awards can change following corrections or sharing changes.
- **Survival** counts ties at first, third and last. It uses 50,000 projected finishes or one final result. A separate search considers legal playoff brackets and favorable or unfavorable independent bowls. More than six unresolved missed independent games with rival votes defers the exact range. A zero forecast alone never proves elimination. The nemesis is the sole rival ahead most often. Regret measures a single point holding all other predictions fixed.
- **Matchups** measures visible rank swings and agreement. HAL is a fictional benchmark maximizing expected correct picks using the December 12 pregame model. **Replay** reconstructs the visible field in schedule order.
- Optional commissioner and career badges require verified links. In SQL Editor use `select heembrock_private.set_honours('Card XXXXXXXX',true,null);` with the exact commissioner roster label. The last argument may be the quoted private archive player number. Use false for other players. This grants no access. Only verified final seasons count. Never match by initials alone.

## Game Day

For an existing pool with the win probability engine, run [game-day.sql](supabase/game-day.sql) once in Supabase SQL Editor. This adds a private forecast history, extends the existing minute job, and adds the submitted-card endpoint. It does not modify entries. If reinstalling setup.sql later, rerun game-day.sql last to restore the extended worker and permissions. Allow two minutes for the initial calculation.

After submitting, open the private card and choose **Game Day**. The server checks for an active submission on every request. The original master sheet and scenario unlock remain unchanged. Shared entries become visible at pool close. To opt in earlier, choose numbered or named sharing in My profile, then **Share my picks early**. Changing sharing mode resets early consent. A private link grants access to one card. Separate registrations and screenshots are still possible.

The dashboard includes all active entries in rank and win estimates. Rivalries, pick splits and TV use only visible rows. History starts at installation, shows up to 100 forecasts, and includes changes to the field. Arrows compare ranks with the previous distinct result. The guide compares first-place finishes including ties conditional on either team winning on the next unsettled Eastern game date. Highlights use a two-standard-error noise filter with a 0.1 percentage point minimum. This is a simulation heuristic. TV rotates every 11 seconds. Only share your screen with other authorized participants.

## Win chances

**Standings → Try a sample league → Win chances** works now with fictional cards. The commissioner sees the active field under **Commissioner → League picks → Win chances**. Once entries close, a participant opens their private card and selects **Standings → Win chances**. A private player always sees their own chances. Other players can see the odds of cards shared with the league. Anonymous visitors receive no odds.

### Update an existing Cup on Supabase Free

1. For an optional private copy, open [export-pool.sql](supabase/export-pool.sql), select **Copy raw file**, paste it in the existing project’s **SQL Editor → New query** and run it with the row limit removed. Export the results as CSV. Check that the exported row count excluding the header matches `expected_rows`. Keep this file private. It includes contacts, credential hashes, drafts and submitted picks. It covers the core Cup tables only. For a separate database backup, see [Supabase’s manual export guidance](https://supabase.com/docs/guides/platform/backups).
2. Copy the entire current [setup.sql](supabase/setup.sql) into a new query and run it once as the project owner. This also installs the master sheet update if you skipped it. The script retains sealed entries, settings, links and the commissioner key. You can leave the domain, shared code, Resend and any existing score jobs alone.
3. Reload the Cup. With at least one submission, allow about two minutes for the first scheduled calculation and page refresh. Look for the `cup-odds-2026` job in **Cron**. If the status stays pending, check that the job is active and its runs succeed. The owner can run `select heembrock_private.odds_tick()` once in the SQL Editor to diagnose a failed run.

A [Cron](https://supabase.com/docs/guides/cron/quickstart) job checks once per minute. It skips unchanged inputs. New active entries, exclusions, official winners, corrections, voids and the championship total invalidate the previous snapshot. The forecast follows recorded results, including those entered by hand. Automatic result collection is a separate option described below. Standings and league pages refresh while visible. A browser running the old database can calculate locally for the commissioner or a fully visible field. It never estimates league chances from a partial field.

### Reading and reproducing the estimates

Each update simulates 50,000 finishes across every active submission. “First” includes shared first place after the tiebreaker, so the percentages can sum above 100%. Exact final rankings replace the simulations when all scoring games and the title total are resolved. Official scoring accounts for closed games, bonus points, voids and the closest championship total. Zero simulated wins cannot prove elimination. **Scenarios** explores hypothetical results separately.

The input is the December 12, 2026 pregame model. New game results constrain the remaining paths. The model does not fetch new odds, injuries or roster changes. The 36 independent bowls use the baseline million-run win frequencies. The Celebration Bowl gives every card the same bonus. The 11 playoff games use all 2,048 possible paths weighted by integrating the original model’s shared 2.5-point form term and game noise. The model conditions on recorded winners and stratifies draws across the remaining paths. It samples one of 256 combined-score quantiles conditional on finalists and title winner, pooling across routes to that final. The browser demo and the private database worker use independent seeded random streams. Small sampling differences are expected.

For maintenance, `python3 scripts/build-odds.py /path/to/results.json` with NumPy rebuilds the same aggregate parameters in the browser and SQL. Use the baseline model’s file. Keep the private model, personal picks and all pool exports out of this public repository. For a new snapshot change the model and cache version together.

## Master sheet and scenarios

**Commissioner → League picks** shows every active submission, including private cards, as soon as it is accepted. Seal your own card first if you are playing. **Picks CSV** exports a game-by-player grid without email addresses. Keep the grid private. Excluded cards and unfinished drafts stay out of the comparison. Sign out when finished.

**Standings → Try a sample league** works without registration. To enable real player comparisons, run the latest [setup.sql](supabase/setup.sql) once in the Supabase SQL Editor. Refresh the Cup. This feature requires no changes to the shared code, domain, email jobs or commissioner key.

- **Sharing** is a separate choice from the public standings. At submission, players can share their picks and title total under a name or number, or keep them private. Existing cards default to private. Change the choice from **My profile**. Deleting a profile stops sharing. A number hides the display name, though people may recognize a card from its scores.
- **After the deadline or a manual closure**, players can open their own submitted card and go to **Standings → Master sheet**. The server requires an active submitted card. A shared code alone cannot open the sheet. Reopening entries before the cutoff blocks new reads. No setting can recall copies people have already seen.
- **Scenarios** lets you track a player, choose hypothetical winners, apply an optional championship total and compare ranks. **Show winning path** finds one possible first-place finish when available. The search favors the tracked entry on independent games and explores legal playoff outcomes and missed picks. It assumes remaining games are played, using the tracked player’s own total if none is supplied. A search limit of 50,000 completions is reported as inconclusive if no path has been found. A possible finish does not estimate the probability of winning.
- **Private entries count toward official standings.** If anyone is hidden, scenario ranks and paths are limited to displayed cards. Only the commissioner always sees the entire active field. Scenarios stay in memory and reset when you leave or when a refresh finds changed results or entries. The live views check for changes every minute while visible.

## Activate the 2026 update

Already running the Cup? These steps keep the same Supabase project, private commissioner key, entries and shared code. **Do not reset the pool, edit the CNAME or replace an active shared code.** The website continues to work with browser-only drafts until you apply the database update.

1. Save a private database backup. In GitHub, open [setup.sql](supabase/setup.sql) and use **Copy raw file**. In your existing project, open **SQL Editor → New query**, paste and run the complete script. An existing pool reports that the commissioner key is unchanged. This installs league sharing, draft sync, win chances and history linking. Steps 2–5 cover optional email and score collection. Reload the Cup after installation.
2. In [Resend](https://resend.com/api-keys), create a **Sending access** key restricted to the verified domain `mail.heembrock-cup.ca`. Disable click and open tracking for private links. In [Supabase Vault](https://supabase.com/dashboard/project/_/integrations/vault/secrets), add a secret named **heembrock_resend_key** with that value. No quotes or spaces. Never copy this key into GitHub, the Cup, a shared screenshot, chat, or the SQL editor. Keep the existing Auth SMTP setup for one-time codes.
3. In a second query run [automation.sql](supabase/automation.sql). This installs two private jobs using [Cron](https://supabase.com/docs/guides/cron/quickstart), [HTTP](https://supabase.com/docs/guides/database/extensions/http), pgcrypto and [Vault](https://supabase.com/docs/guides/database/vault). It generates a separate signing secret. Do not replace that secret. Use the default Supabase extensions schema and a project supporting second-based cron schedules. The script expects `https://www.heembrock-cup.ca/` and `verify@mail.heembrock-cup.ca`. For a different deployment, change those two public values in the file before installation.
4. Open **Commissioner → Email setup & test**. Verify an outside inbox you control, wait a minute, then repeat for the returning-user template. This tests Supabase Auth only. Under **Email & automatic scores**, refresh after a minute, confirm the key is detected and choose the services to enable. Save the settings. The key check confirms presence only. If email is on, verified players receive card links and receipts. If sign-ups are already active, the verification checkbox keeps the same shared code. For a new shared code choose **Require email verification** when creating it.
5. Before inviting the group, register a private test card with a distinct nickname and your own inbox. Confirm that the email link opens the same card on a second device after the first shows **Synced**. Submit a complete test card, confirm the emailed picks, total and receipt against the sealed card, then **Exclude** it from the roster. Your own playing card should have a different name. Test submissions remain sealed.

### What runs automatically

- A joined card saves picks and the tiebreaker after a short pause. Open the same private card on another device. A revision check prevents a stale device from silently replacing a newer save. Resolve differing copies explicitly. Unsynced edits live in that browser only. Wait for **Synced**. Drafts never count as entries. The commissioner sees submitted picks and submission status but the dashboard does not expose draft picks.
- [Resend](https://resend.com/docs/api-reference/emails/send-email) handles the private link, pick list and optional reminder. The mail job checks every ten seconds, sending up to one message per run. The queue stores job references, with no raw links or copied addresses. The provider and recipient will see the email contents. Anyone with the link or mailbox can open the card. Use a private inbox if that matters to you. A single reminder is offered during the last 24 hours to opted-in players whose cards are at least an hour old and still unsubmitted. The reminder is skipped for closed, excluded, deleted, unverified or already submitted cards.
- A provider outage does not undo a sealed card. The dashboard shows queued, accepted and failed counts. Accepted means the provider acknowledged the message. Check actual delivery in Resend. Temporary errors retry with the same [idempotency key](https://resend.com/docs/dashboard/emails/idempotency-keys) for up to seven attempts. Expired jobs stop after 23 hours. Fix credentials or quotas before retrying. **Email link** or **Email receipt** sends another copy to the currently verified contact, including players who joined before activation. **Replace link** invalidates earlier links. A change to the contact address revokes emailed links and requires fresh verification under **My profile**. Save any new link the page provides.
- Automatic scores use an unofficial ESPN scoreboard feed which can change or be unavailable. The worker checks every ten minutes from 90 minutes to 36 hours after each scheduled kickoff. Only a unique, completed game with both expected teams, matching Eastern date, consistent winner flags and an unambiguous score is imported. It also sets the combined championship score. The open standings page refreshes each minute. Use **Game results** for missing or corrected finals, changed schedules, postponements or voids. A manual edit or clearance keeps that game under manual control. Shut off automatic imports if you prefer to score the whole season yourself.
- For a delivery pause, uncheck the card email switch. Shared-code verification is a separate control. Pending jobs are checked again on resumption. At season end, switch both services off and disable the two jobs named `cup-private-mail-2026` and `cup-finals-2026` in Supabase Cron. Monitor Cron run history and provider quotas during the season.

### Historical statistics

**History → All-time** ranks archived entries by total points, then titles and best score. The table includes an average and the participating seasons. Final seasons count by default. An optional preview includes incomplete seasons without awarding provisional titles. Equal high scores share a title. Raw points may reflect different schedules and rules across years.

Initials can repeat. No player identity is inferred from initials. To link confirmed seasons with permission, maintain your own private list of invented player numbers. Reimport the **complete table** for each relevant year with an optional third column, for example `A.B.,24,102`. Use the same number across years. The site sends initials, score and optional number. The database returns an opaque matching identifier in place of that number. Blank numbers stay separate. Never use an email, phone number or other personal identifier. Reimport the full table without a number to unlink a player.


## Open registration

1. Reload [the Cup](https://www.heembrock-cup.ca/). In the footer, open **Commissioner** and sign in with your existing private key. Select **Create shared code → Generate code**. Only require verification after testing delivery.
2. Select **Copy group message** and save it privately. The message contains the public URL, the shared code and the deadline. You can send the same message to the whole group. The code is shown only once. Replace it if lost or shared too widely.
3. Select **Join as a player** for your own card. Already have a card? Reopen its private link and select **Commissioner** there. Use **My picks** and **Manage pool** to switch roles. Signing out of Commissioner leaves your player card open. Commissioner access expires on reload or after 15 minutes of inactivity.

## Joining and returning

1. Open the public link, choose **Join pool**, enter the shared code, a display name and an email. Family members can share a mailbox with distinct names. Public listing is off by default. Email is a private contact address. With verification off, anyone who knows the code can register with a name and email.
2. **Save your private return link** when it appears. Anyone with that link can access that card and edit its profile. Only share the group message with the pool. Use **My profile → Save my private link** to copy your link again. After mail activation, verified players also receive a private return link by email.
3. Make your picks, enter the championship tiebreaker, then review and submit. Guest drafts stay in the current browser. Registered players can open a synced draft on another device. A successful submission shows a receipt and locks your picks permanently. The private link retrieves your submitted card on other devices.
4. For another person on the same device, use **My profile → Switch player**. Save the first link before switching. For better privacy use separate browser profiles. Private links may remain in browser history.

## Optional email verification

Use **Commissioner → Email setup & test** to open the correct Supabase project settings and check email delivery before changing registration. For one-time codes, enter credentials in [Supabase SMTP Settings](https://supabase.com/dashboard/project/_/auth/smtp). The separate card email worker uses Vault.

**Recommended for the annual Cup** — Keep the website on GitHub Pages. Use [Resend](https://resend.com/domains) with a sending subdomain you control, such as `cup.example.com`, and an address such as `verify@cup.example.com`. Replace `example.com` with your actual domain. GitHub controls DNS for the default `github.io` address, so you cannot verify it as the email sender. An existing personal domain works. The website does not have to move.

1. Choose a dedicated sender. The default Supabase sender only delivers to project team addresses. Enable custom SMTP, use **James Heembrock Cup** as sender name and save the settings for one provider below. More options are in the [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp).

   | Field | Dedicated Gmail mailbox | Resend with a verified domain |
   | --- | --- | --- |
   | Sender email | Full Cup Gmail address | Address on the verified domain |
   | Host | `smtp.gmail.com` | `smtp.resend.com` |
   | Port | `465` | `465` |
   | Username | Same full Gmail address | `resend` |
   | Password | Google app password | Resend sending API key |

   For Gmail, use a dedicated account with [2-Step Verification and app passwords](https://support.google.com/accounts/answer/185833) available. Generate a separate [app password](https://myaccount.google.com/apppasswords) for Supabase. Avoid using a personal inbox or your regular account password. See [Supabase’s Google SMTP notes](https://supabase.com/kb/troubleshooting/using-google-smtp-with-supabase-custom-smtp-ZZzU4Y). For Resend, add the sending subdomain, copy its exact DNS records to your DNS provider and wait for verification. Leave existing website and inbox records intact. Create a [key with Sending access](https://resend.com/api-keys) restricted to the verified subdomain. Use that key as the SMTP password. See [Resend’s Supabase guide](https://resend.com/docs/send-with-supabase-smtp).

2. Under [Sign In / Providers](https://supabase.com/dashboard/project/_/auth/providers), enable email, new user sign-ups and **Confirm email**. Under [Rate Limits](https://supabase.com/dashboard/project/_/auth/rate-limits), check the hourly email allowance against expected sign-ups and retries. Keep the per-address cooldown in place.
3. In [Email Templates](https://supabase.com/dashboard/project/_/auth/templates), edit **Confirm sign up** for first-time players and **Magic link or OTP** for returning players. Save each with the subject **Your James Heembrock Cup verification code** and the entire [email HTML](docs/verification-email.html) using **Copy raw file**. The `{{ .Token }}` placeholder must stay intact. Players enter the code in their original browser tab. See [Supabase passwordless email](https://supabase.com/docs/guides/auth/auth-email-passwordless).
4. In the Cup, open **Commissioner → Email setup & test**. Send a test code to a new inbox you control outside the Supabase team. Enter the received code in the Cup. Wait at least a minute and repeat with that inbox to test both templates. This creates or confirms a Supabase Auth user. No player, pick or submission is created. If mail fails, check spam, Supabase Auth logs, SMTP credentials and the email rate limit. A sign-in link instead of digits means a template still needs updating.
5. Once both tests pass, check **Require email verification** when creating the first shared code. If a code is already in use, run [enable-email-verification.sql](supabase/enable-email-verification.sql) in the Supabase SQL Editor to keep it, then reload the Cup. If delivery later stops, follow the rollback comment in that file. Replacing a code in the commissioner panel invalidates the old code.

Verification applies to future shared-code registrations. Individual private invitations still work as an exception. Existing cards and receipts are unchanged. A changed contact address loses its verified marker. Removing a Cup profile leaves the separate Supabase Auth account in place. Send the shared group message yourself. Automatic receipts require the separate mail job.

**Between seasons** — Export final standings and keep a private database backup. Free Supabase projects [can pause during inactivity](https://supabase.com/docs/guides/platform/free-project-pausing). Before invitations go out, check the project, domain renewal, [Resend quotas](https://resend.com/docs/knowledge-base/account-quotas-and-limits) and both test emails.

## Set up a new project

1. Open [Supabase](https://supabase.com/dashboard) and create a dedicated project. Store the database password privately. Enable the Data API with the public schema available. Leave `heembrock_private` out of exposed schemas.
2. Open [setup.sql](supabase/setup.sql) in GitHub and use **Copy raw file**. In the Supabase project, select **SQL Editor → New query**, paste the entire file and select **Run**. Save the first result, `private_commissioner_key`, in a password manager. The ordinary setup script will not display it twice. Do not add the result to the repository.
3. Check that the database is ready. In a separate SQL query, run the following. Expect a cutoff and an empty board before players join.

   ```sql
   select public.heembrock(
     '{"action":"public","season":"2026-27-v2"}'::jsonb
   );
   ```

4. Open **Connect** in Supabase. Copy the Project URL and the **publishable** key starting with `sb_publishable_`. Edit [docs/config.js](docs/config.js) using the pencil in GitHub, paste those two values inside the empty quotes and commit the change to `main`. Never put a database password, `sb_secret_`, `service_role` or commissioner key here.
5. Go to [Settings → Pages](https://github.com/brandonlines/Heembrock-Cup/settings/pages). Choose **Deploy from a branch**, **main**, **/(root)** or **/docs**, then **Save**. When the deployment finishes, open [the Cup](https://www.heembrock-cup.ca/).
6. Look for **Online pool** in the footer. **Preview mode** means no configuration is present. **Check connection** usually means the URL, key, Data API access or SQL installation needs attention. Reload after a new deployment.
7. Follow **Open registration** above to generate a shared code and join as a player.

## Running the pool

- Use **Pause sign-ups** to stop new shared-code registrations. Replacing the code also invalidates the old code. Neither action changes existing private links or the deadline.
- The commissioner sees pending and submitted cards, including private contact details. Use **Exclude** to block a card from submitting and remove it from rankings and scoring exports. **Restore** reinstates the card. Neither action alters submitted picks. As a playing commissioner, consider locking your own picks before viewing other players’ exports.
- If a player loses their private return link, verify their identity before using **Replace link**. The old link stops working. A replacement preserves submitted picks and the receipt, as well as server-synced picks. Unsynced changes stay on the old device. **Create individual invitation** is still available for exceptions.
- Review the final cutoff and early-game rules before sending links. Game times are Eastern. The initial cutoff is Friday, December 18, 2026 at 11 a.m. ET. A reason is required to close or extend the window. Started games stay closed. If the deadline moves past a playoff kickoff, record the advancing team before accepting cards that depend on that result.
- Saturday’s Celebration Bowl is an automatic point for every on-time card. Each Tuesday bowl has a one-point floor and earns two instead for a correct pick received before its own kickoff. Wednesday and later games earn one point for a correct pick received before kickoff. Enter results under **Game results**. Each VOID game scores zero. Games feeding a playoff round require an advancing team.
- Playoff picks follow the bracket. Changing a winner removes impossible later picks. The closest prediction of the combined championship points including overtime wins a tie. Equal distances share the place.
- Submissions are permanent. Use the receipt to check a card. The commissioner’s detailed entry export includes private emails, timestamps, picks and bonus scores. Keep the CSV out of GitHub. Group messages remain manual. Verified contacts receive automatic receipts when mail is active.
- A shared-code registration starts with a private profile. Individual invitations can enter without one. Public display is off by default. Opt-in publishes only display name, points, place and, once available, tiebreak distance. Private entries affect the rankings. Profile deletion removes the current name, email and public listing. It leaves the card, receipt, a salted fingerprint of the original name and email for duplicate checks, previous exports and backups intact.
- **History** includes 2023 results and a provisional 2024 table without the championship result. Initials may repeat. Paste initials and scores in the commissioner panel. The optional third column links confirmed players as described above. Get permission before archiving new participants.

## Maintenance

A blank [config.js](docs/config.js) lets you try the UI in practice mode without submitting anything. Pool requests use one Supabase RPC. Optional email checks also use Supabase Auth. The database performs time checks, validates the playoff bracket and prevents edits and duplicate entries. The database stores hashes of the shared code, private card links and commissioner key. If the commissioner key is lost, run [reset-commissioner.sql](supabase/reset-commissioner.sql) in the SQL Editor. This immediately invalidates the previous key.

Use a dedicated project and limit access to its dashboard. Keep unrelated, untrusted scripts off the site’s origin. Review GitHub and Supabase account access, backups and retention before collecting personal information. A shared code restricts registration to people who know it. Duplicate name and email pairs are rejected. Different names or addresses can still register, so review the roster and exclude unauthorized cards.

For local tests, use Node.js 22 or newer, run `npm ci`, then `npm test`. The production site needs no npm dependencies or build. Tests simulate Auth, the scheduler, Vault and the HTTP transport. They never call real providers. The tests exercise a disposable PostgreSQL database using PGlite. The simulated date is injected into the test database only. Do not modify the schedule in a live season. Use a new database for a new season.

[Supabase public keys](https://supabase.com/docs/guides/api/api-keys) · [Database functions](https://supabase.com/docs/guides/database/functions) · [GitHub Pages publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
