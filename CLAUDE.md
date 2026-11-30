# Memory Games

Mobile-first memory games web app, built the same way as its sister app Multi Puzzle
(https://github.com/ZekeInc/Multi-Puzzle). Games so far: **Pairs**, **Sequence**, **What's missing**, **Where was it**, **Grid recall**, **N-back**, **Number span**. Plain HTML/CSS/JavaScript, no
dependencies and no build step. Hosted on GitHub Pages at https://zekeinc.github.io/MemoryGames/
(once Pages is turned on: Settings → Pages → Deploy from a branch → `main` / root; updates 1–2 minutes
after a merge to `main`). Installable as a home-screen app and works offline.

The app is built from **modular pieces**: the shared files know nothing about the games. Each game is
an entry in the game picker, a `<section class="view">`, a logic file and a UI file, and registers itself
where needed (see **Adding a game**). Switching games: the **game picker** button at the top (shows the
game being played) opens a pop-up listing every game (`#games-modal`).

## Files

| File | Purpose |
|---|---|
| `index.html` | All markup: top bar (game picker, 🏆, ♥, theme), one `<section class="view">` per game, pop-ups (game list, rules, preferences, best results) |
| `style.css` | All styles. Theme colours are CSS variables on `:root` (light) and `:root[data-theme="dark"]`; shared game colours `--m0`–`--m7` |
| `theme.js` | Light/dark toggle. Dark is the default; an inline script in `<head>` applies the saved theme before the page draws |
| `forgiving.js` | Forgiving mode toggle (♥ button next to the theme button) for every game (`Forgiving`, below) |
| `modes.js` | Game switching and the pieces the games share (`GameMode`, below). The games are read from the `[data-mode]` buttons in `#games-modal` |
| `scores.js` | Best results per game and setting, plus the 🏆 pop-up (`Scores`, below). Games register themselves; kept in memory after the first read |
| `common.js` | Logic helpers with no DOM code (`Common`): `rng(seed)`, `randInt`, `shuffle`, `sample`, `range`, `sequence` |
| `pictures.js` | The 15 pictures the games share (`Pictures`): `COUNT`, `NAMES`, `svg(n)` (coloured `--m0`–`--m7`). No DOM code |
| `pairs.js` / `pairs-app.js` | Pairs logic (deal) / Pairs UI. The reference game: copy its shape for new games |
| `sequence.js` / `sequence-app.js` | Sequence logic (sequence, playback timing) / Sequence UI |
| `missing.js` / `missing-app.js` | What's missing logic (`Missing.round`) / UI |
| `where.js` / `where-app.js` | Where was it logic (`Where.round`) / UI |
| `grid.js` / `grid-app.js` | Grid recall logic (`GridRecall`: pattern, `isCorrect`, `maxCount`) / UI |
| `nback.js` / `nback-app.js` | N-back logic (`NBack.create`, `isMatch`, `percent`) / UI |
| `numbers.js` / `numbers-app.js` | Number span logic (`NumberSpan.create`, `answer`) / UI |
| `sw.js` | Service worker: offline cache, network-first (falls back to the cached copy if the network takes over 3 s) |
| `TODO.md` | Planned work and ideas for later |
| `manifest.webmanifest`, `icons/` | Home-screen install. `icon.svg` (one square per game, rows of 2 / 3 / 2 in game-picker order) is made by `icons/make_icon.py` (`python3 icons/make_icon.py > icons/icon.svg`): edit the script, not the SVG. PNGs (512, 192, 180 `apple-touch-icon`) are rendered from the SVG with Playwright; `icon-maskable-512.png` has the art scaled to 88% on the background colour for Android masks |

Logic files (`common.js`, `pictures.js`, and each game's logic file) have no DOM code and can be loaded
in Node with `require()` for testing. A logic file that needs `common.js` gets it with
`require('./common.js')` in Node and `root.Common` in the browser (see `pairs.js`).

## Shared building blocks

`GameMode` (`modes.js`):
- `isActive(mode)`, `MODES` (from the game picker, in order), `modechange` event on `window` when the game changes.
- `timer(mode, el, canRun, save)` → `start`, `pause`, `reset(ms)`, `ms()`, `show()`. Runs only while the
  game's tab shows and the app is in front; pauses and saves when hidden. `canRun()` = an unfinished game
  is being played (Pairs: not during the look-first countdown). One shared tick redraws the showing timer.
- `clock(mode)` → `wait(ms)`, `cancel()`, `busy`: **waits for the timed parts of memory games** (cards
  staying up, a sequence playing back, a memorise countdown). `wait` resolves to `true` when the time is
  up, counting only while the tab shows and the app is in front, or to `false` if `cancel()` came first
  (new game): `if (!await clock.wait(800)) return;`. Never use bare `setTimeout` for game timing.
- `popup(modal, openButton, focusEl, dismiss)`, `rules(prefix)` (wires `#<prefix>-rules`,
  `#<prefix>-rules-text`, `#<prefix>-rules-close`), `message(el)` → `set(text, cls)`, `buzz(pattern)`,
  `confirmLose(inProgress, text)`, `whenShown(mode, fn)`, `reducedMotion()`, `formatTime(ms)`, `VERSION`.
- `onPress(el, fn)`: runs on pointerdown (no wait for the finger to lift) and on keyboard click.
  `restartAnimation(el, cls)`: replays a CSS animation class (`shake`, `flash`).
- `tiles(board, cols, rows, onTap)` → buttons: fills a `.grid-board` with square `.tile` buttons (no
  `onTap`: not tappable). `drawTile(tile, cls, html, label)`: sets a tile's look, skipping unchanged tiles.
  Tile looks (`style.css`): `lit`, `picture`, `gap`, `right`, `wrong`, `missed`.
- `preferences(prefix, { fill, apply, inProgress })`: wires a game's ⚙ pop-up (see Conventions).
- `scoreKeeper(mode, key, helpNote)` → `{ recorded, score, helped, reset, help, record(score),
  mistake(score) → { forgiving, text }, toJSON, load }`: the forgiving-mode scoring for "keep going until
  a mistake" games. The score is saved once (first mistake, or the end); `mistake()` reads
  `Forgiving.isOn()` and returns the message. `practiceNote(keeper, text)` adds "(practice: score stays N)".
- `tone(frequency, ms)`: a short beep made by the browser (Web Audio, no sound files). The first call must
  come from a tap (phones block sound until then); Sequence plays one when its sound is turned on.

`Forgiving` (`forgiving.js`): app-wide forgiving mode, on by default, saved under `forgiving` (`on`/`off`).
- `Forgiving.isOn()`: read it **when a mistake happens** (it can change mid-game). On: the game goes on
  after a mistake, but the score for best results is recorded at the **first** mistake and later play is
  practice. Off: a mistake ends the game. Fires `forgivingchange` on `window` (`detail` = on).

Shared grid board (`style.css`, `.grid-board`): a `--cols` × `--rows` grid that keeps its shape, fills the
space left over (sized from `--app-h` minus `--board-reserve`) and turns on its side in landscape. Give a
game's board the classes `grid-board <prefix>-board` and set `--cols` / `--rows` from its UI file (or use
`GameMode.tiles`).

Play row (`style.css`, `.play-row`, in views with class `with-play-row`): a row under the message that
always keeps its height (so the board never jumps), holding the button or choices of the moment: a
**Ready** button (`.ready-btn`, for "tap when ready"), the answer choices (`.choices` of tiles), or
N-back's Match button. Views with one reserve more height for the board (`--board-reserve: 356px`). In
landscape it sits bottom right, with the message top right.

`Scores` (`scores.js`):
- `register(game, { title, kind, column, format, keys | label + order })`. `kind` is `'time'` (default,
  lower is better, mm:ss) or `'score'` (higher is better, e.g. longest sequence; `column: 'Longest'`).
  `keys: [[key, label], …]` always lists those rows; otherwise played keys are read from storage and
  named by `label(key)`, sorted by `order(key)`.
- `record(game, key, value, eligible)` → `{ best, previous, isNew }`; `bestLabel(game, key)` →
  `'Best: …'`; `verdict(result, helped, note)` = end of the win message. Fires `scoreschange`.
- The 🏆 pop-up has a menu with one entry per registered game (hidden while there is only one game),
  opens on the game being played, and Reset clears only the shown game. Stored under `best-v1` as `game:key` →
  `{ best, played }`.

## Adding a game

1. **Logic** `<game>.js`: no DOM, Node-`require()`-able, exports `window.<Game>`. Use `common.js` helpers.
2. **UI** `<game>-app.js`: an IIFE like `pairs-app.js`: `state`, `GameMode.timer`, `GameMode.clock`,
   `Scores.register`, save/load to `localStorage` key `<game>-save-v1`, `GameMode.rules('<prefix>')`,
   preferences pop-up, and start inside `GameMode.whenShown('<game>', …)`.
3. **Markup** in `index.html`: a `<button data-mode="<game>">` (icon, `.game-name`, `.game-about`) in
   `#games-modal .game-list`, and `<section class="view" id="<game>-view" hidden>` with the same parts in
   the same order as the others: `header` (h1 + `.status`), `.top-controls`, pop-ups, `.board-wrap`,
   `.message`, (`.play-row`, with class `with-play-row` on the view), `.actions` (up to four; in landscape
   the first two sit left of the board, the rest right). Element ids use a short prefix (Pairs: `p-`).
   Add its `<script>` tags (logic, then UI).
4. **Styles** in `style.css`: a `/* ===== <Game> ===== */` section; board sized from `--app-h`.
5. **Service worker**: add the files to `FILES` in `sw.js`.
6. **Version**: one more **major** per game (e.g. 1.x → 2.0). Update the game list in this file and
   `README.md`, and the description in `index.html` / `manifest.webmanifest` if it names the games.
   Add a square for it to the icon (`icons/make_icon.py`, then render the PNGs).
7. Test it as in **Testing**, opening every game from the picker, on 320px-wide phones too.

## Coding rules

- Variable names in readable English (no cryptic abbreviations).
- Reuse as much as possible between games: shared code, the grid board, pictures, settings. If a new game
  needs something another game could use, put it in the shared files (`modes.js`, `common.js`,
  `style.css`'s shared sections) rather than in the game.
- Keep functions small; each does one thing.
- No magic numbers: use named constants (like `FLIP_BACK_MS`).
- Comment the why, not just the what, so the code is easy to change.
- Keep game logic (no DOM) separate from UI code.
- Neutral colour scheme for the app; game pieces use the muted `--m0`–`--m7` colours.
- **Options get their own bests:** a preference that changes how hard a game is (Look first, Sequence's
  speed) gets its own best-result key, like `hard-look3` or `6-steady`.

## Conventions

- **Cache busting:** when changing any CSS/JS file, bump its `?v=` number in `index.html` and
  bump the version (see Versions), which also names `CACHE` in `sw.js`, so installed copies pick up the
  change. If you add a file, add it to the `FILES` list in `sw.js` too.
- **Manifest `id`:** `/MemoryGames/`, the app's folder. It must never change: browsers use it to recognise
  the installed app (it equals the old default, `start_url`, so installs from before it was added still match).
- **Shared site:** the app lives at `zekeinc.github.io/MemoryGames/`, the same site as Multi Puzzle, so
  the two share `localStorage` and cache storage. Name app-wide keys for this app (`memory-games-mode`),
  and the service worker only deletes caches starting with `CACHE_PREFIX` (`memory-games-`). The theme key
  (`theme`) is shared on purpose: switching the theme in one app switches both.
- **Each game** keeps its own state and saved progress in `localStorage` (`<game>-save-v1`, e.g.
  `pairs-save-v1`). Its timer comes from `GameMode.timer` and its timed waits from `GameMode.clock`,
  both of which stop when the game's tab is hidden or the app goes to the background.
- **Pop-ups** use `GameMode.popup(modal, openButton, focusEl, dismiss)`; they always open scrolled to the top
  (rules pop-ups focus the dialog itself, so they don't jump to "Got it"). Escape, tapping outside and the
  phone's back button (Android) call `dismiss` (default: close), and closing refocuses the opening button.
  Opening pushes a history entry that back pops (`popstate`); closing any other way calls `history.back()`
  to take it off again, so back with nothing open still leaves the app.
- **Preferences** pop-ups (⚙, `#<prefix>-prefs-modal`, wired by `GameMode.preferences`): changes apply
  only on **New game**; Cancel / Escape / tapping outside revert.
- **Saving** for the newer games is between rounds: a reopened game carries on with a new round at the
  same streak / length, or shows the final score if it was over.
- **Speed:** a game only deals when its tab is first opened (`GameMode.whenShown`). Redraws skip items
  whose look hasn't changed (`shown[]` in Pairs).
- **Help** (hints, Peek, Reveal/Solve) marks a game as helped, so it can't set a best.
- **Themes:** check UI changes in both dark and light. Don't use `prefers-color-scheme`; the
  theme comes from `data-theme` on `<html>`. Game colours come from `--m0`–`--m7` (muted mid-tones that
  read on both themes).
- **Layout:** must fit phones down to 320px wide with no scrolling (the icon buttons shrink under
  400px / 340px wide, and on landscape phones under 640px wide), and landscape phones
  (under `@media (orientation: landscape) and (max-height: 600px)`: `.view` is `display: contents` and `main`
  is a 5-column grid; top line = game picker and icon buttons left + the game's `.top-controls` right; board
  centred; actions split 2 | 2 either side, status top-left, message above the right actions).
  Respect `prefers-reduced-motion` for animations.
  `main` is exactly the visible height: `--app-h`, set from `visualViewport` in `modes.js`
  (`100dvh` can disagree with what mobile browsers really show, e.g. Android Chrome / Samsung Internet with
  a sliding address bar). Size boards from `--app-h`, not `100dvh`.
- **No zooming:** the viewport has `maximum-scale=1, user-scalable=no`, `html` has
  `touch-action: pan-x pan-y` and `modes.js` cancels Safari's `gesturestart`. Keep `select`
  text at 16px or more, or iOS zooms in when a menu is tapped.
- **Confirm before losing progress:** New, Reveal and anything else that ends a game ask first when a game
  is in progress (`GameMode.confirmLose`).

## Versions

- The app's version is `major.minor`, shown as e.g. `v1.0` in the top right of the rules pop-ups
  (`.app-version`, filled from `VERSION` in `modes.js`). `CACHE` in `sw.js` is `memory-games-v<version>` (`CACHE_PREFIX` + `v<version>`):
  always change both together.
- **Major** (N.0): one more whenever a new game is added (1.0 = Pairs, 2.0 = Sequence, 7.0 = What's
  missing, Where was it, Grid recall, N-back and Number span, added together).
- **Minor** (1.N): one more for any other release, however small. After 1.9 comes 1.10, then 1.11.
- Bump once per release (pull request), not per commit.

## Pairs game notes

- A grid of face-down cards, each picture on two cards. Tap two cards: a match stays up (dimmed,
  `.matched`); otherwise they turn back after `FLIP_BACK_MS` (900 ms, via `clock.wait`), or at once when a
  third card is tapped. A move = one pair turned.
- Levels (`Pairs.LEVELS`, portrait columns × rows): Easy 3 × 4, Medium 4 × 4, Hard 4 × 5, Expert 5 × 6.
  In landscape the grid turns on its side with CSS only (`grid-auto-flow: column`), so cards keep their
  places relative to each other. `Pairs.deal(level, rand)` picks random faces from the 15 pictures
  (`pictures.js`).
- Preferences (⚙ `#p-prefs-modal`): **Difficulty**, **Look first** (No / 3 / 5 seconds: every card shows
  with a countdown and the timer starts when they turn over; `state.phase` `'preview'`).
- **Peek** shows every card for `PEEK_MS` (1.5 s) and makes the game helped. **Reveal** shows all cards and
  ends the game (asks first).
- Best-time keys: the level, plus `-look3` / `-look5` with Look first (e.g. `hard-look3`).

## Sequence game notes

- Watch the pads light up, then tap them in the same order; each round adds one pad to the end. Score =
  the longest sequence repeated correctly (`Scores` kind `'score'`, column `Longest`). A score of 0 counts as
  played but is never a best.
- Levels (`Sequence.LEVELS`, keyed by the number of pads, portrait columns × rows): 4 = 2 × 2, 6 = 2 × 3,
  8 = 2 × 4. Pad colours `--m0`–`--m7`, tones from a pentatonic scale (`PAD_TONES`).
- The whole sequence (`Sequence.MAX_LENGTH` = 99 pads) is made when the game starts, so a saved game
  carries on with the same one; round N plays the first N. A saved game restarts at the start of its round.
- Playback timing: `Sequence.timing(length, speedUp)`. Speed-up (default) gets faster at lengths 6, 10
  and 14, like the classic toy; **Steady** keeps the first speed.
- Mistakes: the right pad lights up, the score is recorded (once), then forgiving mode plays the round
  again as practice; otherwise the game is over.
- **Replay** (help) plays the round again and marks the game helped, unless the score is already recorded.
- Pads answer on `pointerdown` (no click delay). **Sound** is off by default, saved under
  `sequence-sound-v1`.
- Best keys: the number of pads, plus `-steady` with speed-up off (e.g. `6`, `6-steady`).

## What's missing game notes

- Pictures (`pictures.js`) in spots: Easy 4 (2 × 2), Medium 6 (2 × 3), Hard 9 (3 × 3), Expert 12 (3 × 4).
  Study for as long as you like, tap **Ready**; one goes (its spot shows as a `gap`), and you pick it from
  `Missing.CHOICE_COUNT` (4) choices: the missing one plus pictures that were **not** shown.
- **Shuffle** (preference, off by default): the pictures left also move to new spots.
- Score: streak of right answers (`scoreKeeper`). **Peek** shows the pictures again (help).
- Best keys: the level, plus `-shuffle` (e.g. `hard-shuffle`).

## Where was it game notes

- Pictures hidden in a grid: Easy 3 in 3 × 3, Medium 5 in 3 × 4, Hard 6 in 4 × 4, Expert 8 in 4 × 5.
  Study, tap **Ready**; then one picture at a time shows in the play row: tap its spot.
- A mistake shows the right spot; forgiving mode puts it there and carries on (practice).
- Score: streak of rounds all right. **Peek** (help). Best keys: the level.

## Grid recall game notes

- Square grid: Easy 3 × 3 to Expert 6 × 6. Starts with `START_COUNT` (3) lit squares, one more each round
  right, up to `maxCount(level)` (60% of the grid), which wins.
- **All at once** (default): look until **Ready**, tap them in any order. **In order** (preference):
  they light one at a time (`IN_ORDER_LIT_MS`, 1 s), tap them in the same order.
- A mistake shows the answer (`right` / `missed` / `wrong` tiles); forgiving mode plays the same squares
  again. Score: the most squares got right. **Peek** (help; in order it plays them again).
- Best keys: the level, plus `-order` (e.g. `hard-order`).

## N-back game notes

- The 3 × 3 grid (no tapping on it) and a **Match** button in the play row (also **Start**).
  `NBack.create(back)`: `back` warm-up steps, then 20 scored steps with exactly 6 matches.
- Each step `STEP_MS` (2.5 s), the square lit for `LIT_MS`. The Match button turns green / red on a
  tap; a missed match is pointed out at the end of its step.
- Score: percent of the 20 steps answered right (`format: n%`), saved at the end of each round. Forgiving
  mode doesn't apply. Only the level is saved; a round left mid-way pauses (clock) but isn't saved.
- Levels / best keys: `1`, `2`, `3` (steps back).

## Number span game notes

- Starts at `START_LENGTH` (3) digits, one more each right answer, up to `MAX_LENGTH` (20), which wins.
  Typed on an on-screen keypad (a `GameMode.tiles` 3 × 4 board, not square: it fills the height left
  over); a physical keyboard works too (digits, Backspace, Escape, Enter for Ready). Checked when all
  digits are in.
- **Show** (preference): until **Ready** (default) or **Timed** (1 s a digit). **Type it**: forwards or
  **backwards**. Forgiving mode: a new number of the same length.
- Score: the longest number got right. **Peek** (help).
- Best keys: `ready` / `timed`, plus `-backwards` (e.g. `timed-backwards`).

## Testing

There is no test framework. Check changes by:
- Running logic in Node, e.g. `node -e "const P=require('./pairs.js'); console.log(P.deal('easy'))"`.
- Serving the folder (`python3 -m http.server`) and driving it with Playwright using phone
  emulation (`devices['iPhone 13']`, `devices['iPhone SE']`, `devices['iPhone 13 landscape']`, and the
  owner's phone, a Samsung Galaxy S24: viewport `{ width: 360, height: 780 }` plus shorter heights for
  the browser bars, and `780x360` landscape):
  check for page errors and no horizontal/vertical overflow, in both themes. For timed parts, check that
  waits pause when the app goes to the background (dispatch `visibilitychange` with `document.hidden` true).
