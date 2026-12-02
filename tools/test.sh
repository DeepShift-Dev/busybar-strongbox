#!/bin/sh
# Strongbox's tests, outside the BUSY Bar:   sh tools/test.sh   (or npm test)
#
#   1. tools/test_game.ts walks the rules of src/game.ts once, then prints the combinations and tells they make;
#   2. tools/simulate.py prints the same from its own copy of the rules, and the two must not differ;
#   3. tools/simulate.py plays every vault 4,000 times and fails if one cannot be opened from its tells;
#   4. tools/test_screen.ts holds the screen helper against a made-up BUSY Bar, one that refuses clears included;
#   5. tools/test_flow.ts holds the controls' shared rules: held presses, the tips, the door, the help lines.
#
# Needs Node 22.18 or newer, which runs .ts files as they are (NODE=<path> picks another), and Python 3.
set -e
cd "$(dirname "$0")/.."
NODE="${NODE:-node}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
"$NODE" tools/test_game.ts > "$work/app.txt"
python3 tools/simulate.py --dump > "$work/simulator.txt"
if ! cmp -s "$work/app.txt" "$work/simulator.txt"; then
  echo "src/game.ts and tools/simulate.py make different combinations: keep the two alike."
  exit 1
fi
echo "The rules hold, and the app's rules and the simulator's make the same combinations."
python3 tools/simulate.py
"$NODE" tools/test_screen.ts
"$NODE" tools/test_flow.ts
