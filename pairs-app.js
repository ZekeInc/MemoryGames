// Pairs UI: a grid of face-down cards; turn two at a time to find matching pairs.
(function () {
  'use strict';

  const MODE = 'pairs';
  const SAVE_KEY = 'pairs-save-v1';
  const FLIP_BACK_MS = 900;   // how long a pair that doesn't match stays up
  const PEEK_MS = 1500;       // how long Peek shows every card

  // Card pictures (24 × 24 SVG), one per face number. Colours: --m0 to --m7.
  const FACES = [
    '<circle cx="12" cy="12" r="8"/>',
    '<rect x="4.5" y="4.5" width="15" height="15" rx="2"/>',
    '<path d="M12 3.5 21 19.5H3Z"/>',
    '<path d="M12 2.5 21.5 12 12 21.5 2.5 12Z"/>',
    '<path d="m12 2.5 2.8 6.1 6.7.7-5 4.5 1.4 6.6L12 17l-5.9 3.4 1.4-6.6-5-4.5 6.7-.7Z"/>',
    '<path d="M12 20.5S3.5 15.4 3.5 9.4A4.4 4.4 0 0 1 12 7.3a4.4 4.4 0 0 1 8.5 2.1c0 6-8.5 11.1-8.5 11.1Z"/>',
    '<path d="m12 2.5 8.2 4.75v9.5L12 21.5l-8.2-4.75v-9.5Z"/>',
    '<path d="M9 3.5h6v5.5h5.5v6H15v5.5H9V15H3.5V9H9Z"/>',
    '<path d="M15.5 2.5a9.5 9.5 0 1 0 6 15.6A8 8 0 0 1 15.5 2.5Z"/>',
    '<path d="M13.5 2 4.5 13.5h6.5L10 22l9.5-12H13Z"/>',
    '<path d="M12 2.5s7.5 8 7.5 12.5a7.5 7.5 0 0 1-15 0C4.5 10.5 12 2.5 12 2.5Z"/>',
    '<path fill-rule="evenodd" d="M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Zm0 4.5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Z"/>',
    '<circle cx="12" cy="7" r="4.3"/><circle cx="7" cy="12" r="4.3"/><circle cx="17" cy="12" r="4.3"/><circle cx="12" cy="17" r="4.3"/><circle cx="12" cy="12" r="3"/>',
    '<path d="m12 2.5 8.5 8.5h-5.2v10H8.7V11H3.5Z"/>',
    '<path d="m12 2.5 9.5 6.9-3.6 11.1H6.1L2.5 9.4Z"/>',
  ];
  const FACE_NAMES = ['circle', 'square', 'triangle', 'diamond', 'star', 'heart', 'hexagon', 'cross',
    'moon', 'lightning', 'drop', 'ring', 'flower', 'arrow', 'pentagon'];

  const boardEl = document.getElementById('p-board');
  const movesEl = document.getElementById('p-moves');
  const bestEl = document.getElementById('p-best');
  const timerEl = document.getElementById('p-timer');
  const messageEl = document.getElementById('p-message');
  const levelEl = document.getElementById('p-level');
  const previewEl = document.getElementById('p-preview');

  const state = {
    level: 'medium',
    preview: 0,          // seconds every card shows at the start (0 = no look first)
    faces: [],           // face number per card (Pairs.deal)
    matched: [],         // card found?
    up: [],              // cards turned up and not matched yet (0–2)
    moves: 0,            // pairs turned
    phase: 'play',       // 'preview' (look first), 'peek' (Peek), 'play'
    previewDone: true,
    finished: false,
    revealed: false,     // finished by Reveal
    helped: false,       // Peek or Reveal used: can't set a best time
  };

  const setMessage = GameMode.message(messageEl);
  const { buzz, formatTime } = GameMode;
  const clock = GameMode.clock(MODE);
  const timer = GameMode.timer(MODE, timerEl,
    () => state.faces.length > 0 && !state.finished && state.phase !== 'preview', save);

  // ---------- Best times ----------

  // Key: the level, then `-look3` / `-look5` when the cards show first.
  const scoreKey = () => state.level + (state.preview ? `-look${state.preview}` : '');
  const LEVEL_ORDER = Object.keys(Pairs.LEVELS);
  const levelName = (level) => levelEl.querySelector(`option[value="${level}"]`).textContent;
  Scores.register(MODE, {
    title: 'Pairs',
    label(key) {
      const [level, look] = key.split('-');
      return levelName(level) + (look ? `, look ${look.slice(4)} s` : '');
    },
    order(key) {
      const [level, look] = key.split('-');
      return LEVEL_ORDER.indexOf(level) * 10 + (look ? Number(look.slice(4)) : 0);
    },
  });
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  // ---------- Saving ----------

  function save() {
    if (!state.faces.length) return;
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        level: state.level, preview: state.preview, faces: state.faces, matched: state.matched,
        moves: state.moves, previewDone: state.previewDone, finished: state.finished,
        revealed: state.revealed, helped: state.helped, elapsed: timer.ms(),
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!d || !Array.isArray(d.faces) || !Pairs.LEVELS[d.level]) return false;
      Object.assign(state, {
        level: d.level, preview: d.preview || 0, faces: d.faces, matched: d.matched,
        moves: d.moves || 0, previewDone: d.previewDone !== false, finished: !!d.finished,
        revealed: !!d.revealed, helped: !!d.helped, up: [], phase: 'play',
      });
      timer.reset(d.elapsed);
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------- Drawing ----------

  let cards = [];
  let shown = [];   // last class drawn per card, so redraws skip unchanged cards

  function build() {
    const { cols, rows } = Pairs.LEVELS[state.level];
    boardEl.style.setProperty('--cols', String(cols));
    boardEl.style.setProperty('--rows', String(rows));
    cards = state.faces.map((face, i) => {
      const btn = document.createElement('button');
      btn.className = 'card';
      btn.innerHTML = '<span class="card-inner"><span class="card-back"></span>' +
        `<span class="card-face" style="--c: var(--m${face % 8})">` +
        `<svg viewBox="0 0 24 24" aria-hidden="true">${FACES[face]}</svg></span></span>`;
      btn.addEventListener('click', () => tap(i));
      return btn;
    });
    shown = [];
    boardEl.replaceChildren(...cards);
  }

  function isUp(i) {
    return state.matched[i] || state.up.includes(i) || state.revealed || state.phase !== 'play';
  }

  function draw() {
    cards.forEach((card, i) => {
      const up = isUp(i);
      const cls = 'card' + (up ? ' up' : '') + (state.matched[i] ? ' matched' : '');
      if (shown[i] === cls) return;
      shown[i] = cls;
      card.className = cls;
      card.setAttribute('aria-label', `Card ${i + 1}: ${up ? FACE_NAMES[state.faces[i]] : 'face down'}` +
        (state.matched[i] ? ', found' : ''));
    });
    boardEl.classList.toggle('solved', state.finished && !state.revealed);
    movesEl.textContent = `Moves: ${state.moves}`;
    showBest();
  }

  // ---------- Playing ----------

  async function tap(i) {
    if (state.finished || state.phase !== 'play' || state.matched[i] || state.up.includes(i)) return;
    // A pair that didn't match is still up: turn it back now.
    if (state.up.length === 2) { clock.cancel(); state.up = []; }
    state.up.push(i);
    timer.start();
    if (state.up.length < 2) { draw(); return; }

    const [a, b] = state.up;
    state.moves++;
    if (Pairs.isMatch(state.faces, a, b)) {
      state.matched[a] = state.matched[b] = true;
      state.up = [];
      buzz(15);
      if (state.matched.every(Boolean)) win();
      draw();
      save();
      return;
    }
    draw();
    save();
    if (await clock.wait(FLIP_BACK_MS) && state.up[0] === a && state.up[1] === b) {
      state.up = [];
      draw();
    }
  }

  function win() {
    state.finished = true;
    timer.pause();
    timer.show();
    const result = Scores.record(MODE, scoreKey(), timer.ms(), !state.helped);
    setMessage(`Done in ${formatTime(timer.ms())}, ${state.moves} moves.` +
      Scores.verdict(result, state.helped, 'Peek used, so not counted as a best time.'), 'win');
  }

  // Look first: every card shows for `state.preview` seconds, counting down;
  // the timer starts when they turn over.
  async function runPreview() {
    state.phase = 'preview';
    draw();
    for (let s = state.preview; s > 0; s--) {
      setMessage(`Remember the cards… ${s}`);
      if (!await clock.wait(1000)) return;
    }
    state.phase = 'play';
    state.previewDone = true;
    setMessage('');
    draw();
    timer.start();
    save();
  }

  function newGame(level = state.level, preview = state.preview) {
    clock.cancel();
    Object.assign(state, {
      level, preview, faces: Pairs.deal(level), up: [], moves: 0, phase: 'play',
      previewDone: !preview, finished: false, revealed: false, helped: false,
    });
    state.matched = state.faces.map(() => false);
    timer.reset();
    setMessage('');
    build();
    if (preview) runPreview();
    else { draw(); timer.start(); }
    save();
  }

  const inProgress = () => state.moves > 0 && !state.finished;

  async function peek() {
    if (state.finished || state.phase !== 'play') return;
    state.helped = true;
    state.phase = 'peek';
    setMessage('Peek: not counted as a best time.');
    draw();
    save();
    if (!await clock.wait(PEEK_MS)) return;
    state.phase = 'play';
    draw();
  }

  function reveal() {
    if (state.finished) return;
    if (!GameMode.confirmLose(inProgress(), 'Show every card? This ends the game.')) return;
    clock.cancel();
    Object.assign(state, { finished: true, revealed: true, helped: true, phase: 'play', up: [] });
    timer.pause();
    setMessage('All cards shown. Tap New for another game.');
    draw();
    save();
  }

  document.getElementById('p-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) newGame();
  });
  document.getElementById('p-peek').addEventListener('click', peek);
  document.getElementById('p-reveal').addEventListener('click', reveal);
  GameMode.rules('p');

  // ---------- Preferences ----------
  // Changes apply only on "New game"; Cancel, Escape and tapping outside revert.

  const prefsModal = document.getElementById('p-prefs-modal');
  const prefsBtn = document.getElementById('p-prefs');
  const showPrefs = GameMode.popup(prefsModal, prefsBtn, levelEl, () => showPrefs(false));
  prefsBtn.addEventListener('click', () => {
    levelEl.value = state.level;
    previewEl.value = String(state.preview);
    showPrefs(true);
  });
  document.getElementById('p-prefs-cancel').addEventListener('click', () => showPrefs(false));
  document.getElementById('p-prefs-apply').addEventListener('click', () => {
    if (!GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) return;
    showPrefs(false);
    newGame(levelEl.value, Number(previewEl.value));
  });

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    if (!load()) return newGame();
    build();
    if (state.finished) {
      setMessage(state.revealed ? 'All cards shown. Tap New for another game.' : 'Done! Tap New for another game.', state.revealed ? '' : 'win');
    }
    // Saved during the look-first countdown: show the cards again.
    if (!state.previewDone && state.preview && !state.moves) runPreview();
    else { draw(); timer.start(); }
  });
})();
