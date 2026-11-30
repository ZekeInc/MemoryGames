// Grid recall UI: squares light up (all at once, or one at a time in order);
// tap the same squares. One more square each round you get right.
// Score = the most squares remembered in a round.
(function () {
  'use strict';

  const MODE = 'grid';
  const SAVE_KEY = 'grid-save-v1';
  const LEAD_IN_MS = 600;          // "Watch…" before the first square lights (in order)
  const IN_ORDER_LIT_MS = 1000;    // in order: each square stays lit this long
  const IN_ORDER_GAP_MS = 250;     // in order: dark pause between squares
  const RIGHT_PAUSE_MS = 900;      // after a round all right, before the next
  const SHOW_ANSWER_MS = 1800;     // after a mistake, how long the answer shows
  const PEEK_MS = 1500;            // how long Peek shows the squares (all at once)
  const TAP_BUZZ_MS = 10;
  const MISTAKE_BUZZ = [40, 60, 40];

  const boardEl = document.getElementById('g-board');
  const readyBtn = document.getElementById('g-ready');
  const countEl = document.getElementById('g-count');
  const bestEl = document.getElementById('g-best');
  const levelEl = document.getElementById('g-level');
  const orderEl = document.getElementById('g-order');

  const state = {
    level: 'easy',
    inOrder: false,      // squares light one at a time and must be tapped in that order
    count: GridRecall.START_COUNT,   // squares this round
    completed: 0,        // the most squares got right so far (the score)
    lit: [],             // this round's squares, in the order they light
    tapped: [],          // squares tapped right this round
    wrongSquare: -1,
    playing: -1,         // in order: the square lit by playback, or -1
    phase: 'study',      // 'study', 'playback', 'answer', 'peek', 'result', 'showing', 'over'
  };

  const setMessage = GameMode.message(document.getElementById('g-message'));
  const clock = GameMode.clock(MODE);

  // ---------- Best scores ----------

  // Key: the level, then `-order` when squares light in order (e.g. 'hard-order').
  const scoreKey = () => state.level + (state.inOrder ? '-order' : '');
  const LEVEL_ORDER = Object.keys(GridRecall.LEVELS);
  Scores.register(MODE, {
    title: 'Grid recall',
    kind: 'score',
    column: 'Most',
    label(key) {
      const [level, inOrder] = key.split('-');
      return levelEl.querySelector(`option[value="${level}"]`).textContent + (inOrder ? ', in order' : '');
    },
    order(key) {
      const [level, inOrder] = key.split('-');
      return LEVEL_ORDER.indexOf(level) * 10 + (inOrder ? 1 : 0);
    },
  });
  const score = GameMode.scoreKeeper(MODE, scoreKey, 'Peek used, so no best.');
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  // ---------- Saving ----------
  // Saves the game between rounds; a saved game carries on with a new round.

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        level: state.level, inOrder: state.inOrder, count: state.count, completed: state.completed,
        over: state.phase === 'over', score: score.toJSON(),
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!saved || !GridRecall.isLevel(saved.level)) return false;
      Object.assign(state, {
        level: saved.level, inOrder: !!saved.inOrder,
        count: Math.min(saved.count || GridRecall.START_COUNT, GridRecall.maxCount(saved.level)),
        completed: saved.completed || 0,
      });
      score.load(saved.score || {});
      return saved;
    } catch (e) {
      return false;
    }
  }

  // ---------- Drawing ----------

  let tiles = [];

  function build() {
    const { size } = GridRecall.LEVELS[state.level];
    tiles = GameMode.tiles(boardEl, size, size, tap);
  }

  // A square's look in the current phase.
  function squareClass(square) {
    const isLit = state.lit.includes(square);
    switch (state.phase) {
      case 'study':
      case 'peek':
        return isLit ? 'tile lit' : 'tile';
      case 'playback':
        return square === state.playing ? 'tile lit' : 'tile';
      case 'showing':
      case 'over':
        if (square === state.wrongSquare) return 'tile wrong';
        if (state.tapped.includes(square)) return 'tile right';
        return isLit ? 'tile missed' : 'tile';
      default:   // 'answer', 'result'
        return state.tapped.includes(square) ? 'tile right' : 'tile';
    }
  }

  function draw() {
    tiles.forEach((tile, square) => GameMode.drawTile(tile, squareClass(square), '', `Square ${square + 1}`));
    boardEl.classList.toggle('waiting', state.phase !== 'answer');
    readyBtn.hidden = state.phase !== 'study';
    countEl.textContent = `Squares: ${state.count}`;
    showBest();
  }

  // ---------- Playing ----------

  // `samePattern`: play the same squares again (practice after a mistake).
  function startRound(samePattern) {
    if (!samePattern) state.lit = GridRecall.pattern(state.level, state.count);
    state.tapped = [];
    state.wrongSquare = -1;
    if (state.inOrder) return playBack();
    state.phase = 'study';
    setMessage(GameMode.practiceNote(score, 'Remember the lit squares, then tap Ready.'));
    draw();
  }

  // In order: lights the squares one at a time, then it's the player's turn.
  async function playBack(note) {
    state.phase = 'playback';
    state.tapped = [];
    state.playing = -1;
    setMessage(note || GameMode.practiceNote(score, 'Watch…'));
    draw();
    if (!await clock.wait(LEAD_IN_MS)) return;
    for (const square of state.lit) {
      state.playing = square;
      draw();
      if (!await clock.wait(IN_ORDER_LIT_MS)) return;
      state.playing = -1;
      draw();
      if (!await clock.wait(IN_ORDER_GAP_MS)) return;
    }
    yourTurn();
  }

  function yourTurn() {
    state.phase = 'answer';
    setMessage(state.inOrder ? 'Tap them in the same order.' : 'Tap the squares that were lit.');
    draw();
  }

  function ready() {
    if (state.phase === 'study') yourTurn();
  }

  function tap(square) {
    if (state.phase !== 'answer' || state.tapped.includes(square)) return;
    if (!GridRecall.isCorrect(state.lit, state.tapped, square, state.inOrder)) {
      state.wrongSquare = square;
      return mistake();
    }
    GameMode.buzz(TAP_BUZZ_MS);
    state.tapped.push(square);
    draw();
    if (state.tapped.length === state.lit.length) roundDone();
  }

  async function roundDone() {
    state.phase = 'result';
    // Practice (after a mistake was scored) doesn't move the score.
    if (!score.recorded) state.completed = Math.max(state.completed, state.count);
    if (state.count >= GridRecall.maxCount(state.level)) return finish();
    state.count++;
    setMessage('Right!', 'win');
    draw();
    save();
    if (!await clock.wait(RIGHT_PAUSE_MS)) return;
    startRound();
  }

  // Remembered the most squares this grid can light.
  function finish() {
    state.phase = 'over';
    const verdict = score.record(state.completed);
    setMessage(`You remembered ${state.count} squares, the most there are!${verdict}`, 'win');
    draw();
    save();
  }

  // A wrong square: shows the right ones. Forgiving: the same squares play
  // again, as practice. Otherwise the game is over.
  async function mistake() {
    GameMode.buzz(MISTAKE_BUZZ);
    GameMode.restartAnimation(boardEl, 'shake');
    const { forgiving, text } = score.mistake(state.completed);
    state.phase = forgiving ? 'showing' : 'over';
    setMessage(text, 'bad');
    draw();
    save();
    if (!forgiving) return;
    if (!await clock.wait(SHOW_ANSWER_MS)) return;
    startRound(true);
  }

  async function peek() {
    if (state.phase !== 'answer') return;
    score.help();
    const note = score.recorded ? 'Peek' : "Peek: this game can't set a best.";
    if (state.inOrder) return playBack(note);
    state.phase = 'peek';
    setMessage(note);
    draw();
    save();
    if (!await clock.wait(PEEK_MS)) return;
    yourTurn();
  }

  function newGame(level = state.level, inOrder = state.inOrder) {
    clock.cancel();
    Object.assign(state, { level, inOrder, count: GridRecall.START_COUNT, completed: 0 });
    score.reset();
    build();
    save();
    startRound();
  }

  const inProgress = () => state.completed > 0 && state.phase !== 'over' && !score.recorded;

  readyBtn.addEventListener('click', ready);
  document.getElementById('g-peek').addEventListener('click', peek);
  document.getElementById('g-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) newGame();
  });
  GameMode.rules('g');
  GameMode.preferences('g', {
    fill() { levelEl.value = state.level; orderEl.value = state.inOrder ? 'order' : 'all'; },
    apply() { newGame(levelEl.value, orderEl.value === 'order'); },
    inProgress,
  });

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    const saved = load();
    if (!saved) return newGame();
    build();
    if (saved.over) {
      // A finished game, reopened: empty grid, final score.
      state.phase = 'over';
      state.lit = [];
      draw();
      return setMessage(`Game over. Score: ${score.score}. Tap New for another game.`);
    }
    startRound();
  });
})();
