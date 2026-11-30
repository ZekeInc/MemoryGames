// Where was it UI: study where the pictures are, tap Ready, then tap where
// each one was, one picture at a time. Score = streak of rounds all right.
(function () {
  'use strict';

  const MODE = 'where';
  const SAVE_KEY = 'where-save-v1';
  const RIGHT_PAUSE_MS = 900;      // after a round all right, before the next
  const SHOW_ANSWER_MS = 1600;     // after a mistake, how long the right spot shows
  const PEEK_MS = 1500;            // how long Peek shows the pictures again
  const PLACE_BUZZ_MS = 12;
  const MISTAKE_BUZZ = [40, 60, 40];

  const boardEl = document.getElementById('w-board');
  const askedEl = document.getElementById('w-choices');   // shows the picture asked about
  const readyBtn = document.getElementById('w-ready');
  const streakEl = document.getElementById('w-streak');
  const bestEl = document.getElementById('w-best');
  const levelEl = document.getElementById('w-level');

  const state = {
    level: 'easy',
    round: null,         // Where.round(): spots (picture per spot), order (spots to ask for)
    asked: 0,            // index in round.order of the picture being asked for
    placed: [],          // spots put back so far
    wrongSpot: -1,       // the spot tapped by mistake (shown until the next question)
    phase: 'study',      // 'study', 'answer', 'peek', 'showing' (a mistake's answer), 'result', 'over'
    clean: true,         // no mistakes this round
    streak: 0,           // rounds all right, in a row
  };

  const setMessage = GameMode.message(document.getElementById('w-message'));
  const clock = GameMode.clock(MODE);

  // ---------- Best scores ----------

  const scoreKey = () => state.level;
  const LEVEL_ORDER = Object.keys(Where.LEVELS);
  Scores.register(MODE, {
    title: 'Where was it',
    kind: 'score',
    column: 'Streak',
    label: (key) => levelEl.querySelector(`option[value="${key}"]`).textContent,
    order: (key) => LEVEL_ORDER.indexOf(key),
  });
  const score = GameMode.scoreKeeper(MODE, scoreKey, 'Peek used, so no best.');
  const showBest = () => { bestEl.textContent = Scores.bestLabel(MODE, scoreKey()); };
  window.addEventListener('scoreschange', showBest);

  // ---------- Saving ----------
  // Saves the game between rounds; a saved game carries on with a new round.

  function save() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        level: state.level, streak: state.streak, over: state.phase === 'over', score: score.toJSON(),
      }));
    } catch (e) { /* storage unavailable */ }
  }

  function load() {
    try {
      const saved = JSON.parse(localStorage.getItem(SAVE_KEY));
      if (!saved || !Where.isLevel(saved.level)) return false;
      Object.assign(state, { level: saved.level, streak: saved.streak || 0 });
      score.load(saved.score || {});
      return saved;
    } catch (e) {
      return false;
    }
  }

  // ---------- Drawing ----------

  let tiles = [];
  let askedTile = null;

  function build() {
    const { cols, rows } = Where.LEVELS[state.level];
    tiles = GameMode.tiles(boardEl, cols, rows, tap);
    askedTile = document.createElement('div');
    askedEl.replaceChildren(askedTile);
  }

  const askedSpot = () => state.round.order[state.asked];

  // Which spots show their picture: all of them while studying (or Peek),
  // the ones put back while answering, plus the right spot after a mistake.
  function isShown(spot) {
    if (state.phase === 'study' || state.phase === 'peek') return true;
    if (state.placed.includes(spot)) return true;
    return state.phase === 'showing' && spot === askedSpot();
  }

  function drawBoard() {
    const { spots } = state.round;
    tiles.forEach((tile, spot) => {
      const picture = spots[spot];
      const shown = picture !== Where.EMPTY && isShown(spot);
      let cls = 'tile' + (shown ? ' picture' : '');
      if (state.phase === 'showing' && spot === askedSpot()) cls += ' right';
      if (spot === state.wrongSpot) cls += ' wrong';
      GameMode.drawTile(tile, cls, shown ? Pictures.svg(picture) : '',
        shown ? `${Pictures.NAMES[picture]}, spot ${spot + 1}` : `Spot ${spot + 1}`);
    });
    boardEl.classList.toggle('waiting', state.phase !== 'answer');
  }

  function drawAsked() {
    const asking = state.phase === 'answer' || state.phase === 'showing';
    askedEl.hidden = !asking;
    readyBtn.hidden = state.phase !== 'study';
    if (!asking) return;
    const picture = state.round.spots[askedSpot()];
    GameMode.drawTile(askedTile, 'tile picture', Pictures.svg(picture), Pictures.NAMES[picture]);
  }

  function draw() {
    drawBoard();
    drawAsked();
    streakEl.textContent = `Streak: ${state.streak}`;
    showBest();
  }

  // ---------- Playing ----------

  function startRound() {
    Object.assign(state, {
      round: Where.round(state.level), asked: 0, placed: [], wrongSpot: -1, phase: 'study', clean: true,
    });
    setMessage(GameMode.practiceNote(score, 'Remember where the pictures are, then tap Ready.'));
    draw();
  }

  function ready() {
    if (state.phase !== 'study') return;
    state.phase = 'answer';
    askNext();
  }

  const askNext = () => {
    setMessage('Where was this one?');
    draw();
  };

  function tap(spot) {
    if (state.phase !== 'answer' || state.placed.includes(spot)) return;
    state.wrongSpot = -1;
    if (spot === askedSpot()) return placeRight();
    state.wrongSpot = spot;
    mistake();
  }

  function placeRight() {
    GameMode.buzz(PLACE_BUZZ_MS);
    state.placed.push(askedSpot());
    state.asked++;
    if (state.asked < state.round.order.length) return askNext();
    roundDone();
  }

  async function roundDone() {
    state.phase = 'result';
    if (state.clean) {
      state.streak++;
      setMessage('All right!', 'win');
    } else {
      setMessage(GameMode.practiceNote(score, 'Round done.'));
    }
    draw();
    save();
    if (!await clock.wait(RIGHT_PAUSE_MS)) return;
    startRound();
  }

  // A wrong spot: shows the right one. Forgiving: it's put back there and the
  // round goes on as practice. Otherwise the game is over.
  async function mistake() {
    GameMode.buzz(MISTAKE_BUZZ);
    GameMode.restartAnimation(boardEl, 'shake');
    const { forgiving, text } = score.mistake(state.streak);
    state.clean = false;
    if (forgiving) state.streak = 0;   // practice: a new streak (it doesn't count)
    state.phase = 'showing';
    setMessage(text, 'bad');
    draw();
    save();
    if (!await clock.wait(SHOW_ANSWER_MS)) return;
    state.wrongSpot = -1;
    if (!forgiving) {
      state.phase = 'over';
      state.placed = state.round.order.slice();   // show where everything was
      return draw();
    }
    state.phase = 'answer';
    placeRight();
  }

  async function peek() {
    if (state.phase !== 'answer') return;
    score.help();
    state.phase = 'peek';
    setMessage(score.recorded ? 'Peek' : "Peek: this game can't set a best.");
    draw();
    save();
    if (!await clock.wait(PEEK_MS)) return;
    state.phase = 'answer';
    askNext();
  }

  function newGame(level = state.level) {
    clock.cancel();
    Object.assign(state, { level, streak: 0 });
    score.reset();
    build();
    save();
    startRound();
  }

  const inProgress = () => state.streak > 0 && state.phase !== 'over' && !score.recorded;

  readyBtn.addEventListener('click', ready);
  document.getElementById('w-peek').addEventListener('click', peek);
  document.getElementById('w-new').addEventListener('click', () => {
    if (GameMode.confirmLose(inProgress(), 'Start a new game? This one will be lost.')) newGame();
  });
  GameMode.rules('w');
  GameMode.preferences('w', {
    fill() { levelEl.value = state.level; },
    apply() { newGame(levelEl.value); },
    inProgress,
  });

  // A finished game, reopened: empty board, final score.
  function showGameOver() {
    state.phase = 'over';
    readyBtn.hidden = true;
    askedEl.hidden = true;
    tiles.forEach((tile) => GameMode.drawTile(tile, 'tile'));
    boardEl.classList.add('waiting');
    streakEl.textContent = `Streak: ${state.streak}`;
    showBest();
    setMessage(`Game over. Score: ${score.score}. Tap New for another game.`);
  }

  // ---------- Start ----------

  GameMode.whenShown(MODE, () => {
    const saved = load();
    if (!saved) return newGame();
    build();
    if (saved.over) return showGameOver();
    startRound();
  });
})();
