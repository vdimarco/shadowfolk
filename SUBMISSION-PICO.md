# PICO "Build with AI" entry draft

Fields marked TODO need V's input.

## Name

Shadowfolk

## Track and category

- Category: Best XR Game Port (PICO Emulator)
- Track: TODO, after PICO answers whether a WebXR game goes in the Unity track or the Spatial SDK track.

## Description

### Inspiration

Hand shadow puppets need a lamp, a wall and two hands. Shadowfolk puts them in VR. You sit in an open-air theater at night, with a lamp behind you and a paper screen in front. The shadow of your hand falls on the paper. Make the shape of a sleeping creature and it wakes.

### What it does

- Six story shadows: starfish, hare, crocodile, dog, bird and deer.
- A chase in five stages. Each obstacle needs the right shadow before it hits.
- Six puzzles where the shadow is solid: a flat hand is a slide, a cupped hand a bowl, spread fingers a sieve, a fist a stone.
- A battle with a wolf made of ink. Each creature you woke is a spell.
- A new shadow every day, and a Book that keeps the ones you found.

### What existed before

Shadowfolk was written in November 2026 as a WebXR game for Meta Quest, and entered in the Meta VR Start Developer Competition. The last change before this port was on November 13, 2026. That version ran from a website and worked with tracked hands only.

### What was added for PICO

All of it was made after November 18, 2026.

- **An Android app for PICO.** It holds the whole game, serves it to PICO Browser on the same device, and works with no internet.
- **Controller and keyboard play.** The game needs hands, and an emulator without a webcam has none. A controller or the keyboard now holds up any of nine hand shapes, moves them and turns them. The same shadow and the same shape check are used as for real hands.
- **Hand depth for PICO.** The game keeps tracked hands inside the lamplight when the depth reading is off, so a hand placed past the paper still casts a shadow.
- **On-screen help.** A panel explains the three ways to play. A line above the paper shows the controls in VR.
- **Offline files.** The controller models now come with the game.
- **Tests.** The PICO build is played in an emulated headset with the internet off, with hands, controller and keyboard. The app is installed and opened on an Android emulator for every change.

### How it was built

WebXR with the Immersive Web SDK and three.js, in TypeScript. The Android app is plain Java with no libraries. Each hand is 25 joints, drawn as capsules and projected from the lamp to the paper. A shape check compares that shadow with the creature's.

AI tools used: Claude Code wrote the port, its tests and this text, under V's direction. TODO: V adds the model name and any other AI tool used for the original game.

### Future plans

TODO: V confirms. From the original entry: more chapters, two-player shadow plays, and a shared daily shadow.

## Testing instructions

1. Install the APK in the PICO Emulator: `adb install shadowfolk-pico.apk`
2. Open Shadowfolk. Press **Enter Shadowfolk** on the panel. The game opens in PICO Browser.
3. Press **Enter Shadowfolk** again, and allow VR and hand tracking if the browser asks.
4. Play with a controller: the trigger changes the hand shape, the grip goes back, the stick moves the hand, A begins or skips, B opens the Book.
5. Or play with the keyboard: 1 to 9 pick a shape, arrows move, Q and E turn, Space begins or skips.
6. Or play with your own hands: turn on Setting > Labs > Hand Tracking in the emulator, and hold your hands 20 to 60 cm from the webcam.

The first shadow is the starfish: hold up an open hand (key 1). The next is the hare (key 2).

No account and no internet are needed.

## Video, under 3 minutes, recorded in the PICO Emulator

Captions only.

| Time | Picture | Caption |
|---|---|---|
| 0:00 | Emulator home, app opens | Shadowfolk on the PICO Emulator |
| 0:10 | Panel, then PICO Browser, then VR | The app holds the whole game. It opens in PICO Browser. |
| 0:25 | Webcam hands wake the starfish and the hare | Hand tracking through the webcam |
| 0:55 | Controller picks shapes | With a controller, the trigger changes the hand shape |
| 1:15 | Keyboard picks shapes | On a keyboard, 1 to 9 pick a shape |
| 1:30 | The chase | Each obstacle needs the right shadow |
| 1:55 | A puzzle | The shadow is solid here. A flat hand is a slide. |
| 2:15 | The wolf battle | Each creature you woke is a spell |
| 2:35 | The Book | New for PICO: the app, controller and keyboard play, offline files |

## Checklist

- [ ] Played from start to finish in the PICO Emulator
- [ ] PICO developer account
- [ ] Joined the PICO Discord
- [ ] APK on a public link that stays unchanged until the winners are announced
- [ ] Video on YouTube, public
- [ ] Form sent before February 1, 2027, 3:00 PM Toronto
