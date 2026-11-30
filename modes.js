// Switches between the games (one tab each) and remembers the last one, and
// holds the pieces the games share: timers, waits, pop-ups and messages.
// The games are read from the tab bar, so adding a game needs no change here.
(function () {
  'use strict';

  const KEY = 'game-mode';
  const tabs = [...document.querySelectorAll('.topbar .tabs [data-mode]')];
  const MODES = tabs.map((t) => t.dataset.mode);
  const isActive = (mode) => document.body.dataset.mode === mode;
  // The tab bar has one column per game.
  document.querySelector('.topbar .tabs').style.setProperty('--tabs', String(MODES.length));

  function setMode(mode, announce) {
    if (!MODES.includes(mode)) mode = MODES[0];
    document.body.dataset.mode = mode;
    tabs.forEach((tab) => {
      const m = tab.dataset.mode;
      document.getElementById(`${m}-view`).hidden = m !== mode;
      tab.setAttribute('aria-selected', String(m === mode));
      tab.tabIndex = m === mode ? 0 : -1;
    });
    try { localStorage.setItem(KEY, mode); } catch (e) { /* ignore */ }
    if (announce) window.dispatchEvent(new CustomEvent('modechange', { detail: mode }));
  }

  let saved = MODES[0];
  try { saved = localStorage.getItem(KEY) || MODES[0]; } catch (e) { /* ignore */ }
  setMode(saved, false);

  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => {
      if (!isActive(tab.dataset.mode)) setMode(tab.dataset.mode, true);
    });
    // Arrow keys move between the tabs.
    tab.addEventListener('keydown', (e) => {
      const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
      if (!step || tabs.length < 2) return;
      const next = tabs[(i + step + tabs.length) % tabs.length];
      setMode(next.dataset.mode, true);
      next.focus();
    });
  });

  // Size the app to the height that is actually visible. On phones, 100dvh can
  // disagree with what the browser really shows (sliding address bar, notch,
  // navigation bar), which made the page scroll. Seen in Android Chrome /
  // Samsung Internet. --app-h is used by `main` and the board sizes.
  let appH = '';
  function setAppHeight() {
    const vv = window.visualViewport;
    // Multiply by scale so pinch-zoom doesn't shrink the layout.
    const h = `${Math.round(vv ? vv.height * vv.scale : window.innerHeight)}px`;
    // Only on change: each change re-lays out the page.
    if (h !== appH) document.documentElement.style.setProperty('--app-h', appH = h);
    // The app always fits, so it should never sit part-way scrolled.
    if (window.scrollY) window.scrollTo(0, 0);
  }
  // After a pull-to-refresh, the browser can restore the old scroll position
  // while its address bar is still animating, so start at the top and measure
  // again once things settle.
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  setAppHeight();
  const settle = () => { setAppHeight(); setTimeout(setAppHeight, 350); };
  window.addEventListener('load', settle);
  window.addEventListener('pageshow', settle);
  window.addEventListener('resize', setAppHeight);
  window.addEventListener('orientationchange', () => setTimeout(setAppHeight, 300));
  if (window.visualViewport) window.visualViewport.addEventListener('resize', setAppHeight);

  // iOS Safari ignores user-scalable=no, so stop pinch-zoom here too.
  document.addEventListener('gesturestart', (e) => e.preventDefault());

  // ---------- Shared by the games ----------

  function formatTime(ms) {
    const secs = Math.floor(ms / 1000);
    return `${String(Math.floor(secs / 60)).padStart(2, '0')}:${String(secs % 60).padStart(2, '0')}`;
  }

  // A game's timer: runs only while its tab shows and the app is in front, and
  // saves the game when it stops. `canRun()`: is there an unfinished game that
  // is being played (not, say, still in its memorise phase)?
  // One shared tick redraws just the showing timer, when its text changes.
  const timers = {};
  function timer(mode, el, canRun, save) {
    let elapsed = 0, runStart = 0, shown = '';
    const ms = () => elapsed + (runStart ? Date.now() - runStart : 0);
    const t = timers[mode] = {
      ms,
      start() { if (!runStart && canRun() && isActive(mode) && !document.hidden) runStart = Date.now(); },
      pause() { if (runStart) { elapsed += Date.now() - runStart; runStart = 0; } },
      reset(from) { elapsed = from || 0; runStart = 0; t.show(); },
      show() { const s = formatTime(ms()); if (s !== shown) el.textContent = shown = s; },
      save,
    };
    return t;
  }
  const activeTimer = () => timers[document.body.dataset.mode];
  setInterval(() => { const t = activeTimer(); if (t && !document.hidden) t.show(); }, 250);

  // A game's waits, for the timed parts of memory games: how long cards stay
  // up, a sequence being played back, a memorise countdown. `wait(ms)` returns
  // a promise that counts down only while the game's tab shows and the app is
  // in front, so nothing is missed in the background. It resolves to true when
  // the time is up, or to false if `cancel()` was called first (a new game):
  //   if (!await clock.wait(800)) return;
  const clocks = {};
  function clock(mode) {
    const pending = new Set();
    const running = () => isActive(mode) && !document.hidden;
    const run = (w) => {
      w.from = Date.now();
      w.id = setTimeout(() => { pending.delete(w); w.resolve(true); }, w.left);
    };
    const c = clocks[mode] = {
      wait(ms) {
        return new Promise((resolve) => {
          const w = { left: Math.max(0, ms), id: 0, from: 0, resolve };
          pending.add(w);
          if (running()) run(w);
        });
      },
      pause() {
        for (const w of pending) {
          if (!w.id) continue;
          clearTimeout(w.id);
          w.id = 0;
          w.left -= Date.now() - w.from;
        }
      },
      resume() { if (running()) for (const w of pending) if (!w.id) run(w); },
      cancel() {
        for (const w of pending) { clearTimeout(w.id); w.resolve(false); }
        pending.clear();
      },
      get busy() { return pending.size > 0; },
    };
    return c;
  }

  const stopAll = () => {
    for (const t of Object.values(timers)) { t.pause(); t.save(); }
    for (const c of Object.values(clocks)) c.pause();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) return stopAll();
    const mode = document.body.dataset.mode;
    if (timers[mode]) timers[mode].start();
    if (clocks[mode]) clocks[mode].resume();
  });
  window.addEventListener('pagehide', stopAll);
  window.addEventListener('modechange', () => {
    for (const [mode, t] of Object.entries(timers)) {
      if (isActive(mode)) { t.start(); t.show(); } else { t.pause(); t.save(); }
    }
    for (const [mode, c] of Object.entries(clocks)) {
      if (isActive(mode)) c.resume(); else c.pause();
    }
  });

  // Pop-up (`el` is the .modal backdrop); returns show(open). Tapping outside or
  // Escape calls `dismiss` (default: close). Closing refocuses the opening button.
  // The phone's back button (Android) also calls `dismiss`: opening a pop-up
  // adds a history entry, back removes it (popstate), and closing the pop-up
  // any other way takes the entry off again, so back then leaves the app as usual.
  const popups = [];
  function popup(el, btn, focusEl, dismiss) {
    const entry = { el, dismiss: null, inHistory: false };
    const show = (open) => {
      el.hidden = !open;
      // Always open at the top, not wherever it was scrolled to last time.
      if (open) for (const box of el.querySelectorAll('.rules')) box.scrollTop = 0;
      btn.setAttribute('aria-expanded', String(open));
      (open ? focusEl : btn).focus();
      if (open && !entry.inHistory) {
        history.pushState({ popup: true }, '');
        entry.inHistory = true;
      } else if (!open && entry.inHistory) {
        entry.inHistory = false;
        history.back();
      }
    };
    entry.dismiss = dismiss || (() => show(false));
    el.addEventListener('click', (e) => { if (e.target === el) entry.dismiss(); });
    popups.push(entry);
    return show;
  }
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    const open = popups.find((p) => !p.el.hidden);
    if (open) open.dismiss();
  });
  window.addEventListener('popstate', () => {
    const open = popups.find((p) => !p.el.hidden && p.inHistory);
    if (!open) return;
    open.inHistory = false;   // back already took its entry off
    open.dismiss();
  });

  // A rules pop-up: `id` is the game's prefix (e.g. 'p' for #p-rules,
  // #p-rules-text, #p-rules-close). Focuses the dialog itself, so it opens at
  // the top instead of jumping to "Got it".
  function rules(id) {
    const modal = document.getElementById(`${id}-rules-text`);
    const btn = document.getElementById(`${id}-rules`);
    const dialog = modal.querySelector('.rules');
    dialog.tabIndex = -1;
    const show = popup(modal, btn, dialog);
    btn.addEventListener('click', () => show(true));
    document.getElementById(`${id}-rules-close`).addEventListener('click', () => show(false));
    return show;
  }

  function message(el) {
    return (text, cls) => {
      el.textContent = text;
      el.className = 'message' + (cls ? ' ' + cls : '');
    };
  }

  function buzz(pattern) {
    if (navigator.vibrate) navigator.vibrate(pattern);
  }

  // A short beep at `frequency` Hz for `ms` milliseconds, for games with
  // sounds (Sequence's pads). The audio is made by the browser, so there are no
  // sound files. Phones only allow sound after a tap, so the first call must
  // come from one (e.g. turning the sound on); later calls can come from timers.
  const TONE_VOLUME = 0.25;   // 0–1
  const TONE_FADE_S = 0.02;   // fade in/out, in seconds, so tones don't click
  let audio = null;
  function tone(frequency, ms) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    if (!audio) audio = new AudioContext();
    if (audio.state === 'suspended') audio.resume();
    const start = audio.currentTime;
    const end = start + Math.max(ms / 1000, TONE_FADE_S * 3);
    const oscillator = audio.createOscillator();
    const gain = audio.createGain();
    oscillator.type = 'sine';
    oscillator.frequency.value = frequency;
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(TONE_VOLUME, start + TONE_FADE_S);
    gain.gain.setValueAtTime(TONE_VOLUME, end - TONE_FADE_S);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(gain).connect(audio.destination);
    oscillator.start(start);
    oscillator.stop(end);
  }

  // Confirm before losing progress: true if there is nothing to lose, or the
  // player agrees.
  const confirmLose = (inProgress, text) => !inProgress || confirm(text);

  // Run `fn` the first time `mode` is showing (now, if it already is).
  function whenShown(mode, fn) {
    if (isActive(mode)) return fn();
    window.addEventListener('modechange', function first() {
      if (!isActive(mode)) return;
      window.removeEventListener('modechange', first);
      fn();
    });
  }

  const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // The app's version, shown in the corner of the rules pop-ups: major.minor.
  // Major = one more for each new game; minor = one more for any other
  // release (1.9 is followed by 1.10). Keep CACHE in sw.js the same.
  const VERSION = '2.0';
  document.querySelectorAll('.app-version').forEach((el) => { el.textContent = `v${VERSION}`; });

  window.GameMode = {
    MODES, isActive, formatTime, timer, clock, popup, rules, message, buzz, tone, confirmLose,
    whenShown, reducedMotion, VERSION,
  };
})();
