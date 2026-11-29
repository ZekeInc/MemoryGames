// Best results for each game and setting, stored on this device, plus the
// 🏆 Best pop-up. Each game registers itself with Scores.register(), so adding
// a game needs no change here. A result is either a time (lower is better) or
// a score such as the longest sequence remembered (higher is better).
// Only games played without help (Hint, Peek, Reveal) can set a best.
(function () {
  'use strict';

  const KEY = 'best-v1';
  const formatTime = GameMode.formatTime;

  // Registered games, in the order of the tab bar.
  //   title:   name on the 🏆 pop-up's buttons
  //   kind:    'time' (default, lower is better) or 'score' (higher is better)
  //   column:  heading of the best column (default 'Best time' / 'Best')
  //   format:  value -> text (default: mm:ss for times, the number for scores)
  //   keys:    [[key, label], ...] listed always, in this order; or
  //   label:   key -> label, for keys read from storage (only played ones are
  //            listed), with `order`: key -> number to sort them (optional)
  const CATEGORIES = {};
  function register(game, cat) {
    const kind = cat.kind || 'time';
    CATEGORIES[game] = {
      kind,
      column: kind === 'time' ? 'Best time' : 'Best',
      format: kind === 'time' ? formatTime : String,
      ...cat,
    };
  }
  const ordered = () => Object.keys(CATEGORIES)
    .sort((a, b) => GameMode.MODES.indexOf(a) - GameMode.MODES.indexOf(b));

  // Read from storage once and kept in memory: the games ask for their best
  // on every redraw.
  let cache = null;
  function readAll() {
    if (!cache) {
      try { cache = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { cache = {}; }
    }
    return cache;
  }
  function writeAll(data) {
    cache = data;
    try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* ignore */ }
  }
  // Another tab of the app changed the best results.
  window.addEventListener('storage', (e) => { if (e.key === KEY || e.key === null) cache = null; });

  function get(game, key) {
    return readAll()[`${game}:${key}`] || { best: null, played: 0 };
  }

  const better = (cat, value, than) => than === null ||
    (cat.kind === 'score' ? value > than : value < than);

  // Records a finished game. Returns { best, previous, isNew, game }.
  function record(game, key, value, eligible) {
    const cat = CATEGORIES[game];
    const data = readAll();
    const id = `${game}:${key}`;
    const entry = data[id] || { best: null, played: 0 };
    const previous = entry.best;
    entry.played++;
    const isNew = !!eligible && better(cat, value, previous);
    if (isNew) entry.best = value;
    data[id] = entry;
    writeAll(data);
    window.dispatchEvent(new CustomEvent('scoreschange'));
    return { best: entry.best, previous, isNew, game };
  }

  function bestLabel(game, key) {
    const cat = CATEGORIES[game];
    const { best } = get(game, key);
    return `Best: ${best === null ? (cat.kind === 'time' ? '--:--' : '–') : cat.format(best)}`;
  }

  // End of the win message for a record() result.
  function verdict(result, helped, helpNote) {
    const format = CATEGORIES[result.game].format;
    if (result.isNew && result.previous !== null) return ` 🏆 New best (was ${format(result.previous)})`;
    if (result.isNew) return ' 🏆 First best';
    if (helped) return ` 🎉 ${helpNote || 'Help used, so not counted as a best.'}`;
    return ' 🎉';
  }

  // ---------- 🏆 Best pop-up ----------

  const modal = document.getElementById('scores-modal');
  const body = document.getElementById('scores-body');
  const openBtn = document.getElementById('scores-open');
  const tabsEl = document.getElementById('scores-tabs');

  // One game at a time; the buttons at the top (one per game) pick which.
  let gameTabs = [];
  let shownGame = null;

  function buildTabs() {
    const games = ordered();
    if (gameTabs.length === games.length) return;
    gameTabs = games.map((game, i) => {
      const tab = document.createElement('button');
      tab.setAttribute('role', 'tab');
      tab.setAttribute('aria-controls', 'scores-body');
      tab.dataset.game = game;
      tab.textContent = CATEGORIES[game].title;
      tab.addEventListener('click', () => { shownGame = game; renderTable(); });
      // Arrow keys move between the game buttons, like the main tab bar.
      tab.addEventListener('keydown', (e) => {
        const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (!step) return;
        const next = gameTabs[(i + step + gameTabs.length) % gameTabs.length];
        shownGame = next.dataset.game;
        renderTable();
        next.focus();
      });
      return tab;
    });
    tabsEl.replaceChildren(...gameTabs);
    tabsEl.style.setProperty('--tabs', String(games.length));
    // With only one game there is nothing to pick.
    tabsEl.hidden = games.length < 2;
  }

  function renderTable() {
    const game = shownGame, cat = CATEGORIES[game];
    gameTabs.forEach((tab) => {
      const on = tab.dataset.game === game;
      tab.setAttribute('aria-selected', String(on));
      tab.tabIndex = on ? 0 : -1;
    });
    body.setAttribute('aria-label', `${cat.title} best results`);
    const table = document.createElement('table');
    const head = document.createElement('thead');
    head.innerHTML = '<tr><th scope="col"></th><th scope="col"></th><th scope="col">Played</th></tr>';
    head.querySelectorAll('th')[1].textContent = cat.column;
    table.appendChild(head);
    const tbody = document.createElement('tbody');
    const keys = cat.keys || Object.keys(readAll())
      .filter((id) => id.startsWith(`${game}:`))
      .map((id) => id.slice(game.length + 1))
      .sort(cat.order
        ? (x, y) => cat.order(x) - cat.order(y)
        : (x, y) => x.localeCompare(y, undefined, { numeric: true }))
      .map((key) => [key, cat.label(key)]);
    for (const [key, label] of keys) {
      const { best, played } = get(game, key);
      if (!cat.keys && !played) continue;
      const tr = document.createElement('tr');
      const cells = [label, best === null ? '—' : cat.format(best), String(played)];
      cells.forEach((text, i) => {
        const td = document.createElement(i === 0 ? 'th' : 'td');
        if (i === 0) td.scope = 'row';
        td.textContent = text;
        tr.appendChild(td);
      });
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    if (!tbody.children.length) {
      const p = document.createElement('p');
      p.className = 'note';
      p.textContent = `No ${cat.title} games finished yet.`;
      body.replaceChildren(p);
    } else {
      body.replaceChildren(table);
    }
  }

  // Focus goes to the game being shown (or the dialog with one game), which
  // keeps the pop-up scrolled to the top.
  const dialog = modal.querySelector('.rules');
  dialog.tabIndex = -1;
  const focusShown = {
    focus: () => (gameTabs.length > 1 ? gameTabs.find((t) => t.dataset.game === shownGame) : dialog).focus(),
  };
  const show = GameMode.popup(modal, openBtn, focusShown);

  openBtn.addEventListener('click', () => {
    buildTabs();
    // Open on the game being played.
    const mode = document.body.dataset.mode;
    shownGame = CATEGORIES[mode] ? mode : shownGame || ordered()[0];
    renderTable();
    show(true);
  });
  document.getElementById('scores-close').addEventListener('click', () => show(false));
  // Reset clears the best results of the game being shown.
  document.getElementById('scores-reset').addEventListener('click', () => {
    const title = CATEGORIES[shownGame].title;
    if (!confirm(`Reset all ${title} best results? This cannot be undone.`)) return;
    const data = readAll();
    for (const id of Object.keys(data)) if (id.startsWith(`${shownGame}:`)) delete data[id];
    writeAll(data);
    renderTable();
    window.dispatchEvent(new CustomEvent('scoreschange'));
  });

  window.Scores = { register, get, record, bestLabel, verdict };
})();
