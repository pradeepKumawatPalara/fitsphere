# Project Instructions for Claude Code

## Purpose
FitSphere is a coach-led fitness app. Clients log food, body metrics and workouts against
targets set by their coach; Coaches manage their trainees; Head Coaches manage Coaches.
**The MVP delivers only the Personal Training User view (D-20):** users set their own targets;
Coach and Head Coach are post-MVP.

## Current phase
**Fixing the owner's phone-test bugs (from 2026-11-04).** The redesign (D-35), household units
(D-36) and the profile (D-38) are merged into `main` (pull request #51, 2026-11-04). The owner
tests on the phone and reports bugs; each fix, or small group, is its own branch and pull request
off `main`. Data-loss and sync bugs first.

**The food and exercise lists read only when a phone is behind — built on branch
`fix/reference-list-egress` (D-126, 2026-11-24), in `D:\fitsphere`.** Plan:
`docs/plans/reference-list-egress.md` (Accepted). Supabase egress reached 11 GB in a month (R-005's
trigger is 4 GB): `GET /v1/foods` and `GET /v1/exercises` read their nine tables whole on every sync to
work out the version. Migration `0038_reference_lists.sql` keeps each list's `generation` and `version`
in `app.reference_lists`, moved by statement-level triggers (`reference_list_changed`) on those tables;
the routes answer a current phone after that one row (`src/routes/referenceList.ts`), read a list once
per generation in one repeatable-read transaction, keep it packed in memory and write the version back
(2-second lock timeout, never delaying the reply). Same versions as before: phones download nothing
new. A new table read by a list needs its trigger (the integration test checks). No phone change, no
new build. **On `fitsphere-dev`: migration 0038 before the updated API, then the Cloud Run deploy; only
when the owner says so.**

**INDB recipes whose values cannot be right hidden — built on branch `data/indb-hidden` (D-129, 2026-12-14).** 165 of
INDB's 1,014 recipes, listed with their problem in `docs/data/indb-hidden-sheet.csv`: 128 fried dishes that count the
frying oil (Bhatura 793 kcal per 100 g) and 37, mostly soups, whose energy does not add up. `foods:import` loads them
hidden (`readIndbHidden`, `withIndbHidden` in `apps/api/src/foods/indb.ts`): kept with their servings so logged meals
stay valid, left out of `GET /v1/foods`. Values unchanged; the everyday ones are to be worked out again from recipes.
No migration, no phone change, no new build. **On `fitsphere-dev`: `foods:import` after merging; only when the owner
says so.**

**Essential unbranded foods: everyday names for IFCT's foods, and the staples IFCT lacks — built on branch
`data/essential-foods` (D-128, 2026-12-08).** 358 foods of the owner's Sheet "Indian essential foods: nutrition values
(unbranded)" (IFCT 2017 first, USDA FNDDS for 46 foods IFCT lacks as an exception to D-47, FSSAI-standard milks; 14
typed reference values flagged `llm`): 247 that are one IFCT food add their everyday and Indian names to it
(`docs/data/essential-food-names-sheet.csv`, read by `foods:import` after D-94's); 94 join
`docs/data/home-foods-sheet.csv`; 17 D-94 generic estimates take the new values in place (code and name kept), D-94's
raw chicken breast estimate and 8 estimated dishes of the same name are held back. IFCT's chicken and paneer are used.
Do not rerun `consolidated:convert` over these rows without the owner's word. No migration, no phone change, no new
build. **On `fitsphere-dev`: `foods:import` after merging; only when the owner says so.**

**Brand labels read from real labels in place of the AI tool's estimates — built on branch
`data/brand-label-sources` (D-127, 2026-11-20 to 2026-11-24), in its own folder `D:\fitsphere-brand-sources`
(removed once merged).** D-53's 408 `llm` rows of `docs/data/brand-labels-sheet.csv` were read again: 286 now
carry values from a real label (the brand's site, a shop's listing, FatSecret for one row, or a photo of the
pack found by image search and read by Claude) or, for 3 plain spices printed only per teaspoon, IFCT 2017's;
122 keep the estimate. Every row is checked (energy against protein, carbs and fat, the page names the
product); the owner's rules settle doubtful readings (D-127). 22 products renamed to the product or variant
actually sold (code kept, old name a search word); 17 not sold under their names stay as they are. A row per
100 ml may hold up to 150 g (syrups; `brandLabels.ts`). Flags: brand site empty, everything else `scrap`,
estimates `llm`. The working files, photos and tools stay in `D:\fitsphere-data` (outside the repository); the
Serper.dev key there (`brand-check-tools\serper.env`) is never printed or committed. No migration, no phone
change, no new build. **On `fitsphere-dev`: `foods:import` after merging; only when the owner says so.**

**Voice meal logging from the Search foods box, read by OpenAI — merged (pull request #123,
2026-11-18; D-115, ADR-0010).** Plan:
`docs/plans/voice-meal-logging.md` (Accepted). A "Speak your meal" row under Search foods (E-28, on-device
speech only, hidden where the phone can't); the text, never audio, goes to `POST /v1/ai/meal-parse`;
OpenAI `gpt-6-luna` names the foods, quantities and units, no nutrition; the phone finds each in its
own food list as Search foods does, and adds it to Log meal for review; no match: "Not in our food
list". Consent asked once (a new text naming OpenAI), checked on the server before every call
(invariant #3); no daily limit (the owner, 2026-11-17: readings are only counted by day, migration
`0034_ai_readings.sql`, whose comment still says 15: an applied migration is never edited); OpenAI's
$10 monthly limit is the only cap. Listening ends on Done speaking, 6 seconds with no words, or 30
seconds. `OPENAI_API_KEY` in `apps/api/.env` (on Cloud Run, the secret `openai-api-key`) only: never
print, log or commit it. Canvas boards `VoiceMealLocked` (C with B's review), `VoiceMealShared` and
`VoiceMealDone` (C), locked 2026-11-17 (https://claude.ai/artifact/SjDTdqAtXqWgXJXvWAwav9); the phone
part (`components/VoiceMeal.tsx`, `src/voiceMeal.ts`, `src/speech.ts`, `expo-speech-recognition`,
Settings › Voice language). `app.json` gives the microphone a text in every plugin (`false` made the
image picker block Android's microphone permission). ADR-0010 validation 1: 30 of 30 made-up meals
read (`npm run ai:check`). A native module: a development build or APK made from `main` after #123
is needed for the mic (older builds hide the row); the owner's development build was made on
2026-11-17. **Migration 0034 applied on `fitsphere-dev` (the owner's word, 2026-11-17), which the
Cloud Run beta shares.** **The beta's Cloud Run API needs a deploy of `main` with the secret
`openai-api-key` and `OPENAI_MODEL` (runbook, "The API on Cloud Run") before beta phones can read
meals; deploy only when the owner says so.**

**A photo of a meal estimated by AI (foods, amounts, nutrition), no food list, no consent step — built on branch
`feat/photo-estimate-ai` (D-120, ADR-0012, 2026-11-20), in `D:\fitsphere`.** Plan: `docs/plans/photo-estimate-ai.md`
(Accepted); canvas `PhotoEstimate screens` (dark and light, locked). For the camera icon's photo only (voice, typed
words and the barcode estimate unchanged): the shrunk photo goes at once to `POST /v1/ai/photo-estimate`
(`apps/api/src/routes/aiPhotoEstimate.ts`, `ai/photoEstimator.ts`); OpenAI `gpt-6-luna` (unchanged) names each food and
gives its weight and values per 100 g; the server drops a food whose kcal is far from its macros; the food list and
"Look up online" are not used. Foods are listed Estimated, each opens in "Check the estimate"
(`components/PhotoFoodSheet.tsx`, `src/photoMeal.ts`) and is added as an estimated own food in grams. Any failure: "No
data available"; a user who switched AI reading off in Settings is not read ("AI reading is off"). An exception to
invariant #3, written in the rules file; Legal has not reviewed it (Q-049). The consent text is unchanged. No migration,
no phone schema change, no new build. **The beta's Cloud Run API needs this API before beta phones read photos this way;
deploy only when the owner says so.**

**Speak your meal estimated by AI, with a Quantity box — built on branch `feat/health-connect-refresh-guide`
(D-122, ADR-0012 amended, 2026-11-24).** Plan: `docs/plans/voice-estimate-ai.md` (Accepted). What the user speaks in
Search foods goes (words only) to `POST /v1/ai/voice-estimate` with no consent step (a recorded "off" still blocks it):
OpenAI `gpt-6-luna` gives each food's weight and values per 100 g, listed Estimated and checked in "Check the
estimate", which gains a Quantity box that moves with the amount. Typed search stays on the food list; Log meal's
typed words and the barcode estimate are unchanged. An exception to invariant #3 for voice, written in the rules
file; Legal has not reviewed it (Q-049). No migration, no phone schema change, no new build. **The beta's Cloud Run
API needs this API before beta phones estimate a spoken meal; deploy only when the owner says so.**

**Older dates without "Load older" — built on branch `feat/older-history` (D-116, 2026-11-18), in
`D:\fitsphere`.** Plan: `docs/plans/older-history.md` (Accepted); canvas boards `OlderWorkouts*` and
`OlderElsewhere*` A locked (version 125). Training's All workouts, Weight history and an exercise's History
lose Load older and get Progress's measurements' row of choices (D-114): Pick dates, Last 90 days (at
first, the phone's), each year back to 2000, with a count line; older days read online with the existing
workouts and weigh-ins routes, every page, kept in memory; a day the phone read whole (D-106) is the
phone's alone; an older All workouts card opens its date in By day (`dateRange.ts`,
`components/DateChoices.tsx`, `components/DatesSheet.tsx`, `olderWorkouts.ts`, `holdsServerDay` in
`src/local/store.ts`). Phone app only: no server change, no migration, no phone schema change, no new build,
no Cloud Run deploy.

**The beta: the API on Cloud Run, an Android test build — built on branch `feat/cloud-run` (D-101,
2026-11-13), in its own folder `D:\fitsphere-cloudrun` (removed once merged).** Q-087 answered for the
API: the Google Cloud project `fitsphere-api` (free trial, ₹500 a month budget alert), region
`asia-southeast1` beside the Singapore Supabase project; both move to Mumbai before the release. The
API listens on `HOST` (`127.0.0.1` when empty, so the PC and the tunnel are unchanged; the image sets
`0.0.0.0`) and `PORT` (`src/listenAddress.ts`), stops cleanly on SIGTERM, and survives a connection
that drops while held (`src/db/pool.ts`). `Dockerfile`, `.dockerignore`, `.gcloudignore` at the root;
`npm run check:pooler` checks the transaction pooler, read only; runbook, "The API on Cloud Run". No
migration, no phone change. Merged (pull request #104); deployed by the owner on 2026-11-13 at
`https://fitsphere-api-163496400043.asia-southeast1.run.app`. The test APK's EAS profile `preview`
(`apps/mobile/eas.json`, branch `feat/eas-preview`): an APK with that address and the Supabase
project's address and publishable key; same app ID as the development build. **Tell the owner
before every build (D-19).**

**The iOS app, iPhone only — built on branch `feat/ios-app` (D-104, 2026-11-16), on top of
`feat/eas-preview`, in its own folder `D:\fitsphere-ios` (removed once merged).** Plan:
`docs/plans/ios-app.md` (Accepted): the review's findings, the iPhone checks IOS-01 to IOS-15, the
steps to the App Store and their prerequisites. D-10's wait for an iPhone ends: the owner has one,
and the iOS release goes with Android's. `app.json`: Appearance's System follows the phone on an
iPhone (`userInterfaceStyle` `automatic`), no microphone or Face ID permission text (unused),
`supportsTablet` false. `eas.json`: `ios-simulator` (the compile check, B-24, no Apple account) and
`production` (TestFlight and the store, `preview`'s addresses until the move to Mumbai). On an iPhone
the sign-in screens' footer moves with the keyboard and the floating controls have iOS's shadow
(`FLOATING_SHADOW` in `src/theme.tsx`). Android unchanged: no new Android build. No server change,
no migration, no phone schema change. **Every iOS build waits for the owner's word (D-19); the owner
joins the Apple Developer Program and answers Apple's questions, encryption included.**

**A workout with no exercise is not logged — built on branch `fix/empty-workouts` (D-108, 2026-11-16),
in `D:\fitsphere`.** Timer or not, a workout without an exercise is not listed, marked (the strips' and
the calendar's dumbbells) or counted (the month's count, the week's line); its timer still starts, counts,
pauses and resumes, and the Workout in progress pill still opens it; Mark done is greyed until it has one
(`listedWorkouts`, `isLogged` in `apps/mobile/src/workouts.ts`; `runningWorkout` in
`components/WorkoutInProgress.tsx`; `components/WorkoutTimerBar.tsx`). Phone app only: no server change,
no migration, no phone schema change, no new build.

**Profile: the State from a list — built on branch `feat/profile-state-list` (D-109, 2026-11-16), in its
own folder `D:\fitsphere-profile-state` (removed once merged).** The address's State is a box with a down
arrow opening a sheet of India's 28 states, then its 8 union territories; a tap chooses, Clear state
empties; a state saved before shows with the list's spelling, or as saved when not on it
(`INDIAN_STATES`, `UNION_TERRITORIES`, `listedState` in `apps/mobile/src/profile.ts`;
`components/StatePicker.tsx`). Phone app only: no server change, no migration, no phone schema change, no
new build.

**Progress's measurements by dates — built on branch `daily/2026-11-17-b` (D-114, 2026-11-17), in
`D:\fitsphere`.** Canvas boards `MeasurementsRange*` B locked (version 122). The card and "Show all
measurements (N)" keep the last 90 days; unfolded, a row of choices, Pick dates (From and To from the
calendar), Last 90 days and each year back to 2000, a count line naming the dates; days older than the
phone's 90 read online with the new `GET /v1/users/{userId}/measurements` (self only, paged, as
weigh-ins) and kept in memory (`progress/measurementsRange.ts`, `progress/MeasurementsSection.tsx`,
`progress/MeasurementDatesSheet.tsx`). No migration, no phone schema change, no new build. **The beta's
Cloud Run API needs this API before beta phones read older measurements; deploy only when the owner says
so.**

**The exercise bar's Progress is Details — built on branch `daily/2026-11-17-b` (D-113, 2026-11-17), in
`D:\fitsphere`.** The first button in the bar at each workout exercise's foot says Details, with an i in a
circle (Lucide `Info`), in place of Progress and its rising line; same page, Progress, History and How to;
screen readers hear the same (`screens/WorkoutScreen.tsx`). Phone app only: no server change, no migration,
no phone schema change, no new build.

**Every set value whole — built on the day's branch `daily/2026-11-17` (D-112, 2026-11-17), in
`D:\fitsphere`.** Canvas boards `ExerciseSets*` A locked (version 118). The sets' column headings
carry the units ("Weight · kg", "Time · sec", "Reps", "optional" under a kept column); each box holds only its
number, centred (18 high with three across); a slim X removes a set (`SetRow`, `columnHeading` in
`components/ExerciseSheet.tsx`). Phone app only: no server change, no migration, no phone schema change, no
new build.

**The exercise page scrolls less — built on the day's branch `daily/2026-11-17` (D-111, 2026-11-17), in
`D:\fitsphere`.** Plan: `docs/plans/exercise-sheet-compact.md` (Accepted); canvas boards `ExerciseScroll*` B
locked (version 114). Add and Edit exercise keep every field, smaller: boxes 44 high (54), Time spent
beside Calories, the heart rates side by side, short labels (screen readers hear the whole names), the
note one line; How to do it at the right of the Exercise name label, only for an exercise of the list
(`components/ExerciseSheet.tsx`, `components/ExercisePlacePickers.tsx`). Phone app only: no server change,
no migration, no phone schema change, no new build.

**Calories burned changed by you: an Edited tag and an arrow back to the estimate — built on branch
`feat/exercise-calories-reset` (D-107, 2026-11-16), in its own folder `D:\fitsphere-exercise-calories`
(removed once merged).** Plan: `docs/plans/exercise-calories-reset.md` (Accepted); canvas boards
`ExerciseCalories*` B locked (version 111). On Add and Edit exercise, calories typed over an estimate, or
emptied, show a caramel Edited tag beside the label and an arrow (RotateCcw) at the box's end; the line
under it gives the estimate; the arrow puts it back, saved as an estimate (`caloriesChanged`,
`caloriesHelp` in `apps/mobile/src/workouts.ts`; `components/ExerciseSheet.tsx`). Phone app only: no
server change, no migration, no phone schema change, no new build.

**Any past date; a day older than the phone's 90 read online — built on branch `feat/older-days`
(D-106, 2026-11-16), on top of `fix/week-strip-one-week` (a swipe moves the strip exactly one week,
D-79 note), in `D:\fitsphere`.** Plan: `docs/plans/older-days.md` (Accepted); canvas boards `OlderDays*`
LOCKED (version 109). The calendar, the
date strip, Log meal and the measurements sheet go back to 1 January 2000 (`EARLIEST_DAY`); the phone
still keeps 90 days (ADR-0007 rule 1, unchanged): an older day's week, or the calendar's month, is read
with `GET /v1/users/{userId}/days` (at most 42 days, self only) by `useOlderDays`
(`src/sync/SyncProvider.tsx`) and held while the app is open (`replaceDays`, `holdDays` in
`src/local/store.ts`); the banner says loading, offline or "Couldn't load this day." with Try again, Home
shows dashes meanwhile; a date of another year shows its year. No migration, no phone schema change, no
new build. **The beta's Cloud Run API needs this API before beta phones read older days; deploy only
when the owner says so.**

**The Workout in progress pill moved to another corner — built on branch `feat/movable-workout-pill`
(D-105, 2026-11-16), in its own folder `D:\fitsphere-workout-pill` (removed once merged).** Canvas boards
`WorkoutPillMove*` A locked (version 108). The pill (D-83) can be dragged; let go, it settles in the
nearest corner (top below the header, bottom above the tabs) and stays there on every page and after the
app is closed, on this phone (`sync_meta` `workout_pill_corner`); a tap still opens the workout; screen
readers move it with actions (`components/WorkoutInProgress.tsx`, React Native's touch handlers). Phone app only: no
server change, no migration, no phone schema change, no new build.

**A food's page: the units of the owner's food database, its Default Unit, a typed quantity — built on
branch `feat/food-units` (D-102, 2026-11-13), in its own folder `D:\fitsphere-food-units` (removed once
merged).** Plan: `docs/plans/food-units.md` (Accepted), REQ-LOG-007; canvas boards `FoodUnits*` locked
(version 102). From the Default Unit and Allowed Units of the owner's `Indian_Food_Database_CONSOLIDATED
(1).xlsx` (kept outside the repository, in `D:\fitsphere-data`), `npm run food-units:convert`
(`apps/api/src/foods/foodUnits.ts`) writes `docs/data/food-units-sheet.csv` (16,607 foods), adds a dish's
other base foods' rows as dishes of their own ("Idli (Urad Dal)") to `docs/data/dish-estimates-sheet.csv`,
and lists the drinks whose ml it fixed (milk 1.03 g per ml) in `docs/data/food-units-ml-fixes.csv`.
`foods:import` loads the units after each food's own servings, a unit of the same name taking the sheet's
grams; a packaged food keeps its label's serving. A food's page opens on its Default Unit (after an amount
in the meal, last time's or a searched one); Quantity is typed (more than 0, two decimals) with the list
of halves beside it; one food in a meal up to 10,000 g (was 2,000); ml typed whole for a drink. Every
serving ever loaded is kept (`app.food_portion_history`) so old meals stay valid. Migration
`0033_food_units.sql`, phone schema version 23, risk R-016. No new build. **On `fitsphere-dev`: migration
0033 before the updated API, then `foods:import`; with the Cloud Run beta on the same database, 0033, then
deploy this API, then `foods:import` (the beta's older API would refuse an old meal whose serving's grams
the import changes); only when the owner says so.**

**Home: every nutrient under Calories, the strip's apple and dumbbell, no workouts card — built on
branch `feat/home-nutrients` (D-103, 2026-11-13), in its own folder `D:\fitsphere-home` (removed once
merged).** Plan: `docs/plans/home-nutrients.md` (Accepted); canvas boards `HomeNutrients*` B locked
(version 104). Under Calories, protein, carbs, fat and fibre as Nutrition's Eaten card, each "of 120 g"
with a thin bar against the date's target (`components/NutrientTargets.tsx`); the date strip on Home,
Nutrition and Training puts the header calendar's green apple and dumbbell under each date (`WeekStrip`'s
`activity`, `useWeekActivity` in `src/weekActivity.ts`); no "Workouts this week" card (nor
`WorkoutTracker` and `WorkoutDaySheet`): a line under Home's strip, "3 of 4 workouts this week"
(`components/WeekWorkouts.tsx`, MVP default), removed by D-110 (2026-11-17, branch `fix/home-week-line`:
no line, and Home shows the weekly workout target nowhere). Phone app only: no server change, no
migration, no phone schema change, no new build.

**Every field's message after typing stops (0.3 seconds since 2026-11-16, branch `fix/field-checks`; ".5" and "7." read
in every box with decimals), the approved ranges, measurement notes —
built on branch `fix/validation-timing` (D-98, D-99, D-100, 2026-11-13), in `D:\fitsphere`.** D-99:
every typed field's message shows three seconds (now 0.3) after typing stops or once the field is left (an empty
one only once left), never because a button was pressed; buttons are greyed meanwhile, with a line
saying what is missing (`apps/mobile/src/fieldChecks.ts`, `CHECK_PAUSE_MS`; tests use 0). D-100: the
owner's ranges and text rules for every field (height 50–300 cm; daily steps 1–200,000; targets from
0, fat to 1,000 g, fibre to 200 g, steps to 200,000; weight lifted to 1,000 kg; profile name, address,
PIN and email rules), on the phone, the API and the database (migration `0032_wider_ranges.sql`; 0031
is kept for another branch). D-98: the measurement Notes box no longer cuts off at 500 characters.
No phone schema change, no new build. **On `fitsphere-dev`: migration 0032 before the updated
API; only when the owner says so.**

**Each food of an opened meal with its own Edit, Save and Remove — built on branch
`feat/meal-food-actions` (D-97, 2026-11-13), in `D:\fitsphere`.** Canvas boards `MealFoods*` A locked
(version 99). In Nutrition › Consumed, an opened meal's card shows a card for each food (name, kcal,
amount, protein) with its own Edit (the food's page, or the sheet for its amount; saved at once), Save
(that food alone to Saved) and Remove (asks first; the last food deletes the meal); the whole meal's
Insight, Edit, Save and Delete sit under "Whole meal" (`components/LoggedMealCard.tsx`; `useFoodChange`
in `components/MealFoods.tsx`, shared with Log meal's review). Phone app only: no server change, no
migration, no phone schema change, no new build.

**An amount typed with a food in Search foods — built on branch `feat/search-amounts` (D-96,
2026-11-12), on top of `feat/consolidated-foods`, in `D:itsphere-search-marks`.** QA-18: "2 roti",
"1 cup rice", "half plate biryani" search the food (`readSearch` in `apps/mobile/src/searchAmount.ts`
leaves out the amount, its measure and words like "with"), and the food's page opens on the amount when
the food has that measure (`startFromSearch` in `FoodDetail.tsx`); a search joining several foods that
nothing matches offers a button for each ("chicken biryani with raita and salad"). D-95 is left for
another session. Phone app only: no server change, no migration, no new build.

**The owner's consolidated food database: other names, plurals, more dishes and generic foods — built
on branch `feat/consolidated-foods` (D-94, 2026-11-12), in `D:itsphere-search-marks`.** From the
owner's `Indian_Food_Database_CONSOLIDATED.xlsx` (kept outside the repository, in `D:itsphere-data`),
`npm run consolidated:convert` (`apps/api/src/foods/consolidated.ts`) writes
`docs/data/food-aliases-sheet.csv` (other names for 7,409 foods: IFCT by code, dishes by name, packaged
foods by barcode; `foods:import` adds those a food lacks), approves 1,634 held rows and adds 195 to
`docs/data/dish-estimates-sheet.csv`, and adds 53 generic foods to `docs/data/home-foods-sheet.csv`
(28 FitSphere already has, `GENERIC_SAME_AS`, give their names to it instead). Packaged foods keep
other names (migration `0030_packaged_aliases.sql`, phone schema version 22). Search foods tries a
word's other number as a whole word ("bananas" finds Banana, "curry" Curries; `otherNumber` in
`apps/mobile/src/local/store.ts`) and ranks it as the word itself. A 17th everyday row, bread (the
white bread slice), approved by the owner on 2026-11-12 ("approve bread"; on the D-96 branch). No new build. **On
`fitsphere-dev`: migration 0030 before the updated API, then `foods:import`; only when the owner says
so.**

**Marks, accents, brand rows, plain and everyday foods in a search — built on branch `fix/search-marks`
(D-86, D-88, D-89, D-91 and D-92, 2026-11-12), in its own folder `D:\fitsphere-search-marks` (removed
once merged).** From the search QA report (QA-04, QA-08 to QA-12): D-92 lists, for an everyday word,
the food as eaten the owner chose first (`docs/data/everyday-foods-sheet.csv`, 16 rows, all approved;
`foods:import` puts each approved word among the food's other names as "@rice"; never approve a row
without the owner's word), and packs of a dry or ready-to-cook form last (`dryFor`). D-91 lists the
plain food the search names first ("potato" finds IFCT's "Potato, brown skin, big" first: not a brand's
or packaged, named as typed, or with a part in brackets, or IFCT's with a comma; `plainFor` in
`FoodSearchSheet.tsx`). Search
foods reads any mark typed as a space ("paneer!", "#biryani",
"egg+white" find what the words find), leaves out a word of marks alone ("aloo & gobi" as "aloo
gobi") and does not count marks towards D-72's three characters ("on!" as "on"); only % counts
("55%"). D-88: accents are ignored, typed or in names and brands ("nestle" finds Nestlé), in the exact
match and in telling brands apart too (D-78); phone schema version 21 clears the food list's version,
so each phone downloads the list once. D-89: a "N brands" row holds only foods alike in energy ("Gold"
is four rows) and counts a brand once however it is written (`brandKey` in `FoodSearchSheet.tsx`);
`docs/data/brand-names-sheet.csv` (747 rows, all approved by the owner on 2026-11-12) gives Open Food Facts' brands one
spelling or their maker, applied by `foods:import` (`apps/api/src/foods/brandNames.ts`) to approved
rows only. Never approve a row without the owner's word. The rule is `readName` and `withoutAccents`
in `apps/mobile/src/local/store.ts`; SQL (My foods, dishes) reads a keyboard's marks and the accented
letters the same way. No migration, no new build. **On `fitsphere-dev`: `foods:import` once rows are
approved; only when the owner says so.**

**The Coach view, built by another team; gym members — built on branch `feat/users-gym-member`
(D-90, 2026-11-12), in `D:\fitsphere`.** Another team builds the Coach view on this same Supabase
database. The tables it shares stay in schema `app`: when it needs a change there or in this
repository, it asks, and the change is made here, with its decision, migration, tests and
documents; the MVP here stays D-20's. Its own tables are in its own schema, `coach`, made by that
team, not here; a `coach` table pointing at `app.users` must be deleted with it (`on delete
cascade`), and nothing in `app` is changed from outside this repository. First request:
`app.users.is_gym_member` (`isGymMember` in TypeScript; boolean, not null, false until set;
migration `0029_users_gym_member.sql`), read or written by nothing here yet. **Waiting for the
owner:** how the Coach application reaches the `app` tables; ADR-0002 makes this API the only path
(Data API off), so any other path needs a replacement ADR. No phone change, no new build. **On
`fitsphere-dev`: migration 0029; only when the owner says so.**

**Workout days in the header's calendar — built on branch `feat/calendar-workouts` (D-84,
2026-11-12), in `D:\fitsphere`.** Canvas boards `CalendarWorkouts*` C locked (version 89), then
`CalendarMealIcon*` B locked (version 93): no green days. The header's month calendar puts a green
apple (the Nutrition tab's icon) under each day with a meal and a green dumbbell under each day with a
workout Training lists, counts the month's workouts under its name ("3 workouts") and has a key under
the days; screen readers hear each day's meals and workouts. Log meal's calendar keeps its
dots. Phone app only: no server change, no migration, no phone schema change, no new build.

**Measurements due on Home — built on branch `feat/measurements-due` (D-85, 2026-11-12), on top of
`feat/calendar-workouts`, in `D:\fitsphere`.** Canvas boards `MeasurementsDue*` C locked (version 91).
On today, with none for today, Home's Measurements card says when measurements were last logged ("Last
logged 8 days ago, on Tue 20 Oct."); once more than 7 days have passed, or with none, a caramel "Due"
badge beside the title and Add measurements filled (`TextButton` `strong`). Past dates and Progress
unchanged. Phone app only: no server change, no migration, no phone schema change, no new build.

**The exercise's name in bold — built on branch `fix/exercise-name-bold` (D-93, 2026-11-12), in
`D:\fitsphere`.** Canvas boards `ExerciseName*` A locked (version 95). On a workout, each exercise's
name is bold (Barlow Bold 17) and its sets, or its cardio or timed line, plain text (Barlow 15, not
condensed capitals); the rest of the card unchanged. Phone app only: no server change, no migration,
no phone schema change, no new build.

**An exercise's page: Progress, History and How to — built on branch `feat/exercise-details` (D-82,
2026-11-11), with D-81, in `D:\fitsphere-exercise-details`.** Plan: `docs/plans/exercise-details-page.md`
(Accepted), REQ-TRN-008; canvas boards `ExerciseDetail*` locked (version 79), `WorkoutIcons*` C chosen
(version 81). Details in the bar at each workout exercise's foot (Details, Edit, Remove, with words; Progress until D-113),
and How to do it in Add exercise, open the exercise's page
(`components/ExerciseDetailsPage.tsx`, a whole page over the screen; the numbers in
`src/exerciseStats.ts`): Progress (three records with their days, the workouts, a graph for 4W, 12W or
All; a lift's Est. 1RM, Heaviest or Volume), History (the bests on top, a lift's Best 1RM, Heaviest and Best volume, and as tags on each card's
date line; Load older)
and How to (the video, else the owner's default `EXERCISE_DEFAULT_VIDEO_URL`, opened outside the app;
the first place's steps, Watch for, muscles and equipment; "General guidance, not personal advice. Stop
if anything hurts."). `GET /v1/exercises` sends `details`; phone schema version 20. No migration beyond
D-81's 0028, no new build. Touching Progress's graph shows a workout's value in a bubble and its
numbers under the graph (canvas `ProgressTouch*`, C locked in version 87). **D-83, Workout in
progress** (backlog E-29; canvas `WorkoutRunningBar*`, B locked in version 87): while a workout's timer
runs or is paused, a pill above the tabs at the right, and over an exercise's page, shows it and opens
it (`components/WorkoutInProgress.tsx`, in `app/(tabs)/_layout.tsx`); one timer at a time: meanwhile
another workout's Start workout and Resume are greyed, saying why. An exercise logged twice on a day is
one card and one dot, its sets one after another.

**The exercise library's details — built on branch `feat/exercise-details` (D-81, 2026-11-11), in its
own folder `D:\fitsphere-exercise-details` (removed once merged).** The owner's
`Gym_Exercise_Library (1).xlsx` (kept outside the repository) gives each of the library's 2,090 rows
its primary muscle, muscles worked, equipment, tags, how-to steps 1 to 3, what to watch for and video
address (blank for now): `docs/data/exercise-library-details.csv`, made by
`npm run exercise-details:convert` and checked row by row against the review sheet, loaded by
`exercises:import` into `app.exercise_details` (migration `0028_exercise_details.sql`), one row per
library row, each place of an exercise with its own values, as the file writes them. Since D-82 the
first place's are sent to the phone for an exercise's How to. **On `fitsphere-dev`:
migration 0028 before `exercises:import`; only when the owner says so.**

**Each product once, and names that were only the brand — built on branch
`fix/search-one-per-product` (D-78 and D-80, 2026-11-11), in `D:\fitsphere`.** D-78 (phone only):
Search foods shows each branded product once, its brand label, its Open Food Facts barcodes and its
copies saved with no brand together (`onePerProduct` in `FoodSearchSheet.tsx`); the copy shown keeps
its own serving (D-56 could borrow another barcode's, which the server refused). D-80 (server data):
the packaged foods named only by their brand (131), then 8 more at the owner's word (a name and
brand swapped, "Maggi" under Nestlé, two colas at 0 kcal), are kept, renamed or left out as
`docs/data/packaged-name-fixes.csv` says (86, 7, 46 of 139), applied by `foods:import`. No migration, no
phone schema change, no new build. **On `fitsphere-dev`: `foods:import` again; only when the owner
says so.**

**Date strip, Monday to Sunday — built on branch `fix/week-strip-mon-sun` (D-79, 2026-11-11), in its
own folder `D:\fitsphere-weekstrip` (removed once merged).** Canvas boards `WeekStripMonSun*` locked
(version 75). The strip on Home, Nutrition and Training shows a week, Monday to Sunday (was 7 days
ending today, D-34); this week's days after today are greyed, cannot be picked and are "not
available" to screen readers; the arrows and swipes move a week at a time, within the 90 days.
Phone app only: no server change, no migration, no new build.

**Targets by date — built on branch `feat/target-history` (D-77, 2026-11-11), in its own folder
`D:\fitsphere-targets` (removed once merged).** Plan: `docs/plans/target-history.md` (Accepted),
REQ-ROLE-007, REQ-ROLE-018; canvas boards `TargetsDated*`, `TargetHistory*` and `HomeTargetsByDate*`
locked (version 73). A target change starts today and holds until the next; the days before keep
theirs (Home and Insight show each date's; the workout tracker its week's Sunday's; Progress today's).
Your targets says since when each value holds and opens Target history (`TargetHistoryScreen.tsx`,
route `target-history`): every change by day, or one target's values with their dates. The targets
set before hold from the day the account was created. Migration `0027_target_history.sql`
(`app.targets.day`, one row per user, kind and day); phone schema version 19 (`targets` keyed by kind
and day). No new build. **On `fitsphere-dev`: migration 0027 before the updated API; only when the
owner says so.**

**More measures for a food — built on branch `feat/food-measures` (D-76, 2026-11-11), in its own
folder `D:\fitsphere-measures` (removed once merged).** Plan: `docs/plans/food-measures.md`
(Accepted), REQ-LOG-007; canvas boards `FoodMeasures*` locked (version 71). The food page's Measure
wheel: a serving that holds several things also gives one of them ("2 slices" gives Slice, "Plate (4
pc)" gives Piece; 244 foods, added to `app.food_portions` by `foods:import`), and oz (28.35 g, a
serving named "oz") for every listed and packaged food; each measure shows its grams beside its name,
the food's own first, then Grams, then oz. No migration, no phone schema change, no new build. More
units for foods with none ("Part B") waits for the owner. **On `fitsphere-dev`: `foods:import` with
this API; only when the owner says so.**

**Meal insight — built on branch `feat/meal-insight` (D-70, 2026-11-10).** Plan:
`docs/plans/meal-insight.md` (Accepted), REQ-NUT-005, REQ-NUT-006, REQ-ROLE-007. Each logged meal's
card in Nutrition › Consumed has an Insight icon before Edit; the Insight page (`InsightScreen.tsx`,
route `insight`, the numbers in `src/insight.ts`) shows the day or a meal: its kcal against the daily
target (no budget per meal), protein, carbs, fat and fibre against their daily targets, and the top
foods. Your targets adds daily carbs (10–1,000 g), fat (5–500 g) and fibre (5–100 g), grouped under
Food and Activity and body. Migration `0024_nutrient_targets.sql`; no phone schema change, no new
build. **On `fitsphere-dev`: migration 0024 before the updated API; only when the owner says so.**

**Log meal holds the date's meals — built on branch `fix/log-meal-save-stay` (D-68, 2026-11-10).**
No "AI meal reading is coming soon" box; a meal tapped shows its foods on the date, to add to or
remove from; Save saves every meal changed and stays (the back arrow leaves); a green tick on each meal
with food (no step turns green); back, or another date, with changes not saved asks first. Editing
from a meal's pencil is unchanged. Phone app only: no server change, no migration, no new build.

**Workout timer — built on branch `feat/workout-timer` (D-71, 2026-11-10), in its own folder
`D:\fitsphere-timer` (removed once merged).** Plan: `docs/plans/workout-timer.md` (Accepted),
REQ-TRN-003, REQ-TRN-004; canvas boards `WorkoutTimer*` and `TrainingTimer*` locked (version 68). A
workout of today has **Start workout** in a bar at its foot; then the time in minutes and seconds,
Pause or Resume, and Mark done ("Done · total time", pauses left out; Resume today only); a timer
started can be finished after midnight; Training's rows say "Running", "Paused" or "Done" with the
time; a workout is listed and counts only with an exercise, timed or not (D-41, D-108). The time
comes from the clock (`app.workouts.timer_*`, migrations `0025_workout_timer.sql` and `0026_workout_timer_count.sql`; phone schema
version 18, `workouts.timer`). No new build. **On `fitsphere-dev`: migrations 0025 and 0026 before the updated
API; only when the owner says so.**

**Training tab: By day and All workouts — built on branch `feat/training-tab` (D-65, 2026-11-10),
in its own folder `D:\fitsphere-training` (removed once merged); on top of D-63.** The date strip at
the top of Training (a green mark on each workout day) replaces the date chip; "By day" shows the
selected date's workouts under "Log workout for <date>"; "All workouts" groups the history by month,
the newest open, the others folded. No "No training plan yet" card for now; a workout with no
exercise is not listed (Training, Home's day sheet) nor counted when numbering. Phone app only: no server
change, no migration, no new build.

**Exercise library — built on branch `feat/exercise-library` (D-67, 2026-11-10), on top of
`feat/training-tab`, in `D:\fitsphere-training`.** Plan: `docs/plans/exercise-library.md` (Accepted),
REQ-TRN-003. The owner's `Gym_Exercise_Library.xlsx` (from the owner's AI tool, kept outside the
repository) joins the exercise list through the review sheet `docs/data/exercise-library-sheet.csv`:
1,832 new exercises (47 replacing ours, our names kept as other names), 2,119 in all, each with its
places (category and sub-group; `app.exercises.places`, migration `0022_exercise_places.sql`, phone
schema version 16). The exercise sheet, now a whole page with a back arrow, has Category and
Sub-group to narrow the search. **On
`fitsphere-dev`: migration 0022 before the updated API, then `exercises:import`; only when the owner
says so.**

**Exercise list — built on branch `feat/exercise-list` (D-50, 2026-11-05).** Plan:
`docs/plans/exercise-list.md` (Accepted), REQ-TRN-003; screens 4.1 to 4.3 locked. The exercise sheet
searches FitSphere's own list of 334 exercises (`data/exercises/exercise-list.csv`, `app.exercises`,
migration `0016_exercises.sql`, `npm run exercises:import`, `GET /v1/exercises`, phone schema version
13), each with one of eight types (weights needed on every set; no weight for bodyweight; timed sets;
cardio with distance, a treadmill's speed and incline, a machine's level); each set on its own row; a
name of the user's own asks "Log as". Exercises saved before read as identical sets. Step 3, on
branch `feat/calories-burned` (off `feat/exercise-list`): calories burned (the 2024 Adult Compendium's
METs, by speed for running, walking and cycling, `data/exercises/speed-mets.csv`, migration
`0017_exercise_speed_mets.sql`, phone schema version 14; typed in place of the estimate;
`docs/data/exercise-list-sources.md`, accepted risk R-011, Legal L-17; Training tab only, not Home)
and heart rate. **On `fitsphere-dev`: migrations 0012 to 0017 before the updated API, then
`foods:import` and `exercises:import`; only when the owner says so.**

**Create a saved meal — built on branch `feat/saved-meal-create` (D-69, 2026-11-10).** Nutrition ›
Saved's "Create a saved meal" asks the name first, then a screen adds foods from Search foods and
changes them (`SavedMealScreen.tsx`, route `saved-meal`; the foods code shared with Log meal in
`components/MealFoods.tsx`). A saved meal keeps no meal: logging one asks the meal each time, with
"Change amounts first" opening Log meal with its foods for that day only. The same foods are never
saved twice. REQ-SAVED-001…003. Migration `0023_saved_meals_any_meal.sql`, phone schema version 17;
the exercise library's 0022 and phone version 16 (D-67) are included word for word. Migration 0023
is applied on `fitsphere-dev` (2026-11-10).

**More foods — built on branch `feat/more-foods` (D-39, 2026-11-04).** Plan: `docs/plans/more-foods.md`
(Accepted), REQ-LOG-011. USDA FoodData Central's FNDDS foods (CC0, 5,431, with their servings as USDA
weighs them) joined IFCT's in the food list; since D-47 they are archived (`app.usda_foods`, migration
0013), not served: Indian food data only. Your own food takes a unit and
quantity and can be saved to My foods. Migration `0011_more_foods.sql`, sync changes `myFood.set` and
`myFood.delete`, phone schema version 10. `npm run usda:convert` makes `data/foods/usda-fndds-*.csv`
from USDA's download (kept outside the repository). **On `fitsphere-dev`: migration 0011 before the
updated API, then `foods:import`; only when the owner says so.**

**AI-estimated brand labels — merged (pull request #70, D-53, 2026-11-06); 63 more on branch
`feat/llm-brand-labels-2`.** 408 rows
from the owner's files of an AI tool's estimates (not read from any label), approved by the
owner; flag `llm`, no page; plus twelve web-read rows flagged `scrap` (six of them replaced `llm`
estimates at the owner's word); products already in the database left out. The sheet holds 630
brand labels. Shown
like the other brand labels (the owner's choice; risk R-012). Migration `0019_food_flag_llm.sql`.
**On `fitsphere-dev`: migrations 0018 and 0019 applied and `foods:import` run (2026-11-06); after
this branch, `foods:import` again; only when the owner says so.**

**Home-style foods — built on branch `feat/home-foods` (D-59, 2026-11-06).** The everyday forms of
daily foods (a bread slice, butter toast, bread omelette) as source `home`, from the owner's files of
an AI tool's estimates, one food item at a time, in `docs/data/home-foods-sheet.csv` (flag `llm`);
92 so far (bread, roti, naan, kulcha and paratha). Listed in Search foods right after an exact match, untagged; logged in grams
or by their serving. Migration `0020_home_foods.sql`, risk R-013, Legal L-18. **On `fitsphere-dev`:
migration 0020 before the updated API, then `foods:import`; only when the owner says so.**

**Estimated dishes — built on branch `feat/estimated-dishes` (D-62, 2026-11-10).** 5,025 Indian
dishes from the owner's dish database (`Indian_Food_Database_MASTER.xlsx`, kept outside the
repository) as source `dish_estimate`, each with its type of dish's typical values and serving, in
`docs/data/dish-estimates-sheet.csv` (flag `llm`); 1,778 rows held back with their problem (1,259
weak matches, 519 whose type does not fit the dish). Listed after the dishes, before IFCT, marked
"estimated", found by their base food. Also 11 packaged products (`data/foods/off-india-extra.csv`),
and Search foods ignores marks and finds words typed together ("haldirams" finds Haldiram's). Migration
`0021_dish_estimates.sql`, risk R-014, Legal L-19. **On `fitsphere-dev`: migration 0021 before the
updated API, then `foods:import` (the owner's word, 2026-11-10).**

**Search order — built on branch `fix/search-order` (D-54, 2026-11-06), on top of
`feat/llm-brand-labels`.** Search foods: an exact match first (D-51), then My foods, brand labels,
packaged foods, INDB, then dishes and IFCT. Phone app only; no new build. Also on this branch (D-55):
hidden search words on brand labels (the sheet's `search_words` column, kept as aliases), so
"whole wheat atta" finds a "Chakki Atta", and group words ("pulses", "dairy", "spices") find the
whole group; needs `foods:import` again, no migration. Also (D-56): a packaged product listed under
several barcodes with the same brand, name and values shows once in search (phone only).

**More brand labels — merged (pull request #69, D-52, 2026-11-06).** 187 more rows
approved by the owner (dairy, grains, biscuits, masalas, oils, breakfast, noodles), from brands' sites,
shops' listings and the owner's files from another AI tool; each has `flag` `scrap`, a column kept on
the server only (`app.foods.flag`, migration `0018_food_flag.sql`), never sent to the phone, read by
nothing yet. No phone schema change. **On `fitsphere-dev`: migration 0018 before the updated API,
then `foods:import`; only when the owner says so.**

**Brand labels — built on branch `feat/brand-labels` (D-49, 2026-11-04).** Brands' own published
labels in `docs/data/brand-labels-sheet.csv`, read from the brand's or manufacturer's own website
first, then (D-52) a shop's listing of the product or the owner's files from another AI tool, each
row `proposed` until the owner approves it; approved rows join the food list as source
`brand_label`. Never approve a row without the owner's word; never fill a row from a model's
memory yourself (D-53: an AI tool's estimates come only in the owner's files, flagged `llm`). Migration `0015_brand_labels.sql`, phone schema version 12. Risk R-010, Legal L-16.
**On `fitsphere-dev`: migrations 0012 to 0015 before the updated API, then `foods:import`; only when
the owner says so.**

**Packaged foods — built on branch `feat/packaged-foods` (D-48, ADR-0009, 2026-11-04).** Open Food
Facts' products sold in India (9,764 with usable label values) are searchable by name and brand,
tagged "Packaged", in their own table `app.packaged_foods` (migration `0014_packaged_foods.sql`) and
on the phone (schema version 11); logged as barcode products, in grams or by their serving.
`npm run off:convert` makes `data/foods/off-india-products.csv` from Open Food Facts' export (kept
outside the repository). Legal asked about ODbL share-alike (L-13). **On `fitsphere-dev`: migrations
0012 to 0014 before the updated API, then `foods:import`; only when the owner says so.**

**Indian food data only — built on branch `feat/indian-only` (D-47, 2026-11-04).** USDA's foods leave
the food list for an archive (migration `0013_usda_archive.sql`); search shows dishes, INDB, IFCT and
My foods. **On `fitsphere-dev`: migrations 0012 and 0013 before the updated API, then `foods:import`;
only when the owner says so.**

**Indian recipes — built on branch `feat/indb-foods` (D-46, 2026-11-04).** The Indian Nutrient
Databank's 1,014 recipes join the food list, tagged "INDB", values estimated, each opening on its
serving; credited behind Search foods' i. No licence is stated for INDB's data: accepted risk R-009,
Legal asked (L-15). Migration `0012_indb_foods.sql`, no phone schema change. `npm run indb:convert`
makes `data/foods/indb-*.csv` from `INDB.xlsx` (kept outside the repository). **On `fitsphere-dev`:
migration 0012 before the updated API, then `foods:import`; only when the owner says so.**

**Profile — merged (pull request #51); migration 0010 applied on `fitsphere-dev` by the owner
(D-38, 2026-11-03 to 2026-11-04).** Plan: `docs/plans/user-profile.md` (Accepted), REQ-ACC-011. Settings
opens with a Profile card; the Profile screen keeps the user's photo, name, date of birth (18 or
older), sex, height (mm), phone (+91) and address, all optional, with the latest weigh-in and the
email read-only. Migration `0010_profiles.sql` (`app.profiles`, `app.media.kind`), sync change
`profile.set`, phone schema version 9. Any other database needs migration 0010 before this API
runs. Legal reviews the new data before real users (Q-049, L-07a).
The redesign's module 6 (6.1 to 6.6) is locked and built.

**Household units — merged (pull request #51); the owner's measurements pending (D-36,
2026-11-03).** Plan: `docs/plans/household-units.md` (Accepted). A listed food can be logged in a
teaspoon, tablespoon, katori, glass or piece once the owner has measured it in
`docs/data/household-measures-sheet.csv`; the starter rows are `pending` with no grams. Never fill
in or approve a row without the owner's measurements. Migration 0009 and `foods:import` ran on
`fitsphere-dev` on 2026-11-03 at the owner's go (0 units: no row approved yet). After approving
rows, run `foods:import` again.

**UI refresh — merged (pull request #50; D-33, D-34; 2026-11-02 to 2026-11-03).** Since restyled
again by the redesign (D-35). It was: the app restyled screen by screen and sheet by
sheet (TextButton, Field, the shared Sheet and FormScreen frames, one pill style, one Cancel
standard, scrim tokens), then the changes from the owner's two phone reviews: D-33 (an icon
package, `@expo/vector-icons`, JavaScript only and needing no new build; meal-card icons in place
of the ••• menu; Log meal's date as a calendar; clearer validation messages) and D-34 (Home's
workout days open their workouts; Training shows one card per date; the date strip shows 7 days
ending today; a food added again can join the one already in the meal; the calendar browses ahead;
weight ranges 1W, 1M, 3M, 6M and All; meal slots fold). Every automated check passes on the branch.
The owner checks it on the phone, then says when to push and open the pull request; CI has not run
on it yet. The rules and policy documents in `docs/prerequisitesDoc/` merge with it.

**Slice 5, Progress — merged; phone checks deferred to before the release (D-30, D-32;
2026-10-31).** Plan: `docs/plans/progress-slice.md` (Accepted). Built in parallel with slice 6, one
pull request per step: #41, #42 and #44, merged on 2026-10-30. Progress only reads existing data:
no server change, no migration, no phone schema version. Colours come from slice 6's
`src/theme.tsx` (`useTheme().colors`), and body weights go through `useProgressWeightUnit()`, which
returns slice 6's `useBodyWeightUnit()`. Every automated check passes on the merged main; no check
has been run on a phone: the 7 checks are backlog S5-01 to S5-07, mandatory before the release
(accepted risk R-006), on the current development build.

**Slice 3, Meal logging (no AI) — merged; dish recipes and phone checks pending (D-26,
2026-10-29; D-28, 2026-10-30).** Plan: `docs/plans/meal-logging-slice.md` (Accepted). Every step is
merged: steps 1 to 7 and the close-out (pull requests #18 to #32, 2026-10-29), and step 8 (dishes,
#38, with #33 to #37 and #39, 2026-10-30): the dish import, `GET /v1/foods` dishes and logging
dishes in portions. On `fitsphere-dev`, migrations 0002 to 0005 and `foods:import` are applied;
photo storage (private bucket `meal-photos`, S3 connection and access key) is configured and passed
`check:storage` 8 of 8 from the PC; `OFF_CONTACT` is set. Still open: migrations 0006 and 0007
(slice 4's) and `foods:import` on `fitsphere-dev`, run by the owner; the phone checks in the plan,
on the new EAS development build (approved 2026-10-29); and the recipes. A dish goes live only when
its row in `docs/data/standard-recipe-sheet.csv` is measured and marked `approved` by the owner
(starter set first: boiled egg, roti, phulka, plain rice, toor dal, moong dal, aloo gobi, idli,
plain dosa). Until then no dish values exist. Never fill in or approve a recipe row without the
owner's measurements; the chicken curry stays `blocked`.

**Slice 4, Training — merged; migration and phone checks pending (D-29, 2026-10-29).** Plan:
`docs/plans/training-slice.md` (Accepted). Built in parallel with slice 3, rebased onto its step 8
and merged on 2026-10-30: steps 1 to 4 are pull requests #23, #25, #27 and #28. The migration is
`0007_workouts.sql`, the phone schema version 6 and the IDs D-29 and E-14 to E-17. Still open:
migration 0007 on `fitsphere-dev` (after slice 3's 0006), run only when the owner says so; then the
slice's batched phone checks, on the current development build (no new build).

**Slice 6, Settings and account — merged; the owner's set-up pending, phone checks deferred to
before the release (D-31, D-32; 2026-10-31).** Plan: `docs/plans/settings-slice.md` (Accepted).
Built in parallel with slice 5 in the worktree `D:\fitsphere-settings`, one pull request per step:
#43 and #45 (merged 2026-10-30), #46, #47 and #48 (merged 2026-10-31). Migration
`0008_settings.sql` and phone schema version 7. Slice 6 owns the theme module
(`apps/mobile/src/theme.tsx`) and the unit hooks (`apps/mobile/src/settings/SettingsProvider.tsx`)
that Progress reads. Deleting the sign-in account uses a Supabase secret key on the server only
(`SUPABASE_SECRET_KEY`, D-31 answer 4). Still open, done by the owner and only when the owner says
so: the secret key in `apps/api/.env`, and migrations 0006 to 0008 on `fitsphere-dev` (one
`npm run migrate -w @fitsphere/api`). Every automated check passes on the merged main; no check has
been run on a phone: the 9 checks are backlog S6-01 to S6-09, mandatory before the release
(accepted risk R-006), on the current development build.

**Slice 2, Home and daily tracking — built, waiting for the owner (D-23, 2026-10-29).** Plan:
`docs/plans/home-daily-tracking-slice.md` (Accepted). Steps 1 to 7 (pull requests #11 to #17) are
merged; step 8 (D-24: the Measurements card shows and edits a date's measurements, changing Q-026)
is its own pull request. Then the owner applies migration 0002 to
`fitsphere-dev` (`npm run migrate -w @fitsphere/api`) and runs the slice's batched phone checks,
starting the API, the tunnel and Expo with `npm run dev:phone` (D-22). One branch and pull
request per step; CI must pass before merge.

**Skeleton slice — done with deferred checks (D-22, 2026-10-29).** Steps 1 to 10 are merged
(`docs/plans/skeleton-slice.md`). Its pending phone checks are backlog SC-01 to SC-13, to run
before the release (accepted risk R-006).

**Builds and devices (D-19).** No Android Studio, emulator or local Android builds. Development
builds come from EAS Build (`development` profile) and run on the owner's phone. Rebuild only when
native code changes, and **tell the owner before every cloud build** (free plan: 15 Android
builds a month; iOS builds are counted apart, D-104). iOS builds come from EAS too, with no Mac
(runbook, "The iOS app"). Live code: `npx expo start --dev-client --tunnel`. Checks that need a cable are
marked "USB + adb". The phone reaches the API on the PC through a Cloudflare Quick Tunnel, only
while testing, with test data only, closed after use; **never commit the tunnel's address**
(D-19 answer 6, runbook step 8).

**Personal Training User only (D-20).** No Coach or Head Coach roles, invitations, links, Head
Coach permission, Notifications list or push in the MVP; the role selector is hidden. Keep the
data model able to add links later without rework, but build no link or permission features or
screens. The Coach view is built by another team (D-90): make here the schema changes it asks for,
nothing more. Authorization tests cover self-access and "no other user's data". Slices, in order:
Skeleton; Home and daily tracking; Meal logging (no AI); Training; Progress; Settings and
account; AI meal reading; Release (`mvp-scope.md` section 5).

**MVP first (D-18).** Build the basic product in `docs/product/mvp-scope.md`, Android first.
Post-MVP work and deferred edge cases go to `docs/product/backlog.md`. When an open question
that does not block safety or privacy has no answer, pick the simplest option that keeps every
invariant, record it as an "MVP default" in the pull request and in
`docs/architecture/constraints-and-assumptions.md`, and continue without asking. Never weaken
the invariants, owner decisions, privacy rules or accepted ADRs; those need the owner.

Approved stack:
- Mobile client: React Native with Expo, TypeScript (ADR-0001, Accepted — D-12).
- Backend: a TypeScript Node.js API, the only path to the data; Supabase's Data API is turned
  off (ADR-0002, Accepted — D-17).
- Database and file storage: Supabase PostgreSQL and Supabase Storage in Mumbai, on the Free
  plan in phase 1 with no backups (ADR-0002, ADR-0003, Accepted — D-17; D-16, R-005).
- API host: Google Cloud Run in Mumbai once Q-087 is settled; until then the API runs locally.
  For the beta, Cloud Run in Singapore (`asia-southeast1`), beside the Supabase project (D-101).
- Sign-in and authorization: Supabase Auth, with every request authorized by one access module
  in the Node API; email through Resend from a domain FitSphere owns (still required at the MVP
  release, D-20); Expo push, post-MVP (ADR-0004, Accepted — D-18).
- AI meal reading: OpenAI `gpt-6-luna` through the Responses API (ADR-0010, Accepted — D-115;
  was Gemini 3.1 Flash-Lite, ADR-0005), through one AI module; the AI names foods and never gives
  nutrition; voice is
  recognised on the phone only (ADR-0005, Accepted — D-18). Paid use needs the owner's sign-off
  on billing and the monthly cap (C-008, Q-087).
- Food data: FitSphere's own food list plus Open Food Facts for barcodes (ADR-0006, Accepted —
  D-18), and Open Food Facts' Indian products for search by name and brand (ADR-0009, Accepted —
  D-48).
- Offline: Expo SQLite on the phone, an outbox and one sync endpoint (ADR-0007, Accepted — D-18).

The validation steps of ADR-0001 to ADR-0007 run in the first slices.
Not approved yet: audio/video media storage (ADR-0008).
Do not scaffold an app, add dependencies or pick frameworks until the relevant ADRs in
`docs/architecture/decisions/` are marked **Accepted** by the decision owner.

## Before real users
Release-blocking, not done yet (D-22; backlog "Release-blocking tasks"). Do them only when the
owner says so:
- RB-01: delete the GitHub copy of the branch `local/test-no-email`, which holds a test password.
  Leave the owner's local branch alone.
- RB-02: delete the Supabase test user that uses that password.
- RB-03: make sure Supabase **Confirm email** is on.
- RB-04 (D-31): the owner's logged admin path for deleting an account on an emailed
  request, then publishing the deletion page (`docs/legal/account-deletion-page.md`).
- RB-05 (D-82): a qualified person checks the exercises' How to text (the AI tool's steps and
  "Watch for", R-015).

Also before the release: the Skeleton checks SC-01 to SC-13 (R-006); the Progress and Settings
checks S5-01 to S5-07 and S6-01 to S6-09 (D-32, R-006); Legal's review (Q-049); and email through
Resend from FitSphere's domain (D-20).

## Sources of truth
- Documentation index and status: `docs/README.md`
- Product scope: `docs/product/product-brief.md`
- MVP scope and defaults (D-18, Accepted): `docs/product/mvp-scope.md`
- Backlog (post-MVP items, deferred edge cases): `docs/product/backlog.md`
- Requirements (REQ IDs): `docs/product/requirements.md`
- User journeys: `docs/product/user-journeys.md`
- Constraints, assumptions, open questions, risks (C-/A-/Q-/R- IDs): `docs/architecture/constraints-and-assumptions.md`
- Owner decisions (D- IDs, Accepted): `docs/product/owner-decisions-2026-10-27.md`
- Glossary: `docs/product/glossary.md`
- System context (Draft): `docs/architecture/system-context.md`
- Data and threat model, including the permission matrix (Draft): `docs/security/data-and-threat-model.md`
- System flows: `flow.md`
- Decisions: `docs/architecture/decisions/`
- Always-on invariants: `.claude/rules/project-invariants.md`
- Original business requirements (input, not edited): `docs/product/source/business-requirements.txt`
- Food list sources (IFCT 2017; used without NIN permission, D-25, accepted risk R-007), and
  dishes from FitSphere's standard-recipe sheet (D-26, amended): `docs/data/food-list-sources.md`,
  `docs/data/standard-recipe-sheet.csv`; brands' own labels (D-49): `docs/data/brand-labels-sheet.csv`
- Source documents read for the food data, for Legal's review (Q-049): `docs/sources/README.md`
  (the PDFs are kept outside the repository)
- Brief for Legal's review (Q-049), with the questions and the evidence checklist (not yet
  reviewed by Legal): `docs/legal/q-049-legal-brief.md`
- Contracts for the Skeleton slice (Draft): `docs/contracts/data-model.md`, `api-conventions.md`,
  `error-model.md`
- Verification (Accepted with the Skeleton plan): `docs/quality/test-strategy.md`, `definition-of-done.md`
- Current slice plan (Accepted): `docs/plans/progress-slice.md` (slice 5, built beside slice 6);
  `docs/plans/meal-logging-slice.md`; slice 4, built in parallel: `docs/plans/training-slice.md`;
  slice 6, built in parallel with slice 5: `docs/plans/settings-slice.md`; earlier slices:
  `docs/plans/home-daily-tracking-slice.md`,
  `docs/plans/skeleton-slice.md`
- Runbook (Draft — local setup, configuration names, paused project): `docs/operations/runbook.md`

If a referenced document does not exist, state that it is missing; do not invent its contents.

## Design source of truth
The app's design language (D-35, 2026-11-03). Follow it for UI work:
- `docs/design/design-system.md`: the brand palette, colour tokens for dark and light, type
  styles, shape, spacing and components.
- `docs/design/FitSphere-UI-UX-context.md`: the visual direction, components, the app-shell
  pattern, UX principles and copy rules. Its sections 5 (locked screens), 7 (decisions) and 8
  (tech choices) belong to the reference design and are examples only.

Examples only: `docs/design/reference-fitsphere/` (the `F0x-*-ui.md` files; see its README). Do
not build their features or apply their decisions here. What to build still comes from
`docs/product/` and the slice plans.

The project's rules come first: where a design file conflicts with an invariant, an owner
decision or an accepted ADR, those win and the conflict goes to the owner. Settled by D-35: the
icons are Lucide (`lucide-react-native`, in place of `@expo/vector-icons`; it needs
`react-native-svg` and so a new development build, so tell the owner before building), and the
fonts are Barlow Condensed and Barlow (`@expo-google-fonts/*`, no new build). "The user's time
zone" means Asia/Kolkata here (invariant 5). The redesign follows `docs/plans/ui-redesign.md`: each
screen is designed on the owner's canvas, locked by the owner, then built; the app's colours, fonts
and icons switched with the first screen, 1.1 Sign in (branch `ui-redesign`). Build only
locked screens.

## Working rules
1. Inspect the actual repository before proposing changes.
2. Read relevant requirements, rules, contracts and accepted ADRs before implementation.
3. Do not invent requirements, provider capabilities, benchmark results or security guarantees.
   If the requirements are ambiguous, check the Q- list and `mvp-scope.md`. Apply D-18 to
   questions that do not block safety or privacy; ask about the rest. Never guess silently.
4. For major choices, compare options against documented constraints and obtain human approval.
5. Do not silently change an Accepted ADR; propose a replacement ADR.
6. Treat health, body and meal data as sensitive in code, logs, tests, fixtures and output.
   Use synthetic data only.
7. Add or update tests for behavior changes.
8. Run relevant checks and report exactly what passed, failed or was not run.
9. Update the authoritative document when a requirement, contract or decision changes.
10. Prefer small, reviewable changes, each traceable to REQ IDs.

## Before coding
For non-trivial work: inspect first, prepare a plan that cites REQ IDs, identify risks and
tests, and wait for approval.
