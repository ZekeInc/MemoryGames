# Memory Games
Memory games with no ads.

**▶ [Play now](https://zekeinc.github.io/MemoryGames/)**: https://zekeinc.github.io/MemoryGames/

Simple, dependency-free memory games in plain HTML, CSS and JavaScript: **Pairs**, **Sequence**,
**What's missing**, **Where was it**, **Grid recall**, **N-back** and **Number span**. Switch games with
the button at the top left, which shows the game you're playing. A sister app to [Multi Puzzle](https://github.com/ZekeInc/Multi-Puzzle).

Built for phones: it can be installed to your home screen, runs full-screen,
works offline, and remembers your game when you switch apps.

## Play
Play online at **https://zekeinc.github.io/MemoryGames/** (once GitHub Pages is on; updates a minute or
two after each merge to `main`), or open `index.html` in any browser. No build step needed.

## Install on your phone
The app must be served over HTTPS to be installable (e.g. GitHub Pages:
repo **Settings → Pages → Deploy from a branch → `main` / root**). Then open the URL on your phone:
- **iPhone (Safari):** Share button → **Add to Home Screen**
- **Android (Chrome):** ⋮ menu → **Install app** / **Add to Home screen**

## Pairs
Every picture is on two cards. Turn two cards at a time to find all the pairs.

- Easy (6 pairs) to Expert (15 pairs)
- **Look first**: see every card for 3 or 5 seconds before the game starts
- **Peek** shows every card for a moment; **Reveal** shows them all and ends the game
- Moves counter and timer (pauses while the app is in the background)

## Sequence
Watch the pads light up, then tap them back in the same order. Each round adds one more pad.

- 4, 6 or 8 pads
- Playback speeds up as the sequence grows (or keep it **steady**); each choice has its own best
- **Replay** plays the sequence again (then the game can't set a best)
- Each pad has its own tone; sound is off by default (**Sound** button)

## What's missing
Look at the pictures, tap **Ready**, and one disappears: pick it from four choices.

- Easy (4 pictures) to Expert (12 pictures)
- **Shuffle**: the other pictures move to new spots too (its own best)
- Score: your streak of right answers. **Peek** shows the pictures again (no best)

## Where was it
Look at where the pictures are, tap **Ready**, then tap where each one was, one at a time.

- Easy (3 pictures) to Expert (8 pictures); score: your streak of rounds all right

## Grid recall
Some squares light up; tap the same squares. One more square each round.

- 3 × 3 to 6 × 6 grids
- **All at once** (look until you tap Ready) or **In order** (one at a time; tap them in order)

## N-back
Squares light up one at a time: tap **Match** when the square is the same as the one N steps back.

- 1-back to 3-back; score: the percentage right in a round of 20

## Number span
A number shows; type it back. One digit longer each round.

- Shows until you tap Ready, or **Timed** (1 second a digit)
- **Backwards**: type it from the last digit to the first
- Each choice keeps its own best

## Forgiving mode
The ♥ button at the top turns forgiving mode on or off for every game (on by default, remembered on the
device). On: after a mistake you see the right answer and can keep practising, but your score stops at the
first mistake. Off: a mistake ends the game.

## Best results
Tap the 🏆 button to see your best result and number of games played for every setting, picking the
game from the menu at the top. Games where you used help (Peek, Reveal or Replay) don't count. Best results are saved on
your device and can be reset from the same screen.

## Also
- Dark theme by default, with a sun/moon button to switch to light (remembered on the device)
- Portrait and landscape layouts, with support for notched screens

## Files
- `modes.js`: game switching and shared pieces (timers, waits, pop-ups, messages, tiles, preferences, scoring)
- `scores.js`: best results and the 🏆 screen
- `common.js`: shared logic helpers (random numbers, shuffling, sequences)
- `pictures.js`: the pictures shared by Pairs, What's missing and Where was it
- `forgiving.js`: the forgiving mode button
- `pairs.js` / `pairs-app.js`: Pairs logic / Pairs UI
- `sequence.js` / `sequence-app.js`: Sequence logic / Sequence UI
- `missing.js`, `where.js`, `grid.js`, `nback.js`, `numbers.js` and their `-app.js` files: the other games' logic / UI
- `index.html`, `style.css`, `theme.js`: page, styles and light/dark theme
- `manifest.webmanifest`, `sw.js`, `icons/`: home-screen install and offline support

See `CLAUDE.md` for how the pieces fit together and how to add a game.
