# Little Pause for Android

This is a native Java Android wrapper around the same local Pomodoro app. The browser version cannot block other applications. The installed Android version includes an Accessibility service which covers selected launchable apps with a focus screen while the focus timer runs. It does **not** suspend processes, stop background audio, suppress notifications, or prevent uninstalling/disabling the service.

## Build

Requires JDK 17, Android SDK 35, and internet access for the initial Gradle/Android plugin downloads. Android Studio can supply the JDK and SDK.

1. In `pomodoro-garden`, run `npm run android:sync` to build/copy the latest page into the APK assets.
2. Open the `android` folder in Android Studio. Use Gradle 8.11.1 and the embedded JDK 17. The included command launcher bootstraps Gradle if needed; it verifies the distribution against Gradle's published SHA-256 checksum.
3. Set the SDK location through Android Studio or `sdk.dir=...` in ignored `local.properties`.
4. Run `./gradlew assembleDebug` (Windows: `gradlew.bat assembleDebug`). The APK is at `app/build/outputs/apk/debug/app-debug.apk`.
5. Install that APK on the Android phone. This is a standalone app; it does not use Expo Go.

No Java, Gradle, or Android SDK is installed in the authoring environment. The native source is provided, but compilation and on-device enforcement have **not** been verified.

## Use

Open **Android app guard** in the app, review the disclosure, then enable **Little Pause app guard** in Android Accessibility settings. Sideloaded apps can require enabling “Allow restricted settings” from the app's Android App info page first; this depends on Android version and installer.

Choose all other launchable apps, or choose specific apps. Phone and Contacts handlers, the default dialer, launchers, keyboards, permission screens and essential system tools are excluded from blocking. This keeps a route to calling, settings, and disabling the service. Starting a focus timer starts enforcement. Pausing or reaching the deadline releases it. The overlay also offers **End focus early**, which records the elapsed focus time when the garden is reopened. The elapsed focus excludes time after ending early.

## Privacy and behavior

- Package visibility is limited to launchable apps and essential handlers; no `QUERY_ALL_PACKAGES` permission.
- Accessibility listens only to window-state events and does not retrieve window contents, screenshots, text, or passwords.
- No internet permission. Only packaged HTML/JS/CSS/SVG is served into the WebView; external documents and navigation are blocked from the native bridge.
- Session history and nickname remain on the device. Browser and installed app histories are separate.
- Accessibility can be disabled or interrupted by the system. This is a voluntary focus tool, not a tamper-resistant device management system.
- History stores up to the latest 2,000 sessions. Very old sessions age out of the scrapbook.

## Required device checks before release

1. Enable/disable Accessibility access; verify app guard reports the state accurately.
2. Block one selected app, then try an unselected app. Repeat in all-app mode.
3. Check the installed Phone and Contacts apps, incoming/outgoing calls, keyboard, launcher, and Android Settings remain available, including on Samsung/other OEM devices.
4. Verify pausing, timer expiry, and **End focus early** release the overlay; confirm correct session time after returning to the garden.
5. Switch apps, reload the page, rotate the phone, and kill/reopen the activity during a session. Confirm the persisted deadline and session history agree.
6. Try restricted-settings flows and Accessibility-service interruption; ensure the user can always disable the service.
