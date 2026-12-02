# Strongbox

A heist for the BUSY Bar. A guard walks his rounds with a torch and hears every slip; ten jobs in one night, from a
corner shop to the treasury, each add something new and a take to your haul; then the Night Shift sends safe after
safe until you are caught. The wheel is the dial of each safe: turn it slowly and feel for each number of the
combination. The number glows amber as one comes near, a lock's pin rises on its spring as you close in, and on
the number itself it lights gold at the top and the tick turns into a clunk. Press OK to set it, turn back the other way for the next, and the door
swings open on the loot.

It is a game of touch and sound rather than reflexes: a careful hand finds the number, a hasty one makes noise.

<img src="screenshots/front-3@8x.png" width="576" alt="The title: STRONGBOX in gold letters, the O of BOX a safe dial">
<img src="screenshots/front-21@8x.png" width="576" alt="The approach to a vault: the view closes in from the art dealer's gallery, past paintings in gold frames, toward its safe">
<img src="screenshots/front-16@8x.png" width="576" alt="A safe's dial on 14, the lock's pin risen to the gold line and lit gold, 3 OF 3">
<img src="screenshots/front-15@8x.png" width="576" alt="A guard's round during a job: beside the safe's dial the guard sweeps his torch over the safecracker; his footsteps, amber, come nearer">
<img src="screenshots/front-17@8x.png" width="576" alt="Job 2's first card: the pawn shop at night with its three gold balls, JOB 2 and $900">
<img src="screenshots/front-11@8x.png" width="576" alt="The door open: a painting, +$8K and two of three stars">
<img src="screenshots/front-20@8x.png" width="576" alt="The escape: the safecracker runs from the treasury with a sack of gold toward the getaway car">
<img src="screenshots/front-12@8x.png" width="576" alt="The start screen: the safe, the haul of $1M and Start: play">
<img src="screenshots/back-3@8x.png" width="480" alt="Back display during a job: the numbers found, the guard's round and what is new">
<img src="screenshots/back-2@8x.png" width="480" alt="Back display on the start screen: the records and the controls">

App id `io.github.deepshift-dev.strongbx`. Emulator-tested on firmware 1.5.1 and 1.4.1.

## How to play

| Control | Start screen | In the list | On a safe | Door open |
|---|---|---|---|---|
| Wheel | the list | pick a job | turn the dial | every star at once, then the hint (never the next job) |
| OK | the list | open it | try the number the dial stands on | the next job (or safe) |
| Start/Pause | play, or continue a night | open it | a clue (asks first: it costs the third star) | the next job (or safe) |
| Back | leave the app | the start screen | back to the list (once a number is set, a second Back within 4 s) | the list |

**The title** plays at every launch, about three seconds: in the dark a torch beam sweeps the wall and finds the
name in gold, the O of BOX a safe's dial that spins and clicks home; any control skips it. **The start screen** follows (after the first-launch tips the first time) and
comes back when a night ends. Beside the title art (the safe, its door ajar on a seam of gold light) it shows the record that matters
(the best night, or the haul until the Night Shift is played) and what Start/Pause does: "Start: play" opens the
next job, or a new night once all ten are done; "Start: continue" goes on with a night left partway (one is kept on
the bar after every safe). Start/Pause works at once. The back display lists the records and the controls.

**A job's cards.** Each job opens on a picture of the place you break into, at night (the corner shop's awning, the
pawnbroker's three balls, the hotel's blinking sign, the casino's chasing lights, the mint's chimney, the treasury's
dome), with its take; then what is new in it, until those cards have been shown to their end once. Each press moves on
one card.

**The zoom.** As a job's cards end, the view closes in from the job's own room (shelves of tins, a pawnbroker's
clocks, paintings, glass cases, the vault door of the bank) to its safe's dial, and lands on the dial screen pixel for
pixel; any control ends it at once, and the wheel already turns the dial. In job 2 the guard walks past the safe
first, his torch out. A job tried again after being caught goes
straight to the dial.

A button held a moment too long still counts as a press. While the door swings open, a press or a turn opens it at
once with all its stars. A turn past either end of the list nudges the job's name a pixel, with a soft knock.
"Start over", at the end of the list, asks "Erase all?": only Start/Pause says yes, Back says no.

The dial on the left of the screen is a safe's dial: its ticks and white zero mark turn with the wheel under a fixed
gold index. Turn the way the arrows run. Turned back, the dial is numb: that is how to come at a number again after
running past it. Spun too fast, it blurs. The pin on the right of the dial is the feel: it rises as you near a number,
and on it reaches the gold line and lights gold (a "full bar"). A full bar is no proof: the number only sinks a pixel and clunks, and
fakes do the same. From the third job on, false tells grow the bar and never fill it. From the fourth, **false
starts** fill it just like the number, but are dead when you back off past them and come at them again (they may
lie before the number or past it); from the
seventh, echo fakes also fill it when you turn back over them. So test a full bar: one past, back over it, one
more back, then onto it again. The number fills every time.

**Noise.** From the second job on, the noise shows as the guard's footsteps under "2 OF 3": boot prints walk in from
the right toward the dial as the noise grows, five in all. A slip (a wrong number) brings a third of the way (half in
the last job) and stays; every click spun too fast adds a little. Loose noise dies away while the dial is quiet.
Green, then amber, then red: when all five prints are lit, he has heard you.

**The guard.** From the second job on, the guard does his rounds: the first comes 7 to 11 seconds into a job, then
every 14 to 36 seconds, more often in later jobs. On a round the number and the arrows give their place to the room
beside the dial, where your safecracker crouches at the safe. Footsteps come first (the status lights blink amber):
he glances aside as the torch's glow grows at the edge. Then the guard steps in and for three seconds sweeps his
beam over him. Every click while it is out is loud. Freeze. When the noise passes 60 percent, the guard comes
to look at once. Time on his rounds does not count against the third star. Caught, and he is right there, his torch
on the safecracker, who stands with his hands up, before the words. Among the second job's cards the guard is shown
searching a dark room with his torch, then a card explains the noise with the footsteps themselves, coming nearer at
their place on the dial screen.

**Clues.** Start/Pause asks first, then names the stretch of the dial the number is in: five numbers on a small
dial, ten on a big one ("between 40-49"). One a safe; it costs the third star.

**The haul.** Each job has a take, from $200 at the corner shop to $1M at the treasury. The list shows each opened
job's take and the total haul.

**The escape.** After the treasury's crown, you get away: the safecracker runs out of the treasury with a sack of gold
over his shoulder, jumps into the getaway car and drives off dropping coins, while the guard comes out with his torch
too late and fireworks of gold go up over the city (about five seconds; OK or Start ends it). Then every job's stars.

**Night Shift.** Once all ten jobs are open, the Night Shift comes after the last one in the list: safes one after
another, each a little harder (a bigger dial, more numbers, fewer warnings, the guard more often), until you are
caught or the clock runs out. Half the noise carries over from one safe to the next. Each safe's take adds to the
night's haul, and the best night is kept.

Once a door is open and the stars are in, the display says after a few seconds what OK does next (a turn of the
wheel says it at once). A door left open, a job lost or the end, untouched for two minutes, goes back to the list.

The first time the app opens, five short tips, one control each with a picture of its button, come after the title
and before the start screen: each press or turn moves on one card (and does nothing else), and Back puts them away. They show again if the
app is closed before they end, after "Start over", or at every launch with **Show tips** on Always. While you learn,
a tip also appears the first time you run past a number. On the front display the buttons' names (Start, OK, Back,
Turn) are drawn in blue. The back display is your notebook: the numbers found so far, how many tries are left, what
is new in this job, what the third star asks for, and two lines that name what every control does on that screen.

## Settings

- **Relaxed game**: no clock, no noise and no guard, for younger players. A change counts at once, on a safe already
  open too: words over the dial say so, and switched off there, the clock starts full, the guard comes round, and
  slips count from then.
- **Sounds** and **Dial ticks**: everything can be played by eye alone.
- **Show tips**: Once (the default), or Always to see the tips at every launch.

A change made in the BUSY Bar's web page counts within five seconds.

The progress (stars, best times and the best night) is kept on the bar. Nothing is sent anywhere; the app uses no
network.

## How it is built

The firmware runs `src/main.ts` once; the app lives on through its input listener and timers, and ends on Back.
`main.ts` only wires the parts together: which screen shows, what each control does there, and when to draw.

| Module | Its one job |
|---|---|
| `src/game.ts` | The rules, with nothing of the BUSY Bar in them: how a combination is made, what the dial lets a hand feel on each number, what a turn or a press does, the stars. |
| `src/vaults.ts`, `src/night.ts` | The ten jobs, one row of numbers each, and the Night Shift's safes, each a little harder. |
| `src/vault.ts`, `src/guard.ts` | One safe played out on the bar: a turn, a try, a clue, the noise, the guard's rounds, and what is said and heard. |
| `src/clock.ts`, `src/skew.ts` | A vault's clock, counted by the display itself and ending on a whole second of the bar's own clock. |
| `src/cards.ts`, `src/words.ts`, `src/tips.ts` | The cards before a safe (its name, what is new) and the first-launch tips before the start screen (one card a control), the words over the dial, and the tips while learning. |
| `src/buttons.ts` | The pictures of the bar's own buttons on the tip cards, and the buttons' names in blue on the front display, the same in every app of the set. |
| `src/reveal.ts` | The door swinging open, then the stars one by one, then the hint of what to press. |
| `src/input.ts` | What an input event means: a turn, or a button pressed (held a moment too long counts too). |
| `src/help.ts` | The two help lines at the foot of the back display, screen by screen, in the format all the apps share. |
| `src/frame.ts` | What each screen looks like: a pure function from a view of the app to the elements of both displays. |
| `src/front.ts`, `src/back.ts`, `src/elements.ts` | The two displays' layouts, and the palette and makers they are drawn with. |
| `src/display.ts`, `src/screen.ts` | Frames out to the bar: one draw request in flight, only changed elements sent, the back display only when it changes. One request swaps the screen: what a new frame no longer has is moved off the display in the same request as what comes, so old and new never show together, then cleared. A refused clear (firmware 1.5.1 answers 409 while a BUSY or custom timer runs) never stops the drawing. |
| `src/sound.ts` | The ticks and cues; a tick is dropped while a request is on its way. |
| `src/config.ts`, `src/store.ts` | The settings (read again every few seconds), and the saved progress (checked when read, written only when a vault is opened better) and whether the tips were seen. |
| `src/timer.ts` | `createTimer()`, through which every timer goes: a fired timer is never cleared (the bar logs an error for that). |
| `shared/device.ts` | The app's own client for the five calls it makes (draw, clear, settings, play and stop a sound), in place of the device library's full client. |

**Memory.** The app asks the bar for 160 KiB of heap, and its heap peaks at about 114 KiB in the emulator on both
firmwares, so there is room to spare. Its own small client in `shared/device.ts` stands in for the device library's
client, which loads all 52 of the bar's API calls; the library is kept for its types only (that alone saved about
45 KiB).

A click of the wheel changes a handful of small elements: the three numbers and the pin. Everything that moves
by itself (the title, the zoom, the guard's rounds, caught, the escape, the arrows under the dial, the lock's pins, the door, the stars,
the loot) is an animation the bar
plays from a `.anim` file, so the game stays smooth on a device that redraws slowly from JavaScript.

## Art and sound

Every picture and sound is made by the scripts in `tools/`, and their output is committed, so the app builds
without them.

- `tools/make_art.py` draws every animation pixel by pixel (the title, the zoom into each job's room, the guard's rounds, the noise meter's card, the door, the ten loot icons, the pins, the stars, the guard's round beside the dial, caught, the ten places at night, the escape, the siren, the moon,
  the arrows) and the two app icons (a safe with a brass dial, to BUSY's icon rules), and packs the animations with the BUSY Bar firmware's own encoder: `BUSY_FIRMWARE_SCRIPTS=<busybar-firmware/scripts>
  python3 tools/make_art.py` (needs Pillow). `--sheets <folder>` also writes enlarged previews; `--app-icons` draws
  only the icons.
- `tools/make_sounds.py` computes the 16 sounds from sines and a little noise, and writes their lengths to
  `src/sound-lengths.json` for the app: `python3 tools/make_sounds.py`.
- `tools/text_width.py` measures a text in any of the bar's fonts, to keep every label within its room.

Letter widths are measured from the BUSY Bar's built-in fonts (SIL Open Font License 1.1, based on Ark Pixel Font, © 2021 TakWolf, © 2024-2026 Flipper FZCO).

## Tests

    npm test          (or: sh tools/test.sh)

It runs `tools/test.sh`. `tools/test_game.ts` walks the rules once (a wrong try, a full bar, past the number, numb turning back, blur and
settling, the alarm, the relaxed game, the stars). `tools/simulate.py` keeps its own copy of the rules; the test
checks that both make the same combinations for 2,000 seeds, then plays every vault 4,000 times with a careful
player who knows nothing and proves that each one can always be opened from its tells, with no wrong try.
`tools/test_screen.ts` holds the screen helper against a made-up bar, one that refuses to clear the display
included, checks that every frame arrives whole, and that one request swaps the screen. `tools/test_flow.ts` holds
the controls and the new rules: a held press counts, the tips move on one card a control and are kept as seen only
when they end, a press opens the door at once, noise adds up and dies away, a clue's range holds the number, every
Night Shift safe is no easier than the one before and makes fair combinations, the buttons' names are blue and line
up, and every card, tip and help line fits its display. Needs Node 22.18 or newer and Python 3.

In the emulator, `tools/play_in_emulator.py NUMBERS --dial SIZE` plays a vault on the dial like a careful player,
reading the pin's height from a screenshot after each slow click and pressing OK on a full bar, with no knowledge of the
combination (needs Pillow). With `--echo` it tests every full bar by turning one click on and one back, as the
vaults with echo fakes ask; with `--clue` it asks for the clue first, reads the top of its range off the screen and
checks that the number found lies in it. While the guard's torch shows under the dial, it waits.

## Build and run

With the BUSY Bar Emulator, in this folder: `busy-emulator dev --once` builds, installs and starts the app;
`busy-emulator typecheck` checks the types. See [AGENTS.md](AGENTS.md).

## Support

Questions, bugs and ideas are welcome: open an issue in this repository on GitHub
(https://github.com/DeepShift-Dev/busybar-strongbox/issues).

## Licence

MIT. All code, art and sound were made for this app, with AI assistance (Claude).
