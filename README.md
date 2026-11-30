# Little Pause

A small Pomodoro garden with original SVG illustrations and animated cats. No application dependencies.

Open `dist/index.html` directly in your browser, or serve `dist/` with any static web server. The timer offers focus, short rest, and long rest; every fourth completed focus session suggests a long rest. Breaks start when you choose. Preferences, intention, and today's completed focus sessions are saved in your browser. A running timer uses an absolute deadline and survives reloads. Sound is opt-in and uses synthesized bell tones. The garden respects reduced-motion preferences.

Run the timer checks with `npm test`. After editing `src/`, regenerate the browser script with `npm run build`.

The Site was registered, but publication is pending because the source repository host could not be resolved from the build environment. The Site identity is preserved in `.openai/hosting.json`.

## Nickname and scrapbook

The first visit asks for a nickname; you can change it in timer settings. Completed focus sessions and sessions ended early are saved with their intention, date/time, duration, and status. Pauses do not count as completed sessions. Up to 2,000 recent sessions are kept in local browser storage; the browser must allow storage to retain them. Records from the old counter-only app cannot be reconstructed.

The page uses peach and terracotta paper colors, with a green garden, blue sky, white/grey cats, and colorful butterflies. A personalized encouragement sits at the top; 16 original quotes rotate on each new focus session and stay put during pauses and reloads. Fullscreen focus is available where the browser supports it.

## Android app guard

The native Android project is in `android/`. Run `npm run android:sync`, then follow `android/README.md` to build an APK. It lets you choose apps to block or block all other launchable apps, while Phone, Contacts and essential system tools remain available. It uses a user-enabled Accessibility overlay to block opening apps; it cannot suspend their background processes. This feature requires the installed Android app and does not work from the laptop browser preview. The native project has not been compiled or tested on a device in this environment.

## Try it free with Expo Go

A separate Expo SDK 58 app is available in `mobile/`. Run `cd mobile`, `npm ci`, and `npm run start:clear`, then scan the QR code in Expo Go on Android. It bundles this garden and saves your sessions on the phone through AsyncStorage. It needs no APK build or paid service. App blocking needs a custom native build and is not available inside Expo Go. See `mobile/README.md`.

## App screens

Focus, Sessions and Settings are separate views reached from the bottom navigation. On phones, the wide garden scene and cats appear above the timer. The UI uses Manrope with system sans-serif fallbacks. The app-guard controls are deferred and hidden from the current UI. Switching screens preserves the current timer; saving only the nickname does not restart it.

## Full-screen farm

The Farm tab fills the phone viewport with the animated cats, Pip the dog, barn, beds, and one player-planted fruit tree. Choose apple, orange, or peach. Progress starts when you plant; earlier session minutes are not backfilled. Tree stages occur at 1, 5, 15, and 25 focused minutes. Each cumulative 25 focused minutes earns one fruit that can be harvested into saved storage. Breaks, pauses, and repeated start/reset taps do not add growth. Partial sessions do count their actual elapsed focus time; a saved per-session watermark prevents double credit after reloads. Tree progress is independent of daily session counters and has no wilting/streak penalty. Feeding animals and the market remain future features.

The farm layout reserves separate rows for the sky/timer, field, tree progress dock, and opaque bottom navigation. Navigation height is reserved outside the scene, including the device bottom safe area; it does not sit over the yard.

The Focus screen now uses a cloudy blue-sky background with a compact cream timer card and charcoal text. **See cattle** opens a separate full-screen farm view with the timer, header and bottom navigation hidden. **Back to timer** returns without changing the running session. Tree growth and session completion continue while viewing the animals.

The tree panel in the cattle view can be collapsed by tapping its handle or swiping it down. A small Tree button restores it. The collapsed preference is saved without changing the timer or growth.

## Native Focus Farm MVP

The current Expo app in `mobile/` now uses native React Native screens, Expo Router, SQLite, Zustand and Reanimated. It adds Farm Coins, focus XP, five plant species, persistent unlocks, kitten adoption/care, a coin shop, statistics, and optional notifications. Its entry point is Expo Router; the browser version above is retained separately. See `mobile/README.md` for setup, tested behavior, the one documented Worklets patch override, data migration, and device-release checks. Rewards/growth in the native MVP require completed sessions, replacing the older prototype's partial-minute growth rule.
# Focus-farm-
# Focus-farm-
# Focus-farm-
# focus-farm
