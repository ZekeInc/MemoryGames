# Memory Games
Memory games with no ads.

**▶ [Play now](https://zekeinc.github.io/MemoryGames/)**: https://zekeinc.github.io/MemoryGames/

Simple, dependency-free memory games in plain HTML, CSS and JavaScript. Switch between games
with the tabs at the top. A sister app to [Multi Puzzle](https://github.com/ZekeInc/Multi-Puzzle).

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

## Best results
Tap the 🏆 button to see your best result and number of games played for every setting.
Games where you used help (Peek or Reveal) don't count. Best results are saved on
your device and can be reset from the same screen.

## Also
- Dark theme by default, with a sun/moon button to switch to light (remembered on the device)
- Portrait and landscape layouts, with support for notched screens

## Files
- `modes.js`: tabs and shared pieces (timers, waits, pop-ups, messages)
- `scores.js`: best results and the 🏆 screen
- `common.js`: shared logic helpers (random numbers, shuffling, sequences)
- `pairs.js` / `pairs-app.js`: Pairs logic / Pairs UI
- `index.html`, `style.css`, `theme.js`: page, styles and light/dark theme
- `manifest.webmanifest`, `sw.js`, `icons/`: home-screen install and offline support

See `CLAUDE.md` for how the pieces fit together and how to add a game.
