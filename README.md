# James Heembrock Cup

Straight-up college football picks for the 2026–27 bowl season. GitHub Pages serves the files under [docs](docs/). Supabase Postgres stores invitations, optional profiles, sealed entries, results, settings and past standings.

## Connect the pool

1. Open [Supabase](https://supabase.com/dashboard) and create a dedicated project. Store the database password privately. Enable the Data API with the public schema available. Leave `heembrock_private` out of exposed schemas.
2. Open [setup.sql](supabase/setup.sql) in GitHub and use **Copy raw file**. In the Supabase project, select **SQL Editor → New query**, paste the entire file and select **Run**. Save the first result, `private_commissioner_key`, in a password manager. The ordinary setup script will not display it twice. Do not add the result to the repository.
3. Check that the database is ready. In a separate SQL query, run the following. Expect a cutoff and an empty board before players join.

   ```sql
   select public.heembrock(
     '{"action":"public","season":"2026-27-v2"}'::jsonb
   );
   ```

4. Open **Connect** in Supabase. Copy the Project URL and the **publishable** key starting with `sb_publishable_`. Edit [docs/config.js](docs/config.js) using the pencil in GitHub, paste those two values inside the empty quotes and commit the change to `main`. Never put a database password, `sb_secret_`, `service_role` or commissioner key here.
5. Go to [Settings → Pages](https://github.com/brandonlines/Heembrock-Cup/settings/pages). Choose **Deploy from a branch**, **main**, **/docs**, then **Save**. When the deployment finishes, open [the Cup](https://brandonlines.github.io/Heembrock-Cup/).
6. Look for **Online pool** in the footer. **Preview mode** means no configuration is present. **Check connection** usually means the URL, key, Data API access or SQL installation needs attention. Reload after a new deployment.
7. From the main page, open **Commissioner**, enter the private commissioner key, and use **Create invitation** for your own card. Copy the link while displayed. Open it in another browser, save a private profile, and reopen the same link to verify the profile. Save the actual submission for your real picks. Each invitation accepts only one submission.

## Running the pool

- Send a unique private link per person. Keep a private record of which random card ID belongs to whom. A link works like a password. A replacement invalidates the old link, keeps any submission and does not transfer an unsent draft.
- Review the final cutoff and early-game rules before sending links. Game times are Eastern. The initial cutoff is Friday, December 18, 2026 at 11 a.m. ET. A reason is required to close or extend the window. Started games stay closed. If the deadline moves past a playoff kickoff, record the advancing team before accepting cards that depend on that result.
- Saturday’s Celebration Bowl is an automatic point for every on-time card. Each Tuesday bowl has a one-point floor and earns two instead for a correct pick received before its own kickoff. Wednesday and later games earn one point for a correct pick received before kickoff. Enter results under **Game results**. Each VOID game scores zero. Games feeding a playoff round require an advancing team.
- Playoff picks follow the bracket. Changing a winner removes impossible later picks. The closest prediction of the combined championship points including overtime wins a tie. Equal distances share the place.
- Submissions are permanent. Use the receipt to check a card. Commissioner CSV exports include private emails, timestamps, picks and bonus scores. Keep the CSV out of GitHub. The site does not send email.
- A profile is optional. Public display is off by default. Opt-in publishes only display name, points, place and, once available, tiebreak distance. Private entries affect the rankings. Profile deletion removes the current name, email and public listing. It leaves the card, receipt, private link, previous exports and backups intact.
- **History** includes 2023 results and a provisional 2024 table without the championship result. Initials may repeat. Paste past tables as two columns without headers in the commissioner panel. Only initials and scores are sent for historical entries. Get permission before archiving new participants.

## Maintenance

A blank [config.js](docs/config.js) lets you try the UI in practice mode without submitting anything. Live requests use one Supabase RPC. The database performs time checks, validates the playoff bracket and prevents edits and duplicate entries. Only hashes of the invitation and commissioner keys are stored. If the commissioner key is lost, run [reset-commissioner.sql](supabase/reset-commissioner.sql) in the SQL Editor. This immediately invalidates the previous key.

Use a dedicated project and limit access to its dashboard. Keep unrelated, untrusted scripts off the site’s origin. Review GitHub and Supabase account access, backups and retention before collecting personal information. This is an invitation-only family pool and does not verify a person’s real-world identity.

For local tests, use Node.js 22 or newer, run `npm ci`, then `npm test`. The production site needs no npm dependencies or build. The tests exercise a disposable PostgreSQL database using PGlite. The simulated date is injected into the test database only. Do not modify the schedule in a live season. Use a new database for a new season.

[Supabase public keys](https://supabase.com/docs/guides/api/api-keys) · [Database functions](https://supabase.com/docs/guides/database/functions) · [GitHub Pages publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
