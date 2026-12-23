#!/usr/bin/env bash
# Installs the PICO app on a running stock Android emulator and checks what can be checked there:
# the panel loads, the app serves the whole game, and it keeps serving while a browser is in front.
# Stock Android has no PICO Browser and no VR, so the VR part is for the PICO Emulator.
#
#   pico/smoke.sh pico/app/build/outputs/apk/debug/app-debug.apk dist-pico pictures/
set -euo pipefail
apk=$1 game=$2 out=$3
app=app.vercel.shadowfolk.pico
mkdir -p "$out"

# on GitHub, results also show on the run's page
ok() { echo "ok   $1"; if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::notice title=PICO app::$1"; fi; }
fail() { echo "FAIL $1"; if [ -n "${GITHUB_ACTIONS:-}" ]; then echo "::error title=PICO app::$1"; fi; }

wait_for() { # what, seconds, command...
  local what=$1 left=$2
  shift 2
  until "$@" >/dev/null 2>&1; do
    left=$((left - 1))
    if [ "$left" -le 0 ]; then
      fail "$what: $(adb logcat -d | grep -E "AndroidRuntime|Shadowfolk" | tail -3 | tr '\n' ' ')"
      adb exec-out screencap -p > "$out/fail.png" || true
      adb logcat -d | grep -iE "shadowfolk|chromium|AndroidRuntime" | tail -60 || true
      exit 1
    fi
    sleep 1
  done
  ok "$what"
}
logged() { adb logcat -d -s Shadowfolk:I | grep "$1" > /dev/null; }  # not grep -q: it stops early, and pipefail calls that a failure
serves() { curl -sf --noproxy '*' -o "$out/index.html" "http://localhost:18377/?pico" && cmp "$out/index.html" "$game/index.html"; }

adb install "$apk"
adb logcat -c
adb shell am start -W -n "$app/.MainActivity"
wait_for "the panel loads the game" 60 logged "panel ready"

adb forward tcp:18377 tcp:18377
wait_for "the app serves the game" 10 serves
rm "$out/index.html"
n=0
while IFS= read -r f; do
  curl -sf --noproxy '*' "http://localhost:18377/$f" | cmp - "$game/$f" || { fail "$f differs"; exit 1; }
  n=$((n + 1))
done < <(cd "$game" && find . -type f -not -path './.well-known/*' | sed 's|^\./||')
ok "all $n files arrive unchanged"

button() {
  adb shell uiautomator dump /sdcard/ui.xml && adb exec-out cat /sdcard/ui.xml > "$out/ui.xml"
  grep -oE '<node[^>]*Enter Shadowfolk[^>]*bounds="[^"]*"' "$out/ui.xml"
}
wait_for "the panel shows its button" 60 button
adb exec-out screencap -p > "$out/panel.png"
read -r x1 y1 x2 y2 < <(button | grep -oE 'bounds="[^"]*"' | head -1 | tr -c '0-9\n' ' ')
adb shell input tap $(((x1 + x2) / 2)) $(((y1 + y2) / 2))
wait_for "the button opens the game in a browser" 30 logged "opened in"
wait_for "the app stays awake for the browser" 10 sh -c "adb shell dumpsys activity services $app | grep -q 'isForeground=true'"
sleep 90
adb exec-out screencap -p > "$out/browser.png"
wait_for "it still serves the game after 90 seconds in the background" 5 serves
rm -f "$out/index.html" "$out/ui.xml"
