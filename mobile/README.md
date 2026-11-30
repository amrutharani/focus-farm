# Focus Farm — native Expo MVP

The mobile app now uses React Native, TypeScript, Expo Router, Zustand, Expo SQLite, Reanimated, original SVG art, and optional local notifications. It runs locally with no backend, accounts, Supabase, Firebase, ads, or real payment transactions. The browser prototype remains in the parent directory as a separate preview; the mobile app no longer uses its WebView UI.

## Run on Android

Use Node 24.3+ (recommended), 22.13+ (22.x), or 26+, then:

```bash
cd /home/amrutharani/Downloads/work/style-stories/pomodoro-garden/mobile
npm ci
npm run start:clear
```

Scan the QR code in Expo Go for SDK 58. Keep laptop and phone on the same Wi-Fi. Start from `mobile/`, not the unrelated parent Style Stories app. No paid plan or APK build is needed to try it.

The existing Android package and iOS bundle identifier are preserved. The app's display name is now Focus Farm. Expo Router's entry point replaces `index.js`; `App.tsx` and `WebGarden.legacy.tsx` are retained old prototype sources and are not the production entry point.

## Screens

- **Home:** cream timer card with charcoal text over a sky background, 25/50/60/custom minutes, persistent start/pause/resume/end, nickname, rotating quotes, today's focus, XP, coins, and selected plant.
- **Garden:** original isometric cottage/garden, 10 plant varieties, growth selection, mature-plant collection, and 15 arrangeable spots. Moving into an occupied spot swaps plants.
- **My Pets:** per-land cats and dogs, naming, daily feeding, shared food, health, happiness, veterinary/basic recovery, owned accessories, and coin purchases with per-land limits.
- **Shop:** plants, pet essentials, decorations, permanent unlock requirements, prices, confirmation, insufficient funds, and preview-only premium items.
- **Profile:** total/daily minutes, XP, active days, streak, achievements, focus history, nickname, animation settings, optional notifications, and vacation mode.

**See cattle** preserves the timer-free farm visit with wandering cats and Pip the dog. Each land shows only its own purchased or starter pets. The plant panel can be tapped or swiped down and remembers its collapsed state. Cat and shop interactions are unavailable during active focus. App blocking is available in the installed Android build through Profile → App blocking; Expo Go and iOS keep the farm and timer without native blocking.

## Reward and care rules

Completed sessions earn exactly one Farm Coin and one XP per whole planned focus minute. Only completion adds plant growth. Cancellation keeps history but earns no coins, XP, or growth. Each plant needs 25 completed focus minutes. Growth fills the selected plant first; extra minutes automatically grow additional plants of that type, with any partial plant carried into the next session. Mature plants remain in the garden; no crop market or selling system is implemented.

`src/domain/catalog.ts` contains unlocks, prices, plant growth requirements, and configurable care thresholds. An active day requires at least 60 completed focus minutes. The apple-tree seed price is 150 coins, available immediately. Every current plant type takes exactly 25 focus minutes to mature. Seed prices and unlock requirements remain distinct; growth time does not depend on timer duration. The first land starts with two cats and one dog, with three cat-food and three dog-food servings; new pets can be fed immediately. Saved food costs 20 coins per serving; feeding uses a serving or spends 20 coins directly, once per local calendar day. The first hungry day is the next calendar day after the last feeding, happiness decreases on day two, and sickness starts on day three. Treatment costs 100 coins when affordable, otherwise basic recovery is free. Both include a meal. Vacation freezes calendar-day care and preserves the pre-vacation state on return. Pets never die or disappear.

Unlocks are permanent. Seasonal outfits and seasonal garden sets are previews only. The luxury cat house and dog house are real purchases using earned Farm Coins. There is no API for purchasing XP or bypassing productivity unlocks. Premium previews have no billing SDK or transaction path.

## Persistence and migration

`src/db/migrations.ts` owns schema version 11 and tables for focus sessions, statistics, wallet transactions, plant catalog, owned plants, cat profiles, care events, purchases, achievements, and settings. Initialization inserts defaults only when absent and refuses a future unsupported schema version without clearing data. Growth-requirement and plot-visibility changes use explicit migrations that preserve earned growth and ownership.

Reward credit, XP, growth, and session completion commit in one exclusive SQLite transaction. Wallet source keys and purchase request IDs are unique. Purchases check balance inside the same transaction; accessories cannot be purchased twice. Only one active/paused session can exist. Absolute deadlines recover elapsed time after suspension, process restart, and reopening. No background timer process is required to calculate rewards.

A one-time import reads the old `little-pause-garden-v1` AsyncStorage value. It retains nickname, completed and partial history, a running/paused focus session, quote index, collapsed-panel preference, and the original planted tree. Imported completed minutes receive their corresponding coins/XP once. A legacy orange/peach keeps its name and growth but uses the native fruit-tree illustration. Original AsyncStorage is never deleted or rewritten. New SQLite records become the source of truth. Older crop stocks/harvest counters remain in the untouched prototype data; the native MVP uses mature plant collection instead of harvesting.

## Notifications and animation compatibility

Notifications are opt-in in Profile. Local session-end notifications work independently of the JS countdown once scheduled; delivery and timing remain subject to OS permissions and battery policy. Pausing/ending cancels them. Scheduling updates are serialized to avoid stale notifications after rapid pause/resume. Daily reminders are cancelled during focus, restored when returning to a non-running state, and never include pet-care messages. Remote push notifications are not used. Physical-device notification delivery has not been verified here.

`react-native-worklets` is deliberately pinned to cached patch **0.13.1**. The installed Expo SDK's default is **0.13.0**, whose tarball could not be downloaded in the restricted environment. Worklets' installed `checkCppVersion.ts` explicitly accepts stable patch differences within the same major/minor series; Reanimated 4.7.1 uses the 0.13 series. This one documented patch override is listed in `expo.install.exclude`; Expo's exact-patch validator therefore skips it. Android/iOS JS export is checked, but Expo Go runtime animation compatibility still needs device verification. With registry access, you may align exactly using `npm install react-native-worklets@0.13.0` and remove that single exclusion.

## Checks

```bash
npm run typecheck
npm run lint
npm test
npx expo export --platform android
npx expo export --platform ios
```

The test suite runs the actual repository and migrations against Node's real SQLite engine. It covers timer recovery/cancellation, duplicate rewards, wallet atomicity and concurrency, plant growth/arrangement, unlocks, active days, feeding, recovery, vacation, persistent restart, and legacy import. It does not emulate native Expo SQLite, physical notification delivery, gestures, or actual rendered screens.

Before Google Play release: build an Android development APK, test on physical phones (including short screens), review the artwork and navigation, verify migration on an existing install, check notification permission/scheduling/cancellation with the app closed, test accessibility and large text, verify iOS independently, and prepare store assets/privacy information. This source implementation is not a verified Play Store release.

## Home growth preview

Home now shows the actual selected plant in a full-width meadow directly beneath See cattle and outside the timer card, including its current stage and completed focus minutes. The meadow expands to fill the remaining screen above the bottom navigation; small screens and larger text can still scroll to keep controls accessible. Tapping it opens Garden, puts that plant's card first, and marks its plot with a golden ring without changing the growth selection or timer. A positive growth update after a completed session produces a brief pulse and a growth-minute label; animation and device reduced-motion preferences are respected. No extra coins or XP are generated by this visual interaction.

## Garden areas and My Pets

Each garden area contains 15 spots. Expanding requires 15 mature planted specimens including all 10 current varieties, 1,000 additional Focus XP, and 15 additional active focus days after the previous land unlock. XP is kept rather than spent; already unlocked lands stay unlocked. Swipe horizontally (or use the arrows) in Garden or the full-screen farm to visit areas and see the next locked area's progress. Purchases prefer the most recently visited unlocked area, then another area with room. Rearrangement swaps spots within the same area. Mature plants stay in their original areas, so moving a plant cannot be used to repeatedly unlock space. The version 2 migration copies existing plants into the Cottage garden, preserving IDs, growth, selection, history, and wallet records.

The first land receives Miso and Butter (cats) and Pip (dog) once. New lands unlock without animals. Each land supports up to three cats and two dogs. My Pets lets users choose a land, name and buy pets using earned coins (150 per cat, 200 per dog), and view individual care. Limits and prices live in `PETS` in the catalog. Limits, balance checks, pet insertion, purchase receipts, and wallet debits happen in one transaction. Requests cannot charge twice.

Food is stored in a shared pantry by species across all lands. A new game receives three cat-food and three dog-food servings once. Newly purchased pets do not generate more free food. Each pet can eat once per local calendar day, consuming stock first or spending 20 coins with confirmation. Farm pet popovers expose both Pet and Feed actions. The version 3 migration retains earlier kitten/dog names, saved food, feeding dates and care events, placing those pets in the first land and adding the second starter cat. Old tables remain preserved; new care uses per-pet records.

Walking cats and dogs cross bounded farm paths and turn around; Miso sleeps. Tap any owned pet to see its name/activity, Pet and Feed buttons, food stock, and feeding status outside active focus. Petting briefly pauses roaming, shows affection, and plays a bundled synthesized purr or happy-dog sound, with a mute option in My Pets. No microphone permissions are needed. Vacation freezes care for every pet, including newly purchased pets. Animals never die or disappear; basic recovery is free if coins are low. Petting and watering give no currency or XP.

Android/iOS JavaScript exports and repository tests do not verify sound quality, physical-device audio playback, touch gestures, or native animation appearance. Check these in Expo Go on a phone before release.

## Live growing tree, butterflies, and watering

Home shows an unfinished plant below See cattle, never a completed tree as the active growth target. Completion automatically selects another unfinished plant; when none remain, Home offers a new seed while mature plants stay in Garden. Seed, sprout, sapling, young tree, and mature artwork are distinct. Live timer progress previews growth while running or paused, accounting for imported-session growth baselines. Long-session previews show each 25-minute plant and a count ready for planting; all growth and new plants are saved only after the full session completes. Cancellation discards unsaved preview progress. Only completed sessions persist growth and rewards.

Two colorful butterflies fly around the Home plant. A watering can pours occasionally (every 45 seconds during active focus) and can be tapped for a short watering animation. These effects respect reduced-motion settings and create no tasks, notifications, rewards or persistence changes. The tree remains directly below See cattle, outside the timer card.

When an ongoing or paused session has no unfinished owned plant, Home draws a fresh focus-session tree using elapsed focus time against the plant’s catalog growth requirement. The session seed is saved as a real owned plant when focus completes, without resetting any old tree. It works for already-running sessions and paused timers without restarting them. If an unfinished owned plant exists, its real cumulative growth is shown instead. The old mature apple tree remains in Garden.

## Living farm, meal animations, and optional cottages

Farm scenes follow the phone's local clock: dawn 06:00–08:00, daylight 08:00–17:00, sunset 17:00–19:00, and night 19:00–06:00. Nights show a crescent moon, stars, drifting fireflies, darker fields, and warm cottage windows. Pet colors stay bright. Cats on the same land periodically curl up together; awake cats and dogs play near butterflies and return to wandering. Nighttime includes dog naps. These activities are cosmetic, do not need interaction, and never change care requirements or productivity rewards. Reduced-motion and animation-off settings stop motion.

Successful meals (including recovery meals) trigger a brief wake-up/stretch, head-lowering eating animation, and return to the prior ambient behavior. The event is transient UI state derived after a successful persisted feeding update, so failed or duplicate feeds do not animate or consume extra food. Existing feeding records do not replay a meal on restart. Farm and My Pets show the same event. Before owning the bowl, kibble is placed directly on the ground; after purchasing the bowl, meals appear in that owned ceramic bowl. No default bowl is granted. Food quantities and daily feeding protections are unchanged.

The first land includes its starter cottage. Each additional land initially has an open meadow and small pond. A **Meadow cottage** can be purchased for a selected unlocked land in Shop → Decorations for 500 Farm Coins. It is optional; plants and pets work without it. Version 4 adds per-land decoration ownership without rewriting prior pet/plant records. Purchase requests and the per-land unique ownership key prevent duplicate cottage charges, and owning a cottage on one land does not grant one elsewhere.

Tests validate time-of-day boundaries, same-land pet activity rules, wake/eat timing, ground-versus-owned-bowl selection, and atomic cottage purchase protections. JavaScript exports cannot validate the actual motion, touch targets, lighting, or audio on a physical phone; those still require Expo Go/device review.

## Session trees are planted after completion

Session records retain the growth target or new seed type, preferred land, and growth requirement. A session with no unfinished plant previews a new seed; completing it inserts an owned plant with ID `session-tree:<session-id>`, up to 25 actual completed focus minutes per plant, with further plants using ordinal ID suffixes. All catalog plants mature in 25 focus minutes. Only a mature plant receives a garden spot and Move action. Partial growth stays saved for Home without displaying a half-grown plant in the farm. Later sessions continue that plant. Cancellation inserts nothing, and duplicate completion cannot create duplicate trees, coins, or XP.

Mature placement prefers the chosen land, then another unlocked land with space. If all plots are occupied while expansion requirements remain incomplete, extra mature plants are kept in the collection (`slot=NULL`). They can be swapped into occupied plots with Move, preserving the replaced full plant in the collection. Partial plants have no Move action and stay on Home until mature.

For the pre-fix visual-only tree, Garden offers **Restore last session tree** on the latest untracked completed native session. This is a one-time repair, uses its completed minutes, and never re-awards coins or XP. Known saved growth results, cancellation, repeat requests, and imported historical sessions cannot be claimed through this repair. Active old timers are assigned a growth plan during initialization without changing their remaining time or deadline. Reopening the app runs the migration; do not clear app data.

## One plant per 25 minutes, independent of timer length

`PLANT_GROWTH_MINUTES = 25` is the single growth constant. Timer shortcuts scroll through 25, 30, 45, 50, 60, 75, 90, 105, and 120 minutes. A scrollable custom selector offers whole minutes from 1–120 without free-text entry. A completed 50-minute session grows two full plants; 30 minutes grows one full plant plus 5/25 minutes of the next. Existing partial plants receive growth first, and the last partial plant becomes the next selected growth target. No completed focus minutes are thrown away at a maturity boundary. Coins and XP still equal completed focus minutes and are credited only once per session, independently of how many plants grow.

375 completed focus minutes grows 15 full plants, but filling the plots alone does not unlock a new land. Each expansion also requires all 10 current varieties planted in those plots, 1,000 more Focus XP, and 15 more active focus days since the previous unlock. Extra full plants wait safely in the collection. New land remains empty of pets and cottages until purchased.

Version 6 changes existing plants to the 25-minute requirement and preserves older growth credits: an old tree with 100 saved growth minutes becomes its original mature 25-minute tree plus three more mature plants. Extra saved growth above 25 is migrated atomically into additional plants/partial growth without adding coins or XP. A one-time pending-credit record makes this safe across restart or interrupted initialization. Active session durations and deadlines do not change. The current live preview cycles through each plant and shows how many will be saved when the session finishes.

## Mature gardens and repeating land milestones

Only fully grown plants are drawn in farm plots. Growing trees stay on Home; Garden shows their saved focus minutes in a small progress card without a half-grown illustration or Move action. Version 7 removes unfinished plants from plot slots while preserving IDs, growth, and ownership. Reaching 25 minutes automatically places the mature plant if a plot is free; otherwise it becomes a full-grown collection plant that can be swapped into a plot.

`LAND_UNLOCK` defines a repeating **15 additional active days + 1,000 additional Focus XP** milestone. All 15 plots must be mature and must include apple, mango, orange, peach, carrot, pumpkin, tomato, sunflower, tulip, and rose, with five remaining plots for any repeats. Only specimens actually planted in those plots count toward variety; seeds, partial plants, collection-only plants, and unavailable premium previews do not. An active day requires 60 completed focus minutes, and extra sessions on the same date do not create extra active days. XP is earned from completed focus, cannot be bought, and is not deducted on unlock.

Version 8 stores the actual cumulative XP and active-day count when a land opens. The next land requires another 1,000 XP and another 15 active days after that baseline, then repeats the same interval for every expansion. If the first unlock happens at 20 active days and 2,500 XP, the next needs 35 active days and 3,500 XP. Previously opened lands remain available; existing later lands get a baseline when upgraded, so their next expansion starts a fresh interval. The locked-land page shows all requirements, progress bars, and the 10-variety checklist. Arranging the final missing species triggers the unlock immediately when the other requirements are met.

## Active days require an hour of completed focus

`CARE.activeMinutes` is 60. Several completed sessions on the same local calendar day can add up to the hour (for example 25 + 25 + 10 minutes). Less than 60 minutes does not count toward the 15-day land milestone; cancelled-session time does not count. Session lengths and 25-minute plant growth are unchanged.

Version 9 recalculates each already-open land's active-day baseline using only hour-qualified days completed before its actual unlock timestamp. This preserves already-earned hour-qualified days after that unlock as progress toward the next land, while preventing old 20-minute baselines from requiring an extra interval. Existing lands, Focus XP, coins, plants, feeding state, and timers are retained.

## Expanded planting catalog and pet homes

The shop contains exactly 10 varieties: apple, mango, orange, and peach trees; carrots, pumpkins, and tomatoes; sunflower, tulip, and rose. Each matures in 25 completed focus minutes. Every land needs one mature planted specimen of each of these 10 types, plus five additional mature plants of any type (repeats allowed), as well as its 15 active days and 1,000 XP milestones. Garden and the locked-land page show which varieties are planted or needed. Coins and XP come only from completed focus; there is no selling or harvesting system. Previously saved retired varieties retain their artwork, names, and growth without appearing in the shop or counting toward the 10-variety checklist.

Plant varieties are purchased once. Existing saved plants count as owned, preventing duplicate charges; **Grow again · Free** selects an unfinished specimen or creates one new seed. Repeated selection reuses that seed. A paused session must finish or be cancelled before this changes its growth plan. Consumable cat/dog food can still be bought repeatedly.

The luxury cat house (2,000 coins, 1,800 focus minutes) and dog house (400 coins, 300 focus minutes) are real coin purchases in Pet Essentials. Choose a land before purchase; each house is owned and drawn only on that land. They are optional cosmetics and include no bowl or pet-care advantage. My Pets shows the corresponding home's ownership.

Version 10 expands plot indices to 0–14 and extends per-land decorations for pet houses. It copies existing trees and cottage ownership without resetting coins, focus, sessions, pet state, or unlocked lands. Existing nine-plot arrangements remain in place with six extra slots available. Device rendering and interaction still need Expo Go testing.

## Great Forest: permanent plant transfers

Garden offers **Move to Great Forest** for each mature plant, including full-grown collection plants. A confirmation explains that the move is permanent, frees its current plot, and removes it from the land checklist. The Great Forest screen displays a bounded illustrated grove and totals for every archived variety. Moving plants grants no coins, XP, or focus time. Forest specimens can never return to a garden, be sold, or be reused on another land.

Schema version 11 adds a persistent `forest_at` marker and a database trigger that prevents restoring a forest plant's slot, changing its original land, or removing its forest marker. Automatic placement excludes forest plants, including after restart. Existing plants, timers, purchases, and currency are retained. Forest plants still establish ownership of their variety, so **Grow again · Free** creates a new seed that needs fresh completed focus, without charging the variety price again. Already unlocked lands remain available. No automatic permanent transfer happens when a garden is full.

## Android app blocking

`modules/focus-blocker` is a local Expo Android module, registered by Expo Autolinking. It uses an explicitly enabled AccessibilityService to receive foreground window package names and show a native accessibility overlay over selected apps while focus is running. It never reads accessibility nodes, messages, contacts, screen contents, or screenshots; `canRetrieveWindowContent` is false. Package discovery uses launcher intent queries, without `QUERY_ALL_PACKAGES`, usage access, device administration, or a separate display-over-other-apps grant. It does not suspend packages or stop background tasks.

Profile → App blocking opens a colorful popup with three separate pages: Permission, Choose apps, and Your plan. The app picker has six apps per page, search, Select all/Clear selection, and persistent choices. Save preferences stays fixed below the scrolling content on every page. Affirmative consent opens the public Android Accessibility settings screen, with Samsung instructions and a general Settings fallback; returning to the app refreshes permission status. Android still requires the user to turn on Focus Farm app blocking manually. Phone/dialer, Contacts handlers, Settings, keyboard, launchers, permission dialogs, system UI, and Focus Farm are protected in native code. The app checks permissions before starting/resuming a session when blocking is enabled. Disable blocking to continue normal focus if permission is unavailable.

The timer synchronizes a deadline and session ID to native SharedPreferences on start/resume/pause/cancel/completion. The service uses monotonic elapsed time and a boot marker, so it expires independently of JavaScript and does not keep the phone blocked after a reboot. It remains subject to Android service availability, user permission changes, force-stop, and manufacturer battery management; it is a voluntary focus aid, not tamper-proof device management. Users retain Android Settings access and can disable/uninstall normally.

The blocking screen provides Back to Focus Farm, Home, and a confirmed Emergency end session. Emergency exit durably records the exact session ID and timestamp before opening the app. SQLite reconciles that cancellation **before** recovering an expired timer, even after process death, and grants no rewards. The native pending marker is acknowledged only after persistence succeeds; repeated/stale exits cannot cancel another session or duplicate rewards.

### Build and install locally

Install Android Studio with its required SDK/build tools, a compatible Java/JDK, and enable USB debugging on the phone. Connect by USB and accept the phone's debugging prompt. From this mobile directory run:

```bash
npm run android:device
```

This runs `expo run:android --device`, generates the Android project, compiles the local module, and installs the debug app. It requires network access for uncached Android/Gradle dependencies and no paid Expo build plan. The module is not an Expo Go update: use the installed Focus Farm app. Follow current Expo local Android setup at https://docs.expo.dev/guides/local-app-development/. Rebuild after changing Kotlin or the manifest; ordinary JS changes use Metro. Native Expo Go data and installed-app data are separate Android sandboxes.

Enable Focus Farm app blocking in Android Accessibility settings after accepting the in-app explanation, return, select apps, turn blocking on, and save. Test a one-minute session against an installed distraction app, verify Phone/Contacts/Settings remain available, then verify pause/resume, expiry while backgrounded, permission revocation, and the emergency end button. Repeat after process restart. Check real phone behavior including split-screen, recent-apps, calls, and manufacturer-specific battery restrictions before release.

For Google Play, this utility is explicitly **not** marked as an accessibility tool. Its accessibility use needs the Play Console declaration, listing explanation, and disclosure review described in https://support.google.com/googleplay/android-developer/answer/16558241 . The in-app consent flow is implemented; approval is not guaranteed.

Validation covers TypeScript, lint, SQLite configuration persistence, blocking start/pause/resume/end payloads, cold-start emergency cancellation, idempotent/stale exits, and Expo native module discovery. Native compilation and actual enforcement require an Android toolchain/device, which are absent in this workspace.
