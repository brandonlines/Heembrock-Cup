# James Heembrock Cup

[Open the Cup](https://brandonlines.github.io/Heembrock-Cup/) for the 2026–27 bowl season. GitHub Pages serves the site. Supabase Postgres stores registrations, profiles, sealed entries, results, settings and past standings.

## Upgrade the existing pool

1. Copy the complete updated [setup.sql](supabase/setup.sql) using **Copy raw file**. In your existing Supabase project open **SQL Editor → New query**, paste and run it once. Expect **Already set up. Shared access is installed. Your commissioner key is unchanged.** Existing invitations, scores, settings, profiles and receipts carry forward. Leave your current website config and Pages settings alone.
2. Reload [the Cup](https://brandonlines.github.io/Heembrock-Cup/). In the footer, open **Commissioner** and sign in with your existing private key. Select **Create shared code → Generate code**. Leave verification off unless you have set up email delivery below.
3. Select **Copy group message** and save it privately. The message contains the public URL, the shared code and the deadline. You can send the same message to the whole group. The code is shown only once. Replace it if lost or shared too widely.
4. Select **Join as a player** for your own card. Already have a card? Reopen its private link and select **Commissioner** there. Use **My picks** and **Manage pool** to switch roles. Signing out of Commissioner leaves your player card open. Commissioner access expires on reload or after 15 minutes of inactivity.

## Joining and returning

1. Open the public link, choose **Join pool**, enter the shared code, a display name and an email. Family members can share a mailbox with distinct names. Public listing is off by default. Email is a private contact address. With verification off, anyone who knows the code can register with a name and email.
2. **Save your private return link** when it appears. Anyone with that link can access that card and edit its profile. Only share the group message with the pool. Use **My profile → Save my private link** to copy your link again. No personal links are emailed automatically.
3. Make your picks, enter the championship tiebreaker, then review and submit. A draft stays in the current browser. A successful submission shows a receipt and locks your picks permanently. The private link retrieves your submitted card on other devices.
4. For another person on the same device, use **My profile → Switch player**. Save the first link before switching. For better privacy use separate browser profiles. Private links may remain in browser history.

## Optional email verification

Use **Commissioner → Email setup & test** to open the correct Supabase project settings and check email delivery before changing registration. The Cup never needs an SMTP password or a mail provider key. Enter those only in [Supabase SMTP Settings](https://supabase.com/dashboard/project/_/auth/smtp).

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

Verification applies to future shared-code registrations. Individual private invitations still work as an exception. Existing cards and receipts are unchanged. A changed contact address loses its verified marker. Removing a Cup profile leaves the separate Supabase Auth account in place. The shared group email and submission receipts are not emailed automatically.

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
5. Go to [Settings → Pages](https://github.com/brandonlines/Heembrock-Cup/settings/pages). Choose **Deploy from a branch**, **main**, **/(root)** or **/docs**, then **Save**. When the deployment finishes, open [the Cup](https://brandonlines.github.io/Heembrock-Cup/).
6. Look for **Online pool** in the footer. **Preview mode** means no configuration is present. **Check connection** usually means the URL, key, Data API access or SQL installation needs attention. Reload after a new deployment.
7. Follow steps 2–4 of **Upgrade the existing pool** above to generate a shared code and join as a player.

## Running the pool

- Use **Pause sign-ups** to stop new shared-code registrations. Replacing the code also invalidates the old code. Neither action changes existing private links or the deadline.
- The commissioner sees pending and submitted cards, including private contact details. Use **Exclude** to block a card from submitting and remove it from rankings and scoring exports. **Restore** reinstates the card. Neither action alters submitted picks. As a playing commissioner, consider locking your own picks before viewing other players’ exports.
- If a player loses their private return link, verify their identity before using **Replace link**. The old link stops working. A replacement preserves submitted picks and the receipt, while unsent drafts remain on the original device under the old link. **Create individual invitation** is still available for exceptions.
- Review the final cutoff and early-game rules before sending links. Game times are Eastern. The initial cutoff is Friday, December 18, 2026 at 11 a.m. ET. A reason is required to close or extend the window. Started games stay closed. If the deadline moves past a playoff kickoff, record the advancing team before accepting cards that depend on that result.
- Saturday’s Celebration Bowl is an automatic point for every on-time card. Each Tuesday bowl has a one-point floor and earns two instead for a correct pick received before its own kickoff. Wednesday and later games earn one point for a correct pick received before kickoff. Enter results under **Game results**. Each VOID game scores zero. Games feeding a playoff round require an advancing team.
- Playoff picks follow the bracket. Changing a winner removes impossible later picks. The closest prediction of the combined championship points including overtime wins a tie. Equal distances share the place.
- Submissions are permanent. Use the receipt to check a card. Commissioner CSV exports include private emails, timestamps, picks and bonus scores. Keep the CSV out of GitHub. The site does not email group invitations or receipts.
- A shared-code registration starts with a private profile. Individual invitations can enter without one. Public display is off by default. Opt-in publishes only display name, points, place and, once available, tiebreak distance. Private entries affect the rankings. Profile deletion removes the current name, email and public listing. It leaves the card, receipt, private link, a salted fingerprint of the original name and email for duplicate checks, previous exports and backups intact.
- **History** includes 2023 results and a provisional 2024 table without the championship result. Initials may repeat. Paste past tables as two columns without headers in the commissioner panel. Only initials and scores are sent for historical entries. Get permission before archiving new participants.

## Maintenance

A blank [config.js](docs/config.js) lets you try the UI in practice mode without submitting anything. Pool requests use one Supabase RPC. Optional email checks also use Supabase Auth. The database performs time checks, validates the playoff bracket and prevents edits and duplicate entries. The database stores hashes of the shared code, private card links and commissioner key. If the commissioner key is lost, run [reset-commissioner.sql](supabase/reset-commissioner.sql) in the SQL Editor. This immediately invalidates the previous key.

Use a dedicated project and limit access to its dashboard. Keep unrelated, untrusted scripts off the site’s origin. Review GitHub and Supabase account access, backups and retention before collecting personal information. A shared code restricts registration to people who know it. Duplicate name and email pairs are rejected. Different names or addresses can still register, so review the roster and exclude unauthorized cards.

For local tests, use Node.js 22 or newer, run `npm ci`, then `npm test`. The production site needs no npm dependencies or build. The tests exercise a disposable PostgreSQL database using PGlite. The simulated date is injected into the test database only. Do not modify the schedule in a live season. Use a new database for a new season.

[Supabase public keys](https://supabase.com/docs/guides/api/api-keys) · [Database functions](https://supabase.com/docs/guides/database/functions) · [GitHub Pages publishing](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
