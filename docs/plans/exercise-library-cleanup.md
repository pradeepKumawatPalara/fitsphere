# Exercise library cleanup (D-128)

The owner's trainer audit of `app.exercises`, 2026-12-07, and what changed. The audit itself (the
1,012-exercise reference list, each matched against the library) is the owner's Sheet *FitSphere exercise
library coverage audit*.

## How to load it

On the PC that has `apps/api/.env` with the shared database's `DATABASE_URL`, on this branch:

```
npm run exercises:refresh -w @fitsphere/api -- --dry-run
npm run exercises:refresh -w @fitsphere/api
```

The dry run backs up the tables and lists what would change, and changes nothing. If it reports rows in
another table (the coach app's) that name a dropped code, the second command stops; run it with
`-- --remap-references` to point them at the kept exercise. Each run prints the backup's folder and the
command that puts it back:

```
npm run exercises:restore -w @fitsphere/api -- backups/exercises/<UTC time>
```

Phones fetch the new list at their next sync (migration 0038's triggers mark the list changed).

## Duplicates merged (16)

| Dropped code | Dropped name | Kept code | Kept name |
|---|---|---|---|
| `ab-wheel-kneeling-rollout` | Ab Wheel Kneeling Rollout | `ab-wheel-rollout-kneeling` | Ab Wheel Rollout (Kneeling) |
| `ab-wheel-standing-rollout` | Ab Wheel Standing Rollout | `ab-wheel-rollout-standing` | Ab Wheel Rollout (Standing) |
| `bar-muscle-up` | Bar Muscle-Up | `muscle-up-bar` | Bar Muscle-Up |
| `cluster-squat-clean-thruster` | Cluster (Squat Clean Thruster) | `squat-clean-thruster-cluster` | Squat Clean Thruster (Cluster) |
| `deficit-hspu` | Deficit HSPU | `deficit-handstand-push-up` | Deficit Handstand Push-Up |
| `incline-dumbbell-curl` | Incline Dumbbell Curl | `dumbbell-incline-curl` | Incline Dumbbell Curl |
| `kettlebell-swing-american` | Kettlebell Swing (American) | `american-kettlebell-swing` | American Kettlebell Swing |
| `plank-jacks` | Plank Jacks | `plank-jack` | Plank Jack |
| `reverse-barbell-curl` | Reverse Barbell Curl | `barbell-reverse-curl` | Reverse Barbell Curl |
| `reverse-dumbbell-wrist-curl` | Reverse Dumbbell Wrist Curl | `dumbbell-reverse-wrist-curl` | Reverse Dumbbell Wrist Curl |
| `rope-pull-hand-over-hand` | Rope Pull (Hand-Over-Hand) | `hand-over-hand-rope-pull` | Hand-Over-Hand Rope Pull |
| `single-leg-kettlebell-deadlift` | Single-Leg Kettlebell Deadlift | `kettlebell-single-leg-deadlift` | Single-Leg Kettlebell Deadlift |
| `stability-ball-dumbbell-press` | Stability Ball Dumbbell Press | `dumbbell-press-on-stability-ball` | Dumbbell Press on Stability Ball |
| `stability-ball-stir-the-pot` | Stability Ball Stir the Pot | `stir-the-pot-stability-ball` | Stir the Pot (Stability Ball) |
| `triceps-rope-pushdown` | Triceps Rope Pushdown | `rope-triceps-pushdown` | Triceps Rope Pushdown |
| `tuck-jumps` | Tuck Jumps | `tuck-jump` | Tuck Jump |

The dropped name is a search word of the kept exercise, and its place in the library stays as a second place.

## Exercises added (50)

| Name | Category | Logged as | Compendium |
|---|---|---|---|
| Seated Barbell Overhead Press | Barbell › Shoulders | weight_reps | 02054 · 3.5 |
| California Press | Barbell › Arms | weight_reps | 02054 · 3.5 |
| Box Front Squat | Barbell › Legs | weight_reps | 02052 · 5.0 |
| Rack Pull Shrug | Barbell › Back | weight_reps | 02054 · 3.5 |
| Hip Snatch | Olympic Weightlifting › Snatch Family | weight_reps | 02050 · 6.0 |
| Kelso Shrug | Dumbbell › Back | weight_reps | 02054 · 3.5 |
| Dumbbell Pullover to Press | Dumbbell › Chest | weight_reps | 02054 · 3.5 |
| Chest-Supported Rear Delt Row | Dumbbell › Shoulders | weight_reps | 02054 · 3.5 |
| Incline Prone Y-Raise | Dumbbell › Shoulders | weight_reps | 02054 · 3.5 |
| Eccentric Wrist Extension | Dumbbell › Forearms | weight_reps | 02054 · 3.5 |
| Lat Prayer | Cable › Back | weight_reps | 02054 · 3.5 |
| Hack Squat Calf Raise | Machine › Legs | weight_reps | 02054 · 3.5 |
| Leg Press Hip Thrust | Machine › Glutes | weight_reps | 02054 · 3.5 |
| Weighted Dip | Bodyweight / Calisthenics › Push | weight_reps | 02022 · 3.8 |
| Pec Minor Dip | Bodyweight / Calisthenics › Push | reps | 02022 · 3.8 |
| Rack Chin | Bodyweight / Calisthenics › Pull | reps | 02022 · 3.8 |
| Pike Compression | Bodyweight / Calisthenics › Skills & Statics | reps | 02024 · 2.8 |
| Cartwheel | Bodyweight / Calisthenics › Skills & Statics | reps | — |
| Round-Off | Bodyweight / Calisthenics › Skills & Statics | reps | — |
| Back Handspring | Bodyweight / Calisthenics › Skills & Statics | reps | — |
| Handstand Pirouette | Bodyweight / Calisthenics › Skills & Statics | reps | — |
| Hanging Oblique Knee Raise | Core / Abs › Leg Raises | reps | 02024 · 2.8 |
| Stomach Vacuum | Core / Abs › Anti-Extension / Plank | time | — |
| Mountain Climber Jacks | Aerobic / Floor Cardio | time | 02020 · 7.5 |
| Medicine Ball Squat Throw | Medicine Ball / Slam Ball / Wall Ball | weight_reps | 02054 · 3.5 |
| Bob and Weave | Boxing / Combat / Martial Arts › Strikes & Drills | time | — |
| Band Tibialis Raise | Resistance Band › Lower | reps | 02054 · 3.5 |
| Fat Grip Hold | Grip / Forearm / Neck | weight_time | 02054 · 3.5 |
| Clubbell Mill | Clubs / Mace / Steel Mace | weight_reps | 02054 · 3.5 |
| Open Water Swimming | Aquatic / Swimming | distance_time | 18300 · 6.0 |
| 40-Yard Dash | Agility / Speed / SAQ › Cones / Drills | time | — |
| Cadillac Roll-Down | Pilates › Reformer / Equipment | reps | 02105 · 2.8 |
| Adductor Rock-Back | Mobility / Stretching › Dynamic | reps | 02101 · 2.3 |
| Overcoming Isometric Press | Isometrics | time | 02056 · 3.0 |
| Ankle Pumps | Rehab / Prehab / Corrective | reps | — |
| Sciatic Nerve Floss | Rehab / Prehab / Corrective | reps | — |
| Thunderbolt Pose (Vajrasana) | Yoga › Floor / Seated | time | 02175 · 2.3 |
| Puppy Pose (Uttana Shishosana) | Yoga › Floor / Seated | time | 02175 · 2.3 |
| Meditation | Yoga › Sequences & Pranayama | time_only | — |
| Yoga Nidra | Yoga › Sequences & Pranayama | time_only | — |
| Pickleball | — (no Sports category yet) | time_only | — |
| Padel | — (no Sports category yet) | time_only | — |
| Rugby | — (no Sports category yet) | time_only | 15560 · 8.3 |
| Baseball | — (no Sports category yet) | time_only | 15620 · 5.0 |
| Surfing | — (no Sports category yet) | time_only | 18220 · 3.0 |
| Brazilian Jiu-Jitsu | — (no Sports category yet) | time_only | 15430 · 10.3 |
| Muay Thai | Boxing / Combat / Martial Arts › Strikes & Drills | time_only | 15430 · 10.3 |
| Karate | Boxing / Combat / Martial Arts › Strikes & Drills | time_only | 15430 · 10.3 |
| Taekwondo | Boxing / Combat / Martial Arts › Strikes & Drills | time_only | 15430 · 10.3 |
| Downhill Skiing | — (no Sports category yet) | time_only | 19160 · 6.3 |

Values marked — have no row in the 2024 Adult Compendium: no calories are estimated for them, as for the
library's other such exercises. The others take the 2024 Compendium's code (pacompendium.com, read
2026-12-07) or the library's rule for that kind of movement (02054 · 3.5 for lifted moves, 02022 · 3.8 for
bodyweight, 02175 · 2.3 for held yoga poses, and so on).

## Other changes

- Our list's 233 names in sentence case are in Title Case ("Cable shrug" → "Cable Shrug"); codes are kept.
- 74 of our list's exercises have a place in the library's categories (rows added as `in our list as …`).
  32 sports stay in none: the library has no Sports category.
- Karate and Taekwondo are exercises of their own, no longer other names for Martial Arts.
- 22 search words added, among them Vajrasana, Surya Namaskar, Adho Mukha Svanasana, OHP, RDL and BB bench.

## Left for later

- Details (how-to, muscles) for the 74 newly placed exercises of our own list.
- A Sports category (`EXERCISE_SUB_GROUPS` and the phone's filter).
- Merging `feat/exercise-time-per-rep`, after which its importer writes `seconds_per_rep` and the refresh's
  own step for it can go.

