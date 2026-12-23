# Form reference for the exercise people

People copy what these figures do, so every movement in `pack.js` and `variants.js` has to match published form guides. Read the entry here before you change a movement, and check a new one the same way.

How the movements are checked:
1. The pose at the start, middle and end against the guide: stance, depth, torso angle, elbow path, grip, where the weight sits.
2. `check.js`: body in gear, body in body, feet under the floor, jumps between frames, for both people. `hipPoke`: the lower belly must not come out behind, between the thighs, when the hips fold deeply.
3. The joints: no elbow, knee or wrist past its real range, no upper arm, forearm, thigh or shin rolling on its own in any frame, no hand off its grip. The knee and the elbow are hinges: when the thigh stays still, the shin moves in one flat plane.
4. By eye, both people, from the app's camera and from behind (people turn the figure), at the deepest point of the hip fold too.

Rules for every exercise: whole foot flat unless the lift raises the heel, knees point where the toes point, spine neutral, head in line with the spine, wrists straight over the weight.

Contact, measured on both bodies (they are different sizes, so never by eye on one of them):
- A press touches the chest and a row touches the ribs: `chestF(R, y)` / `chestB(R, y)` give the skin at a height, `pressDn` uses them.
- Backs lie on their pads and the lower back lies on the floor when the guide says so: `backLine` with `seatG`, `FLAT`, `headRest`.
- A resting hand lies on the skin: `palmOn` (thigh), `crossed` (upper arms), `handsBehindHead`. Soles are flat on plates: `footPlate`.
- Bands fit round the leg (`loopOn`) and weight stacks rise with the cable (`stackup`).
- Arms swing far enough out to clear the thighs (`armSw`), and two hands that meet stop when the knuckles touch (`hug`).
- `sp` in a recipe's result is reserved: it sets how a spine bend is spread. Any other value there gives an empty picture.

Choices worth knowing:
- Dumbbell squat: one head of each dumbbell rests on the front of each shoulder, palms facing each other, elbows forward. Never held behind the body.
- Upright row stops at chest height with a wide grip. Front raise stops at shoulder height.
- Incline curl: palms turn up after the dumbbell has passed the thigh.
- Diamond push-up: index fingers and thumbs meet under the breastbone.
- Back extension stops when the body is a straight line.
- Leg press: the back lies low (about 32° from the floor), knees stop at 90°, before the hips roll off the pad.
- Concentration curl: lean forward until the upper arm rests on the inner thigh, upper arm still, other hand on the other thigh.
- Inchworm: the hips fold to about 110° with soft knees and the back rounds for the rest. No one folds 144° at the hips with straight legs.
- Dumbbell Row is the one-arm version with a hand and a knee on the bench.
- One-sided movements light up only the working side (`one: 'r'` or `'l'` in the recipe).

"Never" lists what the picture must not show. The notes are in our own words; the links are where they were checked (December 2026).

## Squats, lunges and leg machines

### squat — Barbell Back Squat (high bar)
- Never: bar on the neck, knees caving, heels lifting, low back tucking under at the bottom, hips shooting up first into a good-morning shape, bar drifting in front of the mid-foot.
- Checked against: https://strongerbyscience.com/how-to-squat/, https://barbend.com/back-squat/
### dumbbell squat — two dumbbells racked on the front of the shoulders
- Never: elbows dropping (dumbbells roll forward), dumbbells hovering off the shoulders, dumbbell passing through the chest/neck/chin, rounded upper back, heels up, knees in.
- Checked against: https://legionathletics.com/dumbbell-front-squats/, https://breakingmuscle.com/dumbbell-front-squat/, https://www.nasm.org/resource-center/exercise-library/dumbbell-front-squat, https://www.living.fit/blogs/news/how-to-front-squat-with-dumbbells-or-movement-breakdown, https://liftmanual.com/dumbbell-front-squat/, https://redefiningstrength.com/dumbbell-front-squat/
### bodyweight squat
- Never: knees caving, heels lifting, rounded back.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/
### wall sit
- Never: knees beyond toes, knees caving, low back arched off the wall, hips below knees.
- Checked against: https://barbend.com/wall-sit, https://health.clevelandclinic.org/wall-sits
### boxsquat — Box Squat
- Never: dropping/plopping, bouncing, relaxing or slumping on the box, rocking back then forward, low back rounding.
- Checked against: https://barbend.com/box-squat/, https://www.healthline.com/health/box-squats
### frontsquat — Front Squat (barbell)
- Never: elbows dropping, upper back rounding, bar held in the hands away from the shoulders, bar against the neck so it chokes, heels up.
- Checked against: https://barbend.com/front-squat/, https://www.crossfit.com/essentials/the-thruster, https://breakingmuscle.com/front-squat/
### goblet — Goblet Squat
- Never: rounded chest, weight swinging forward, knees caving, heels up, elbows forcing through the thighs (dumbbell through legs in mesh terms).
- Checked against: https://www.nasm.org/resource-center/exercise-library/goblet-squat, https://us.humankinetics.com/blogs/excerpt/how-to-do-a-goblet-squat, https://healthline.com/health/fitness-exercise/dumbbell-goblet-squat
### gobletheel — Heel-Elevated Goblet Squat
- Never: heels floating above the plates, forefoot lifting, plates sinking into feet, knees caving.
- Checked against: https://barbend.com/heels-elevated-goblet-squat/
### sumosq — Sumo Squat (DB), one dumbbell
- Never: knees collapsing in, torso pulled forward, rounded back.
- Checked against: https://www.healthline.com/health/fitness-exercise/sumo-squat-exercises
### smithsquat — Smith Machine Squat
- Never: feet directly far under/far ahead, low back rounding/tucking, knees caving, unrack hooks skipped is fine to omit.
- Checked against: https://at.repfitness.com/blogs/guides/smith-machine-squat
### hacksquat — Hack Squat (sled machine)
- Never: hips or low back peeling off the pad, heels lifting, knees caving, hard lockout.
- Checked against: https://www.healthline.com/health/fitness-exercise/hack-squat, https://repfitness.com/blogs/training/hack-squat, https://legionathletics.com/pendulum-squat, https://www.strengthlog.com/pendulum-squat/
### beltsquat — Belt Squat
- Never: belt round the waist/ribs, pulling with the arms, deep forward bend, knees caving.
- Checked against: https://legionathletics.com/belt-squat, https://barbell-logic.com/how-to-do-the-belt-squat-exercise/
### jumpsquat — Jump Squats
- Never: stiff/straight-knee landing, knees caving on landing, heel-slam, rounded back.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/116/squat-jumps/
### sissysquat — Sissy Squat
- Never: bending at the hips, low back arching, falling back, knees caving, heels dropping.
- Checked against: https://barbend.com/sissy-squat/
### thruster — Dumbbell Thrusters
- Never: pressing while still low, low-back arching at lockout, dumbbells ahead of the body overhead, elbows dropping in the squat, dumbbells hitting the head.
- Checked against: https://www.crossfit.com/essentials/the-thruster, https://experiencelife.lifetime.life/article/how-to-do-the-thruster/, https://barbend.com/dumbbell-thruster/
### splitsquat — Split Squat (static)
- Never: back knee striking floor, front heel lifting, front knee caving, hips twisting.
- Checked against: https://www.acefitness.org/resources/everyone/blog/6971/5-lunge-variations-for-leaner-legs/, https://powerliftingtechnique.com/smith-machine-split-squat/
### bulgarian — Bulgarian Split Squat
- Never: front heel up, knee caving, hips rotating, rear foot sliding through or lifting off the bench, heavy arch in low back.
- Checked against: https://www.nasm.org/resource-center/exercise-library/bulgarian-split-squat, https://www.webmd.com/fitness-exercise/how-to-do-split-squats
### fwdlunge — Forward Lunge / Walking Lunges
- Never: knee caving, front heel lifting, back knee slamming, torso collapsing forward.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/94/forward-lunge/, https://www.acefitness.org/resources/everyone/blog/6971/5-lunge-variations-for-leaner-legs/
### revlunge — Reverse Lunge  (own direction of step)
- Checked against: https://www.acefitness.org/resources/everyone/blog/6971/5-lunge-variations-for-leaner-legs/
### latlunge — Lateral Lunge
- Never: straight leg's foot rolling or lifting, bent knee caving, rounded back.
- Checked against: https://www.acefitness.org/resources/everyone/blog/6971/5-lunge-variations-for-leaner-legs/
### curtsy — Curtsy Lunge
- Never: hips twisting, front knee caving or splaying, legs passing through each other.
- Checked against: https://experiencelife.lifetime.life/article/break-it-down-the-curtsy-lunge/
### smithlunge — Smith Machine Lunge
- Never: stepping while the bar is loaded, bar path not straight, front heel up.
- Checked against: https://sweat.com/exercises/smith-machine-lunge, https://powerliftingtechnique.com/smith-machine-split-squat/
### stepup — Step-Ups / High Box Step-Up
- Never: push-off hop from the floor leg, heel hanging off box, knee caving, pelvis dropping/twisting, jumping down.
- Checked against: https://barbend.com/step-up/, https://www.masterclass.com/articles/step-ups-exercise-guide, https://opexfit.com/blog/the-step-up-exercise-select
### legpress — Leg Press
- Never: locked or hyper-extended knees, hips/low back lifting, knees caving, heels lifting, bouncing.
- Checked against: https://www.nasm.org/resource-center/exercise-library/leg-press, https://livestrong.com/article/13773374-leg-press-mistakes, https://www.myprotein.com/thezone/training/how-to-use-seated-leg-press-machine-positioning-variations/
### legpress_one — Single-Leg Leg Press
- Checked against: https://www.nasm.org/resource-center/exercise-library/leg-press
### legext — Leg Extension
- Never: pivot misaligned with knee, roller on the foot or mid-shin sliding, hips lifting, swinging/kicking, hyperextension.
- Checked against: https://repfitness.com/blogs/training/leg-extensions, https://powerliftingtechnique.com/how-to-do-leg-extensions-the-right-way/
### legext_one — Single-Leg Leg Extension

## Hinges, glutes and calves

### deadlift — Conventional Deadlift
- Checked against: https://stronglifts.com/deadlift/, https://fitnessvolt.com/powerlifting/guides/deadlift-technique-guide/
### sumodl — Sumo Deadlift
- Checked against: https://barbell-logic.com/how-to-sumo-deadlift/, https://fitnessvolt.com/powerlifting/guides/deadlift-technique-guide/
### trapbar — Trap Bar Deadlift
- Checked against: https://barbend.com/trap-bar-deadlift/
### rackpull — Rack Pull
- Checked against: https://www.roguefitness.com/theindex/movement-library/how-to-do-rack-pulls-for-strength-power, https://www.puregym.com/exercises/legs/hamstring-exercises/deadlifts/rack-pulls/
### hinge — Romanian Deadlift, Barbell RDL, Stiff-Leg Deadlift
- Checked against: https://barbell-logic.com/how-to-do-romanian-deadlifts/, https://www.boxrox.com/romanian-deadlift-vs-stiff-legged-deadlift/
### hinge_db — Dumbbell RDL
### sldl — Single-Leg RDL
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/127/single-arm-single-leg-romanian-dead-lift/, https://barbend.com/single-leg-romanian-deadlift/
### goodmorning — Good Morning
- Checked against: https://www.nasm.org/resource-center/exercise-library/good-mornings, https://barbend.com/good-morning-exercise/
### kbswing — Kettlebell Swing
- Checked against: https://www.nike.com/a/kettlebell-swings, https://blog.goodlifefitness.com/article/how-to-swing-a-kettlebell
### swing_db — Dumbbell Swings
- Checked against: https://getfitcraft.com/exercises/dumbbell-swings
### pullthrough — Cable Pull-Through
- Checked against: https://barbend.com/cable-pull-through/
### backext — 45° Back Extension
- Checked against: https://legionathletics.com/back-extensions/, https://www.unmc.edu/cfhl/_documents/back_extensions_transcript.txt, https://fitnessvolt.com/45-degree-hyperextension/
### superman — Superman Hold (new)
- Checked against: https://www.healthline.com/health/fitness/superman-exercise, https://www.hingehealth.com/resources/articles/superman-exercise/
### revhyper — Reverse Hyper
- Checked against: https://www.strengthlog.com/reverse-hyperextension, https://barbend.com/reverse-hyperextension/
### nordic — Nordic Curl; Glute-Ham Raise
- Checked against: https://us.humankinetics.com/blogs/excerpt/nordic-hamstring-curl, https://ucalgary.ca/shred-injuries/all-sports/soccer/nordic-hamstring-curl
### thrust — Barbell / Smith / Machine / B-Stance Hip Thrust, Kas Glute Bridge, light slow hip thrust
- Checked against: https://www.puregym.com/exercises/glutes/hip-thrusts/barbell-hip-thrust/, https://barbend.com/hip-thrust/, https://www.healthline.com/health/fitness-exercise/hip-thrusts, https://www.onnit.com/academy/how-to-do-b-stance-hip-thrusts-like-an-expert, https://www.healthline.com/health/kas-glute-bridge
### singlethrust — Single-Leg Hip Thrust
- Checked against: https://www.onnit.com/academy/how-to-do-b-stance-hip-thrusts-like-an-expert
### bridge — Glute Bridge, Banded, Weighted, Frog Pumps, Pulses
- Checked against: https://health.clevelandclinic.org/glute-bridges, https://www.nike.com/a/glute-bridges-exercise
### bridge_one — Single-Leg Glute Bridge
- Checked against: https://health.clevelandclinic.org/glute-bridges, https://www.nike.com/a/glute-bridges-exercise
### legcurl — Lying Leg Curl
- Checked against: https://www.strengthlog.com/lying-leg-curl/
### seatedcurl — Seated Leg Curl
- Checked against: https://www.puregym.com/exercises/legs/hamstring-exercises/hamstring-curls/seated-leg-curl/
### standcurl — Standing Single-Leg Curl
- Checked against: https://www.strengthlog.com/standing-leg-curl/
### ballcurl — Stability Ball Leg Curl
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/59/stability-ball-hamstring-curl/
### kickback — Cable Glute Kickback; Glute Kickback Machine
- Checked against: https://www.puregym.com/exercises/glutes/glute-kickbacks/cable-kickbacks/, https://www.unmc.edu/cfhl/_documents/cable_kickback_transcript.txt, https://www.strengthlog.com/machine-glute-kickbacks/
### abduct — Cable Hip Abduction
- Checked against: https://www.puregym.com/exercises/legs/inner-outer-thigh/cable-hip-abduction
### abductmach — Hip Abduction Machine
- Checked against: https://www.puregym.com/exercises/legs/inner-outer-thigh/seated-hip-abduction, https://www.ritfitsports.com/blogs/article/how-to-use-abductor-machine-for-glutes
### donkey — Donkey Kicks, Ankle-weight, Banded Kickback
- Checked against: https://www.strengthlog.com/donkey-kicks/, https://healthline.com/health/fitness-exercise/donkey-kick, https://www.healthline.com/health/exercise-fitness/fire-hydrant-exercise
### hydrant — Fire Hydrants
- Checked against: https://www.healthline.com/health/exercise-fitness/fire-hydrant-exercise, https://www.physitrack.com/en-gb/exercise-library/how-to-perform-the-fire-hydrant-exercise
### latwalk — Banded Lateral Walk
- Checked against: https://sweat.com/exercises/lateral-band-walk.md
### sidelying — Side-Lying Leg Raise
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/38/side-lying-hip-abduction/
### calf — Standing Calf Raise
- Checked against: https://legionathletics.com/standing-calf-raise/
### calf_smith — Smith Machine Calf Raise
### singlecalf — Single-Leg (DB) Calf Raise
- Checked against: https://www.puregym.com/exercises/legs/calf-exercises/single-leg-calf-raises/
### seatedcalf — Seated Calf Raise
- Checked against: https://legionathletics.com/seated-calf-raise/
### donkeycalf — Donkey Calf Raise
- Checked against: https://www.strengthlog.com/donkey-calf-raises/, https://legionathletics.com/standing-calf-raise/
### lpcalf — Leg Press Calf Press
- Checked against: https://legionathletics.com/standing-calf-raise/
### tibialis — Tibialis Raise
- Checked against: https://www.strengthlog.com/tibialis-raise/, https://www.hingehealth.com/resources/articles/tibialis-raises

## Rows and pulls

### row_bb — Barbell Bent-Over Row
- Checked against: https://www.onnit.com/academy/bent-over-row, https://barbend.com/barbell-row/, https://www.healthline.com/health/fitness/bent-over-row, https://builtwithscience.com/how-to-do-barbell-rows/, https://www.acefitness.org/resources/everyone/exercise-library/12/bent-over-row/
### row_bb — Pendlay Row — NEEDS ITS OWN ANIMATION
- Checked against: https://stronglifts.com/barbell-row/, https://barbend.com/pendlay-row/
### row — two-arm bent-over dumbbell row
- Checked against: https://barbend.com/barbell-row/, https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/
### row_one — One-arm dumbbell row (bench)
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/, https://www.puregym.com/exercises/back/rows/single-arm-dumbbell-row/
### tbar — T-Bar Row (landmine)
- Checked against: https://www.puregym.com/exercises/back/rows/landmine-row/, https://www.garagegymreviews.com/t-bar-row, https://barbend.com/t-bar-row/
### tbar — Meadows Row — NEEDS ITS OWN ANIMATION
- Checked against: https://learn.athleanx.com/articles/back-for-men/how-to-do-the-meadows-row, https://www.setforset.com/blogs/news/meadows-rows
### sealrow — Seal Row
- Checked against: https://legionathletics.com/seal-row
### cprow — Chest-Supported Dumbbell Row
- Checked against: https://barbend.com/chest-supported-row/, https://www.coachweb.com/back-exercises/9105/incline-bench-row
### invrow — Inverted Row
- Checked against: https://breakingmuscle.com/inverted-row/
### renegade — Renegade Row
- Checked against: https://barbend.com/renegade-row/
### seatedrow — Seated Cable Row and close grip (same animation)
- Checked against: https://breakingmuscle.com/seated-cable-row/, https://www.puregym.com/exercises/back/rows/seated-cable-row/
### seatedrow — Machine Row (chest supported) — NEEDS ITS OWN ANIMATION
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/168/seated-row/
### seatedrow — Band Row — NEEDS ITS OWN ANIMATION
- Checked against: https://sweat.com/exercises/seated-resistance-band-row, https://www.acefitness.org/resources/everyone/exercise-library/168/seated-row/
### seatedrow_one — Single-Arm Cable Row
- Checked against: https://sweat.com/exercises/single-arm-seated-cable-row
### seatedrow_wide — Wide-Grip Cable Row
- Checked against: https://breakingmuscle.com/seated-cable-row/, https://www.puregym.com/exercises/back/rows/seated-cable-row/
### pulldown — Lat Pulldown
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/158/seated-lat-pulldown/, https://www.nasm.org/resource-center/blog/training/the-biomechanics-of-the-lat-pulldown-muscles-grips-and-form
### pulldown — Band Pulldown — NEEDS ITS OWN ANIMATION
- Checked against: https://liftosaur.com/exercises/band-kneeling-pulldown
### pulldown_close — Close-Grip Pulldown
- Checked against: https://legionathletics.com/close-grip-lat-pulldown
### pulldown_one — Single-Arm Pulldown (kneeling)
- Checked against: https://www.puregym.com/exercises/back/lat-exercises/kneeling-lat-pulldown/, https://legionathletics.com/single-arm-lat-pulldown/
### straightarm — Straight-Arm Pulldown (bar)
- Checked against: https://www.puregym.com/exercises/back/lat-exercises/straight-arm-lat-pulldown/, https://www.onnit.com/academy/straight-arm-pulldown
### straightarm — Rope Pullover
- Checked against: https://www.onnit.com/academy/straight-arm-pulldown
### pullover — Dumbbell Pullover
- Checked against: https://www.healthline.com/health/fitness/dumbbell-pullover, https://breakingmuscle.com/dumbbell-pullover/
### pullup — Pull-Up
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/191/pull-up/, https://www.strengthlog.com/assisted-pull-up/
### pullup — Assisted Pull-Up — NEEDS ITS OWN ANIMATION
- Checked against: https://www.strengthlog.com/assisted-pull-up/, https://www.hoistfitness.com/pages/hd-3700-chin-dip-assist
### pullup_chin — Chin-Up
- Checked against: https://www.acefitness.org/education-and-resources/lifestyle/exercise-library/190/chin-ups
### facepull — Face Pull
- Checked against: https://www.healthline.com/health/face-pulls, https://www.gymshark.com/blog/article/how-to-do-face-pulls, https://www.nasm.org/resource-center/exercise-library/face-pull
### reardelt — Bent-over Rear Delt Fly
- Checked against: https://barbend.com/reverse-flye/
### revpec — Reverse Pec Deck
- Checked against: https://www.garagegymreviews.com/reverse-pec-deck
### pullapart — Band Pull-Apart
- Checked against: https://www.columbiadoctors.org/health-library/multimedia/chest-level-pull-arms-straight/
### yraise — Incline Y-Raise
- Checked against: https://www.puregym.com/exercises/arms-and-shoulders/rear-delt-exercises/y-raises/
### uprow — Upright Row, wide grip (injury risk: shoulder impingement)
- Checked against: https://www.puregym.com/exercises/arms-and-shoulders/upright-rows/barbell-upright-row/, https://www.lesmills.com/us/fit-planet/fitness/upright-rows, https://barbend.com/reasons-why-upright-rows-are-bad

## Presses, dips and shoulders

### bench — Flat Barbell Bench Press / Flat Bench Press
- Never: flare 90°; bar to neck or collarbones; bounce; hips off bench; feet lifting or on the bench; bent-back wrists.
- Checked against: https://stronglifts.com/bench-press/, https://www.strongerbyscience.com/how-to-bench/, https://health.clevelandclinic.org/bench-press-form
### bench_close — Close-Grip Bench Press
- Never: diamond-narrow grip; elbows flaring out; wrists bent; bounce.
- Checked against: https://barbend.com/close-grip-bench-press-mistakes/, https://www.nasm.org/resource-center/exercise-library/close-grip-bench-press
### bench_db — Flat Dumbbell Bench Press
- Never: elbows 90° out; dumbbells drifting wide with forearms tilted; arched low back; feet off the floor.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/, https://health.clevelandclinic.org/bench-press-form
### bench_smith — Smith Machine Bench
- Never: bar landing on neck/upper chest; bar leaving the rails; flare 90°.
- Checked against: https://ca.repfitness.com/blogs/training/smith-machine-bench-press, https://stronglifts.com/bench-press/
### incline_bb, incline_smith — Incline Barbell / Smith Press
- Never: bar to the throat; bar to the belly; flare 90°; low back arched off the pad; hips lifting.
- Checked against: https://www.nasm.org/resource-center/exercise-library/incline-barbell-bench-press, https://www.strongerbyscience.com/how-to-bench/, https://health.clevelandclinic.org/bench-press-form
### inclinepress — Incline Dumbbell Press
- Never: elbows far behind the torso, dumbbells over the face on the way down, arched back.
### declinebench — Decline Bench Press
- Never: unsecured legs; bar toward neck/face; bounce; head off the bench.
- Checked against: https://barbend.com/decline-bench-press, https://health.clevelandclinic.org/bench-press-form
### machpress — Machine Chest Press / Incline Machine Press / Hammer Strength Press
- Never: handles at neck/shoulder level; elbows 90° out; handles far behind the chest; locked-out slam; back coming off pad.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/188/seated-chest-press/, https://www.nasm.org/resource-center/exercise-library/chest-press-machine, https://uwo.ca/campusrec/orientation/equipment_guides/chest.html
### dbfly — Dumbbell Flyes
- Never: straight locked elbows; elbows bending more on the way down (becomes a press); hands dropping below torso level; fast drop.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/21/lying-chest-fly/
### seatedfly — Pec Deck
- Never: arms forced far behind the torso; elbows pumping (press); shoulders rolling forward; torso rocking.
- Checked against: https://legionathletics.com/pec-deck/, https://uwo.ca/campusrec/orientation/equipment_guides/chest.html
### midfly — Cable Flyes
- Never: pressing; elbows changing angle; shoulders rounding; torso swinging.
- Checked against: https://legionathletics.com/cable-crossover
### highlowfly — High-to-Low Cable Fly
- Never: same as midfly; hands going behind/above the head at the start.
- Checked against: https://legionathletics.com/cable-crossover
### lowhighfly — Low-to-High Cable Fly
- Never: swaying; curling the weight; hands overhead; shoulders shrugging.
- Checked against: https://legionathletics.com/low-to-high-cable-fly/
### svend — Svend Press
- Checked against: https://fitnessvolt.com/svend-press/
### dip — Chest Dips / Tricep Dips — NEED TWO ANIMATIONS
- Never: shoulders well below elbows; shrugged or rolled-forward shoulders; flared elbows; bounce/kip.
- Checked against: https://stronglifts.com/dips/, https://fitnessvolt.com/chest-dips-vs-triceps-dips/
### benchdip — Bench Dips
- Never: hips drifting far forward; depth below 90°; shoulders shrugged to ears or rolled forward; elbows flaring. (StrongLifts advises against bench dips altogether for shoulder stress, so keep depth conservative.)
- Checked against: https://www.nasm.org/resource-center/exercise-library/bench-dips, https://www.healthline.com/health/fitness-exercise/bench-dips, https://stronglifts.com/dips/
### pushup — Push-Ups
- Never: hips sagging or piked; elbows 90° out; head dropping/craning; only hips moving ("worm").
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/, https://health.clevelandclinic.org/how-to-do-a-push-up
### pushup — Deficit Push-Ups — NEEDS ITS OWN ANIMATION
- Never: extreme depth with shoulders rolling forward; flare; sagging.
- Checked against: https://fitnessvolt.com/deficit-push-ups/
### inclinepushup — Incline Push-Ups
- Never: hips bent or sagging; head reaching to the bench first.
- Checked against: https://health.clevelandclinic.org/how-to-do-a-push-up
### pushup_diamond — Diamond Push-Ups
- Never: elbows winging out; hands under the chin/face; hips dropping.
- Checked against: https://health.clevelandclinic.org/how-to-do-a-push-up
### pike push-up (new)
- Never: neck crushed or weight on the crown; elbows flared wide; hips dropping into a plank; low back sagging.
- Checked against: https://www.nasm.org/resource-center/exercise-library/pike-push-up, https://antranik.org/pike-pushups/, https://health.clevelandclinic.org/how-to-do-a-push-up
### ohp — Standing Overhead DB Press / Standing DB Press
- Never: arched low back; leg drive; elbows flared straight back-and-out behind; dumbbells ending in front of or behind the body line.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/, https://stronglifts.com/overhead-press/, https://sweat.com/exercises/seated-dumbbell-press
### bbohp — Barbell Overhead Press
- Never: bar going through the face or looping forward around it; big lower-back arch; knee dip (push press); wrists bent back; bar behind head.
- Checked against: https://stronglifts.com/overhead-press/, https://experiencelife.lifetime.life/article/break-it-down-the-overhead-press/
### arnold — Arnold Press
- Never: elbows behind the torso; arched back; forearms crossing; jerking the rotation.
- Checked against: https://barbend.com/arnold-press/
### seatedpress — Seated Dumbbell Press / Seated DB Shoulder Press
- Never: back arching off the pad; low recline; elbows dropping far below shoulder; dumbbells behind the head.
- Checked against: https://sweat.com/exercises/seated-dumbbell-press, https://www.acefitness.org/resources/everyone/exercise-library/45/seated-overhead-press/
### seatedpress_mach — Machine Shoulder Press
- Never: handles starting far below shoulders; back arching; elbows straight out behind.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/186/seated-shoulder-press/
### seatedpress_smith — Seated Smith Press
- Never: bar behind neck; bar through the face; looking at the ceiling; heavy back arch.
- Checked against: https://repfitness.com/blogs/training/smith-machine-shoulder-press, https://www.acefitness.org/resources/everyone/exercise-library/186/seated-shoulder-press/
### landmine — Landmine Press
- Never: straight vertical press; elbow flaring ("high five") or slipping behind the torso; low-back arch; twisting.
- Checked against: https://legionathletics.com/landmine-press, https://us.humankinetics.com/blogs/excerpt/landmine-shoulder-press
### latraise — DB Lateral Raise
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/26/lateral-raise/
### latraise — Seated Lateral Raise (dumbbell) — NEEDS ITS OWN ANIMATION
- Checked against: https://weighttraining.guide/exercises/seated-dumbbell-lateral-raise
### seatedlat — Machine Lateral Raise / Seated Lateral Raise
- Never: shrug; going well above shoulders; pads drifting; torso heaving.
- Checked against: https://legionathletics.com/machine-lateral-raise/
### cablelat — Cable Lateral Raise
- Never: cable through the body; shrug; heaving; above shoulder height.
- Checked against: https://legionathletics.com/cable-lateral-raise
### leanlat — Lean-Away Lateral Raise
- Never: hips swinging; bending sideways at the waist; shrug; feet away from the pole so it looks like falling.
- Checked against: https://weighttraining.guide/exercises/leaning-dumbbell-lateral-raise
### frontraise — Front Raise
- Never: hip thrust/swing; leaning back; going overhead; shrugging.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/54/front-raise, https://barbend.com/dumbbell-front-raise/

## Arms and core

### curl : Dumbbell Curl, Bicep Curls, Bicep Curl
- Never: torso swing / back arching, elbows drifting forward or out, shrugging, bent wrists, dumbbells clipping thighs.
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/44/seated-biceps-curl/, https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/
### curl_bb : Barbell Curl, EZ-Bar Curl
- Checked against: https://www.nasm.org/resource-center/exercise-library/barbell-bicep-curl, https://www.coachweb.com/biceps-exercises/7123/how-to-master-the-ez-bar-curl
### curl_ham : Hammer Curls, Hammer Curl
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/, https://www.healthline.com/health/fitness/hammer-curls
### curl_ham variant : Cross-Body Hammer Curl — NEEDS ITS OWN ANIMATION
- Checked against: https://www.healthline.com/health/fitness/hammer-curls
### conccurl : Concentration Curl
- Checked against: https://barbend.com/concentration-curl/
### inclinecurl : Incline DB Curl
- Checked against: https://www.healthline.com/health/incline-dumbbell-curl
### spidercurl : Spider Curl
- Checked against: https://www.catalystathletics.com/exercise/835/Dumbbell-Spider-Curl
### preacher : Preacher Curl
- Checked against: https://barbend.com/preacher-curl/, https://us.humankinetics.com/blogs/excerpt/the-better-way-to-perform-preacher-curls
### cablecurl : Cable Curl
- Checked against: https://www.setforset.com/blogs/news/cable-curl
### cablecurl_rope : Rope Hammer Curl — needs rope + neutral grip
- Checked against: https://www.setforset.com/blogs/news/cable-curl
### pushdown : Rope Pushdown / Tricep Pushdown (rope), Straight-Bar Pushdown
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/, https://barbend.com/triceps-pushdown/
### skull : Skull Crushers (lying triceps extension) — INJURY RISK
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/36/lying-barbell-triceps-extensions/, https://barbend.com/skull-crushers/
### ohext : Overhead DB Extension (one DB, both hands) — INJURY RISK (overhead)
- Checked against: https://www.puregym.com/exercises/arms-and-shoulders/tricep-extension/overhead-tricep-extension/, https://barbend.com/overhead-triceps-extension/
### cableohext : Overhead Cable Extension, facing away
- Checked against: https://www.catalystathletics.com/exercise/817/Cable-Overhead-Tricep-Extension
### cablekick : Cable Kickback (tricep)
- Checked against: https://fitnessvolt.com/cable-tricep-kickback-triceps/, https://barbend.com/how-to-do-triceps-kickback/
### plank : Plank — BACK: NEUTRAL, static
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/32/front-plank/
### plankup : Plank-to-Pushup — BACK: NEUTRAL
- Checked against: https://www.tomsguide.com/how-to/how-to-do-up-down-plank
### plank_jack : Plank Jacks — BACK: NEUTRAL (flat)
- Checked against: https://www.healthline.com/health/exercise-fitness/plank-jacks
### shouldertap : Plank Shoulder Taps — BACK: NEUTRAL
- Checked against: https://www.coachweb.com/core-exercises/8846/plank-shoulder-tap
### sideplank : Side Plank (both names) — BACK: NEUTRAL, no side sag, static
- Checked against: https://www.healthline.com/health/side-plank, https://www.acefitness.org/resources/everyone/exercise-library/100/side-plank-modified/
### hollow : Hollow Body Hold — BACK: FLAT, pressed into floor (no gap), static
- Checked against: https://barbend.com/hollow-hold/
### deadbug : Dead Bug, Dead Bug Hold — BACK: FLAT on floor the whole time
- Checked against: https://www.nasm.org/resource-center/exercise-library/dead-bug, https://www.acefitness.org/resources/everyone/exercise-library/147/supine-dead-bug/
### birddog : Bird Dog — BACK: NEUTRAL, motionless
- Checked against: https://www.acefitness.org/resources/everyone/exercise-library/14/bird-dog/
### bearhold : Bear Crawl Hold — BACK: FLAT / slightly rounded (never arched), static
- Checked against: https://www.healthline.com/health/fitness/bear-crawl-workout
### crunch : Weighted Cable Crunch (kneeling) — BACK: FLEXES (curls), then returns to neutral
- Checked against: https://coachweb.com/fitness/abs-exercises/cable-crunch, https://barbend.com/cable-crunch/
### abmachine : Ab Crunch Machine — BACK: FLEXES
- Checked against: https://legionathletics.com/ab-crunch-machine/
### situp : Decline Weighted Sit-Up — BACK: CURLS up and uncurls (not flat-backed hinge)
- Checked against: https://www.healthline.com/health/exercise-fitness/decline-sit-ups
### bicycle : Bicycle Crunches — BACK: FLAT on floor; upper back curled and rotating
- Checked against: https://www.onepeloton.com/blog/bicycle-crunches
### revcrunch : Reverse Crunch — BACK: flat at start, then ROUNDS as hips lift
- Checked against: https://www.healthline.com/health/reverse-crunches
### lyingraise : Lying Leg Raise — BACK: FLAT, pressed down
- Checked against: https://www.strengthlog.com/lying-leg-raise/
### toetouch : Toe Touches — BACK: FLAT low back; upper back curls
- Checked against: https://www.puregym.com/exercises/abs/toe-touches/
### vup : V-Ups — BACK: not arched; lifts off floor in a braced, slightly rounded/neutral line
- Checked against: https://www.webmd.com/fitness-exercise/how-to-do-v-ups
### twist : Russian Twists, Seated Russian Twist, Decline Russian Twist — BACK: NEUTRAL, long (not rounded)
- Checked against: https://www.nasm.org/resource-center/exercise-library/russian-twist, https://www.healthline.com/health/russian-twist, https://catalystathletics.com/exercise/703/Decline-Anti-Rotation-Russian-Twist/
### sidebend (app name "Standing Oblique Crunch {Elbow to knee}") — BACK: tall, small SIDE flex
### Dumbbell side bend (only if used anywhere) — BACK: pure LATERAL flex, no twist/lean
- Checked against: https://www.strengthlog.com/dumbbell-side-bend/, https://www.sweat.com/blogs/exercises/standing-oblique-crunch
### woodchop : Cable Woodchopper, high to low — BACK: NEUTRAL, braced; rotation with slight forward flexion at finish
- Checked against: https://www.strengthlog.com/cable-machine-wood-chop-high-to-low/
### pallof : Pallof Press — BACK: NEUTRAL, ZERO rotation
- Checked against: https://www.strengthlog.com/pallof-press/
### rollout : Ab Wheel Rollout (kneeling) — BACK: FLAT / slight posterior tuck, never sags. INJURY RISK
- Checked against: https://www.puregym.com/exercises/abs/ab-wheel-rollouts/
### legraise : Hanging Leg Raises — BACK: neutral/slight tuck at bottom, ROUNDS (pelvis curls) at top
- Checked against: https://www.puregym.com/exercises/abs/hanging-leg-raises/
### kneeraise : Hanging Knee Raise — BACK: as above
### captain : Captain's Chair Knee Raise — BACK: against the pad, rounds only low down at the top
- Checked against: https://www.strengthlog.com/captains-chair-knee-raise/, https://www.uwo.ca/campusrec/orientation/equipment_guides/abs.html
### lmrotate : Landmine Rotation — BACK: NEUTRAL, turns from hips/feet and upper back, not lumbar. INJURY RISK
- Checked against: https://www.strengthlog.com/landmine-rotation/

## Cardio and warm-ups

### walk — Incline Treadmill Walk, Incline Walk (finisher)
- Never: holding rails; leaning back; same arm and leg forward together; landing far out in front; hunched back; both feet off the belt.
- Checked against: https://onepeloton.com/blog/incline-treadmill-walking, https://en.wikipedia.org/wiki/Gait_(human, https://medicine.missouri.edu/sites/default/files/pm-r/Normal_Gait.pdf, https://en.wikipedia.org/wiki/Lower-limb_walking_pattern
### walk_out — Outdoor Walk, Brisk Walk / Hill Walk
- Never: a float phase (that is running), head down, overstriding.
### run — Treadmill Run
- Never: straight-knee heel landing far ahead of the body; arms in step with the same-side leg; big bouncing; arms swinging across chest; rails held.
- Checked against: https://www.healthline.com/health/fitness/running-gait, https://www.on.com/en-ca/stories/proper-running-form, https://run.outsideonline.com/training/getting-started/the-basics-of-arm-form-for-runners/, https://www.physio-pedia.com/Running_Biomechanics
### bike — Stationary Bike, Bike (easy pace)
- Never: hips rocking side to side; knee fully locked; knees flaring out or caving; rounded back; weight hanging on hands; heel sharply dropped or toe pointed hard; feet drifting off pedals.
- Checked against: https://www.hss.edu/health-library/move-better/set-up-exercise-bike, https://cyclingweekly.com/fitness/bike-fit/set-saddle-height-how-to-25379
### elliptical — Elliptical
- Never: toes-only/heels lifting high; locked knees; leaning on handles or console; slumping; side-to-side wiggle of hips; same-side arm and leg both forward.
- Checked against: https://www.harvardhealth.org/staying-healthy/why-you-should-try-ellipticals, https://www.hss.edu/health-library/move-better/elliptical-benefits
### rower — Rowing Machine
- Never: arms bending first; back opening before legs; seat shooting back while handle stays (hips ahead of shoulders); knees bending before hands clear them; lunging past vertical shins; big layback; rounded back; shrugged shoulders; wrists cocked.
- Checked against: https://www.concept2.com/training/rowing-technique, https://www.concept2.com/training/improve-your-rowing-technique, https://www.onepeloton.com/blog/proper-rowing-machine-form, https://www.gearpatrol.com/fitness/a45211304/expert-indoor-rowing-tips/
### stairs — Stairmaster
- Never: toes-only with heel hanging; weight on arms / locked elbows propped on rails; folding over and looking at feet; rigid lean back; tiny fast hops; sinking to the floor of the machine.
- Checked against: https://www.dummies.com/article/body-mind-spirit/physical-health-well-being/exercise-movement/cardio/how-to-use-a-stair-climber-198441/, https://health.clevelandclinic.org/stairmaster-benefits-and-workouts
### sled — Sled Push
- Never: rounded or sagging lower back; hips popping up / chest dropping; head craned up; jogging with a float; arms bending and straightening each step; very low 90° torso (advanced only).
- Checked against: https://www.healthline.com/health/sled-push, https://www.strengthlog.com/?p=37047
### ropes — Battle Ropes, alternating waves
- Never: rounded back; standing bolt upright with locked knees; both arms together (that is a different exercise); bending at the waist with each wave; hands above head.
- Checked against: https://www.nike.com/a/battle-ropes-benefits-workout, https://www.anytimefitness.com/blog/6-ways-to-fight-the-battle-ropes-and-win
### jumprope — Jump Rope
- Never: big jumps, heels kicked to glutes, knees tucked; flat-heel landing; arm windmills; elbows flared; hunching.
- Checked against: https://www.garagegymreviews.com/how-to-jump-rope
### burpee — Burpees (app: "Chest to the floor, jump at the top", "Scale by stepping back")
- Never: hips sagging/lower back arching on the way down or up (no "worm"); hands far ahead of shoulders; heels up in the squat; rounding deeply to reach floor with straight legs; stiff-legged landing; slamming.
- Checked against: https://health.clevelandclinic.org/how-to-do-burpee, https://www.crossfit.com/essentials/the-burpee
### jack — Jumping Jacks
- Never: straight-knee stiff landings; knees caving inward; arched lower back; arms swung forward instead of sideways; hands through head.
- Checked against: https://www.nasm.org/resource-center/exercise-library/jumping-jacks
### highknees — High Knees
- Never: leaning back to get knees up; slumping forward; flat heel stomps; same-side arm with knee; feet travelling far in front.
- Checked against: https://www.healthline.com/health/fitness/high-knees-benefits
### climber — Mountain Climbers, Slow Mountain Climbers
- Never: hips piked up; lower back sagging; shoulders drifting behind hands; hands far ahead; upper body bouncing.
- Checked against: https://livestrong.com/article/13728682-mountain-climber-exercise-mistakes, https://www.coachweb.com/full-body-workouts/5501/conquer-the-mountain-climber-exercise, https://www.acefitness.org/resources/everyone/exercise-library/41/push-up/
### wgs — World's greatest stretch
- Never: rotating with the wrong arm (away from front leg); front knee caving or far past toes; front heel up; rounded back; support elbow collapsed.
- Checked against: https://www.onepeloton.com/blog/worlds-greatest-stretch, https://www.sweat.com/exercises/worlds-greatest-stretch
### armcircle — Arm circles
- Never: shrugging, arched back, circles made from the wrists or elbows only.
- Checked against: https://umaine.edu/outdoorleadership/arm-circles/, https://www.commonspirit.org/conditions-treatments/arm-circles
### legswing — Leg swings (front-back; side-to-side)
- Never: arching/rounding the back to get height; hips twisting; high ballistic kicks; unsupported wobble.
- Checked against: https://spotebi.com/exercise-guide/lateral-leg-swings/
### catcow — Cat-cow
- Never: neck thrown back; rocking forward/back; bent elbows; only the neck or hips moving.
- Checked against: https://health.clevelandclinic.org/cat-cow-stretch, https://www.acefitness.org/resources/everyone/exercise-library/15/cat-cow/
### hipcircle — Hip circles (TWO exercises share the name)
- Never: big fast whipping, bending deeply at the waist.
- Checked against: https://support.runna.com/en/articles/8837242-hip-circles-exercise-tutorial, https://fitbod.me/exercises/standing-hip-circle
### anklecircle — Ankle circles
- Never: whole leg circling; rolling the ankle while weight is on it.
- Checked against: https://www.ummhealth.org/health-library/foot-and-ankle-exercises-ankle-circles
### inchworm — Inchworm
- Never: hips sagging or snaking in plank; hands walked far past shoulders; knees locked hard; neck cranked; jerking up with a rounded back.
- Checked against: https://onepeloton.com/blog/inchworm-exercise
### passthrough — Band pass-through / shoulder dislocates
- Never: narrow grip; elbows bending; one arm leading; lower back arching; chin jutting; fast swinging; band passing through head.
- Checked against: https://getfitcraft.com/exercises/shoulder-dislocates
### foamroll — Foam roller, upper back (thoracic extension)
- Never: roller under lower back or neck; big lumbar arch; head flung back; yanking the neck.
- Checked against: https://www.acefitness.org/resources/pros/expert-articles/7960/thoracic-mobility-exercises-to-address-shoulder-pain/
### hip9090 — 90/90 hip switch
- Never: knees moving opposite ways in a butterfly; collapsed, twisted back; knees passing through each other or the floor; feet teleporting.
- Checked against: https://health.clevelandclinic.org/90-90-stretch/, https://livestrong.com/article/13771782-cant-do-90-90-hip-switch
### hipflex — Half-kneeling hip flexor stretch
- Never: arching lower back; leaning torso forward; front knee far past toes; deep lunge sink.
- Checked against: https://www.hingehealth.com/gb/en/resources/articles/kneeling-hip-flexor-stretch/
### couch — Couch stretch
- Never: overarching; front knee past ankle or caving; hips open to the side; bouncing into it.
- Checked against: https://www.healthline.com/health/couch-stretch

## Written tips

The short tips next to each exercise (`library.js`, `data.js`, `data-qxeen.js`, `public/exlib.js`, `DRILLS` in both `coach.js`) were compared with published guides in December 2026. The old wordings and what replaced them are in `TIP_FIX` in `library.js`, which also corrects plans saved with the old text. Changing a tip: edit it, add old and new to `TIP_FIX`, run `dev/tests/unit-plan.py`.

House rules for tips: depth is "as far as your back stays flat" or "until the upper arms are level", never "as deep as you can"; never tell people to lock a loaded joint, hang loose from the shoulders, chase a big stretch at the shoulder, or look up hard; no claims a guide would not make.

Changed, and where it was checked:
- 45° Back Extension: https://bretcontreras.com/industry-rant-back-extensions-reverse-hypers/
- Ab Crunch Machine: https://legionathletics.com/ab-crunch-machine/
- Ab Wheel Rollout: https://www.puregym.com/exercises/abs/ab-wheel-rollouts/
- B-Stance Hip Thrust: https://www.onnit.com/academy/how-to-do-b-stance-hip-thrusts-like-an-expert
- Band Pull-Apart: https://www.columbiadoctors.org/health-library/multimedia/chest-level-pull-arms-straight/
- Barbell Back Squat: https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/
- Barbell Bent-Over Row: https://stronglifts.com/barbell-row/
- Barbell Curl + Rope Pushdown: https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/
- Barbell RDL: https://barbell-logic.com/how-to-do-romanian-deadlifts/
- Belt Squat: https://legionathletics.com/belt-squat
- Bench Dips: https://www.healthline.com/health/fitness-exercise/bench-dips
- Bench Dips + DB Curl: https://www.nasm.org/resource-center/exercise-library/bench-dips
- Bicycle Crunches: https://www.onepeloton.com/blog/bicycle-crunches
- Bodyweight squats (warm-up): https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/
- Box Squat: https://barbend.com/box-squat/
- Burpees: https://health.clevelandclinic.org/how-to-do-burpee
- Cable Flyes: https://us.humankinetics.com/blogs/excerpt/try-this-move-cable-fly
- Cable Kickback (tricep) + Cable Curl: https://www.acefitness.org/resources/everyone/exercise-library/70/bicep-curl/, https://barbend.com/how-to-do-triceps-kickback/
- Cat-cow (warm-up): https://health.clevelandclinic.org/cat-cow-stretch
- Chest Dips: https://fitnessvolt.com/chest-dips-vs-triceps-dips/, https://www.nike.com/a/how-and-why-to-do-tricep-dips
- Close-Grip Bench Press: https://barbend.com/close-grip-bench-press
- Cross-Body Hammer Curl + Spider Curl: https://www.healthline.com/health/fitness/hammer-curls
- Dumbbell Flyes + Tricep Dips: https://www.nike.com/a/how-and-why-to-do-tricep-dips
- Dumbbell Pullover: https://www.healthline.com/health/fitness/dumbbell-pullover
- Dumbbell Pullover + Reverse Pec Deck: https://www.healthline.com/health/fitness/dumbbell-pullover
- Dumbbell Row: https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/
- Dumbbell Row + Overhead DB Press: https://www.acefitness.org/resources/everyone/exercise-library/126/single-arm-row/
- Dumbbell Thrusters: https://www.crossfit.com/essentials/the-thruster
- Flat Dumbbell Bench Press: https://www.acefitness.org/resources/everyone/exercise-library/19/chest-press/
- Front Raise: https://www.acefitness.org/resources/everyone/exercise-library/54/front-raise
- Good Morning: https://www.nasm.org/resource-center/exercise-library/good-mornings
- Hack Squat: https://repfitness.com/blogs/training/hack-squat
- Hammer Curls + Tricep Pushdown (rope): https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/
- Hammer Strength Press: https://www.acefitness.org/resources/everyone/exercise-library/188/seated-chest-press/
- Hanging Leg Raises: https://www.puregym.com/exercises/abs/hanging-leg-raises/
- High Box Step-Up: https://barbend.com/step-up/
- Incline DB Curl: https://www.healthline.com/health/incline-dumbbell-curl
- Incline DB Curl + Overhead Cable Extension: https://www.healthline.com/health/incline-dumbbell-curl
- Incline Treadmill Walk: https://www.harvardhealth.org/healthy-aging-and-longevity/get-smart-about-treadmills, https://www.cdc.gov/physical-activity-basics/measuring/index.html
- Incline Walk (finisher): https://www.harvardhealth.org/healthy-aging-and-longevity/get-smart-about-treadmills
- Jump Squats: https://www.acefitness.org/resources/everyone/exercise-library/116/squat-jumps/
- Leg Press: https://www.nasm.org/resource-center/exercise-library/leg-press
- Leg Press (feet high & wide): https://www.nasm.org/resource-center/exercise-library/leg-press
- Leg Press (feet low & narrow): https://www.nasm.org/resource-center/exercise-library/leg-press
- Leg Press Calf Press: https://www.puregym.com/exercises/legs/calf-exercises/leg-press-calf-raises/
- Meadows Row: https://learn.athleanx.com/articles/back-for-men/how-to-do-the-meadows-row
- Overhead Tricep Ext + Hammer Curl: https://www.acefitness.org/resources/everyone/exercise-library/10/hammer-curl/, https://www.puregym.com/exercises/arms-and-shoulders/tricep-extension/overhead-tricep-extension/
- Pec Deck + Straight-Bar Pushdown: https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/
- Pendlay Row: https://stronglifts.com/barbell-row/
- Pike Push-Ups: https://antranik.org/pike-pushups/
- Pull-Ups: https://www.acefitness.org/resources/everyone/exercise-library/191/pull-up/, https://www.swinburne.edu.au/news/2023/04/what-are-dead-hangs-what-are-the-shoulder-pain-risks-and-how-do-i-do-them-safely/
- Rear Delt DB Fly: https://barbend.com/reverse-flye/
- Reverse Hyper: https://www.strengthlog.com/reverse-hyperextension
- Russian Twists: https://www.lesmills.com/us/fit-planet/fitness/the-ab-exercise-to-avoid
- Seated Cable Row (close grip): https://breakingmuscle.com/seated-cable-row/, https://www.acefitness.org/resources/everyone/exercise-library/168/seated-row/
- Seated Lateral Raise: https://weighttraining.guide/exercises/seated-dumbbell-lateral-raise
- Single-Arm Cable Row: https://sweat.com/exercises/single-arm-seated-cable-row
- Sissy Squat: https://barbend.com/sissy-squat/
- Sled Push: https://www.healthline.com/health/sled-push
- Smith Machine Calf Raise: https://legionathletics.com/standing-calf-raise/
- Smith Machine Squat: https://at.repfitness.com/blogs/guides/smith-machine-squat
- Smith Sumo Squat: https://at.repfitness.com/blogs/guides/smith-machine-squat
- Standing Oblique Crunch: https://www.onepeloton.com/blog/side-crunches
- Stiff-Leg Deadlift: https://www.boxrox.com/romanian-deadlift-vs-stiff-legged-deadlift/
- Straight-Arm Pulldown: https://sweat.com/exercises/straight-arm-pulldown, https://www.puregym.com/exercises/back/lat-exercises/straight-arm-lat-pulldown/
- Straight-Arm Pulldown + Face Pulls: https://sweat.com/exercises/straight-arm-pulldown, https://www.puregym.com/exercises/back/lat-exercises/straight-arm-lat-pulldown/
- Straight-Bar Pushdown: https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/
- Tibialis Raise: https://www.strengthlog.com/tibialis-raise/
- Tricep Pushdown + Bicep Curl: https://www.acefitness.org/resources/everyone/exercise-library/185/triceps-pushdowns/
- World's greatest stretch (warm-up): https://www.sweat.com/exercises/worlds-greatest-stretch
