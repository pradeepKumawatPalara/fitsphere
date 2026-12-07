# Runbook

- Status: Draft
- Owner: Project owner (D-01)
- Last updated: 2026-11-24 (D-126: "The reference lists' versions", migration 0038, the egress note under
  Monitoring). 2026-11-16 (D-104: "The iOS app", the EAS profiles `ios-simulator` and
  `production`). 2026-11-13 (D-101: the first deploy, the test APK's EAS profile `preview`). Earlier
  the same day (D-101: the API on Cloud Run for the beta, `HOST`, the image, "The API on Cloud Run"). 2026-10-30 (Settings slice, step 2: `SUPABASE_SECRET_KEY`, D-31). Earlier the
  same day (the dashboard paths still to confirm, with what Supabase's docs say).
  2026-10-29 (Meal logging slice: `OFF_CONTACT`; meal photo storage)

Only verified operational steps belong here (`docs/pre-development-guide.md` §5.10). Procedures
not yet known are marked *Not yet written* rather than guessed. D- numbers refer to
[`owner-decisions-2026-10-27.md`](../product/owner-decisions-2026-10-27.md).

Hosting is decided: Supabase in Mumbai on the Free plan (ADR-0002, ADR-0003, D-16, D-17); the
API runs on the developer's PC until Q-087 is settled. For the beta (D-101, Q-087 answered for
the API), the API runs on Google Cloud Run in Singapore (`asia-southeast1`), beside the development
Supabase project, which is in Singapore too; both move to Mumbai before the release. See "The API on
Cloud Run".

## Local setup
For the Skeleton slice on Windows 11. Steps come from the official pages listed under
"References (local setup)", checked 2026-10-27. **None has been run on the owner's PC yet:**
mark each one verified, with the date, the first time it works, and correct it if it does not.
Commands that need the monorepo (install, run, test) are added when the Skeleton creates it.

### What is needed
| Item | Version or plan | Why |
|---|---|---|
| Node.js | **26 LTS** (Active LTS from 2026-10-28 on the Node.js release schedule). 24 LTS (maintenance until 2028-04-30) also works | API, tools, Expo CLI. Expo SDK 58 needs Node 22.13 or later |
| Git | Any recent version | Repository |
| EAS CLI | 26.0.0 or later, installed globally | Android development builds on EAS (D-19) |
| `cloudflared` | Latest release, from Cloudflare's GitHub releases (`cloudflared-windows-amd64.msi`). It does not update itself on Windows | The development tunnel to the API (D-19 answer 6, step 8). No Cloudflare account |
| Android platform-tools (`adb`) only | Any recent version | The "USB + adb" checks (D-19). No Android Studio, JDK, Android SDK or emulator |
| An Android phone | The owner's OnePlus Nord CE4, with a USB cable that carries data | Every device check (D-19). The lowest-end phone available for ADR-0001 step 6 |
| An iPhone (D-104) | The owner's, on iOS 15.1 or later, with the TestFlight app | The iOS checks IOS-01 to IOS-15 (`docs/plans/ios-app.md`) |
| Apple Developer Program (D-104) | US$99 a year (C-008; confirm on Apple's site), an Apple ID with two-factor sign-in | TestFlight and the App Store ("The iOS app") |
| Supabase account | Free plan, project in South Asia (Mumbai) | Database and sign-in (ADR-0002, ADR-0004) |
| Expo account | Free plan: 15 Android builds a month, iOS builds counted apart | Android development builds and the development server's tunnel (D-19); iOS builds, the compile check included (D-104, "The iOS app"). Post-MVP (D-20): push credentials (ADR-0001 step 7) |
| Firebase project | Free | **Post-MVP (D-20, backlog B-23)**, not needed for the Skeleton: FCM credentials for push on Android (ADR-0001 step 7, D-13 answer 9, ADR-0004 rule 6) |
| PostgreSQL 17 on the PC | Installed natively for Windows, not in Docker (owner's choice, D-18 answer 14) | Integration, authorization and database tests; Supabase's current default is PostgreSQL 17 |
| A password manager | Any | Where secret values are kept (see "Secrets on the PC") |

Not needed for the Skeleton: Resend and a domain (the Release slice, D-20), or a Google Cloud billing
account (Q-087).

### Owner's PC, checked 2026-10-28
Read-only checks from VS Code; nothing was installed or changed.
- Node 24.21.0 and npm 11.19.0: usable (24 LTS).
- `origin` is the GitHub repository; `main` tracks `origin/main`.
- A JDK, the Android SDK and an emulator are installed, but are no longer needed (D-19). The
  `platform-tools` entry in the user `Path` is set; VS Code terminals see it only after VS Code
  is restarted.
- No PostgreSQL yet; the owner chose a native install of PostgreSQL 17 (D-18 answer 14). Docker
  Desktop is installed but is not used for the test database.
- IPv6 works, but nothing needs it: every script connects through the session pooler
  (`DATABASE_URL`, owner's decision, 2026-10-28).
- Not stated by the owner: a real Android phone, a password manager, a Firebase project.

### 1. Node.js and Git
1. In PowerShell, run `node --version` and `git --version`.
2. If Node is not 26.x or 24.x, install Node 26 LTS from nodejs.org, then open a new terminal and
   check again. If nodejs.org does not yet label 26 as LTS, use 24 LTS and update this line.

### 2. EAS CLI and the development build (D-19)
Android builds run on EAS, in the cloud: no Android Studio, JDK, Android SDK or emulator is
needed. The Expo account comes first (step 4). *Not yet verified on the owner's PC.*
1. Install EAS CLI: `npm install --global eas-cli`, then `eas --version` (26.0.0 was current on
   2026-10-28; `apps/mobile/eas.json` requires at least that). Without the global install,
   `npx eas-cli@26` in place of `eas` works the same; the first build was started that way.
2. Sign in: `eas login`, then `eas whoami`. The development server's tunnel needs the same
   sign-in: from `apps/mobile`, `npx expo whoami` must show the same account; if it does not, run
   `npx expo login`.
3. Once, **from `apps/mobile`**: `eas init`. It creates the EAS project and writes its ID and
   account into `apps/mobile/app.json` (`extra.eas.projectId`, `owner`). Commit that change;
   neither is a secret. Run from the repository root, it creates a second `app.json` there
   instead (seen 2026-10-28).
4. Build only when native code changes (Skeleton plan, decision 8); Claude Code asks first. From
   `apps/mobile`: `eas build --platform android --profile development`. The free plan allows 15
   Android builds a month, in a low-priority queue, so a build may wait. At the end, the command
   prints a link and a QR code.
5. Install: open the link, or scan the QR code, on the phone; download the app; when Android
   asks, allow the browser to install apps. Reinstalling the same build later from the same link
   does not use a build.
6. Optional check of what EAS uploads: `eas build:inspect --platform android --stage archive
   --output <an empty folder outside the repository>`. `apps/mobile/.env` must not be in it:
   EAS CLI leaves out what `.gitignore` excludes.

### 3. The phone over USB (only for "USB + adb" checks)
Android's platform-tools (`adb`) is the only Android tool kept (D-19). If it ever needs
reinstalling, use Android's standalone "SDK Platform Tools" download and add its folder to the
user `Path`.
1. On the phone: **Settings › About phone** (Samsung: **Settings › About phone › Software
   information**) → tap **Build number** seven times until "You are now a developer!".
2. **Settings › Developer options** → turn on **USB debugging**.
3. Connect the phone with a data cable and accept the "Allow USB debugging?" prompt on the phone.
4. Run `adb devices`; the phone must be listed as `device`. If it is missing or `unauthorized`,
   install the phone maker's USB driver for Windows (Android's "Install OEM USB drivers" page)
   and accept the prompt again.

**Copy the phone's database off the phone (Skeleton step 8, ADR-0007 step 6).** Development
builds are debuggable, which `run-as` needs. The file holds synthetic test data only. In
PowerShell, from any folder outside the repository:
1. `cmd /c "adb exec-out run-as com.fitsphere.app cat files/SQLite/fitsphere.db > fitsphere-copy.db"`
   (through `cmd`, because PowerShell 5.1 changes binary output when it redirects it).
2. `[Text.Encoding]::ASCII.GetString((Get-Content .\fitsphere-copy.db -Encoding Byte -TotalCount 15))`
   An unencrypted SQLite file starts with `SQLite format 3`; an encrypted one shows random
   characters. A SQLite viewer, if one is installed, reports that the file is not a database.
3. Delete the copy: `Remove-Item .\fitsphere-copy.db`.

### 4. Accounts and two-factor sign-in
Turn on two-factor sign-in for every account below as soon as it exists (ADR-0002 step 1,
ADR-0004 rule 8, D-16):
- **GitHub** — the repository and GitHub Actions. On GitHub Free, private repositories get 2,000
  Actions minutes a month; public repositories are free.
- **Supabase** — create an organization, then the project in step 5.
- **Expo** — needed for EAS Build (the Android development builds, D-19) and for the development
  server's tunnel. Post-MVP (D-20): the iOS simulator build, which needs no Apple account, and
  push credentials.
- **Firebase** (Google account) — post-MVP (D-20, backlog B-23); not needed for the Skeleton. A
  project used only for FCM push credentials. The steps follow
  Expo's push notification setup guide and are written here once done; they were not part of
  the docs check on 2026-10-27. The FCM service-account key is a secret: upload it to Expo's
  credentials, keep it in the password manager, never in the repository.

### 5. Supabase development project
A Free project pauses after 1 week without activity ("Supabase project paused" below), so create
it when the Skeleton's database step starts.
1. Create a project named `fitsphere-dev` in **South Asia (Mumbai)** on the Free plan. Let the
   dashboard generate the database password and save it straight into the password manager.
2. **Data API:** turn off **Enable Data API** (ADR-0002). The checks that Supabase's REST
   endpoints return nothing and that Auth still works are device checks in the Skeleton
   (Supabase's docs do not say whether Auth works with it off).
3. **Authentication settings for the Email provider** (menu names may differ; record the actual
   path here):
   - **Confirm email** on (the default on hosted projects): an unverified account cannot sign
     in (Q-080 MVP default).
   - **Email OTP Expiration:** keep the default of 3,600 seconds (1 hour). It also covers reset
     links. Q-080 asks for 24 hours or less.
   - **Minimum password length: 8**, with no character-type rules (D-18 answer 14). Supabase's
     docs do not state its default and say anything under 8 is not recommended. Leaked-password
     protection needs the Pro plan, so it is not available.
4. **Confirm phone:** turn it on too, even though phone sign-in stays off. Supabase's sign-up
   reference says it returns an obfuscated user for an already-registered email only when both
   Confirm email and Confirm phone are on; otherwise it answers "User already registered", which
   reveals the address (T-01, REQ-ACC-010). The Skeleton checks this (ADR-0004 step 2).
5. **JWT signing keys:** check that the current key is an asymmetric key (ES256 recommended). The
   API verifies tokens with the keys published at
   `https://<project-ref>.supabase.co/auth/v1/.well-known/jwks.json`, which lists no keys while
   the project uses the legacy shared secret. If it does, create an ES256 key and rotate to it.
   Supabase's docs disagree on which kind new projects get, so check rather than assume.
6. **Redirect URLs:** add `fitsphere://**` so links in sign-in emails can open the app
   (`fitsphere` is the app's link scheme, set in the Skeleton).
7. **API keys:** use the new **publishable** key (`sb_publishable_…`) in the app. The **secret**
   key (`sb_secret_…`) is for servers only: from the Settings slice, the API uses it for one call,
   deleting a user's sign-in account when they delete their account (D-31 answer 4). Create a
   secret key for the API under Settings → API Keys, keep it in the password manager, and put it
   only in `apps/api/.env` as `SUPABASE_SECRET_KEY` (later a Cloud Run secret). Supabase's
   API-keys guide says a secret key goes on the `apikey` header, never as a Bearer token, and
   that Supabase refuses it from a browser. Supabase is retiring the legacy `anon` and
   `service_role` keys by the end of 2026, so neither is used.
8. **Connection strings** (Connect button), saved in the password manager:
   - **Session pooler** (port 5432): `DATABASE_URL`, used on the PC by the API, the migrations
     and `db:growth`. The shared pooler works over IPv4.
   - **Direct connection**: not used. The owner decided on 2026-10-28 that the migrations use
     the session pooler too, so there is one database connection string.
   - The **transaction pooler** (port 6543, the same address otherwise) is for Cloud Run (D-101).
     It does not support prepared statements: `npm run check:pooler -w @fitsphere/api` checks,
     read only, that the API's kinds of query work through it. Never run `migrate` through it:
     the migrations hold a lock for the whole run, which needs the session pooler.
9. **Meal photo storage** (Meal logging slice; ADR-0002 rules 3 and 4). Menu names may differ;
   record the actual path here.
   - **Storage → New bucket:** name it (for example `meal-photos`) and put the name in
     `STORAGE_BUCKET`. **Public bucket off.** Restrict the file size to **1 MB** and the allowed
     types to **`image/jpeg`**.
   - **Storage → Settings → S3 Connection:** turn the S3 connection on. Supabase's docs say
     presigned links need it: "To enable this feature, enable the S3 connection via S3 protocol
     in the Settings page for Supabase Storage." Copy the **endpoint** into
     `STORAGE_S3_ENDPOINT` and the **region** into `STORAGE_S3_REGION`.
   - **New access key:** save the access key ID and the secret into the password manager, then
     into `STORAGE_S3_ACCESS_KEY_ID` and `STORAGE_S3_SECRET_ACCESS_KEY`. Supabase's docs say these
     keys "provide full access to all S3 operations across all buckets and bypass RLS policies":
     server only, never in the app.
   - Copy the five names exactly from `apps/api/.env.example`: the four connection names contain
     `_S3_`, `STORAGE_BUCKET` does not. With any of them missing, the API answers 503 for photo
     links, and `check:storage` stops and lists the six names it needs (the five and
     `SUPABASE_URL`).
   - Run `npm run check:storage -w @fitsphere/api`; every line should say PASS.

   **Done on `fitsphere-dev` (Mumbai), 2026-10-29 (owner).** Storage is configured and checked
   from the PC; the checks with a real photo on the phone are still pending (below). The menu
   paths are not recorded yet ("Dashboard paths still to confirm", below).
   - **Bucket:** `meal-photos`, private (Public bucket off), file size limit 1 MB, allowed type
     `image/jpeg`. Its name is in `STORAGE_BUCKET`.
   - **S3 connection:** on; its endpoint and region are in `STORAGE_S3_ENDPOINT` and
     `STORAGE_S3_REGION`.
   - **Credentials:** an S3 access key, used by the API only; its ID and secret are in
     `STORAGE_S3_ACCESS_KEY_ID` and `STORAGE_S3_SECRET_ACCESS_KEY` in `apps/api/.env` on the PC,
     never in the app or the repository.
   - **`npm run check:storage -w @fitsphere/api`, on the PC with the Data API off: 8 of 8 PASS,
     exit code 0.** It wrote one small synthetic file under `checks/` and removed it:
     - upload with an upload link: HTTP 200;
     - viewing links last at most 5 minutes: `X-Amz-Expires=300`;
     - read back with a viewing link: HTTP 200, same bytes;
     - no reading without a link (private bucket): HTTP 400;
     - only JPEG accepted (bucket rule): HTTP 415;
     - files over 1 MB refused (bucket rule): HTTP 413;
     - an expired viewing link (signed for 1 second, used after 3) stops working: HTTP 400;
     - removed, the file is gone: HTTP 404.
   - **Not checked against Supabase:** the upload links' 10 minutes (600 seconds, D-27). The API
     sets it, and its unit tests check it (`apps/api/src/storage/mediaStorage.test.ts`).
   - **Pending, on the phone** (new development build; meal-logging slice plan, phone check 5): a
     real photo's ~200 KB copy and thumbnail in the bucket, no location data in the photo, the
     photo shown in the app, and its files gone after a removal syncs.

   Also recorded in ADR-0002, "Validation results".

**Done on `fitsphere-dev`, 2026-10-28 (owner)**, with the dashboard's menu paths:
- Items 3 and 4: **Authentication → Sign In / Providers → Email**. Confirm email is on, the
  link expiry is left at 1 hour and the minimum password length is 8. Phone sign-in is off and
  Confirm phone is not turned on; `npm run check:signup` (ADR-0004 step 2) shows whether item 4
  is still needed.
- Item 5: **Project Settings → JWT Keys**. The current key is ECC (P-256). The legacy shared
  secret (HS256) is under "Previously used keys", not revoked.
- Item 6: **Authentication → URL Configuration**. `fitsphere://**` is added; the Site URL is
  unchanged.
- Item 2: Enable Data API is off and `check:data-api` passed; the menu path is not recorded yet
  (below).
- Migration `0001_skeleton.sql` is applied, and `db:growth` has been run (ADR-0003).

**Dashboard paths still to confirm (owner).** Nobody has recorded these paths from the dashboard.
Item 9's setup steps give the paths expected when they were written; item 2 gives none. The table
quotes Supabase's documentation, read on 2026-10-30. The documentation names two places for the S3
settings, a "Settings page for Supabase Storage" and an "S3 configuration page", so check rather
than assume. Next time you are in the dashboard, write each path in the last column exactly as the
dashboard shows it.

| Item | Setting | Supabase's documentation (read 2026-10-30) | Path in the dashboard |
|---|---|---|---|
| 2 | Enable Data API off | "Open the [Data API integration overview](https://supabase.com/dashboard/project/_/integrations/data_api/overview) in the Dashboard", then "Turn **Enable Data API** off." | Not recorded |
| 9 | The bucket `meal-photos` | "Go to the [Storage](https://supabase.com/dashboard/project/_/storage/buckets) page in the Dashboard", then "Click **New Bucket** and enter a name for the bucket." Where a bucket's file size limit and allowed types are set: not stated | Not recorded |
| 9 | S3 connection on | "enable the S3 connection via S3 protocol in the Settings page for Supabase Storage" | Not recorded |
| 9 | Endpoint and region | "copy the endpoint and region from the [S3 configuration page](https://supabase.com/dashboard/project/_/storage/s3)" | Not recorded |
| 9 | S3 access key | "generate a pair of credentials (Access Key ID and Secret Access Key)", the keys coming from "your [project settings](https://supabase.com/dashboard/project/_/storage/settings)" | Not recorded |

The links are the documentation's own; `_` stands for the project, so they name none. Also to
confirm: the S3 access key's ID and secret are saved in the password manager, as item 9 asks.
The record above does not say so yet. Write only menu paths here, never a key, an ID or any other
value.

Sign-in emails in the Skeleton come from Supabase's built-in sender, which delivers only to
members of the project's team, at most 2 emails an hour (`email_address_not_authorized` for
anyone else). Manual sign-up checks therefore use the owner's own team address and are paced
accordingly. Resend replaces it in the Release slice, before the MVP release (D-20; ADR-0004
rule 1).

### 6. Secrets on the PC
- Secret values live in two places only: the **password manager** (the record) and **`.env`
  files** on the PC that the code reads.
- `.env` files are never committed: `.gitignore` excludes `.env` and `.env.*` and allows only
  `.env.example`. Each package has a committed `.env.example` with the names below and no
  values.
- Expo builds every `EXPO_PUBLIC_` variable into the app in plain text, so only values that are
  safe to publish go there: the Supabase project URL and publishable key, and the API address.
  The database password and any secret key never go into the app.
- Since Expo SDK 58, Expo commands read `.env` but not variants such as `.env.test`; keep the
  app's values in `apps/mobile/.env`.
- Never paste secret values into chat, issues, commits, screenshots or logs. Claude Code is
  denied reading or writing `.env` files by the committed `.claude/settings.json`. This covers
  its file tools (Read, Grep, Glob, Edit, Write), not its shell commands, because Claude Code's
  sandbox is off.
- If a secret leaks: change it in the provider's dashboard first, then update the password
  manager and the `.env` file.

### 7. Install the code and run the checks
Verified on the owner's PC on 2026-10-28 (Node 24.21.0, npm 11.19.0). Run from the repository
root:

| Command | What it does |
|---|---|
| `npm install` | Installs every workspace (`apps/*`, `packages/*`) from `package-lock.json`. CI uses `npm ci` |
| `npm run lint` | ESLint over the whole repository |
| `npm run typecheck` | TypeScript checks in each workspace; no files are written |
| `npm test` | Unit tests in each workspace (Vitest) |
| `npm run test:integration` | Integration, authorization and database tests. They drop and recreate schema `app` in `TEST_DATABASE_URL` (from the environment, or else from `apps/api/.env`), and refuse a Supabase address |
| `npm run dev -w @fitsphere/api` | Runs the API at `http://127.0.0.1:3000` and restarts it on changes; reads `apps/api/.env` if it exists |
| `npm run migrate -w @fitsphere/api` | Applies new migration files from `apps/api/migrations/` to `DATABASE_URL`, each in one transaction; refuses a file that was edited after it was applied |
| `npm run db:growth -w @fitsphere/api` | Writes 10,000 synthetic weigh-ins to `DATABASE_URL` inside one transaction, prints the PostgreSQL version and the growth, then rolls everything back (R-005) |
| `npm run check:data-api -w @fitsphere/api` | Calls Supabase's auto-generated REST endpoint with the publishable key and prints PASS when it returns no data (ADR-0002 step 2) |
| `npm run check:storage -w @fitsphere/api` | Through the S3 connection, with the Data API off: uploads one small synthetic file with an upload link, reads it back with a viewing link (5 minutes), checks that it cannot be read without a link, that a non-JPEG and a file over 1 MB are refused, that an expired link stops working, and that removing it works. Prints status codes only (ADR-0002 steps 2 and 5) |
| `npm run exercises:import -w @fitsphere/api` | Loads `data/exercises/exercise-list.csv` and the library's review sheet `docs/data/exercise-library-sheet.csv` (D-67) into `app.exercises`, `data/exercises/speed-mets.csv` into `app.exercise_speed_mets` and `docs/data/exercise-library-details.csv` (D-81) into `app.exercise_details` on `DATABASE_URL` (after `migrate`; migrations 0016, 0017, 0022 and 0028). Checks the whole file first; imports nothing if a row is wrong; running it again gives the same table (`docs/data/exercise-list-sources.md`, D-50) |
| `npm run exercises:refresh -w @fitsphere/api` | The way to load the exercise files into a shared database (D-128): checks the files, backs up `app.exercises`, `app.exercise_speed_mets`, `app.exercise_details` and `app.reference_lists` to `backups/exercises/<UTC time>/`, stops if another table names a code the files drop (`-- --remap-references` points those rows at the kept exercise, from `data/exercises/merged-codes.csv`), imports, sets the time for one rep again, and checks the result. `-- --dry-run` backs up and reports only |
| `npm run exercises:backup -w @fitsphere/api` | Backs up the exercise tables on `DATABASE_URL` to `backups/exercises/<UTC time>/` and changes nothing (D-128) |
| `npm run exercises:restore -w @fitsphere/api -- backups/exercises/<UTC time>` | Puts such a backup back exactly, in one transaction; refuses a changed backup or one of another database (D-128) |
| `npm run exercise-details:convert -w @fitsphere/api -- "<file>"` | Writes `docs/data/exercise-library-details.csv` from the tab "All Exercises" of the owner's exercise library (kept outside the repository), each row checked against the review sheet; touches no database (D-81) |
| `npm run foods:import -w @fitsphere/api` | Loads `data/foods/ifct2017-foods.csv` into `app.foods` on `DATABASE_URL` (after `migrate`). Checks the whole file first; imports nothing if a row is wrong; running it again gives the same table (`docs/data/food-list-sources.md`) |
| `npm run check:signup -w @fitsphere/api -- <address>` | Calls Supabase Auth's sign-up directly with the publishable key for an address that already has an account, and prints PASS when the answer does not say it is registered (ADR-0004 step 2). It may send one email |

`TEST_DATABASE_URL` must be a URL, `postgres://postgres:<password>@localhost:5432/fitsphere_test`.
If the password holds `/`, `#`, `?`, `@`, `%` or a space, write those characters percent-encoded
(for example `/` as `%2F`), or give the local `postgres` user a password without them. Create the
database once with `createdb -U postgres fitsphere_test` (PostgreSQL's `bin` folder).

The API runs its TypeScript files directly on Node 24, with no build step. From Skeleton step 5 it
needs `DATABASE_URL`, `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY` in `apps/api/.env`; without
them it stops at start and names the missing ones. Every route except `/v1/health` needs a
Supabase access token. It listens only on
the PC's own loopback address, so nothing else on the network can reach it; how the phone reaches
it is step 8. Check: `http://127.0.0.1:3000/v1/health` in a browser shows
`{"status":"ok"}`. Use `127.0.0.1` rather than `localhost`: on this PC `localhost` resolves to the
IPv6 address `::1` first, which the API does not listen on, so some tools wait before falling
back. Stop the API with Ctrl+C in its terminal.

### 8. Running the app on the phone (D-19)
*Not yet verified on the phone.*
1. Start the development server: `npm run start -w @fitsphere/mobile`, which runs
   `expo start --dev-client --tunnel`. Expo CLI 58 uses Expo's own tunnel service, which needs
   the sign-in from step 2. It prints a QR code.
2. On the phone, scan the QR code with the camera, or open FitSphere and type the address the
   terminal shows. The app loads its code through the tunnel; a saved change shows on the phone
   without a new build.
3. While the tunnel runs, the development server has a public address. It serves the app's
   code, which holds only publishable `EXPO_PUBLIC_` values. Stop it with Ctrl+C when done.
4. If the tunnel fails ("Couldn't create a signed tunnel URL" or "Tunnel connection has been
   closed"), check https://status.expo.dev/ and restart the server. The CLI's own suggestion is
   `npx expo start --tunnel ngrok`, which uses ngrok instead.
5. **The API from the phone: a development tunnel** (D-19 answer 6, Q-093). Use it only while
   testing, with test data only, and close it when done. Its address is never committed: it
   goes only in `apps/mobile/.env`, which git ignores, and CI fails if a Quick Tunnel address is
   committed. The tunnel is Cloudflare's Quick Tunnel: no account, and a new address each run.
   Verified on the owner's phone on 2026-10-28 (Skeleton step 2: "API: ok").

   **One command** (D-22 answer 5; *not yet run on the owner's PC*): from the repository root,
   `npm run dev:phone`. It needs `apps/api/.env` and `apps/mobile/.env` filled in (step 6),
   `cloudflared` on the `PATH`, and the Expo sign-in from step 2.
   - It starts the API on `127.0.0.1:3000`, then the tunnel, and waits until the tunnel is
     connected.
   - It writes the tunnel's address into `apps/mobile/.env` as `EXPO_PUBLIC_API_URL`, keeping
     every other line, and checks `/v1/health` through the tunnel.
   - Then it starts the development server in the same terminal, with its QR code.
   - The API's and the tunnel's output go to `.dev-phone/api.log` and `.dev-phone/tunnel.log`,
     which git ignores. The script never prints the address.
   - **Stop:** Ctrl+C once. It stops all three and empties `EXPO_PUBLIC_API_URL`. It does the same
     when any of the three stops by itself, saying which one and where its log is.
   - It refuses to start if an API already answers on port 3000, or if `apps/mobile/.env` is
     missing.
   - If the window is closed instead, the address can stay in `.env`. The next run replaces it;
     otherwise, empty it by hand as in "Stop" below.

   **By hand** (the fallback), in three terminals from the repository root:
   1. The API: `npm run dev -w @fitsphere/api`. It listens on `127.0.0.1:3000` only.
   2. The tunnel: `cloudflared tunnel --url http://127.0.0.1:3000`. It prints an address of the
      form `https://<random-words>.trycloudflare.com`.
   3. In `apps/mobile/.env`, set `EXPO_PUBLIC_API_URL` to that address, with no trailing slash.
      Then start the development server, or restart it if it was running:
      `npm run start -w @fitsphere/mobile`.
   4. Check from the PC: `<address>/v1/health` in a browser shows `{"status":"ok"}`.

   **Stop**, after every test session:
   1. Ctrl+C in the tunnel's terminal. The address stops working at once.
   2. Ctrl+C in the API's and the development server's terminals.
   3. Empty `EXPO_PUBLIC_API_URL` in `apps/mobile/.env`, so an old address is never reused or
      copied.

   - While the tunnel runs, anyone who has the address can reach the API. Until Skeleton step 5
     that is only `GET /v1/health`; from step 5 on, every other route needs a valid sign-in
     token. The Supabase development project holds test data only.
   - Do not paste the address into issues, pull requests or chats. The app's screen shows it,
     so leave it out of screenshots.
   - Quick Tunnels have no uptime guarantee, allow up to 200 requests in flight (more get
     `429`), and do not support Server-Sent Events (Cloudflare's docs). The Skeleton needs none
     of these. If a tunnel stops working, stop it and start a new one; it gets a new address,
     so update `.env` and restart the development server.
6. **"USB + adb" checks** (Skeleton plan, decision 8): connect the phone as in step 3, run
   `adb reverse tcp:8081 tcp:8081`, and from `apps/mobile` start the server with
   `npx expo start --dev-client --localhost`. The app then loads its code over USB, which keeps
   working in airplane mode. Then run `adb reverse --list`: it must show only `tcp:8081`. If
   `tcp:3000` is listed, run `adb reverse --remove tcp:3000`, so the API cannot be reached over
   USB while the phone is offline. Afterwards, `adb reverse --remove-all`.
7. **Plain HTTP:** a development build is Gradle's debug build. The debug manifest that Expo
   generates allows plain HTTP; release builds do not. The tunnel's address is HTTPS, so the
   route to the API does not rely on this.
8. SQLite encryption (SQLCipher) needs a development build, not Expo Go, and fails silently when
   missing; the app checks at start that it is active (data model, "On the phone").
9. **Speed** (2026-11-16): the development build is much slower than a release build. Its
   JavaScript runs in development mode (React's checks, code not minified or precompiled, a debug
   build) and loads through Expo's tunnel; the API answers through Cloudflare's tunnel and the PC.
   A page opening late there is not by itself a bug. Judge speed on the test APK (`preview`
   profile; same app ID, so it replaces the development build), or start the development server
   with production JavaScript: add `--no-dev --minify` to the `start` script in
   `apps/mobile/package.json` for the test, then take them out. The dev menu's performance
   monitor shows a busy JavaScript thread as a low JS count while UI stays near 60. Since the same
   day, a screen out of view (a tab left, a screen under a page pushed over it) reads nothing from
   the phone after a save or sync, and reads once when it comes back into view
   (`apps/mobile/src/navigation/inViewRoute.tsx`, `useDataVersion`).

### References (local setup)
Checked 2026-10-27:
- Node.js release schedule: https://github.com/nodejs/Release (schedule.json) and https://nodejs.org/en/about/previous-releases
- Expo SDK versions: https://docs.expo.dev/versions/latest/
- Expo environment setup (Android, Windows, development build, local): https://docs.expo.dev/get-started/set-up-your-environment/
- Expo environment variables: https://docs.expo.dev/guides/environment-variables/
- Expo SQLite (SQLCipher): https://docs.expo.dev/versions/latest/sdk/sqlite/
- EAS simulator builds: https://docs.expo.dev/build-reference/simulators/
- EAS build profiles (`developmentClient`, `distribution`): https://docs.expo.dev/eas/json/ (checked 2026-10-28)
- EAS app versions (`appVersionSource`): https://docs.expo.dev/build-reference/app-versions/ (checked 2026-10-28)
- What EAS CLI uploads (`.gitignore`, `.easignore`): https://docs.expo.dev/build-reference/easignore/ (checked 2026-10-28)
- Cloudflare Quick Tunnels (no account, limits): https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/do-more-with-tunnels/trycloudflare/ (checked 2026-10-28)
- `cloudflared` downloads (Windows: GitHub releases, no automatic updates): https://developers.cloudflare.com/cloudflare-one/connections/connect-networks/downloads/ (checked 2026-10-28)
- Android developer options: https://developer.android.com/studio/debug/dev-options
- Android OEM USB drivers: https://developer.android.com/studio/run/oem-usb
- Supabase built-in email limits: https://supabase.com/docs/guides/auth/auth-smtp
- Supabase signing keys and JWKS: https://supabase.com/docs/guides/auth/signing-keys and https://supabase.com/docs/guides/auth/jwts
- Supabase API keys: https://supabase.com/docs/guides/api/api-keys
- Supabase Storage and the Data API, checked 2026-10-30 (step 5, items 2 and 9): S3 access keys,
  endpoint and region https://supabase.com/docs/guides/storage/s3/authentication; presigned links
  and the S3 connection https://supabase.com/docs/guides/storage/s3/compatibility; creating buckets
  https://supabase.com/docs/guides/storage/buckets/creating-buckets; file size limits
  https://supabase.com/docs/guides/storage/uploads/file-limits; turning off the Data API
  https://supabase.com/docs/guides/database/hardening-data-api
- Supabase email link expiry: https://supabase.com/docs/guides/auth/auth-email-passwordless
- Supabase password security: https://supabase.com/docs/guides/auth/password-security
- Supabase sign-up response for existing emails: https://supabase.com/docs/reference/javascript/auth-signup
- Supabase connection strings: https://supabase.com/docs/guides/database/connecting-to-postgres
- Supabase redirect URLs for apps: https://supabase.com/docs/guides/auth/native-mobile-deep-linking
- GitHub Actions billing: https://docs.github.com/en/billing/concepts/product-billing/github-actions

## Configuration names
Names only. Values live in the password manager and in `.env` files that are never committed.

| Name | Used by | What it holds | Secret? |
|---|---|---|---|
| `DATABASE_URL` | API, `migrate`, `db:growth` and `check:pooler` | PostgreSQL connection string: the session pooler on the PC; on Cloud Run, the secret `database-url`, the transaction pooler if `check:pooler` passes, else the session pooler (D-101). The migrations use the session pooler; there is no separate migration connection (owner's decision, 2026-10-28) | **Yes** (contains the database password) |
| `SUPABASE_URL` | API, `check:data-api`, `check:signup` and `check:storage` | `https://<project-ref>.supabase.co`. The API derives the token issuer and the signing-key address from it | No |
| `SUPABASE_PUBLISHABLE_KEY` | API | Sent to Supabase Auth when the API reads the signed-in user at account setup | No (safe to publish) |
| `SUPABASE_SECRET_KEY` | API | The secret key (`sb_secret_…`, step 5, item 7), used only to delete a user's sign-in account (D-31). Without it, Delete account answers "not available" and deletes nothing. Server only, never in the app, logs or tests | **Yes** |
| `HOST` | API | The address the API listens on. Leave it empty on the PC: the API then listens on `127.0.0.1` only, reached through the tunnel (step 8). The image sets `0.0.0.0` for Cloud Run (D-101) | No |
| `PORT` | API | Port the API listens on: 3000 when empty. `npm run dev:phone` sets it to 3000 for the API it starts; Cloud Run sets it (8080) | No |
| `LOG_LEVEL` | API | `info` by default | No |
| `STORAGE_S3_ENDPOINT`, `STORAGE_S3_REGION` | API, `check:storage` | Supabase Storage's S3 endpoint and region (step 5, item 9). Without all five storage names, photo links answer "not available" | No |
| `STORAGE_BUCKET` | API, `check:storage` | The private meal-photo bucket | No |
| `STORAGE_S3_ACCESS_KEY_ID` | API, `check:storage` | The S3 access key's ID | No, but kept in `.env` |
| `STORAGE_S3_SECRET_ACCESS_KEY` | API, `check:storage` | The S3 access key's secret: full access to every bucket, bypassing storage policies. Server only, never in the app | **Yes** |
| `OPENAI_API_KEY` | API | AI meal reading (D-115, ADR-0010): the owner's OpenAI project key, limited to the Responses API; the project's monthly spending limit is the cap. Without it, `POST /v1/ai/meal-parse` answers 503. Never printed, logged or committed. `npm run ai:check -w @fitsphere/api` sends about 30 made-up meals to the real model and prints the foods, time and tokens: it spends from the limit, so only on the owner's word | **Yes** |
| `OPENAI_MODEL` | API | The model the AI module asks; `gpt-6-luna` (ADR-0010) | No |
| `OFF_CONTACT` | API | A contact email address for the owner, sent to Open Food Facts in the User-Agent (`FitSphere/1.0 (<address>)`), as Open Food Facts asks. Without it, barcode lookups answer "not available right now" and nothing is sent | No, but kept in `.env` and never committed |
| `EXPO_PUBLIC_SUPABASE_URL` | App | Same value as `SUPABASE_URL` | No (built into the app) |
| `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | App | The publishable key | No (built into the app) |
| `EXPO_PUBLIC_API_URL` | App | Address of the API. During development, the tunnel's address while a tunnel runs, and empty otherwise (D-19 answer 6, step 8). `npm run dev:phone` writes and empties it; the tunnel's address is never committed. For the test APK, the Cloud Run service's address, in `apps/mobile/eas.json`'s `preview` profile (D-101) | No (built into the app's code) |
| `TEST_DATABASE_URL` | Tests | Local or CI PostgreSQL for integration tests; synthetic data only | No — a local test database, never the Supabase project |

Files with credentials, never committed. Both are for push, which is post-MVP (D-20, backlog
B-23); neither is needed for the Skeleton:
- the FCM service-account key (JSON) — a secret, kept in the password manager and uploaded to
  Expo's credentials;
- the app's Firebase configuration file (`google-services.json`) — kept out of the repository;
  it reaches the EAS build as an EAS environment variable of the file type.

GitHub Actions needs no secrets in the Skeleton: its tests use a PostgreSQL service container and
test signing keys made during the run.

## Deployment and rollback

### The API on Cloud Run
For the beta (D-101): the Google Cloud project `fitsphere-api`, region `asia-southeast1`
(Singapore, beside the Supabase project; both move to Mumbai before the release), service
`fitsphere-api`. Testers use demo accounts and made-up data only, until Legal's review (Q-049).
The free trial: the owner activates the full account before day 90 (about 1 February 2027), or
Cloud Run stops.

**The image, checked on the PC on 2026-11-13** (Docker Desktop, Docker 29.7). The `Dockerfile` at
the root builds it (`docker build -t fitsphere-api:local .`); `.dockerignore` lets only the root
package files, `apps/api` and `packages/shared` in, never an `.env` file or a test. The image held no
`.env` file and no phone app, and ran as `node`. With made-up settings, `GET /v1/health` answered
200, a request with no sign-in token 401, the log held the route and never the search text, and
`docker stop` ended it in about 1.5 seconds with exit code 0. The API's 306 integration tests
passed through PgBouncer 1.26 in transaction mode with prepared statements off, standing in for
Supabase's transaction pooler.

**First deploy: done by the owner on 2026-11-13** (D-101), service address
`https://fitsphere-api-163496400043.asia-southeast1.run.app`. Checked from the PC the same day:
`GET /v1/health` answered 200 `{"status":"ok"}`; `POST /v1/sync` and `GET /v1/foods` with no
sign-in token answered 401; an unknown path 404. Not recorded yet: which pooler `database-url`
holds, the log check (step 7) and step 8. Before that deploy, on the owner's word: steps 2 (migrate:
nothing to apply; both imports run from `main`). The steps:
1. Install the Google Cloud CLI, then `gcloud auth login` and `gcloud config set project fitsphere-api`.
2. The database, only at the owner's word, from the PC through the session pooler:
   `npm run migrate -w @fitsphere/api`, then `npm run foods:import -w @fitsphere/api` and
   `npm run exercises:import -w @fitsphere/api`.
3. `npm run check:pooler -w @fitsphere/api`. PASS: Cloud Run's `database-url` is the transaction
   pooler (the session pooler's address with port 6543). FAIL: it is the session pooler's address.
4. In Secret Manager, one secret each: `database-url`, `supabase-secret-key`,
   `storage-s3-access-key-id`, `storage-s3-secret-access-key` and (since D-115, AI meal reading)
   `openai-api-key`, the owner's OpenAI key limited to the Responses API. Give the Cloud Run runtime's
   service account **Secret Manager Secret Accessor** on them. Paste each value from the password
   manager into the console; never into a file in the repository, a saved command or chat.
5. At the root of a checkout of `main`, `gcloud meta list-files-for-upload` lists what the deploy
   uploads (`.gcloudignore`): no `.env` file, no `apps/mobile`, `data` or `docs`.
6. Deploy from the same folder (fill in the plain values from the table in "Configuration names"):
   ```
   gcloud run deploy fitsphere-api \
     --source . --region asia-southeast1 \
     --allow-unauthenticated \
     --cpu 1 --memory 512Mi --min-instances 0 --max-instances 2 \
     --set-env-vars HOST=0.0.0.0,LOG_LEVEL=info,SUPABASE_URL=...,SUPABASE_PUBLISHABLE_KEY=...,OFF_CONTACT=...,STORAGE_BUCKET=meal-photos,STORAGE_S3_ENDPOINT=...,STORAGE_S3_REGION=...,OPENAI_MODEL=gpt-6-luna \
     --set-secrets DATABASE_URL=database-url:latest,SUPABASE_SECRET_KEY=supabase-secret-key:latest,STORAGE_S3_ACCESS_KEY_ID=storage-s3-access-key-id:latest,STORAGE_S3_SECRET_ACCESS_KEY=storage-s3-secret-access-key:latest,OPENAI_API_KEY=openai-api-key:latest
   ```
   `--allow-unauthenticated` is right: the API checks every request's Supabase token itself (the
   access module, REQ-NFR-001); only `GET /v1/health` is public. Without `OPENAI_API_KEY`, AI meal
   reading answers 503 and everything else works.
7. Check: `https://<service-url>/v1/health` answers `{"status":"ok"}`, and Cloud Run's logs show
   one line per request (route, status, time, user ID) and no secret, token, email address or
   health data. Since D-115: `POST /v1/ai/meal-parse` with no sign-in token answers 401 (not 404:
   the route is there); on a beta phone, Speak your meal reads a made-up meal, and the log holds the
   route but not the meal's words.
8. Keep at most 2 old revisions, and delete old images in Artifact Registry.

**Rollback, not yet run:** send all traffic back to the revision before:
`gcloud run revisions list --service fitsphere-api --region asia-southeast1`, then
`gcloud run services update-traffic fitsphere-api --region asia-southeast1 --to-revisions <revision>=100`.
It does not undo a migration: an older API must still work with the database as it is.

**Android test build** (D-101; tell the owner before every build, D-19): the EAS profile `preview`
in `apps/mobile/eas.json` builds an APK for internal distribution with the service's address as
`EXPO_PUBLIC_API_URL`, and the Supabase project's address and publishable key (both built into the
app anyway). From `apps/mobile`: `npx eas-cli@26 build --platform android --profile preview`, then
download the APK from the build's page; the owner shares it through Firebase App Distribution.
- **A new version for each share:** from the repository root, `npm run share:android` (tell the owner
  first, D-19) makes the same build with a new version name: `app.json`'s major and minor, then the
  build number this build takes, so Firebase lists 1.0.2 (2), 1.0.3 (3) and so on. Each `preview`
  build takes the next build number (`autoIncrement`; EAS keeps the number, as `appVersionSource` is
  `remote`, so it never repeats). The script writes the version into `apps/mobile/app.json` only while
  EAS takes the project, then puts the file back: nothing to commit. `npm run share:android -- --dry-run`
  only says the next version; other arguments go to `eas build` (`-- --no-wait`). For 1.1.x, change
  `version` in `app.json` to 1.1.0 and merge it. The plain `eas build` above still works but keeps
  the version name of `app.json` (1.0.0); a `development` build reuses the last number without moving
  it on.
- Since D-115 (pull request #123) the APK carries the speech module: build it from `main` at or after
  #123, after `npm install`. The build log's app configuration lists `expo-speech-recognition` and
  `expo-sqlite` with `useSQLCipher: true`. Speak your meal also needs the Cloud Run API deployed from
  the same `main` with `openai-api-key` (steps 4 and 6); until then the row shows on beta phones and
  a reading says "AI meal reading isn't available right now", with the words kept as a search.
- Install it as **FitSphere**, never open the project in Expo Go: Expo Go has no SQLCipher (FitSphere
  stops with "this phone's database cannot be encrypted") and no speech module.
- Its app ID is the development build's (`com.fitsphere.app`), so on a phone that has the
  development build, installing the APK replaces it, and the other way round. If Android refuses
  to install one over the other, uninstall the other first: anything logged on that phone and not
  yet synced is then lost (synced data comes back after signing in).
- EAS also loads its `preview` environment for this profile, which holds the phone-only test
  build's `EXPO_PUBLIC_UAT_PASSWORDS`; nothing on `main` reads it, so it is not built into the APK.

### The reference lists' versions (D-126)
`GET /v1/foods` and `GET /v1/exercises` read their tables only when a phone's copy is behind, once per
change of the list (`docs/plans/reference-list-egress.md`). Before D-126 every sync read about 5.5 MB
from the database: 11 GB of egress in a month. Rolling it out, **only at the owner's word**:
1. Before: in the Supabase SQL editor, note how often the lists' queries have run (or start the counts
   again with `select pg_stat_statements_reset();`, the owner's choice):
   ```sql
   select calls, rows, left(query, 70) as query
   from pg_stat_statements
   where query ~ 'app\.(foods|dishes|food_measures|food_portions|packaged_food|exercise|reference_lists)'
   order by calls desc;
   ```
2. `npm run migrate -w @fitsphere/api` from the PC (migration 0038). The API before D-126 keeps
   working after it; the API after D-126 needs it (without `app.reference_lists` both routes answer 500).
3. `npm run check:pooler -w @fitsphere/api` (it now also checks the version's read, the read in one
   transaction and the write-back), then deploy the API to Cloud Run ("The API on Cloud Run", step 6),
   and restart the PC API (`npm run dev:phone`).
4. After 2 to 3 days, the same query: the full-table queries' calls grow by about the number of times
   a list was read whole (the API logs one `reference list built` line each, with the list and its
   generation), and `select generation, version from app.reference_lists` by about the number of
   syncs; the daily egress on the Supabase usage page falls.

An import (`foods:import`, `exercises:import`) needs nothing more: the triggers mark the list changed,
and the next phone to sync is sent it.

### The iOS app (D-104)
iPhone only. EAS builds and signs in the cloud, so no Mac is needed. **Tell the owner before every
build** (D-19): the free plan counts iOS builds apart from Android's. The steps to the App Store and
their prerequisites are in `docs/plans/ios-app.md`. From `apps/mobile`:
- **Compile check** (B-24, no Apple account): `npx eas-cli@26 build --platform ios --profile ios-simulator`.
  It makes a build for Apple's simulator, which needs a Mac to run, so it only shows that the app
  compiles.
- **TestFlight and the App Store** (needs the Apple Developer Program and the app's record in App
  Store Connect, bundle ID `com.fitsphere.app`): `npx eas-cli@26 build --platform ios --profile production`,
  then `npx eas-cli@26 submit --platform ios --latest`. The first build asks for the owner's Apple
  sign-in and makes the signing certificate and provisioning profile, which EAS keeps. After Apple
  processes the upload, the owner adds testers in TestFlight and installs the TestFlight app on the
  iPhone. `production` uses `preview`'s addresses (the beta) until the move to Mumbai; EAS counts the
  build numbers (`autoIncrement`).
- **Live code on the iPhone** (optional, as on Android): register the iPhone with
  `npx eas-cli@26 device:create`, turn on Developer Mode on the iPhone (Settings › Privacy &
  Security), build the `development` profile for iOS, then `npm run dev:phone` as for Android.
- Apple's encryption question (export compliance) is asked at each upload; the owner answers it
  (D-104).

### Notifications on the phone (ADR-0014)
Local notifications: the phone schedules them and the operating system fires them; no server, no key, no deploy.
- **A build with `expo-notifications` is needed** (a native module; older builds quietly show no notification card). **Tell the owner before every build (D-19).**
- **Android 13 and later** asks for permission when the user turns notifications on in Settings › Notifications, never at start. Three channels (Reminders, Goals, Nudges) can be silenced apart in the phone's settings.
- **Battery savers** on some phones (Xiaomi, Oppo, Vivo, Samsung's sleeping apps) delay or drop a local notification. Tell a tester to allow FitSphere in the battery settings if a reminder is late (accepted risk R-020).
- **iPhone** keeps at most 64 pending; FitSphere holds at most 40, the next 7 days, rebuilt each time the app opens. No iOS build without the owner's word (D-104).
- Reminders are made when the app opens; a phone not opened for 7 days runs out of reminders.
- To see it work: Settings › Notifications › Send a test notification (a few seconds).
- Nothing about notifications is logged or sent; their text carries no health values.

## Monitoring
*Not yet written.* The owner-review triggers for moving to Supabase Pro or adding backups
(D-16, R-005) are:
- database over 400 MB (Free plan limit: 500 MB);
- files over 800 MB (Free plan limit: 1 GB);
- monthly active users near 50,000;
- monthly viewing traffic (egress) over 4 GB. The Free plan has 5 GB of egress and a separate
  5 GB of cached egress (Supabase pricing page, checked 2026-10-27); watch both. Reached 11 GB in a
  month by November 2026, from the food and exercise lists read whole on every sync; fixed by D-126
  ("The reference lists' versions" above);
- any pause;
- any data-loss incident.

Where to read each figure will be written once the project exists.

## Backup and recovery
Phase 1 has **no backups** (D-16, accepted risk R-005): data lost on the server cannot be
restored. Recovery procedures: *Not yet written.*

## Common failures

### Supabase project paused
Supabase pauses Free-plan projects after 1 week of inactivity (Supabase pricing page). While
the project is paused, the app cannot sync; users' entries stay on their phones until they sync
(REQ-NFR-004).

Steps (project owner):
1. Sign in to the Supabase dashboard with two-factor sign-in (D-16).
2. Open the paused project and choose **Resume project** (Supabase docs, "Free project
   pausing").
3. Once it is running, confirm that the app syncs.
4. Record the pause. Any pause is an R-005 trigger: review moving to Supabase Pro or adding
   backups (D-16, C-008).

Do not browse user data in the dashboard while doing this (D-16, REQ-NFR-005).

Time limit: Supabase's current docs say a paused project can be restored for up to 1 year
after it was paused; a 2024 Supabase changelog said 90 days. Resume promptly and treat the
shorter limit as the safe one. After the limit, the dashboard offers a download of the
project's backup file and Storage objects instead of a restore (Supabase docs, checked
2026-10-27).

References: https://supabase.com/docs/guides/platform/free-project-pausing and
https://supabase.com/pricing

## Incident escalation
*Not yet written.* In phase 1 the project owner is the only operator (D-13).

## Owners
Every procedure: Project owner (D-01).
