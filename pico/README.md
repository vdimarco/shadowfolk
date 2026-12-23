# Shadowfolk for PICO

An Android app for PICO headsets and the PICO Emulator. It holds the whole game, so it needs no internet.

## Install

1. Start the PICO Emulator, or connect a headset with developer mode on.
2. Remove an older copy, if there is one: `adb uninstall app.vercel.shadowfolk.pico`. Each build has its own test signature, and Android refuses to update across signatures.
3. `adb install app-debug.apk`

Every run of the "PICO app" workflow on GitHub keeps its APK under Artifacts, as `shadowfolk-pico`.

## Play

1. Open **Shadowfolk**. A flat panel shows the theater and how to play.
2. Press **Enter Shadowfolk**. The game opens in PICO Browser.
3. Press **Enter Shadowfolk** again, and allow VR and hand tracking if the browser asks.

| | Shapes | Move | Other |
|---|---|---|---|
| Your hands | Make the shape | Move your hand | Poke the brass buttons |
| Controller | Trigger: next, grip: back | Stick | A: skip or next, B: Book, stick click: Gentle |
| Keyboard | 1 to 9 | Arrows, Q and E to turn | Space: skip or next, B: Book, G: Gentle, 0: your own hands |

Shapes 1 to 9: open hand, hare, crocodile, dog, bird, deer, fist, flat hand, cupped hand.

To use your own hands in the emulator, turn on **Setting > Labs > Hand Tracking**. It reads them through the computer's webcam. Keep them 20 to 60 cm from the camera, in good light.

## How it works

- `npm run build:pico` builds the game into `dist-pico`, and Gradle packs that into the app.
- `GameServer` serves those files at `http://localhost:18377`, to this device only. Browsers treat localhost as a secure address, which WebXR needs. The port never changes, so saved progress stays.
- `MainActivity` shows the panel in a WebView. Its button opens the same address in PICO Browser, where the VR session runs.
- `KeepAliveService` keeps the app running while PICO Browser is in front.

The app uses no PICO SDK and no other library.

## Build

You need JDK 17 and the Android SDK (platform 35).

```bash
npm ci --ignore-scripts && npm run build:pico
```

```bash
cd pico && ./gradlew testDebugUnitTest assembleDebug
```

`pico/smoke.sh` checks the app on a stock Android emulator. That one has no PICO Browser and no VR, so test VR in the PICO Emulator.
